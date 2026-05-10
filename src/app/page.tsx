'use client'

import { useState, useRef, useEffect } from 'react'

type Property = {
  id: string; name: string; type: string; price: number | null; rental_price: number | null
  area: string; bedrooms: number; bathrooms: number; size_sqft: number
  floor_level: string; mrt_nearby: string; schools_nearby: string; description: string
}

type Slot = { id: string; label: string; start: string; end: string }

type Message = {
  id: string
  role: 'user' | 'assistant'
  text: string
  properties?: Property[]
  slots?: Slot[]
  booked?: boolean
}

const WELCOME: Message = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi there! 👋 I'm the property assistant for this agency. I can help you find your ideal home, answer questions about our listings, and arrange viewings.\n\nWhat are you looking for today?",
}

function fmt(n: number | null) {
  if (!n) return '—'
  return 'S$' + n.toLocaleString()
}

function PropertyCard({ p }: { p: Property }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden w-full max-w-xs flex-shrink-0">
      <div className="bg-[#1B2B4B] px-3 py-2 flex items-center justify-between">
        <span className="text-white font-semibold text-sm truncate">{p.name}</span>
        <span className="text-[#C9A84C] text-xs font-medium ml-2 flex-shrink-0">{p.type}</span>
      </div>
      <div className="px-3 py-2 space-y-1">
        <div className="flex gap-2 flex-wrap">
          {p.price && <Badge color="green">{fmt(p.price)}</Badge>}
          {p.rental_price && <Badge color="blue">{fmt(p.rental_price)}/mo</Badge>}
        </div>
        <div className="flex gap-2 text-xs text-gray-500 flex-wrap">
          {p.area && <span>📍 {p.area}</span>}
          {p.bedrooms && <span>🛏 {p.bedrooms} bed</span>}
          {p.bathrooms && <span>🚿 {p.bathrooms} bath</span>}
          {p.size_sqft && <span>📐 {p.size_sqft} sqft</span>}
        </div>
        {p.mrt_nearby && <div className="text-xs text-gray-500">🚇 {p.mrt_nearby}</div>}
        {p.floor_level && <div className="text-xs text-gray-500">🏢 {p.floor_level}</div>}
        {p.description && (
          <p className="text-xs text-gray-600 pt-1 border-t border-gray-100 line-clamp-2">{p.description}</p>
        )}
      </div>
    </div>
  )
}

