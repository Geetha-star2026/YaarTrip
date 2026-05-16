# Edit Group Size Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an authenticated organizer change `trip.group_size` from the dashboard while the trip is in `dates_open`, so the mismatch banner clears and lock-dates re-evaluates.

**Architecture:** One new POST API route (`/api/trips/edit-group-size`) mirroring `edit-dates`. One new client modal (`EditGroupSizeModal`) mirroring `WidenDatesModal`. Inline button added below the existing mismatch banner in `DashboardView`. Bonus: backfill the missing server-side range validation on `/api/trips` creation. All bounds (2–20), stage (`dates_open`), and floor (`new_size ≥ current_member_count`) enforced server-side; client mirrors for UX.

**Tech Stack:** Next.js 14 App Router, TypeScript, Supabase (`@supabase/ssr` for auth, `@supabase/supabase-js` service-role for writes), Tailwind, the local `@/components/ui/button`.

**Spec:** `docs/superpowers/specs/2026-05-16-edit-group-size-design.md`

**Branching note:** This plan assumes you start from a clean `main`. The branch `feat/member-destinations` is currently unmerged and unrelated — finish/merge that first, then begin Task 1. Do NOT branch from `feat/member-destinations`.

**Testing reality:** This codebase has no automated test runner (no jest/vitest in `app/package.json`). Verification gates per task are: (a) `npx tsc --noEmit`, (b) `npm run lint`, (c) named `curl` checks for API tasks, (d) named browser steps for UI tasks. Treat each named check as the "test" — the task is not complete until every named check passes with the stated expected output.

---

## Task 1: Branch + working tree

**Files:** none (git operations only).

- [ ] **Step 1: Confirm clean tree on `main`**

```bash
cd /Users/geethasalem/Documents/YaarTrip
git status
```

Expected: `On branch main` and `nothing to commit, working tree clean`. If you're on a different branch or have uncommitted work, stop and resolve before continuing.

- [ ] **Step 2: Pull latest**

```bash
git pull --ff-only
```

Expected: `Already up to date.` (or a fast-forward).

- [ ] **Step 3: Create feature branch**

```bash
git checkout -b feat/edit-group-size
```

Expected: `Switched to a new branch 'feat/edit-group-size'`.

---

## Task 2: Server-side range check on trip creation (bonus fix)

**Files:**
- Modify: `app/app/api/trips/route.ts:23-28`

This is the smallest unit of the feature and unrelated to the modal — ship it first so it lands on `main` cleanly even if the modal slips.

- [ ] **Step 1: Verify current behaviour (no validation)**

With the dev server NOT running, just inspect the existing file:

```bash
cd /Users/geethasalem/Documents/YaarTrip/app
grep -n "group_size" app/api/trips/route.ts
```

Expected output includes line 23 (`if (!name || !date_window_start || ...`) but **no** line that compares `group_size` to numeric bounds. That confirms the gap.

- [ ] **Step 2: Add the range check**

Edit `app/app/api/trips/route.ts`. After the existing required-fields check (around line 23-28), insert a numeric-range guard. Replace lines 23-28:

```ts
  if (!name || !date_window_start || !date_window_end || !group_size) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }
```

with:

```ts
  if (!name || !date_window_start || !date_window_end || !group_size) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const groupSizeNum = Number(group_size);
  if (!Number.isInteger(groupSizeNum) || groupSizeNum < 2 || groupSizeNum > 20) {
    return NextResponse.json(
      { error: "Group size must be a whole number between 2 and 20." },
      { status: 400 }
    );
  }
```

And update the existing `Number(group_size)` on the insert call (around line 60) to reuse `groupSizeNum`:

```ts
      group_size: groupSizeNum,
```

- [ ] **Step 3: Type check**

```bash
cd /Users/geethasalem/Documents/YaarTrip/app
npx tsc --noEmit
```

Expected: no output (clean exit). Any error stops the task — fix and re-run.

- [ ] **Step 4: Lint**

```bash
npm run lint
```

Expected: `✔ No ESLint warnings or errors`.

- [ ] **Step 5: Curl-test the new guard**

Start the dev server in another terminal: `npm run dev`. Then in this terminal:

```bash
# Out-of-range should 400
curl -s -o /dev/stdout -w "\n%{http_code}\n" -X POST http://localhost:3000/api/trips \
  -H "Content-Type: application/json" \
  -d '{"name":"x","date_window_start":"2026-06-01","date_window_end":"2026-06-30","group_size":25}'
```

