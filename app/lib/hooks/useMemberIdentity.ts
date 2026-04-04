"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { TripMember } from "@/types/database";

const TOKEN_KEY = "yt_member_token";

function getOrCreateToken(): string {
  if (typeof window === "undefined") return "";
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function useMemberIdentity(tripId: string) {
  const [memberToken, setMemberToken] = useState<string>("");
  const [member, setMember] = useState<TripMember | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Reset state when tripId changes to prevent stale data across trips
    setMember(null);
    setLoading(true);

    const token = getOrCreateToken();
    setMemberToken(token);

    if (!tripId || !token) {
      setLoading(false);
      return;
    }

    // Check if this token has a member row for this trip
    async function checkMember() {
      const supabase = createClient();
      const { data } = await supabase
        .from("trip_members")
        .select("*")
        .eq("trip_id", tripId)
        .eq("member_token", token)
        .single();

      if (data) {
        setMember(data as TripMember);
      }
      setLoading(false);
    }

    checkMember();
  }, [tripId]);

  const joinTrip = useCallback(
    async (displayName: string) => {
      const res = await fetch("/api/members/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trip_id: tripId,
          member_token: memberToken,
          display_name: displayName,
        }),
      });

      if (res.ok) {
        const { member: newMember } = await res.json();
        setMember(newMember as TripMember);
        return newMember;
      }
      return null;
    },
    [tripId, memberToken]
  );

  const refreshMember = useCallback(async () => {
    if (!memberToken) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("trip_members")
      .select("*")
      .eq("trip_id", tripId)
      .eq("member_token", memberToken)
      .single();

    if (data) {
      setMember(data as TripMember);
    }
  }, [tripId, memberToken]);

  return { memberToken, member, loading, joinTrip, refreshMember };
}
