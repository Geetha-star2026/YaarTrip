import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

export async function POST(request: Request) {
  const { trip_id, member_token } = await request.json();

  if (!trip_id || !member_token) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Not in ballot-building" }, { status: 409 });
  }

  const { data: member } = await supabase
    .from("trip_members")
    .select("id, is_organizer")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 403 });
  if (member.is_organizer) {
    return NextResponse.json({ error: "Organizer does not pass" }, { status: 400 });
  }

  const { data: existingAdd } = await supabase
    .from("destination_options")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("added_by_member_id", member.id)
    .maybeSingle();

  if (existingAdd) {
    return NextResponse.json(
      { error: "You've already added a destination — can't pass now. Ask organizer to dismiss it first." },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("trip_members")
    .update({ passed_on_proposing: true })
    .eq("id", member.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await maybeAdvanceToVoting(trip_id);

  return NextResponse.json({ ok: true }, { status: 200 });
}
