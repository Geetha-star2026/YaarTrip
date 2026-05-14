# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current Work — Resume here tomorrow (paused 2026-05-14 evening)

**Branch:** `feat/member-destinations` — B1.1–B1.4 coded + lint/type-clean + committed. Local-only, not pushed. Mid-E2E.

### Done this session
- **B1.1** — `lib/voting-advance.ts` universal dest-count guard + `DashboardView.tsx` gold "24h elapsed, no destinations yet" banner (organizer-only, fires when `voting_open_at + 24h` elapsed AND `destinations=0`). **Verified ✅** on slug `f6sxmrgf`.
- **B1.2** — `DashboardView.tsx` `handleLockDates` + adjacent `handleEditDates` now check `res.ok`, reload on success, `alert()` on failure. **Not yet exercised** (needs fresh test trip locked on localhost — prior trip was locked on prod which doesn't have this code).
- **B1.3** — `BallotBuildingPanel.tsx` removes `&& !m.is_organizer` so organizer's row shows Add/Pass. **Plus API fixes:** `destinations/add/route.ts` now uses `richCardPath` flag (true only when no `member_token` is sent) so organizer pitching via panel stores correctly as `added_by_member_id = org's id, member_pitch = "..."` instead of collapsing to `NULL`+`NULL`. `pass-proposing/route.ts` no longer rejects organizer. **Panel UI verified ✅**, **DB persistence not yet verified** (blocked on token mismatch — see below).
- **B1.4** — Deleted ~70 lines from `app/app/trip/[slug]/vote/page.tsx`: `TYPE_PRESETS`, 5 form state vars, `handleAddDestination`, the dead "+ Add destination option" block, and the now-unused `Input` import. **Not yet exercised.**

### Stuck point
Test trip `slug='f6sxmrgf'` on localhost:3000. After cleaning up a duplicate organizer row in Supabase and updating the surviving row's `member_token` to match localhost's localStorage, the panel still doesn't render `(you)` on the organizer row → no Add/Pass buttons → can't run Case 10.

**Suspected cause:** the DevTools Application tab displays `yt_member_token` with a leading `P` artifact (a UI render quirk; UUIDs are 36 chars). The SQL UPDATE for re-linking may have stored the 37-char `P29b449b3-...` value while localStorage actually holds the clean 36-char `29b449b3-...`. Result: `useMemberIdentity` finds no row → `currentMember=null` → `isSelf=false`.

### Tomorrow — first three commands

1. `cd /Users/geethasalem/Documents/YaarTrip/app && npm run dev`
2. In localhost devtools **Console tab** (not Application tab), paste and Enter:
   ```js
   JSON.stringify(localStorage.getItem('yt_member_token'))
   ```
   Note the exact value AND length (should be 36 hex+dashes inside the quotes).
3. In Supabase SQL editor:
   ```sql
   SELECT member_token, length(member_token) AS len
   FROM trip_members
   WHERE trip_id = (SELECT id FROM trips WHERE slug = 'f6sxmrgf') AND is_organizer = TRUE;
   ```
   If `len = 37`, run:
   ```sql
   UPDATE trip_members
   SET member_token = 'PASTE_CONSOLE_VALUE_WITHOUT_OUTER_QUOTES_HERE'
   WHERE trip_id = (SELECT id FROM trips WHERE slug = 'f6sxmrgf') AND is_organizer = TRUE;
   ```

Then hard-reload `localhost:3000/trip/f6sxmrgf` (Cmd+Shift+R) — `(you)` should appear next to organizer row, Add my pick / I'm good buttons visible. Continue Case 10 (add destination, verify DB persistence) → Case 11 (solo-organizer) → Case 12 (vote page) → Case 9b (all-passed).

### New bug discovered tonight (not blocking B1.x, file later)
`app/app/api/trips/restore-organizer/route.ts:45-55` blindly inserts a new `is_organizer:true` row whenever localStorage token doesn't match. Should first check whether an organizer row already exists for `(trip_id, organizer_id=user.id)` and re-link its `member_token` instead. Triggered for Geetha when she opened a prod-created trip on localhost (different domain → empty localStorage → `window.prompt("What should your yaars call you?")` → duplicate organizer row). Manual SQL cleanup needed each time it happens until fixed.

### Other queued work
See `NEXT_RELEASE.md` for full bug bodies. Plan docs at repo root (`YaarTrip_*Plan.md`).

## Ballot-Building Sub-Phase

`stage=voting_open` has two sub-phases gated by `trips.voting_started_at`:
- `voting_started_at IS NULL` → ballot-building: members see by-name row with [Add destination] / [Pass] buttons
- Member adds: POST `/api/destinations/add` with `member_token` + name + pitch. Enforces 1-per-member cap + dedupe. Triggers `maybeAdvanceToVoting`
- Member passes: POST `/api/members/pass-proposing`. Sets `passed_on_proposing=true`. Triggers `maybeAdvanceToVoting`
- Organizer dismisses: DELETE via `/api/destinations/dismiss`. Cannot dismiss organizer-added cards (those have NULL `added_by_member_id`). Frees member's slot
- Organizer override: POST `/api/trips/start-voting`. Requires ≥1 destination. Sets `voting_started_at = now()`
- Auto-advance: (a) every non-organizer has proposed OR passed, (b) `voting_open_at + 24h` elapsed (backstop). Solo-organizer trips advance when ≥1 destination exists. Idempotent — `.is("voting_started_at", null)` guard prevents double-set

## What Is This

YaarTrip is a WhatsApp-adjacent coordination layer for Indian friend groups. It solves the 2-4 week gap between "let's go somewhere" and "we're confirmed." Non-negotiable constraint: a non-organizer participates in <60 seconds, no app download, no account creation.

**North Star Metric:** % of dashboards with confirmed dates within 7 days.

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Database:** Supabase (Postgres + Realtime + Auth)
- **Styling:** Tailwind CSS v3 + shadcn/ui (base-nova style)
- **Deployment target:** Vercel (live at `yaar-trip.vercel.app`)
- **Repo root:** `~/Documents/YaarTrip` (contains `.git`, PRDs, HTML prototypes)
- **Next.js app:** `~/Documents/YaarTrip/app` — `cd app` before any `npm` command

## Architecture

### Auth Model (Critical — read carefully)

- **Organizer:** Supabase magic link auth (email). Identity = `auth.uid()`.
- **Members:** NO Supabase auth. Identity = `member_token` UUID in localStorage. This is the sole identity key for non-organizers.
- **Organizer's member_token:** Sent from the client during trip creation so it matches localStorage. If this gets out of sync, the organizer can't submit dates or vote.
- **Reads:** Public SELECT via RLS (anon key sufficient).
- **Writes:** All writes go through Next.js API routes using `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS). API routes validate `member_token` or auth session before writing.