function Badge({ children, color }: { children: React.ReactNode; color: 'green' | 'blue' }) {
  const cls = color === 'green'
    ? 'bg-green-100 text-green-800'
    : 'bg-blue-100 text-blue-800'
  return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${cls}`}>{children}</span>
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-2">
      <div className="w-8 h-8 rounded-full bg-[#1B2B4B] flex items-center justify-center text-white text-sm flex-shrink-0">
        🏠
      </div>
      <div className="bg-white rounded-2xl rounded-bl-none px-4 py-3 shadow-sm">
        <div className="typing flex gap-1 items-center h-4">
          <span /><span /><span />
        </div>
      </div>
    </div>
  )
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([WELCOME])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function send(text?: string) {
    const msg = (text ?? input).trim()
    if (!msg || loading) return
    setInput('')

    const userMsg: Message = { id: Date.now().toString(), role: 'user', text: msg }
    const history = [...messages, userMsg]
    setMessages(history)
    setLoading(true)

    // Build Anthropic-compatible messages array
    const apiMessages = history
      .filter(m => m.id !== 'welcome')
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.text }))

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      })
      const data = await res.json()
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: data.text,
        properties: data.properties?.length ? data.properties : undefined,
        slots: data.slots?.length ? data.slots : undefined,
        booked: data.booked,
      }
      setMessages(prev => [...prev, aiMsg])
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: 'Sorry, something went wrong. Please try again.',
      }])
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const suggestions = [
    '3-bed condo under S$2M',
    'HDB near Tampines MRT',
    'Rental under S$4,000/mo',
    'Schools nearby?',
    'Book a viewing',
  ]

  return (
    <div className="flex h-screen bg-gray-200">
      {/* Left sidebar */}
      <div className="w-80 bg-[#1B2B4B] flex-col hidden md:flex">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-full bg-[#C9A84C] flex items-center justify-center text-[#1B2B4B] font-bold text-lg">
              🏠
            </div>
            <div>
              <div className="text-white font-bold">Property AI</div>
              <div className="text-green-400 text-xs flex items-center gap-1">
                <span className="w-2 h-2 bg-green-400 rounded-full inline-block" /> Online now
              </div>
            </div>
          </div>
        </div>
        <div className="p-5 flex-1">
          <p className="text-white/50 text-xs uppercase tracking-widest mb-3">What I can help with</p>
          <ul className="space-y-2 text-sm text-white/80">
            {['🔍 Find properties by budget & area', '🛏 Filter by bedrooms & type', '🚇 Check MRT & school proximity', '📅 Check agent availability', '✅ Book viewings instantly', '📞 Connect you to our agent'].map(i => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
        <div className="p-5 border-t border-white/10">
          <a href="/admin" className="block text-center text-xs text-white/40 hover:text-white/70 transition">
            Agent Admin Panel →
          </a>
        </div>
      </div>

      {/* Chat panel */}
      <div className="flex-1 flex flex-col max-w-2xl mx-auto w-full">
        {/* Header */}
        <div className="bg-[#1B2B4B] px-4 py-3 flex items-center gap-3 shadow-md">
          <div className="w-9 h-9 rounded-full bg-[#C9A84C] flex items-center justify-center text-[#1B2B4B] font-bold flex-shrink-0">
            🏠
          </div>
          <div>
            <div className="text-white font-semibold text-sm">Property AI Assistant</div>
            <div className="text-green-400 text-xs flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block" /> Online
            </div>
          </div>
          <div className="ml-auto text-white/50 text-xs hidden sm:block">Powered by Claude AI</div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto chat-bg px-4 py-4 space-y-1">
          {messages.map((m) => (
            <div key={m.id}>
              <div className={`flex items-end gap-2 mb-1 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-[#1B2B4B] flex items-center justify-center text-white text-sm flex-shrink-0">
                    🏠
                  </div>
                )}
                <div className={`max-w-[78%] px-4 py-2.5 rounded-2xl shadow-sm text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#dcf8c6] text-gray-800 rounded-br-none'
                    : 'bg-white text-gray-800 rounded-bl-none'
                }`}>
                  {m.text}
                  {m.booked && (
                    <div className="mt-2 pt-2 border-t border-green-200 text-green-700 text-xs font-medium">
                      ✅ Viewing booked & added to agent's calendar
                    </div>
                  )}
                </div>
              </div>

              {/* Property cards */}
              {m.properties && m.properties.length > 0 && (
                <div className="ml-10 mb-2 flex gap-3 overflow-x-auto pb-2">
                  {m.properties.map(p => <PropertyCard key={p.id} p={p} />)}
                </div>
              )}

              {/* Slot picker */}
              {m.slots && m.slots.length > 0 && (
                <div className="ml-10 mb-2 flex flex-col gap-1.5 max-w-sm">
                  <p className="text-xs text-gray-500 mb-1">Tap a slot to select it:</p>
                  {(m.slots as Slot[]).map((slot, idx) => (
                    <button
                      key={slot.id}
                      onClick={() => send(`I'll take slot ${idx + 1} — ${slot.label}`)}
                      className="text-left px-3 py-2 bg-white border border-[#C9A84C] rounded-xl text-sm text-[#1B2B4B] font-medium hover:bg-[#C9A84C] hover:text-white transition shadow-sm"
                    >
                      {idx + 1}. {slot.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>

        {/* Quick suggestions (shown when only welcome message) */}
        {messages.length === 1 && (
          <div className="px-4 py-2 bg-white/80 border-t border-gray-200 flex gap-2 overflow-x-auto">
            {suggestions.map(s => (
              <button
                key={s}
                onClick={() => send(s)}
                className="flex-shrink-0 px-3 py-1.5 border border-[#1B2B4B] text-[#1B2B4B] rounded-full text-xs hover:bg-[#1B2B4B] hover:text-white transition"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input bar */}
        <div className="bg-white px-3 py-2 flex items-center gap-2 border-t border-gray-200">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
            placeholder="Ask about properties, pricing, viewings…"
            className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1B2B4B]/30"
            disabled={loading}
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-full bg-[#1B2B4B] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#243B6E] transition flex-shrink-0"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 rotate-90">
              <path d="M2 21L23 12 2 3v7l15 2-15 2v7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
