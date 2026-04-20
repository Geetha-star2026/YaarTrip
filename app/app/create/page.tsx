"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import DateCalendar from "@/components/dates/DateCalendar";

export default function CreateTripPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [groupSize, setGroupSize] = useState(6);
  const [originCity, setOriginCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!dateStart || !dateEnd) {
      setError("Pick a start and end date for the window");
      setLoading(false);
      return;
    }
    if (dateStart > dateEnd) {
      setError("End date must be on or after start date");
      setLoading(false);
      return;
    }

    // Pass localStorage member_token so organizer's member row matches
    let token = localStorage.getItem("yt_member_token");
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem("yt_member_token", token);
    }

    const res = await fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        date_window_start: dateStart,
        date_window_end: dateEnd,
        group_size: groupSize,
        origin_city: originCity || null,
        member_token: token,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Something went wrong");
      return;
    }

    router.push(`/trip/${data.trip.slug}?created=1`);
  }

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const defaultEnd = new Date(today);
  defaultEnd.setMonth(defaultEnd.getMonth() + 6);
  const defaultEndStr = defaultEnd.toISOString().split("T")[0];

  const calendarStart = dateStart && dateStart < todayStr ? dateStart : todayStr;
  const calendarEnd = dateEnd && dateEnd > defaultEndStr ? dateEnd : defaultEndStr;

  return (
    <div className="min-h-screen bg-yt-bg flex flex-col">
      {/* Header */}
      <div className="w-full max-w-lg mx-auto px-4 pt-8 pb-2">
        <Link href="/trips" className="text-xs text-yt-text-muted hover:text-yt-purple">
          ← My trips
        </Link>
        <div className="text-lg font-medium text-yt-text mt-2">Start a trip</div>
        <div className="text-sm text-yt-text-muted mt-0.5">
          Share a link. Yaars pick dates. You go.
        </div>
      </div>

      {/* Form */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Trip Name */}
          <Card className="p-4 bg-white border-yt-border space-y-4">
            <div>
              <Label className="text-xs text-yt-text-muted mb-1.5">
                Trip name
              </Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="December Goa"
                required
                className="border-yt-border focus:border-yt-purple"
              />
            </div>

            {/* Date Window */}
            <div>
              <Label className="text-xs text-yt-text-muted mb-2">
                Date window (earliest to latest possible)
              </Label>
              <DateCalendar
                mode="range"
                windowStart={calendarStart}
                windowEnd={calendarEnd}
                minDate={todayStr}
                initialSelected={
                  dateStart && dateEnd
                    ? [dateStart, dateEnd]
                    : dateStart
                      ? [dateStart]
                      : []
                }
                onSelectionChange={(dates) => {
                  if (dates.length === 0) {
                    setDateStart("");
                    setDateEnd("");
                    return;
                  }
                  if (dates.length === 1) {
                    setDateStart(dates[0]);
                    setDateEnd("");
                    return;
                  }
                  setDateStart(dates[0]);
                  setDateEnd(dates[dates.length - 1]);
                }}
              />
            </div>

            {/* Group Size */}
            <div>
              <Label className="text-xs text-yt-text-muted mb-1.5">
                Group size
              </Label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGroupSize(Math.max(2, groupSize - 1))}
                  className="w-9 h-9 rounded-lg border border-yt-text-subtle bg-yt-bg flex items-center justify-center text-base text-yt-text active:scale-95 transition-transform"
                >
                  -
                </button>
                <span className="text-lg font-medium text-yt-text min-w-[24px] text-center">
                  {groupSize}
                </span>
                <button
                  type="button"
                  onClick={() => setGroupSize(Math.min(20, groupSize + 1))}
                  className="w-9 h-9 rounded-lg border border-yt-text-subtle bg-yt-bg flex items-center justify-center text-base text-yt-text active:scale-95 transition-transform"
                >
                  +
                </button>
              </div>
            </div>

            {/* Origin City */}
            <div>
              <Label className="text-xs text-yt-text-muted mb-1.5">
                Origin city (optional)
              </Label>
              <Input
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                placeholder="Bangalore"
                className="border-yt-border focus:border-yt-purple"
              />
            </div>
          </Card>

          {error && (
            <p className="text-sm text-red-600 px-1">{error}</p>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-yt-purple hover:bg-yt-purple-dark text-white font-medium rounded-btn active:scale-[0.97] transition-transform"
          >
            {loading ? "Creating..." : "Create trip — get link"}
          </Button>
        </form>
      </main>
    </div>
  );
}
