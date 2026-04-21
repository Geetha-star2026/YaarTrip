"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMemberIdentity } from "@/lib/hooks/useMemberIdentity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { formatDateRange } from "@/lib/utils/date-overlap";
import { getInitials } from "@/lib/utils/colors";
import type { Trip, TripMember, DestinationOption, DestinationVote } from "@/types/database";

const TYPE_PRESETS = [
  { label: "Beach", bg: "#E6F1FB", color: "#0C447C" },
  { label: "Scenic", bg: "#E1F5EE", color: "#085041" },
  { label: "Heritage", bg: "#FAEEDA", color: "#633806" },
  { label: "Adventure", bg: "#FAECE7", color: "#712B13" },
  { label: "City", bg: "#EEEDFE", color: "#3C3489" },
];

export default function VotePage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [destinations, setDestinations] = useState<DestinationOption[]>([]);
  const [votes, setVotes] = useState<DestinationVote[]>([]);
  const [selectedDest, setSelectedDest] = useState<string | null>(null);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add form state
  const [newName, setNewName] = useState("");
  const [newVibe, setNewVibe] = useState("");
  const [newType, setNewType] = useState(TYPE_PRESETS[0]);
  const [newCost, setNewCost] = useState("");
  const [newTravel, setNewTravel] = useState("");

  const { member, memberToken, loading: memberLoading } = useMemberIdentity(trip?.id || "");

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      const { data: tripData } = await supabase.from("trips").select("*").eq("slug", slug).single();
      if (!tripData) { setLoading(false); return; }

      // Gate: during ballot-building, destination voting isn't open yet.
      if (tripData.stage === "voting_open" && tripData.voting_started_at === null) {
        router.replace(`/trip/${slug}`);
        return;
      }

      setTrip(tripData as Trip);

      const [membersRes, destsRes, votesRes] = await Promise.all([
        supabase.from("trip_members").select("*").eq("trip_id", tripData.id).order("joined_at"),
        supabase.from("destination_options").select("*").eq("trip_id", tripData.id).order("display_order"),
        supabase.from("destination_votes").select("*").eq("trip_id", tripData.id),
      ]);

      setMembers((membersRes.data || []) as TripMember[]);
      setDestinations((destsRes.data || []) as DestinationOption[]);
      setVotes((votesRes.data || []) as DestinationVote[]);

      const { data: { user } } = await supabase.auth.getUser();
      if (user && user.id === tripData.organizer_id) setIsOrganizer(true);

      setLoading(false);
    }
    load();
  }, [slug]);

  // Find current member's vote
  useEffect(() => {
    if (!member || votes.length === 0) return;
    const myVote = votes.find((v) => v.member_id === member.id);
    if (myVote) setSelectedDest(myVote.destination_id);
  }, [member, votes]);

  async function handleAddDestination(e: React.FormEvent) {
    e.preventDefault();
    if (!trip || !newName.trim()) return;

    const res = await fetch("/api/destinations/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        name: newName.trim(),
        vibe: newVibe.trim() || null,
        type: newType.label,
        type_bg: newType.bg,
        type_color: newType.color,
        cost_estimate: newCost.trim() || null,
        travel_time: newTravel.trim() || null,
        display_order: destinations.length,
      }),
    });

    if (res.ok) {
      const { destination } = await res.json();
      setDestinations((prev) => [...prev, destination]);
      setNewName(""); setNewVibe(""); setNewCost(""); setNewTravel("");
      setShowAddForm(false);
    }
  }

  async function handleVote() {
    if (!trip || !memberToken || !selectedDest) return;
    setSubmitting(true);

    await fetch("/api/votes/cast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        member_token: memberToken,
        destination_id: selectedDest,
      }),
    });

    setSubmitting(false);
    router.push(`/trip/${slug}`);
  }

  const [tieMessage] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  async function handleConfirm() {
    if (!trip || !memberToken) return;
    setConfirmError(null);

    // Save organizer's vote first before confirming
    if (selectedDest) {
      await fetch("/api/votes/cast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trip_id: trip.id,
          member_token: memberToken,
          destination_id: selectedDest,
        }),
      });
    }

    const res = await fetch("/api/trips/confirm-destination", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id }),
    });

    if (res.ok) {
      router.push(`/trip/${slug}/results`);
    } else {
      const data = await res.json();
      setConfirmError(data.error || "Something went wrong");
    }
  }

  if (loading || memberLoading) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Loading...</div></div>;
  }

  if (!trip) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Trip not found</div></div>;
  }

  const votedMemberIds = new Set(votes.map((v) => v.member_id));
  const votedCount = votedMemberIds.size;

  return (
    <div className="min-h-screen flex flex-col bg-yt-bg">
      {/* Header */}
      <div className="bg-white border-b border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          {trip.locked_date_start && trip.locked_date_end && (
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-sm font-medium text-yt-success">Dates locked</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-yt-success-light text-yt-text-green text-xs font-medium">
                <LockIcon /> {formatDateRange(trip.locked_date_start, trip.locked_date_end)}
              </span>
            </div>
          )}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-base font-medium text-yt-text">Where are we going?</h1>
              <div className="text-xs text-yt-text-muted mt-0.5">One tap. Highest votes wins.</div>
            </div>
            <button
              onClick={() => router.push(`/trip/${slug}`)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-yt-purple-light text-yt-purple-dark active:scale-[0.97] transition-transform flex-shrink-0"
            >
              View dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-3">
        <div className="max-w-lg mx-auto space-y-3">
          {/* Vote progress */}
          <Card className="p-3 bg-white border-yt-border">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-medium text-yt-text">Group vote</span>
              <span className="text-[10px] text-yt-text-muted">{votedCount} of {members.length} voted</span>
            </div>
            <div className="flex gap-1.5">
              {members.map((m) => {
                const hasVoted = votes.some((v) => v.member_id === m.id);
                return (
                  <div key={m.id} className="w-2.5 h-2.5 rounded-full" style={{
                    border: `1.5px solid ${hasVoted ? m.avatar_color : "#C5C3D6"}`,
                    backgroundColor: hasVoted ? m.avatar_color : "transparent",
                  }} />
                );
              })}
            </div>
          </Card>

          {/* Destination cards */}
          {destinations.map((dest) => {
            const destVotes = votes.filter((v) => v.destination_id === dest.id);
            const pct = members.length > 0 ? Math.round((destVotes.length / members.length) * 100) : 0;
            const chosen = selectedDest === dest.id;
            const voters = destVotes.map((v) => members.find((m) => m.id === v.member_id)).filter(Boolean) as TripMember[];

            return (
              <div
                key={dest.id}
                onClick={() => setSelectedDest(dest.id)}
                className={`rounded-card border bg-white overflow-hidden cursor-pointer transition-all active:scale-[0.98] relative ${
                  chosen ? "border-2 border-yt-purple" : "border-yt-border"
                }`}
              >
                {chosen && (
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-pill bg-yt-purple text-white text-[10px] font-medium z-10">
                    Your vote · {dest.name}
                  </div>
                )}

                <div className="flex items-center p-4 gap-4">
                  {/* Icon placeholder */}
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                    style={{ backgroundColor: dest.type_bg || "#EEEDFE" }}
                  >
                    {dest.type === "Beach" ? "🏖" : dest.type === "Scenic" ? "🏔" : dest.type === "Heritage" ? "🏛" : dest.type === "Adventure" ? "🧗" : "🏙"}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-lg font-medium text-yt-text">{dest.name}</div>
                    {dest.vibe && <div className="text-xs text-yt-text-muted mt-0.5">{dest.vibe}</div>}
                    {dest.type && (
                      <span
                        className="inline-block mt-2 text-[9px] font-medium px-2 py-0.5 rounded-pill"
                        style={{ backgroundColor: dest.type_bg || "#EEEDFE", color: dest.type_color || "#3C3489" }}
                      >
                        {dest.type}
                      </span>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-3">
                  {/* Voter avatars */}
                  {voters.length > 0 ? (
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex -space-x-1">
                        {voters.slice(0, 6).map((m) => (
                          <div key={m.id} className="w-5 h-5 rounded-full flex items-center justify-center text-[7px] font-medium text-white border border-white" style={{ backgroundColor: m.avatar_color }}>
                            {getInitials(m.display_name)}
                          </div>
                        ))}
                      </div>
                      <span className="text-[9px] text-yt-text-muted">{destVotes.length} vote{destVotes.length !== 1 ? "s" : ""} · {pct}%</span>
                    </div>
                  ) : (
                    <div className="text-[9px] text-yt-text-subtle mb-2">No votes yet</div>
                  )}
                  {/* Vote bar */}
                  <div className="h-1 rounded-full bg-yt-purple-light overflow-hidden">
                    <div className="h-1 rounded-full bg-yt-purple transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {/* Cost / travel chips */}
                {(dest.cost_estimate || dest.travel_time) && (
                  <div className="flex gap-2 px-4 pb-3">
                    {dest.cost_estimate && <span className="text-[9px] text-yt-text-muted bg-yt-bg px-2 py-0.5 rounded-pill">{dest.cost_estimate}</span>}
                    {dest.travel_time && <span className="text-[9px] text-yt-text-muted bg-yt-bg px-2 py-0.5 rounded-pill">{dest.travel_time}</span>}
                  </div>
                )}
              </div>
            );
          })}

          {/* Add destination (organizer only) */}
          {isOrganizer && destinations.length < 3 && (
            <>
              {!showAddForm ? (
                <button onClick={() => setShowAddForm(true)} className="w-full py-3 rounded-card border-2 border-dashed border-yt-purple/30 text-sm font-medium text-yt-purple hover:bg-yt-purple-light transition-colors">
                  + Add destination option
                </button>
              ) : (
                <Card className="p-4 bg-white border-yt-border">
                  <div className="text-xs font-medium text-yt-text-muted uppercase tracking-wider mb-3">Add destination</div>
                  <form onSubmit={handleAddDestination} className="space-y-3">
                    <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Destination name" required className="border-yt-border" />
                    <Input value={newVibe} onChange={(e) => setNewVibe(e.target.value)} placeholder="Vibe (e.g. Beach and nights)" className="border-yt-border" />
                    <div className="flex gap-1.5 flex-wrap">
                      {TYPE_PRESETS.map((t) => (
                        <button key={t.label} type="button" onClick={() => setNewType(t)}
                          className={`px-2.5 py-1 rounded-pill text-[10px] font-medium transition-colors ${newType.label === t.label ? "ring-2 ring-yt-purple" : ""}`}
                          style={{ backgroundColor: t.bg, color: t.color }}>
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Input value={newCost} onChange={(e) => setNewCost(e.target.value)} placeholder="~Rs.8,000/person" className="border-yt-border text-xs" />
                      <Input value={newTravel} onChange={(e) => setNewTravel(e.target.value)} placeholder="1h 20m from BLR" className="border-yt-border text-xs" />
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" onClick={() => setShowAddForm(false)} className="flex-1">Cancel</Button>
                      <Button type="submit" className="flex-1 bg-yt-purple hover:bg-yt-purple-dark text-white">Add</Button>
                    </div>
                  </form>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tie message */}
      {tieMessage && (
        <div className="px-4 pb-2">
          <div className="max-w-lg mx-auto">
            <Card className="p-3 bg-yt-gold-light border-yt-gold/20">
              <div className="text-xs font-medium text-yt-gold-dark">{tieMessage}</div>
            </Card>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          {isOrganizer && destinations.length >= 2 ? (
            <>
              {confirmError && (
                <div className="text-xs text-yt-accent text-center mb-2">{confirmError}</div>
              )}
              <Button onClick={handleConfirm} disabled={!selectedDest} className="w-full py-3 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform">
                Confirm vote
              </Button>
            </>
          ) : !isOrganizer ? (
            <Button onClick={handleVote} disabled={submitting || !selectedDest} className="w-full py-3 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform">
              {submitting ? "Submitting..." : member?.status === "voted" ? "Change my vote" : "Cast my vote"}
            </Button>
          ) : (
            <div className="text-xs text-yt-text-muted text-center">Add at least 2 destinations to open voting</div>
          )}
        </div>
      </div>
    </div>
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
