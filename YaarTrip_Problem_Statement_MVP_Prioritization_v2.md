# YaarTrip — Problem Statement & MVP Prioritization
**v2.0 | Step 3 of 7 | Synthesized from 132+ data points across primary research,
secondary validation, competitive analysis, and segmentation**

> **Changelog from v1.0:** Eight structural critiques addressed — problem statement
> grounded in structural causes (C1); persona split into two distinct archetypes (C2);
> reasoning chain corrected to reflect dashboard as entry point (C3); metrics grounded
> in baselines with a single product North Star (C4); business cost of inaction added
> (C5); 60-second constraint promoted to load-bearing position immediately after problem
> statement (C6); "What this feature is" sections replaced with "What success looks like
> for the user" (C7); Group-aware AI deferral rationale rebuilt from first principles (C8).

---

## 📌 Core Problem Statement

Indian friend groups want to travel together but keep failing to — not because
flights are expensive or destinations are unclear, but because no shared system
exists to move a group from "let's plan something" to "we're all confirmed and
going." The coordination gap between idea and booking is entirely unowned. Every
group is improvising with 6–8 apps duct-taped together over WhatsApp, burning
out one person in the process.

**The problem persists because India's travel ecosystem built booking infrastructure
(MakeMyTrip, IRCTC) and skipped the coordination layer entirely — and WhatsApp,
the default fallback, is optimised for conversation, not group decisions.** Three
structural compounders make this specifically an Indian problem: budget is a social
taboo so misalignment surfaces late and silently; leave fragmentation across
CBSE/ICSE exam boards, Diwali/Eid/regional festival calendars, and PSU vs. private
sector policies makes date coordination structurally harder here than anywhere else;
and the domestic travel startup ecosystem went straight to the OTA booking layer,
leaving the coordination layer entirely unbuilt.

> **Think of it this way:** Imagine 6 friends trying to build a house, but
> there's no blueprint, no project manager, and everyone is texting suggestions
> on separate chats. The house doesn't get built — not because no one wants to
> live in it, but because no one has a single wall to point at and say "here's
> where we are." That's every group trip in India today.

---

## ⚡ The Non-Negotiable Design Constraint

> **A non-organizer group member must be able to participate in under 60 seconds,
> on mobile, without downloading an app or creating an account.**

This is not a UX detail. It is the **core product hypothesis** — and what separates
YaarTrip from every Western competitor (Troupe, Wanderlog, and Let's Jetty all
require app download and account creation before a passive member can do anything).

If this constraint is violated — if even one feature requires non-organizer members
to create an account before participating — the organizer tax does not reduce, group
engagement does not improve, and the MVP fails regardless of how well the
organizer-side features are built. The WhatsApp-link-out model, one-tap participation,
and zero-friction auth are **load-bearing**, not polish. They must be treated as
architectural requirements from day one, not UX refinements in a later sprint.

---

## 💸 Cost of Inaction

**For the user:** Trips die at the coordination stage, not the booking stage. The
organizer burns out and eventually stops initiating. Group travel frequency collapses —
not because the group stops wanting to travel, but because the system has no one
left to hold it together.

**For YaarTrip — the business urgency case:** The coordination layer is currently
uncontested in India. That window will not stay open.

- **Troupe** exists and is actively expanding. It has the feature surface but not
  India-market fit — yet. That gap is closeable, and Troupe has the product
  infrastructure to close it faster than YaarTrip can build from scratch.
- **MakeMyTrip** launched a generative AI assistant in October 2024 and has 500M+
  Indian users. A group coordination layer is trivially addable given their existing
  infrastructure, user base, and distribution. If they ship it, the window closes
  overnight — not because their product would be better, but because it would be
  *good enough* inside a surface 500 million Indians already use for travel.
- **WhatsApp** is testing native poll improvements and business tool integrations.
  A native WhatsApp group travel feature would be existential. Groups would never
  need to leave the app they already live in.

The urgency argument is not "this problem is painful." It is: **the coordination
layer is currently uncontested, and each of these three actors has both the motive
and the means to contest it. The window is open. It will not stay open.**

---

## 👤 Primary & Secondary Personas

> **Critique applied (C2):** The original "Reluctant Super-Organizer" conflated two
> distinct archetypes with different motivations and different product needs. They are
> separated here. The primary persona drives the MVP build. The secondary persona is
> the v2 expansion story.

### Primary Persona — The Ownership Organizer *(Eshwar archetype)*

A 25–35 year old urban professional (Bangalore / Delhi / Mumbai) who owns the
organizer role **by choice**. He enjoys the control and coordinates effectively —
but makes the entire system fragile. When he is unavailable, the trip collapses.
Eshwar's group cancelled a trip entirely the one time he was unavailable. He does
not experience burnout, but he is a single point of failure.

**What he needs:** Delegation tools — a system that distributes participation across
the group so the trip does not depend entirely on him. Not control surrender; control
leverage.

> Real signal: In Prateek's 49-person survey, 55% said 1–2 people did most of the
> planning. 12% said one person did literally everything. That is not a personality
> trait — that is a broken system.

