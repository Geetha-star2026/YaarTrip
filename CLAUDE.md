# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current Work (as of 2026-04-21)

**Branch:** `feat/member-destinations` — 14/14 code tasks of `YaarTrip_MemberDestinations_Plan.md` complete; build + lint clean. Backend fully smoke-tested earlier (auto-advance fired ~19min after voting_open in test trip). **Multi-browser E2E walkthrough (plan Task 14 step 1) not yet run in this session** — verify on dev server before merging.

**Feature:** Members can add one destination each during a ballot-building sub-phase inside `voting_open`, before voting starts. Complements existing organizer-only `destinations/add` flow. Full spec in memory: `project_yaartrip_member_destinations.md`.

**Progress:**
- ✅ Task 1: Migration `004_ballot_building.sql` applied (new columns + partial unique index)
- ✅ Task 2: `types/database.ts` extended
- ✅ Task 3: `lib/voting-advance.ts` — `maybeAdvanceToVoting()` helper (event-triggered + 24h backstop)
- ✅ Task 4: `/api/trips/lock-dates` sets `voting_open_at`
- ✅ Task 5: `/api/destinations/add` rewritten to accept organizer OR member, enforces ballot-building gate, 1-per-member cap, case-insensitive dedupe
- ✅ Task 6: `/api/members/pass-proposing` created
- ✅ Task 7: `/api/trips/start-voting` created (organizer override)
- ✅ Task 8: `/api/destinations/dismiss` created
- ✅ Task 9: `AddDestinationModal.tsx` component (name + 60-char pitch textarea, click-outside close)
- ✅ Task 10: `BallotBuildingPanel.tsx` — per-member rows, Add/Pass for self, organizer × dismiss, Start-voting button, live hours-left countdown
- ✅ Task 11: `DashboardView` renders `BallotBuildingPanel` when `stage=voting_open && voting_started_at IS NULL`; trip page fetches destinations + realtime-subs `destination_options`; footer vote CTAs suppressed during ballot-building
- ✅ Task 12: `trip/[slug]/layout.tsx` calls `maybeAdvanceToVoting` on every load (24h backstop enforcement)
- ✅ Task 13: Vote page `router.replace()`s to dashboard while `voting_started_at IS NULL` (client-side gate; plan said server `redirect()` but page is `"use client"`)
- ✅ Task 14: CLAUDE.md updated (this section). **Manual E2E walkthrough still pending** — plan lists 14-step multi-browser scenario to verify propose/pass/dismiss/start/backstop paths

**Plan adaptations made during execution:**
- `BallotBuildingPanel` props match existing `DashboardView` convention (`currentMember: TripMember | null`, `isOrganizer: boolean`) rather than plan's `viewerMemberId`/`viewerMemberToken`/`viewerIsOrganizer` — derives viewer's id + token from `currentMember`.
- Panel styling uses existing YaarTrip design tokens (`Card`, `yt-purple-light`, `rounded-btn`, `getInitials`) instead of plan's inline Tailwind — visual consistency with rest of dashboard.
- Panel renders inside the dashboard body alongside existing Cards (doesn't fully replace the dashboard) — keeps the group-progress + date-locked-range surface visible during ballot-building.
- Trip layout calls `maybeAdvanceToVoting` but skips re-reading the trip afterward — the downstream client page re-fetches its own trip data, so an intermediate re-read in the layout was redundant.

**Schema additions in this branch (migration 004):**
- `trips.voting_open_at` TIMESTAMPTZ — when ballot-building started (lock-dates sets this)
- `trips.voting_started_at` TIMESTAMPTZ — `NULL` = ballot-building sub-phase, SET = voting live. No new stage in state machine
- `destination_options.added_by_member_id` UUID → `trip_members.id` ON DELETE CASCADE. `NULL` = organizer-added (rich card), NOT NULL = member-added (bare name + pitch)
- `destination_options.member_pitch` TEXT with CHECK(1-60 chars)
- Partial unique index `uniq_member_added_destination (trip_id, added_by_member_id) WHERE added_by_member_id IS NOT NULL` — enforces 1-per-member cap, DELETE frees slot automatically
- `trip_members.passed_on_proposing` BOOL DEFAULT FALSE
- Backfill: existing `voting_open`/`confirmed` trips get `voting_started_at` set to skip ballot-building

**Ballot-building sub-phase — how it works:**
- `stage=voting_open && voting_started_at IS NULL` → members see by-name row with equal-weight [Add destination] / [Pass] buttons
- Member adds: POST `/api/destinations/add` with `member_token` + name + pitch. Enforces cap + dedupe. Triggers `maybeAdvanceToVoting`
- Member passes: POST `/api/members/pass-proposing` with `member_token`. Sets `passed_on_proposing=true`. Triggers `maybeAdvanceToVoting`
- Organizer dismisses: DELETE via `/api/destinations/dismiss`. Cannot dismiss organizer-added cards (those have NULL `added_by_member_id`). Free slot auto-returned
- Organizer override: POST `/api/trips/start-voting`. Requires ≥1 destination. Sets `voting_started_at = now()`
- Auto-advance conditions: (a) every non-organizer has proposed OR passed, (b) `voting_open_at + 24h` elapsed (backstop). Solo-organizer trips advance when ≥1 destination exists. Idempotent — `.is("voting_started_at", null)` guard prevents double-set

**Plan drift notes:**
- Local `Button` uses `@base-ui/react/button` (base-nova) — does NOT support `asChild`. Use plain styled `<a>` for link-buttons instead of `<Button asChild>`.
- Supabase SQL editor chokes on bare `$$` in `CREATE FUNCTION` — use tagged `$fn$...$fn$` delimiter.
- React escape: use `&apos;` in JSX text (not `'`) to avoid ESLint `react/no-unescaped-entities`.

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

## Dev Commands

Run from `~/Documents/YaarTrip/app`:

```bash
npm run dev          # Kills port 3000, clears .next, starts fresh dev server
npm run build        # Production build (catches lint + type errors)
npm start            # Serve the production build locally
npm run lint         # ESLint only
```

## What's Explicitly Out of MVP

Expense splitting, AI itinerary, booking engine (link out to MMT/IRCTC), push notifications, user profiles, multi-language, payments, dark mode, Supabase anonymous auth, auto-lock dates, calendar sync.

## UX Reference

Interactive 8-screen prototype: `/Users/geethasalem/Documents/YaarTrip/yaartrip_final.html`

## Deployment

Live at `yaar-trip.vercel.app`. Env vars needed: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`.
