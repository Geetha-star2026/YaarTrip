import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { destination_id } = await request.json();

  if (!destination_id) {
    return NextResponse.json({ error: "Missing destination_id" }, { status: 400 });
  }

  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: destination } = await supabase
    .from("destination_options")
    .select("id, trip_id, added_by_member_id")
    .eq("id", destination_id)
    .single();

  if (!destination) {
    return NextResponse.json({ error: "Destination not found" }, { status: 404 });
  }
  if (destination.added_by_member_id === null) {
    return NextResponse.json({ error: "Cannot dismiss an organizer-added destination" }, { status: 400 });
  }

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", destination.trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not organizer" }, { status: 403 });
  }
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Can only dismiss during ballot-building" }, { status: 409 });
  }

  const { error } = await supabase
    .from("destination_options")
    .delete()
    .eq("id", destination_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true }, { status: 200 });
}
