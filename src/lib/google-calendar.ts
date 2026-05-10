import { google } from 'googleapis'
import { getSetting, setSetting } from './supabase'

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
]

export type TimeSlot = {
  id: string        // ISO string of start time (used as booking key)
  label: string     // e.g. "Sat, 11 Jan · 2:00 PM – 3:00 PM"
  start: string     // ISO
  end: string       // ISO
}

function makeOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
}

export function getAuthUrl(): string {
  const client = makeOAuthClient()
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  })
}

export async function exchangeCodeForTokens(code: string) {
  const client = makeOAuthClient()
  const { tokens } = await client.getToken(code)
  if (tokens.refresh_token) {
    await setSetting('google_refresh_token', tokens.refresh_token)
  }
  if (tokens.access_token) {
    await setSetting('google_access_token', tokens.access_token)
  }
  return tokens
}

async function getAuthenticatedClient() {
  const refreshToken = await getSetting('google_refresh_token')
  if (!refreshToken) throw new Error('Google Calendar not connected. Visit /admin to connect.')

  const client = makeOAuthClient()
  client.setCredentials({ refresh_token: refreshToken })
  return client
}

// Returns next 8 free 1-hour slots within working hours (Mon–Sat, 9am–6pm SGT)
export async function getFreeSlots(): Promise<TimeSlot[]> {
  const auth = await getAuthenticatedClient()
  const calendar = google.calendar({ version: 'v3', auth })

  // Look ahead 10 days
  const now = new Date()
  const lookAhead = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000)

  const { data } = await calendar.freebusy.query({
    requestBody: {
      timeMin: now.toISOString(),
      timeMax: lookAhead.toISOString(),
      timeZone: 'Asia/Singapore',
      items: [{ id: 'primary' }],
    },
  })

  const busyPeriods = data.calendars?.primary?.busy ?? []

  const slots: TimeSlot[] = []
  const cursor = new Date(now)
  // Round up to next full hour
  cursor.setMinutes(0, 0, 0)
  cursor.setHours(cursor.getHours() + 1)

  while (cursor < lookAhead && slots.length < 8) {
    const day = cursor.getDay() // 0=Sun
    const hour = cursor.getHours()

    // Mon–Sat, 9am–5pm (last slot starts at 5pm, ends 6pm)
    if (day !== 0 && hour >= 9 && hour <= 17) {
      const slotEnd = new Date(cursor.getTime() + 60 * 60 * 1000)

      const blocked = busyPeriods.some((b) => {
        const bs = new Date(b.start!)
        const be = new Date(b.end!)
        return cursor < be && slotEnd > bs
      })

      if (!blocked) {
        const fmt = new Intl.DateTimeFormat('en-SG', {
          weekday: 'short', day: 'numeric', month: 'short',
          hour: '2-digit', minute: '2-digit', hour12: true,
          timeZone: 'Asia/Singapore',
        })
        const endFmt = new Intl.DateTimeFormat('en-SG', {
          hour: '2-digit', minute: '2-digit', hour12: true,
          timeZone: 'Asia/Singapore',
        })
        slots.push({
          id: cursor.toISOString(),
          label: `${fmt.format(cursor)} – ${endFmt.format(slotEnd)}`,
          start: cursor.toISOString(),
          end: slotEnd.toISOString(),
        })
      }
    }

    cursor.setTime(cursor.getTime() + 60 * 60 * 1000)
  }

  return slots
}

export async function createViewingEvent(params: {
  clientName: string
  clientPhone: string
  propertyName: string
  start: string
  end: string
}): Promise<string> {
  const auth = await getAuthenticatedClient()
  const calendar = google.calendar({ version: 'v3', auth })

  const { data } = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: {
      summary: `🏠 Property Viewing – ${params.clientName}`,
      description: `Client: ${params.clientName}\nPhone: ${params.clientPhone}\nProperty: ${params.propertyName}\n\nBooked via Property AI Demo`,
      start: { dateTime: params.start, timeZone: 'Asia/Singapore' },
      end: { dateTime: params.end, timeZone: 'Asia/Singapore' },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 },
          { method: 'popup', minutes: 30 },
        ],
      },
    },
  })

  return data.id!
}

export async function isCalendarConnected(): Promise<boolean> {
  const token = await getSetting('google_refresh_token')
  return !!token
}
