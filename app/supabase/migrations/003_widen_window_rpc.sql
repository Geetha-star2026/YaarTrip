-- 003: Atomic widen of a trip's date window + reset of window_conflict statuses.
-- Enforces widen-only (new_start <= old_start, new_end >= old_end) and stage = 'dates_open'.

CREATE OR REPLACE FUNCTION widen_trip_window(
  p_trip_id UUID,
  p_new_start DATE,
  p_new_end DATE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $fn$
DECLARE
  v_old_start DATE;
  v_old_end DATE;
  v_stage TEXT;
BEGIN
  SELECT date_window_start, date_window_end, stage
  INTO v_old_start, v_old_end, v_stage
  FROM trips
  WHERE id = p_trip_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;

  IF v_stage <> 'dates_open' THEN
    RAISE EXCEPTION 'Trip is not in dates_open stage';
  END IF;

  IF p_new_start > v_old_start OR p_new_end < v_old_end THEN
    RAISE EXCEPTION 'Dates can only be widened, not shrunk';
  END IF;

  IF p_new_end < p_new_start THEN
    RAISE EXCEPTION 'End date must be on or after start date';
  END IF;

  -- No-op if dates are identical
  IF p_new_start = v_old_start AND p_new_end = v_old_end THEN
    RETURN;
  END IF;

  UPDATE trips
    SET date_window_start = p_new_start,
        date_window_end = p_new_end
    WHERE id = p_trip_id;

  -- Reset window_conflict members: revert to dates_submitted if they had submissions, else joined.
  UPDATE trip_members tm
    SET status = CASE
      WHEN EXISTS (SELECT 1 FROM date_submissions ds WHERE ds.member_id = tm.id)
        THEN 'dates_submitted'
      ELSE 'joined'
    END
    WHERE tm.trip_id = p_trip_id
      AND tm.status = 'window_conflict';
END;
$fn$;
