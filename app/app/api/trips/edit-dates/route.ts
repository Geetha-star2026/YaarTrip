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
  const { trip_id, widen, date_window_start, date_window_end } = body;

  if (!trip_id) {
    return NextResponse.json({ error: "Missing trip_id" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage")
    .eq("id", trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  if (widen === true) {
    if (!date_window_start || !date_window_end) {
      return NextResponse.json(
        { error: "Missing date_window_start or date_window_end" },
        { status: 400 }
      );
    }

    if (trip.stage !== "dates_open") {
      return NextResponse.json(
        { error: "Voting has started. Dates are locked." },
        { status: 422 }
      );
    }

    const { error: rpcErr } = await supabase.rpc("widen_trip_window", {
      p_trip_id: trip_id,
      p_new_start: date_window_start,
      p_new_end: date_window_end,
    });

    if (rpcErr) {
      const msg = rpcErr.message || "Widen failed";
      return NextResponse.json({ error: msg }, { status: 422 });
    }

    return NextResponse.json({ success: true });
  }

  const { error } = await supabase
    .from("trips")
    .update({
      stage: "dates_open",
      locked_date_start: null,
      locked_date_end: null,
    })
    .eq("id", trip_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