Expected last line: `400`. Body: `{"error":"Group size must be a whole number between 2 and 20."}`.

Note: this curl will return `401 Not authenticated` because there's no session cookie, which is *also* a valid blocker — but the 401 check runs BEFORE the range check. To actually exercise the range check, run it from an authed browser tab via devtools fetch, OR temporarily reorder during local testing then restore. Skip this step if curl returns 401; rely on Task 6's E2E to catch range bugs end-to-end.

- [ ] **Step 6: Commit**

```bash
git add app/app/api/trips/route.ts
git commit -m "feat(api): validate group_size range (2-20) on trip creation"
```

---

## Task 3: New API route — `/api/trips/edit-group-size`

**Files:**
- Create: `app/app/api/trips/edit-group-size/route.ts`

- [ ] **Step 1: Verify the route does not exist yet**

```bash
cd /Users/geethasalem/Documents/YaarTrip
ls app/app/api/trips/edit-group-size/route.ts 2>/dev/null || echo "ok: route does not yet exist"
```

Expected: `ok: route does not yet exist`.

- [ ] **Step 2: Create the route file**

Create `app/app/api/trips/edit-group-size/route.ts` with the following contents. This mirrors `edit-dates/route.ts` plus the three feature-specific validation rules.

```ts
import { NextResponse } from "next/server";
import { createClient as createAuthClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const authClient = await createAuthClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json();
  const { trip_id, new_group_size } = body;

  if (!trip_id || new_group_size === undefined || new_group_size === null) {
    return NextResponse.json(
      { error: "Missing trip_id or new_group_size" },
      { status: 400 }
    );
  }

  const newSize = Number(new_group_size);
  if (!Number.isInteger(newSize) || newSize < 2 || newSize > 20) {
    return NextResponse.json(
      { error: "Group size must be a whole number between 2 and 20." },
      { status: 400 }
    );
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("organizer_id, stage, group_size")
    .eq("id", trip_id)
    .single();

  if (!trip) {
    return NextResponse.json({ error: "Trip not found" }, { status: 404 });
  }

  if (trip.organizer_id !== user.id) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  if (trip.stage !== "dates_open") {
    return NextResponse.json(
      { error: "Group size can only be changed before dates are locked." },
      { status: 422 }
    );
  }

  if (newSize === trip.group_size) {
    return NextResponse.json({ error: "No change to apply." }, { status: 400 });
  }

  const { count: memberCount, error: countErr } = await supabase
    .from("trip_members")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", trip_id);

  if (countErr) {
    return NextResponse.json({ error: countErr.message }, { status: 500 });
  }

  const actual = memberCount ?? 0;
  if (newSize < actual) {
    return NextResponse.json(
      {
        error: `You have ${actual} members already. Set the size to at least ${actual}, or remove members first.`,
      },
      { status: 422 }
    );
  }

  const { error } = await supabase
    .from("trips")
    .update({ group_size: newSize })
    .eq("id", trip_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 3: Type check**

```bash
cd /Users/geethasalem/Documents/YaarTrip/app
npx tsc --noEmit
```

Expected: no output.

- [ ] **Step 4: Lint**

```bash
npm run lint
```

Expected: `✔ No ESLint warnings or errors`.

- [ ] **Step 5: Dev server boot check**

```bash
npm run dev
```

Wait for `✓ Ready in ...ms` (no compile errors). Stop the server (Ctrl+C). End-to-end behaviour is exercised in Task 6.

- [ ] **Step 6: Commit**

```bash
git add app/app/api/trips/edit-group-size/route.ts
git commit -m "feat(api): edit-group-size endpoint (organizer, dates_open, 2-20, >= member count)"
```

---

## Task 4: New component — `EditGroupSizeModal`

**Files:**
- Create: `app/components/trip/EditGroupSizeModal.tsx`

- [ ] **Step 1: Verify the component does not exist yet**

```bash
ls app/components/trip/EditGroupSizeModal.tsx 2>/dev/null || echo "ok: component does not yet exist"
```

Expected: `ok: component does not yet exist`.

- [ ] **Step 2: Create the component file**

Create `app/components/trip/EditGroupSizeModal.tsx` with the following contents. Mirrors `WidenDatesModal.tsx` shell — sticky header, ESC + click-outside close, sticky footer, inline error.

```tsx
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
```

- [ ] **Step 3: Type check**

```bash
cd /Users/geethasalem/Documents/YaarTrip/app
npx tsc --noEmit
```

Expected: no output. If you see "Cannot find module `@/components/ui/button`" or similar, the import path is wrong — check the existing import in `WidenDatesModal.tsx`.

- [ ] **Step 4: Lint**

```bash
npm run lint
```

Expected: `✔ No ESLint warnings or errors`. If you see `react/no-unescaped-entities` on the apostrophe in `"That's already the current size."`, replace the `'` with `&apos;` in the JSX string (per CLAUDE.md gotcha #11).

