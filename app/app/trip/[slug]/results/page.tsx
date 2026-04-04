"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getInitials } from "@/lib/utils/colors";
import { formatDateRange } from "@/lib/utils/date-overlap";
import { getWhatsAppShareUrl } from "@/lib/utils/share";
import type { Trip, TripMember, DestinationOption, DestinationVote } from "@/types/database";

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [votes, setVotes] = useState<DestinationVote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      const { data: tripData } = await supabase.from("trips").select("*").eq("slug", slug).single();
      if (!tripData) { setLoading(false); return; }
      setTrip(tripData as Trip);

      const [membersRes, destsRes, votesRes] = await Promise.all([
        supabase.from("trip_members").select("*").eq("trip_id", tripData.id).order("joined_at"),
        supabase.from("destination_options").select("*").eq("trip_id", tripData.id).order("display_order"),
        supabase.from("destination_votes").select("*").eq("trip_id", tripData.id),
      ]);

      setMembers((membersRes.data || []) as TripMember[]);
      setDestinations((destsRes.data || []) as DestinationOption[]);
      setVotes((votesRes.data || []) as DestinationVote[]);
      setLoading(false);
    }
    load();
  }, [slug]);

  if (loading) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Loading...</div></div>;
  }

  if (!trip) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Trip not found</div></div>;
  }

  // Group votes by destination
  const voteGroups = destinations.map((dest) => {
    const destVotes = votes.filter((v) => v.destination_id === dest.id);
    const voters = destVotes.map((v) => members.find((m) => m.id === v.member_id)).filter(Boolean) as TripMember[];
    return { dest, voters, count: destVotes.length };
  }).sort((a, b) => b.count - a.count);

  // Detect tie: top 2+ destinations have the same vote count
  const topCount = voteGroups[0]?.count || 0;
  const isTie = topCount > 0 && voteGroups.filter((g) => g.count === topCount).length > 1;

  // Winner is the destination with the most votes, not the confirmed_destination_id
  // (confirmed_destination_id could be stale from old logic)
  const actualWinnerId = voteGroups[0]?.dest.id;
  const isWinner = (destId: string) => !isTie && destId === actualWinnerId;

  function copyReferralLink() {
    const url = typeof window !== "undefined"
      ? `${window.location.origin}/trip/${slug}`
      : `https://yaartrip.in/trip/${slug}`;
    navigator.clipboard.writeText(url);
  }

  return (
    <div className="min-h-screen flex flex-col bg-yt-bg">
      {/* Header — green if clear winner, amber if tie */}
      <div className={`${isTie ? "bg-yt-gold-dark" : "bg-yt-success"} text-white px-4 py-6`}>
        <div className="max-w-lg mx-auto text-center">
          <div className="text-xs font-medium uppercase tracking-wider opacity-80 mb-2">
            {isTie ? "It's a tie" : "Majority wins"}
          </div>
          <h1 className="text-2xl font-bold">
            {isTie ? "Let's Discuss" : `${voteGroups[0]?.dest.name || "Destination"} confirmed`}
          </h1>
          {trip.locked_date_start && trip.locked_date_end && (
            <div className="mt-2 text-sm opacity-90">
              {formatDateRange(trip.locked_date_start, trip.locked_date_end)}
              {!isTie && topCount > 0 && (
                <span> · {topCount} of {members.length} voted this</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-4">
        <div className="max-w-lg mx-auto space-y-3">
          {/* Vote results */}
          <div className="text-xs font-medium text-yt-text-muted uppercase tracking-wider mb-2">How the group voted</div>

          {voteGroups.map(({ dest, voters, count }) => {
            const won = isWinner(dest.id);
            const tiedTop = isTie && count === topCount;
            return (
              <Card
                key={dest.id}
                className={`p-4 bg-white overflow-hidden ${
                  tiedTop ? "border-2 border-yt-gold" : won && !isTie ? "border-2 border-yt-success" : "border-yt-border"
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Icon */}
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                    style={{ backgroundColor: dest.type_bg || "#EEEDFE" }}
                  >
                    {dest.type === "Beach" ? "🏖" : dest.type === "Scenic" ? "🏔" : dest.type === "Heritage" ? "🏛" : dest.type === "Adventure" ? "🧗" : "🏙"}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-yt-text">{dest.name}</span>
                      {tiedTop ? (
                        <span className="px-2 py-0.5 rounded-pill bg-yt-gold-light text-yt-gold-dark text-[9px] font-medium">
                          Tied
                        </span>
                      ) : won && !isTie ? (
                        <span className="px-2 py-0.5 rounded-pill bg-yt-success-light text-yt-text-green text-[9px] font-medium">
                          Winner
                        </span>
                      ) : null}
                    </div>
                    {dest.vibe && (
                      <div className="text-xs text-yt-text-muted mt-0.5">
                        {dest.type} · {dest.vibe}
                      </div>
                    )}
                    {!dest.vibe && (
                      <div className="text-xs text-yt-text-muted mt-0.5">
                        {count} vote{count !== 1 ? "s" : ""}
                      </div>
                    )}
                  </div>

                  {/* Vote fraction */}
                  <div className="text-sm font-medium text-yt-text-muted flex-shrink-0">
                    {count}/{members.length}
                  </div>
                </div>

                {/* Voter avatars with names */}
                {voters.length > 0 && (
                  <div className="flex gap-3 mt-3 pt-3 border-t border-yt-border">
                    {voters.map((m) => (
                      <div key={m.id} className="flex flex-col items-center gap-1">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[8px] font-medium text-white"
                          style={{ backgroundColor: m.avatar_color }}
                        >
                          {getInitials(m.display_name)}
                        </div>
                        <span className="text-[9px] text-yt-text-muted max-w-[48px] truncate">
                          {m.display_name.split(" ")[0]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}

          {/* Booking CTA card */}
          {!isTie && (
            <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
              <div className="text-sm font-medium text-yt-gold-dark">
                Dates and destination locked
              </div>
              <div className="text-xs text-yt-gold-dark/70 mt-1">
                Each yaar can now update their flight and hotel status so the group knows who still needs to book.
              </div>
              <Button
                onClick={() => router.push(`/trip/${slug}/bookings`)}
                className="w-full mt-3 py-2.5 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform"
              >
                Open booking tracker
              </Button>
            </Card>
          )}

          {/* Tie discussion CTA */}
          {isTie && (
            <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
              <div className="text-sm font-medium text-yt-gold-dark">
                Let&apos;s discuss destination
              </div>
              <div className="text-xs text-yt-gold-dark/70 mt-1">
                Votes are tied. Discuss with your yaars and vote again.
              </div>
              <Button
                onClick={() => router.push(`/trip/${slug}/vote`)}
                className="w-full mt-3 py-2.5 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform"
              >
                Back to voting
              </Button>
            </Card>
          )}
        </div>
      </div>

      {/* Footer — View Dashboard */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          <Button
            onClick={() => router.push(`/trip/${slug}`)}
            variant="outline"
            className="w-full py-3 border-yt-border text-yt-text font-medium rounded-btn active:scale-[0.97] transition-transform"
          >
            View dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}

function CheckCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="9" r="8" />
      <path d="M5.5 9.5l2 2 5-5" />
    </svg>
  );
}

function DiscussIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13.5V5a2 2 0 012-2h8a2 2 0 012 2v5a2 2 0 01-2 2H6.5L3 13.5z" />
      <path d="M7 7h4M7 9.5h2.5" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="2" y="4.5" width="6" height="5" rx="1" />
      <path d="M3 4.5V3a2 2 0 014 0v1.5" />
    </svg>
  );
}
