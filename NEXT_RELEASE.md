# Next Release — YaarTrip

Scenarios queued for the next release. Each entry: what's broken or missing, why it matters, proposed fix, target branch, status.

---

## Status snapshot (2026-05-14)

`feat/member-destinations` — B1.1–B1.4 fixes coded + lint/type-clean. E2E partially verified on localhost:
- ✅ B1.1 gold banner ("24h elapsed, no destinations yet") rendered correctly on slug `f6sxmrgf` after backdating `voting_open_at`
- ✅ B1.3 organizer Add/Pass buttons appear on the organizer's own row in BallotBuildingPanel
- ⏸️ B1.2 lock-dates reload — not yet exercised (requires fresh trip)
- ⏸️ B1.4 vote page dead code — not yet exercised
- ⏸️ Case 10 (organizer adds destination via panel) — blocked tonight on a localhost token/DB mismatch (see "Bug: Restore-as-organizer" below); resume here tomorrow

**Tomorrow resume path:**
1. Compare `localStorage.yt_member_token` (Console: `JSON.stringify(localStorage.getItem('yt_member_token'))`) vs DB `member_token` (`SELECT length(member_token) FROM trip_members WHERE … is_organizer=TRUE`). If lengths differ (37 vs 36), the `P` prefix from DevTools rendering got into the SQL UPDATE — re-run UPDATE with the clean 36-char value
2. Once `(you)` tag appears on organizer row → click "Add my pick" → verify DB row has `added_by_member_id = <organizer id>` (NOT NULL) and `member_pitch = "..."` populated (NOT NULL)
3. Run Cases 11, 12, 9b from the test plan
4. Fix the Restore-as-organizer duplicate bug (below) — or defer to a follow-up branch
5. Push branch → open PR → merge

---

## Bug: Voting auto-advances with zero destinations

**Discovered:** 2026-04-22 during member-destinations E2E (step 13, backstop path).
**Status:** ✅ Fixed on `feat/member-destinations` (2026-05-14, B1.1) — pending end-to-end verification.

### Symptom

When the 24h backstop fires (or all members pass without anyone proposing), `trips.voting_started_at` is set even when the ballot has zero destinations. Members land on the `/vote` page with nothing to vote on.

### Two paths trigger this

1. **Backstop path:** `voting_open_at + 24h` elapsed, nobody proposed → advance fires.
2. **All-passed path:** every non-organizer member taps "I'm good with others' picks" and nobody proposes → advance fires.

Reproduced 2026-04-22 in trip `Test Apr22-2` (slug `buscm5p8`): organizer locked dates → `voting_open_at` was backdated 25h via Supabase → reload → `voting_started_at` set with zero destinations on the ballot.

### Root cause

`lib/voting-advance.ts` checks destination count only in the solo-organizer branch (lines 45-49). The backstop check at line 33 and the all-passed check at line 59 skip this guard, so they both happily advance to an empty ballot.

```ts
// Current (buggy) flow:
let advance = backstopElapsed;     // ← if 24h elapsed, advance=true immediately
if (!advance) {                    // ← skips dest-count check entirely
  // ... member-response logic, with dest-count only in solo-organizer sub-branch
}
```

### Proposed fix

Add a universal guard before the trip update: never advance if `destination_options` count is zero. The solo-organizer-specific check becomes redundant and can be deleted.

```ts
if (!advance) return false;

// Universal guard: never advance to a zero-destination ballot
const { count: destCount } = await supabase
  .from("destination_options")
  .select("id", { count: "exact", head: true })
  .eq("trip_id", tripId);
if ((destCount ?? 0) === 0) return false;

const { error } = await supabase
  .from("trips")
  .update({ voting_started_at: new Date().toISOString() })
  ...
```

### Product behavior when guard blocks

- Trip stays in `voting_open` with `voting_started_at = NULL` (ballot-building sub-phase continues).
- Dashboard surfaces a banner to the organizer: *"24h elapsed, no destinations yet. Add one to start voting, or invite more yaars."*
- Organizer can either add a rich-card destination via the existing flow, or hit "Start voting now" override once at least one destination exists.
- Members continue to see the by-name Add/Pass row (no change).

