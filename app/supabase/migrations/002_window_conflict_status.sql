-- 002: Allow 'window_conflict' as a trip_members.status value.
-- Additive: drops the existing CHECK constraint and recreates it with the new value.

ALTER TABLE trip_members
  DROP CONSTRAINT trip_members_status_check;

ALTER TABLE trip_members
  ADD CONSTRAINT trip_members_status_check
  CHECK (status IN ('joined', 'dates_submitted', 'voted', 'window_conflict'));
