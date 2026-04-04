\# YaarTrip — Problem Statement & MVP Prioritization  
\*\*Step 3 of 7 | Synthesized from 132+ data points across primary research,  
secondary validation, competitive analysis, and segmentation\*\*

\---

\#\# 📌 Core Problem Statement

Indian friend groups want to travel together but keep failing to — not because  
flights are expensive or destinations are unclear, but because no shared system  
exists to move a group from "let's plan something" to "we're all confirmed and  
going." The coordination gap between idea and booking is entirely unowned. Every  
group is improvising with 6–8 apps duct-taped together over WhatsApp, burning  
out one person in the process.

\> \*\*Think of it this way:\*\* Imagine 6 friends trying to build a house, but  
\> there's no blueprint, no project manager, and everyone is texting suggestions  
\> on separate chats. The house doesn't get built — not because no one wants to  
\> live in it, but because no one has a single wall to point at and say "here's  
\> where we are." That's every group trip in India today.

\---

\#\# 👤 Primary User Persona

\*\*The Reluctant Super-Organizer\*\* — A 25–35 year old urban professional  
(Bangalore / Delhi / Mumbai) who loves group travel but ends up doing 90% of the  
planning for every trip, spending 10–15 hours per trip on tasks their group  
barely notices — and quietly burning out, one trip at a time.

\> Real signal: In Prateek's 49-person survey, 55% said 1–2 people did most of  
\> the planning. 12% said one person did literally everything. Eshwar's group  
\> cancelled a trip entirely the one time he was unavailable. That is not a  
\> personality trait — that is a broken system.

\---

\#\# 🔥 Top 3 MVP Pain Points (Prioritised)

\---

\#\#\# 1\. Date Alignment — The Trip Doesn't Exist Until Dates Are Locked

\*\*Frequency:\*\* 80%+ of all respondents | \*\*Severity:\*\* Critical

This is the most important pain point in the entire dataset — and the only one  
that kills trips before they start. In Shreya's survey of 40 people, "dates  
couldn't be aligned" was the \#1 reason trips never happened, cited by 35% of  
respondents. Praveen said it best: \*"Getting 4 people with different jobs and  
leave policies to agree on the same 3 days."\*

Here is why this problem is specifically hard in India that tools like Troupe  
(which does generic date voting) cannot solve: Indian date alignment involves  
CBSE/ICSE exam boards, Diwali/Eid/regional festival windows, tech company  
release cycles, PSU leave policies, and multi-family school calendar mismatches.  
A date picker that understands Indian leave patterns surfaces overlap windows  
that no Western tool can find.

\*\*What this feature is:\*\* Group members submit their available date windows  
(manually, no calendar sync needed in v1). The product surfaces overlapping  
windows, ranked by how many people can make each one. Output: a ranked shortlist  
of 2–3 date windows for the organizer to call a final vote on.

\*\*Why this is MVP and not v2:\*\* Without dates locked, nothing else matters.  
No destination. No budget. No itinerary. This is the entry gate to the entire  
product. If you solve only one thing, solve this.

\*\*North Star Metric:\*\* % of trips on the platform that reach "dates confirmed"  
within 72 hours of all members submitting availability.

\---

\#\#\# 2\. Shared Trip Dashboard — The Single URL That Replaces 6–8 Apps

\*\*Frequency:\*\* 70%+ of respondents | \*\*Severity:\*\* High

Every group uses WhatsApp as the primary coordination channel — 100% of  
respondents confirmed this. The problem is not that WhatsApp is bad. It's that  
WhatsApp is a river: information flows through it and disappears. Booking  
confirmations, poll results, date decisions, itinerary drafts — all get buried  
under 500 messages. Mohit's survey found "gets lost" and "pinned but hard to  
find" were the two most common descriptions of shared trip information.

\> \*\*Feynman version:\*\* You wouldn't run a project by shouting updates into a  
\> crowded room and hoping everyone remembers. You'd write it on a whiteboard.  
\> This feature is the whiteboard.

\*\*What this feature is:\*\* A single shareable link — dropped into the WhatsApp  
group by the organizer — that shows the live state of the trip: who's confirmed,  
what dates are locked, what the destination is, what's been decided, and what's  
still open. View-only without login. One-tap participation with WhatsApp OTP.  
Designed for a 2-minute interaction window on mobile.

\*\*Why this is MVP and not v2:\*\* This is the infrastructure. Every other feature  
— date voting, destination decisions, commitment tracking — needs a home. Without  
the dashboard, YaarTrip is just another isolated tool in the stack it's  
trying to replace. The dashboard IS the product for non-organizer group members.

