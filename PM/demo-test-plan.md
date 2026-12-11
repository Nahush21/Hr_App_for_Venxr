# Test the whole app with the demo data

How to test every module and every role **before Venxr email addresses exist**, using the demo org already in the database (`data/demo-employees.csv`). All demo accounts are Gmail aliases (`kalenahush+<name>@gmail.com`), so they need no real inbox. The app never sends email. When you're in the office, see [Moving to @venxr emails](#moving-to-venxr-emails) at the end.

Tick each box as you go; the AC ids link each check to [acceptance-criteria.md](acceptance-criteria.md). Ratings for what's built are in [brief-checklist.md](brief-checklist.md).

## The demo cast

Two teams (Engineering, Product), three management levels, and every role:

| Account (`kalenahush+…@gmail.com`) | Person | Role | Reports to | Use them to test |
|---|---|---|---|---|
| `+superadmin` | Super Admin | super-admin | — | Offices, feature flags, roles, founder mark |
| `+founder` | Aarav Mehta | manager (mark as **founder**) | — | Deciding HR's regularisations |
| `+hr` | Meera Iyer | HR admin | Aarav | Leave setup, policies, badges, appraisal cycles, paying claims |
| `+hrexec` | Tanvi Kale | HR admin → change to **HR exec** | Meera | HR exec rules |
| `+headeng` | Priya Kulkarni | manager | Aarav | Second-level manager (skip-level views, manager-on-leave routing) |
| `+lead` | Rohan Deshpande | manager | Priya | **Main manager** for most tests |
| `+dev` | Sneha Patil | employee | Rohan | **Main employee** for most tests |
| `+dev2` | Arjun Joshi | employee | Rohan | Second employee (privacy checks) |
| `+qa` | Kavya Nair | employee, joined 20 Jul 2026 | Rohan | Leave proration (half month) |
| `+devops` | Vikram Rao | employee | Priya | |
| `+headpm` | Neha Sharma | manager | Aarav | Second team's manager |
| `+pm1`, `+pm2` | Aditya, Isha | employee | Neha | Second team |
| `+apm` | Omkar Jadhav, joined 10 Jul 2026 | employee | Neha | Leave proration (full month) |
| `kalenahush@gmail.com` | Nahush Kale | employee | Rohan | You |

## 1. One-time setup (15 minutes)

1. **Passwords.** Anyone who hasn't signed in yet: `npm run passwords -- --new`. Anyone whose password you've forgotten: `npm run passwords -- kalenahush+dev@gmail.com kalenahush+lead@gmail.com …`. Both write `data/passwords-<time>.csv` (git-ignored). HR or the super-admin can also reset from a person's profile → **Reset password**.
2. **Feature flags** (as Super Admin): Admin → Feature flags → switch **all** on. Without this, everyone except the super-admin sees the modules as switched off.
3. **A test office at home** (as Super Admin, on your phone at home): Admin → Offices → **Add office** → *Use my current location* → name it **"TEST – home"**, radius 150 m. Delete it before go-live.
4. **Roles** (as Super Admin): Admin → Employees → Aarav → **Mark as founder** → Save. Tanvi → role **HR exec** → Save.
5. **Policies:** Documents should list the two real Venxr policies (Employee leave policy, Work from home (WFH) policy). If one is missing, ask HR for the PDF and publish it from Documents → New policy.
6. **Birthday test:** as Meera, edit Rohan → date of birth = today's date (any year).
7. **Pop-ups** (optional): the keys step from the README (`set_push_keys`).

**Several people at once:** on a laptop, use a separate **Chrome profile** per person (profile icon → Add). Incognito windows all share one session, so they only give you one extra person. Use your phone for anything with GPS or pop-ups.

## 2. Test scenarios

### A. Sign-in and access (AC-M0-01…04, AC-M2-15)
- [ ] Sneha signs in with a temporary password → must choose her own → Home shows "Sneha".
- [ ] A made-up email → "isn't registered".
- [ ] Sneha opens `/admin` in the address bar → sent back to Home; no Team section on Attendance.
- [ ] Super Admin: no Requests in the menu; Approvals and Admin are there.