**Build priority:** The MVP is built for this archetype. He is the one who creates
the dashboard, shares the link, and kicks off every feature flow. If he doesn't
adopt, nothing else follows.

---

### Secondary Persona — The Reluctant Absorber *(Preeti / Shreya archetype)*

Takes on the organizer burden unwillingly, resents it, and eventually disengages.
Absorbs planning tasks others avoid — not because she wants control, but because
someone has to. Unlike the Eshwar archetype, she experiences genuine burnout and
eventually stops initiating trips altogether.

**What she needs:** Burden relief — a format that distributes participation so she
is not the only one doing anything. The ask must come to her, not require her to
chase.

**Build priority:** This is the primary v2 expansion story and the long-term
retention argument. Organizers who burn out churn. Fixing burden distribution is
the engagement lever that makes the platform self-sustaining rather than dependent
on a single personality per group.

---

## 🔥 Top 3 MVP Pain Points (Prioritised)

> **Critique applied (C3):** The original reasoning chain placed the dashboard as
> Step 2, after dates. This is a logical error. The dashboard must exist before date
> collection begins — it is the surface the organizer shares to kick off the date
> submission process. The pain points below are ordered to reflect the correct
> product sequence: dashboard is the entry point and container; dates and destination
> happen inside it.

---

### 1. Shared Trip Dashboard — The Entry Point That Makes Everything Else Possible

**Frequency:** 70%+ of respondents | **Severity:** High (structural dependency)

Every group uses WhatsApp as the primary coordination channel — 100% of respondents
confirmed this. The problem is not that WhatsApp is bad. It's that WhatsApp is a
river: information flows through it and disappears. Booking confirmations, poll
results, date decisions, itinerary drafts — all get buried under 500 messages.
Mohit's survey found "gets lost" and "pinned but hard to find" were the two most
common descriptions of shared trip information.

> **Feynman version:** You wouldn't run a project by shouting updates into a crowded
> room and hoping everyone remembers. You'd write it on a whiteboard. This feature
> is the whiteboard.

**What success looks like for the user:** The organizer creates a dashboard and
drops one link into the WhatsApp group. Every member — without downloading anything
or creating an account — sees the live state of the trip: who's confirmed, what
dates are locked, what the destination is, what's still open. The organizer never
has to re-announce a decision that was already made. The group's shared memory lives
somewhere that doesn't scroll away. Passive members can contribute in under 60
seconds without a login.

**Why this is MVP and not v2:** The dashboard is not one feature among three — it
is the container that makes the other two features possible. Date collection happens
inside it. Destination voting happens inside it. Without the dashboard, YaarTrip is
just another isolated tool in the 6–8 app stack it is trying to replace. The
dashboard is the product's entry point and primary value surface for non-organizer
members. "Start here, share this link, everything happens inside it" is the product
narrative — it must be built first.

**Activation Metric:** % of non-organizer members who take at least one action
(submit availability, vote on destination, confirm attendance) via the dashboard —
not simply open the link. Opening a link once tells you nothing about value
delivered. **Baseline:** Currently 0% of non-organizer participation is structured
or trackable; all of it is untracked WhatsApp activity. Any result above zero is
a signal; the target threshold should be set at 50%+ after the first three cohorts.

---

### 2. Date Alignment — The Trip Doesn't Exist Until Dates Are Locked

**Frequency:** 80%+ of all respondents | **Severity:** Critical

This is the most common trip-killer in the entire dataset — and the only pain point
that kills trips before they start. In Shreya's survey of 40 people, "dates
couldn't be aligned" was the #1 reason trips never happened, cited by 35% of
respondents. Praveen said it best: *"Getting 4 people with different jobs and leave
policies to agree on the same 3 days."*

This problem is specifically harder in India than anywhere else, and harder than
generic date-voting tools (like Troupe) can solve: Indian date alignment involves
CBSE/ICSE exam boards, Diwali/Eid/regional festival windows, tech company release
cycles, PSU leave policies, and multi-family school calendar mismatches. A date
picker that understands Indian leave patterns surfaces overlap windows that no
Western tool can find.

**What success looks like for the user:** Group members submit their available date
windows inside the dashboard — no calendar sync, no separate app, no WhatsApp
thread required. The product surfaces overlapping windows instantly, ranked by how
many people can make each one. The organizer calls a final vote from a ranked
shortlist. The group has confirmed dates. The trip exists.

**Why this is MVP and not v2:** Without dates locked, nothing else matters. No
destination. No budget. No itinerary. This is the first gate inside the dashboard.
If you solve only one user problem, solve this — but inside the dashboard, not as
a standalone tool.

**Activation Metric:** % of dashboards created that result in at least one confirmed
date window within 7 days of all members submitting availability. **Baseline:**
Research indicates current date alignment in WhatsApp groups takes weeks, with 35%
of Shreya's respondents citing it as the reason trips never happened at all. The
7-day threshold is not arbitrary — it benchmarks YaarTrip's coordination speed
directly against the WhatsApp status quo. Future cohort analysis should track
whether this compresses further as product loops tighten.

---

