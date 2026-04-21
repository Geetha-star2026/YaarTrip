"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { getInitials } from "@/lib/utils/colors";
import type { Trip, TripMember, DestinationOption } from "@/types/database";
import { AddDestinationModal } from "./AddDestinationModal";

interface Props {
  trip: Trip;
  members: TripMember[];
  destinations: DestinationOption[];
  currentMember: TripMember | null;
  isOrganizer: boolean;
  onRefresh: () => void;
}

const BACKSTOP_HOURS = 24;

export default function BallotBuildingPanel({
  trip,
  members,
  destinations,
  currentMember,
  isOrganizer,
  onRefresh,
}: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const viewerId = currentMember?.id ?? null;
  const viewerToken = currentMember?.member_token ?? null;

  const organizerAdded = destinations.filter((d) => d.added_by_member_id === null);

  const deadlineMs = trip.voting_open_at
    ? new Date(trip.voting_open_at).getTime() + BACKSTOP_HOURS * 60 * 60 * 1000
    : null;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const hoursLeft = deadlineMs
    ? Math.max(0, Math.round((deadlineMs - nowMs) / (60 * 60 * 1000)))
    : null;

  async function pass() {
    if (!viewerToken) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/members/pass-proposing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id, member_token: viewerToken }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Couldn't pass. Try again.");
      return;
    }
    onRefresh();
  }

  async function startVoting() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trips/start-voting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Couldn't start voting. Try again.");
      return;
    }
    onRefresh();
  }

  async function dismissDestination(destinationId: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/destinations/dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination_id: destinationId }),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Couldn't remove pick.");
      return;
    }
    onRefresh();
  }

  return (
    <Card className="p-4 bg-white border-yt-border">
      <div className="flex items-baseline justify-between mb-1">
        <div className="text-sm font-medium text-yt-text">Suggest destinations</div>
        {hoursLeft !== null && (
          <span className="text-[10px] text-yt-text-muted">{hoursLeft}h left</span>
        )}
      </div>
      <p className="text-xs text-yt-text-muted mb-3">
        Each yaar can pitch one place. Voting opens when everyone weighs in
        {hoursLeft !== null ? ` or in ${hoursLeft}h` : ""}.
      </p>

      <ul className="space-y-2.5">
        {members.map((m) => {
          const theirAdd = destinations.find((d) => d.added_by_member_id === m.id);
          const isSelf = m.id === viewerId;
          const canDismiss = isOrganizer && !!theirAdd && theirAdd.added_by_member_id !== null;

          return (
            <li
              key={m.id}
              className="flex items-start gap-2.5 rounded-card border border-yt-border p-2.5"
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-medium text-white flex-shrink-0"
                style={{ backgroundColor: m.avatar_color }}
              >
                {getInitials(m.display_name)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-yt-text">
                  {m.display_name}
                  {m.is_organizer && (
                    <span className="ml-2 text-[10px] text-yt-text-muted">(organizer)</span>
                  )}
                  {isSelf && (
                    <span className="ml-2 text-[10px] text-yt-purple">(you)</span>
                  )}
                </div>

                {theirAdd ? (
                  <div className="mt-1.5 rounded-card bg-yt-purple-light px-2.5 py-2">
                    <div className="text-sm font-medium text-yt-purple-dark">
                      {theirAdd.name}
                    </div>
                    {theirAdd.member_pitch && (
                      <div className="mt-0.5 text-[11px] text-yt-text-muted italic">
                        &ldquo;{theirAdd.member_pitch}&rdquo;
                      </div>
                    )}
                  </div>
                ) : m.passed_on_proposing ? (
                  <div className="mt-1 text-xs text-yt-text-muted italic">
                    Passed — happy with others&apos; picks
                  </div>
                ) : isSelf && !m.is_organizer ? (
                  <div className="mt-2 flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => setShowAdd(true)}
                      className="flex-1 h-10 rounded-btn bg-yt-purple text-white text-xs font-medium active:scale-[0.97] transition-transform disabled:opacity-50"
                    >
                      Add my pick
                    </button>
                    <button
                      disabled={busy}
                      onClick={pass}
                      className="flex-1 h-10 rounded-btn bg-yt-purple-light text-yt-purple-dark text-xs font-medium border border-yt-purple/20 active:scale-[0.97] transition-transform disabled:opacity-50"
                    >
                      I&apos;m good
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 text-xs text-yt-text-muted">Waiting…</div>
                )}
              </div>

              {canDismiss && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remove ${m.display_name}'s pick "${theirAdd!.name}"?`
                      )
                    ) {
                      dismissDestination(theirAdd!.id);
                    }
                  }}
                  className="flex-shrink-0 w-6 h-6 rounded-full text-yt-text-muted hover:text-yt-accent hover:bg-yt-accent-light flex items-center justify-center text-lg leading-none"
                  aria-label={`Remove ${theirAdd!.name}`}
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {organizerAdded.length > 0 && (
        <div className="mt-4">
          <div className="text-[10px] font-medium text-yt-text-muted uppercase tracking-wider mb-1.5">
            Organizer&apos;s picks
          </div>
          <ul className="space-y-1.5">
            {organizerAdded.map((d) => (
              <li
                key={d.id}
                className="rounded-card border border-yt-border px-2.5 py-2 text-sm text-yt-text"
              >
                {d.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-card bg-yt-accent-light px-3 py-2 text-xs text-yt-accent">
          {error}
        </div>
      )}

      {isOrganizer && (
        <button
          disabled={busy || destinations.length === 0}
          onClick={startVoting}
          className="mt-4 w-full h-11 rounded-btn border border-yt-purple text-yt-purple text-sm font-medium active:scale-[0.97] transition-transform disabled:opacity-50"
        >
          {destinations.length === 0
            ? "Add at least one destination first"
            : "Start voting now"}
        </button>
      )}

      {showAdd && viewerToken && (
        <AddDestinationModal
          tripId={trip.id}
          memberToken={viewerToken}
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            onRefresh();
          }}
        />
      )}
    </Card>
  );
}
