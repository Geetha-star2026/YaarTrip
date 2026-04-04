**YaarTrip**

Group Travel Coordination Platform

Lean PRDv0.1  ·  April 2026  ·  Cohort 7, Rethink Systems

*Research base: 27 interviews · 105 survey responses · 132+ data points*

# **Section 01**

## **Discovery insights: Who is the user? What did we learn?**

When we started talking to group travellers in India, we expected to hear about bad hotel experiences and last-minute cancellations. What we found instead was something quieter and more damaging: an entire population of smart, social people who wanted to travel together but kept failing before they ever booked anything — not from lack of desire, but from coordination collapse.

The people we spoke to were not reluctant travellers. Our research of 27 interviews and 105 survey responses revealed people who had done this before — working professionals in Bangalore, Delhi, and Mumbai, 25–35 years old, with disposable income and genuine intent to travel. They weren't failing at finding destinations. They were failing at turning a WhatsApp message into a confirmed plan.

Three personas emerged. The Ownership Organizer — the person who drives every trip for their group, handles everything from date alignment to accommodation booking, and makes the entire system fragile by being its only moving part. The Reluctant Absorber — a professional who becomes the organizer by default because nobody else will, resents the burden, and eventually stops initiating trips. The Passive Member — willing to participate, but paralysed by open-ended questions and absent from any structured process.

Each persona has a different starting point. All three share the same fundamental problem: the coordination window between 'let's go somewhere' and 'we're actually booked' is entirely unstructured, and no product owns it.

| 35% of trips die at date alignment — before any booking decision is made | 67% of planning done by 1–2 people; 12% by one person doing literally everything | 75%+ of groups never discuss budget explicitly — revealed only after enthusiasm peaks | 6–8 apps used per trip — WhatsApp, Google Sheets, Docs, MMT, Splitwise duct-taped together |
| :---: | :---: | :---: | :---: |

What made this pattern particularly striking was its structural nature. The organizer burnout was not a personality issue — it was a systems failure. User 19, a super-organizer who ran 5–6 trips a year, had a group that cancelled an entire trip the one time he was unavailable. Nobody else stepped up. His group could not travel without him. User 20, the most articulate describer of the coordination collapse in the dataset, captured the failure sequence precisely: Stage 1 is excitement. Stage 2 is chaos — 7–8 destination suggestions simultaneously in WhatsApp. Stage 3 is silence — people stop responding, the group becomes too noisy to be useful, and most trips die quietly through inertia. Not cancelled. Just abandoned.

The survey data confirmed what the interviews surfaced. 35% of trips never get past date alignment (Survey B, n=40). 20% die from momentum loss in the 2–3 week silence window after initial enthusiasm fades (Survey B). Organizers spend 5–15+ hours per trip on coordination tasks that a structured tool should eliminate. And 100% of respondents — every single one — use WhatsApp as their primary coordination channel, meaning any product must work alongside WhatsApp, not replace it.

### **The aspiring group traveller journey**

| Stage | What happens now | Where it breaks | Data point |
| :---- | :---- | :---- | :---- |
| **1\. Spark** | WhatsApp message: 'Let's go\!' Group agrees in principle. | 7–8 destination suggestions arrive. No structure follows. Energy dissipates within days. | *User 20: 'Stage 1 is excitement. Stage 2 is location chaos.'* |
| **2\. Date alignment** | Manual polls or Google Sheets. 2–4 week back-and-forth. | 35% of trips fail here. Polls expire. School boards, leave cycles, PSU vs private sector — structurally hard. | *Survey B, n=40: 35% die at date stage* |
| **3\. Destination** | Open WhatsApp question. Simultaneous suggestions. Polls expire. | Paralysis. Members vote then retroactively object. Trips die without a cancellation event — they go quiet. | *User 8: 'Give me options, not open-ended questions'* |
| **4\. Budget** | Never explicitly discussed in 75%+ of groups. | Costs revealed after enthusiasm peaks. Dropouts cascade — each one forces accommodation recalculations for those remaining. | *User 24: Trip started as 12 people, arrived with 5* |
| **5\. Momentum** | 2–3 week silence after Stages 2–4. No push. | Trip dies not from a cancellation decision but from inertia. No learning occurs — the group repeats the same path next time. | *Survey B: 20% of trips die from momentum loss alone* |
| **6\. Booking** | Single organizer researches 3–5 OTAs and books. | Late booking raises prices. Reality gaps between online photos and ground truth create mid-trip disruptions. | *Out of scope for MVP — OTAs exist and are used* |

# **Section 02**

## **Problem prioritization: What problem, and why this one?**

When we laid out all the pain points, the temptation was to solve everything — build a booking tool, an AI itinerary generator, an expense splitter, a community. The discipline of prioritization forced a harder conversation about what would actually prevent trips from dying.

We identified five major pain points from the research and scored each on impact, frequency, severity, and build viability.

