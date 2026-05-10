'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

type Appointment = {
  id: string; client_name: string; client_phone: string
  viewing_start: string; viewing_end: string; status: string
  notes: string; properties?: { name: string; area: string }
}

function AdminContent() {
  const params = useSearchParams()
  const calendarStatus = params.get('calendar')

  const [uploading, setUploading] = useState(false)
  const [uploadResult, setUploadResult] = useState<string | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [calendarConnected, setCalendarConnected] = useState(false)

  useEffect(() => {
    fetch('/api/admin/status').then(r => r.json()).then(d => {
      setCalendarConnected(d.calendarConnected)
      setAppointments(d.appointments ?? [])
    }).catch(() => {})
  }, [])

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadResult(null)
    const fd = new FormData()
    fd.append('file', file)
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (data.error) setUploadResult(`❌ ${data.error}`)
      else setUploadResult(`✅ ${data.inserted} properties uploaded successfully`)
    } catch {
      setUploadResult('❌ Upload failed. Try again.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-[#1B2B4B] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏠</span>
          <div>
            <div className="text-white font-bold">Property AI — Agent Panel</div>
            <div className="text-white/50 text-xs">Manage listings, calendar & bookings</div>
          </div>
        </div>
        <a href="/" className="text-[#C9A84C] text-sm hover:underline">View Demo Chat →</a>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

        {/* Calendar banner */}
        {calendarStatus === 'connected' && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-green-800 text-sm">
            ✅ Google Calendar connected successfully! The AI will now check your availability when clients want to book viewings.
          </div>
        )}
        {calendarStatus === 'error' && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-800 text-sm">
            ❌ Google Calendar connection failed. Please try again.
          </div>
        )}

        {/* Google Calendar */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-[#1B2B4B] mb-1">📅 Google Calendar</h2>
          <p className="text-gray-500 text-sm mb-4">
            Connect your Google Calendar so the AI can check your free slots and book viewings directly.
            Just keep your calendar up to date — the AI reads your free time automatically.
          </p>
          {calendarConnected ? (
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 bg-green-500 rounded-full" />
              <span className="text-green-700 font-medium text-sm">Calendar connected</span>
              <a href="/api/calendar/auth" className="ml-auto text-xs text-gray-400 hover:underline">Reconnect</a>
            </div>
          ) : (
            <a
              href="/api/calendar/auth"
              className="inline-flex items-center gap-2 bg-[#1B2B4B] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#243B6E] transition"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z"/>
              </svg>
              Connect Google Calendar
            </a>
          )}
        </div>

        {/* Excel upload */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-[#1B2B4B] mb-1">📊 Property Listings</h2>
          <p className="text-gray-500 text-sm mb-2">
            Upload an Excel file to update the listings database. All existing listings will be replaced.
          </p>
          <div className="bg-gray-50 rounded-xl p-3 mb-4 text-xs text-gray-500 font-mono">
            Required columns: Name · Type · Sale Price (SGD) · Rental Price (SGD) · Area · Bedrooms · Bathrooms · Size (sqft) · Floor Level · MRT Nearby · Schools Nearby · Available · Description
          </div>
          <label className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition ${
            uploading
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-[#C9A84C] text-[#1B2B4B] hover:bg-[#b8943e]'
          }`}>
            {uploading ? 'Uploading…' : '⬆ Upload Excel (.xlsx)'}
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleUpload} disabled={uploading} className="hidden" />
          </label>
          {uploadResult && (
            <p className="mt-3 text-sm">{uploadResult}</p>
          )}
        </div>

        {/* Appointments */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-[#1B2B4B] mb-4">🗓 Booked Viewings</h2>
          {appointments.length === 0 ? (
            <p className="text-gray-400 text-sm">No viewings booked yet. They'll appear here once clients book via the chat.</p>
          ) : (
            <div className="space-y-3">
              {appointments.map(a => (
                <div key={a.id} className="border border-gray-100 rounded-xl p-4 flex items-start gap-4">
                  <div className="w-10 h-10 bg-[#1B2B4B]/10 rounded-xl flex items-center justify-center text-lg flex-shrink-0">
                    👤
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-[#1B2B4B] text-sm">{a.client_name}</span>
                      <span className="text-gray-400 text-xs">{a.client_phone}</span>
                      <span className={`ml-auto text-xs px-2 py-0.5 rounded-full font-medium ${
                        a.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {a.status}
                      </span>
                    </div>
                    {a.properties && (
                      <div className="text-xs text-gray-500">🏠 {a.properties.name} · {a.properties.area}</div>
                    )}
                    <div className="text-xs text-gray-500 mt-0.5">
                      📅 {new Date(a.viewing_start).toLocaleString('en-SG', {
                        weekday: 'short', day: 'numeric', month: 'short',
                        hour: '2-digit', minute: '2-digit', hour12: true,
                        timeZone: 'Asia/Singapore'
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

export default function AdminPage() {
  return (
    <Suspense>
      <AdminContent />
    </Suspense>
  )
}
