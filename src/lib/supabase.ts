import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export type Property = {
  id: string
  name: string
  type: string | null
  price: number | null
  rental_price: number | null
  area: string | null
  bedrooms: number | null
  bathrooms: number | null
  size_sqft: number | null
  floor_level: string | null
  mrt_nearby: string | null
  schools_nearby: string | null
  available: boolean
  description: string | null
}

export type Appointment = {
  id: string
  property_id: string | null
  client_name: string
  client_phone: string
  client_email: string | null
  viewing_start: string
  viewing_end: string
  google_event_id: string | null
  status: string
  notes: string | null
  created_at: string
}

export async function searchProperties(filters: {
  budget_max?: number
  budget_min?: number
  bedrooms?: number
  area?: string
  property_type?: string
  is_rental?: boolean
}): Promise<Property[]> {
  let query = supabase
    .from('properties')
    .select('*')
    .eq('available', true)

  if (filters.is_rental) {
    query = query.not('rental_price', 'is', null)
    if (filters.budget_max) query = query.lte('rental_price', filters.budget_max)
    if (filters.budget_min) query = query.gte('rental_price', filters.budget_min)
  } else {
    if (filters.budget_max) query = query.lte('price', filters.budget_max)
    if (filters.budget_min) query = query.gte('price', filters.budget_min)
  }

  if (filters.bedrooms) query = query.gte('bedrooms', filters.bedrooms)
  if (filters.area) query = query.ilike('area', `%${filters.area}%`)
  if (filters.property_type) query = query.ilike('type', `%${filters.property_type}%`)

  const { data, error } = await query.limit(4).order('price', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getSetting(key: string): Promise<string | null> {
  const { data } = await supabase.from('settings').select('value').eq('key', key).single()
  return data?.value ?? null
}

export async function setSetting(key: string, value: string) {
  await supabase.from('settings').upsert({ key, value, updated_at: new Date().toISOString() })
}

export async function saveAppointment(appt: Omit<Appointment, 'id' | 'created_at'>): Promise<Appointment> {
  const { data, error } = await supabase.from('appointments').insert(appt).select().single()
  if (error) throw error
  return data
}

export async function getAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('*, properties(name, area)')
    .order('viewing_start', { ascending: true })
  if (error) throw error
  return data ?? []
}