### 3-Stage State Machine

```
dates_open → voting_open → confirmed
```

- `dates_open`: Members submit available dates. Organizer can lock dates only when ALL members responded AND group size matches AND majority overlap exists.
- `voting_open`: Dates are locked. Has two sub-phases gated by `voting_started_at`:
  - **Ballot-building** (`voting_started_at IS NULL`): members add one destination each (bare name + 60-char pitch) or pass. Organizer can dismiss member-added cards. Advances when all respond OR 24h backstop hits OR organizer overrides.
  - **Voting live** (`voting_started_at IS NOT NULL`): members vote on frozen ballot. Organizer confirms (winner computed server-side from actual votes — no client bias).
- `confirmed`: Destination locked. Booking tracker unlocked.

No dead states. Locking dates immediately opens voting (ballot-building sub-phase).

### Session Persistence

Members returning to the same trip link (hours/days later) land exactly where they left off. The `yt_member_token` in localStorage maps to their `trip_members` row. On page load: check auth session (organizer?) → check localStorage token → skip join form if member exists → hydrate full state from DB.

## Project Structure

**Top-level reference files** (in repo root, not in `app/`):
- `CLAUDE.md` — this file
- `NEXT_RELEASE.md` — release-tracking doc; bugs/features queued for the next release with symptom + root cause + proposed fix + target branch
- `YaarTrip_MemberDestinations_Plan.md` — completed plan for `feat/member-destinations`
- `YaarTrip_EditGroupSize_Plan.md` — queued plan for `feat/edit-group-size`