### E2E coverage to add

New manual case (numbered 9 in the existing plan): create trip → lock dates → backdate `voting_open_at` 25h → reload → expect `voting_started_at IS NULL` and the new "24h elapsed" banner visible to the organizer.

---

## Bug: Dashboard doesn't refresh after Lock dates POST succeeds

**Discovered:** 2026-04-22 during member-destinations E2E (step 14 setup, trip `Test Apr22-3` slug `ycnk9kwq`).
**Status:** open. Fix should land on `feat/member-destinations` before merge.

### Symptom

Organizer clicks **Lock dates**. The API succeeds (DB confirms `stage=voting_open`, `voting_open_at` set, `locked_date_start/end` populated). But the dashboard UI stays on the pre-lock view — the same "Date overlap → Lock dates" card is still visible. User must manually reload to see the BallotBuildingPanel and the "Dates locked" confirmation.

### Expected vs actual

- **Expected:** After lock POST returns, page re-fetches trip + renders BallotBuildingPanel, with members in "Waiting…" state.
- **Actual:** Page is frozen on the prior state. Lock button still showing. No indication anything happened.

### Root cause

`app/components/trip/DashboardView.tsx:90-100`:

```ts
async function handleLockDates(startDate: string, endDate: string) {
  await fetch("/api/trips/lock-dates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      trip_id: trip.id,
      locked_date_start: startDate,
      locked_date_end: endDate,
    }),
  });
}
```

Fires the POST and returns. No `window.location.reload()`, no `router.refresh()`, no state update, no error handling. If the API 422s (e.g., from the 5-state validation tripping), the user sees nothing either.

### Proposed fix

Mirror the existing `WidenDatesModal.onSaved` pattern at `DashboardView.tsx:421-424` — reload on success, surface error on failure:

```ts
async function handleLockDates(startDate: string, endDate: string) {
  const res = await fetch("/api/trips/lock-dates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      trip_id: trip.id,
      locked_date_start: startDate,
      locked_date_end: endDate,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    alert(data.error || "Couldn't lock dates. Try again.");
    return;
  }
  window.location.reload();
}
```

