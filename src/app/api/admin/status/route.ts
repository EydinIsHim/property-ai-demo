import { NextResponse } from 'next/server'
import { isCalendarConnected } from '@/lib/google-calendar'
import { getAppointments } from '@/lib/supabase'

export async function GET() {
  const [calendarConnected, appointments] = await Promise.all([
    isCalendarConnected().catch(() => false),
    getAppointments().catch(() => []),
  ])
  return NextResponse.json({ calendarConnected, appointments })
}
