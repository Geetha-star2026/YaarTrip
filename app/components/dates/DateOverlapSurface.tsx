"use client";

import type { Trip, TripMember, DateSubmission } from "@/types/database";
import { computeOverlaps, formatDateRange } from "@/lib/utils/date-overlap";
import { getInitials } from "@/lib/utils/colors";

interface Props {
  trip: Trip;
  members: TripMember[];
  dateSubmissions: DateSubmission[];
  isOrganizer: boolean;
  onLockDates: (start: string, end: string) => void;
  groupSizeMatch?: boolean;
}

export default function DateOverlapSurface({
  trip,
  members,
  dateSubmissions,
  isOrganizer,
  onLockDates,
  groupSizeMatch = true,
}: Props) {
  // If dates are locked, show locked state
  if (trip.stage !== "dates_open" && trip.locked_date_start && trip.locked_date_end) {
    return (
      <div>
        <div className="flex items-center justify-between p-3 rounded-lg bg-yt-purple-light border border-yt-purple/20">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-medium text-yt-purple">
                {formatDateRange(trip.locked_date_start, trip.locked_date_end)}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill bg-yt-success-light text-yt-text-green text-xs font-medium">
                <LockIcon /> Locked
              </span>
            </div>
            <div className="text-[9px] text-yt-purple-dark mt-1">
              Dates confirmed
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Compute overlaps from submissions
  const overlaps = computeOverlaps(dateSubmissions);

  // Check how many members have submitted dates
  const submittedMemberIds = new Set(dateSubmissions.map((d) => d.member_id));
  const allSubmitted = members.length > 0 && members.every((m) => submittedMemberIds.has(m.id));

  // Determine lock button state
  let lockState: "disabled_waiting" | "disabled_low_overlap" | "enabled_majority" | "enabled_tie" | "disabled_group_mismatch" = "disabled_waiting";
  let lockMessage = "";

  if (!groupSizeMatch) {
    lockState = "disabled_group_mismatch";
    lockMessage = "Group size mismatch — check members";
  } else if (!allSubmitted) {
    lockState = "disabled_waiting";
    lockMessage = `Waiting for all yaars to respond (${submittedMemberIds.size} of ${members.length})`;
  } else if (overlaps.length === 0) {
    lockState = "disabled_low_overlap";
    lockMessage = "No overlapping dates — consider editing trip dates";
  } else {
    const bestOverlap = overlaps[0];
    const majorityThreshold = Math.ceil(members.length / 2);

    if (bestOverlap.headcount < majorityThreshold) {
      // Fewer than majority in best window
      lockState = "disabled_low_overlap";
      lockMessage = `Only ${bestOverlap.headcount} of ${members.length} yaars overlap — consider editing trip dates`;
    } else if (overlaps.length >= 2 && overlaps[0].headcount === overlaps[1].headcount) {
      // Tie: top two windows have same headcount
      lockState = "enabled_tie";
      lockMessage = "Discuss with yaars — tied date windows";
    } else {
      // Clear majority
      lockState = "enabled_majority";
    }
  }

  const canLock = lockState === "enabled_majority" || lockState === "enabled_tie";

  if (dateSubmissions.length === 0) {
    return (
      <div className="text-xs text-yt-text-muted py-4 text-center">
        No dates submitted yet. Share the link and wait for yaars to respond.
      </div>
    );
  }

  if (overlaps.length === 0 && !allSubmitted) {
    return (
      <div className="space-y-2">
        <div className="text-xs text-yt-text-muted py-4 text-center">
          No overlapping dates found yet. More responses needed.
        </div>
        {isOrganizer && (
          <div className="text-[10px] text-yt-text-muted text-center">
            {lockMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {overlaps.map((window, i) => {
        const isBest = i === 0;
        const windowMembers = members.filter((m) =>
          window.memberIds.includes(m.id)
        );

        return (
          <div
            key={`${window.start}-${window.end}`}
            className={`flex items-center justify-between p-3 rounded-lg ${
              isBest
                ? "bg-yt-purple-light border border-yt-purple/20"
                : "bg-yt-bg border border-yt-border"
            }`}
          >
            <div>
              <div
                className={`text-base font-medium ${isBest ? "text-yt-purple" : "text-yt-text"}`}
              >
                {formatDateRange(window.start, window.end)}
              </div>
              <div
                className={`text-[9px] mt-0.5 ${isBest ? "text-yt-purple-dark" : "text-yt-text-muted"}`}
              >
                {isBest ? "Best" : "Alternate"} · {window.headcount}{" "}
                {window.headcount === 1 ? "yaar" : "yaars"} · {window.days} days
              </div>
              {/* Member avatars */}
              <div className="flex gap-1 mt-1.5">
                {windowMembers.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[7px] font-medium text-white"
                    style={{ backgroundColor: m.avatar_color }}
                    title={m.display_name}
                  >
                    {getInitials(m.display_name)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {/* Lock dates button + status message (organizer only) */}
      {isOrganizer && overlaps.length > 0 && (
        <div className="space-y-1.5 mt-2">
          {/* Tie message */}
          {lockState === "enabled_tie" && (
            <div className="text-[10px] text-yt-gold-dark font-medium text-center bg-yt-gold-light rounded-lg px-3 py-2">
              Discuss with yaars — tied date windows
            </div>
          )}

          <button
            onClick={() => canLock && onLockDates(overlaps[0].start, overlaps[0].end)}
            disabled={!canLock}
            className={`w-full py-2.5 rounded-btn text-xs font-medium transition-transform ${
              canLock
                ? "bg-yt-purple text-white active:scale-[0.97]"
                : "bg-yt-purple/30 text-white/60 cursor-not-allowed"
            }`}
          >
            {canLock
              ? `Lock dates — ${formatDateRange(overlaps[0].start, overlaps[0].end)}`
              : "Lock dates"}
          </button>

          {/* Reason message when disabled */}
          {!canLock && lockMessage && (
            <div className="text-[10px] text-yt-text-muted text-center">
              {lockMessage}
            </div>
          )}
        </div>
      )}

      {/* No overlaps but all submitted */}
      {overlaps.length === 0 && allSubmitted && isOrganizer && (
        <div className="text-xs text-yt-accent font-medium text-center py-2">
          No overlapping dates — consider editing trip dates
        </div>
      )}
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