```
app/
  page.tsx                              Landing page
  layout.tsx                            Root layout (PWA meta tags, fonts)
  globals.css                           Tailwind directives + CSS variables
  (auth)/login/page.tsx                 Magic link login
  (auth)/callback/route.ts              Auth callback
  create/page.tsx                       S0: Trip creation (date validation, member_token sync)
  trip/[slug]/
    layout.tsx                          Server layout (loads trip, generates OG metadata)
    page.tsx                            S1/S2/S4: Context-aware dashboard (Suspense-wrapped)
    dates/page.tsx                      S3: Date picker (multi-month calendar)
    vote/page.tsx                       S5: Destination voting + add destinations
    results/page.tsx                    S6: Vote results (winner or "Let's Discuss" on tie)
    bookings/page.tsx                   S7: Booking tracker (gated until confirmed, realtime)
  api/
    trips/route.ts                      Create trip (accepts member_token for organizer row)
    trips/lock-dates/route.ts           Lock dates (validates all responded + group size + majority)
    trips/edit-dates/route.ts           Revert to dates_open OR widen window (accepts `widen: true` → widen_trip_window RPC)
    trips/restore-organizer/route.ts    Re-link organizer row when localStorage token lost (auth-gated)
    trips/confirm-destination/route.ts  Confirm destination (winner computed SERVER-SIDE from votes)
    trips/start-voting/route.ts         Organizer override: end ballot-building early (requires ≥1 destination)
    members/join/route.ts               Join trip
    members/flag-conflict/route.ts      Member toggles window_conflict status (dates don't work for them)
    members/pass-proposing/route.ts     Member taps "I'm good with organizer's picks" during ballot-building
    dates/submit/route.ts               Submit/re-submit dates
    destinations/add/route.ts           Add destination option (organizer rich-card OR member bare-name+pitch; gated by ballot-building)
    destinations/dismiss/route.ts       Organizer × on member-added card during ballot-building (frees member's slot)
    votes/cast/route.ts                 Cast/change vote (upsert)
    bookings/update/route.ts            Toggle flight/hotel booked (validates member_token)
    og/[slug]/route.tsx                 Dynamic OG image (edge runtime, stage-aware)

components/
  trip/
    DashboardView.tsx                   S4: Full dashboard with group progress, overlap, activity board, group size warnings
    ShareLinkView.tsx                   S1: Post-creation share link view
    InviteView.tsx                      S2: Member invite + join form
    GroupProgressDots.tsx               Colored dots per member
    ActivityBoard.tsx                   Per-member rows with rank badges + status icons
    WidenDatesModal.tsx                 Organizer-only range picker to widen trip window (widen-only guardrail, ESC/click-outside)
    AddDestinationModal.tsx             Member ballot-building modal (name + 60-char pitch, click-outside close)
    BallotBuildingPanel.tsx             Ballot-building sub-phase UI (by-name rows, Add/Pass, organizer dismiss, Start-voting)
  dates/
    DateCalendar.tsx                    Multi-month calendar with window highlight (renders all months in range)
    DateOverlapSurface.tsx              Ranked overlap windows + lock button with 5-state validation
  ui/                                   shadcn components (button, card, input, label)

lib/
  supabase/client.ts                    Browser Supabase client
  supabase/server.ts                    Server Supabase client (cookie-based)
  supabase/middleware.ts                Session refresh middleware
  hooks/useMemberIdentity.ts            localStorage token + member lookup hook
  voting-advance.ts                     maybeAdvanceToVoting(tripId) — idempotent helper, fires on member add/pass and layout load
  utils.ts                              shadcn cn() utility
  utils/slug.ts                         nanoid(8) with safe alphabet
  utils/colors.ts                       Avatar colors + initials
  utils/date-overlap.ts                 Overlap algorithm (client-side)
  utils/share.ts                        WhatsApp share URLs (3 stage variants)

types/database.ts                       Trip, TripMember, DateSubmission, DestinationOption, DestinationVote
middleware.ts                           Auth middleware (protects /create)
public/manifest.json                    PWA manifest
components.json                         shadcn/ui configuration (base-nova style)
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_window_conflict_status.sql
supabase/migrations/003_widen_window_rpc.sql
supabase/migrations/004_ballot_building.sql
```

