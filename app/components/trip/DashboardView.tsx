"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type {
  Trip,
  TripMember,
  DateSubmission,
  DestinationOption,
} from "@/types/database";
import GroupProgressDots from "./GroupProgressDots";
import ActivityBoard from "./ActivityBoard";
import WidenDatesModal from "./WidenDatesModal";
import EditGroupSizeModal from "./EditGroupSizeModal";
import BallotBuildingPanel from "./BallotBuildingPanel";
import DateOverlapSurface from "@/components/dates/DateOverlapSurface";
import { getWhatsAppShareUrl } from "@/lib/utils/share";
import { getInitials } from "@/lib/utils/colors";

interface Props {
  trip: Trip;
  members: TripMember[];
  dateSubmissions: DateSubmission[];
  destinations: DestinationOption[];
  currentMember: TripMember | null;
  isOrganizer: boolean;
  isTie?: boolean;
  onRefresh: () => void;
}

export default function DashboardView({
  trip,
  members,
  dateSubmissions,
  destinations,
  currentMember,
  isOrganizer,
  isTie = false,
  onRefresh,
}: Props) {
  const inBallotBuilding =
    trip.stage === "voting_open" && trip.voting_started_at === null;
  const ballotStaleNoDest =
    inBallotBuilding &&
    destinations.length === 0 &&
    trip.voting_open_at !== null &&
    Date.now() - new Date(trip.voting_open_at).getTime() >= 24 * 60 * 60 * 1000;
  const respondedCount = members.filter(
    (m) => m.status === "dates_submitted" || m.status === "voted"
  ).length;

  const allSubmitted =
    members.length > 0 &&
    members.every(
      (m) => m.status === "dates_submitted" || m.status === "voted"
    );

  const bookingGated = trip.stage !== "confirmed";

  // Group size validation
  const groupSizeMismatch = members.length !== trip.group_size;
  const fewerMembers = members.length < trip.group_size;

  const conflictedMembers = members.filter((m) => m.status === "window_conflict");
  const showConflictBanner =
    isOrganizer &&
    trip.stage === "dates_open" &&
    conflictedMembers.length > 0;

  const showShareCard =
    trip.stage === "dates_open" && members.length < trip.group_size;

  const [copied, setCopied] = useState(false);
  const [showWidenModal, setShowWidenModal] = useState(false);
  const [showEditGroupSizeModal, setShowEditGroupSizeModal] = useState(false);
  const tripUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/trip/${trip.slug}`
      : `/trip/${trip.slug}`;

  function handleCopy() {
    if (!navigator.clipboard) {
      window.prompt("Copy the trip link:", tripUrl);
      return;
    }
    navigator.clipboard.writeText(tripUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  const memberSubmittedDates =
    currentMember?.status === "dates_submitted" ||
    currentMember?.status === "voted";
  const memberVoted = currentMember?.status === "voted";

  async function handleLockDates(startDate: string, endDate: string) {
    const res = await fetch("/api/trips/lock-dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        locked_date_start: startDate,
        locked_date_end: endDate,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Couldn't lock dates. Try again.");
      return;
    }
    window.location.reload();
  }

  async function handleEditDates() {
    const res = await fetch("/api/trips/edit-dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Couldn't edit dates. Try again.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="min-h-screen flex flex-col bg-yt-bg">
      {/* Header */}
      <div className="bg-white border-b border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          {isOrganizer && (
            <Link
              href="/trips"
              className="text-xs text-yt-text-muted hover:text-yt-purple inline-block mb-1"
            >
              ← My trips
            </Link>
          )}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-medium text-yt-text">{trip.name}</h1>
              <div className="text-xs text-yt-text-muted mt-0.5">
                {isOrganizer ? "Live · organizer view" : "Live · member view"}
              </div>
            </div>
            {currentMember && (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-medium text-white relative"
                style={{ backgroundColor: currentMember.avatar_color }}
              >
                {isOrganizer && (
                  <div className="absolute -inset-[3px] rounded-full border-[3px] border-yt-purple" />
                )}
                {getInitials(currentMember.display_name)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-3">
        <div className="max-w-lg mx-auto space-y-3">
          {showConflictBanner && (
            <Card
              className="p-4 bg-yt-gold-light border-yt-gold/20"
              aria-live="polite"
            >
              <div className="text-sm font-medium text-yt-gold-dark">
                {conflictedMembers.length === 1
                  ? `${conflictedMembers[0].display_name} can't make these dates`
                  : `${conflictedMembers.length} yaars can't make these dates`}
              </div>
              {conflictedMembers.length > 1 && (
                <div className="text-xs text-yt-gold-dark/80 mt-1">
                  Yaars: {conflictedMembers.map((m) => m.display_name).join(", ")}
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowWidenModal(true)}
                className="mt-3 px-3 py-1.5 rounded-btn bg-yt-gold-dark text-white text-xs font-medium active:scale-[0.97] transition-transform"
              >
                Widen trip dates
              </button>
            </Card>
          )}
          {isOrganizer && !currentMember && (
            <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
              <div className="text-sm font-medium text-yt-gold-dark">
                Looks like this is a new device
              </div>
              <div className="text-xs text-yt-text mt-1 mb-3">
                You own this trip but your member profile isn&apos;t set up
                here yet. Restore it to submit dates and vote.
              </div>
              <RestoreOrganizerButton tripId={trip.id} />
            </Card>
          )}
          {isOrganizer && showShareCard && (
            <Card className="border-2 border-yt-purple p-0 overflow-hidden">
              <div className="bg-yt-purple-light px-4 py-2 flex justify-between items-center">
                <div className="text-[10px] font-medium text-yt-purple-dark">
                  Your trip link — still inviting yaars
                </div>
                <div className="text-[9px] text-yt-text-muted">
                  {members.length} of {trip.group_size} joined
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="w-full px-4 py-3 flex items-center gap-3 text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-yt-purple truncate">
                    {tripUrl.replace(/^https?:\/\//, "")}
                  </div>
                  <div className="text-[10px] text-yt-text-muted mt-0.5">
                    Tap to copy · reshare until group is full
                  </div>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors ${
                    copied ? "bg-yt-success" : "bg-yt-purple"
                  }`}
                >
                  {copied ? "Copied" : "Copy"}
                </div>
              </button>
            </Card>
          )}
          {/* Group Progress */}
          <Card className="p-4 bg-white border-yt-border">
            <div className="flex justify-between items-center mb-3">
              <div className="text-sm font-medium text-yt-text">
                Group progress
              </div>
              <div className="text-xs text-yt-text-muted">
                {respondedCount} of {members.length} responded
              </div>
            </div>
            <GroupProgressDots members={members} />
          </Card>

          {/* Group size mismatch warning (organizer only) */}
          {isOrganizer && groupSizeMismatch && trip.stage === "dates_open" && (
            <Card className="p-3 bg-yt-accent-light border-yt-accent/20">
              <div className="text-xs font-medium text-yt-text-accent">
                {fewerMembers
                  ? `Missing few. Please check (${members.length} of ${trip.group_size} joined)`
                  : `More members in group than original created. Please check (${members.length} of ${trip.group_size})`}
              </div>
              <button
                type="button"
                onClick={() => setShowEditGroupSizeModal(true)}
                className="mt-2 inline-flex items-center justify-center px-3 py-1.5 rounded-btn text-xs font-medium bg-yt-purple-light text-yt-purple-dark active:scale-[0.97] transition-transform"
              >
                Update group size
              </button>
            </Card>
          )}

          {/* Date Overlap */}
          <Card className="p-4 bg-white border-yt-border">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-medium text-yt-text">
                Date overlap
              </div>
              {trip.stage === "dates_open" ? (
                <div className="text-[10px] text-yt-text-muted">
                  {allSubmitted
                    ? "All responded — lock dates?"
                    : "Updates as yaars respond"}
                </div>
              ) : (
                isOrganizer && (
                  <button
                    onClick={handleEditDates}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-yt-purple-light text-yt-purple-dark"
                  >
                    Edit dates
                  </button>
                )
              )}
            </div>

            <DateOverlapSurface
              trip={trip}
              members={members}
              dateSubmissions={dateSubmissions}
              isOrganizer={isOrganizer}
              onLockDates={handleLockDates}
              groupSizeMatch={!groupSizeMismatch}
            />
          </Card>

          {/* 24h backstop elapsed but no destinations exist — guard in maybeAdvanceToVoting blocks the advance, so nudge the organizer */}
          {ballotStaleNoDest && isOrganizer && (
            <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
              <div className="text-sm font-medium text-yt-gold-dark">
                24h elapsed, no destinations yet
              </div>
              <div className="text-xs text-yt-gold-dark/70 mt-1">
                Add a destination to start voting, or invite more yaars.
              </div>
            </Card>
          )}

          {/* Ballot-building sub-phase: members add one destination each */}
          {inBallotBuilding && (
            <BallotBuildingPanel
              trip={trip}
              members={members}
              destinations={destinations}
              currentMember={currentMember}
              isOrganizer={isOrganizer}
              onRefresh={onRefresh}
            />
          )}

          {/* Tie warning — shown where Activity Board hint area is */}
          {isTie && trip.stage === "voting_open" && !inBallotBuilding && (
            <Card className="p-4 bg-yt-gold-light border-yt-gold/20">
              <div className="text-sm font-medium text-yt-gold-dark">
                Let&apos;s discuss destination
              </div>
              <div className="text-xs text-yt-gold-dark/70 mt-1">
                Votes are tied. Discuss with your yaars and revote to break the tie.
              </div>
            </Card>
          )}

          {/* Activity Board */}
          <Card className="p-4 bg-white border-yt-border">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium text-yt-text">
                Activity board
              </div>
              {bookingGated ? (
                <div className="text-[9px] text-yt-text-subtle flex items-center gap-1">
                  <LockIcon />
                  Unlock after destination
                </div>
              ) : (
                <div className="text-[10px] text-yt-success">Bookings open</div>
              )}
            </div>
            <ActivityBoard
              members={members}
              bookingGated={bookingGated}
            />
          </Card>

          {/* Stage-dependent hints */}
          {trip.stage === "voting_open" && !memberVoted && !isOrganizer && !inBallotBuilding && (
            <Card className="p-4 bg-yt-success-light border-yt-success/20">
              <div className="text-xs font-medium text-yt-text-green">
                Dates locked — vote on destination now!
              </div>
            </Card>
          )}

          {trip.stage === "dates_open" && (
            <Card className="p-3.5 bg-yt-bg border-yt-border">
              <div className="text-xs text-yt-text-muted">
                All yaars respond → lock dates → vote opens for destination
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Footer CTAs */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto flex gap-2">
          {trip.stage === "dates_open" && !memberSubmittedDates && (
            <Link
              href={`/trip/${trip.slug}/dates`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform"
            >
              Pick my dates
            </Link>
          )}

          {trip.stage === "dates_open" && memberSubmittedDates && (
            <Link
              href={`/trip/${trip.slug}/dates`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-purple-light text-yt-purple font-medium text-sm active:scale-[0.97] transition-transform border border-yt-purple/20"
            >
              Edit my dates
            </Link>
          )}

          {trip.stage === "voting_open" && isOrganizer && !inBallotBuilding && (
            <Link
              href={`/trip/${trip.slug}/vote`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform"
            >
              Set up destination vote
            </Link>
          )}

          {trip.stage === "voting_open" && !isOrganizer && !memberVoted && !inBallotBuilding && (
            <Link
              href={`/trip/${trip.slug}/vote`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-purple text-white font-medium text-sm active:scale-[0.97] transition-transform"
            >
              Vote now
            </Link>
          )}

          {trip.stage === "voting_open" && !isOrganizer && memberVoted && !inBallotBuilding && (
            <Link
              href={`/trip/${trip.slug}/vote`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-purple-light text-yt-purple font-medium text-sm active:scale-[0.97] transition-transform border border-yt-purple/20"
            >
              Change my vote
            </Link>
          )}

          {trip.stage === "confirmed" && (
            <Link
              href={`/trip/${trip.slug}/results`}
              className="flex-1 inline-flex items-center justify-center py-3 rounded-btn bg-yt-success text-white font-medium text-sm active:scale-[0.97] transition-transform"
            >
              View results
            </Link>
          )}

          {/* WhatsApp share (always available) */}
          <a
            href={getWhatsAppShareUrl(
              trip,
              trip.stage === "confirmed"
                ? "confirmed"
                : trip.stage === "voting_open"
                  ? "dates_locked"
                  : "invite"
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-12 h-12 rounded-btn bg-[#25D366] flex items-center justify-center text-white active:scale-[0.97] transition-transform flex-shrink-0"
            title="Share on WhatsApp"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
          </a>
        </div>
      </div>
      {showWidenModal && (
        <WidenDatesModal
          trip={trip}
          onClose={() => setShowWidenModal(false)}
          onSaved={() => {
            setShowWidenModal(false);
            window.location.reload();
          }}
        />
      )}
      {showEditGroupSizeModal && (
        <EditGroupSizeModal
          trip={trip}
          actualMembers={members.length}
          onClose={() => setShowEditGroupSizeModal(false)}
          onSaved={() => {
            setShowEditGroupSizeModal(false);
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

function LockIcon() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <rect x="2" y="4.5" width="6" height="5" rx="1" />
      <path d="M3 4.5V3a2 2 0 014 0v1.5" />
    </svg>
  );
}

function RestoreOrganizerButton({ tripId }: { tripId: string }) {
  const [restoring, setRestoring] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handle() {
    setRestoring(true);
    setErr(null);

    let token = localStorage.getItem("yt_member_token");
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem("yt_member_token", token);
    }

    const name = window.prompt("What should your yaars call you?");
    if (!name || !name.trim()) {
      setRestoring(false);
      return;
    }

    const res = await fetch("/api/trips/restore-organizer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: tripId,
        member_token: token,
        display_name: name.trim(),
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setErr(data.error || "Couldn't restore. Try again.");
      setRestoring(false);
      return;
    }

    window.location.reload();
  }

  return (
    <>
      <button
        onClick={handle}
        disabled={restoring}
        className="px-3 py-1.5 rounded-btn bg-yt-purple text-white text-xs font-medium active:scale-[0.97] transition-transform"
      >
        {restoring ? "Restoring..." : "Restore as organizer"}
      </button>
      {err && <div className="text-xs text-red-600 mt-2">{err}</div>}
    </>
  );
}
