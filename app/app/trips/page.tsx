import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

interface TripRow {
  id: string;
  slug: string;
  name: string;
  date_window_start: string;
  date_window_end: string;
  group_size: number;
  stage: "dates_open" | "voting_open" | "confirmed";
  created_at: string;
}

interface TripWithCounts extends TripRow {
  members_count: number;
  responded_count: number;
}

export default async function TripsHomePage() {
  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/trips");
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trips, error: tripsErr } = await supabase
    .from("trips")
    .select("id, slug, name, date_window_start, date_window_end, group_size, stage, created_at")
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  if (tripsErr) {
    return <ErrorState email={user.email || ""} />;
  }

  const tripIds = (trips || []).map((t) => t.id);
  const membersByTrip: Record<string, { total: number; responded: number }> = {};

  if (tripIds.length > 0) {
    const { data: members } = await supabase
      .from("trip_members")
      .select("trip_id, status")
      .in("trip_id", tripIds);

    for (const m of members || []) {
      const entry = membersByTrip[m.trip_id] || { total: 0, responded: 0 };
      entry.total += 1;
      if (m.status === "dates_submitted" || m.status === "voted") {
        entry.responded += 1;
      }
      membersByTrip[m.trip_id] = entry;
    }
  }

  const enriched: TripWithCounts[] = (trips || []).map((t) => ({
    ...t,
    members_count: membersByTrip[t.id]?.total || 0,
    responded_count: membersByTrip[t.id]?.responded || 0,
  }));

  return (
    <div className="min-h-screen bg-yt-bg flex flex-col">
      <header className="w-full max-w-lg mx-auto px-4 pt-8 pb-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-yt-purple flex items-center justify-center">
            <span className="text-white text-sm font-semibold">Y</span>
          </div>
          <span className="text-lg font-semibold text-yt-text">YaarTrip</span>
        </div>
        <h1 className="text-2xl font-medium text-yt-text">Your trips</h1>
        <div className="text-xs text-yt-text-muted mt-0.5">
          Logged in as {user.email}
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 pb-8">
        {enriched.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            <Link
              href="/create"
              className="inline-flex items-center justify-center w-full py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform hover:bg-yt-purple-dark"
            >
              Start new trip
            </Link>
            {enriched.map((t) => (
              <TripCard key={t.id} trip={t} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="p-6 bg-white border-yt-border text-center">
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-yt-purple-light flex items-center justify-center">
        <span className="text-3xl">🌴</span>
      </div>
      <div className="text-base font-medium text-yt-text">
        You haven&apos;t created a trip yet
      </div>
      <div className="text-sm text-yt-text-muted mt-1.5">
        Planning is easier when it starts here.
      </div>
      <Link
        href="/create"
        className="mt-5 inline-flex items-center justify-center w-full py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform hover:bg-yt-purple-dark"
      >
        Start new trip
      </Link>
    </Card>
  );
}

function ErrorState({ email }: { email: string }) {
  return (
    <div className="min-h-screen bg-yt-bg flex items-center justify-center px-4">
      <Card className="p-6 bg-white border-yt-border max-w-sm w-full text-center">
        <div className="text-base font-medium text-yt-text">
          Couldn&apos;t load your trips
        </div>
        <div className="text-sm text-yt-text-muted mt-1.5">
          Refresh the page or log in again.
        </div>
        <div className="text-[10px] text-yt-text-subtle mt-3">
          Logged in as {email}
        </div>
        <a
          href="/trips"
          className="mt-4 inline-flex items-center justify-center w-full py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform hover:bg-yt-purple-dark"
        >
          Retry
        </a>
      </Card>
    </div>
  );
}

function TripCard({ trip }: { trip: TripWithCounts }) {
  const start = new Date(trip.date_window_start + "T00:00:00").toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  const end = new Date(trip.date_window_end + "T00:00:00").toLocaleDateString("en-IN", { month: "short", day: "numeric" });

  const stageLabel =
    trip.stage === "dates_open" ? "Picking dates" :
    trip.stage === "voting_open" ? "Voting" : "Confirmed";
  const stageClass =
    trip.stage === "dates_open" ? "bg-yt-purple-light text-yt-purple" :
    trip.stage === "voting_open" ? "bg-yt-gold-light text-yt-gold-dark" :
    "bg-yt-success-light text-yt-success";

  const progressLine =
    trip.stage === "dates_open"
      ? `${trip.responded_count} of ${trip.members_count || trip.group_size} yaars responded`
      : trip.stage === "voting_open"
        ? "Voting open"
        : "Confirmed";

  const createdMs = Date.now() - new Date(trip.created_at).getTime();
  const createdDays = Math.floor(createdMs / (1000 * 60 * 60 * 24));
  const createdLabel = createdDays === 0 ? "Created today" : createdDays === 1 ? "Created 1 day ago" : `Created ${createdDays} days ago`;

  return (
    <Link href={`/trip/${trip.slug}`} className="block">
      <Card className="p-4 bg-white border-yt-border hover:border-yt-purple transition-colors">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-medium text-yt-text truncate">{trip.name}</h2>
          <span className={`inline-flex px-2 py-0.5 rounded-pill text-[10px] font-medium ${stageClass}`}>
            {stageLabel}
          </span>
        </div>
        <div className="text-xs text-yt-text-muted mt-1">{start} – {end}</div>
        <div className="text-xs text-yt-text mt-2">{progressLine}</div>
        <div className="text-[10px] text-yt-text-subtle mt-1">{createdLabel}</div>
      </Card>
    </Link>
  );
}
