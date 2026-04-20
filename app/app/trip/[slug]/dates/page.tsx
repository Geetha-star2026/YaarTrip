"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMemberIdentity } from "@/lib/hooks/useMemberIdentity";
import DateCalendar from "@/components/dates/DateCalendar";
import { Button } from "@/components/ui/button";
import type { Trip, DateSubmission } from "@/types/database";

export default function DatesPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [existingDates, setExistingDates] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);

  const { member, memberToken, loading: memberLoading } = useMemberIdentity(
    trip?.id || ""
  );

  const hasConflict = member?.status === "window_conflict";

  async function handleToggleConflict() {
    if (!trip || !memberToken) return;
    setConflictBusy(true);
    setConflictError(null);

    const res = await fetch("/api/members/flag-conflict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        member_token: memberToken,
        conflict: !hasConflict,
      }),
    });

    setConflictBusy(false);

    if (!res.ok) {
      const data = await res.json();
      setConflictError(data.error || "Something went wrong. Try again.");
      return;
    }

    router.refresh();
    window.location.reload();
  }

  // Load trip
  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("trips")
        .select("*")
        .eq("slug", slug)
        .single();

      if (data) setTrip(data as Trip);
      setLoading(false);
    }
    load();
  }, [slug]);

  // Load existing date submissions for this member (for edit mode)
  useEffect(() => {
    if (!trip || !member) return;

    async function loadExisting() {
      const supabase = createClient();
      const { data } = await supabase
        .from("date_submissions")
        .select("*")
        .eq("trip_id", trip!.id)
        .eq("member_id", member!.id);

      if (data && data.length > 0) {
        // Expand ranges back to individual dates
        const dates: string[] = [];
        for (const sub of data as DateSubmission[]) {
          const end = new Date(sub.available_end + "T00:00:00");
          for (
            const current = new Date(sub.available_start + "T00:00:00");
            current <= end;
            current.setDate(current.getDate() + 1)
          ) {
            dates.push(current.toISOString().split("T")[0]);
          }
        }
        setExistingDates(dates);
        setSelectedDates(dates);
      }
    }
    loadExisting();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id, member?.id]);

  async function handleSubmit() {
    if (!trip || !memberToken || selectedDates.length === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/dates/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trip_id: trip.id,
          member_token: memberToken,
          dates: selectedDates,
        }),
      });

      if (res.ok) {
        router.push(`/trip/${slug}`);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to submit dates. Please try again.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || memberLoading) {
    return (
      <div className="min-h-screen bg-yt-bg flex items-center justify-center">
        <div className="text-sm text-yt-text-muted">Loading...</div>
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

  const isEditMode = existingDates.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-yt-bg">
      {/* Header */}
      <div className="bg-white border-b border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-base font-medium text-yt-text">
              {isEditMode ? "Edit your dates" : "Pick your dates"}
            </h1>
            <div className="text-xs text-yt-text-muted mt-0.5">
              {trip.name}
            </div>
          </div>
          <div className="text-sm font-medium text-yt-purple">
            {selectedDates.length} days
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-4 py-4">
        <div className="max-w-lg mx-auto">
          <DateCalendar
            windowStart={trip.date_window_start}
            windowEnd={trip.date_window_end}
            initialSelected={existingDates}
            onSelectionChange={setSelectedDates}
          />

          <div className="mt-4 text-center">
            {hasConflict ? (
              <>
                <div className="text-xs text-yt-gold-dark bg-yt-gold-light border border-yt-gold/20 rounded-card px-3 py-2 inline-block">
                  You&apos;ve told the organizer these dates don&apos;t work.
                </div>
                <button
                  type="button"
                  onClick={handleToggleConflict}
                  disabled={conflictBusy}
                  className="block mx-auto mt-2 text-xs text-yt-purple underline"
                >
                  {conflictBusy ? "Updating..." : "I can make it after all"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleToggleConflict}
                disabled={conflictBusy}
                className="text-xs text-yt-text-muted underline"
              >
                {conflictBusy ? "Sending..." : "None of these dates work for me?"}
              </button>
            )}
            {conflictError && <div className="text-xs text-red-600 mt-2">{conflictError}</div>}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          {error && (
            <div className="text-xs text-red-600 mb-2 text-center">{error}</div>
          )}
          <Button
            onClick={handleSubmit}
            disabled={submitting || selectedDates.length === 0}
            className="w-full py-3 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform"
          >
            {submitting
              ? "Submitting..."
              : isEditMode
                ? "Update my dates"
                : "Submit my dates"}
          </Button>
        </div>
      </div>
    </div>
  );
}
