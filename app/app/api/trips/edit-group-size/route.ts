import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json();
  const { trip_id, new_group_size } = body;

  if (!trip_id || new_group_size === undefined || new_group_size === null) {
    return NextResponse.json(
      { error: "Missing trip_id or new_group_size" },
      { status: 400 }
    );
  }

  const newSize = Number(new_group_size);
  if (!Number.isInteger(newSize) || newSize < 2 || newSize > 20) {
    return NextResponse.json(
      { error: "Group size must be a whole number between 2 and 20." },
      { status: 400 }
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, group_size")
    .eq("id", trip_id)
    .single();

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  if (trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  if (trip.stage !== "dates_open") {
    return NextResponse.json(
      { error: "Group size can only be changed before dates are locked." },
      { status: 422 }
    );
  }

  if (newSize === trip.group_size) {
    return NextResponse.json({ error: "No change to apply." }, { status: 400 });
  }

  const { count: memberCount, error: countErr } = await supabase
    .from("trip_members")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", trip_id);

  if (countErr) {
    return NextResponse.json({ error: countErr.message }, { status: 500 });
  }

  const actual = memberCount ?? 0;
  if (newSize < actual) {
    return NextResponse.json(
      {
        error: `You have ${actual} members already. Set the size to at least ${actual}, or remove members first.`,
      },
      { status: 422 }
    );
  }

  const { error } = await supabase
    .from("trips")
    .update({ group_size: newSize })
    .eq("id", trip_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
