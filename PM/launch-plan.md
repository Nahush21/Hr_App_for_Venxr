# Launch plan: Venxr People

**Go-live:** Fri 11 Dec 2026, 2:00 PM IST · **Owner:** Nahush Kale (PM), with Harshal Nimje (PE) on technical support · **Mentor:** Rakshit
**Related:** [PRD](PRD.md) · [How to start](how-to-start.md) · [Acceptance criteria](acceptance-criteria.md) · [Testing](../docs/TESTING.md)

## Definition of done (from the brief)
| # | Requirement | Target | How we check it |
|---|---|---|---|
| 1 | Installed | ≥ 10 employees across ≥ 2 teams | Onboarding tracker (§6) + Admin "Signed in at least once" count |
| 2 | Used: attendance | All of them have checked in with GPS | Attendance table, sessions dated 11 Dec |
| 3 | Used: approvals | ≥ 1 leave **or** WFH request raised and approved end to end (we aim for one of each) | Requests table, status = approved |
| 4 | Real data | Real office location + real reporting lines, no sample data | Admin screen + PE confirms the sample rows were deleted |
| 5 | Supported | One-page guide shared; someone available to fix issues | [how-to-start.md](how-to-start.md) sent; support rota (§5) |

---

## 1. Inputs we need from HR / mentor
These were promised in the HR interviews (Thu 12:10). Without them we can't launch with real data.

