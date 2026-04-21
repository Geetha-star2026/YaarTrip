-- 004_ballot_building.sql
-- Ballot-building sub-phase inside voting_open.
-- voting_started_at NULL = members can add/pass one destination. SET = voting live, ballot frozen.

BEGIN;

ALTER TABLE trips
  ADD COLUMN voting_open_at     TIMESTAMPTZ,
  ADD COLUMN voting_started_at  TIMESTAMPTZ;

-- Backfill: trips already past dates_open skip ballot-building entirely.
UPDATE trips
   SET voting_open_at    = COALESCE(updated_at, created_at),
       voting_started_at = COALESCE(updated_at, created_at)
 WHERE stage IN ('voting_open', 'confirmed');

ALTER TABLE destination_options
  ADD COLUMN added_by_member_id UUID REFERENCES trip_members(id) ON DELETE CASCADE,
  ADD COLUMN member_pitch       TEXT;

ALTER TABLE destination_options
  ADD CONSTRAINT member_pitch_length
  CHECK (member_pitch IS NULL OR char_length(member_pitch) BETWEEN 1 AND 60);

-- One member-added destination per member (organizer-added rows have NULL added_by_member_id and are excluded).
CREATE UNIQUE INDEX uniq_member_added_destination
  ON destination_options (trip_id, added_by_member_id)
  WHERE added_by_member_id IS NOT NULL;

ALTER TABLE trip_members
  ADD COLUMN passed_on_proposing BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
