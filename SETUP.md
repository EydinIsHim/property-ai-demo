# Property AI Demo — Setup Guide

## Step 1 — Supabase
1. Go to supabase.com → New project
2. Open SQL Editor → paste the contents of `supabase/schema.sql` → Run
3. Go to Settings → API → copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`

## Step 2 — Anthropic API
1. Go to console.anthropic.com → API Keys → Create Key
2. Add to `.env.local` as `ANTHROPIC_API_KEY`

## Step 3 — Google Calendar OAuth
1. Go to console.cloud.google.com
2. Create a new project (or use existing)
3. APIs & Services → Library → search "Google Calendar API" → Enable
4. APIs & Services → Credentials → Create Credentials → OAuth Client ID
5. Application type: Web application
6. Add Authorized redirect URIs:
   - `http://localhost:3000/api/calendar/callback` (for local testing)
   - `https://YOUR-VERCEL-APP.vercel.app/api/calendar/callback` (for production)
7. Copy Client ID → `GOOGLE_CLIENT_ID`
8. Copy Client Secret → `GOOGLE_CLIENT_SECRET`
9. Set `GOOGLE_REDIRECT_URI` to your production URL + `/api/calendar/callback`

## Step 4 — Run locally
```bash
cp .env.local.example .env.local
# Fill in your values in .env.local

npm install
npm run dev
# Open http://localhost:3000
```

## Step 5 — Connect Google Calendar
1. Go to http://localhost:3000/admin
2. Click "Connect Google Calendar"
3. Sign in with the agent's Google account
4. Done — the AI now reads their calendar for free slots

## Step 6 — Deploy to Vercel
1. Push this folder to GitHub
2. Go to vercel.com → New Project → import your repo
3. Add all `.env.local` values as Environment Variables in Vercel
4. Deploy → you get a live URL to share with clients

## Step 7 — Upload property listings
1. Create an Excel file with these columns:
   `Name, Type, Sale Price (SGD), Rental Price (SGD), Area, Bedrooms, Bathrooms, Size (sqft), Floor Level, MRT Nearby, Schools Nearby, Available, Description`
2. Go to /admin → Upload Excel
3. Listings are live instantly — no restart needed

## How the demo works
- Client visits your Vercel link
- Asks "3-bed condo under $2M near an MRT"
- AI searches your Supabase listings and shows matching property cards
- Client asks "Can I view this weekend?"
- AI checks the seller's Google Calendar for free slots
- Client picks a slot → AI books it → Event appears in seller's Google Calendar
- If AI can't help → "Let me connect you with our agent"
