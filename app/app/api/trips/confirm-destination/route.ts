import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { trip_id } = await request.json();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id")
    .eq("id", trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  // Ensure all members have voted before confirming
  const { data: members } = await supabase
    .from("trip_members")
    .select("id")
    .eq("trip_id", trip_id);

  const { data: votes } = await supabase
    .from("destination_votes")
    .select("destination_id, member_id")
    .eq("trip_id", trip_id);

  if (!votes || votes.length === 0) {
    return NextResponse.json({ error: "No votes cast yet" }, { status: 400 });
  }

  const memberCount = members?.length || 0;
  const votedMemberIds = new Set(votes.map((v) => v.member_id));
  if (votedMemberIds.size < memberCount) {
    return NextResponse.json(
      { error: `Waiting for all yaars to vote (${votedMemberIds.size}/${memberCount})` },
      { status: 400 }
    );
  }

  // Tally votes
  const tally: Record<string, number> = {};
  for (const v of votes) {
    tally[v.destination_id] = (tally[v.destination_id] || 0) + 1;
  }

  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const topCount = sorted[0][1];

  // Check for tie
  const tiedDestinations = sorted.filter(([, count]) => count === topCount);
  const isTie = tiedDestinations.length > 1;

  const winnerId = sorted[0][0];

  if (isTie) {
    // Tie: move to confirmed stage but don't set a destination
    // Results page will detect the tie from vote data
    const { error } = await supabase
      .from("trips")
      .update({ stage: "confirmed" })
      .eq("id", trip_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, is_tie: true });
  }

  // Clear winner — confirm the trip with destination
  const { error } = await supabase
    .from("trips")
    .update({
      stage: "confirmed",
      confirmed_destination_id: winnerId,
    })
    .eq("id", trip_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, is_tie: false, winner_id: winnerId });
}
