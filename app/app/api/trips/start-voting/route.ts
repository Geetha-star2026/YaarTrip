import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { trip_id } = await request.json();

  if (!trip_id) {
    return NextResponse.json({ error: "Missing trip_id" }, { status: 400 });
  }

  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  if (trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not organizer" }, { status: 403 });
  }
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Not in ballot-building" }, { status: 409 });
  }

  const { count } = await supabase
    .from("destination_options")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", trip_id);

  if (!count || count === 0) {
    return NextResponse.json(
      { error: "Add at least one destination before starting voting" },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("trips")
    .update({ voting_started_at: new Date().toISOString() })
    .eq("id", trip_id)
    .is("voting_started_at", null);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true }, { status: 200 });
}
