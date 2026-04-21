import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

interface Props {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: trip } = await supabase
    .from("trips")
    .select("name, date_window_start, date_window_end, group_size")
    .eq("slug", slug)
    .single();

  if (!trip) return { title: "Trip not found | YaarTrip" };

  const start = new Date(trip.date_window_start).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
  const end = new Date(trip.date_window_end).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });

  return {
    title: `${trip.name} | YaarTrip`,
    description: `Join ${trip.name} — ${trip.group_size} yaars, ${start}–${end}. Submit your dates!`,
    openGraph: {
      title: trip.name,
      description: `Submit your dates and vote! ${trip.group_size} yaars, ${start}–${end}`,
      type: "website",
    },
  };
}

export default async function TripLayout({ params, children }: Props) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: trip } = await supabase
    .from("trips")
    .select("id, stage, voting_open_at, voting_started_at")
    .eq("slug", slug)
    .single();

  if (!trip) {
    notFound();
  }

  // Enforce 24h backstop + auto-advance on every trip page load.
  // No-op unless stage=voting_open and voting_started_at IS NULL.
  if (trip.stage === "voting_open" && trip.voting_started_at === null) {
    await maybeAdvanceToVoting(trip.id);
  }

  return <>{children}</>;
}
