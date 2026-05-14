import { createClient } from "@supabase/supabase-js";

const BACKSTOP_HOURS = 24;

/**
 * Idempotent: sets trips.voting_started_at = now() if any advance condition is met.
 * Advance conditions:
 *   (a) every non-organizer member has proposed (added a destination) OR passed,
 *   (b) voting_open_at + 24h < now() (backstop).
 * Organizer's manual "Start voting" is handled by a separate API route.
 * Returns true if this call set voting_started_at, false otherwise.
 */
export async function maybeAdvanceToVoting(tripId: string): Promise<boolean> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("stage, voting_open_at, voting_started_at")
    .eq("id", tripId)
    .single();

  if (!trip) return false;
  if (trip.stage !== "voting_open") return false;
  if (trip.voting_started_at !== null) return false;
  if (trip.voting_open_at === null) return false;

  const openedAt = new Date(trip.voting_open_at).getTime();
  const backstopElapsed = Date.now() - openedAt >= BACKSTOP_HOURS * 60 * 60 * 1000;

  let advance = backstopElapsed;

  if (!advance) {
    const { data: members } = await supabase
      .from("trip_members")
      .select("id, is_organizer, passed_on_proposing")
      .eq("trip_id", tripId);

    if (!members || members.length === 0) return false;

    const nonOrganizers = members.filter((m) => !m.is_organizer);
    if (nonOrganizers.length === 0) {
      advance = true;
    } else {
      const nonOrgIds = nonOrganizers.map((m) => m.id);
      const { data: adds } = await supabase
        .from("destination_options")
        .select("added_by_member_id")
        .eq("trip_id", tripId)
        .in("added_by_member_id", nonOrgIds);

      const addedByMemberIds = new Set((adds ?? []).map((d) => d.added_by_member_id));
      advance = nonOrganizers.every(
        (m) => m.passed_on_proposing || addedByMemberIds.has(m.id)
      );
    }
  }

  if (!advance) return false;

  const { count: destCount } = await supabase
    .from("destination_options")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", tripId);
  if ((destCount ?? 0) === 0) return false;

  const { error } = await supabase
    .from("trips")
    .update({ voting_started_at: new Date().toISOString() })
    .eq("id", tripId)
    .is("voting_started_at", null); // idempotent guard — no-op if already set

  return !error;
}