\*\*North Star Metric:\*\* % of trip members (not just organizers) who open the  
shared dashboard link at least once.

\---

\#\#\# 3\. Structured Destination Decisions — 3 Options, One Tap, Done

\*\*Frequency:\*\* 60%+ of respondents | \*\*Severity:\*\* High

The destination problem is not that groups don't know where they want to go.  
It's that the format of the conversation is broken. An open WhatsApp question —  
"Where should we go?" — produces 7 simultaneous suggestions, a poll that expires  
in 24 hours, endless back-and-forth, and Piyush's outcome: \*"After voting on a  
destination, members retroactively object and require re-persuasion."\* Rohith  
said the quiet part out loud: \*"Give me concrete options with information, not  
open-ended questions."\* That quote is the design brief.

Passive participation is the same problem from the other side. Members don't  
disengage because they don't care — they disengage because the ask is wrong.  
Open-ended questions in a 500-message chat are not answerable in 30 seconds on  
a phone. Structured options with context (image, price range, travel time,  
weather) are. The research shows passive members have a \~30-second interaction  
window. Design for that, not for the organizer.

\*\*What this feature is:\*\* After dates are locked, the organizer picks 2–3  
destination options and adds basic context (photo, rough cost per person, travel  
time from the group's city). Members tap their preference. The system surfaces  
the group winner. Decision locked. No re-litigation.

\*\*Why this is MVP and not v2:\*\* This is the second gate in the trip lifecycle.  
Dates → Destination → everything else. Without a structured decision here, the  
group enters the longest and most demoralizing loop in the entire journey —  
destination debate that goes nowhere. Solving this also reduces organizer burden,  
because the format is doing the heavy lifting instead of the organizer.

\*\*North Star Metric:\*\* % of trips that reach "destination confirmed" within 48  
hours of destination options being posted.

\---

\#\# 🎯 Why These 3 Are MVP — The Reasoning Chain

Here is the logic, stripped down:

\*\*Step 1: A trip only exists if dates are aligned.\*\*  
If dates fail → everything fails. PP-01 is the entry gate. Build it first.

\*\*Step 2: Once dates exist, the group needs a place to live.\*\*  
Right now that place is a WhatsApp thread. That is like storing your house in a  
river. The dashboard (PP-03) is the shared surface that makes every other feature  
usable. Without it, you're building features with nowhere to put them.

\*\*Step 3: Once the group has a home, the next blocker is the destination loop.\*\*  
This is where most trips stall or die after the date breakthrough. Structured  
destination voting (PP-04 \+ PP-07 bundled) unblocks convergence and solves  
passive participation as a side effect of better format design.

\*\*These 3 form a sequence, not a list:\*\*  
\`\`\`  
Dates locked → Dashboard live → Destination confirmed  
      ↓               ↓                   ↓  
Trip exists    Group has a home    Trip becomes real  
\`\`\`

Each one enables the next. Each one has a measurable metric. Each one can be  
designed and shipped in a focused 6–8 week build cycle. And none of them have  
a competitor that solves them for Indian informal friend groups.

\---

\#\#\# What's Explicitly Out of MVP

| Feature | Why Out |  
|---------|---------|  
| Expense splitting | Mature market ($512M). Splitwise \+ UPI exist. Integrate. |  
| AI itinerary (individual) | Commoditizing fast. 56% already use AI. Not a moat. |  
| Group-aware AI itinerary | The right moat — but v2. Needs dates \+ destination first. |  
| Anonymous budget voting | Unvalidated mechanic. Social risk in Indian contexts. Test before building. |  
| Booking engine | MakeMyTrip / IRCTC exist. Link out. |  
| Commitment checkpoints | Right idea, lightweight to add — but layered onto MVP 3, not a separate build. |

\---

\#\#\# One More Thing — The Constraint That Ties All 3 Together

All three MVP features share one non-negotiable design constraint:

\> \*\*A non-organizer group member must be able to participate in under  
\> 60 seconds, on mobile, without downloading an app or creating an account.\*\*

If that constraint is violated, passive members won't engage, the organizer tax  
stays unchanged, and the product is just a nicer Wanderlog for one power user.  
The WhatsApp-link-out model, one-tap participation, and zero-friction auth are  
not UX polish — they are the core product hypothesis.

\---

\*Synthesized from: 132+ user data points (27 interviews \+ 105 survey responses),  
secondary market research (IMARC, Phocuswright, Booking.com Gen Z 2024), and  
live competitive research on Wanderlog, Troupe, SquadTrip, Let's Jetty, and  
AI-native planning tools (March–April 2026).\*  
