"use client";

import { useState } from "react";

interface AddDestinationModalProps {
  tripId: string;
  memberToken: string;
  onClose: () => void;
  onAdded: () => void;
}

const PITCH_MAX = 60;

export function AddDestinationModal({ tripId, memberToken, onClose, onAdded }: AddDestinationModalProps) {
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameTrimmed = name.trim();
  const pitchTrimmed = pitch.trim();
  const canSubmit =
    nameTrimmed.length > 0 &&
    pitchTrimmed.length > 0 &&
    pitchTrimmed.length <= PITCH_MAX &&
    !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    const res = await fetch("/api/destinations/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: tripId,
        name: nameTrimmed,
        member_token: memberToken,
        member_pitch: pitchTrimmed,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Something went wrong");
      setSubmitting(false);
      return;
    }
    onAdded();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[14px] bg-white p-6 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-yt-purple-dark">Add your pick</h2>
        <p className="mt-1 text-sm text-gray-600">
          Your suggestion shows up on the ballot for everyone to vote on.
        </p>

        <label className="mt-4 block text-sm font-medium">Destination</label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Coorg"
          className="mt-1 h-11 w-full rounded-[14px] border border-yt-border px-3 text-base"
        />

        <label className="mt-4 block text-sm font-medium">What&apos;s special about it?</label>
        <textarea
          value={pitch}
          onChange={(e) => setPitch(e.target.value.slice(0, PITCH_MAX))}
          placeholder="Misty mornings, cheap homestays"
          rows={2}
          className="mt-1 w-full rounded-[14px] border border-yt-border px-3 py-2 text-base"
        />
        <div className="mt-1 text-right text-xs text-gray-500">
          {pitchTrimmed.length} / {PITCH_MAX}
        </div>

        {error && <div className="mt-3 rounded-[14px] bg-yt-accent-light px-3 py-2 text-sm text-yt-accent">{error}</div>}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-[14px] border border-yt-border text-yt-purple-dark"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-11 flex-1 rounded-[14px] bg-yt-purple text-white disabled:opacity-50"
          >
            {submitting ? "Adding…" : "Add to ballot"}
          </button>
        </div>
      </form>
    </div>
  );
}
