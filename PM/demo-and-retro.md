# Demo, Q&A and retrospective

**Team:** Nahush Kale (PM) and Harshal Nimje (PE) · **Mentor:** Rakshit

**Format (brief §6):** 15-minute live demo on a real phone, then 10 minutes of Q&A, then a 5-minute retrospective. The PM leads the product story and the PE leads the technical part. Each of us must be able to answer questions about the other's area.

## Setup (30 minutes before)
- Phone mirrored to the screen (Android: Vysor / scrcpy; iPhone: QuickTime with a cable or AirPlay). Brightness up, Do Not Disturb on.
- **Two phones signed in:** an *employee* account and their *manager* account. A laptop logged in as HR/super-admin for the admin screens.
- Prepare data beforehand: one pending leave request from the employee, so the approval is ready to show.
- **Backup:** a 2-minute screen recording of the full flow, in case Wi-Fi or GPS fails. The as-built screens in Figma (page *Screens · as built*).
- **Slides:** `PM/demo-slides.pptx`, 8 slides in the Venxr theme (problem, scope, scope changes, demo route, launch results, what's next, Q&A). Upload it to the Drive folder; Drive opens it as Google Slides. Fill in the names and the launch numbers on Friday.
- Adoption numbers (launch plan §6) refreshed and pasted into a slide.

## Demo script (15 min)
| Time | Who | What | Show |
|---|---|---|---|
| 0:00–1:30 | PM | **The problem.** HR runs on spreadsheets and WhatsApp. Quotes from the interviews (2 HR, 2 employees): regularisation is "essential", "simple UI and user friendly" | 1 slide |
| 1:30–3:30 | PM | **What we built first, and what came after.** P0 = login, attendance + regularisation, leave, WFH, built and gated slice by slice. Only once every P0 flow was green did badges, expenses and appraisal follow (expenses and badges can be switched off in seconds). Goals/KPIs were cut. **Show the scope changing**: regularisation, WFH limit and proration moved in after the interview (#7–#9); auto check-out (#34) and password sign-in (#33) when reality changed | PRD scope table + decision log |
| 3:30–6:30 | PM | **Live: employee's day.** Open from home-screen icon → Check in (inside the geofence) → counter → Requests → apply half-day leave, balance preview | Employee phone |
| 6:30–8:30 | PM | **Live: manager.** Home banner → *Waiting for you* → approve → switch to the employee phone → notification + balance updated. Team today → Export CSV | Manager phone |
| 8:30–9:30 | PM | **Edge cases.** Check-in refused outside the fence (pre-recorded clip if needed). Missed punch → Regularise → **HR** approves (not the manager, #15) | Phone / clip |
| 9:30–12:30 | PE | **How it works.** Stack, data model, roles enforced in the database (RLS), geofence check on the server, location consent, tests and CI | Architecture note |
| 12:30–14:30 | PM | **Launch results.** X employees, Y teams, Z check-ins, N requests approved. Top 3 pieces of feedback and what we did about them | Adoption slide + feedback log |
| 14:30–15:00 | PM | **What's next.** Prove the daily habit (first-month metrics), then goals/KPIs (M9, HR asked), Venxr email or Google sign-in once Venxr emails exist, and a team monthly attendance report | 1 slide |

**If something breaks live:** say so, switch to the backup recording, and keep going. Don't debug in front of the panel.

## Q&A prep
**Product (PM answers)**
| Likely question | Answer |
|---|---|
| The brief says a small app that works beats a large one. Why build so much? | We didn't start large. P0 (M0–M3) was built slice by slice, each with a gate, and nothing else started until every P0 flow was green (#1, IMPLEMENTATION_MAP). After that there was time before go-live, so the next phase started early: policies (#19), badges (#22), appraisal (#27), expenses. Expenses and badges have feature flags, so if one breaks during onboarding we switch it off, not debug it. Goals (M9) stayed cut |
| Why not build goals/KPIs too? | Not a daily action, not in the definition of done, and it's the biggest piece left. It's specified in p2-designs.md; appraisal uses one overall rating until then |
| Why passwords and not OTP or Google sign-in? | Venxr email addresses don't exist yet, so OTP to a Venxr inbox or Google sign-in limited to the Venxr domain can't work today. HR issues a temporary password privately, people choose their own at first sign-in, and HR can reset it. When Venxr emails exist we switch each login's email or add Google sign-in (#33) |
| Isn't auto check-out tracking people? | Only while they're checked in at the office **and** the app is open; a web app can't do it in the background. It's explained on the consent screen before anyone allows location, and only the check-out point is stored. It exists because forgotten check-outs were the main way the minutes went wrong (#34) |
| Why is there a salary section? It isn't in the brief | The PE added it; it's logged as #36. HR keeps salary and payslips in one private place, and each person sees only their own, from the 25th to the 5th. _Confirm the reason with HR before the demo_ |
| Who did you talk to? | 2 HR people and 2 employees on Thursday; the mentor wasn't part of the interviews. UAT on Friday adds more employee feedback |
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
| What location data do you store? | Lat, long and accuracy at check-in and check-out only (auto check-out included), after consent. While checked in at the office with the app open, the phone also watches location to auto check-out after 30 min away, but doesn't store it. Visible to the employee, their managers and HR |
| Can someone fake GPS? | Yes, with a mock-location app. Detection was a stretch item we cut. The safeguards are server-side checks, HR review of regularisations, and managers seeing team attendance every day |
| What if the server goes down? | Hosted on Vercel + Supabase free tier. Rollback = promote the last good deployment |

## Retrospective (5 min, honest)
Fill in Friday afternoon. Both of us, in turns.

| | Notes |
|---|---|
| **What went well** | _e.g. cutting scope early; acceptance criteria let the PE build without waiting_ |
| **What went badly** | _e.g. waited on HR inputs; Figma behind the build; hit the Figma free-plan limit_ |
| **What we'd do differently** | _e.g. ask for HR data at kick-off; interview more employees (we spoke to 2 HR and 2 employees); onboard a friendly user on Day 1_ |
| **How we split work, and one disagreement + how we decided** | _graded: "Collaboration"_ |
| **How we used AI tools** | See [ai-use-and-walkthrough.md](ai-use-and-walkthrough.md) |
