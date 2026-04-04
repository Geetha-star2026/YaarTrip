# CLAUDE.md — YaarTrip

## What Is This

YaarTrip is a WhatsApp-adjacent coordination layer for Indian friend groups. It solves the 2-4 week gap between "let's go somewhere" and "we're confirmed." Non-negotiable constraint: a non-organizer participates in <60 seconds, no app download, no account creation.

**North Star Metric:** % of dashboards with confirmed dates within 7 days.

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Database:** Supabase (Postgres + Realtime + Auth)
- **Styling:** Tailwind CSS v3 + shadcn/ui (base-nova style)
- **Deployment target:** Vercel
- **Project location:** `~/Documents/YaarTrip/app`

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
    trips/edit-dates/route.ts           Revert to dates_open
    trips/confirm-destination/route.ts  Confirm destination (winner computed SERVER-SIDE from votes)
    members/join/route.ts               Join trip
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
`id` UUID PK, `trip_id` → trips, `display_name`, `member_token` TEXT, `is_organizer` BOOL, `avatar_color` TEXT, `status` (`joined` | `dates_submitted` | `voted`), `submission_rank` INT, `flight_booked` BOOL, `hotel_booked` BOOL. UNIQUE(trip_id, member_token).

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

```bash
npm run dev          # Kills port 3000, clears .next, starts fresh dev server
npm run build        # Production build (catches lint + type errors)
npm run lint         # ESLint only
```

## What's Explicitly Out of MVP

Expense splitting, AI itinerary, booking engine (link out to MMT/IRCTC), push notifications, user profiles, multi-language, payments, dark mode, Supabase anonymous auth, auto-lock dates, calendar sync.

## UX Reference

Interactive 8-screen prototype: `/Users/geethasalem/Documents/YaarTrip/yaartrip_final.html`

## Deployment

Target: Vercel. Env vars needed: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`.