| Pain point | Impact | Frequency | Severity | Verdict |
| :---- | :---: | :---: | :---: | :---- |
| **No group coordination layer** | Critical | 100% affected | Acute — kills trips | The only fix. No product owns this in India. |
| Date alignment failure | Very High | 35% of trips die here | Trip never starts | Core MVP feature — first gate in the dashboard |
| Destination decision paralysis | High | Most surviving trips | Weeks of WhatsApp chaos | Solved by structured voting with context |
| Budget misalignment | High | 75%+ of groups | Late-stage dropout cascade | Simple budget range input in v1; anonymous in v1.1 |
| Organizer burnout | High | 67% single-organizer load | Systemic — churn kills groups | Fixed by distributing participation via link |
| AI itinerary generation | Low | 56% already use ChatGPT | Commoditising fast | Table stakes. Group-aware AI deferred to v2. |
| Expense splitting | Low | Post-trip friction | Annoying, not fatal | Mature $512M market. Integrate; do not build. |

The coordination layer scored highest on every dimension. It was the failure point that made every downstream problem — itinerary, booking, expense — irrelevant. Groups were not failing at booking accommodation; they were failing before they ever reached that stage. And unlike building a community or a mentorship marketplace, a structured coordination layer was technically achievable for an MVP with a small team. It could be specific, available at any hour, and usable without requiring any group member to download an app.

The strategic reasoning was clear: if we could be the first product in India that moves a friend group from 'let's go somewhere' to confirmed dates and destination in under a week — through a WhatsApp-shareable link that requires no app download — that is a more defensible position than any booking integration or AI itinerary generator. The coordination layer is both the most needed feature and the best foundation for everything that follows.

We explicitly deprioritised: a booking engine (OTAs exist and are used), an expense splitter (Splitwise, SplitKaro, and UPI-based splits cover this), an AI itinerary generator (56% of travellers already use ChatGPT — individual AI itinerary is table stakes; group-aware AI requires coordination infrastructure first), women's safety layer (requires area-level safety data that doesn't exist in structured form for Indian cities), and route optimization for bikers (correct v2 vertical, not a general-purpose MVP use case).Even the newest market entrants like Triplinq are building trip management tools, not trip coordination tools. The white space we validated remains wide open.

# **Section 03**

## **Proposed solution: What YaarTrip is**

YaarTrip is, at its core, an answer to a single question every group trip organizer asks but can never reliably answer: are we actually going?

The product works in three stages. First, it creates a shared object for the group. Second, it collects dates and aligns the group on a destination through structured, context-rich decisions. Third, it confirms the trip and hands off to booking platforms. The organizer creates the dashboard in under 5 minutes. Every group member participates via a WhatsApp link — no app download, no account creation.

### **Stage 1 — Shared trip dashboard**

The organizer creates a trip dashboard: trip name, rough date window, group size. The product generates a shareable link with WhatsApp-ready preview (trip name, dates, group size). The organizer drops the link into the existing WhatsApp group. This is the product's entry point and primary value surface. Without it, there is no shared memory, no activation mechanic, and no way to collect anything from the group. The dashboard is not a step toward the product — it is the product.

Non-organizer members open the link in their browser. No login. No download. They see the trip name, who's already responded, and what action is pending. The first action is always: submit your available dates.

### **Stage 2 — Date alignment inside the dashboard**

Group members tap to select their available date windows — no typing, no calendar sync required. As responses come in, the system surfaces overlapping windows ranked by headcount: 'These 3 dates work for 6 of 8 people.' The organizer gets a ranked shortlist and calls a final date vote from it. Dates locked. The trip exists. Non-responders receive a WhatsApp nudge at 24h — once, not repeatedly.

The 7-day window between initial enthusiasm and confirmed dates is the primary benchmark. The current reality is 2–4 weeks, with 35% of trips never completing it at all.

### **Stage 3 — Structured destination voting**

After dates are locked, the organizer posts 2–3 destination options inside the dashboard. Each option includes: an image, estimated cost per person, travel time from the group's city, and weather. Members tap their preference in under 30 seconds on mobile. No conversation thread required. The system surfaces the winner. The destination is decided. No re-litigation.

User 8's quote is the design brief for this entire stage: 'The organizer asks where do you want to go? and I genuinely don't know how to respond. Give me concrete options with information, not open-ended questions.'

The confirmed destination and dates are pushed back to WhatsApp. The trip is real. The organizer is then prompted to share a 'how we planned this' referral link — the primary organic distribution mechanic.

### **The non-negotiable design constraint**

**A non-organizer group member must be able to participate in under 60 seconds, on mobile, without downloading an app or creating an account.**

This is not a UX detail. It is the core product hypothesis. If this constraint is violated — if any feature requires non-organizer members to create an account before participating — the organizer tax does not reduce, group engagement does not improve, and the MVP fails regardless of how well the organizer-side features are built. Zero-friction auth is load-bearing, not polish.

# **Section 04**

## **Implementation plan: The build roadmap**

The MVP is scoped with a strict MoSCoW framework, designed to deliver the core coordination loop while deferring everything that isn't essential to proving the concept. The test of every feature: does it move the North Star metric?