### B. Attendance (AC-M1-01…09), on the phone at home
- [ ] Sneha → **Check in** → consent sheet → Allow → counter starts at 0:00 (inside "TEST – home").
- [ ] Walk 200+ m away (or use mobile data elsewhere) → Check in refused with the distance and a Request WFH link.
- [ ] **Check out** from anywhere → the day's total shows; check in again → the total keeps adding.
- [ ] Next day: yesterday's unclosed session shows as **Missed punch** with Regularise.

### C. Leave (AC-M2-01…14, AC-M2-21)
- [ ] Sneha: Requests → Leave → Casual, tomorrow, full day, reason → the day count and balance show before submit → Submit.
- [ ] Rohan: Home banner shows **Waiting for you** → Approve → Sneha is notified and her balance drops.
- [ ] Arjun applies a **half day**; Rohan **rejects** without a comment (refused), then with one (works).
- [ ] Sneha applies more days than she has → Submit disabled with the days left.
- [ ] With Casual at 12 a year: Kavya (joined 20 Jul) has **5.5**; Omkar (joined 10 Jul) has **6** (new-joiner proration).
- [ ] Meera: Admin → Leave & WFH setup → add a fixed type "Test leave" → everyone has it → remove it (bin) → gone.
- [ ] Sneha: Leave shows **Earned** with days worked; after a check-out the count goes up.

### D. Manager on leave (AC-M2-08)
- [ ] Rohan applies leave for **today**; Priya approves it. Then Sneha applies leave → **Priya** sees it in Approvals (Rohan is away). HR (Meera) sees it under **All**.

### E. WFH (AC-M3-01…07)
- [ ] Sneha requests WFH **today** → Rohan approves → Sneha checks in away from the test office → session tagged **WFH**.
- [ ] Meera sets WFH limit = 1 per month → Sneha's second WFH day this month is refused.
- [ ] Home → **Company today**: Sneha shows as WFH (lilac dot), others as not checked in.

### F. Regularisation (AC-M1-15…28)
- [ ] Sneha: Attendance → My history → a past day → Regularise → times + reason → **Meera and Tanvi** are notified; **Rohan isn't**.
- [ ] Meera approves → the day shows the new times, tagged Regularised.
- [ ] Meera regularises **her own** day → only **Aarav (founder)** and Super Admin can decide; Tanvi can't.
- [ ] Meera: Attendance → Team → a past date → **Correct** on Arjun → Arjun is notified.

### G. Team views (AC-M1-10, AC-M1-11, AC-M2-13)
- [ ] Rohan: Attendance → Team → any date → his 4 reports with status → **Export CSV** has only them.
- [ ] Priya sees Rohan's team too (indirect); Neha doesn't.
- [ ] Team leave calendar shows Sneha's approved leave.

### H. Expenses (AC-M5-01)
- [ ] Arjun: Expenses → claim with **Upload PDF** → Submit.
- [ ] Rohan approves → Meera: All claims → **Mark paid** with a reference → Arjun sees Paid.
- [ ] Meera: filter by month and status → **CSV**.

### I. Badges (AC-M4-01…04)
- [ ] Meera: Admin → **Create Badges** → "Team player".
- [ ] Rohan: **Award badges** → Sneha with a citation → shows in the feed and on Sneha's profile.
- [ ] Arjun: menu says **Nominate for badge** → nominates Sneha → Rohan approves.

### J. Policies (AC-M6-01…05)
- [ ] Sneha: Documents → search "leave" → opens the PDF (on an iPhone, check that every page shows).
- [ ] Meera: upload a new version → the old one is under Previous versions → **Withdraw** → Sneha no longer sees it.

### K. Org chart and people (AC-M7-01…04, AC-M3-08)
- [ ] Org chart → search "Sneha" → the tree opens to her → tap → profile with manager and status dot.
- [ ] Meera tries to make Aarav report to Sneha → refused (loop).

