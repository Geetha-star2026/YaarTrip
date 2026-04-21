"use client";

import { useEffect, useRef, useState } from "react";
import DateCalendar from "@/components/dates/DateCalendar";
import { Button } from "@/components/ui/button";
import type { Trip } from "@/types/database";

interface Props {
  trip: Trip;
  onClose: () => void;
  onSaved: () => void;
}

export default function WidenDatesModal({ trip, onClose, onSaved }: Props) {
  const [start, setStart] = useState(trip.date_window_start);
  const [end, setEnd] = useState(trip.date_window_end);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const sixMonthsOut = new Date(today);
  sixMonthsOut.setMonth(sixMonthsOut.getMonth() + 6);
  const sixMonthsOutStr = sixMonthsOut.toISOString().split("T")[0];

  const calendarStart = trip.date_window_start < todayStr
    ? trip.date_window_start
    : todayStr;
  const calendarEnd = trip.date_window_end > sixMonthsOutStr
    ? (() => {
        const d = new Date(trip.date_window_end + "T00:00:00");
        d.setMonth(d.getMonth() + 6);
        return d.toISOString().split("T")[0];
      })()
    : sixMonthsOutStr;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSave() {
    if (!start || !end) {
      setError("Pick start and end dates for the new window");
      return;
    }
    if (start > trip.date_window_start || end < trip.date_window_end) {
      setError("Dates can only be widened, not shrunk");
      return;
    }
    if (start === trip.date_window_start && end === trip.date_window_end) {
      onClose();
      return;
    }

    setSaving(true);
    setError(null);

    const res = await fetch("/api/trips/edit-dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        widen: true,
        date_window_start: start,
        date_window_end: end,
      }),
    });

    setSaving(false);

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Couldn't save. Try again.");
      return;
    }

    onSaved();
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="widen-dates-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-yt-bg rounded-card max-w-lg w-full max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-yt-bg border-b border-yt-border px-4 py-3 flex items-center justify-between">
          <h2 id="widen-dates-title" className="text-base font-medium text-yt-text">
            Widen trip dates
          </h2>
          <button
            onClick={onClose}
            className="text-sm text-yt-text-muted hover:text-yt-text px-2"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="px-4 py-4 space-y-3">
          <div className="text-xs text-yt-text-muted">
            You can only make the window bigger, not smaller. Existing yaar responses stay valid.
          </div>
          <DateCalendar
            mode="range"
            windowStart={calendarStart}
            windowEnd={calendarEnd}
            minDate={todayStr}
            initialSelected={[trip.date_window_start, trip.date_window_end]}
            onSelectionChange={(dates) => {
              if (dates.length === 0) { setStart(""); setEnd(""); return; }
              if (dates.length === 1) { setStart(dates[0]); setEnd(""); return; }
              setStart(dates[0]);
              setEnd(dates[dates.length - 1]);
            }}
          />
          {error && <div className="text-xs text-red-600">{error}</div>}
        </div>
        <div className="sticky bottom-0 bg-yt-bg border-t border-yt-border px-4 py-3 flex gap-2">
          <Button
            onClick={onClose}
            variant="outline"
            className="flex-1 border-yt-border text-yt-text"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 bg-yt-purple hover:bg-yt-purple-dark text-white"
          >
            {saving ? "Saving..." : "Save new window"}
          </Button>
        </div>
      </div>
    </div>
  );
}
