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
      <div className={`${isTie ? "bg-yt-gold-dark" : "bg-yt-success"} text-white px-4 py-5`}>
        <div className="max-w-lg mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            {isTie ? <DiscussIcon /> : <CheckCircleIcon />}
            <span className="text-xs font-medium uppercase tracking-wider opacity-90">
              {isTie ? "It's a tie" : "Confirmed"}
            </span>
          </div>
          <h1 className="text-xl font-semibold">
            {isTie ? "Let's Discuss" : (voteGroups[0]?.dest.name || "Destination confirmed")}
          </h1>
          {!isTie && voteGroups[0]?.dest.vibe && (
            <div className="mt-1.5 text-sm opacity-80">{voteGroups[0].dest.vibe}</div>
          )}
          {trip.locked_date_start && trip.locked_date_end && (
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-white/20 text-sm">
              <LockIcon />
              {formatDateRange(trip.locked_date_start, trip.locked_date_end)}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-4">
        <div className="max-w-lg mx-auto space-y-3">
          {/* Vote results */}
          <div className="text-xs font-medium text-yt-text-muted uppercase tracking-wider mb-2">Vote results</div>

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
                    <div className="text-xs text-yt-text-muted mt-0.5">
                      {count} vote{count !== 1 ? "s" : ""} · {members.length > 0 ? Math.round((count / members.length) * 100) : 0}%
                    </div>
                  </div>
                </div>

                {/* Voter avatars */}
                {voters.length > 0 && (
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-yt-border">
                    <div className="flex -space-x-1.5">
                      {voters.map((m) => (
                        <div
                          key={m.id}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-medium text-white border-2 border-white"
                          style={{ backgroundColor: m.avatar_color }}
                        >
                          {getInitials(m.display_name)}
                        </div>
                      ))}
                    </div>
                    <span className="text-[10px] text-yt-text-muted">
                      {voters.map((m) => m.display_name.split(" ")[0]).join(", ")}
                    </span>
                  </div>
                )}
              </Card>
            );
          })}

          {/* Referral card */}
          <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
            <div className="text-sm font-medium text-yt-gold-dark">Share how you planned this</div>
            <div className="text-xs text-yt-gold-dark/70 mt-1">
              Your yaars will thank you. Share YaarTrip with another group planning a trip.
            </div>
            <div className="flex gap-2 mt-3">
              <Button
                onClick={copyReferralLink}
                variant="outline"
                className="flex-1 text-xs border-yt-gold/30 text-yt-gold-dark hover:bg-yt-gold/10"
              >
                Copy link
              </Button>
              <a
                href={getWhatsAppShareUrl(trip, "confirmed")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button className="w-full text-xs bg-yt-gold-dark hover:bg-yt-gold-dark/90 text-white">
                  Share on WhatsApp
                </Button>
              </a>
            </div>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          <Button
            onClick={() => router.push(`/trip/${slug}/bookings`)}
            className="w-full py-3 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform"
          >
            Open booking tracker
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