## Database Schema

### `trips`
`id` UUID PK, `slug` TEXT UNIQUE (nanoid), `name`, `organizer_id` → auth.users, `date_window_start/end` DATE, `group_size` INT, `origin_city` TEXT, `stage` TEXT (`dates_open` | `voting_open` | `confirmed`), `locked_date_start/end` DATE, `confirmed_destination_id` UUID, `voting_open_at` TIMESTAMPTZ, `voting_started_at` TIMESTAMPTZ (NULL = ballot-building sub-phase).

### `trip_members`
`id` UUID PK, `trip_id` → trips, `display_name`, `member_token` TEXT, `is_organizer` BOOL, `avatar_color` TEXT, `status` (`joined` | `dates_submitted` | `window_conflict` | `voted`), `submission_rank` INT, `flight_booked` BOOL, `hotel_booked` BOOL, `passed_on_proposing` BOOL DEFAULT FALSE. UNIQUE(trip_id, member_token).

`window_conflict` is set when a member flags that none of the trip window works for them (via `/api/members/flag-conflict`). Dashboard surfaces a "widen trip dates" banner; the `widen_trip_window` RPC atomically resets all `window_conflict` members back to `joined`.

### `date_submissions`
`id` UUID PK, `trip_id` → trips, `member_id` → trip_members, `available_start` DATE, `available_end` DATE. UNIQUE(trip_id, member_id, available_start, available_end).

### `destination_options`
`id` UUID PK, `trip_id` → trips, `name`, `vibe`, `type`, `type_bg`, `type_color`, `image_url`, `cost_estimate`, `travel_time`, `weather`, `display_order`, `added_by_member_id` UUID → trip_members ON DELETE CASCADE (NULL = organizer-added rich card), `member_pitch` TEXT (1-60 chars, NULL for organizer-added). Partial unique index on (trip_id, added_by_member_id) WHERE added_by_member_id IS NOT NULL.

### `destination_votes`
`id` UUID PK, `trip_id` → trips, `member_id` → trip_members, `destination_id` → destination_options. UNIQUE(trip_id, member_id).

RLS: public SELECT on all tables. All writes via service_role through API routes.

## Design System

```
Colors:
  --P:  #534AB7 (yt-purple)      --PL: #EEEDFE (yt-purple-light)   --PD: #3C3489 (yt-purple-dark)
  --A:  #993C1D (yt-accent)      --AL: #FAECE7 (yt-accent-light)
  --S:  #0F6E56 (yt-success)     --SL: #E1F5EE (yt-success-light)
  --G:  #854F0B (yt-gold)        --GL: #FAEEDA (yt-gold-light)     --GD: #633806 (yt-gold-dark)
  Background: #FFFBF5 (yt-bg)
  Border: rgba(83,74,183,0.11) (yt-border)

Components: Cards 14px radius, Pills 20px radius, Buttons 14px radius
Touch targets: 44px minimum
No dark mode (cut from MVP).
```

## Business Rules (Enforced client + server)