| # | Input | From | Needed by | Status |
|---|---|---|---|---|
| 1 | Office coordinates + radius (each office) | HR | Thu 18:00 | ⏳ |
| 2 | Employee CSV: email, name, designation, department, manager email, joining date | HR | Thu 18:00 | ⏳ |
| 3 | Leave types + yearly quotas; WFH days per month | HR | Thu 18:00 | ⏳ |
| 4 | Logo files (navy + white) | Mentor | Thu 18:00 | ⏳ |
| 5 | Supabase + Vercel account (or OK to use ours) | Mentor | Thu 16:00 | ⏳ |
| 6 | The email each person signs in with (personal until Venxr emails exist, decision-log #33) | HR | Fri 08:30 | ⏳ |
| 7 | Which 2 teams onboard first, and a contact in each | Mentor | Thu 18:00 | ⏳ |

If something is late: we follow up by 18:00. Without (2), we can't launch. Without (1), the PM records the coordinates on site Friday at 08:30 with "Use my current location". Without (3), we use the app defaults (Casual 12, Sick 10, Earned 1 per 30 days worked; decision-log #17, #25) plus a placeholder WFH limit of 4/month, mark them in the decision log, and HR corrects them in S-62.

## 2. Readiness gate: Fri 09:30, go / no-go
Everything below must be ✅ before anyone outside the team installs the app.
- [ ] `npm run check` and `npm run test:db` are green on the deployed commit (PE).
- [ ] Backup taken (`npm run backup`), then the demo data removed: every `kalenahush+…` demo account deleted (or deactivated) and test check-ins, requests, claims and badges cleared. Badges stay. Documents already holds only Venxr's official leave and WFH policies (decision-log #43).
- [ ] Real employees imported (`npm run import:employees -- <file> --dry-run`, then for real). Count matches the HR sheet. No `example.com` or demo rows left. Exactly one active super-admin.
- [ ] Office geofence(s) set and tested by walking to the building edge with an Android and an iPhone.
- [ ] Leave quotas and the WFH limit are set. Spot-check one prorated new joiner.
- [ ] Temporary passwords issued (`npm run passwords -- --new`). HR sends each one privately (never in a group); the CSV in `data/` is deleted once handed out.
- [ ] PM has run the dry-run checklist (§3) on 2 phones with all 4 roles, and it passes.
- [ ] The last good Vercel deployment is noted for rollback.
- [ ] The "How to start" guide has the real app link and is ready to send.

**No-go?** Tell the mentor at once with the reason and a new time. Cut order: switch off expenses and badges (feature flags in Admin) → policies → org tree → leave calendar. Attendance, leave, WFH and regularisation are never cut.

## 3. Dry run before real users (Fri 08:00–09:30)
A short test of each role's main path, run by the PM on 1 Android + 1 iPhone. Each line is pass/fail. Any fail = bug filed and fixed, or a scope decision logged.

| # | As | Do | Expect | AC |
|---|---|---|---|---|
| 1 | Employee | Install from link, sign in with HR's temporary password | Asked to choose own password, then Home with own name | M0-01 |
| 2 | Employee | Check in at desk | Consent once, then counter running | M1-01, M1-04 |
| 3 | Employee | Check in from outside the building | Refused with distance | M1-02 |
| 4 | Employee | Check out | Total minutes shown | M1-06 |
| 5 | Employee | Apply half-day Casual leave | Pending, balance preview right | M2-03 |
| 6 | Employee | Apply leave above the balance | Blocked with message | M2-04 |
| 7 | Employee | Request WFH over the monthly limit | Blocked with message | M3-07 |
| 8 | Employee | Regularise yesterday | Pending | M1-15 |
| 9 | Manager | Approve the leave from Home | Balance down 0.5, employee notified | M2-06, M2-09 |
| 10 | Manager | Reject without a comment | Not allowed | M2-06 |
| 11 | Manager | Approve WFH → employee checks in from outside | Check-in works, tagged WFH | M3-03 |
| 12 | HR | Approve the regularisation (the manager doesn't see it) | Day shows corrected minutes, tagged Regularised | M1-17, M1-21 |
| 13 | Manager | Attendance → Team → today + Export CSV | Only own reports | M1-10, M1-11 |
| 14 | Employee | Open `/admin` directly; look at Attendance | Sent back to Home; no Team section | M0-03 |
| 15 | HR | Approvals "All" view | Sees every pending request | F-H3 |
| 16 | Super-admin | Edit office radius | Next check-in uses it | M1-13 |
| 17 | HR | Reset a password on a profile | New temporary password shown once; the person must change it | M0-07 |
| 18 | Employee | Claim an expense → manager approves → HR marks paid | Tracker reaches Paid, employee notified each step | M5-02 – M5-05 |
| 19 | Manager | Schedule a 1:1 with a Teams link; report accepts | Both see it on the calendar with **Join on Teams** | M3-10, M3-11, M3-13 |

## 4. Onboarding waves (Friday)
| Wave | When | Who | How | Exit criteria |
|---|---|---|---|---|
| 0: friendly | 10:00–10:45 | 2 employees (1 Android, 1 iPhone) + their manager | PM sits with them and watches without helping unless they're stuck. Notes every hesitation | Both checked in, 1 request approved. Blockers fixed |
| 1: Team A | 11:00–11:45 | Full team A (manager + 4–6) | 5-minute huddle: why we built it, then everyone installs at once with the guide. PM walks around; PE on standby | All installed and checked in. 1 person raises WFH or leave, manager approves it on the spot |
| 2: Team B | 12:00–12:45 | Full team B | Same as wave 1 | Same. Total ≥ 10 people, ≥ 2 teams |
| Buffer | 12:45–13:45 | Stragglers, re-tries, HR | Fix issues, re-onboard anyone who got stuck | Definition of done met by **13:30**; 13:30–14:00 is spare |

**Message to send before each wave** (WhatsApp, from mentor or team lead):
> Hi team, from today Venxr People replaces WhatsApp for attendance, leave and WFH. It takes 3 minutes to set up: open this link on your phone ➜ <link>. Guide: <how-to-start link>. HR will send you your sign-in email and a temporary password privately. Nahush will be at your desks at <time> to help.

## 5. Support on the day
| Who | Where | Does |
|---|---|---|
| PM (Nahush Kale) | On the floor with the current wave | Unblocks people, logs feedback, tracks the onboarding sheet |
| PE (Harshal Nimje) | At a laptop | Watches Supabase/Vercel logs, hot-fixes, issues or resets passwords, fixes data (wrong manager, missing employee) |
| Channel | WhatsApp "Venxr People help" | Everyone in it. Reply target < 10 min |

**Common problems and the fix**
| Symptom | Fix |
|---|---|
| "isn't registered" | With Google: the person was deactivated, or the account isn't `@venxr.tech`. With a password: PE adds the person (CSV row or admin edit). Check the email spelling |
| Someone signed in with Google before HR added them | They start as an Employee with no manager (decision-log #46). HR opens them in Admin → Employees and sets manager, department and joining date the same day, or their requests go to HR |
| Temporary password doesn't work / forgotten | HR or the super-admin opens their profile → **Reset password** and hands the new one over privately (or `npm run passwords -- <email>`) |
| "Email or password is incorrect" | Check it's the email HR registered (personal for now), and no spaces in the password |
| Refused inside the office | Check accuracy (move near a window). If several people are refused, super-admin increases the radius |
| No install prompt on iPhone | Must be Safari, not Chrome or the WhatsApp browser |
| Wrong manager shown | HR fixes the reporting line in S-63 / CSV |
| App shows an old version | Close it fully and reopen |

## 6. Tracking and feedback
**Onboarding tracker** (Google Sheet): name · team · phone OS · installed ✅ · signed in ✅ · checked in ✅ · request raised · approved · issues.

**Feedback**: three questions asked in person at the end of each wave, written straight into the sheet:
1. What was the hardest part of getting started?
2. Is there anything you'd still do on WhatsApp instead of the app? Why?
3. What should the app do next?

**Feedback log**:
| # | Who (role/team) | What they said / what I saw | Type (bug / UX / request) | Action (fix now / later / no) | Done |
|---|---|---|---|---|---|
| 1 | UAT testers (3 people, Fri) | Location should be read only at check-in and check-out, not the whole time; one worried about the battery (it was foreground only, while checked in with the app open) | UX / privacy | **Fixed now:** auto check-out removed; location read only on tap (decision-log #40) | ✅ |
| 2 | UAT testers | Ask permission for location clearly | UX / privacy | **Done:** consent sheet before the first check-in; phone permission asked only on the tap; steps shown if denied (AC-M1-04, AC-M1-05) | ✅ |
| 3 | UAT tester | 1:1 invites should carry the Microsoft Teams link | Request | **Fixed now:** optional Teams link on 1:1s, Join button (decision-log #41) | ✅ |
| 4 | UAT testers and mentor | Improve the UI | UX | **Later:** ask which screens felt off; polish after go-live | ⏳ |
| 5 | Mentor (Rakshit) | Add Google login | Request | **Done:** Continue with Google for any `@venxr.tech` account (decision-log #42, #46) | ✅ |
| 6 | Mentor | Admin should add and change employees | Request | **Done:** HR admin manages employees and roles like the super-admin (decision-log #44) | ✅ |
| 7 | Mentor | Multi-tenancy: other companies could use the app | Request | **v2:** after Venxr's first month (decision-log #45) | ⏳ |
| 8 | | | | | |

Rule: a **bug that blocks a P0 flow** is fixed now. A UX tweak gets fixed now only if it takes under 15 minutes. Feature requests go to the next-phase list (goals and KPI ratings, M9, are already on it).

**Adoption numbers for the demo** (PE runs one query at 13:30 and again just before the demo):
employees active · signed in at least once · checked in today · requests raised (leave / WFH / regularisation) · approved · median minutes from request to decision.

## 7. After go-live (first month)
| When | Action |
|---|---|
| Mon | Check who hasn't checked in since Friday; mentor/team leads nudge them |
| Week 1 | Onboard the remaining teams in waves of ~10 |
| Week 2 | Check the metrics against PRD §7 targets (≥ 80% daily check-in, 100% of requests in the app, median approval < 24 h, < 5% missed punches) |
| Week 2 | HR announces: leave/WFH requests on WhatsApp no longer count |
| End of month | HR exports attendance for payroll from the app; review with HR what to build next (goals and KPI ratings, and what UAT feedback asked for) |
