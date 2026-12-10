# Demo, Q&A and retrospective

**Format (brief §6):** 15-minute live demo on a real phone, then 10 minutes of Q&A, then a 5-minute retrospective. The PM leads the product story and the PE leads the technical part. Each of us must be able to answer questions about the other's area.

## Setup (30 minutes before)
- Phone mirrored to the screen (Android: Vysor / scrcpy; iPhone: QuickTime with a cable or AirPlay). Brightness up, Do Not Disturb on.
- **Two phones signed in:** an *employee* account and their *manager* account. A laptop logged in as HR/super-admin for the admin screens.
- Prepare data beforehand: one pending leave request from the employee, so the approval is ready to show.
- **Backup:** a 2-minute screen recording of the full flow, in case Wi-Fi or GPS fails. Screenshots of every P0 screen in the Figma file.
- **Slides:** `docs/product/demo-slides.pptx`, 8 slides in the Venxr theme (problem, scope, scope changes, demo route, launch results, what's next, Q&A). Upload it to the Drive folder; Drive opens it as Google Slides. Fill in the names and the launch numbers on Friday.
- Adoption numbers (launch plan §6) refreshed and pasted into a slide.

## Demo script (15 min)
| Time | Who | What | Show |
|---|---|---|---|
| 0:00–1:30 | PM | **The problem.** HR runs on spreadsheets and WhatsApp. Quote from the interview: regularisation is "essential", "simple UI and user friendly" | 1 slide |
| 1:30–3:30 | PM | **What we built and what we cut.** P0 = login, attendance + regularisation, leave, WFH. Cut badges, expenses, appraisal, goals, and why. **Show the scope changing**: regularisation, WFH limit and proration moved in after the interview (decision log #7–#9) | PRD scope table + decision log |
| 3:30–6:30 | PM | **Live: employee's day.** Open from home-screen icon → Check in (inside the geofence) → counter → Requests → apply half-day leave, balance preview | Employee phone |
| 6:30–8:30 | PM | **Live: manager.** Home → Pending approvals → approve → switch to the employee phone → notification + balance updated. Team today → Export CSV | Manager phone |
| 8:30–9:30 | PM | **Edge cases.** Check-in refused outside the fence (pre-recorded clip if needed). Missed punch → Regularise → approved | Phone / clip |
| 9:30–12:30 | PE | **How it works.** Stack, data model, roles enforced in the database (RLS), geofence check on the server, location consent, tests and CI | Architecture note |
| 12:30–14:30 | PM | **Launch results.** X employees, Y teams, Z check-ins, N requests approved. Top 3 pieces of feedback and what we did about them | Adoption slide + feedback log |
| 14:30–15:00 | PM | **What's next.** Badges and KPI ratings (HR asked), then policies and expenses | 1 slide |

**If something breaks live:** say so, switch to the backup recording, and keep going. Don't debug in front of the panel.

## Q&A prep
**Product (PM answers)**
| Likely question | Answer |
|---|---|
| Why cut badges and performance when HR asked for them? | They're not needed for Friday and aren't daily actions. Attendance, leave and WFH being reliable mattered more. Their flows and screens are specified in p2-designs.md, and they're first in the next phase (decision-log #10, #13) |
| Why add regularisation when it was a stretch item? | HR said it's essential, and without it one forgotten check-out makes attendance wrong. It reuses the approval engine, so it cost little (#7) |
| What happens when a manager is on leave? | Approval goes up the reporting chain, and HR can always act (#3) |
| What about half days, new joiners and the WFH limit? | Half = 0.5 with first/second half. Joining after the 15th gets half that month. One company-wide WFH limit per month (PRD §6) |
| How do you know people will keep using it? | First-month metrics: ≥ 80% daily check-in, 100% of requests in the app, approval < 24 h, < 5% missed punches. Plus HR stops accepting WhatsApp requests in week 2 |
| What feedback changed the product on Friday? | _Fill in from the feedback log_ |
| Why a PWA instead of an app-store app? | Installs from a link on Android and iPhone with no store review, and updates on every deploy (#2) |

**Engineering (the PM must also be able to explain this)**
| Likely question | Short answer |
|---|---|
| How are roles enforced? | In the database with row-level security, not only by hiding buttons. An employee calling the API directly to approve is refused. There are SQL tests for each role |
| How does approval know the chain? | `is_in_chain(manager, employee)` walks `manager_id` upward, so it covers direct and indirect reports. It stops on loops |
| How is the geofence checked? | Distance from the phone's GPS point to the office (haversine formula) ≤ radius, and accuracy ≤ 100 m. The server re-checks, so a modified app can't skip it |
| What location data do you store? | Lat, long and accuracy at check-in and check-out only, after consent. Visible to the employee, their managers and HR |
| Can someone fake GPS? | Yes, with a mock-location app. Detection was a stretch item we cut. Regularisation and manager review are the safeguard |
| What if the server goes down? | Hosted on Vercel + Supabase free tier. Rollback = promote the last good deployment |

## Retrospective (5 min, honest)
Fill in Friday afternoon. Both of us, in turns.

| | Notes |
|---|---|
| **What went well** | _e.g. cutting scope early; acceptance criteria let the PE build without waiting_ |
| **What went badly** | _e.g. waited on HR inputs; Figma behind the build; hit the Figma free-plan limit_ |
| **What we'd do differently** | _e.g. ask for HR data at kick-off; interview employees, not just HR; onboard a friendly user on Day 1_ |
| **How we split work, and one disagreement + how we decided** | _graded: "Collaboration"_ |
| **How we used AI tools** | See [ai-use-and-walkthrough.md](ai-use-and-walkthrough.md) |
