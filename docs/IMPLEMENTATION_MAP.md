# Feature implementation map

Source of truth for **what** is built: [PRD](../PM/PRD.md), [acceptance criteria](../PM/acceptance-criteria.md), [decision log](../PM/decision-log.md).
This map covers **in what order, how each slice is proved, and when it's cut**. How to run the tests: [TESTING.md](TESTING.md).

## The rules

1. **We don't build every module.** Only the scope in PRD §4 is built. M9 Goals is **design only** (decision-log #1, #10); M5 Expenses and M8 Appraisal were built after go-live (decision-log #27, #31); M4 Badges is built, with appraisal evidence (decision-log #22). M6 Policies is built (decision-log #19). Presence dots: `0024_presence_badge_evidence.sql` (`presence_today`, `badges_for`, `badge_counts`), `src/lib/presence.ts`, `src/components/presence.tsx`, `src/app/(app)/today/` (Company today page; decision-log #21, #23). Earned leave and removing a type: `0025_earned_leave_remove_type.sql` (`worked_days`, `earned_quota`, `remove_leave_type`, `my_worked_days`, trigger on `attendance_sessions`), `src/lib/leave.ts` `earnedDays` (decision-log #25). Appraisal cycles, 1:1s and pop-ups: `0026_appraisal_meetings_push.sql` (`schedule_appraisal_cycle`, `submit_self_review`, `submit_manager_review`, `appraisal_for`, `appraisal_team`, `appraisal_progress`, `propose_one_on_one`, `respond_one_on_one`, `cancel_one_on_one`, `shares_team` for team-only birthdays, `push_subscriptions`, `claim_push`, `notifications_push` trigger via `pg_net`), `src/lib/appraisal.ts`, `src/lib/meetings.ts`, `src/lib/notifications.ts`, `src/app/(app)/appraisal/`, `src/app/(app)/meetings/`, `public/sw.js`, `src/app/api/push/`, `src/app/n/[id]/` (decision-log #27–#31). Chats removed (#31).
2. **One slice at a time, end to end:** database → server rules → screen → tests → phone. The next slice doesn't start until the current slice's **gate** is green.
3. **A feature that isn't green stays switched off.** Each slice has a feature flag: the default is in `src/lib/features.ts`, and the live value is in the database, where a super-admin can switch it in Admin **without a redeploy**. Its nav entry, cards and pages are hidden until its gate passes. An unfinished slice can be merged safely, but users never see a half-working screen. A broken feature can be switched off in seconds.
4. **Every change re-runs all earlier tests.** `npm run test:db` runs every SQL check file, old ones included. A slice that breaks an earlier one isn't done.
5. **Bugs get a test first.** Reproduce it in a unit or SQL test, see it fail, then fix it.
6. **The super-admin can do almost everything** (PRD §2 #6). Every admin permission also passes for `super_admin`, which additionally owns company setup: offices, roles, feature switches. Every slice's SQL checks include a super-admin "allowed" case. The only exceptions are the integrity rules that bind everyone: nobody approves their own request, and nobody edits audit history.

## Flow for each slice

```
git switch main && git pull
git switch -c feat/<slice>           e.g. feat/s2-checkin
  1. supabase/migrations/000N_<slice>.sql       (teammate applies it in the SQL editor)
  2. supabase/tests/000N_<slice>_checks.sql     one "allowed" and one "refused" case per rule
  3. npm run test:db                            all files ✓
  4. screens + unit tests for any calculation
  5. npm run check                              unit + types + lint + build
  → commit (reference AC ids), push, open a PR
  6. CI green + Vercel preview URL (staging database) → phone checklist on the preview (https, so GPS works)
  7. merge to main → release checklist (see "Ship and deploy plan") → flip the feature flag on
```
Commit message pattern: `feat(M1): geofenced check-in RPC (AC-M1-01, AC-M1-02)`.

## Dependencies

```
S0 Live setup ─┬─ S1 Offices + consent ── S2 Check-in/out ──────────────┐
               │                                                       ├─ S5 WFH (unlocks remote check-in)
               └─ S3 Leave setup ── S4 Leave + approvals + notifications┤
                                                                       ├─ S6 Regularisation
                                                                       └─ S7 Team views + CSV + leave calendar
S8 Org chart       (needs only M0 data; P1)
S9 Policy centre   (independent; P1, conditional)
```
S4 builds the **shared request engine** (one `requests` table + `request_days` + routing + notifications). S5 and S6 are new request kinds on that engine, so they're fast once S4 is right. That's why S4 gets the most testing.

## Timeline and gates

| Slice | Window (IST) | Must-ship? | Gate (all must pass) |
|---|---|---|---|
| S0 Live setup + deploy pipeline | Thu 14:30–16:00 | P0 | G0 · **Release R0** (first production deploy) |
| S1 Offices + consent | Thu 16:00–17:00 | P0 | G1 |
| S2 Check-in / out / missed punch | Thu 17:00–19:00 | P0 | **G2: check-in works at the office on 2 phones** |
| S3 Leave setup + proration + WFH limit | Thu 19:00–20:00 | P0 | G3 |
| S4 Leave requests + approval engine + notifications | Thu 20:00–22:30 | P0 | G4 |
| S5 WFH + limit + remote check-in | Thu 22:30–00:00 | P0 | **G5: every definition-of-done flow works** · **Release R1** |
| S6 Regularisation | Fri 00:00–01:30 | P0 | G6 |
| S7 Team views, CSV, leave calendar | Fri 06:30–07:45 | P0 (calendar is the first P0 item to cut) | **Release R2** (all P0) at 07:45 → **G7 = launch plan dry run, Fri 08:00** |
| ― | Fri 09:00 | | Production reset: test data removed, real data verified, backup taken |
| ― | Fri 09:30 | | **Readiness go/no-go (launch plan §2)** |
| S8 Org chart | Fri 09:30–11:00 | P1 | G8 |
| S9 Policy centre | only if G7 was green by 10:00 | P1 | G9 |
| **Feature freeze** | **Fri 11:00** | | After this, fixes only. **Release R3** = final tag `v1.0.0` |
| Go-live | Fri 14:00 | | Definition of done met (target 13:30), monitoring on |

**Deploy windows on Friday:** never during an onboarding wave (10:00–10:45, 11:00–11:45, 12:00–12:45). Deploy only at 10:45–11:00 or 11:45–12:00, or when a fix is urgent and the smoke test is ready to run straight after.

**If we're behind:** cut in this order (launch plan §2): Policies → Org chart → leave calendar. Attendance, leave, WFH and regularisation are never cut; we work late instead. If G5 isn't met by Fri 06:00, tell the mentor at once.

---

## S0: Live setup + deploy pipeline (no new features)
- **Do:**
  - **two** Supabase projects, `venxr-people-staging` and `venxr-people` (production), with `0001` applied to both
  - `.env.local` on both laptops pointing at **staging**
  - a Vercel project connected to **`hnimje14/venxr_pune`**: Production env vars → prod keys, Preview env vars → staging keys
  - GitHub secrets for CI (in `hnimje14/venxr_pune`) → staging
  - Site URL and password settings on production
  - first super-admin row on both projects
  - the full setup list is under "Ship and deploy plan → Environments"
- **Add:**
  - feature flags: defaults in `src/lib/features.ts`, live values in table `feature_flags` (`0002_platform.sql`, with explicit API grants; super-admin write), wired into the bottom nav, Home cards and page guards
  - `GET /api/health`: returns the commit SHA and does a database round-trip
  - `0000_security_checks.sql`: every `public` table has RLS on, and `anon` can't read any table
- **Release R0:** follow the release checklist for the first time, and time it. It should take under 10 minutes.
- **Real data:** import the HR CSV with `--dry-run` first. If it isn't here yet, use the sample and replace it the moment it arrives.
- **Tests:**
  - `npm run test:db` → `✓ 0001_core_checks.sql`
  - CI green on main
  - TESTING.md **Step 1 checklist** on 2 phones via the Vercel URL, with all four roles (use the HR sheet or 4 test rows)
- **G0:** AC-M0-01…05 pass on the deployed URL. The app is installed on 2 phones.

## S1: Offices + location consent
- **DB `0003_offices_consent.sql`:** RPC `give_location_consent()` sets `location_consent_at` for `me()` only. The `offices` table already exists.
- **Screens:**
  - Admin → Offices (super-admin): list, add, edit name, radius, "Use my current location"
  - the consent sheet component (shown before the first location read)
- **SQL checks:**
  - super-admin can add or edit an office; admin, manager and employee are refused
  - radius outside 25–5000 is refused
  - consent can only be set for yourself
- **Phone:** set the office while standing in it. Reopen and check the values. The consent sheet appears once, "Not now" cancels, and "Allow" stores it.
- **AC:** M1-04, M1-13. **G1:** all above ✓ and the real office is set.

## S2: Check-in / check-out / missed punch
- **DB `0004_attendance.sql`:**
  - `attendance_sessions` (employee, work_date IST, check_in_at/lat/lng/accuracy, office_id, mode `office|wfh`, check_out_at/lat/lng, status `open|closed|missed_punch|regularised`, minutes)
  - RPC `check_in(lat,lng,accuracy)`:
    - consent required
    - accuracy must be ≤ 100
    - inside **any** office radius (haversine in SQL), *or* approved WFH today (that hook is filled in S5)
    - only one open session
    - returns the distance and office name when it refuses
  - RPC `check_out(lat,lng)`
  - `close_missed_punches()` runs from pg_cron at 23:59 IST, and `check_in` also closes any open session from an earlier day as a fallback
  - RLS: own rows, chain managers, admins. **No direct insert or update.** Writes go only through the RPCs.
- **Screens:**
  - the Home check-in card with a live counter (h:mm, ticks every minute)
  - Attendance page with today's sessions and total
  - the errors for: denied permission (how to enable it on Android/iOS), poor accuracy, outside the fence
- **Unit tests:** `haversine`, `minutesForDay(sessions)`, `formatHm`, and the distance message ("1.2 km from Pune office").
- **SQL checks:**
  - inside the fence → ok
  - outside → refused
  - accuracy 150 → refused
  - second open check-in → refused
  - check-out from far away → ok
  - two offices: inside either → ok and the office is recorded
  - a stale open session → `missed_punch` with 0 minutes
  - an employee can't read a non-report's sessions; a chain manager can
  - a direct insert is refused
- **Phone:** **at the office** check in, wait 2 minutes, see the counter at 0:02, check out, check in again, see the total add up. **Outside** (walk past the fence edge) → refused with the distance. Deny location → help shown.
- **AC:** M1-01, 02, 03, 05, 06, 07, 08, 12, 14, 18. **G2:** all ✓ on 1 Android + 1 iPhone. Flag `attendance` on.

## S3: Leave setup, proration, WFH limit
- **DB `0005_leave_setup.sql`:**
  - `leave_types` (name, yearly_quota, active)
  - `leave_balances` (employee, type, year, entitled, used; `remaining` generated)
  - `company_settings` (wfh_days_per_month)
  - RPC `seed_balances(year)` computes the prorated entitlement from `joining_date` for every active employee, and is safe to re-run
  - writes are admin only
- **Server/shared:** `prorate(quota, joiningDate, year)` in `src/lib/leave.ts`, with the same rule mirrored in SQL.
- **Screens:**
  - Admin → Leave setup: types, quotas, WFH limit, "Recalculate balances"
  - Requests shows my balance per type
- **Unit tests:**
  - proration table: joined on the 15th / 16th / 1 Jan / an earlier year / December
  - rounding down to 0.5
- **SQL checks:**
  - an employee can't edit balances or settings
  - after `seed_balances` the SQL result matches the unit-test examples (10 Jul → 6, 20 Jul → 5.5)
- **Phone:** HR sets the quotas. An employee sees the right balances, including one real new joiner.
- **AC:** M2-01, 02, 14, plus the M3-07 setting. **G3:** all ✓, with real quotas (or placeholders logged in the decision log).

## S4: Leave requests + approval engine + notifications (backbone)
- **DB `0006_requests.sql`:**
  - `requests` (kind `leave|wfh|regularisation`, requester, status `pending|approved|rejected|cancelled`, reason, leave_type_id, decided_by, decision_comment, decided_at, kind-specific fields)
  - `request_days` (request, date, portion `1|0.5`, half `first|second|null`). This one table drives overlap checks, balances, the WFH unlock, limits and calendars.
  - `notifications` (recipient, request, kind, read_at)
  - `can_decide(request)`:
    - not your own request
    - the direct manager can decide
    - anyone higher in the chain can decide when the direct manager is on approved leave today
    - an admin can always decide
    - when the requester has no manager, only an admin can decide
  - RPCs `submit_leave`, `decide_request(id, approve, comment)`, `cancel_request`:
    - weekdays only; a half day counts 0.5
    - balance check on submit **and** on approval (atomic)
    - overlap blocked, with a message naming the existing request; half-day leave plus half-day WFH is allowed
    - a rejection needs a comment
    - only pending requests can be cancelled
    - notifications are written inside the same transaction
- **Screens:**
  - Requests → Apply leave (day count and balance preview before submit)
  - my history
  - Approvals inbox (Home card "Pending approvals (n)"; HR "All" tab)
  - the notification bell with unread count and a list
- **Unit tests:** `countDays(start, end, half)` covering weekends, a single half day, a range that crosses a month, and a range made only of weekends.
- **SQL checks**, as the bulk of the testing:
  - approve by the direct manager → ok and the balance decreases
  - approve by: self ✗, a peer ✗, a report ✗, a skip-level manager while the direct manager is present ✗
  - skip-level manager while the direct manager is on leave → ok
  - admin → ok
  - founder's request: manager ✗, admin ✓
  - over balance ✗
  - overlap ✗
  - reject with no comment ✗
  - cancel when pending ✓, cancel when approved ✗
  - two parallel approvals don't double-deduct
  - notifications are created for the requester and the approver
  - an employee can't read another person's requests
- **Phone:** the full loop between 2 phones (employee + manager): apply half day → the manager's bell shows 1 → approve → the employee sees Approved and the balance drops by 0.5. Then reject one without a comment (blocked) and with a comment (ok).
- **AC:** M2-03…12. **G4:** all ✓. Flag `leave` on.

## S5: WFH + monthly limit + remote check-in
- **DB `0007_wfh.sql`:**
  - RPC `submit_wfh(dates or range, half?)`:
    - weekends skipped
    - limit = pending + approved days this month + new days ≤ `wfh_days_per_month`
    - leave/WFH conflict rules
  - Fill in the hook in `check_in`: approved WFH today → allowed anywhere, mode `wfh`.
- **Screens:** Requests → Request WFH (shows "x WFH days left in December"). Home shows "WFH today" when it's approved.
- **Unit tests:** `wfhDaysLeft(limit, usedThisMonth, newDays)`, including half days.
- **SQL checks:**
  - over the limit ✗
  - pending counts toward the limit
  - full-day leave plus WFH on the same date ✗; half plus half ✓
  - remote check-in with approved WFH ✓; with pending or rejected WFH ✗
  - approval routing is identical to leave (rerun the S4 cases with kind `wfh`)
- **Phone:** request WFH → manager approves → **check in from outside the office** → the session is tagged WFH.
- **AC:** M3-01…04, 06, 07, M1-09. **G5 = definition-of-done flows:** GPS check-in, plus a leave or WFH request raised and approved end to end on real phones. Flag `wfh` on. **Onboarding can begin from this point.**

## S6: Regularisation
- **DB `0008_regularisation.sql`:**
  - RPC `submit_regularisation(date, in_time, out_time, reason)`:
    - the date is 1–7 days back
    - not today or a future date
    - not a date with approved full-day leave
    - one pending request per date
    - out_time > in_time
  - `decide_request` for kind `regularisation`, on approval, **replaces** that day's sessions with one `regularised` session in the same transaction
- **Screens:** "Regularise" from the missed-punch badge and from Attendance history. It also shows in the Approvals inbox.
- **Unit tests:** `regularisationDateError(date, today)` for all the refused cases.
- **SQL checks:**
  - each refused case
  - approving replaces the sessions and the minutes are right
  - rejecting leaves the day unchanged
  - routing is the same as S4
- **Phone:** cause a missed punch on the test account (or regularise yesterday) → the manager approves → the corrected minutes appear.
- **AC:** M1-08 (link), M1-15, 16, 17. **G6:** all ✓. Flag `regularisation` on.

### S6b: HR regularisation (decision-log #15)
- **DB `0019_hr_regularisation.sql`:**
  - regularisation is routed to HR only (`_notify_approvers`, `can_decide`, `is_routed_to_me`); the super-admin only when there's no HR admin. Leave and WFH routing unchanged
  - window 14 days (`reg_window_days()`); `company_settings.regularisations_per_month` (default 3, null = no cap), checked in `submit_regularisation` via `regularisations_used()`
  - RPC `hr_regularise(employee, date, in, out, reason)`: admin only, not own day, past 14 days, not before joining, not full-day leave. Inserts an approved request with `created_by` = HR, closes a pending request for that day, notifies the employee (`attendance_corrected`)
  - `attendance_sessions.request_id` links a regularised session to its request; deleted sessions go to `audit_log`
- **Screens:** HR **Correct** button in Team → Attendance → `/team/correct`; cap card in Admin → Leave & WFH setup; employee card shows the cap; *By HR* chip in request lists.
- **Unit tests:** `regularisationLimitProblem`, `parseRegularisationLimit`, the `attendance_corrected` notification text.
- **SQL checks:** `0019_hr_regularisation_checks.sql` (cap, manager excluded, HR inbox, correction refusals, day replaced, pending closed, audit row); `0009` updated for HR approval and 14 days.
- **AC:** M1-15…17 (revised), M1-19…23.

### S6c: HR exec and founder (decision-log #16)
- **DB `0020_hr_exec_role.sql`** adds `hr_exec` to `app_role` (marked `-- migrate: commit-first`, so `--dry-run` commits it before its rolled-back transaction). **`0021_hr_exec_founder.sql`:** HR exec in `is_admin()`, `can_award_badges()`, the role guard and the HR notification lists; `employees.is_founder` (one; super-admin only); `can_regularise_for(actor, target)` drives `_notify_approvers`, `can_decide`, `is_routed_to_me`, `hr_regularise`, and the `requests_read` / `attendance_read` policies so the founder can open HR's regularisations.
- **Screens:** HR exec in role pickers and labels; **Mark as founder** on Admin → Employees → person (super-admin); Founder chip on profiles; Correct button only where `canRegulariseFor` allows; Approvals in the menu for the founder.
- **Tests:** `roles.test.ts` (`canRegulariseFor`, HR exec = HR), `0021_hr_exec_founder_checks.sql`.
- **AC:** M1-24…28.

### S6d: super-admin makes no requests; automatic leave balances (decision-log #17)
- **DB `0022_super_admin_requests_leave_defaults.sql`:** `refuse_super_admin_request()` triggers on `requests` and `expense_claims`; `_seed_balances(year, employee)` skips the super-admin and backs `seed_balances()` and the new `ensure_my_balances()`; Casual 12 / Sick 10 set (matched by name) and this year seeded.
- **Screens:** Requests hidden for the super-admin; `/requests`, `/leave`, `/wfh` → `/approvals`, `/expenses` → `/expenses/all`. Leave page calls `ensure_my_balances`; Admin leave and employee actions call `seed_balances` after each change.
- **Tests:** `0022_super_admin_requests_leave_defaults_checks.sql`. **AC:** M2-15…17.

### Layout follow-up (decision-log #18)
- `/team` is now the Team section of `/attendance` (`attendance/team-section.tsx`, `?team=today|attendance|calendar#team`); `/team` redirects there. The correction page is `/attendance/correct`, the CSV `/attendance/team.csv`.
- `components/top-bar-actions.tsx` (Notifications, then Profile) is used by the shared header, `SectionHero` and `HomeHero`; the People shortcut is gone from the top bar.
- Attendance history shows *Fix pending* / *Fix rejected* next to a day until it's regularised.

## S7: Team views, CSV export, leave calendar
- **DB `0009_team_views.sql`:** RPC `team_day(date)` returns the direct and indirect reports (or everyone for admins) with first in, last out, minutes and status (In office / WFH / On leave / Not checked in / Missed punch).
- **Screens:**
  - Team → Today: counts and names
  - Team → Attendance: date picker and the **Export CSV** route handler, which uses the same RPC so RLS still applies
  - Team → Leave calendar: month grid of approved leave
- **SQL checks:**
  - a manager sees only their chain
  - an employee gets nothing
  - an admin gets everyone
  - the status for each case (seed one person per status)
- **Phone:** the numbers match reality on the onboarding phones. The CSV opens in Google Sheets with only the manager's own people.
- **AC:** M1-10, 11, M3-05, M2-13. **G7 = launch plan §3 dry run** (16 lines, 2 phones, 4 roles). Flags `team` on.

## S8: Org chart (P1)
- **DB `0010_org.sql`:** a trigger that refuses a manager change creating a loop (it uses `is_in_chain`).
- **Screens:**
  - People → Org: a collapsible tree from the top, with name, designation and report count
  - search that expands to and highlights the person
  - tap → profile
  - Admin: change a person's manager (picker)
- **SQL checks:** an A→B→A loop is refused. Admin can change a manager; an employee can't.
- **Phone:** the tree matches the HR sheet. Search works. Changing a manager re-routes the next approval.
- **AC:** M7-01…04. **G8:** all ✓. Flag `org` on (during a deploy window).

## S9: Policy centre (P1) — built
- **DB `0023_policies.sql`:**
  - `policies` and `policy_versions`
  - a private Storage bucket `policies`: read for signed-in employees, write for admins
- **Screens:** list + search + category filter, an in-app PDF viewer, admin upload / new version.
- **SQL checks:** an employee can't upload, and a new version keeps the old one.
- **Functions:** `publish_policy` (new policy or new version; checks the PDF is uploaded), `set_policy_active` (withdraw / publish again).
- **Code:** `src/app/(app)/documents/` (list, `[id]` reader, `new`), `src/lib/policies.ts`, `src/lib/policies-server.ts`.
- **Real policies:** only Venxr's official Employee leave policy and Work from home (WFH) policy are published (the demo starter set was removed on 11 Dec 2026). HR publishes from Documents → New policy, or `npm run policies:publish -- <file.pdf> …` for a new version. The PDFs are not kept in git: this repo is public.
- **AC:** M6-01…05 (decision-log #19).

---

## Ship and deploy plan

The aim: every release reaches real phones in a known state, is verified within minutes, and can be undone in under a minute.

### Environments

| | Local | Preview (staging) | Production |
|---|---|---|---|
| App | `npm run dev` / `dev:lan` | Vercel preview URL, one per PR (https) | Vercel production URL, from `main` of `hnimje14/venxr_pune` only |
| Database | Supabase **staging** | Supabase **staging** | Supabase **production** |
| Data | sample CSV + test accounts | sample CSV + test accounts | **real HR data only**, from Fri 09:00 |
| Who uses it | PE | PE + PM for phone checks | Venxr employees |

- **Why two databases:** phone checks create real check-ins, requests and notifications. On a shared database that test data would show up in managers' inboxes, team views and CSV exports on Friday. Both are on the free tier, which allows two projects.
- **Keys:** the service-role key and `SUPABASE_DB_URL` exist only in `.env.local`, Vercel server env and GitHub secrets. Never in a `NEXT_PUBLIC_` variable, never in git.
- **Production Supabase settings:**
  - Auth Site URL = production URL
  - temporary passwords issued for every employee (`npm run passwords -- --new`); the sheet goes to HR and is deleted after onboarding
  - Email provider: password sign-in on, minimum password length 8 (matches the app)
  - `pg_cron` enabled for missed punches (S2)
  - sign-ups only through the `link_auth_user` trigger

### Migrations
1. Migrations are **forward-only**. Never edit a file that has been applied anywhere; write a new one instead.
2. Changes are **additive first:** add columns and tables, then switch the app over, and only remove old ones in a later release. The live app keeps working between the migration and the app deploy.
3. **Order:** staging → `npm run test:db` (staging) → merge → apply to **production before** the app deploy → run the check files against production. They roll themselves back, so this is safe.
4. Record each application in the table below, so both databases are known to be identical.

| Migration | Staging (time, who) | Production (time, who) |
|---|---|---|
| 0001_core | | |
| 0002_platform (API grants + feature flags) | | |
| … | | |

### Release checklist (every production deploy)
**Before**
- [ ] The PR is merged into `main`, and CI is green on that exact commit.
- [ ] The phone checklist for the slice passed on the preview URL.
- [ ] New migrations are applied to production and `test:db` against production is ✓.
- [ ] Not inside an onboarding wave (Friday deploy windows only).
- [ ] The current production deployment is noted as the **rollback target**.

**Deploy:** Vercel builds `main` automatically, in about 1–2 minutes.

**Verify within 5 minutes**
- [ ] `/api/health` shows the new commit SHA and `db: ok`.
- [ ] Smoke test (TESTING.md, 3 min) on one phone **installed from the home-screen icon**. This catches PWA cache problems that a browser tab doesn't.
- [ ] One flow from the new slice works in production, using the team's own accounts.
- [ ] No new errors in Vercel → Logs or Supabase → Logs (Auth, Postgres).
- [ ] Only then switch the slice's feature flag on, and run its main flow once more.

**After:** tag the release (`git tag r1 && git push --tags`; the final one is `v1.0.0`). Write the time, commit and result in the progress tracker.

### Rollback (fastest first)
| Problem | Action | Time |
|---|---|---|
| One feature misbehaves | Switch its feature flag off in Admin | seconds |
| The release breaks the app | Vercel → Deployments → previous deployment → **Promote to Production** (instant rollback) | < 1 min |
| A migration is wrong | Write a **fix-forward** migration and test it on staging first. Never edit or drop data in a panic | 10–20 min |
| Bad data entered | Fix it with SQL in the dashboard, logged in `audit_log` / decision log | minutes |

Because migrations are additive, rolling the app back never needs a database rollback.

### Production data and backups
- **Fri 09:00 production reset:**
  - delete test accounts and test requests from production (a scripted SQL file, reviewed by both of you)
  - import the real HR CSV (`--dry-run` first)
  - check the counts against the HR sheet
  - set the real office(s), leave quotas and WFH limit
- **Backups:** the free tier has no point-in-time restore. Before each production migration and at Fri 09:15, export every table with `npm run backup` (service-role script → dated JSON files in a git-ignored `backups/` folder).
- Personal data (locations, employee details) stays in Supabase and the backups folder. It's never shared outside Venxr (brief §8).

### Go-live day (Fri) monitoring and support
| Time | Who | What |
|---|---|---|
| 08:00–09:30 | both | Dry run on production with the team's own accounts, then the production reset (above) |
| 09:30 | both | Readiness go/no-go |
| 10:00–13:45 | PE | Watches Vercel logs, Supabase Auth logs (failed sign-ins) and `/api/health` (UptimeRobot ping every 5 min, free); fixes on a branch → preview → release in a deploy window |
| 10:00–13:45 | PM | Onboards the waves, logs every issue in the tracking sheet with severity |
| 13:30 | PE | Runs the adoption query (installed, checked in, requests approved) for the definition of done |

**Severity on the day**
- **S1:** nobody can sign in or check in. Roll back first, investigate after. Tell the mentor at once.
- **S2:** one feature is broken. Switch its flag off, fix it, release in the next window.
- **S3:** cosmetic or confusing. Log it; fix it only if it's quick and safe.

### Production "works properly" sign-off (before 14:00)
- [ ] `/api/health` is ok on the `v1.0.0` commit, and CI is green on it.
- [ ] `test:db` passes on production, including the security checks (RLS on every table).
- [ ] The launch plan dry run (16 lines) passed on production with 2 phones and 4 roles.
- [ ] Real office, reporting lines, quotas and WFH limit are loaded. No sample or test rows remain.
- [ ] ≥10 employees from ≥2 teams installed and checked in, and ≥1 leave/WFH request approved end to end.
- [ ] A backup was taken after onboarding.
- [ ] The rollback target is noted, and the "How to start" guide has the production link.

## Design only (not built)
M4 Badges, M5 Expenses, M8 Appraisal and M9 Goals get Figma screens and stories in the PRD (decision-log #1, #10). They're the first phase after go-live, in the order HR showed interest: Badges → Goals/KPIs → Appraisal → Expenses.

---

## Progress tracker
Update this table as each gate passes. It doubles as evidence for the demo and retro.

| Slice | Branch / PR | test:db | check + CI | Phone (Android / iPhone) | Gate passed at | Released (tag, time) |
|---|---|---|---|---|---|---|
| S0 | | | | | | |
| S1 | | | | | | |
| S2 | | | | | | |
| S3 | | | | | | |
| S4 | | | | | | |
| S5 | | | | | | |
| S6 | | | | | | |
| S7 | | | | | | |
| S8 | | | | | | |
| S9 | | | | | | |
