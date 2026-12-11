# How we used AI, and a walkthrough of the PM work

The brief says: *"AI tools are allowed. Use them openly and tell us how. You must be able to explain every screen and every line you submit."* Part 1 is what we tell the panel. Part 2 is the 20-minute walkthrough the PM does before the demo, so every answer comes from understanding the work rather than reading it.

## Part 1 — AI-use statement (for the retro / Q&A)

**Tool:** Claude (Anthropic), via Claude Code, connected to our GitHub repo, Google Drive and Figma.

**What the PM did (decisions and inputs):**
- Ran the interviews (2 HR people and 2 employees; the mentor wasn't present) and brought back the findings (regularisation is essential, WFH limit, new-joiner rule, badges/KPIs interest).
- Chose the scope and the trade-offs: what's P0, what's cut, when scope changes.
- Reviewed every document and screen, and asked for changes where they didn't match Venxr.
- Owns onboarding, UAT and the feedback on Friday.

**What AI did (drafting and production):**
- Drafted the PRD, acceptance criteria, user flows, decision log, launch plan, how-to-start guide, demo notes and the P2 specs, from the brief, the interview notes and the PE's code.
- Generated the FigJam diagrams, the PRD as a Figma spec, and Thursday's hi-fi screens with a small Venxr component library (colours, fonts, buttons, chips, icons, nav). On Friday it captured the built app's screens into Figma (page *Screens · as built*) so the designs match what shipped.
- Checked the work against the brief and pointed out gaps. Example: the PRD said P2 was "designed" before any design existed; we fixed that.

**How we kept it honest:**
- Every number and rule traces back to the brief or the interview. Where we assumed something (100 m GPS accuracy, default leave quotas, the regularisation window, first 7 days and then 14 after HR's follow-up), it's marked in PRD §8 and the decision log.
- Names in the screens (Priya, Rahul…) are made up. No real employee data went into Figma, Drive or git.
- All work is committed to `main` in `hnimje14/venxr_pune` (PM docs were first written on `nahush1_pm` and merged), so the history shows what changed and when.

## Part 2 — 20-minute walkthrough (do this before the demo)

For each item, open it, read the "say this" line out loud, and make sure you can answer the follow-up without looking.

| # | Open | Say this in one sentence | Likely follow-up you must answer |
|---|---|---|---|
| 1 | PRD §4 scope table | "We ship login, attendance with regularisation, leave and WFH, because that's the definition of done and what HR said they need daily." | Then why are badges, expenses and appraisal in the app? → They were started only after every P0 flow passed its gate; expenses and badges can be switched off in seconds. Goals (M9) stayed cut (decision-log #19, #22, #27) |
| 2 | Decision log #7–#9 | "The interview moved three things into P0: regularisation, the WFH limit and new-joiner proration." | Didn't that risk the deadline? → Each reuses the request/approval engine; cut order is in the launch plan |
| 3 | PRD access matrix | "We kept the brief's matrix and changed approval routing so a manager on leave doesn't block anyone." | Who approves the founder's leave? → HR. Can HR approve their own? → No, nobody can |
| 4 | PRD §6 regularisation | "Forgot to check out → if the app was open, auto check-out closes it 30 min after leaving; otherwise the day shows Missed punch → you fix it within 14 days → **HR** approves (not your manager), up to 3 a month." | Why HR, not the manager? → HR owns attendance for payroll (decision-log #15). Who approves HR's own fix? → The founder or the super-admin (#16). Why 0 minutes for a missed punch? → Counting to midnight inflates hours |
| 5 | PRD §6 proration | "Join on or before the 15th: that month counts full; after: half. 12/yr, joined 20 Jul → 5.5 days." | Work it out live for 3 Mar → 10 months → 10 days |
| 6 | FigJam check-in diagram | "Consent once → permission → accuracy ≤ 100 m → inside any office? → or approved WFH? → otherwise refused with the distance." | Can someone fake GPS? → Yes; mock-GPS detection was cut; server-side checks, HR review of regularisations and managers seeing team attendance are the safeguards |
| 7 | Acceptance criteria, e.g. AC-M2-07 | "Each criterion says how it's tested: unit, database, or phone. M2-07 proves an employee can't approve on the server." | What's "on the server"? → Database row-level security, not just hidden buttons |
| 8 | Figma page *Screens · as built*: Home, Attendance, Approvals | "Check-in is one tap from Home; approving is three taps; colours always come with a text label." | Why navy/lavender? → Venxr theme, Appendix A; contrast ≥ 4.5:1 |
| 9 | Launch plan §2–§4 | "Go/no-go at 09:30, two friendly users at 10:00, then two full teams. Done by 13:30." | What if HR data isn't ready? → App defaults for leave (Casual 12, Sick 10, Earned 1/30 days), logged; coordinates recorded on site. How do people sign in? → HR hands each a temporary password privately; they choose their own (#33) |
| 10 | Success metrics (PRD §7) | "Success in a month is 80% daily check-in, all requests in the app, decisions within 24 hours." | How will you measure it? → One SQL query from the PE over the attendance and requests tables |
| 11 | p2-designs.md | "Goals/KPIs (M9) is specified screen by screen; badges, appraisal and expenses were designed here first and then built, with the differences noted." | What would you build next week? → Goals/KPIs, so appraisal rates each goal instead of one overall rating |

**Self-check:** if any follow-up stumps you, reread that section, or ask me to explain it more simply. Don't learn answers by heart; know why.