### L. 1:1 meetings (AC-M3-10…12)
- [ ] Rohan: menu → **1:1 meetings** → invite Sneha tomorrow 11:00, 30 min.
- [ ] Sneha: Home banner shows **1:1 invites** → Accept → it's on **both** Home calendars at 11:00.
- [ ] Sneha invites Rohan → Rohan declines with a note → Sneha is told.
- [ ] Arjun's 1:1 page doesn't show Rohan and Sneha's meeting; Arjun can't invite Neha.

### M. Appraisal (AC-M8-01…05)
- [ ] Meera: Appraisal → schedule **H2 FY 2026-27**, starting today, **A week** → everyone is notified; the week is shaded on calendars.
- [ ] Sneha: self-review (4, a few lines) → Rohan is notified.
- [ ] Rohan: Appraisal → Sneha → review (3 + feedback). Priya can read Sneha's appraisal; Arjun can't.
- [ ] Meera: **Progress** shows Sneha done, not what she wrote.
- [ ] Sneha doesn't see Rohan's rating yet → Meera **Close cycle** → Sneha sees 3/5 and the feedback.
- [ ] Before anyone submits, Meera edits the cycle → **Some departments** → only Engineering → Save. Neha's team (Product) is told nothing more and sees "not part of this cycle"; Sneha still can review. After Sneha's self-review, changing participants is refused.
- [ ] Meera renames rating 5 to "Stellar" → Sneha's and Rohan's rating buttons show it (AC-M8-06…07).
- [ ] **Afterwards, delete the test cycle** (see Cleanup); otherwise it blocks the real H2 cycle.

### N. Notifications and pop-ups (AC-M2-23…25)
- [ ] Rohan has a birthday today: Sneha, Arjun and Priya (his team) get the birthday notice; **Neha and Aditya don't**.
- [ ] Sneha's bell shows only her own notifications.
- [ ] Phone, as Sneha: Notifications → Pop-up notifications → Turn on → a test pop-up appears. Rohan approves something of hers → a pop-up appears with the app closed → tapping it opens that request.
- [ ] Sneha signs out → Rohan approves another → **no** pop-up on that phone.

### O. Photos, holidays, leaderboard, iPhone PDF (AC-M0-09, AC-M2-26…27, AC-M4-06, AC-M6-06)
- [ ] Sneha: My profile → **Add photo** → take one with the camera → it shows on her profile, the top bar and Rohan's approvals list. **Remove** → initials again.
- [ ] Meera: Admin → **Holidays** → add next Wednesday as "Test holiday" → it's shaded on everyone's Home calendar and listed on Leave.
- [ ] Sneha applies leave Monday–Friday of that week → preview and request say **4 days**. A request for only that Wednesday is refused.
- [ ] Meera removes the test holiday (bin icon).
- [ ] Badges → **Leaderboard** shows this month's places; the arrow goes to last month.
- [ ] On an iPhone: Documents → a policy → **Open full PDF** → every page shows.

## 3. Cleanup before real employees

1. Delete the **"TEST – home"** office (Super Admin → Offices) and any test holidays (Admin → Holidays).
2. Delete the test appraisal cycle (Supabase → SQL editor; it removes its reviews and notifications too):
   `delete from public.appraisal_cycles where fy_start = 2026 and half = 'H2';`
3. Set the WFH limit, leave types and regularisation limit to HR's real numbers.
4. Take a backup: `npm run backup`.

## Moving to @venxr emails

**If the demo people are the real people** (same names, only the email changes), move them without losing passwords, history or roles:
1. `npm run emails:switch -- --template` writes `data/email-switch.csv` with everyone's current email.
2. Fill in `new_email` for each person (leave blank to skip).
3. `npm run emails:switch -- data/email-switch.csv --dry-run` checks the file and changes nothing.
4. `npm run emails:switch -- data/email-switch.csv` switches. Everyone signs in with the new email and the **same password**.

Don't edit the email only in Admin → Employees: the sign-in keeps the old address, and the person is locked out.

**If the real employees are different people:** import the real CSV (Admin → Employees → Import, or `npm run import:employees`), run `npm run passwords -- --new`, and **deactivate** the demo people (Admin → Employees → open → Deactivate). Their test requests stay in history but they disappear from lists, approvals and Company today.
