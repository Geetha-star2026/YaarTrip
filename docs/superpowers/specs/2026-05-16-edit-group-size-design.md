# Edit Group Size — Design

**Date:** 2026-05-16
**Branch (proposed):** `feat/edit-group-size`
**Status:** Design approved, ready for implementation plan.

## Problem

When `members.length ≠ trip.group_size`, the dashboard surfaces a mismatch banner — *"Missing few. Please check"* (fewer joined than expected) or *"More members in group than original created. Please check"* (more joined than expected) — but the **Lock dates** button stays disabled and the organizer has no recovery path. Today the only escape is recreating the trip.

## Goal

Give the organizer a single-screen, single-modal way to change `trip.group_size` while the trip is still in the `dates_open` stage, so the lock-dates flow can re-evaluate and proceed.

## Non-Goals

- Editing `group_size` in `voting_open` or `confirmed` (would interact with frozen ballots and vote-counting guards — defer to v2).
- Removing specific members (would unblock shrink-below-joined; separate feature).
- Notifying members when the organizer changes the size (members see the new count on next dashboard load — silent change is fine for v1).
- Audit log of size changes (no audit log infrastructure exists).
- Realtime push of the new size to members' open dashboards (out of scope; the trip page already requires a reload for most state changes).

## Approach

**Modal-driven edit with server-side enforcement.** The chosen approach mirrors the existing `WidenDatesModal` pattern: one modal, one API route, one inline button gated to the organizer in `dates_open`. Rejected alternatives:

- *"Lock dates with current group" button instead of editing size* — changes core validation, removes a real data signal (organizer's expected count), and is really a different feature.
- *Unified "Adjust trip" modal combining widen-dates + edit-size* — premature consolidation; the two edits trigger from different banners, and the unified modal would be mostly empty when only one bound is editable.

## Surface

### 1. New API route — `POST /api/trips/edit-group-size`

File: `app/app/api/trips/edit-group-size/route.ts`. Mirrors `app/app/api/trips/edit-dates/route.ts` exactly (auth → trip lookup → organizer check → stage check → validation → update → return).

**Request body:** `{ trip_id: string, new_group_size: number }`

**Response:** `{ success: true }` on `200`. Error responses below.

### 2. New component — `EditGroupSizeModal`

File: `app/components/trip/EditGroupSizeModal.tsx`. Mirrors `WidenDatesModal.tsx` shell:

- Sticky header, click-outside close, ESC handler
- Cancel + Save buttons, inline error region, 44px minimum touch targets
- Body content:
  - Helper line: *"Currently {group_size}. {actual_members} have joined."*
  - Numeric stepper (`<input type="number" min={2} max={20}>` or equivalent +/− stepper)
  - Default value: `Math.max(actual_members, group_size)`
- Client-side validation mirrors server rules; Save disabled when:
  - value is outside `[2, 20]`
  - value equals current `group_size` (no-op)
  - value is less than `actual_members`
- On Save success: call `onSaved()` to trigger parent reload.

**Props:** `{ trip, actualMembers, onClose, onSaved }`.

### 3. Wire-up in `DashboardView`

File: `app/components/trip/DashboardView.tsx`.

Around line 252 (existing mismatch-banner Card), append an **Update group size** button below the banner text. Add `showEditGroupSizeModal` state, mirroring the existing `showWidenModal` state at line 69. Render the modal conditionally at the bottom of the component (same pattern as `WidenDatesModal`).

**Visibility conditions** (all must be true):
- `groupSizeMismatch` (i.e., `members.length !== trip.group_size`)
- `trip.stage === "dates_open"`
- `isOrganizer`

**On `onSaved`:** reload the page via `window.location.reload()` — matches the lock-dates / widen-dates handlers in the same file. Banner re-evaluates from fresh trip data.

### 4. Bonus fix — `/api/trips/route.ts`

Add the missing server-side range validation on trip creation: reject if `group_size < 2 || group_size > 20` with `400`. The create-page stepper already clamps to `[2, 20]`, but a direct API POST currently accepts any integer. Same validation rule belongs on the same code path. In scope.

## Validation rules (server is authoritative)

Enforced in `/api/trips/edit-group-size/route.ts`:

| Rule | Failure response | Message |
|---|---|---|
| `2 ≤ new_group_size ≤ 20` | `400` | *"Group size must be between 2 and 20."* |
| `new_group_size !== trip.group_size` | `400` | *"No change to apply."* |
| `trip.stage === "dates_open"` | `422` | *"Group size can only be changed before dates are locked."* |
| `new_group_size ≥ count(trip_members WHERE trip_id)` | `422` | *"You have N members already. Set the size to at least N, or remove members first."* |

**Auth layer (same as edit-dates):**
- No session → `401`
- `session.user.id !== trip.organizer_id` → `403`
- Trip not found → `404`

The "≥ actual_members" check re-queries `trip_members` count server-side rather than trusting a client-supplied number. The client also disables Save below this threshold, but the server's count is the truth — a new member can join in the brief window between dashboard render and Save click, and that race must not produce a worse mismatch than the organizer intended.

## Data flow

1. Organizer sees the mismatch banner + **Update group size** button on the dashboard.
2. Click → modal opens with default value `max(actual_members, group_size)`.
3. Organizer picks a new value. Save button enables only when value is in `[2, 20]`, ≠ current, and ≥ actual_members.
4. Save → `POST /api/trips/edit-group-size` with `{ trip_id, new_group_size }`.
5. Server validates auth, stage, range, member count → `UPDATE trips SET group_size = ?` → `200`.
6. Modal calls `onSaved()` → `window.location.reload()`.
7. Fresh dashboard render. Banner clears (or flips, in edge cases). Lock-dates button re-evaluates against the new size.

## Error handling

- **Server 4xx with JSON `{ error: string }`** → modal displays `error` inline below the stepper, Save stays enabled so the organizer can adjust and retry.
- **Network failure** → generic *"Couldn't update group size. Try again."*, inline.
- **Disabled-Save UX** → helper text under the stepper changes contextually:
  - value < actual_members → *"{N} members have joined — set size to at least {N}."*
  - value === current → *"That's already the current size."*
  - value out of range → *"Pick a number between 2 and 20."*

## Testing

### Server (manual via curl)

| Case | Expected |
|---|---|
| Valid auth + valid size + `dates_open` + size ≥ joined | `200`, DB row updated |
| No auth | `401` |
| Authed but not organizer | `403` |
| Trip not found | `404` |
| `new_group_size = 1` or `21` | `400` |
| `new_group_size === current` | `400` "No change to apply" |
| `new_group_size < members.length` | `422` "You have N members already..." |
| `stage = voting_open` or `confirmed` | `422` "Group size can only be changed..." |
| `/api/trips` POST with `group_size = 25` (bonus fix) | `400` |

### E2E walkthrough (browser, localhost)

1. **Increase path:** Create trip `group_size=4`. 5 yaars join. Dashboard shows *"More members..."* banner + **Update group size** button. Click → modal default = 5 → Save → reload → banner gone → lock-dates re-evaluates.
2. **Decrease path:** Trip `group_size=6`, only 4 join. *"Missing few"* banner. Click Update → stepper default = 6 → adjust to 4 → Save → banner clears → lock-dates active.
3. **Block-shrink:** Trip with 5 joined, `group_size=5`. Open modal, set `3` → Save disabled, helper says *"5 members have joined — set size to at least 5."* Bypass via curl → `422`.
4. **Out-of-range:** Modal, type `1` → Save disabled. Type `21` → Save disabled.
5. **Stage block:** Lock dates on a trip → banner is gone (button-condition fails). `curl POST /api/trips/edit-group-size` → `422`.
6. **Members view:** Member reloads during edit → sees no button, only banner text. After organizer saves, member's next reload shows updated count.
7. **Mobile:** 44px touch targets verified on iOS Safari and Android Chrome.

## Files touched

- **New** — `app/app/api/trips/edit-group-size/route.ts`
- **New** — `app/components/trip/EditGroupSizeModal.tsx`
- **Modified** — `app/components/trip/DashboardView.tsx` (state + button + modal mount)
- **Modified** — `app/app/api/trips/route.ts` (bonus range-check on create)
- **Modified** — `CLAUDE.md` (Project Structure + Business Rules → Group Size Validation sections)

## CLAUDE.md updates

In **Project Structure** under `app/api/trips/`:

> `edit-group-size/route.ts` — Organizer changes `group_size` in `dates_open` stage (range 2–20, must be ≥ current member count)

Under `components/trip/`:

> `EditGroupSizeModal.tsx` — Organizer adjusts `group_size` when actual joins differ from the original

In **Business Rules → Group Size Validation**, append:

> Organizer can edit `group_size` (range 2–20) only while `stage = dates_open`. Server enforces bounds, stage, and `new_size ≥ current_member_count` (re-queried at request time, not trusted from client). Edit surface lives next to the dashboard mismatch banner — visible only to organizer, only when a mismatch exists.

## Open questions

None at design time. All design-level questions resolved during brainstorming.
