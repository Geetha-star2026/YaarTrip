# Member-Added Destinations — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each member add one destination (bare name + 60-char pitch) during a ballot-building sub-phase inside `voting_open`, with organizer dismiss power and event-triggered advance to voting.

**Architecture:** No new stage in the state machine. A nullable `voting_started_at` timestamp on `trips` gates a sub-phase inside `voting_open`: `NULL` = ballot-building (adds allowed, voting hidden), `SET` = voting live (adds locked, vote UI shown). Advance to voting fires when (a) every member has proposed OR passed, (b) organizer hits "Start voting," or (c) 24h backstop elapses — all three checked inside one helper, invoked on the relevant API writes and on each trip layout load.

**Tech Stack:** Next.js 14 App Router, Supabase Postgres (service_role writes via API routes), TypeScript, Tailwind v3 + shadcn/base-nova.

**Verification rhythm (adapted to YaarTrip — no test suite):** For each code task: (1) write, (2) `npm run build` for type + lint, (3) curl or click-through against `npm run dev`, (4) commit. No Jest/Vitest setup in this plan — adding one is out of scope.

**All paths are absolute from repo root `~/Documents/YaarTrip/`.**

---

## File map

**New migrations** (apply manually via Supabase SQL editor, tagged `$fn$` delimiter per CLAUDE.md):
- `app/supabase/migrations/004_ballot_building.sql` — adds `voting_open_at`, `voting_started_at` timestamps on `trips`; adds `added_by_member_id` FK + `member_pitch` TEXT on `destination_options`; adds `passed_on_proposing` BOOLEAN on `trip_members`; partial unique index: one member-added destination per member.

**New API routes:**
- `app/app/api/destinations/dismiss/route.ts` — organizer dismisses a member-added destination during ballot-building.
- `app/app/api/members/pass-proposing/route.ts` — member flags "I'm good with organizer's picks."
- `app/app/api/trips/start-voting/route.ts` — organizer manually advances to voting.

**Modified API routes:**
- `app/app/api/destinations/add/route.ts` — accept either organizer session OR `member_token` body; enforce ballot-building gate, 1-per-member cap, 60-char pitch, case-insensitive dedupe.
- `app/app/api/trips/lock-dates/route.ts` — set `voting_open_at = now()` on transition to `voting_open`.

**New lib helper:**
- `app/lib/voting-advance.ts` — `maybeAdvanceToVoting(tripId)`: idempotent check, sets `voting_started_at` if any advance condition is met.

**New UI components:**
- `app/components/trip/BallotBuildingPanel.tsx` — by-name member rows (Add / Pass equal-weight buttons for self, "Waiting for X…" for others), organizer-added cards, member-added cards with × for organizer viewer, backstop countdown, organizer "Start voting" button.
- `app/components/trip/AddDestinationModal.tsx` — name + 60-char pitch form, dedupe error handling.

**Modified UI:**
- `app/components/trip/DashboardView.tsx` — render `BallotBuildingPanel` when `stage=voting_open AND voting_started_at IS NULL`.
- `app/app/trip/[slug]/layout.tsx` — call `maybeAdvanceToVoting` on load so 24h backstop + auto-advance fire on any page view.
- `app/app/trip/[slug]/vote/page.tsx` — redirect to dashboard if `voting_started_at IS NULL`.
- `app/types/database.ts` — extend `Trip`, `TripMember`, `DestinationOption` interfaces.

---

## Task 1: Schema migration — ballot-building columns + indices

**Files:**
- Create: `app/supabase/migrations/004_ballot_building.sql`

- [ ] **Step 1: Write the migration**

```sql
-- 004_ballot_building.sql
-- Sub-phase inside voting_open: NULL voting_started_at = ballot-building, SET = voting live.

BEGIN;

ALTER TABLE trips
  ADD COLUMN voting_open_at     TIMESTAMPTZ,
  ADD COLUMN voting_started_at  TIMESTAMPTZ;

-- Backfill existing trips: any trip already past dates_open skips ballot-building entirely.
UPDATE trips
   SET voting_open_at    = COALESCE(updated_at, created_at),
       voting_started_at = COALESCE(updated_at, created_at)
 WHERE stage IN ('voting_open', 'confirmed');

ALTER TABLE destination_options
  ADD COLUMN added_by_member_id UUID REFERENCES trip_members(id) ON DELETE CASCADE,
  ADD COLUMN member_pitch       TEXT;

ALTER TABLE destination_options
  ADD CONSTRAINT member_pitch_length
  CHECK (member_pitch IS NULL OR char_length(member_pitch) BETWEEN 1 AND 60);

-- One member-added destination per member (organizer-added rows are excluded by the WHERE clause).
CREATE UNIQUE INDEX uniq_member_added_destination
  ON destination_options (trip_id, added_by_member_id)
  WHERE added_by_member_id IS NOT NULL;

ALTER TABLE trip_members
  ADD COLUMN passed_on_proposing BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
```

