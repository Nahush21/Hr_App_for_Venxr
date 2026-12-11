# User flows

How each of the four roles moves through the app, step by step, including what happens when things go wrong.
Screens have ids (`S-xx`) that match the Figma frame names. Flows reference the [acceptance criteria](acceptance-criteria.md). Scope follows the [PRD](PRD.md): P0 = M0–M3, P1 = M7 + M6 (built, decision-log #19).

**Tap budget** (design rule, PRD §4): from opening the app, check-in ≤ 2 taps, approving a request ≤ 3 taps, applying leave ≤ 5 fields.

---

## 1. Navigation map

Bottom nav (every role): **Home · Attendance · Requests** (decision-log #35, `src/components/bottom-nav.tsx`). Requests holds Leave, WFH and Expenses. Everything else is in the **menu** (`src/components/sidebar.tsx`), shown by role: Documents, Org chart, Appraisal, 1:1 meetings, Badges (*Award badges* or *Nominate for badge*), People directory, Approvals (approvers), Admin (HR, super-admin), Notifications.
Managers, HR and the super-admin see a **Team** section at the bottom of Attendance (decision-log #18). Every tab's top right shows **Notifications, then Profile**. Roles are checked on the server as well as hidden in the UI.

```mermaid
flowchart TD
  Login[S-01 Sign in: email + password] --> Code[S-02 Set your own password, first time] --> Home[S-03 Home]
  Home --> Att[S-10 Attendance]
  Home --> Req[S-20 Requests]
  Req --> Exp[S-25 Expenses]
  Home --> Today[S-44 Company today]
  Home --> Menu[Menu]
  Menu --> Docs[S-64 Documents]
  Menu --> Org[S-41 Org chart]
  Menu --> Appr[S-43 Appraisal]
  Menu --> OneOne[S-45 1:1 meetings]
  Menu --> Badges[S-46 Badges]
  Menu --> People[S-40 People directory]
  Menu -->|approvers| Approvals[S-31 Approvals]
  Menu -->|HR, super-admin| Admin[S-60 Admin]
  Home -->|top right| Notif[S-04 Notifications]
  Home -->|top right| Me[S-50 Me / profile]
  Att -->|manager, HR| Team[S-30 Team section of Attendance]
  Team --> TeamAtt[S-33 Team attendance]
  Team --> Cal[S-34 Team leave calendar]
```

## 2. Screen inventory

| ID | Screen | Who | Status | AC |
|---|---|---|---|---|
| S-01 | Sign in: email | all | ✅ built | M0-01, M0-02 |
| S-02 | Set your own password (first sign-in with HR's temporary password) | all | ✅ built | M0-01 |
| S-03 | Home: today card, pending banner per role (incl. 1:1 invites and reviews due), Company today card, leave balance, month calendar with 1:1s and the appraisal window (tap a date → day panel in view) | all | ✅ built | M1-01, M2-10, M2-18, M2-19, M3-09, M3-11, M8-02 |
| S-04 | Notifications: my own only, filters (incl. Appraisal & 1:1s), **Pop-up notifications** on/off for this device | all | ✅ built | M2-09, M2-10, M2-23, M2-24, M2-25 |
| S-05 | Pop-up (system notification) → tap → `/n/<id>` marks it read → the detail page | all | ✅ built | M2-24 |
| S-10 | Attendance: idle / checked in / done for the day | all | ✅ built | M1-01, M1-06, M1-07 |
| S-11 | Location consent sheet (first time) | all | ✅ built | M1-04 |
| S-12 | Check-in refused: outside fence / low accuracy / permission denied | all | ✅ built | M1-02, M1-03, M1-05 |
| S-13 | My attendance history (last 30 days) | all | ✅ built | M1-06, M1-08 |
| S-20 | Requests: balances + my requests | all | ✅ built | M2-02, M2-11 |
| S-21 | Apply leave form | all | ✅ built | M2-03, M2-04, M2-05 |
| S-22 | Request WFH form | all | ✅ built | M3-01 |
| S-23 | Request detail: status timeline, approver, comment, cancel | all | ✅ built | M2-11, M2-12 |
| S-24 | Regularise a day: date, actual in/out times, reason | all | ✅ built | M1-15, M1-16 |
| S-30 | Team section of Attendance (was My team): direct + indirect reports | manager, HR | ✅ built | M1-10 |
| S-31 | Approvals list (pending first) | manager, HR | ✅ built | M2-06, M2-08 |
| S-32 | Approval detail: approve / reject with comment | manager, HR | ✅ built | M2-06, M3-02 |
| S-33 | Team attendance: date picker, status list, Export CSV | manager, HR | ✅ built | M1-10, M1-11, M3-05 |
| S-34 | Team leave calendar (month) | manager, HR | ✅ built | M2-13 |
| S-40 | People directory + search, presence dots + legend | all | ✅ built | M0-04, M3-08 |
| S-41 | Org tree (P1), presence dots + legend | all | ✅ built | M7-01 – M7-03, M3-08 |
| S-42 | Profile: today's status, badges (all), direct reports with dots | all | ✅ built | M0-04, M3-08, M4-03 |
| S-44 | Company today: everyone / my team by status today, with dots and legend | all | ✅ built | M3-08, M3-09 |
| S-43 | Appraisal: cycle card (half, window, status), my appraisal (self-review → manager review → result), my team with status, a report's appraisal (manager review form), badge evidence for the half; HR: schedule / change dates / close / cancel, progress (who submitted) | all | ✅ built | M8-01 – M8-05, M4-04 |
| S-45 | 1:1 meetings: schedule (with, date, time IST, length, agenda, Teams link), Join on Teams, add / change link, waiting for my answer (accept / decline + note), upcoming (cancel), last 30 days | managers and their direct reports | ✅ built | M3-10 – M3-13 |
| S-50 | Me: my profile, sign out; HR/super-admin get one link to the Admin console | all | ✅ built | M0-04, M0-06 |
| S-60 | Admin console: headcounts, roles, offices, employees, salaries, leave setup, policies, Create Badges, feature flags | HR, super-admin | ✅ built | M0-06 |
| S-61 | Offices: list + geofence editor (several offices) | super-admin | ✅ built | M1-13, M1-18 |
| S-62 | Leave & WFH setup: fixed and earned leave types, remove a type, WFH and regularisation limits | HR | ✅ built | M2-01, M2-14, M2-20, M2-21, M3-07 |
| S-63 | Employees: add, edit manager / role, deactivate, CSV import; Reset password on a profile | HR | ✅ built | M0-05, M0-07, M7-04 |
| S-64 | Documents: policy list, search, category filter, reader with previous versions; publish / new version / withdraw by HR | all; publish by HR, HR exec, super-admin | ✅ built | M6-01 – M6-05 |
| S-25 | Expenses (in Requests): my claims with status, + New claim | all except super-admin | ✅ built | M5-02, M5-05 |
| S-26 | New claim: category, amount, date, description, receipt (Take photo / From gallery / Upload PDF) | all except super-admin | ✅ built | M5-01, M5-02 |
| S-27 | Claim detail: tracker Submitted → Approved → Paid / Rejected, receipt, approve / reject / cancel / mark paid by role | all | ✅ built | M5-03, M5-05 |
| S-35 | All claims: filter by month and status, Export CSV, Mark paid | HR, super-admin | ✅ built | M5-04 |
| S-46 | Badges: company feed, Award badges (managers, HR) or Nominate for badge (employees), nominations to decide | all | ✅ built | M4-01 – M4-05 |
| S-65 | Salaries and payslips (Admin console and own profile) | HR, super-admin; own only, 25th–5th | ✅ built | M0-08 |

---

## 3. Employee flows

### F-E1 First day: install and sign in (one time)
1. Opens the link from the how-to-start guide / WhatsApp on their phone.
2. **Android:** Chrome shows *Install app* → tap. **iPhone:** Safari → Share → *Add to Home Screen*.
3. Opens the Venxr icon → **S-01** → **Continue with Google** → picks their `@venxr.tech` account → **Home (S-03)**. Works even if HR hasn't added them yet: they start as an Employee with no manager, and HR completes the profile (decision-log #42, #46).
4. *Without a `@venxr.tech` account:* **S-01** enters the email HR registered and the temporary password HR sent privately → **Sign in** → **S-02** chooses their own password (8+ characters) → **Home (S-03)** (decision-log #33).

| What goes wrong | What the user sees |
|---|---|
| Google account outside `@venxr.tech` | "Only @venxr.tech Google accounts can sign in." Signed out again |
| Deactivated by HR (Google), or password email not in HR list | "This email isn't registered with Venxr People. Ask HR to add you." |
| Wrong password | "Email or password is incorrect. Forgot it? Ask HR to reset your password." |
| Weak new password | Says what's wrong (too short, contains the email name…) |
| Opened in an in-app browser (WhatsApp/Gmail) | Guide says: open in Chrome/Safari first, then install |

### F-E2 Daily check-in (the most important flow; 2 taps)
```mermaid
flowchart TD
  A[Open app → Home S-03] --> B[Tap Check in]
  B --> C{Consent given before?}
  C -- No --> D[S-11 Consent sheet] -->|Allow| E
  D -->|Not now| X[Back to Home, nothing saved]
  C -- Yes --> E{Browser location permission}
  E -- Denied --> P[S-12 How to enable location<br/>Check-in disabled]
  E -- Allowed --> F{Accuracy ≤ 100 m?}
  F -- No --> Q[S-12 Move near a window and retry]
  F -- Yes --> G{Inside office radius?}
  G -- Yes --> OK[Session starts, counter 0:00 ticking<br/>chip: In office]
  G -- No --> H{Approved WFH today?}
  H -- Yes --> OKW[Session starts, chip: WFH]
  H -- No --> R[S-12 You're 1.2 km from Venxr Pune office<br/>link: Request WFH]
```
- The check-in button is on Home, so the employee doesn't have to open Attendance first.
- The server repeats the fence and WFH check, so a hacked phone can't get around it (AC-M1-02).
- The location is read **once**, at the tap, and never at any other time (decision-log #40).

### F-E3 Check-out (1 tap)
Home or Attendance → **Check out** (works anywhere) → session closes → card shows today's total, e.g. `7:42`.
- Back in the office after lunch? **Check in** again starts a new session, and the day total keeps adding (AC-M1-07).
- There's no automatic check-out (removed after UAT, decision-log #40).
- Forgot to check out (app closed) → at 23:59 the session closes as **Missed punch**, worth 0 minutes, and is shown in amber on the employee's history and the manager's view, with a **Regularise** link (AC-M1-08). The next morning check-in works normally. The employee fixes the day with F-E8.

### F-E4 Apply leave (≤ 5 fields)
1. Home quick action **Apply leave** (or Requests → **+ Leave**) → **S-21**.
2. Fields: **Type** (shows balance, e.g. "Casual · 6 left") → **From / To** → **Full day / Half day** (half → *First half / Second half*) → **Reason**.
3. A live summary under the form: "3 working days · Casual balance after approval: 3".
4. **Submit** → request is **Pending** → manager is notified → back to **S-20** with the new request on top.

| What goes wrong | What the user sees |
|---|---|
| More days than the balance | Submit disabled; "You have 1.5 days of Casual left" |
| Overlaps an existing request | "You already have leave on 14 Dec (pending). Cancel it first or pick other dates." |
| Range is only weekend days | "These dates are weekends. Nothing to apply for." |
| Full-day leave on a day with approved WFH | "You have WFH approved on 14 Dec." (half + half is allowed) |
| Manager is on leave | Nothing changes for the employee; routing goes up the chain (F-M1) |
| No manager (founder) | Request goes to HR automatically |

### F-E5 Request WFH
Home quick action **Request WFH** (or the link on the "outside the fence" screen) → **S-22** → pick dates (a range, or tap individual days on a calendar) → **Full / Half** → **Reason** → **Submit** → Pending.
Same overlap rules as leave, and no balance, but the monthly WFH limit applies. Once approved, remote check-in works on those dates only (AC-M3-03).

### F-E6 Track a request
Notification (unread count on Home bell) → **S-04** → tap → **S-23 Request detail**: status timeline *Submitted → Approved/Rejected* with who and when, and the manager's comment.
- **Pending** → *Cancel request* (asks to confirm) → Cancelled, and the manager's pending item disappears.
- **Approved** → no cancel in v1. The screen says "Ask your manager or HR to change approved leave."

### F-E7 Find a colleague
**People (S-40)** → search by name → **Profile (S-42)**: designation, department, manager (tappable), reports. P1: the **Org** toggle switches the same tab to the tree (S-41).

### F-E8 Regularise a day (missed or late punch)
HR called this essential in the interview (decision-log #7).
1. Entry points: the **Regularise** link on an amber *Missed punch* day, or Attendance → **My history (S-13)** → any day in the last 14 → **Regularise**. The card shows how many of this month's regularisations are used (e.g. "1 of 3 used for December").
2. **S-24**: date (pre-filled) → **Actual check-in** time → **Actual check-out** time → **Reason** (e.g. "Forgot to check out", "Phone was dead at arrival") → **Submit**.
3. Pending → whoever decides for my role is notified (F-H6) → the day shows **Fix pending**; on approval it shows the corrected times and minutes with a **Regularised** tag (or **Fix rejected**, with the reason in the notification and in *Recent fix requests*). Managers aren't involved (decision-log #15).

| What goes wrong | What the user sees |
|---|---|
| Today or a future date | "You can only regularise past days. For today, check in now." |
| More than 14 days ago | "You can regularise only the last 14 days. Ask HR to correct older days." |
| Monthly limit used for that month | "You've used all 3 regularisations for December. Ask HR if this day still needs fixing." |
| Check-out is before check-in | "Check-out must be after check-in." |
| Approved full-day leave that day | "You were on leave on 14 Dec." |
| A regularisation for that date is already pending | "You already have a pending regularisation for 14 Dec." |

### F-E10 Claim an expense (M5)
**Requests → Expenses (S-25) → New claim (S-26)**: category (Travel, Client meeting, Internet / phone, Other…), amount ₹, date, what it was for, receipt (**Take photo**, **From gallery** or **Upload PDF**, up to 5 MB) → **Submit**. The approver is notified. **S-27** shows *Submitted → Approved → Paid*; it can be cancelled while still Submitted.

| What goes wrong | What the user sees |
|---|---|
| Date in the future, or more than 90 days back | Refused with the reason |
| No receipt or no description | "Attach the receipt photo." / "Say what the expense was for." |
| Over ₹2,00,000 | "Claims over ₹2,00,000 need HR directly." |
| Rejected | Notified, with the approver's reason on S-27 |

### F-E11 Nominate a colleague for a badge (M4)
**Menu → Nominate for badge (S-46)** → colleague → badge → a line on what they did → **Nominate**. It isn't public: their manager and HR are notified, and a manager, HR or the super-admin awards or declines it (AC-M4-05). You can't nominate yourself.

---

## 4. Manager flows

### F-M1 Approve or reject (≤ 3 taps)
```mermaid
flowchart LR
  H[Home: pending banner, Waiting for you 3] --> L[S-31 Approvals list]
  L --> D[S-32 Detail]
  D -->|Approve| A[Approved → balance deducted → employee notified]
  D -->|Reject + comment required| R[Rejected → employee notified]
```
- **S-32 shows what's needed to decide:** who, type, dates, day count, reason, the employee's remaining balance, and **who else in the team is off or WFH those days**.
- **Who sees the request:** the direct manager. If the direct manager is on approved leave that day, managers higher up the chain see it too. HR always sees everything as a fallback (decision-log #3).
- **Already decided:** if someone else in the chain decided first, the detail screen shows "Already approved by Priya at 10:42", and the buttons are gone.
- A manager's own requests go to *their* manager. They never appear in their own Approvals list.

### F-M5 Approve a regularisation (moved to HR, see F-H6)
Since decision-log #15, managers don't see or decide regularisations.

### F-M2 Who's in today
**Home → Company today** (S-44) shows counts and faces for everyone, or **My team** (everyone below the manager), and every linked person carries a status dot with a "Today:" legend (AC-M3-08, AC-M3-09). For the detail: **Attendance → Team attendance** (S-30) → *Today*: counts **In office · WFH · On leave · Not checked in**. Tap a count to see the names. Includes direct and indirect reports (AC-M3-05).

### F-M7 1:1 meetings (decision-log #28)
**Menu → 1:1 meetings (S-45)** → **Schedule a 1:1**: pick a direct report (or, as an employee, my manager), date, time, length, agenda → **Send invite**. They're notified (and get a pop-up if on) → they **Accept** or **Decline** with a note → I'm notified. Accepted 1:1s appear on both Home calendars with the time; tapping one in the day panel opens it. Either person can **Cancel** before the start. **Teams link** (decision-log #41): paste it when scheduling, or tap **Add Teams link** later (either person). Once there, both see **Join on Teams** on the 1:1 and in the calendar day panel.

### F-M6 Appraisal review (decision-log #27)
Notification "X sent their self-review" → **Appraisal (S-43)** opens on that person → read their self-review and badge evidence → pick 1–5, write feedback → **Submit review** (final). The employee sees it once HR closes the cycle.

### F-M8 Approve an expense claim (M5)
Home banner (*expense claims waiting for you*) or **Approvals** → claim (S-27): amount, category, date, description, receipt → **Approve**, or **Reject** with a reason. Same routing as leave: the direct manager, the next one up if they're on leave today, HR always; never your own (AC-M5-03).

### F-M3 Team attendance for any date + export
**S-33** → date picker (defaults to today) → list: name, first check-in, last check-out, minutes, status chip (Missed punch is amber) → **Export CSV** → the file downloads with only this manager's reports (AC-M1-11).

### F-M4 Team leave calendar
**S-34** → month view. Each day shows avatars or initials of reports on approved leave, plus a lighter mark for WFH. Tap a day to see the list. Used before approving, to avoid everyone being off at once.

---

## 5. HR (admin) flows

### F-H1 Load or update employees
v1: HR updates the sheet → PE/HR runs `npm run import:employees -- file.csv --dry-run`, then the real import. The whole file is refused on any error, with the row number (AC-M0-05).
**S-63** (in-app edit) covers one-off changes: change manager, change role (not super-admin), deactivate someone who has left. A reporting loop is refused (AC-M7-04).

### F-H2 Set leave & WFH policy (one time, before go-live)
**S-62** starts with **Casual 12** and **Sick 10** a year (decision-log #17) → change a number or add a type → **Save** → everyone's balance updates at once → **WFH days per month** → **Save**.
- People who joined before this year get the full quota.
- People who joined this year get a **prorated** balance: the joining month counts as full if they joined on or before the 15th, half if after (AC-M2-14). The screen shows an example so HR can check it: "Joined 20 Jul → Casual 5.5 of 12".
- Changing a number later applies to everyone. Per-person overrides are out of scope for v1.
- **Earned leave:** **Add** → *Earned by days worked* → name, earn X days per N days worked, max per year → **Add**. Balances start at 0 and grow after each check-out (AC-M2-21). Employees see their progress on Leave (AC-M2-22).
- **Remove:** the bin icon on a type → confirm. Refused while requests of that type are pending; otherwise past requests keep the name and nobody can apply for it again (AC-M2-20).

### F-H3 Fallback approvals
The Home banner shows HR how many requests are **waiting on managers**; tapping it opens HR's **Approvals** list (S-31) on *All*. The list has a filter *Mine / All*. *All* shows every pending request in the company, with how long it has waited. HR acts when a manager is unavailable. Same S-32 rules; HR can't approve their own request.

### F-H4 Company attendance export
Same as F-M3, but the list covers everyone and has a department filter. Used for month-end payroll.

### F-H6 Regularisations: approve, correct, set the limit (decision-log #15)
- **Who decides** (decision-log #16), by the person's role: HR → the **founder** or the super-admin; HR exec → HR or the super-admin; manager or employee → HR, an HR exec or the super-admin. Nobody does their own.
- **Approve:** the request lands in **Approvals** (S-31, *For me*) of everyone who may decide it, labelled *Regularisation*. **S-32** shows the requested times and reason → **Approve**, or **Reject** with a comment. Approval replaces the day's record with one session tagged *Regularised*. The founder gets an Approvals entry in the menu even if their role has none.
- **Correct directly:** **Attendance → Team attendance** → pick a date in the last 14 days → **Correct** on a person (shown only for people you may decide for) → the screen shows what was recorded that day (and any pending request from them, with a link to approve it instead) → enter check-in, check-out and a reason → **Save correction**. The person is notified ("Meera corrected your attendance on Mon, 7 Dec"), and the request shows *By HR* in their history. Not available for your own day, today, days before the person joined, or full-day leave.
- **Limit:** **Admin → Leave & WFH setup → Regularisation limit**: requests per person per month (default 3, blank = no limit). HR's own corrections don't count toward it.

### F-H5 Publish a policy (built, decision-log #19)
**Documents (S-64)** → **Publish policy** → title + category + summary + effective date + PDF → appears for everyone. On a policy's page, **Upload a new version** makes the new file current, and the old one moves to *Previous versions*. **Withdraw policy** hides it from employees and keeps its history.

### F-H8 Run an appraisal cycle (decision-log #27)
**Appraisal (S-43)** → **Schedule a cycle**: pick the half (H1 Apr–Sep / H2 Oct–Mar of a financial year), the start date, **A week** or **A month** (or any end within 31 days), optional note → **Schedule cycle**. Everyone in it is notified and the window is shaded on their calendar. During the window: **Progress** shows who has submitted (not what). **Save dates** extends the window; **Close cycle** ends it and releases results; **Cancel cycle** only while nobody has submitted.

### F-E9 Self-review and pop-ups
**Employee:** notification "Appraisal … reviews run …" → **Appraisal** → rate 1–5 and write a few lines → **Submit self-review** (final). **Pop-ups:** **Notifications → Pop-up notifications → Turn on** → allow in the browser → a test pop-up appears. From then on, tapping any pop-up opens the app on its detail. Signing out stops pop-ups on that device.

### F-H7 Badges and appraisal evidence (decision-log #22)
**Admin → Create Badges** → name, icon, what it's for. Managers and HR give badges from **Award badges**; employees suggest one from **Nominate for badge**; each award shows on the person's profile and in the company feed. Managers and HR also see open **nominations** on Badges and award or decline them (F-E11). **Appraisal (S-43)** shows badges from the half under review as evidence: mine, or a report's when a manager opens their appraisal.

### F-H9 Pay expense claims and export (M5)
Home banner (*approved claims to pay*) or **Requests → Expenses → All claims (S-35)** (the super-admin lands there directly) → filter by month and status → **Mark paid** on an approved claim (the claimant is notified) → **Export CSV** for finance. Only approved claims can be paid, and someone else pays HR's own (AC-M5-04).

### F-H10 Salary and payslips (decision-log #36)
**Admin console → Salaries** → person → record salary, upload a payslip. The employee sees their own from the 25th to the 5th of the month (AC-M0-08).

---

## 6. Super-admin flows

### F-S1 Set an office geofence (one time per office, while there)
**Admin → S-61** → **+ Add office** (or tap an existing one to edit) → **Use my current location** (or drag the pin) → name "Venxr Pune" → radius (default 150 m; slider 25–5000 m) → **Save**. The screen shows the circle on a map so the size makes sense.
Check: walk to the edge of the building and try check-in on two phones. Make the radius bigger if people at desks are refused.

### F-S2 Assign roles and edit anything
**S-63** → person → role. Only a super-admin can grant super-admin, HR admin or **HR exec** (enforced by the `guard_employee_write` trigger). On the same screen, **Mark as founder** sets the one founder (decision-log #16).
A super-admin has every HR right as well (interview: "super admin can edit everything"), so all F-H flows work for them too. It's an account, not a person: no Requests tab, no leave balance, and it can't apply for leave, WFH, regularisation or expenses; it approves or rejects them (decision-log #17).

---

## 7. Request lifecycle (leave, WFH and regularisation)
```mermaid
stateDiagram-v2
  [*] --> Pending: employee submits
  Pending --> Approved: approver
  Pending --> Rejected: approver, comment required
  Pending --> Cancelled: employee
  Approved --> [*]
  Rejected --> [*]
  Cancelled --> [*]
```
Every arrow sends a notification: to the approver on submit, and to the employee on approve or reject. On **Pending → Approved**, leave deducts the balance, WFH unlocks remote check-in, and regularisation rewrites that day's attendance.

**Who the approver is:** for leave, WFH and expenses, the direct manager, the next manager up if they're on leave today, and HR always (F-M1). For regularisation, it depends on the person's role, never their manager (F-H6). **Expenses** have one more step after Approved: **Paid**, set by HR (F-H9).

---

## 8. Tap-count check
| Daily action | Path | Taps | Budget |
|---|---|---|---|
| Check in | Open app → Check in | 1 (2 the first time, with consent) | ≤ 2 ✅ |
| Check out | Open app → Check out | 1 | ≤ 2 ✅ |
| Approve | Home pending card → request → Approve | 3 | ≤ 3 ✅ |
| Apply leave | Quick action → 4–5 fields → Submit | 5 fields | ≤ 5 ✅ |
| Who's in today | Home → Company today | 1 | — |
| Fix a missed punch | Missed-punch link → 2 times + reason → Submit | 3 fields | ≤ 5 ✅ |

---

## 9. Gaps found in the current build (for the PE)
All five gaps found on Thu 10 Dec are fixed: the dead Badges and Org tiles are gone (Badges and the org tree are built), team views and approvals cover direct **and** indirect reports, the bell with an unread count is on every tab, and Home has a pending banner for every role (decision-log #18, #20). Open items against the brief are tracked in [brief-checklist.md](brief-checklist.md).
