-- YaarTrip MVP Schema
-- All writes go through Edge Functions with service_role key.
-- RLS allows public SELECT only.

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  organizer_id UUID NOT NULL REFERENCES auth.users(id),
  date_window_start DATE NOT NULL,
  date_window_end DATE NOT NULL,
  group_size INT NOT NULL DEFAULT 6,
  origin_city TEXT,
  stage TEXT NOT NULL DEFAULT 'dates_open'
    CHECK (stage IN ('dates_open', 'voting_open', 'confirmed')),
  locked_date_start DATE,
  locked_date_end DATE,
  confirmed_destination_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_trips_slug ON trips(slug);
CREATE INDEX idx_trips_organizer ON trips(organizer_id);

CREATE TABLE trip_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  member_token TEXT NOT NULL,
  is_organizer BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_color TEXT NOT NULL DEFAULT '#534AB7',
  status TEXT NOT NULL DEFAULT 'joined'
    CHECK (status IN ('joined', 'dates_submitted', 'voted')),
  submission_rank INT,
  flight_booked BOOLEAN NOT NULL DEFAULT FALSE,
  hotel_booked BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dates_submitted_at TIMESTAMPTZ,
  voted_at TIMESTAMPTZ,
  UNIQUE(trip_id, member_token)
);

CREATE INDEX idx_members_trip ON trip_members(trip_id);
CREATE INDEX idx_members_token ON trip_members(member_token);

CREATE TABLE date_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES trip_members(id) ON DELETE CASCADE,
  available_start DATE NOT NULL,
  available_end DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(trip_id, member_id, available_start, available_end)
);

CREATE INDEX idx_dates_trip ON date_submissions(trip_id);
CREATE INDEX idx_dates_member ON date_submissions(member_id);

CREATE TABLE destination_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  vibe TEXT,
  type TEXT,
  type_bg TEXT,
  type_color TEXT,
  image_url TEXT,
  cost_estimate TEXT,
  travel_time TEXT,
  weather TEXT,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_destinations_trip ON destination_options(trip_id);

CREATE TABLE destination_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES trip_members(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destination_options(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(trip_id, member_id)
);

CREATE INDEX idx_votes_trip ON destination_votes(trip_id);
CREATE INDEX idx_votes_destination ON destination_votes(destination_id);

-- Add FK for confirmed_destination_id now that destination_options exists
ALTER TABLE trips
  ADD CONSTRAINT fk_confirmed_destination
  FOREIGN KEY (confirmed_destination_id) REFERENCES destination_options(id);

-- ============================================================
-- RLS — Public SELECT only, no direct INSERT/UPDATE/DELETE
-- All writes go through Edge Functions using service_role key
-- ============================================================

ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE date_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE destination_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE destination_votes ENABLE ROW LEVEL SECURITY;

-- trips: anyone can read
CREATE POLICY "Public read trips" ON trips
  FOR SELECT USING (true);

-- trip_members: anyone can read
CREATE POLICY "Public read members" ON trip_members
  FOR SELECT USING (true);

-- date_submissions: anyone can read
CREATE POLICY "Public read dates" ON date_submissions
  FOR SELECT USING (true);

-- destination_options: anyone can read
CREATE POLICY "Public read destinations" ON destination_options
  FOR SELECT USING (true);

-- destination_votes: anyone can read
CREATE POLICY "Public read votes" ON destination_votes
  FOR SELECT USING (true);

-- ============================================================
-- REALTIME — Enable for live dashboard updates
-- ============================================================
-- Run in Supabase Dashboard: Database > Replication
-- Enable realtime for: trips, trip_members, date_submissions, destination_votes

-- ============================================================
-- UPDATED_AT TRIGGER for trips
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trips_updated_at
  BEFORE UPDATE ON trips
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