- [ ] **Step 5: Commit**

```bash
git add app/components/trip/EditGroupSizeModal.tsx
git commit -m "feat(ui): EditGroupSizeModal with stepper + contextual helper text"
```

---

## Task 5: Wire the modal into `DashboardView`

**Files:**
- Modify: `app/components/trip/DashboardView.tsx` (lines 14, 74, 248-256, and the modal mount near 446-455)

- [ ] **Step 1: Add the import**

In `app/components/trip/DashboardView.tsx`, after the existing `WidenDatesModal` import on line 14, add the new import:

Replace:

```ts
import WidenDatesModal from "./WidenDatesModal";
```

with:

```ts
import WidenDatesModal from "./WidenDatesModal";
import EditGroupSizeModal from "./EditGroupSizeModal";
```

- [ ] **Step 2: Add the modal state**

In the same file, find line 74:

```ts
  const [showWidenModal, setShowWidenModal] = useState(false);
```

Replace with:

```ts
  const [showWidenModal, setShowWidenModal] = useState(false);
  const [showEditGroupSizeModal, setShowEditGroupSizeModal] = useState(false);
```

- [ ] **Step 3: Add the inline button below the mismatch banner**

Find the existing mismatch-banner block (lines 248-256):

```tsx
          {/* Group size mismatch warning (organizer only) */}
          {isOrganizer && groupSizeMismatch && trip.stage === "dates_open" && (
            <Card className="p-3 bg-yt-accent-light border-yt-accent/20">
              <div className="text-xs font-medium text-yt-text-accent">
                {fewerMembers
                  ? `Missing few. Please check (${members.length} of ${trip.group_size} joined)`
                  : `More members in group than original created. Please check (${members.length} of ${trip.group_size})`}
              </div>
            </Card>
          )}
```

Replace with:

```tsx
          {/* Group size mismatch warning (organizer only) */}
          {isOrganizer && groupSizeMismatch && trip.stage === "dates_open" && (
            <Card className="p-3 bg-yt-accent-light border-yt-accent/20">
              <div className="text-xs font-medium text-yt-text-accent">
                {fewerMembers
                  ? `Missing few. Please check (${members.length} of ${trip.group_size} joined)`
                  : `More members in group than original created. Please check (${members.length} of ${trip.group_size})`}
              </div>
              <button
                onClick={() => setShowEditGroupSizeModal(true)}
                className="mt-2 inline-flex items-center justify-center px-3 py-1.5 rounded-btn text-xs font-medium bg-yt-purple-light text-yt-purple-dark active:scale-[0.97] transition-transform"
              >
                Update group size
              </button>
            </Card>
          )}
```

- [ ] **Step 4: Mount the modal**

Find the existing `WidenDatesModal` mount near the bottom of the component (lines 446-455):

```tsx
      {showWidenModal && (
        <WidenDatesModal
          trip={trip}
          onClose={() => setShowWidenModal(false)}
          onSaved={() => {
            setShowWidenModal(false);
            window.location.reload();
          }}
        />
      )}
```

Replace with:

```tsx
      {showWidenModal && (
        <WidenDatesModal
          trip={trip}
          onClose={() => setShowWidenModal(false)}
          onSaved={() => {
            setShowWidenModal(false);
            window.location.reload();
          }}
        />
      )}
      {showEditGroupSizeModal && (
        <EditGroupSizeModal
          trip={trip}
          actualMembers={members.length}
          onClose={() => setShowEditGroupSizeModal(false)}
          onSaved={() => {
            setShowEditGroupSizeModal(false);
            window.location.reload();
          }}
        />
      )}
```

- [ ] **Step 5: Type check**

```bash
cd /Users/geethasalem/Documents/YaarTrip/app
npx tsc --noEmit
```

Expected: no output.

- [ ] **Step 6: Lint**

```bash
npm run lint
```

