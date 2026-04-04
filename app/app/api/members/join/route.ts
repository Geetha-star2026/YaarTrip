import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAvatarColor } from "@/lib/utils/colors";

export async function POST(request: Request) {
  const body = await request.json();
  const { trip_id, member_token, display_name } = body;

  if (!trip_id || !member_token || !display_name) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Check if member already exists for this trip
  const { data: existing } = await supabase
    .from("trip_members")
    .select("*")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (existing) {
    return NextResponse.json({ member: existing });
  }

  // Count existing members to assign avatar color
  const { count } = await supabase
    .from("trip_members")
    .select("*", { count: "exact", head: true })
    .eq("trip_id", trip_id);

  const { data: member, error } = await supabase
    .from("trip_members")
    .insert({
      trip_id,
      display_name: display_name.trim(),
      member_token,
      is_organizer: false,
      avatar_color: getAvatarColor(count || 0),
      status: "joined",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ member }, { status: 201 });
}
