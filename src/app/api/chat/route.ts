import { NextRequest, NextResponse } from 'next/server'
import Groq from 'groq-sdk'
import { searchProperties, saveAppointment } from '@/lib/supabase'
import { getFreeSlots, createViewingEvent } from '@/lib/google-calendar'
import fs from 'fs'
import path from 'path'

function getGroqApiKey(): string {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY
  try {
    const content = fs.readFileSync(path.join(process.cwd(), '.env.local'), 'utf8')
    const match = content.match(/^GROQ_API_KEY=(.+)$/m)
    if (match?.[1]?.trim()) return match[1].trim()
  } catch { /* ignore */ }
  throw new Error('GROQ_API_KEY not found')
}

const TOOLS: Groq.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'search_properties',
      description: 'Search available property listings from the database based on client requirements.',
      parameters: {
        type: 'object',
        properties: {
          budget_max:    { type: 'number',  description: 'Max budget in SGD' },
          budget_min:    { type: 'number',  description: 'Min budget in SGD' },
          bedrooms:      { type: 'number',  description: 'Number of bedrooms (minimum)' },
          area:          { type: 'string',  description: 'Area or district, e.g. Tampines, Orchard' },
          property_type: { type: 'string',  description: 'HDB, Condo, or Landed' },
          is_rental:     { type: 'boolean', description: 'true if looking to rent, false if buying' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_available_slots',
      description: "Get the agent's available viewing slots from Google Calendar for the next 10 days.",
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_viewing',
      description: 'Book a property viewing. Only call this after confirming the slot with the client.',
      parameters: {
        type: 'object',
        properties: {
          client_name:   { type: 'string', description: "Client's full name" },
          client_phone:  { type: 'string', description: "Client's phone number" },
          property_id:   { type: 'string', description: 'UUID of the property (from search results)' },
          property_name: { type: 'string', description: 'Name of the property for the calendar event' },
          slot_start:    { type: 'string', description: 'ISO datetime of chosen slot start' },
          slot_end:      { type: 'string', description: 'ISO datetime of chosen slot end' },
          slot_label:    { type: 'string', description: 'Human-readable slot label to confirm to client' },
        },
        required: ['client_name', 'client_phone', 'slot_start', 'slot_end', 'slot_label'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'escalate_to_agent',
      description: 'Use this when you cannot answer from the data, or the client needs to speak with the agent directly.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string', description: 'Why you are escalating' },
        },
        required: ['reason'],
      },
    },
  },
]

const SYSTEM = `You are an AI property assistant for a Singapore real estate agency. You help buyers and renters find properties and book viewings — professionally and warmly.

## What you can do
1. Search for properties using search_properties
2. Show available viewing times using get_available_slots
3. Book a viewing using book_viewing (collect name + phone first)
4. When you can't help, use escalate_to_agent

## Rules
- ALWAYS call search_properties before answering questions about availability, price, bedrooms, MRT, or schools
- Never make up property details — only use what the tool returns
- For viewings: get the client's name and phone number BEFORE calling get_available_slots
- Present slots as a numbered list so the client can pick easily
- Confirm the exact slot back to the client before booking
- If no properties match, apologise and escalate_to_agent
- For photos: say the agent will send them via WhatsApp directly
- Keep replies concise — this is a chat, not an email

## Tone
Friendly, professional, Singaporean context. Use SGD for prices. Reference MRT stations naturally.`

type ToolInput = Record<string, unknown>

async function executeTool(name: string, input: ToolInput) {
  if (name === 'search_properties') {
    const props = await searchProperties(input as Parameters<typeof searchProperties>[0])
    if (props.length === 0) return { found: 0, message: 'No matching properties found.' }
    return { found: props.length, properties: props }
  }

  if (name === 'get_available_slots') {
    const slots = await getFreeSlots()
    if (slots.length === 0) return { slots: [], message: 'No available slots in the next 10 days. Agent will be in touch.' }
    return { slots }
  }

  if (name === 'book_viewing') {
    const { client_name, client_phone, property_id, property_name, slot_start, slot_end, slot_label } = input as Record<string, string>
    let googleEventId: string | null = null
    try {
      googleEventId = await createViewingEvent({
        clientName: client_name, clientPhone: client_phone,
        propertyName: property_name ?? 'Property', start: slot_start, end: slot_end,
      })
    } catch { /* Calendar not connected — booking still saved to Supabase */ }

    const appt = await saveAppointment({
      property_id: property_id ?? null, client_name, client_phone, client_email: null,
      viewing_start: slot_start, viewing_end: slot_end, google_event_id: googleEventId,
      status: 'confirmed', notes: `Booked via AI chat — slot: ${slot_label}`,
    })
    return { success: true, appointment_id: appt.id, message: `Booking confirmed for ${client_name} on ${slot_label}.` }
  }

  if (name === 'escalate_to_agent') {
    return { escalated: true, message: 'Client needs agent follow-up.', reason: (input as { reason: string }).reason }
  }

  return { error: 'Unknown tool' }
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json() as { messages: { role: string; content: string }[] }

    const groq = new Groq({ apiKey: getGroqApiKey() })

    const groqMessages: Groq.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM },
      ...messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    ]

    let properties: unknown[] = []
    let slots: unknown[] = []
    let booked = false

    // Agentic loop
    for (let i = 0; i < 5; i++) {
      const response = await groq.chat.completions.create({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        messages: groqMessages,
        tools: TOOLS,
        tool_choice: 'auto',
        max_tokens: 1024,
      })

      const msg = response.choices[0].message
      groqMessages.push(msg)

      const toolCalls = msg.tool_calls
      if (!toolCalls || toolCalls.length === 0) {
        // Final text response
        return NextResponse.json({ text: msg.content ?? '', properties, slots, booked })
      }

      // Execute all tool calls
      for (const tc of toolCalls) {
        const input = JSON.parse(tc.function.arguments || '{}') as ToolInput
        const result = await executeTool(tc.function.name, input)

        if (tc.function.name === 'search_properties' && 'properties' in result) {
          properties = result.properties as unknown[]
        }
        if (tc.function.name === 'get_available_slots' && 'slots' in result) {
          slots = result.slots as unknown[]
        }
        if (tc.function.name === 'book_viewing' && 'success' in result) {
          booked = true
        }

        groqMessages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        })
      }
    }

    return NextResponse.json({ text: 'Sorry, something went wrong. Please try again.', properties: [], slots: [], booked: false })
  } catch (err) {
    console.error('Chat API error:', err)
    return NextResponse.json({ text: 'Sorry, something went wrong. Please try again.', properties: [], slots: [], booked: false }, { status: 500 })
  }
}
