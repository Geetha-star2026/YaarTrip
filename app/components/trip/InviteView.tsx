"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import type { Trip, TripMember } from "@/types/database";
import GroupProgressDots from "./GroupProgressDots";

interface Props {
  trip: Trip;
  members: TripMember[];
  onJoin: (name: string) => Promise<void>;
}

export default function InviteView({ trip, members, onJoin }: Props) {
  const [name, setName] = useState("");
  const [joining, setJoining] = useState(false);

  const organizer = members.find((m) => m.is_organizer);
  const respondedCount = members.filter(
    (m) => m.status === "dates_submitted" || m.status === "voted"
  ).length;

  const start = new Date(trip.date_window_start).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
  const end = new Date(trip.date_window_end).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setJoining(true);
    await onJoin(name.trim());
    setJoining(false);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Purple Header */}
      <div className="bg-yt-purple px-4 pt-12 pb-6">
        <div className="max-w-lg mx-auto">
          <div className="text-[10px] font-medium tracking-wider text-white/50 uppercase">
            {organizer?.display_name || "Someone"} invited you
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
          {/* Group progress */}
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

          {/* No app card */}
          <Card className="p-4 bg-yt-accent-light border-yt-accent/20">
            <div className="text-sm font-medium text-yt-text-accent">
              No app. No signup.
            </div>
            <div className="text-xs text-yt-text mt-1.5 leading-relaxed">
              Pick your dates. 30 seconds. Your answer moves the whole group
              forward.
            </div>
          </Card>

          {/* Join form */}
          <Card className="p-4 bg-white border-yt-border">
            <form onSubmit={handleJoin} className="space-y-3">
              <div>
                <label className="text-xs text-yt-text-muted mb-1.5 block">
                  What&apos;s your name?
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your first name"
                  required
                  className="border-yt-border focus:border-yt-purple"
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                disabled={joining || !name.trim()}
                className="w-full bg-yt-accent hover:bg-yt-accent/90 text-white active:scale-[0.97] transition-transform"
              >
                {joining ? "Joining..." : "Join trip"}
              </Button>
            </form>
          </Card>

          {/* Organizer login link */}
          <div className="text-center">
            <a
              href={`/login?redirect=/trip/${trip.slug}`}
              className="text-[10px] text-yt-text-muted hover:text-yt-purple"
            >
              Are you the organizer? Log in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
