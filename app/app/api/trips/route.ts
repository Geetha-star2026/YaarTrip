import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { generateSlug } from "@/lib/utils/slug";
import { getAvatarColor } from "@/lib/utils/colors";

export async function POST(request: Request) {
  const supabase = await createClient();

  // Verify organizer is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json();
  const { name, date_window_start, date_window_end, group_size, origin_city, member_token } =
    body;

  if (!name || !date_window_start || !date_window_end || !group_size) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const groupSizeNum = Number(group_size);
  if (!Number.isInteger(groupSizeNum) || groupSizeNum < 2 || groupSizeNum > 20) {
    return NextResponse.json(
      { error: "Group size must be a whole number between 2 and 20." },
      { status: 400 }
    );
  }

  // Use service role client for writes (bypasses RLS)
  const serviceClient = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Generate slug with retry on collision
  let slug = generateSlug();
  let retries = 3;
  while (retries > 0) {
    const { data: existing } = await serviceClient
      .from("trips")
      .select("id")
      .eq("slug", slug)
      .single();

    if (!existing) break;
    slug = generateSlug();
    retries--;
  }

  // Create trip
  const { data: trip, error: tripError } = await serviceClient
    .from("trips")
    .insert({
      slug,
      name,
      organizer_id: user.id,
      date_window_start,
      date_window_end,
      group_size: groupSizeNum,
      origin_city: origin_city || null,
      stage: "dates_open",
    })
    .select()
    .single();

  if (tripError) {
    return NextResponse.json({ error: tripError.message }, { status: 500 });
  }

  // Add organizer as first member
  const { error: memberError } = await serviceClient
    .from("trip_members")
    .insert({
      trip_id: trip.id,
      display_name: user.email?.split("@")[0] || "Organizer",
      member_token: member_token || `organizer_${user.id}`,
      is_organizer: true,
      avatar_color: getAvatarColor(0),
      status: "joined",
    });

  if (memberError) {
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  return NextResponse.json({ trip }, { status: 201 });
}