- [ ] **Step 2: Apply via Supabase SQL editor**

Open Supabase dashboard → SQL editor → paste the file contents → Run. Verify no errors.

- [ ] **Step 3: Verify columns exist**

Run in SQL editor:
```sql
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'trips' AND column_name LIKE 'voting%';
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'destination_options' AND column_name IN ('added_by_member_id','member_pitch');
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name = 'trip_members' AND column_name = 'passed_on_proposing';
```
Expected: 5 rows total.

- [ ] **Step 4: Commit**

```bash
git add app/supabase/migrations/004_ballot_building.sql
git commit -m "feat(schema): ballot-building sub-phase columns on trips/destinations/members"
```

---

## Task 2: Extend TypeScript types

**Files:**
- Modify: `app/types/database.ts`

- [ ] **Step 1: Update interfaces**

Replace the full `Trip`, `TripMember`, and `DestinationOption` interfaces with:

```typescript
export interface Trip {
  id: string;
  slug: string;
  name: string;
  organizer_id: string;
  date_window_start: string;
  date_window_end: string;
  group_size: number;
  origin_city: string | null;
  stage: TripStage;
  locked_date_start: string | null;
  locked_date_end: string | null;
  confirmed_destination_id: string | null;
  voting_open_at: string | null;
  voting_started_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TripMember {
  id: string;
  trip_id: string;
  display_name: string;
  member_token: string;
  is_organizer: boolean;
  avatar_color: string;
  status: MemberStatus;
  submission_rank: number | null;
  flight_booked: boolean;
  hotel_booked: boolean;
  passed_on_proposing: boolean;
  joined_at: string;
  dates_submitted_at: string | null;
  voted_at: string | null;
}

export interface DestinationOption {
  id: string;
  trip_id: string;
  name: string;
  vibe: string | null;
  type: string | null;
  type_bg: string | null;
  type_color: string | null;
  image_url: string | null;
  cost_estimate: string | null;
  travel_time: string | null;
  weather: string | null;
  display_order: number;
  added_by_member_id: string | null;
  member_pitch: string | null;
  created_at: string;
}
```

- [ ] **Step 2: Type check**

```bash
cd app && npm run build
```
Expected: build succeeds; any call sites using these types now see the new fields as available.

- [ ] **Step 3: Commit**

```bash
git add app/types/database.ts
git commit -m "types: add ballot-building fields to Trip/TripMember/DestinationOption"
```

---

## Task 3: Helper — `maybeAdvanceToVoting`

**Files:**
- Create: `app/lib/voting-advance.ts`

- [ ] **Step 1: Write the helper**

```typescript
// app/lib/voting-advance.ts
import { createClient } from "@supabase/supabase-js";

const BACKSTOP_HOURS = 24;

/**
 * Idempotent: sets trips.voting_started_at = now() if any advance condition is met.
 * Advance conditions:
 *   (a) every non-organizer member has proposed (added a destination) OR passed,
 *   (b) voting_open_at + 24h < now() (backstop).
 * Organizer's manual "Start voting" is handled by a separate API route.
 * Returns true if this call set voting_started_at, false otherwise.
 */
export async function maybeAdvanceToVoting(tripId: string): Promise<boolean> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("stage, voting_open_at, voting_started_at")
    .eq("id", tripId)
    .single();

  if (!trip) return false;
  if (trip.stage !== "voting_open") return false;
  if (trip.voting_started_at !== null) return false;
  if (trip.voting_open_at === null) return false;

  // Backstop check
  const openedAt = new Date(trip.voting_open_at).getTime();
  const backstopElapsed = Date.now() - openedAt >= BACKSTOP_HOURS * 60 * 60 * 1000;

  let advance = backstopElapsed;

  if (!advance) {
    // All-responded check: every non-organizer member has either added OR passed.
    const { data: members } = await supabase
      .from("trip_members")
      .select("id, is_organizer, passed_on_proposing")
      .eq("trip_id", tripId);

    if (!members || members.length === 0) return false;

    const nonOrganizers = members.filter((m) => !m.is_organizer);
    if (nonOrganizers.length === 0) {
      // Solo-organizer trip: require at least one organizer-added destination before advancing.
      const { count } = await supabase
        .from("destination_options")
        .select("id", { count: "exact", head: true })
        .eq("trip_id", tripId);
      advance = (count ?? 0) > 0;
    } else {
      const nonOrgIds = nonOrganizers.map((m) => m.id);
      const { data: adds } = await supabase
        .from("destination_options")
        .select("added_by_member_id")
        .eq("trip_id", tripId)
        .in("added_by_member_id", nonOrgIds);

      const addedByMemberIds = new Set((adds ?? []).map((d) => d.added_by_member_id));
      advance = nonOrganizers.every(
        (m) => m.passed_on_proposing || addedByMemberIds.has(m.id)
      );
    }
  }

  if (!advance) return false;

  const { error } = await supabase
    .from("trips")
    .update({ voting_started_at: new Date().toISOString() })
    .eq("id", tripId)
    .is("voting_started_at", null); // idempotent guard

  return !error;
}
```

