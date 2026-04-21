import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { trip_id, locked_date_start, locked_date_end } = await request.json();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Verify user is organizer
  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, group_size")
    .eq("id", trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  // Validate group size matches member count
  const { data: allMembers } = await supabase
    .from("trip_members")
    .select("id, status")
    .eq("trip_id", trip_id);

  const memberCount = allMembers?.length || 0;

  if (memberCount !== trip.group_size) {
    const msg = memberCount < trip.group_size
      ? `Missing few. Please check (${memberCount} of ${trip.group_size} joined)`
      : `More members in group than original created. Please check (${memberCount} of ${trip.group_size})`;
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // Validate all members have submitted dates
  const allSubmitted = allMembers?.every(
    (m) => m.status === "dates_submitted" || m.status === "voted"
  );

  if (!allSubmitted) {
    return NextResponse.json(
      { error: "Not all members have submitted their dates yet" },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("trips")
    .update({
      stage: "voting_open",
      locked_date_start,
      locked_date_end,
      voting_open_at: new Date().toISOString(),
    })
    .eq("id", trip_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
