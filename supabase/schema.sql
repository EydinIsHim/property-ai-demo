-- Run this in your Supabase SQL editor

-- Properties (populated from Excel upload)
CREATE TABLE IF NOT EXISTS properties (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  type text,                    -- HDB | Condo | Landed | Commercial
  price bigint,                 -- sale price SGD
  rental_price bigint,          -- monthly rental SGD
  area text,                    -- e.g. Tampines, Orchard, Jurong
  bedrooms int,
  bathrooms int,
  size_sqft int,
  floor_level text,
  mrt_nearby text,              -- e.g. "Tampines MRT (5 min walk)"
  schools_nearby text,          -- e.g. "Poi Ching School, SUTD"
  available boolean DEFAULT true,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Appointments booked by the AI
CREATE TABLE IF NOT EXISTS appointments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_phone text NOT NULL,
  client_email text,
  viewing_start timestamptz NOT NULL,
  viewing_end timestamptz NOT NULL,
  google_event_id text,         -- Calendar event ID for updates/cancellations
  status text DEFAULT 'pending', -- pending | confirmed | cancelled
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Google OAuth token storage (one row per agent)
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_properties_area ON properties(area);
CREATE INDEX IF NOT EXISTS idx_properties_bedrooms ON properties(bedrooms);
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(price);
CREATE INDEX IF NOT EXISTS idx_properties_available ON properties(available);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

-- Sample data so the demo works straight away
INSERT INTO properties (name, type, price, rental_price, area, bedrooms, bathrooms, size_sqft, floor_level, mrt_nearby, schools_nearby, available, description) VALUES
('Tampines Gem', 'HDB', 520000, 2400, 'Tampines', 4, 2, 1050, 'Mid (8th)', 'Tampines MRT (6 min walk)', 'Poi Ching School, Dunman Secondary', true, 'Well-maintained 4-room HDB with full renovation. Close to Tampines Mall and East Coast Park. Quiet floor with good ventilation.'),
('Orchard Heights', 'Condo', 2800000, 7500, 'Orchard', 3, 2, 1200, 'High (22nd)', 'Somerset MRT (3 min walk)', 'ISS International School, ACS Primary', true, 'Luxurious 3-bedroom condo in the heart of Orchard Road. Stunning city views, full condo facilities including pool and gym. Minutes from major malls.'),
('Jurong Lake View', 'Condo', 1100000, 3800, 'Jurong', 2, 2, 850, 'Mid (12th)', 'Chinese Garden MRT (8 min walk)', 'Rulang Primary, Yuan Ching Secondary', true, 'Modern 2-bedroom condo overlooking Jurong Lake. Great for young couples or investors. High rental demand area due to proximity to business hub.'),
('Bukit Timah Bungalow', 'Landed', 5500000, NULL, 'Bukit Timah', 5, 4, 4200, 'Landed', 'King Albert Park MRT (10 min drive)', 'Nanyang Primary, Methodist Girls School', true, 'Spacious detached bungalow in prestigious Bukit Timah enclave. Large private garden, 2-car garage. Rare freehold land. Minutes from Bukit Timah Nature Reserve.'),
('Bedok Cozy Nest', 'HDB', 430000, 1900, 'Bedok', 3, 1, 721, 'High (14th)', 'Bedok MRT (4 min walk)', 'Bedok View Secondary, Red Swastika School', true, 'High-floor 3-room HDB with panoramic views. Recently renovated kitchen and bathroom. Walking distance to Bedok Mall and food centre.'),
('Clementi Garden Suites', 'Condo', 1450000, 4200, 'Clementi', 3, 2, 980, 'Low (5th)', 'Clementi MRT (7 min walk)', 'NUS High School, Nan Hua Primary', true, 'Cosy 3-bedroom condo in family-friendly Clementi. Well-maintained development with tennis court and BBQ pits. Close to NUS and one-north business park.');
