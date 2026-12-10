# Testing and verification

Rule: **a step is not done until all four layers below pass.** Run the layers again on every step, not only at the end, so earlier features stay working while new ones are added.

| Layer | What it proves | How | When |
|---|---|---|---|
| 1. Unit tests | Pure rules are right (CSV import, role matrix, and later minutes, leave days, geofence maths) | `npm test` (watch mode: `npm run test:watch`) | While coding |
| 2. Database checks | Roles and RLS hold **on the server**. Each role tries what it should and shouldn't be able to do | `npm run test:db` | After every migration |
| 3. Build gate | Types, lint and production build are clean | `npm run check` (runs layer 1 + typecheck + lint + build) | Before every commit |
| 4. Phone checks | The real flow works on real phones, with real GPS and the installed app | Checklist below, on 1 Android + 1 iPhone | Before marking a step done |

**GitHub Actions** (`.github/workflows/ci.yml`) runs layers 1–3 on every push and pull request. It runs layer 2 too once the `SUPABASE_DB_URL` repo secret is set. A red ✗ on a commit means: stop and fix before building more.

## Daily loop for each step

1. Write the migration in `supabase/migrations/000N_<name>.sql` and its checks in `supabase/tests/000N_<name>_checks.sql`. Every new rule gets an "allowed" case and a "refused" case.
2. Apply the migration, then run `npm run test:db`. All files must pass, including the older ones.
3. Build the screens. Add unit tests for any calculation.
4. Run `npm run check`, then commit and push. Check that CI is green.
5. Vercel deploys the push. Run the phone checklist for this step **and** the smoke test below.
6. Write any bug as a test first (unit or SQL), then fix it.

## Smoke test (every deploy, 3 minutes)

- [ ] Open the app from the home-screen icon. It opens without a browser bar.
- [ ] Sign out → sign in with email + code.
- [ ] Home shows the right name, greeting and role-specific cards (Team for managers, Admin for HR).
- [ ] People search finds a colleague. Tapping them opens the profile with their manager and reports.
- [ ] Results of the checklists from every step built so far still hold. Spot-check one item from each.

## Phone checklists per step

### Step 1: Foundation
Test as four accounts: super-admin, HR admin, manager, employee.
- [ ] Unregistered email → "isn't registered" message, and no code is sent.
- [ ] Registered email → code arrives within 1 minute → sign-in works.
- [ ] Wrong code → clear error. "Use a different email" goes back.
- [ ] Employee: no Team card, no Admin card. Opening `/admin` or `/team` directly goes back to Home.
- [ ] Manager: Team lists exactly their direct reports.
- [ ] HR admin: Admin shows correct headcounts by role.
- [ ] Profile: data matches the HR sheet (designation, department, manager, joining date).
- [ ] Install: Android Chrome shows "Install app". On iOS, Safari → Share → Add to Home Screen. Both show the Venxr icon.

### Step 2: Attendance (to be written with the step)
Cases to cover:
- check-in inside the geofence
- check-in outside it (refused)
- poor GPS accuracy
- location permission denied
- the consent screen shown once
- check-out anywhere
- minutes correct after check-out
- a session still open the next day shows as a missed punch
- manager CSV export

### Step 3: Leave
Cases to cover:
- full and half day, with the balance updating on approval
- insufficient balance
- overlapping dates
- a manager approving a direct report
- a skip-level manager approving when the direct manager is on leave
- an employee trying to approve (refused)
- a notification on each status change

### Step 4: WFH
Cases to cover:
- multi-date request
- approval
- remote check-in allowed only on approved dates
- leave and WFH on the same day (blocked)
- team view of who is in the office vs WFH

## Before go-live (Fri, by 12:00)

- [ ] `npm run check` and `npm run test:db` are green on the commit being demoed.
- [ ] Real office coordinates and real reporting lines are loaded. No sample data is left in production.
- [ ] Two dry-run phones (Android + iPhone) pass every step checklist.
- [ ] SMTP is configured. 10 sign-in codes in a row are delivered.
- [ ] Rollback: note the last good Vercel deployment so it can be promoted instantly.

Record each check run (date, step, who, pass/fail, bugs) in the team's tracking sheet. The PM uses it in the demo and retro.