Expected: `✔ No ESLint warnings or errors`.

- [ ] **Step 7: Smoke-test in the browser**

```bash
npm run dev
```

Open `http://localhost:3000`. Sign in. Open any existing trip with a mismatch (or create one with `group_size=4` and have only the organizer joined — that gives the *Missing few* banner).

- Confirm: an **Update group size** button is now visible inside the mismatch banner card.
- Click it: the modal opens, stepper shows the default value, helper line reads correctly.
- ESC closes. Backdrop click closes. Cancel button closes.

Do NOT yet exercise full save flow — that's Task 6.

- [ ] **Step 8: Commit**

```bash
git add app/components/trip/DashboardView.tsx
git commit -m "feat(ui): wire EditGroupSizeModal next to mismatch banner"
```

---

## Task 6: Manual end-to-end walkthrough

**Files:** none modified.

This is the verification gate for the whole feature. Run it on `localhost:3000` with `npm run dev`. Use the Supabase dashboard SQL editor when you need to inspect rows directly. Note all observations in the task list — any deviation means the task is incomplete.

- [ ] **Step 1: Increase path**

1. As the organizer, create a trip with `group_size = 4` and any valid date window.
2. Share the link to 4 more accounts/browsers (or fake 5 members by joining 4 times with different browsers / localStorage-cleared incognito windows). Result: 5 members total, including organizer.
3. Reload the organizer dashboard.

Expected: red mismatch banner reads `More members in group than original created. Please check (5 of 4)`. **Update group size** button visible below it.

4. Click the button. Modal default = 5. Click Save.

Expected: modal closes → page reloads → banner gone → lock-dates section re-evaluates against `group_size=5`.

5. In Supabase SQL editor:
   ```sql
   SELECT group_size FROM trips WHERE id = '<that trip id>';
   ```
   Expected: `5`.

- [ ] **Step 2: Decrease path**

1. New trip, `group_size = 6`, only the organizer joined.
2. Dashboard shows `Missing few. Please check (1 of 6 joined)`.
3. Click **Update group size**, set value to 4 (must be ≥ actual=1, ✓). Save.

Expected: banner clears, `group_size` in DB is now `4`. Lock-dates still gated on dates submissions, not on group_size.

- [ ] **Step 3: Block-shrink case**

1. Trip with 5 members joined, `group_size = 5`. There is no mismatch banner here — so no Update button is rendered. To test the modal's block-shrink logic, temporarily force the banner by changing `group_size` directly in SQL to 6, then reload to surface the *Missing few* banner.
2. Open the modal. Stepper default = 6. Decrease to 3.

Expected: Save button is disabled. Helper text reads `5 members have joined — set size to at least 5.`

3. Bypass via curl (in another terminal, using an authed session cookie from devtools):
   ```bash
   curl -X POST http://localhost:3000/api/trips/edit-group-size \
     -H "Content-Type: application/json" \
     -H "Cookie: <copy sb-... cookies from devtools>" \
     -d '{"trip_id":"<that trip id>","new_group_size":3}'
   ```

Expected response: HTTP 422 with body `{"error":"You have 5 members already. Set the size to at least 5, or remove members first."}`.

- [ ] **Step 4: Out-of-range**

In the modal, type `1` directly into the input. Expected: Save disabled, helper text `Pick a number between 2 and 20.`. Type `21`. Same expected.

Verify the stepper buttons: at value=2 the − button is disabled; at value=20 the + button is disabled.

- [ ] **Step 5: Stage block**

Use a trip that has `stage = voting_open`. The Update button must not render on the dashboard (the inline-button condition `trip.stage === "dates_open"` fails). To test the server guard, curl:

```bash
curl -X POST http://localhost:3000/api/trips/edit-group-size \
  -H "Content-Type: application/json" \
  -H "Cookie: <authed cookies>" \
  -d '{"trip_id":"<voting_open trip id>","new_group_size":6}'
```

Expected: HTTP 422, `{"error":"Group size can only be changed before dates are locked."}`.

- [ ] **Step 6: Non-organizer auth checks**

Curl from an unauthenticated context (no Cookie header):

```bash
curl -X POST http://localhost:3000/api/trips/edit-group-size \
  -H "Content-Type: application/json" \
  -d '{"trip_id":"<any trip id>","new_group_size":5}'
```

Expected: HTTP 401, `{"error":"Not authenticated"}`.