### 3. Structured Destination Decisions — 3 Options, One Tap, Done

**Frequency:** 60%+ of respondents | **Severity:** High

The destination problem is not that groups don't know where they want to go. It's
that the format of the conversation is broken. An open WhatsApp question — "Where
should we go?" — produces 7 simultaneous suggestions, a poll that expires in 24
hours, endless back-and-forth, and Piyush's outcome: *"After voting on a
destination, members retroactively object and require re-persuasion."* Rohith said
the quiet part out loud: *"Give me concrete options with information, not
open-ended questions."* That quote is the design brief.

Passive participation is the same problem from the other side. Members don't
disengage because they don't care — they disengage because the ask is wrong.
Open-ended questions in a 500-message chat are not answerable in 30 seconds on
a phone. Structured options with context are. The research shows passive members
have a ~30-second interaction window. Design for that constraint, not for the
organizer's convenience.

**What success looks like for the user:** After dates are locked, the organizer
posts 2–3 destination options inside the dashboard. Members tap their preference
in under 30 seconds, on mobile, with no conversation thread required. The system
surfaces the group winner. The destination is decided. No re-litigation. The
weeks-long destination loops that Aditya Deepak described in the research — open
question, scattered votes, retroactive objection, repeat — do not happen.

**Why this is MVP and not v2:** This is the second gate in the trip lifecycle,
unlocked only after the dashboard exists and dates are confirmed. Without structured
decisions here, the group enters the longest and most demoralising loop in the
entire journey. Solving it also reduces organizer burden as a side effect — the
format does the heavy lifting instead of the organizer.

**Activation Metric:** % of trips that reach "destination confirmed" within 5 days
of options being posted inside the dashboard. **Baseline:** Aditya Deepak's
interviews describe destination debate loops lasting weeks; 5 days represents a
structural compression of that timeline. Any metric threshold set without this
baseline is a wish, not a target. The 5-day figure should be revisited after the
first two cohorts and adjusted to actual observed distribution.

---

## 🎯 Why These 3 Are MVP — The Reasoning Chain (Corrected)

The logic, rebuilt in the correct sequence:

**Step 1: The dashboard is created first — it is the entry point, not the
consolidation view.**
The organizer creates the dashboard before anything else happens. This is what
gets shared into the WhatsApp group. The dashboard is the container that makes
every subsequent step possible. Without it, there is nowhere to collect dates,
nowhere to post destination options, and no shared memory for the group.

**Step 2: Inside the dashboard, dates are collected and confirmed.**
Group members submit availability through the dashboard. The product surfaces
overlapping windows. The organizer calls the vote from a ranked shortlist. Dates
locked. The trip has a skeleton.

**Step 3: With dates confirmed, destination decision happens inside the same
dashboard.**
Structured options. One tap. The group winner surfaces. No re-litigation. The trip
becomes real.

```
Dashboard created → Dates collected via dashboard → Destination confirmed via dashboard
        ↓                        ↓                               ↓
  Entry point live           Trip exists                  Trip becomes real
```

The dashboard is not Step 2. It is the product's entry point and the surface inside
which Steps 2 and 3 occur. The product narrative is: **"Start here, share this
link, everything happens inside it"** — not "lock dates first, then we'll give you
a dashboard." That distinction affects the build sequence, the onboarding flow,
and how the product is pitched to every new organizer.

---

### 📊 Product-Level North Star Metric

> **% of dashboards created that result in at least one confirmed travel date
> within 7 days.**

This is the single metric that tells you whether the MVP worked. All three
feature-level activation metrics ladder up to it. It is measurable from day one,
it reflects real user value (not passive exposure), and it directly tests the
core hypothesis: that structured coordination converts "let's go somewhere" into
a confirmed trip faster than the WhatsApp status quo.

---

## 🚫 What's Explicitly Out of MVP

| Feature | Why Out |
|---------|---------|
| Expense splitting | Mature market ($512M). Splitwise + UPI exist. Integrate, don't rebuild. |
| AI itinerary (individual) | Commoditizing fast. 56% already use AI for this. Not a moat. |
| Group-aware AI itinerary | The coordination infrastructure must be validated before the AI layer can function. Group-aware AI requires simultaneous preference input from multiple members — a technically harder problem than individual AI itinerary. More fundamentally: if groups don't trust and use the date/destination/dashboard features, there is no preference data to feed into a group AI. The AI layer is where long-term defensibility lives — but **it only works if what's underneath it is trusted and used**. Ship the coordination infrastructure first. Earn the right to build the moat. |
| Anonymous budget voting | Unvalidated mechanic. Social risk in Indian group contexts. Test before building. |
| Booking engine | MakeMyTrip / IRCTC exist. Link out. |
| Commitment checkpoints | Right idea, lightweight to add — layer onto MVP 3, not a separate build. |

---

*Synthesized from: 132+ user data points (27 interviews + 105 survey responses),
secondary market research (IMARC, Phocuswright, Booking.com Gen Z 2024), and
live competitive research on Wanderlog, Troupe, SquadTrip, Let's Jetty, and
AI-native planning tools (March–April 2026).*
