"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Trip } from "@/types/database";

interface Props {
  trip: Trip;
  actualMembers: number;
  onClose: () => void;
  onSaved: () => void;
}

const MIN_SIZE = 2;
const MAX_SIZE = 20;

export default function EditGroupSizeModal({
  trip,
  actualMembers,
  onClose,
  onSaved,
}: Props) {
  const initial = Math.max(actualMembers, trip.group_size);
  const [value, setValue] = useState<number>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const outOfRange = value < MIN_SIZE || value > MAX_SIZE;
  const noChange = value === trip.group_size;
  const belowActual = value < actualMembers;
  const saveDisabled = saving || outOfRange || noChange || belowActual;

  let helper: string;
  if (outOfRange) {
    helper = `Pick a number between ${MIN_SIZE} and ${MAX_SIZE}.`;
  } else if (belowActual) {
    helper = `${actualMembers} members have joined — set size to at least ${actualMembers}.`;
  } else if (noChange) {
    helper = "That's already the current size.";
  } else {
    helper = `Currently ${trip.group_size}. ${actualMembers} ${
      actualMembers === 1 ? "member has" : "members have"
    } joined.`;
  }

  function bump(delta: number) {
    setValue((v) => {
      const next = v + delta;
      if (next < MIN_SIZE) return MIN_SIZE;
      if (next > MAX_SIZE) return MAX_SIZE;
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    const res = await fetch("/api/trips/edit-group-size", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        new_group_size: value,
      }),
    });

    setSaving(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Couldn't update group size. Try again.");
      return;
    }

    onSaved();
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-group-size-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-yt-bg rounded-card max-w-md w-full max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-yt-bg border-b border-yt-border px-4 py-3 flex items-center justify-between">
          <h2
            id="edit-group-size-title"
            className="text-base font-medium text-yt-text"
          >
            Update group size
          </h2>
          <button
            onClick={onClose}
            className="text-sm text-yt-text-muted hover:text-yt-text px-2"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="px-4 py-4 space-y-4">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => bump(-1)}
              disabled={value <= MIN_SIZE}
              aria-label="Decrease group size"
              className="w-11 h-11 rounded-btn border border-yt-border text-yt-text text-xl disabled:opacity-40 disabled:cursor-not-allowed"
            >
              −
            </button>
            <input
              type="number"
              min={MIN_SIZE}
              max={MAX_SIZE}
              value={value}
              onChange={(e) => {
                const n = parseInt(e.target.value, 10);
                if (Number.isNaN(n)) {
                  setValue(MIN_SIZE);
                } else {
                  setValue(n);
                }
              }}
              className="w-20 h-11 text-center text-2xl font-medium text-yt-text bg-white border border-yt-border rounded-btn outline-none focus:border-yt-purple"
              aria-label="New group size"
            />
            <button
              type="button"
              onClick={() => bump(1)}
              disabled={value >= MAX_SIZE}
              aria-label="Increase group size"
              className="w-11 h-11 rounded-btn border border-yt-border text-yt-text text-xl disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>

          <div className="text-xs text-yt-text-muted text-center">{helper}</div>

          {error && (
            <div className="text-xs text-red-600 text-center">{error}</div>
          )}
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
            disabled={saveDisabled}
            className="flex-1 bg-yt-purple hover:bg-yt-purple-dark text-white"
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