### Date Locking (5-state validation)
- `disabled_waiting`: Not all members have submitted dates — lock button greyed out
- `disabled_group_mismatch`: Member count != group_size — shows "Missing few" or "More members" warning
- `disabled_low_overlap`: No overlap window has majority — suggests editing trip dates
- `enabled_majority`: Best window has >50% of members — lock enabled
- `enabled_tie`: Top windows tied — lock enabled with "Discuss with yaars" amber warning
- Server-side validation in `/api/trips/lock-dates` enforces all of these

### Destination Voting
- Winner computed SERVER-SIDE from actual DB votes (`/api/trips/confirm-destination`)
- Client sends only `trip_id` — no `destination_id` to prevent organizer bias
- If votes are tied: results page shows "Let's Discuss" (amber header) instead of "Winner"
- Members can change votes while `stage = voting_open` (upsert pattern)

### Group Size Validation
- Dashboard shows warning if member count != group_size
- "Missing few. Please check" or "More members than original"
- Lock dates button disabled on mismatch

### Booking Tracker
- Gated until `stage = confirmed` — shows locked UI with explanation
- Members can only toggle their own flight/hotel status
- Optimistic updates with rollback on API failure
- Realtime subscription for live updates across devices

## Known Patterns & Gotchas

1. **`useSearchParams()` requires Suspense** — Trip page wraps inner component in `<Suspense>` to prevent blank screen on client navigation.
2. **Stale `.next` cache** — `npm run dev` auto-kills port 3000 and deletes `.next/` before starting. If you see `Cannot find module './948.js'`, run `npm run dev` again.
3. **Set/Map iteration** — TypeScript target doesn't support `[...set]` spread. Use `Array.from(set)` instead.
4. **Date strings** — Always append `T00:00:00` when creating Date objects from `YYYY-MM-DD` strings to avoid timezone shifts.
5. **Organizer member_token sync** — The create page sends localStorage token to the API so the organizer's `trip_members` row matches. If testing organizer flow, create a NEW trip after any token changes.
6. **CSS setup** — Uses standard Tailwind v3 directives (`@tailwind base/components/utilities`). Do NOT add `@import "shadcn/tailwind.css"` — that path doesn't resolve and breaks all styles.
7. **Multi-month calendar** — DateCalendar renders all months between `windowStart` and `windowEnd`, not just the first month. Functions take `(year, month, day)` parameters.
8. **Supabase keys** — All access uses `process.env` variables. No hardcoded keys. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public by design (Supabase anon key is safe to expose — RLS controls access).
9. **`@base-ui/react/button`** — The local `Button` (base-nova style) does NOT support `asChild`. For link-buttons, use a plain styled `<a>` instead of `<Button asChild>`.
10. **Supabase SQL editor `$$` parsing** — Bare `$$` in `CREATE FUNCTION` bodies chokes the SQL editor. Use a tagged delimiter (`$fn$ ... $fn$`) when writing migrations.
11. **JSX apostrophes** — Use `&apos;` in JSX text (not a bare `'`) to avoid ESLint `react/no-unescaped-entities`.

## Dev Commands

Run from `~/Documents/YaarTrip/app`:

```bash
npm run dev          # Kills port 3000, clears .next, starts fresh dev server
npm run build        # Production build (catches lint + type errors)
npm start            # Serve the production build locally
npm run lint         # ESLint only
npx tsc --noEmit     # Fast type-only check (no build)
```

**Migrations** in `app/supabase/migrations/` are applied **manually via the Supabase SQL editor** in the dashboard — there is no `supabase db push` workflow wired up here. Order matters; apply in filename order. See gotcha #10 about `$$` delimiters.

## What's Explicitly Out of MVP

Expense splitting, AI itinerary, booking engine (link out to MMT/IRCTC), push notifications, user profiles, multi-language, payments, dark mode, Supabase anonymous auth, auto-lock dates, calendar sync.

## UX Reference

Interactive 8-screen prototype: `/Users/geethasalem/Documents/YaarTrip/yaartrip_final.html`

## Deployment

Live at `yaar-trip.vercel.app`. Env vars needed: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`.
