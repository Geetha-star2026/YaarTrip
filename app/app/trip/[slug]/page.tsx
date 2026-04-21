"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMemberIdentity } from "@/lib/hooks/useMemberIdentity";
import type {
  Trip,
  TripMember,
  DateSubmission,
  DestinationOption,
  DestinationVote,
} from "@/types/database";
import ShareLinkView from "@/components/trip/ShareLinkView";
import InviteView from "@/components/trip/InviteView";
import DashboardView from "@/components/trip/DashboardView";

export default function TripPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Loading trip...</div></div>}>
      <TripPageInner />
    </Suspense>
  );
}

function TripPageInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const isJustCreated = searchParams.get("created") === "1";

  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [dateSubmissions, setDateSubmissions] = useState<DateSubmission[]>([]);
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [votes, setVotes] = useState<DestinationVote[]>([]);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  const { member, loading: memberLoading, joinTrip, refreshMember } =
    useMemberIdentity(trip?.id || "");

  // Load trip data
  useEffect(() => {
    async function loadTrip() {
      const supabase = createClient();

      const { data: tripData } = await supabase
        .from("trips")
        .select("*")
        .eq("slug", slug)
        .single();

      if (!tripData) {
        setPageLoading(false);
        return;
      }

      setTrip(tripData as Trip);

      // Load members
      const { data: membersData } = await supabase
        .from("trip_members")
        .select("*")
        .eq("trip_id", tripData.id)
        .order("joined_at", { ascending: true });

      setMembers((membersData || []) as TripMember[]);

      // Load date submissions, destinations, and votes
      const [datesRes, destsRes, votesRes] = await Promise.all([
        supabase.from("date_submissions").select("*").eq("trip_id", tripData.id),
        supabase
          .from("destination_options")
          .select("*")
          .eq("trip_id", tripData.id)
          .order("display_order"),
        supabase.from("destination_votes").select("*").eq("trip_id", tripData.id),
      ]);

      setDateSubmissions((datesRes.data || []) as DateSubmission[]);
      setDestinations((destsRes.data || []) as DestinationOption[]);
      setVotes((votesRes.data || []) as DestinationVote[]);

      // Check if current user is organizer
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.id === tripData.organizer_id) {
        setIsOrganizer(true);
      }

      setPageLoading(false);
    }

    loadTrip();
  }, [slug]);

  // Realtime subscriptions
  const tripId = trip?.id;
  useEffect(() => {
    if (!tripId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`trip:${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_members",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          supabase
            .from("trip_members")
            .select("*")
            .eq("trip_id", tripId)
            .order("joined_at", { ascending: true })
            .then(({ data }) => {
              if (data) setMembers(data as TripMember[]);
            });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "date_submissions",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          supabase
            .from("date_submissions")
            .select("*")
            .eq("trip_id", tripId)
            .then(({ data }) => {
              if (data) setDateSubmissions(data as DateSubmission[]);
            });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "destination_options",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          supabase
            .from("destination_options")
            .select("*")
            .eq("trip_id", tripId)
            .order("display_order")
            .then(({ data }) => {
              if (data) setDestinations(data as DestinationOption[]);
            });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "trips",
          filter: `id=eq.${tripId}`,
        },
        (payload) => {
          setTrip(payload.new as Trip);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripId]);

  const reload = useCallback(async () => {
    if (!trip?.id) return;
    const supabase = createClient();
    const [tripRes, membersRes, destsRes] = await Promise.all([
      supabase.from("trips").select("*").eq("id", trip.id).single(),
      supabase
        .from("trip_members")
        .select("*")
        .eq("trip_id", trip.id)
        .order("joined_at", { ascending: true }),
      supabase
        .from("destination_options")
        .select("*")
        .eq("trip_id", trip.id)
        .order("display_order"),
    ]);
    if (tripRes.data) setTrip(tripRes.data as Trip);
    if (membersRes.data) setMembers(membersRes.data as TripMember[]);
    if (destsRes.data) setDestinations(destsRes.data as DestinationOption[]);
    refreshMember();
  }, [trip?.id, refreshMember]);

  if (pageLoading || memberLoading) {
    return (
      <div className="min-h-screen bg-yt-bg flex items-center justify-center">
        <div className="text-sm text-yt-text-muted">Loading trip...</div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-yt-bg flex items-center justify-center">
        <div className="text-sm text-yt-text-muted">Trip not found</div>
      </div>
    );
  }

  // Routing logic — priority order:
  // 1. Organizer + just created → ShareLinkView
  // 2. Organizer (always, regardless of member row) → DashboardView
  // 3. Returning member → DashboardView
  // 4. New member (not authed, no token) → InviteView

  if (isOrganizer && isJustCreated) {
    return (
      <ShareLinkView
        trip={trip}
        onViewDashboard={() => {
          window.history.replaceState(null, "", `/trip/${slug}`);
          window.location.href = `/trip/${slug}`;
        }}
      />
    );
  }

  const voteTally: Record<string, number> = {};
  for (const v of votes) {
    voteTally[v.destination_id] = (voteTally[v.destination_id] || 0) + 1;
  }
  const sortedTally = Object.values(voteTally).sort((a, b) => b - a);
  const isTie = votes.length > 0 && sortedTally.length >= 2 && sortedTally[0] === sortedTally[1];

  if (isOrganizer) {
    return (
      <DashboardView
        trip={trip}
        members={members}
        dateSubmissions={dateSubmissions}
        destinations={destinations}
        currentMember={member}
        isOrganizer
        isTie={isTie}
        onRefresh={reload}
      />
    );
  }

  if (member) {
    return (
      <DashboardView
        trip={trip}
        members={members}
        dateSubmissions={dateSubmissions}
        destinations={destinations}
        currentMember={member}
        isOrganizer={false}
        isTie={isTie}
        onRefresh={reload}
      />
    );
  }

  return (
    <InviteView
      trip={trip}
      members={members}
      onJoin={async (name: string) => {
        await joinTrip(name);
      }}
    />
  );
}