Curl as an authed user who is NOT the organizer of that trip (sign in as someone else):

Expected: HTTP 403, `{"error":"Not authorized"}`.

- [ ] **Step 7: Member view**

Open a member-side browser on the same trip slug. Verify: no Update button is visible (only the banner text, if any mismatch surfaces to members at all — currently it doesn't since the banner is organizer-gated). Reload after the organizer saves: member sees the updated count in `Group progress` and `Date overlap`.

- [ ] **Step 8: Mobile touch targets**

Open Chrome devtools, switch to a mobile viewport (375x667 iPhone SE). Modal opens, stepper buttons measure ≥ 44px, input is tappable, Cancel/Save are full-width.

- [ ] **Step 9: Bonus-fix curl (Task 2 verification, deferred from Task 2 step 5)**

Now that you have an authed session, send a creation POST with an out-of-range size to confirm Task 2's guard fires after the auth check:

```bash
curl -X POST http://localhost:3000/api/trips \
  -H "Content-Type: application/json" \
  -H "Cookie: <authed cookies>" \
  -d '{"name":"oversize test","date_window_start":"2026-07-01","date_window_end":"2026-07-30","group_size":25,"member_token":"test"}'
```

Expected: HTTP 400, `{"error":"Group size must be a whole number between 2 and 20."}`.

- [ ] **Step 10: Clean up test data**

Delete any test trips created for this walkthrough from Supabase so they don't clutter the dashboard.

No commit for this task — all checks are observation-only.

---

## Task 7: Update `CLAUDE.md` and commit

**Files:**
- Modify: `CLAUDE.md` (Project Structure section + Business Rules → Group Size Validation section)

- [ ] **Step 1: Add the API route line**

In `CLAUDE.md`, find the `app/api/trips/` listing under **Project Structure** (look for `trips/start-voting/route.ts`). After that line, append:

```
    trips/edit-group-size/route.ts      Organizer changes group_size in dates_open stage (range 2-20, must be ≥ current member count)
```

(Keep the same column alignment as the existing entries.)

- [ ] **Step 2: Add the component line**

In `CLAUDE.md`, find the `components/trip/` listing. After the `BallotBuildingPanel.tsx` entry, append:

```
    EditGroupSizeModal.tsx              Organizer adjusts group_size when actual joins differ (range 2-20)
```

- [ ] **Step 3: Append to Business Rules → Group Size Validation**

In `CLAUDE.md`, find the section titled `### Group Size Validation` (under **Business Rules**). At the end of that section, append:

```markdown
- Organizer can edit `group_size` (range 2–20) only while `stage = dates_open`. Server enforces bounds, stage, and `new_size ≥ current_member_count` (re-queried at request time, not trusted from client). Edit surface lives next to the dashboard mismatch banner — visible only to organizer, only when a mismatch exists.
```

- [ ] **Step 4: Verify the file is internally consistent**

```bash
grep -n "edit-group-size\|EditGroupSizeModal\|2-20\|2–20" CLAUDE.md
```

Expected: at least 3 lines hit. The "2–20" (en-dash) appears in the Business Rules paragraph; "2-20" (hyphen) appears in the Project Structure entries.

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: CLAUDE.md notes for edit-group-size feature"
```

---

## Task 8: Push the branch

**Files:** none.

- [ ] **Step 1: Confirm clean working tree**

```bash
git status
```

Expected: `On branch feat/edit-group-size`, `nothing to commit, working tree clean`.

- [ ] **Step 2: Confirm commit history**

```bash
git log --oneline main..HEAD
```

Expected: 5 commits in this order (top = newest):

```
docs: CLAUDE.md notes for edit-group-size feature
feat(ui): wire EditGroupSizeModal next to mismatch banner
feat(ui): EditGroupSizeModal with stepper + contextual helper text
feat(api): edit-group-size endpoint (organizer, dates_open, 2-20, >= member count)
feat(api): validate group_size range (2-20) on trip creation
```

- [ ] **Step 3: Push**

```bash
git push -u origin feat/edit-group-size
```

Expected: branch pushed, gh prints a Compare/PR link. Do NOT open the PR yet — leave that to the operator who runs Task 6 in production-like staging.

---

## Out of scope (reaffirmed from spec)

- Editing `group_size` in `voting_open` / `confirmed`
- Removing specific members (would unblock shrink-below-joined as a separate feature)
- Notifying members on size change
- Realtime push to open member dashboards
- Audit log of size changes