**North Star Metric: % of dashboards created that result in at least one confirmed travel date within 7 days.**

*The 7-day threshold benchmarks directly against the research finding that current date alignment takes 2–4 weeks, with 35% of trips never completing it at all. Any metric threshold set without this baseline is a wish, not a target.*

| Priority | Feature | Rationale |
| :---- | :---- | :---- |
| **MUST** | **Shared trip dashboard (organizer creates)** | Entry point and container for all subsequent features — without it, the product does not exist |
| **MUST** | **WhatsApp-shareable link with zero auth for members** | Core adoption constraint — passive member participation collapses without this |
| **MUST** | **Group date collection — tap-to-select, no calendar sync** | 35% of trips fail here; no existing tool solves multi-person date coordination for informal Indian groups |
| **MUST** | **Date overlap surface — ranked windows by headcount** | Makes the organizer's decision obvious; removes the 2–4 week manual coordination loop |
| **MUST** | **Structured destination voting — image, cost, travel time, weather** | User 8's design brief. Open-ended questions produce paralysis; structured options produce decisions |
| **MUST** | **Results pushed back to WhatsApp** | 100% of respondents use WhatsApp as primary channel — product must be WhatsApp-adjacent, not a replacement |
| **MUST** | **Progress bar \+ stage visibility** | 20% of trips die from momentum loss alone; no competitor has built momentum mechanics |
| **SHOULD** | 24h WhatsApp nudge to non-responders | Deduplication-safe; prevents the silence window without spam risk |
| **SHOULD** | Budget range input (organizer-set) | 75%+ of groups never discuss budget; early framing prevents late-stage dropout cascade |
| **SHOULD** | Referral prompt on trip confirmation | Primary organic distribution mechanic — organizer-to-organizer is highest-trust channel |
| **COULD** | Anonymous budget matching (member-input) | Reduces budget taboo in Indian social contexts — needs UX testing before building |
| **COULD** | Freemium paywall — 3 free trips, then Rs.99–299/mo | Survey C: WTP signal present but small sample (n=11); pricing needs 5+ dedicated interviews |
| **WON'T** | Booking engine / OTA integration | MMT, IRCTC, Booking.com exist and are used. Link out at the right moment. Competing with OTAs is resource allocation suicide. |
| **WON'T** | Expense splitter | $512M market with strong incumbents. Integrate; do not rebuild. |
| **WON'T** | AI itinerary generator (individual) | 56% of travellers already use ChatGPT. Table stakes. Commoditising fast. |
| **WON'T** | Community, mentorship, women's safety layer, route optimizer | Supply-constrained, low defensibility, or requires data infrastructure that doesn't exist |

### **Phased roadmap**

| Phase | What ships | Success threshold |
| :---- | :---- | :---- |
| **Phase 1 — MVP4–6 days** | Dashboard creation → date collection → date overlap surface → destination voting → WhatsApp push. Deployed on Vercel. PWA, no app store. | \>40% of dashboards result in a confirmed date within 7 days. First 10 active groups recruited from research interview subjects. |
| **Phase 2 — Iteration4 weeks post-launch** | 24h nudge engine, budget range input, referral mechanics, mobile optimisation, anonymous budget matching (if UX-tested), freemium paywall. | \>60% date confirmation rate. Organizer NPS \>50. Referral loop active — \>20% of new dashboards from referrals. |
| **Phase 3 — Scale** | Group-aware AI itinerary (requires coordination infrastructure from Phase 1–2), JD-style role-specific preparation paths, B2B (offsite planners), peer coordination features. | Revenue model validated. B2B pipeline active. Platform used by 10,000+ groups. |

### **Open questions that block the thesis**

| Gap | Working assumption | Consequence if wrong |
| :---- | :---- | :---- |
| Will passive members engage via a WhatsApp link with zero auth? | PWA link removes all friction. User 24's travel club example shows the behaviour is possible. | Organizer tax stays at 100%. Core product hypothesis fails. Must validate in first 3 cohorts. |
| Is anonymous budget input viable in Indian social contexts? | 'Maybe' was the dominant survey response. User 21's group openly declares budgets — suggesting the problem is process, not privacy. | Feature reduces to a basic 'set budget' input — a much weaker differentiator. Needs dedicated UX testing. |
| Will the Ownership Organizer persona adopt? | Inferred from adjacent evidence: User 19, User 5, User 4\. None is the exact archetype. The MVP is the validation instrument. | Positioning, messaging, and feature priorities need significant revision after first cohort. |
| MakeMyTrip ships group coordination | The coordination layer is currently unowned. Speed to market and WhatsApp-first distribution are the moat. | Window closes overnight. Not because their product would be better — because it would be good enough on a surface 500M Indians already live on. |

Evidence integrity: All named statistics in this document are traceable to a specific source — interview transcript, survey instrument, or published research. Survey data references Survey A (n=49), Survey B (n=40), Survey C (n=11), or Survey D (n=5) with sample size noted. Interview evidence is attributed to User (n) identifiers. No statistics are fabricated or extrapolated beyond their source data.