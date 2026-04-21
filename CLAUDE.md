# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current Work (as of 2026-04-20)

**Branch:** `feat/ux-flow-v02` — all 12 tasks of `YaarTrip_UX_Flow_Plan.md` complete + two E2E polish tweaks pending commit. Dev server running locally for manual verification, then merge to `main`.

**E2E polish (uncommitted, on `DateCalendar.tsx`):**
- Range-mode unselected dates no longer show `bg-yt-purple-light` tint — reads as neutral white instead of "pre-selected". The light-purple tint is reserved for (a) in-between range fill after both endpoints are picked, and (b) availability-mode tappable dates. Reason: Geetha reported all tappable dates in range mode looked selected on first load.
- Replaced stacked all-months-at-once view with Month + Year `<select>` dropdowns and a single-month calendar grid. Applies to both modes (range on `/create` + widen-dates modal, and availability on member `/trip/<slug>/dates`).

**Progress:**
- ✅ Task 1: Migrations `002_window_conflict_status.sql` + `003_widen_window_rpc.sql` applied to Supabase
- ✅ Task 2: `DateCalendar` extended with `mode="range"` + `minDate` props
- ✅ Task 3: `/trips` organizer home page (server component)
- ✅ Task 4: Auth callback redirects to `/trips`; landing page auth-aware CTA
- ✅ Task 5: Create page uses `DateCalendar` range picker
- ✅ Task 6: "← My trips" link added to DashboardView + ShareLinkView
- ✅ Task 7: Dashboard prominent share card while `dates_open && members < group_size`
- ✅ Task 8: Restore-organizer flow (`/api/trips/restore-organizer` + explicit routing)
- ✅ Task 9: Member flag-conflict (`/api/members/flag-conflict` + dates page toggle)
- ✅ Task 10: Dashboard conflict banner with "Widen trip dates" button
- ✅ Task 11: `WidenDatesModal.tsx` (range picker, widen-only guardrail, ESC + click-outside close)
- ✅ Task 12: `/api/trips/edit-dates` accepts `widen: true` and calls `widen_trip_window` RPC

**Schema additions in this branch:**
- `trip_members.status` enum now includes `window_conflict` (CHECK constraint + `MemberStatus` TS type)
- `widen_trip_window(p_trip_id, p_new_start, p_new_end)` RPC — SECURITY DEFINER, widen-only, stage must be `dates_open`, atomically resets `window_conflict` members to `joined`

**Plan drift notes:**
- Local `Button` uses `@base-ui/react/button` (base-nova) — does NOT support `asChild`. Use plain styled `<a>` for link-buttons instead of `<Button asChild>`.
- Supabase SQL editor chokes on bare `$$` in `CREATE FUNCTION` — use tagged `$fn$...$fn$` delimiter.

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
- `voting_open`: Dates are locked. Members vote on destinations. Organizer confirms (winner computed server-side from actual votes — no client bias).
- `confirmed`: Destination locked. Booking tracker unlocked.

No dead states. Locking dates immediately opens voting.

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
    members/join/route.ts               Join trip
    members/flag-conflict/route.ts      Member toggles window_conflict status (dates don't work for them)
    dates/submit/route.ts               Submit/re-submit dates
    destinations/add/route.ts           Add destination option (organizer only)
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
  dates/
    DateCalendar.tsx                    Multi-month calendar with window highlight (renders all months in range)
    DateOverlapSurface.tsx              Ranked overlap windows + lock button with 5-state validation
  ui/                                   shadcn components (button, card, input, label)

lib/
  supabase/client.ts                    Browser Supabase client
  supabase/server.ts                    Server Supabase client (cookie-based)
  supabase/middleware.ts                Session refresh middleware
  hooks/useMemberIdentity.ts            localStorage token + member lookup hook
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
```

## Database Schema

### `trips`
`id` UUID PK, `slug` TEXT UNIQUE (nanoid), `name`, `organizer_id` → auth.users, `date_window_start/end` DATE, `group_size` INT, `origin_city` TEXT, `stage` TEXT (`dates_open` | `voting_open` | `confirmed`), `locked_date_start/end` DATE, `confirmed_destination_id` UUID.

### `trip_members`
`id` UUID PK, `trip_id` → trips, `display_name`, `member_token` TEXT, `is_organizer` BOOL, `avatar_color` TEXT, `status` (`joined` | `dates_submitted` | `window_conflict` | `voted`), `submission_rank` INT, `flight_booked` BOOL, `hotel_booked` BOOL. UNIQUE(trip_id, member_token).

`window_conflict` is set when a member flags that none of the trip window works for them (via `/api/members/flag-conflict`). Dashboard surfaces a "widen trip dates" banner; the `widen_trip_window` RPC atomically resets all `window_conflict` members back to `joined`.

### `date_submissions`
`id` UUID PK, `trip_id` → trips, `member_id` → trip_members, `available_start` DATE, `available_end` DATE. UNIQUE(trip_id, member_id, available_start, available_end).

### `destination_options`
`id` UUID PK, `trip_id` → trips, `name`, `vibe`, `type`, `type_bg`, `type_color`, `image_url`, `cost_estimate`, `travel_time`, `weather`, `display_order`.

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
