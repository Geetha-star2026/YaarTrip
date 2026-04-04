import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json();
  const { trip_id, name, vibe, type, type_bg, type_color, cost_estimate, travel_time, display_order } = body;

  if (!trip_id || !name) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Verify organizer
  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id")
    .eq("id", trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { data: destination, error } = await supabase
    .from("destination_options")
    .insert({
      trip_id,
      name,
      vibe: vibe || null,
      type: type || null,
      type_bg: type_bg || null,
      type_color: type_color || null,
      cost_estimate: cost_estimate || null,
      travel_time: travel_time || null,
      display_order: display_order || 0,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ destination }, { status: 201 });
}