- [ ] **Step 2: Type check**

```bash
cd app && npm run build
```
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add app/lib/voting-advance.ts
git commit -m "feat: maybeAdvanceToVoting helper (all-responded + 24h backstop)"
```

---

## Task 4: Set `voting_open_at` on lock-dates transition

**Files:**
- Modify: `app/app/api/trips/lock-dates/route.ts`

- [ ] **Step 1: Add `voting_open_at: new Date().toISOString()` to the trips update**

In the existing file, find the `supabase.from("trips").update({ ... })` call that transitions `stage` to `voting_open` (and sets `locked_date_start`, `locked_date_end`). Add `voting_open_at: new Date().toISOString()` to the update object, alongside the existing fields.

Example of the expected shape after edit:

```typescript
await supabase
  .from("trips")
  .update({
    stage: "voting_open",
    locked_date_start: bestWindow.start,
    locked_date_end: bestWindow.end,
    voting_open_at: new Date().toISOString(),
  })
  .eq("id", trip_id);
```

- [ ] **Step 2: Type check + manual lock-dates flow**

```bash
cd app && npm run build
```
Then `npm run dev`, create a test trip, lock dates. In Supabase SQL editor verify:
```sql
SELECT stage, voting_open_at, voting_started_at FROM trips ORDER BY created_at DESC LIMIT 1;
```
Expected: `stage='voting_open'`, `voting_open_at` is a recent timestamp, `voting_started_at` is `NULL`.

- [ ] **Step 3: Commit**

```bash
git add app/app/api/trips/lock-dates/route.ts
git commit -m "feat: stamp voting_open_at when dates lock"
```

---

## Task 5: Extend `/api/destinations/add` to accept member submissions

**Files:**
- Modify: `app/app/api/destinations/add/route.ts`

- [ ] **Step 1: Rewrite the route handler**

Replace the full file contents with:

```typescript
import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

