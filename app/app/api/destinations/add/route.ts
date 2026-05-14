import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

export async function POST(request: Request) {
  const body = await request.json();
  const {
    trip_id,
    name,
    member_token,
    member_pitch,
    // Organizer-only enrichment fields (ignored on member-submitted adds):
    vibe,
    type,
    type_bg,
    type_color,
    cost_estimate,
    travel_time,
    display_order,
  } = body;

  if (!trip_id || !name || typeof name !== "string") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const trimmedName = name.trim();
  if (trimmedName.length === 0) {
    return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Two add paths:
  //   member_token present  → bare-name+pitch row (added_by_member_id = member's row id).
  //                           Works for any trip_member, including the organizer pitching from BallotBuildingPanel.
  //   no member_token       → rich-card row (added_by_member_id = null). Requires organizer auth session.
  let richCardPath = false;
  let memberRowId: string | null = null;

  if (member_token) {
    const { data: member } = await supabase
      .from("trip_members")
      .select("id")
      .eq("trip_id", trip_id)
      .eq("member_token", member_token)
      .single();

    if (!member) {
      return NextResponse.json({ error: "Not a member of this trip" }, { status: 403 });
    }
    memberRowId = member.id;
  } else {
    const authClient = await createAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user || user.id !== trip.organizer_id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    richCardPath = true;
  }

  // Ballot-building gate applies to EVERYONE (organizer included) on this route.
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json(
      { error: "Destinations can only be added during ballot-building" },
      { status: 409 }
    );
  }

  // Case-insensitive + trimmed dedupe on name (scoped to trip).
  const { data: existing } = await supabase
    .from("destination_options")
    .select("id, name")
    .eq("trip_id", trip_id);

  const collision = (existing ?? []).find(
    (d) => d.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );
  if (collision) {
    return NextResponse.json(
      { error: `"${collision.name}" is already on the ballot. Your slot is still free — add another, or upvote the existing one.` },
      { status: 409 }
    );
  }

  // Bare-name path validations (applies whenever the caller went through member_token,
  // including the organizer pitching from BallotBuildingPanel).
  if (!richCardPath) {
    if (!member_pitch || typeof member_pitch !== "string") {
      return NextResponse.json({ error: "member_pitch is required" }, { status: 400 });
    }
    const pitch = member_pitch.trim();
    if (pitch.length < 1 || pitch.length > 60) {
      return NextResponse.json({ error: "member_pitch must be 1–60 characters" }, { status: 400 });
    }

    // 1-per-member cap (partial unique index also enforces this at DB level).
    const { data: existingMemberAdd } = await supabase
      .from("destination_options")
      .select("id")
      .eq("trip_id", trip_id)
      .eq("added_by_member_id", memberRowId)
      .maybeSingle();

    if (existingMemberAdd) {
      return NextResponse.json(
        { error: "You've already added a destination for this trip" },
        { status: 409 }
      );
    }
  }

  const insertPayload = richCardPath
    ? {
        trip_id,
        name: trimmedName,
        vibe: vibe || null,
        type: type || null,
        type_bg: type_bg || null,
        type_color: type_color || null,
        cost_estimate: cost_estimate || null,
        travel_time: travel_time || null,
        display_order: display_order || 0,
        added_by_member_id: null,
        member_pitch: null,
      }
    : {
        trip_id,
        name: trimmedName,
        vibe: null,
        type: null,
        type_bg: null,
        type_color: null,
        cost_estimate: null,
        travel_time: null,
        display_order: 0,
        added_by_member_id: memberRowId,
        member_pitch: member_pitch!.trim(),
      };

  const { data: destination, error } = await supabase
    .from("destination_options")
    .insert(insertPayload)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Any bare-name add (member or organizer-via-panel) counts as a response and can
  // unblock auto-advance (e.g. organizer's add satisfies B1.1's dest-count guard).
  if (!richCardPath) {
    await maybeAdvanceToVoting(trip_id);
  }

  return NextResponse.json({ destination }, { status: 201 });
}
