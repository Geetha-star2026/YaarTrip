import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { trip_id, member_token, conflict } = await request.json();

  if (!trip_id || !member_token || typeof conflict !== "boolean") {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: member } = await supabase
    .from("trip_members")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (!member) {
    return NextResponse.json({ error: "Member not found for this trip" }, { status: 404 });
  }

  let newStatus: string;
  if (conflict) {
    newStatus = "window_conflict";
  } else {
    const { data: existing } = await supabase
      .from("date_submissions")
      .select("id")
      .eq("member_id", member.id)
      .limit(1)
      .maybeSingle();
    newStatus = existing ? "dates_submitted" : "joined";
  }

  const { error: updateErr } = await supabase
    .from("trip_members")
    .update({ status: newStatus })
    .eq("id", member.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, status: newStatus });
}