export async function POST(request: Request) {
  const body = await request.json();
  const {
    trip_id,
    name,
    member_token,
    member_pitch,
    // Organizer-only enrichment fields (ignored on member-submitted adds):
    vibe,
    type,
    type_bg,
    type_color,
    cost_estimate,
    travel_time,
    display_order,
  } = body;

  if (!trip_id || !name || typeof name !== "string") {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const trimmedName = name.trim();
  if (trimmedName.length === 0) {
    return NextResponse.json({ error: "Name cannot be empty" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  // Determine identity: organizer session OR member_token.
  let isOrganizer = false;
  let memberRowId: string | null = null;

  if (member_token) {
    const { data: member } = await supabase
      .from("trip_members")
      .select("id, is_organizer")
      .eq("trip_id", trip_id)
      .eq("member_token", member_token)
      .single();

    if (!member) {
      return NextResponse.json({ error: "Not a member of this trip" }, { status: 403 });
    }
    isOrganizer = member.is_organizer;
    memberRowId = member.id;
  } else {
    const authClient = await createAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user || user.id !== trip.organizer_id) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    isOrganizer = true;
  }

  // Ballot-building gate applies to EVERYONE (organizer included) for member-pitch adds.
  // Organizer without member_pitch may still add rich cards during ballot-building too.
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json(
      { error: "Destinations can only be added during ballot-building" },
      { status: 409 }
    );
  }

  // Case-insensitive + trimmed dedupe on name (scoped to trip).
  const { data: existing } = await supabase
    .from("destination_options")
    .select("id, name")
    .eq("trip_id", trip_id);

  const collision = (existing ?? []).find(
    (d) => d.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );
  if (collision) {
    return NextResponse.json(
      { error: `"${collision.name}" is already on the ballot. Your slot is still free — add another, or upvote the existing one.` },
      { status: 409 }
    );
  }

  // Member-path validations
  if (!isOrganizer) {
    if (!member_pitch || typeof member_pitch !== "string") {
      return NextResponse.json({ error: "member_pitch is required" }, { status: 400 });
    }
    const pitch = member_pitch.trim();
    if (pitch.length < 1 || pitch.length > 60) {
      return NextResponse.json({ error: "member_pitch must be 1–60 characters" }, { status: 400 });
    }

    // 1-per-member cap (partial unique index also enforces this, but check explicitly for a clear error).
    const { data: existingMemberAdd } = await supabase
      .from("destination_options")
      .select("id")
      .eq("trip_id", trip_id)
      .eq("added_by_member_id", memberRowId)
      .maybeSingle();

    if (existingMemberAdd) {
      return NextResponse.json(
        { error: "You've already added a destination for this trip" },
        { status: 409 }
      );
    }
  }

  const insertPayload = isOrganizer
    ? {
        trip_id,
        name: trimmedName,
        vibe: vibe || null,
        type: type || null,
        type_bg: type_bg || null,
        type_color: type_color || null,
        cost_estimate: cost_estimate || null,
        travel_time: travel_time || null,
        display_order: display_order || 0,
        added_by_member_id: null,
        member_pitch: null,
      }
    : {
        trip_id,
        name: trimmedName,
        vibe: null,
        type: null,
        type_bg: null,
        type_color: null,
        cost_estimate: null,
        travel_time: null,
        display_order: 0,
        added_by_member_id: memberRowId,
        member_pitch: member_pitch!.trim(),
      };

  const { data: destination, error } = await supabase
    .from("destination_options")
    .insert(insertPayload)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Member-add counts as a response — check if everyone's now responded.
  if (!isOrganizer) {
    await maybeAdvanceToVoting(trip_id);
  }

  return NextResponse.json({ destination }, { status: 201 });
}
```

- [ ] **Step 2: Type check**

```bash
cd app && npm run build
```
Expected: build succeeds.

- [ ] **Step 3: Curl — member add happy path**

Start dev server (`cd app && npm run dev`). In another terminal, create a test trip via UI, grab its `trip_id` and a member's `member_token` from Supabase. Then:

```bash
curl -X POST http://localhost:3000/api/destinations/add \
  -H "Content-Type: application/json" \
  -d '{"trip_id":"<trip_id>","name":"Coorg","member_token":"<member_token>","member_pitch":"Misty mornings, cheap homestays"}'
```
Expected: `201` with destination object; `added_by_member_id` is set; `member_pitch` is the trimmed text.

- [ ] **Step 4: Curl — dedupe**

Run the same curl again with the same name (or try "coorg" lowercase):
Expected: `409` with "already on the ballot" message.

- [ ] **Step 5: Curl — cap**

Try adding a second destination with the same `member_token`:
Expected: `409` with "already added a destination" message.

- [ ] **Step 6: Commit**

```bash
git add app/app/api/destinations/add/route.ts
git commit -m "feat(api): members can add destinations during ballot-building"
```

---

## Task 6: API — member pass

**Files:**
- Create: `app/app/api/members/pass-proposing/route.ts`

- [ ] **Step 1: Write the route**

```typescript
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

export async function POST(request: Request) {
  const { trip_id, member_token } = await request.json();

  if (!trip_id || !member_token) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Not in ballot-building" }, { status: 409 });
  }

  const { data: member } = await supabase
    .from("trip_members")
    .select("id, is_organizer")
    .eq("trip_id", trip_id)
    .eq("member_token", member_token)
    .single();

  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 403 });
  if (member.is_organizer) {
    return NextResponse.json({ error: "Organizer does not pass" }, { status: 400 });
  }

  // Ensure the member hasn't already added a destination (pass is mutually exclusive with add).
  const { data: existingAdd } = await supabase
    .from("destination_options")
    .select("id")
    .eq("trip_id", trip_id)
    .eq("added_by_member_id", member.id)
    .maybeSingle();

  if (existingAdd) {
    return NextResponse.json(
      { error: "You've already added a destination — can't pass now. Ask organizer to dismiss it first." },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("trip_members")
    .update({ passed_on_proposing: true })
    .eq("id", member.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await maybeAdvanceToVoting(trip_id);

  return NextResponse.json({ ok: true }, { status: 200 });
}
```

- [ ] **Step 2: Type check + curl**

```bash
cd app && npm run build
```

Curl:
```bash
curl -X POST http://localhost:3000/api/members/pass-proposing \
  -H "Content-Type: application/json" \
  -d '{"trip_id":"<trip_id>","member_token":"<member_token>"}'
```
Expected: `200 { ok: true }`. Verify in Supabase: `SELECT passed_on_proposing FROM trip_members WHERE member_token='<token>';` returns `true`.

- [ ] **Step 3: Commit**

```bash
git add app/app/api/members/pass-proposing/route.ts
git commit -m "feat(api): member pass-on-proposing endpoint"
```

---

## Task 7: API — organizer starts voting

**Files:**
- Create: `app/app/api/trips/start-voting/route.ts`

- [ ] **Step 1: Write the route**

```typescript
import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { trip_id } = await request.json();

  if (!trip_id) {
    return NextResponse.json({ error: "Missing trip_id" }, { status: 400 });
  }

  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", trip_id)
    .single();

  if (!trip) return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  if (trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not organizer" }, { status: 403 });
  }
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Not in ballot-building" }, { status: 409 });
  }

  // Require at least one destination on the ballot before voting can start.
  const { count } = await supabase
    .from("destination_options")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", trip_id);

  if (!count || count === 0) {
    return NextResponse.json(
      { error: "Add at least one destination before starting voting" },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("trips")
    .update({ voting_started_at: new Date().toISOString() })
    .eq("id", trip_id)
    .is("voting_started_at", null);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true }, { status: 200 });
}
```

- [ ] **Step 2: Type check + curl (as logged-in organizer)**

```bash
cd app && npm run build
```

Open browser to the trip as organizer (cookie set), then in DevTools console:
```javascript
await fetch('/api/trips/start-voting', {
  method: 'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ trip_id: '<trip_id>' })
}).then(r => r.json());
```
Expected: `{ ok: true }`. Verify: `voting_started_at` is set.

- [ ] **Step 3: Commit**

```bash
git add app/app/api/trips/start-voting/route.ts
git commit -m "feat(api): organizer start-voting override"
```

---

## Task 8: API — organizer dismisses member-added destination

**Files:**
- Create: `app/app/api/destinations/dismiss/route.ts`

- [ ] **Step 1: Write the route**

```typescript
import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const { destination_id } = await request.json();

  if (!destination_id) {
    return NextResponse.json({ error: "Missing destination_id" }, { status: 400 });
  }

  const authClient = await createAuthClient();
  const { data: { user } } = await authClient.auth.getUser();

  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: destination } = await supabase
    .from("destination_options")
    .select("id, trip_id, added_by_member_id")
    .eq("id", destination_id)
    .single();

  if (!destination) {
    return NextResponse.json({ error: "Destination not found" }, { status: 404 });
  }
  if (destination.added_by_member_id === null) {
    return NextResponse.json({ error: "Cannot dismiss an organizer-added destination" }, { status: 400 });
  }

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, voting_started_at")
    .eq("id", destination.trip_id)
    .single();

  if (!trip || trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not organizer" }, { status: 403 });
  }
  if (trip.stage !== "voting_open" || trip.voting_started_at !== null) {
    return NextResponse.json({ error: "Can only dismiss during ballot-building" }, { status: 409 });
  }

  const { error } = await supabase
    .from("destination_options")
    .delete()
    .eq("id", destination_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true }, { status: 200 });
}
```

- [ ] **Step 2: Type check + curl**

```bash
cd app && npm run build
```

In organizer browser DevTools console:
```javascript
await fetch('/api/destinations/dismiss', {
  method: 'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ destination_id: '<member_added_destination_id>' })
}).then(r => r.json());
```
Expected: `{ ok: true }`. Verify the row is gone; verify the member can now add again (slot is automatically free because uniqueness is checked against existing rows).

- [ ] **Step 3: Commit**

```bash
git add app/app/api/destinations/dismiss/route.ts
git commit -m "feat(api): organizer dismiss member-added destination"
```

---

## Task 9: UI — `AddDestinationModal` component

**Files:**
- Create: `app/components/trip/AddDestinationModal.tsx`

- [ ] **Step 1: Write the component**

```typescript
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

        <label className="mt-4 block text-sm font-medium">What's special about it?</label>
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
```

- [ ] **Step 2: Type check**

```bash
cd app && npm run build
```

- [ ] **Step 3: Commit**

```bash
git add app/components/trip/AddDestinationModal.tsx
git commit -m "feat(ui): AddDestinationModal for member destination submission"
```

---

## Task 10: UI — `BallotBuildingPanel` component

**Files:**
- Create: `app/components/trip/BallotBuildingPanel.tsx`

- [ ] **Step 1: Write the component**

```typescript
"use client";

