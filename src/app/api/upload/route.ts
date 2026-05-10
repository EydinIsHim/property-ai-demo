import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { supabase } from '@/lib/supabase'

// Expected Excel columns (case-insensitive, spaces/underscores flexible)
const COL_MAP: Record<string, string> = {
  'name':                    'name',
  'type':                    'type',
  'sale price':              'price',
  'sale price (sgd)':        'price',
  'price':                   'price',
  'rental price':            'rental_price',
  'rental price (sgd)':      'rental_price',
  'rental':                  'rental_price',
  'area':                    'area',
  'district':                'area',
  'bedrooms':                'bedrooms',
  'beds':                    'bedrooms',
  'bathrooms':               'bathrooms',
  'baths':                   'bathrooms',
  'size (sqft)':             'size_sqft',
  'size sqft':               'size_sqft',
  'sqft':                    'size_sqft',
  'floor level':             'floor_level',
  'floor':                   'floor_level',
  'mrt nearby':              'mrt_nearby',
  'mrt':                     'mrt_nearby',
  'schools nearby':          'schools_nearby',
  'schools':                 'schools_nearby',
  'available':               'available',
  'description':             'description',
  'remarks':                 'description',
}

function normaliseKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[_]+/g, ' ')
}

function parseBoolean(val: unknown): boolean {
  if (typeof val === 'boolean') return val
  if (typeof val === 'string') return ['yes', 'true', '1', 'y'].includes(val.toLowerCase())
  if (typeof val === 'number') return val !== 0
  return true
}

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

  const buffer = Buffer.from(await file.arrayBuffer())
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)

  if (rows.length === 0) return NextResponse.json({ error: 'Sheet is empty' }, { status: 400 })

  const records = rows.map((row) => {
    const record: Record<string, unknown> = { available: true }
    for (const [rawKey, value] of Object.entries(row)) {
      const normKey = normaliseKey(rawKey)
      const dbField = COL_MAP[normKey]
      if (!dbField) continue

      if (dbField === 'available') {
        record[dbField] = parseBoolean(value)
      } else if (['price', 'rental_price', 'bedrooms', 'bathrooms', 'size_sqft'].includes(dbField)) {
        const num = Number(value)
        record[dbField] = isNaN(num) || value === '' ? null : num
      } else {
        record[dbField] = value === '' ? null : String(value)
      }
    }
    return record
  }).filter((r) => r.name) // skip rows without a name

  if (records.length === 0) {
    return NextResponse.json({ error: 'No valid rows found. Make sure your sheet has a "Name" column.' }, { status: 400 })
  }

  // Clear existing properties and insert fresh batch
  await supabase.from('properties').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  const { error } = await supabase.from('properties').insert(records)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ inserted: records.length })
}
