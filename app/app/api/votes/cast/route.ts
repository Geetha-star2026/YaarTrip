import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { trip_id, member_token, destination_id } = await request.json();

  if (!trip_id || !member_token || !destination_id) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Find member
  const { data: member } = await supabase
    .from("trip_members")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Upsert vote (allows vote change)
  const { data: existingVote } = await supabase
    .from("destination_votes")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("member_id", member.id)
    .single();

  if (existingVote) {
    await supabase
      .from("destination_votes")
      .update({ destination_id })
      .eq("id", existingVote.id);
  } else {
    await supabase.from("destination_votes").insert({
      trip_id,
      member_id: member.id,
      destination_id,
    });
  }

  // Update member status
  await supabase
    .from("trip_members")
    .update({ status: "voted", voted_at: new Date().toISOString() })
    .eq("id", member.id);

  return NextResponse.json({ success: true });
}
