# Venxr People — Product Requirements (v1)

| | |
|---|---|
| Owner | Nahush (PM) |
| Status | Draft v1, Thu 10 Dec 2026 |
| Go-live | Fri 11 Dec 2026, 2:00 PM IST |
| Designs | Figma: _link_ |
| Related | [Acceptance criteria](acceptance-criteria.md) · [Decision log](decision-log.md) · [Testing](../TESTING.md) |

## 1. Problem
Venxr runs HR on spreadsheets, WhatsApp messages and memory. Attendance isn't recorded in one place. Leave and WFH requests get lost in chats, and nobody can see balances. Managers can't tell at a glance who is in the office. HR rebuilds the same answers by hand every month.

**Goal for Friday:** one installed app that every employee opens daily to check in, and that replaces WhatsApp for leave and WFH. We are building a small app that works, not a large app that half-works.

## 2. What we heard (interviews)
> _Fill in from the interview notes: who (role, team) and their top quotes/pains._

| # | Person (role) | Biggest pain today | What would make them use it daily |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | HR | | |

**Themes:** _e.g. "I don't know my leave balance", "approvals get buried in WhatsApp", "HR chases attendance at month end"._

## 3. Users
| Persona | Role in app | Daily job in the app |
|---|---|---|
| Employee | `employee` | Check in/out, apply leave/WFH, see status and balance |
| Manager (Team Lead → Dept Head → Business Head) | `manager` | Approve requests of direct and indirect reports, see who's in today, export attendance |
| HR | `admin` | Load employees and reporting lines, set leave balances, fallback approver, company-wide view |
| Founder / IT | `super_admin` | Set office geofence, assign roles |

The access matrix follows brief §3, with the changes in §6.

## 4. Scope
**Rule:** a feature ships only if it works end to end on a real phone for every role that touches it.

| Pri | Module | Ships Friday? | Why |
|---|---|---|---|
| P0 | M0 Login, roles, profiles | ✅ (built) | Everything depends on knowing who the user is and who they report to |
| P0 | M1 GPS attendance | ✅ must-haves | The daily habit and part of the definition of done |
| P0 | M2 Leave + approval + in-app notifications | ✅ must-haves | Part of the definition of done; replaces WhatsApp |
| P0 | M3 WFH | ✅ must-haves | Part of the definition of done; unlocks remote check-in; reuses M2's request engine |
| P1 | M7 Org hierarchy | ✅ as a simple reporting tree | The data already exists, so it's cheap, and it makes the approval routing visible |
| P1 | M6 Policy centre | Only if P0 is green by Fri 10:00 | Low risk; gives the leave/WFH policy a home |
| P2 | M4 Badges, M5 Expenses, M8 Appraisal, M9 Goals | ❌ design only | Not daily or not needed Friday. Expenses add receipts, a finance step and a paid workflow, which is too much to test well |

### Explicitly out (with reason)
| Item | Why it's out |
|---|---|
| Auto check-out, mock-GPS detection | Needs background location, which isn't reliable in a PWA |
| Regularisation of missed punches | Missed punches are flagged instead; fix in v2 |
| Multi-level approval for long leaves | One approver keeps the flow simple; skip-level covers absence |
| Holiday calendar, carry-forward, encashment | Year 1 has no carry-forward to compute; holidays are handled by policy |
| WFH monthly limit, recurring WFH | Policy hasn't been confirmed by HR |
| Push notifications | In-app list + badge count is enough for v1; push on iOS PWA is fragile |
| Cancelling an approved request | Needs balance reversal plus manager notification; v2 |
| Shifts that cross midnight | Venxr works day shifts (assumption, HR to confirm) |

## 5. User stories
Full Given/When/Then criteria are in [acceptance-criteria.md](acceptance-criteria.md).

**M0 Login & profiles (built)**
- As an employee, I sign in with my Venxr email and a code, so no password is needed.
- As anyone, I see my profile: name, photo, designation, department, manager, joining date.
- As HR, I bulk-load employees from a CSV.

**M1 Attendance**
- As an employee in the office, I check in with one tap and see my minutes worked live.
- As an employee, I check out from anywhere.
- As an employee with approved WFH today, I check in from anywhere.
- As a manager, I see my team's attendance for any date and export it to CSV.
- As an employee, I'm asked for location consent once, and location is read only when I tap.
- As a super-admin, I set the office location and radius.

**M2 Leave**
- As HR, I set leave types and yearly balances.
- As an employee, I apply for a full or half day with a reason and see my balance before I submit.
- As a manager, I approve or reject with a comment.
- As an employee, I see the status and history of my requests and get notified when the status changes.
- As a manager, I see a team leave calendar.

**M3 WFH**
- As an employee, I request WFH for one or more dates with a reason.
- As a manager, I approve or reject it.
- As a manager, I see who is in the office, WFH or on leave today.

**M7 Org (P1)**
- As anyone, I browse and search the reporting tree, and tapping a person opens their profile.

**M6 Policies (P1, conditional)**
- As HR, I upload a PDF with title, category and effective date. A new upload replaces the current version and keeps the old one.
- As an employee, I browse, search and read policies in the app.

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
- A session still open at 23:59 is closed as a **missed punch** worth 0 minutes and flagged for the manager.
- If location permission is denied, the app shows how to turn it on, and check-in stays disabled.
- Location (lat, long, accuracy) is stored only at check-in and check-out. Consent is recorded in `employees.location_consent_at`.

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
| 1 | Leave types and yearly balances (Casual / Sick / Earned?) | HR | |
| 2 | Office coordinates and a sensible radius (default 150 m) | Super-admin | |
| 3 | Are there shifts or night work? | HR | Assumed none |
| 4 | Does WFH have a monthly limit? | HR | Out of scope for v1 |
| 5 | Which two teams onboard first on Friday? | Mentor | |
