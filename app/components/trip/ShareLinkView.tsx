"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Trip } from "@/types/database";

interface Props {
  trip: Trip;
  onViewDashboard: () => void;
}

export default function ShareLinkView({
  trip,
  onViewDashboard,
}: Props) {
  const [copied, setCopied] = useState(false);

  const tripUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/trip/${trip.slug}`
      : `/trip/${trip.slug}`;

  const start = new Date(trip.date_window_start).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
  const end = new Date(trip.date_window_end).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });

  function handleCopy() {
    navigator.clipboard.writeText(tripUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Purple Header */}
      <div className="bg-yt-purple px-4 pt-12 pb-6">
        <div className="max-w-lg mx-auto">
          <Link
            href="/trips"
            className="text-[11px] text-white/70 hover:text-white inline-block mb-2"
          >
            ← My trips
          </Link>
          <div className="text-[10px] font-medium tracking-wider text-white/50 uppercase">
            Trip created
          </div>
          <h1 className="text-2xl font-medium text-white mt-1">{trip.name}</h1>
          <div className="flex gap-2 mt-3">
            <span className="inline-flex px-2.5 py-1 rounded-pill bg-yt-gold-light text-yt-text-gold text-xs font-medium">
              {start}–{end} window
            </span>
            <span className="inline-flex px-2.5 py-1 rounded-pill bg-white/[0.18] text-white text-xs font-medium">
              {trip.group_size} yaars
            </span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 bg-yt-bg px-4 py-4">
        <div className="max-w-lg mx-auto space-y-3">
          {/* Trip Link Card */}
          <Card
            className="border-2 border-yt-purple p-0 overflow-hidden cursor-pointer"
            onClick={handleCopy}
          >
            <div className="bg-yt-purple-light px-4 py-2.5 flex justify-between items-center">
              <div className="text-[10px] font-medium text-yt-purple-dark">
                Your trip link
              </div>
              <div className="text-[9px] text-yt-text-muted">Tap to copy</div>
            </div>
            <div className="px-4 py-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-yt-purple truncate">
                  {tripUrl.replace(/^https?:\/\//, "")}
                </div>
                <div className="text-[10px] text-yt-text-muted mt-1">
                  No login · no app · opens in any browser
                </div>
              </div>
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors ${
                  copied ? "bg-yt-success" : "bg-yt-purple"
                }`}
              >
                {copied ? "Copied" : "Copy"}
              </div>
            </div>
          </Card>

          {/* What the dashboard tracks */}
          <Card className="p-4 bg-yt-bg border-yt-border">
            <div className="text-xs font-medium text-yt-text mb-2.5">
              Dashboard tracks live
            </div>
            {[
              "Who opened the link",
              "Who submitted dates",
              "Date overlap as it builds",
              "Nudge queue for non-responders",
            ].map((text) => (
              <div key={text} className="flex items-center gap-2.5 mb-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-yt-purple flex-shrink-0" />
                <div className="text-xs text-yt-text-muted">{text}</div>
              </div>
            ))}
          </Card>

          {/* WhatsApp Share */}
          <button
            onClick={() => {
              const text =
                `Join "${trip.name}" on YaarTrip!\n` +
                `Dates: ${start}–${end}\n` +
                `Submit your available dates here:\n${tripUrl}`;

              if (navigator.share) {
                navigator.share({ text }).catch(() => {});
              } else {
                window.open(
                  `https://wa.me/?text=${encodeURIComponent(text)}`,
                  "_blank",
                  "noopener,noreferrer"
                );
              }
            }}
            className="flex items-center justify-center w-full py-3 rounded-btn bg-[#25D366] text-white font-medium text-sm active:scale-[0.97] transition-transform"
          >
            Share on WhatsApp
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          <Button
            onClick={onViewDashboard}
            variant="outline"
            className="w-full border-yt-purple text-yt-purple hover:bg-yt-purple-light"
          >
            View my dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
