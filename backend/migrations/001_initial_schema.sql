-- Initial schema for Event Ticket Booking System
-- Monetary values (ticket_price, total_price) are stored in integer INR paise (1 INR = 100 paise).
-- All timestamps are stored in UTC (TIMESTAMPTZ).

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (char_length(trim(code)) > 0),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  venue TEXT NOT NULL CHECK (char_length(trim(venue)) > 0),
  category TEXT NOT NULL CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  starts_at TIMESTAMPTZ NOT NULL,
  ticket_price INTEGER NOT NULL CHECK (ticket_price > 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets INTEGER NOT NULL CHECK (tickets > 0),
  total_price INTEGER NOT NULL CHECK (total_price > 0),
  booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  cancelled_at TIMESTAMPTZ NULL,
  CONSTRAINT chk_bookings_cancelled_at CHECK (
    (status = 'cancelled' AND cancelled_at IS NOT NULL)
    OR (status = 'confirmed' AND cancelled_at IS NULL)
  )
);

-- Indexes for upcoming events, event search, and user bookings
CREATE INDEX idx_events_starts_at ON events (starts_at);
CREATE INDEX idx_events_category_starts_at ON events (category, starts_at);
CREATE INDEX idx_events_ticket_price ON events (ticket_price);
CREATE INDEX idx_bookings_user_booked_at ON bookings (user_id, booked_at DESC);
CREATE INDEX idx_bookings_event_id ON bookings (event_id);

-- Lock down public Supabase API access while leaving postgres backend role unaffected
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
