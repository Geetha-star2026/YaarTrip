"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMemberIdentity } from "@/lib/hooks/useMemberIdentity";
import { Card } from "@/components/ui/card";
import { getInitials } from "@/lib/utils/colors";
import { formatDateRange } from "@/lib/utils/date-overlap";
import type { Trip, TripMember, DestinationOption } from "@/types/database";

export default function BookingsPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [destination, setDestination] = useState<DestinationOption | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const { member, memberToken, loading: memberLoading } = useMemberIdentity(trip?.id || "");

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      const { data: tripData } = await supabase.from("trips").select("*").eq("slug", slug).single();
      if (!tripData) { setLoading(false); return; }
      setTrip(tripData as Trip);

      const { data: membersData } = await supabase
        .from("trip_members")
        .select("*")
        .eq("trip_id", tripData.id)
        .order("joined_at");
      setMembers((membersData || []) as TripMember[]);

      if (tripData.confirmed_destination_id) {
        const { data: destData } = await supabase
          .from("destination_options")
          .select("*")
          .eq("id", tripData.confirmed_destination_id)
          .single();
        if (destData) setDestination(destData as DestinationOption);
      }

      setLoading(false);
    }
    load();
  }, [slug]);

  // Set up realtime for member booking updates
  const tripIdForRealtime = trip?.id;
  useEffect(() => {
    if (!tripIdForRealtime) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`bookings-${tripIdForRealtime}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "trip_members", filter: `trip_id=eq.${tripIdForRealtime}` },
        (payload) => {
          setMembers((prev) => prev.map((m) => m.id === payload.new.id ? { ...m, ...payload.new } as TripMember : m));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [tripIdForRealtime]);

  async function toggleBooking(memberId: string, field: "flight_booked" | "hotel_booked", current: boolean) {
    if (!trip || !memberToken) return;
    // Only allow toggling your own bookings
    if (!member || member.id !== memberId) return;

    // Optimistic update
    setMembers((prev) => prev.map((m) => m.id === memberId ? { ...m, [field]: !current } : m));

    const res = await fetch("/api/bookings/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trip_id: trip.id,
        member_token: memberToken,
        [field]: !current,
      }),
    });

    if (!res.ok) {
      // Revert on failure
      setMembers((prev) => prev.map((m) => m.id === memberId ? { ...m, [field]: current } : m));
    }
  }

  if (loading || memberLoading) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Loading...</div></div>;
  }

  if (!trip) {
    return <div className="min-h-screen bg-yt-bg flex items-center justify-center"><div className="text-sm text-yt-text-muted">Trip not found</div></div>;
  }

  // Gated state: destination not confirmed
  if (trip.stage !== "confirmed") {
    return (
      <div className="min-h-screen bg-yt-bg flex flex-col">
        <div className="bg-white border-b border-yt-border px-4 py-3">
          <div className="max-w-lg mx-auto">
            <h1 className="text-base font-medium text-yt-text">Booking tracker</h1>
            <div className="text-xs text-yt-text-muted mt-0.5">{trip.name}</div>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <Card className="p-6 bg-white border-yt-border text-center max-w-sm">
            <div className="text-3xl mb-3">🔒</div>
            <div className="text-sm font-medium text-yt-text">Unlocks after destination confirmed</div>
            <div className="text-xs text-yt-text-muted mt-1">
              Once the group votes and the organizer confirms the destination, everyone can track their bookings here.
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const fullyReady = members.filter((m) => m.flight_booked && m.hotel_booked).length;
  const flightsDone = members.filter((m) => m.flight_booked).length;
  const hotelsDone = members.filter((m) => m.hotel_booked).length;

  return (
    <div className="min-h-screen flex flex-col bg-yt-bg">
      {/* Header */}
      <div className="bg-white border-b border-yt-border px-4 py-3">
        <div className="max-w-lg mx-auto">
          <div className="flex items-start justify-between">
            <h1 className="text-base font-medium text-yt-text">Booking tracker</h1>
            <button
              onClick={() => router.push(`/trip/${slug}`)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-yt-purple-light text-yt-purple-dark active:scale-[0.97] transition-transform flex-shrink-0"
            >
              View dashboard
            </button>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-yt-text-muted">{trip.name}</span>
            {destination && (
              <>
                <span className="text-xs text-yt-text-muted">·</span>
                <span className="text-xs font-medium text-yt-success">{destination.name}</span>
              </>
            )}
            {trip.locked_date_start && trip.locked_date_end && (
              <>
                <span className="text-xs text-yt-text-muted">·</span>
                <span className="text-xs text-yt-text-muted">{formatDateRange(trip.locked_date_start, trip.locked_date_end)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="px-4 pt-4 pb-2">
        <div className="max-w-lg mx-auto grid grid-cols-3 gap-2">
          <Card className="p-3 bg-white border-yt-border text-center">
            <div className="text-lg font-semibold text-yt-success">{fullyReady}</div>
            <div className="text-[10px] text-yt-text-muted mt-0.5">Fully ready</div>
          </Card>
          <Card className="p-3 bg-white border-yt-border text-center">
            <div className="text-lg font-semibold text-yt-purple">{flightsDone}</div>
            <div className="text-[10px] text-yt-text-muted mt-0.5">Flights done</div>
          </Card>
          <Card className="p-3 bg-white border-yt-border text-center">
            <div className="text-lg font-semibold text-yt-purple">{hotelsDone}</div>
            <div className="text-[10px] text-yt-text-muted mt-0.5">Hotels done</div>
          </Card>
        </div>
      </div>

      {/* Members */}
      <div className="flex-1 px-4 py-2">
        <div className="max-w-lg mx-auto space-y-2">
          {members.map((m) => {
            const isExpanded = expandedId === m.id;
            const isMe = member?.id === m.id;

            return (
              <Card key={m.id} className="bg-white border-yt-border overflow-hidden">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : m.id)}
                  className="w-full flex items-center gap-3 p-3 text-left"
                >
                  {/* Avatar */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-medium text-white flex-shrink-0"
                    style={{ backgroundColor: m.avatar_color }}
                  >
                    {getInitials(m.display_name)}
                  </div>

                  {/* Name + status */}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-yt-text truncate">
                      {m.display_name}{isMe && <span className="text-yt-text-muted font-normal"> (you)</span>}
                    </div>
                    <div className="text-[10px] text-yt-text-muted">
                      {m.flight_booked && m.hotel_booked
                        ? "All booked ✓"
                        : m.flight_booked
                          ? "Flight booked"
                          : m.hotel_booked
                            ? "Hotel booked"
                            : "Not yet booked"}
                    </div>
                  </div>

                  {/* Status icons */}
                  <div className="flex gap-2 flex-shrink-0">
                    <StatusIcon done={m.flight_booked} type="flight" />
                    <StatusIcon done={m.hotel_booked} type="hotel" />
                  </div>

                  {/* Expand chevron */}
                  <svg
                    width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#9B99AF"
                    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                    className={`flex-shrink-0 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                  >
                    <path d="M4 5.5l3 3 3-3" />
                  </svg>
                </button>

                {/* Expanded: toggle checkboxes */}
                {isExpanded && (
                  <div className="px-3 pb-3 pt-0 border-t border-yt-border">
                    <div className="pt-3 space-y-2.5">
                      <BookingToggle
                        label="Flight booked"
                        checked={m.flight_booked}
                        disabled={!isMe}
                        onChange={() => toggleBooking(m.id, "flight_booked", m.flight_booked)}
                      />
                      <BookingToggle
                        label="Hotel booked"
                        checked={m.hotel_booked}
                        disabled={!isMe}
                        onChange={() => toggleBooking(m.id, "hotel_booked", m.hotel_booked)}
                      />
                      {!isMe && (
                        <div className="text-[9px] text-yt-text-muted italic">Only {m.display_name.split(" ")[0]} can update their bookings</div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BookingToggle({ label, checked, disabled, onChange }: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`w-full flex items-center gap-3 p-2.5 rounded-lg transition-colors ${
        disabled ? "opacity-60 cursor-not-allowed" : "hover:bg-yt-bg cursor-pointer"
      }`}
    >
      <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-colors ${
        checked ? "bg-yt-success border-yt-success" : "border-yt-border bg-white"
      }`}>
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 6l2.5 2.5 4.5-5" />
          </svg>
        )}
      </div>
      <span className={`text-sm ${checked ? "text-yt-text" : "text-yt-text-muted"}`}>{label}</span>
    </button>
  );
}

function StatusIcon({ done, type }: { done: boolean; type: "flight" | "hotel" }) {
  const color = done ? "#0F6E56" : "#C5C3D6";
  if (type === "flight") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill={color}>
        <path d="M14.5 2.5l-1.3 12.1-4.2-3.8-2.7 3.2V10.5L1 7.8l13.5-5.3z" opacity={done ? 1 : 0.4} />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill={color}>
      <path d="M2 6.5L8 2l6 4.5V14H2V6.5z" opacity={done ? 1 : 0.4} />
      <rect x="6" y="9" width="4" height="5" fill={done ? "white" : color} opacity={done ? 1 : 0.3} />
    </svg>
  );
}