(`alert()` is a placeholder — should be a proper toast matching design system; toast component doesn't exist yet so deferring that to a separate task.)

### Adjacent risk to investigate

Other handlers in `DashboardView.tsx` likely have the same fire-and-forget pattern — e.g., `handleEditDates` at line 102. Audit all `async function handle*` that POST and ensure each either reloads, refreshes, or updates local state on success, and surfaces errors on failure. Don't ship more silent-fail handlers.

### E2E coverage to add

Manual case: lock dates → expect dashboard to immediately swap to BallotBuildingPanel without manual reload. Negative case: stub the API to 422 → expect inline error visible to the organizer.

---

## Bug: Organizer can't add destinations during ballot-building

**Discovered:** 2026-04-22 during member-destinations E2E (step 14, trip `Test Apr22-3` slug `ycnk9kwq`).
**Status:** open. Fix should land on `feat/member-destinations` before merge.

### Symptom

On the BallotBuildingPanel, the organizer's own row shows only `Waiting…` — no Add destination / Pass buttons. The organizer has no surface in the dashboard to pitch a destination. The `/vote` rich-card add flow is unreachable because the page redirects away during ballot-building (`vote/page.tsx:54-57`). So the organizer is fully locked out of pitching during the ballot-building sub-phase.

### Why this matters

- **Solo-organizer trips become unstartable** via the all-responded path. They can only advance via the 24h backstop (which currently produces a zero-destination ballot per the bug above) or by clicking "Start voting now" — which itself is disabled until ≥1 destination exists. Deadlock.
- **Multi-member trips** force the organizer into a passive role, contradicting the principle "organizer's vote has equal weight; organizer is also a participant."
- The original spec brainstorm explicitly said "by-name rows, Add/Pass for self" — that "for self" should include the organizer.

### Root cause

`app/components/trip/BallotBuildingPanel.tsx:160`:

```ts
) : isSelf && !m.is_organizer ? (
  <div className="mt-2 flex gap-2">
    <button onClick={...}>Add destination</button>
    <button onClick={...}>Pass</button>
  </div>
) : (
  <div className="mt-1 text-xs text-yt-text-muted">Waiting…</div>
)
```

The `&& !m.is_organizer` clause was added during build to keep organizer separate from member-add flow, but no replacement add surface for organizer was wired in.

### Proposed fix (recommended path)

**Treat organizer as a peer during ballot-building.** Remove `&& !m.is_organizer` on line 160 so the organizer's own row gets the same Add destination + Pass buttons as members. The API (`/api/destinations/add`) already accepts both organizer and member tokens (per spec memory), and the organizer's `member_token` is synced to localStorage at trip creation.

This means: organizer-added destinations via the panel will have `added_by_member_id = <organizer's trip_members.id>` (NOT NULL), making them "bare name + pitch" cards per the existing schema convention. That's a small spec tweak — the schema convention "organizer-added = NULL = rich card" no longer strictly holds, since organizer can now also do bare-name adds.

### Alternative (more code, more consistent with original schema convention)

Add a separate "+ Add rich card" CTA on the BallotBuildingPanel visible only to organizer. Submits via the existing rich-card form (image, vibe, cost, etc.) and stores with `added_by_member_id = NULL`. Organizer would NOT get the bare-name Add/Pass buttons. Preserves the schema's rich-vs-bare distinction but doubles the organizer UX surface.

Recommend the simpler fix unless there's a strong product reason to keep rich-card adds organizer-only.

### Adjacent

When fixing, also revisit the "Start voting now" button label and disabled state. Currently when `destinations.length === 0` it reads "Add at least one destination first" but the organizer has no way to act on that prompt — fixing the Add-button bug also makes that prompt actionable.

### E2E coverage to add

Manual case: organizer-only trip (group_size=1) → lock dates → expect Add/Pass buttons on organizer's row → organizer adds "Goa" + pitch → "Start voting now" enables → click → voting starts. Same flow with multi-member trip, organizer adds a destination from their own row.

---

## Bug: Restore-as-organizer creates duplicate trip_members row

**Discovered:** 2026-05-14 during `feat/member-destinations` E2E on slug `f6sxmrgf`.
**Status:** open. Not blocking the `feat/member-destinations` merge — file as a follow-up.

### Symptom

When the organizer opens a trip they originally created in production from a different domain (e.g. localhost), their `yt_member_token` localStorage is empty, so the page prompts `"What should your yaars call you?"` and the restore-organizer endpoint inserts a brand-new `trip_members` row with `is_organizer=TRUE`. The original organizer row still exists with the old `member_token`, so the trip now has **two organizer rows**. Manual SQL cleanup is required each time it happens (delete duplicate, update surviving row's `member_token` to match the new localStorage value).

Downstream effect: `useMemberIdentity` can match either row depending on which token is in localStorage; the BallotBuildingPanel may render the wrong row as `(you)`, and `currentMember` may be `null` if neither matches cleanly.

### Root cause

`app/app/api/trips/restore-organizer/route.ts:45-55` blindly inserts a new `is_organizer:true` row whenever the supplied localStorage token doesn't match an existing row, with no check for an existing organizer row keyed on `(trip_id, organizer_id = auth.uid())`.

### Proposed fix

Before inserting, query for an existing organizer row owned by the authenticated user:

```ts
const { data: existing } = await supabase
  .from("trip_members")
  .select("id, member_token")
  .eq("trip_id", trip_id)
  .eq("is_organizer", true)
  .maybeSingle();

if (existing) {
  // Re-link: update the existing row's member_token to the new localStorage value
  await supabase
    .from("trip_members")
    .update({ member_token })
    .eq("id", existing.id);
  return NextResponse.json({ ok: true, member_id: existing.id });
}

// No existing organizer row — safe to insert (legacy/recovery case)
```

Gate the auth check against `trips.organizer_id` so a non-organizer authed user can't hijack the organizer slot.

### E2E coverage to add

Manual case: create a trip on prod → open the same `/trip/[slug]` on localhost (different domain, empty localStorage) → expect a single organizer row in the DB after the restore prompt, with `member_token` updated to the localhost value. No duplicate row.