import { useState } from "react";
import type { Trip, TripMember, DestinationOption } from "@/types/database";
import { AddDestinationModal } from "./AddDestinationModal";

interface BallotBuildingPanelProps {
  trip: Trip;
  members: TripMember[];
  destinations: DestinationOption[];
  viewerMemberId: string | null;
  viewerIsOrganizer: boolean;
  viewerMemberToken: string | null;
  onRefresh: () => void;
}

const BACKSTOP_HOURS = 24;

export function BallotBuildingPanel({
  trip,
  members,
  destinations,
  viewerMemberId,
  viewerIsOrganizer,
  viewerMemberToken,
  onRefresh,
}: BallotBuildingPanelProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);

  const viewerMember = members.find((m) => m.id === viewerMemberId);
  const viewerHasAdded = destinations.some((d) => d.added_by_member_id === viewerMemberId);
  const viewerPassed = viewerMember?.passed_on_proposing ?? false;

  const nonOrganizers = members.filter((m) => !m.is_organizer);

  const deadlineMs = trip.voting_open_at
    ? new Date(trip.voting_open_at).getTime() + BACKSTOP_HOURS * 60 * 60 * 1000
    : null;
  const hoursLeft = deadlineMs ? Math.max(0, Math.round((deadlineMs - Date.now()) / (60 * 60 * 1000))) : null;

  async function pass() {
    if (!viewerMemberToken) return;
    setBusy(true);
    await fetch("/api/members/pass-proposing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id, member_token: viewerMemberToken }),
    });
    setBusy(false);
    onRefresh();
  }

  async function startVoting() {
    setBusy(true);
    await fetch("/api/trips/start-voting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trip_id: trip.id }),
    });
    setBusy(false);
    onRefresh();
  }

  async function dismissDestination(destinationId: string) {
    setBusy(true);
    await fetch("/api/destinations/dismiss", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination_id: destinationId }),
    });
    setBusy(false);
    onRefresh();
  }

  return (
    <div className="rounded-[14px] bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-yt-purple-dark">Suggest destinations</h2>
        {hoursLeft !== null && (
          <span className="text-xs text-gray-500">{hoursLeft}h left</span>
        )}
      </div>
      <p className="mt-1 text-sm text-gray-600">
        Each of you can pitch one place. Voting opens when everyone's weighed in (or in {hoursLeft ?? BACKSTOP_HOURS}h).
      </p>

      <ul className="mt-5 space-y-3">
        {members.map((m) => {
          const theirAdd = destinations.find((d) => d.added_by_member_id === m.id);
          const isSelf = m.id === viewerMemberId;

          return (
            <li key={m.id} className="flex items-start gap-3 rounded-[14px] border border-yt-border p-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                style={{ backgroundColor: m.avatar_color }}
              >
                {m.display_name.slice(0, 1).toUpperCase()}
              </span>

              <div className="flex-1">
                <div className="text-sm font-medium">
                  {m.display_name}
                  {m.is_organizer && <span className="ml-2 text-xs text-gray-500">(organizer)</span>}
                </div>

                {theirAdd ? (
                  <div className="mt-1 rounded-[14px] bg-yt-purple-light px-3 py-2">
                    <div className="text-sm font-medium text-yt-purple-dark">{theirAdd.name}</div>
                    {theirAdd.member_pitch && (
                      <div className="mt-0.5 text-xs text-gray-600">"{theirAdd.member_pitch}"</div>
                    )}
                  </div>
                ) : m.passed_on_proposing ? (
                  <div className="mt-1 text-sm text-gray-500 italic">Passed — happy with others' picks</div>
                ) : isSelf && !m.is_organizer ? (
                  <div className="mt-2 flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => setShowAdd(true)}
                      className="h-10 flex-1 rounded-[14px] bg-yt-purple px-4 text-sm font-medium text-white disabled:opacity-50"
                    >
                      Add my pick
                    </button>
                    <button
                      disabled={busy}
                      onClick={pass}
                      className="h-10 flex-1 rounded-[14px] border border-yt-border px-4 text-sm font-medium text-yt-purple-dark disabled:opacity-50"
                    >
                      I'm good with others' picks
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 text-sm text-gray-500">Waiting…</div>
                )}
              </div>

              {viewerIsOrganizer && theirAdd && theirAdd.added_by_member_id && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`Remove ${m.display_name}'s pick "${theirAdd.name}"?`)) {
                      dismissDestination(theirAdd.id);
                    }
                  }}
                  className="shrink-0 text-gray-400 hover:text-yt-accent"
                  aria-label={`Remove ${theirAdd.name}`}
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {/* Organizer-added cards (no × button on their own) */}
      {destinations.filter((d) => d.added_by_member_id === null).length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-gray-600">Organizer's picks</h3>
          <ul className="mt-2 space-y-2">
            {destinations
              .filter((d) => d.added_by_member_id === null)
              .map((d) => (
                <li key={d.id} className="rounded-[14px] border border-yt-border px-3 py-2 text-sm">
                  {d.name}
                </li>
              ))}
          </ul>
        </>
      )}

      {viewerIsOrganizer && (
        <button
          disabled={busy || destinations.length === 0}
          onClick={startVoting}
          className="mt-6 h-11 w-full rounded-[14px] border border-yt-purple text-yt-purple disabled:opacity-50"
        >
          Start voting now
        </button>
      )}

      {showAdd && viewerMemberToken && (
        <AddDestinationModal
          tripId={trip.id}
          memberToken={viewerMemberToken}
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            onRefresh();
          }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Type check**

```bash
cd app && npm run build
```

- [ ] **Step 3: Commit**

```bash
git add app/components/trip/BallotBuildingPanel.tsx
git commit -m "feat(ui): BallotBuildingPanel with by-name prompts and organizer moderation"
```

---

## Task 11: Integrate `BallotBuildingPanel` into dashboard

**Files:**
- Modify: `app/components/trip/DashboardView.tsx`

- [ ] **Step 1: Detect ballot-building state and render the panel**

At the top of `DashboardView.tsx`, add the import:

```typescript
import { BallotBuildingPanel } from "./BallotBuildingPanel";
```

Find the conditional branch that renders content for `trip.stage === "voting_open"`. Before that branch's current content, add:

```typescript
const inBallotBuilding = trip.stage === "voting_open" && trip.voting_started_at === null;

if (inBallotBuilding) {
  return (
    <BallotBuildingPanel
      trip={trip}
      members={members}
      destinations={destinations}
      viewerMemberId={viewerMemberId}
      viewerIsOrganizer={viewerIsOrganizer}
      viewerMemberToken={viewerMemberToken}
      onRefresh={refresh}
    />
  );
}
```

Ensure `members`, `destinations`, `viewerMemberId`, `viewerIsOrganizer`, `viewerMemberToken`, and `refresh` (a function that re-fetches state) are already available in `DashboardView.tsx`. If `destinations` is not already loaded in this component, add it to the data fetching block that loads trip/members. If `refresh` is not already defined, add a `router.refresh()` callback: `const refresh = () => router.refresh();` using `useRouter` from `next/navigation`.

- [ ] **Step 2: Type check + manual check**

```bash
cd app && npm run build
```

In dev server, lock dates on a test trip. Dashboard should now show the `BallotBuildingPanel` with each member's row, Add/Pass buttons for the viewer if they're a non-organizer member.

- [ ] **Step 3: Commit**

```bash
git add app/components/trip/DashboardView.tsx
git commit -m "feat(ui): dashboard renders BallotBuildingPanel during ballot-building"
```

---

## Task 12: Call `maybeAdvanceToVoting` on trip layout load

**Files:**
- Modify: `app/app/trip/[slug]/layout.tsx`

- [ ] **Step 1: Invoke the helper before returning the children**

In the layout's server component function (where the trip is loaded by slug), after the trip is fetched, add:

```typescript
import { maybeAdvanceToVoting } from "@/lib/voting-advance";

// ...inside the async function, after loading `trip`:
if (trip && trip.stage === "voting_open" && trip.voting_started_at === null) {
  const advanced = await maybeAdvanceToVoting(trip.id);
  if (advanced) {
    // Re-read the trip so downstream components see the updated voting_started_at.
    const { data: refreshed } = await supabase
      .from("trips")
      .select("*")
      .eq("id", trip.id)
      .single();
    if (refreshed) trip = refreshed;
  }
}
```

If `trip` is a `const`, change it to `let` so the re-assignment works. If the layout uses a helper like `loadTripBySlug`, call that helper again instead of inline SELECT.

- [ ] **Step 2: Type check + manual 24h backstop simulation**

```bash
cd app && npm run build
```

Manually simulate backstop in Supabase SQL editor:
```sql
UPDATE trips SET voting_open_at = NOW() - INTERVAL '25 hours' WHERE id = '<trip_id>';
```
Then reload the dashboard. Verify `voting_started_at` is now set (check in SQL editor) and the UI switches from ballot-building to voting.

- [ ] **Step 3: Commit**

```bash
git add app/app/trip/[slug]/layout.tsx
git commit -m "feat: enforce 24h backstop + auto-advance on every trip page load"
```

---

## Task 13: Vote page gate

**Files:**
- Modify: `app/app/trip/[slug]/vote/page.tsx`

- [ ] **Step 1: Redirect to dashboard during ballot-building**

At the top of the page component, after `trip` is loaded, add:

```typescript
import { redirect } from "next/navigation";

// ...after loading `trip`:
if (trip.stage === "voting_open" && trip.voting_started_at === null) {
  redirect(`/trip/${trip.slug}`);
}
```

This prevents direct navigation to `/vote` during ballot-building.

- [ ] **Step 2: Type check + manual check**

```bash
cd app && npm run build
```

Navigate directly to `/trip/<slug>/vote` during ballot-building. Expected: redirects to dashboard.

- [ ] **Step 3: Commit**

```bash
git add app/app/trip/[slug]/vote/page.tsx
git commit -m "feat(ui): vote page redirects to dashboard during ballot-building"
```

---

## Task 14: E2E manual walkthrough + update CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: E2E manual walkthrough**

Run through this full flow and confirm each step works:

1. Organizer creates trip with 4-person group, shares link.
2. 3 members join with their own tokens, submit dates.
3. Organizer locks dates — stage becomes `voting_open`, `voting_open_at` is set, `voting_started_at` is NULL.
4. Dashboard shows `BallotBuildingPanel`. Each member's row visible, "Waiting…" for non-self members.
5. Member A adds "Coorg" with pitch "misty mornings" → card appears in their row.
6. Member A tries to add "coorg" again (different token, lowercase) → `409` dedupe error.
7. Member A tries to add a 2nd destination → `409` cap error.
8. Member B clicks "I'm good with others' picks" → row shows "Passed".
9. Organizer dismisses Member A's "Coorg" via × → row goes back to Add/Pass buttons.
10. Member A re-adds "Coorg" → succeeds.
11. Member C adds "Rishikesh". Now A + C proposed, B passed → `maybeAdvanceToVoting` fires, `voting_started_at` is set.
12. Dashboard now shows voting UI (existing vote flow). `/vote` no longer redirects.
13. Create a second trip, lock dates, then in Supabase manually set `voting_open_at = NOW() - INTERVAL '25 hours'`. Reload dashboard → advances automatically on load (backstop path).
14. Create a third trip, lock dates, add one organizer destination, click "Start voting now" → advances immediately (organizer override path).

- [ ] **Step 2: Update `CLAUDE.md` to reflect the new feature**

In the **Project Structure** section under `app/`, add new API routes:
- `trips/start-voting/route.ts` — Organizer starts voting early (override)
- `destinations/dismiss/route.ts` — Organizer removes a member-added destination
- `members/pass-proposing/route.ts` — Member passes on proposing

Under `components/trip/`, add:
- `BallotBuildingPanel.tsx` — Ballot-building sub-phase UI (by-name prompts, organizer moderation)
- `AddDestinationModal.tsx` — Member destination submission form

Under `lib/`, add:
- `voting-advance.ts` — `maybeAdvanceToVoting` helper (all-responded + 24h backstop)

In the **Database Schema** section update:
- `trips`: add `voting_open_at TIMESTAMPTZ`, `voting_started_at TIMESTAMPTZ`
- `trip_members`: add `passed_on_proposing BOOL`
- `destination_options`: add `added_by_member_id UUID NULL → trip_members`, `member_pitch TEXT`

In the **3-Stage State Machine** section add:
> Inside `voting_open`, there is a ballot-building sub-phase: `voting_started_at IS NULL` means members can add one destination each or pass. Advances to full voting when every non-organizer has proposed or passed, organizer manually starts, or 24h elapses since `voting_open_at`. No new stage — the sub-phase is a flag on `voting_open`.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: CLAUDE.md covers ballot-building sub-phase + member-add flow"
```

---

## Out of scope for this plan (per brainstorm memory)

- Visible "Removed by organizer" accountability row — cut until data shows abuse.
- Blind-add mode (members type without seeing others' picks first) — v2 if silent-majority effect materializes.
- Image / cost / travel-time / weather auto-enrichment on member-added cards.
- Instrumentation dashboard for the three metrics (silent majority %, North Star tax, member-win %) — tracking is manual via Supabase queries for the first 5 trips.
- Public "reason" text on organizer dismiss — add only if abuse shows up.
