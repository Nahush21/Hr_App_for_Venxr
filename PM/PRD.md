# Venxr People — Product Requirements (v1)

| | |
|---|---|
| Team name | Nahush Kale & Harshal Nimje |
| Product Manager | Nahush Kale |
| Product Engineer | Harshal Nimje |
| Kick-off | Thu 10 Dec 2026, _time to fill_ |
| Venxr mentor | Rakshit |
| Owner | Nahush (PM) |
| Status | Draft v1, Thu 10 Dec 2026 |
| Go-live | Fri 11 Dec 2026, 2:00 PM IST |
| Designs | [Hi-fi screens](https://www.figma.com/design/Uxzq11TVw9sYSZu8OS0g3g) (page *Screens · as built (Fri 11 Dec)* is current; Thursday's P0 designs are kept as superseded) · [User-flow diagrams (FigJam)](https://www.figma.com/board/K7NAMveK1hyhiH35R4WcL0) · [PRD as Figma spec](https://www.figma.com/spec/hnPzCBkF1QMcEMId169YvF) |
| Related | [Acceptance criteria](acceptance-criteria.md) · [Decision log](decision-log.md) · [Testing](../docs/TESTING.md) |

## 1. Problem
Venxr runs HR on spreadsheets, WhatsApp messages and memory. Attendance isn't recorded in one place. Leave and WFH requests get lost in chats, and nobody can see balances. Managers can't tell at a glance who is in the office. HR rebuilds the same answers by hand every month.

**Goal for Friday:** one installed app that every employee opens daily to check in, and that replaces WhatsApp for leave and WFH. We are building a small app that works, not a large app that half-works.

## 2. What we heard (interviews, Thu 10 Dec, 12:10–13:00)

**Who we spoke to:** 2 HR people and 2 employees. The mentor (Rakshit) wasn't part of the interviews. The brief suggests 3–4 employees plus HR, so we're one or two employees short; UAT on Friday adds more employee voices (launch plan §6).

| # | Topic | What they said | What we do with it |
|---|---|---|---|
| 1 | Attendance | Punch in / punch out from the office; remote check-in; super-admin can add new GPS coordinates; **"simple UI and user friendly"** | P0 (M1). Several offices are supported. Home's main button is check-in |
| 2 | Regularisation | **"Regularising is essential"**: if check-in is missed or done late, it must be correctable | **Moved from out of scope to P0** (decision-log #7). **HR decides, not the manager; 14 days back; monthly cap; HR can correct directly** (decision-log #15) |
| 3 | Leave | Leave types with limited days, half day, day split (first/second half) | P0 (M2) as planned |
| 4 | WFH | WFH also has **limited days** | **WFH monthly limit moved from out of scope to P0** (decision-log #8) |
| 5 | New joiners | If someone joins after the 15th of a month, they get half the leave for that month compared with joining on the 1st | **Proration rule added to P0** (decision-log #9) |
| 6 | Roles | Super-admin can edit everything | Super-admin already has every admin right plus company setup. No matrix change |
| 7 | Org hierarchy | Basic: one-to-one, one-to-many, many-to-one reporting; chart with names and description | P1 (M7) as a tree showing name + designation |
| 8 | Badges | Badge with a description, linked to roles/performance; rewards maybe | P2 (decision-log #10), then **built once P0 was green**, with badges as appraisal evidence (decision-log #22) |
| 9 | Performance | Manager and employee agree KPIs, rate them on a scale, add a comment | Goals/KPIs (M9) are P2, specified in [p2-designs.md](p2-designs.md) but not built (decision-log #10). Appraisal (M8) is built with one overall rating (decision-log #27) |

**Themes**
1. **Attendance has to be trustworthy and fixable.** GPS check-in alone isn't enough; people forget, so correcting a missed punch is part of the core.
2. **Leave and WFH follow company policy.** Limited days, half days and new-joiner proration need to be built in, so HR stops doing the maths by hand.
3. **Simple beats feature-rich.** "Simple UI and user friendly" was said directly, which supports a small P0.
4. **There is interest in recognition and performance**, but nobody needs it on day one. It's the next phase after attendance and leave work.

**Inputs promised by HR** (plus what we asked the mentor for) (tracked in the [launch plan](launch-plan.md#1-inputs-we-need-from-hr--mentor)): office coordinates and radius, employee CSV, leave types and quotas, logo files, Supabase + Vercel account, and each tester's sign-in email (personal emails for now; decision-log #33).

## 3. Users
| Persona | Role in app | Daily job in the app |
|---|---|---|
| Employee | `employee` | Check in/out, apply leave/WFH, see status and balance |
| Manager (Team Lead → Dept Head → Business Head) | `manager` | Approve requests of direct and indirect reports, see who's in today, export attendance |
| HR | `admin` | Load employees and reporting lines, set leave balances, fallback approver, company-wide view |
| HR exec | `hr_exec` | Same rights as HR (decision-log #16); their regularisations go to HR |
| Super-admin (IT) | `super_admin` | An account, not a person: sets office geofences and roles, approves or rejects any request, but makes none and has no leave balance (decision-log #17) |
| Founder | any role + **Founder** mark | Decides and corrects HR's regularisations (decision-log #16) |

### Access matrix (final)
The brief's matrix (§3) is the starting point. Changes are in **bold**, with the reason for each.

| Capability | Super-admin | Admin (HR) | Manager | Employee | Change and why |
|---|---|---|---|---|---|
| Configure company, office geofences, roles | ✅ | — | — | — | Same. **Several offices allowed** (interview: "add new GPS coords") |
| Add / edit employees and reporting lines | ✅ | ✅ | — | — | Same. Only a super-admin can grant super-admin (stops HR promoting themselves) |
| **Set leave types, yearly quotas, WFH days per month, regularisations per month** | ✅ | ✅ | — | — | **New row.** HR owns the leave, WFH and attendance policy (interview). Includes **earned leave rules and removing a type** (decision-log #25) |
| Publish policy documents | ✅ | ✅ (and HR exec) | — | — | Same. **M6 is built** (decision-log #19): HR publishes, versions and withdraws PDFs; everyone reads them |
| Approve leave / WFH of direct and indirect reports | ✅ | ✅ **all requests, as fallback** | ✅ | — | **The direct manager decides first. Higher managers see the request when the direct manager is on leave that day. HR can act on any request. Nobody approves their own request. The founder's requests go to HR.** Covers "manager on leave" without multi-level approval |
| **Approve or correct regularisation** | ✅ everyone except their own | HR exec's, managers' and employees' | — | — | **New row** (decision-log #15, #16). By the person's role: HR's → **founder** or super-admin; HR exec's → HR or super-admin; managers' and employees' → HR, **HR exec** or super-admin. Managers aren't involved. Nobody does their own. Corrections keep the old sessions in the audit log |
| **Give HR exec rights, mark the founder** | ✅ | — | — | — | **New row** (decision-log #16). Same rule as HR admin rights |
| View team attendance and reports | ✅ | ✅ | Own team (direct + indirect) | **Own only** | Employees see their own history so they can spot missed punches |
| Mark attendance, apply leave / WFH, **regularise own day**, claim expenses | **—** | ✅ | ✅ | ✅ | **Regularisation added** (HR: "essential"). **The super-admin account makes no requests** (decision-log #17); it only approves |
| Award badges · Run appraisal cycle · Rate reports · Claim expenses · Self-review | as brief | as brief | as brief | as brief | Badges, expenses and **appraisal cycles** are built (once P0 was green) (decision-log #22, #27). HR (and HR exec) schedules and closes cycles but **sees progress only, not review content**; the direct manager rates; everyone self-reviews. The matrix applies as built |
| **1:1 meetings** | — | with own manager / direct reports | with direct reports and own manager | with own manager | **New row** (decision-log #28). Only the two people see a 1:1 |


## 4. Scope
**Rule:** a feature ships only if it works end to end on a real phone for every role that touches it.

| Pri | Module | Ships Friday? | Why |
|---|---|---|---|
| P0 | M0 Login, roles, profiles | ✅ (built) | Everything depends on knowing who the user is and who they report to |
| P0 | M1 GPS attendance **+ regularisation** | ✅ must-haves | The daily habit and part of the definition of done. HR called regularisation "essential", and it reuses the request/approval engine |
| P0 | M2 Leave + approval + in-app notifications **+ new-joiner proration** | ✅ must-haves | Part of the definition of done; replaces WhatsApp. Proration is HR policy |
| P0 | M3 WFH **+ monthly limit** | ✅ must-haves | Part of the definition of done; unlocks remote check-in; reuses M2's request engine. The limit is HR policy |
| P1 | M7 Org hierarchy | ✅ as a simple reporting tree | The data already exists, so it's cheap, and it makes the approval routing visible |
| P1 | M6 Policy centre | ✅ built, with six starter policies (decision-log #19) | Low risk; gives the leave, attendance, WFH and expense rules a home |
| P2 → built | M4 Badges (with appraisal evidence, decision-log #22), M5 Expenses (PDF proof, #31), M8 Appraisal (half-yearly cycles, #27) | ✅ Built on Fri morning, **after** every P0 flow was green. Expenses and badges have feature flags the super-admin can switch off in Admin; appraisal doesn't yet | Planned as design only (decision-log #1, #10). Once P0 passed its gates there was time left before go-live, so the next phase started early instead of after launch. The P0 rule still applies: if expenses or badges break during onboarding, they're switched off, not debugged live |
| P2 | M9 Goals / KPIs | ❌ Design only: flows and screens in [p2-designs.md](p2-designs.md) | Not daily and not needed Friday. Appraisal uses one overall rating until goals exist |
| Extra | Salary and payslips (decision-log #36) | ✅ Built by the PE | Not a brief module. Reason and visibility window to confirm with HR |

### Explicitly out (with reason)
| Item | Why it's out |
|---|---|
| Mock-GPS detection | A PWA can't detect it reliably. (Auto check-out **is built**: 30 min away from every office while the app is open, and 23:59 as a missed punch) |
| Multi-level approval for long leaves | One approver keeps the flow simple; skip-level covers absence |
| Holiday calendar, carry-forward, encashment | Year 1 has no carry-forward to compute; holidays are handled by policy |
| Recurring WFH (e.g. every Friday) | The monthly limit covers the policy; recurring is a convenience for v2 |
| Team monthly attendance report with late flags | Each person sees their own monthly summary with late check-ins; a team/HR report is v2 |
| ~~Push notifications~~ | **Now built** as opt-in pop-ups (decision-log #30). On iPhone they need the app on the Home Screen |
| Chats | Not being built (decision-log #31); questions on a request go in its thread |
| Cancelling an approved request | Needs balance reversal plus manager notification; v2 |
| Shifts that cross midnight | Venxr works day shifts (assumption, HR to confirm) |

## 5. User stories
Full Given/When/Then criteria are in [acceptance-criteria.md](acceptance-criteria.md).

**M0 Login & profiles (built)**
- As an employee, I sign in with the email HR registered (personal for now, Venxr once it exists) and a password; HR gives me a temporary one and I choose my own at first sign-in (decision-log #33).
- As anyone, I see my profile: name, photo, designation, department, manager, joining date.
- As HR, I bulk-load employees from a CSV.

**M1 Attendance**
- As an employee in the office, I check in with one tap and see my minutes worked live.
- As an employee, I check out from anywhere.
- As an employee with approved WFH today, I check in from anywhere.
- As a manager, I see my team's attendance for any date and export it to CSV.
- As an employee, I'm asked for location consent once. Location is read when I tap, and while I'm checked in at the office with the app open, so I'm checked out automatically 30 minutes after I leave (decision-log #34).
- As a super-admin, I set the office location and radius, and can add more offices.
- As an employee who forgot to check in or out, or checked in late, I ask HR to correct that day (regularisation), up to the monthly limit.
- As HR, I approve or reject a regularisation, and the day's minutes update.
- As HR, I correct any employee's past day directly when they couldn't or didn't ask, and they're notified.
- As HR, I set how many regularisations each person can ask for per month.
- As anyone, I tap a date on the Home calendar and the day panel opens in view with everything on that day: status (present, on leave, WFH, missed punch…), sessions and hours, leave/WFH, attendance fix, expenses and birthdays (decision-log #20).

**M2 Leave**
- As HR, I set leave types and yearly balances. New joiners automatically get a prorated balance.
- As HR, I remove a leave type nobody should use any more; past requests keep their history (decision-log #25).
- As HR, I set up **earned leave**: X days per N days worked, up to M a year (default 1 per 30, max 12). As an employee, my earned balance grows as I work and the Leave screen shows how close I am to the next day (decision-log #25).
- As an employee, I apply for a full or half day with a reason and see my balance before I submit.
- As a manager, I approve or reject with a comment.
- As an employee, I see the status and history of my requests and get notified when the status changes.
- As a manager, I see a team leave calendar.
- As anyone, Home shows a **pending approvals banner** for my role: an employee sees their own open requests; a manager also sees what's waiting for their decision; HR sees what's waiting for HR (including attendance fixes, claims to pay and requests still waiting on managers); the super-admin account sees only what's waiting (decision-log #20, #24).

**M3 WFH**
- As an employee, I request WFH for one or more dates with a reason.
- As a manager, I approve or reject it.
- As HR, I set how many WFH days a month each employee gets.
- As a manager, I see who is in the office, WFH or on leave today.
- As anyone, I tap **Company today** on Home to see who is in the office, WFH, on leave or not checked in (everyone, or just my team), and every linked person carries a status dot with a legend (decision-log #21, #23).

**M5 Expenses (built once P0 was green)**
- As an employee, I claim an expense with category, amount, date, what it was for and a receipt photo or PDF, and follow it Submitted → Approved → Paid (or Rejected with the reason).
- As a manager, I approve or reject my reports' claims, with the same routing as leave.
- As HR, I see all claims filtered by month and status, export them to CSV and mark approved ones paid.

**Salary and payslips (built by the PE, decision-log #36)**
- As HR, I keep each person's salary and upload their payslips in the Admin console.
- As an employee, I see my own salary and payslips from the 25th to the 5th of the month.

**M4 Badges (built once P0 was green)**
- As HR, I create badges in Admin → **Create Badges**.
- As a manager or HR, I give a badge with a citation from **Award badges**; as an employee I suggest one from **Nominate for badge** (decision-log #26); it shows on the person's profile and in the company-wide feed.
- As anyone, my badges from the half under review appear in my appraisal as evidence; a manager sees them when opening a report's appraisal (decision-log #22, #27).

**M8 Appraisal (built once P0 was green)**
- As HR, I schedule an appraisal cycle for a half of the financial year (H1 Apr–Sep, H2 Oct–Mar) with a review week or month; everyone is notified and sees it on their calendar. I can extend it, close it, and follow who has submitted (decision-log #27).
- As an employee, I write my self-review (1–5 and a few lines) in the window; I see my manager's rating once HR closes the cycle.
- As a manager, I review each direct report after their self-review, and I can read the appraisals of everyone below me. Nobody else can.

**1:1 meetings**
- As a manager, I ask a direct report for a 1:1 at a date and time; as an employee I can ask my manager. When the other person accepts, it's on both our calendars (decision-log #28).

**Notifications**
- As anyone, I only ever see my own notifications; birthday notices come from my own team (decision-log #29).
- As anyone, I can turn on pop-ups; tapping one opens the app on that item (decision-log #30).

**M7 Org (P1)**
- As anyone, I browse and search the reporting tree, and tapping a person opens their profile.

**M6 Policies (P1, built)**
- As HR (or HR exec, super-admin), I upload a PDF with title, category, summary and effective date. A new upload replaces the current version and keeps the old one.
- As an employee, I browse, search and filter policies by category, and read them in the app (or full screen).
- As HR, I withdraw a policy (hidden from employees, history kept) and can publish it again.
- Starter policies: Leave, Attendance and regularisation, Work from home, Expense reimbursement, Code of conduct, Employee handbook (`npm run policies:seed`). HR reviews them and uploads new versions as needed.

## 6. Rules and edge cases
**Approval routing**
- The approver is the direct manager. If the direct manager is on approved leave that day, anyone higher in the chain (`is_in_chain`) can approve. HR admin can always approve as a fallback.
- Someone with no manager (the founder) has their requests approved by HR admin.
- Nobody can approve their own request, including admins. This is enforced in the database.
- A rejection needs a comment. Approval deducts the balance; rejection and cancellation don't change it.
- Only pending requests can be cancelled.

**Leave and WFH days**
- Day count = weekdays only (Mon–Fri). A half day is 0.5 and is marked first half or second half.
- You can't submit a request that's bigger than your balance. The form shows "You have 1.5 days of Casual left".
- Overlapping requests are blocked, and the error names the existing request. Exception: half-day leave plus half-day WFH on the same date is allowed.
- Public holidays: there's no holiday calendar in v1, so employees just don't apply for leave on them.

**Attendance**
- Check-in is allowed only if distance to the office is ≤ radius **and** GPS accuracy is ≤ 100 m, or if there's approved WFH for today. The server checks this too, not only the phone.
- Check-out works from anywhere. You can have several sessions a day; the day's total is the sum of them.
- A session still open at 23:59 is closed as a **missed punch** worth 0 minutes and flagged for the manager. The employee fixes it with a regularisation.
- If location permission is denied, the app shows how to turn it on, and check-in stays disabled.
- Location (lat, long, accuracy) is stored only at check-in and check-out. Consent is recorded in `employees.location_consent_at`.
- **Auto check-out** (decision-log #34): while an office session is open **and the app is open**, the phone watches location. After 30 minutes outside every office it checks the person out at the time they left, tagged *Auto out*; the server re-checks first. WFH sessions are never auto-closed, and nothing is read while the app is closed.

**Regularisation**
- The employee picks a past date (up to 14 days back), enters the actual check-in and check-out times and a reason, and submits it. Managers aren't involved (decision-log #15).
- **Who decides (and can correct), by the person's role** (decision-log #16): HR → the **founder** or the super-admin; HR exec → HR or the super-admin; manager or employee → HR, an HR exec or the super-admin. Everyone who can decide is notified. Nobody decides or corrects their own day.
- It covers a missed check-in, a missed check-out (missed punch), and checking in late because they forgot to tap on arrival.
- On approval, that day's sessions are replaced by one session with the given times, tagged **Regularised** (visible to the manager and HR). Rejection leaves the day unchanged.
- One pending regularisation per date. Today and future dates aren't allowed. A date with approved full-day leave isn't allowed.
- **Monthly cap:** HR sets how many regularisations one person can ask for per month (default 3; blank = no limit). Pending and approved requests count, by the month of the day being fixed. Over the cap: "You've used all 3 regularisations for December. Ask HR if this day still needs fixing."
- **HR correction:** from Attendance → Team attendance (a past date in the last 14 days) whoever may decide for that person (rule above) taps **Correct** on them, enters the times and a reason, and saves. The day is replaced the same way, the employee is notified, and the correction shows in their history as *By HR*. It doesn't count toward the employee's cap. A pending request for that day is closed. HR can't correct their own day, a day before the person joined, or a full-day leave day. The replaced sessions are kept in the audit log.

**Leave balances** (decision-log #17)
- Every active employee except the super-admin account gets a balance for each active leave type automatically: **Casual 12** and **Sick 10** a year by default. HR changes the numbers (or adds types) in Leave & WFH setup, and balances update at once; days already used never change.
- Balances are created when HR adds, edits, imports or reactivates someone, and when anyone opens Leave (covers new joiners and the new year).

**Earned leave** (decision-log #25)
- An earned leave type has a rule: **X days per N days worked**, capped at the type's yearly maximum. Default: **Earned, 1 day per 30 days worked, up to 12 a year**. Not prorated; it starts at 0 each year.
- A worked day is a date with a completed or corrected (regularised) session with minutes. Leave days, missed punches and 0-minute sessions don't count.
- The balance updates automatically after every check-out and regularisation, and whenever balances are recalculated.

**Removing a leave type** (decision-log #25)
- Refused while any request of that type is pending. With no request history the type is deleted; otherwise it's archived: hidden from forms and balances, past requests keep the name, unused balances are removed, and the name can be reused.

**Leave proration for new joiners** (HR rule, interview #5)
- Yearly balance ÷ 12 = monthly accrual. In the joining year, the joining month counts as a **full month if the joining date is on or before the 15th**, and **half a month if after the 15th**. Every later month in the year counts as full. Result rounded down to the nearest 0.5 day.
- Example (Casual 12/yr): joins 10 Jul → 6 months → **6 days**. Joins 20 Jul → 0.5 + 5 → **5.5 days**.

**WFH limit**
- HR sets the number of WFH days per employee per calendar month (one company-wide number). Pending and approved days count toward it. A request that goes over is blocked: "You have 1 WFH day left in December". A half day counts as 0.5.

## 7. Success metrics
**Friday (definition of done):** ≥10 employees from ≥2 teams installed; each has checked in by GPS; ≥1 leave or WFH request raised and approved end to end; real office location and reporting lines loaded.

**First month:**
| Metric | Target |
|---|---|
| Employees checking in on a workday (week 2+) | ≥ 80% |
| Leave/WFH requests made in the app instead of WhatsApp | 100% |
| Median time from request to decision | < 24 h |
| Missed punches as a share of attendance days | < 5% |

## 8. Assumptions and open questions
| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | Leave types and yearly quotas (Casual / Sick / Earned?) | HR | **Casual 12, Sick 10** a year; **Earned 1 per 30 days worked, max 12**. HR can change them (decision-log #17, #25) |
| 2 | Office coordinates and radius | HR / super-admin | Promised in interview; awaiting |
| 3 | Are there shifts or night work? | HR | Assumed none |
| 4 | Does WFH have a monthly limit? | HR | **Yes**, limited days. Awaiting the number |
| 5 | Which two teams onboard first on Friday? | Mentor | |
| 6 | Does proration apply to every leave type or only some (e.g. not Sick)? | HR | Assumed all fixed types; earned leave isn't prorated |
| 7 | How far back can someone regularise? | HR | **14 days**, with a monthly cap (decision-log #15) |
| 8 | Which email does each person sign in with until Venxr emails exist? | HR / PM | **Any registered email** (personal for now), with password; switch to Venxr emails or Google sign-in later (decision-log #33) |
