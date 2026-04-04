import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { trip_id, member_token, dates } = await request.json();

  if (!trip_id || !member_token || !dates || !Array.isArray(dates) || dates.length === 0) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Find member and trip
  const { data: member } = await supabase
    .from("trip_members")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  // Validate dates are within trip's date window
  const { data: trip } = await supabase
    .from("trips")
    .select("date_window_start, date_window_end, stage")
    .eq("id", trip_id)
    .single();

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  if (trip.stage !== "dates_open") {
    return NextResponse.json({ error: "Dates are already locked" }, { status: 400 });
  }

  const windowStart = trip.date_window_start;
  const windowEnd = trip.date_window_end;
  const invalidDates = dates.filter((d: string) => d < windowStart || d > windowEnd);

  if (invalidDates.length > 0) {
    return NextResponse.json(
      { error: `Dates outside trip window: ${invalidDates.join(", ")}` },
      { status: 400 }
    );
  }

  // Delete old submissions (for re-submission)
  await supabase
    .from("date_submissions")
    .delete()
    .eq("trip_id", trip_id)
    .eq("member_id", member.id);

  // Calculate submission rank
  const { count } = await supabase
    .from("trip_members")
    .select("*", { count: "exact", head: true })
    .eq("trip_id", trip_id)
    .eq("status", "dates_submitted");

  const rank = (count || 0) + 1;

  // Insert new date submissions
  // Group consecutive dates into ranges
  const sortedDates = [...dates].sort();
  const ranges: { start: string; end: string }[] = [];
  let rangeStart = sortedDates[0];
  let rangeEnd = sortedDates[0];

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(rangeEnd + "T00:00:00");
    const curr = new Date(sortedDates[i] + "T00:00:00");
    if (curr.getTime() - prev.getTime() === 86400000) {
      rangeEnd = sortedDates[i];
    } else {
      ranges.push({ start: rangeStart, end: rangeEnd });
      rangeStart = sortedDates[i];
      rangeEnd = sortedDates[i];
    }
  }
  ranges.push({ start: rangeStart, end: rangeEnd });

  const insertRows = ranges.map((r) => ({
    trip_id,
    member_id: member.id,
    available_start: r.start,
    available_end: r.end,
  }));

  const { error: insertError } = await supabase
    .from("date_submissions")
    .insert(insertRows);

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Update member status
  await supabase
    .from("trip_members")
    .update({
      status: "dates_submitted",
      submission_rank: rank,
      dates_submitted_at: new Date().toISOString(),
    })
    .eq("id", member.id);

  return NextResponse.json({ success: true, ranges });
}
