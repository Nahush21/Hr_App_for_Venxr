# Testing and verification

Rule: **a step is not done until all four layers below pass.** Run the layers again on every step, not only at the end, so earlier features stay working while new ones are added.

| Layer | What it proves | How | When |
|---|---|---|---|
| 1. Unit tests | Pure rules are right (CSV import, role matrix, and later minutes, leave days, geofence maths) | `npm test` (watch mode: `npm run test:watch`) | While coding |
| 2. Database checks | Roles and RLS hold **on the server**. Each role tries what it should and shouldn't be able to do | `npm run test:db` | After every migration |
| 3. Build gate | Types, lint and production build are clean | `npm run check` (runs layer 1 + typecheck + lint + build) | Before every commit |
| 4. Phone checks | The real flow works on real phones, with real GPS and the installed app | Checklist below, on 1 Android + 1 iPhone | Before marking a step done |

**GitHub Actions** (`.github/workflows/ci.yml`, in [hnimje14/venxr_pune](https://github.com/hnimje14/venxr_pune/actions)) runs layers 1–3 on every push and pull request. It runs layer 2 too once the `SUPABASE_DB_URL` repo secret is set. A red ✗ on a commit means: stop and fix before building more.

## Daily loop for each step

1. Write the migration in `supabase/migrations/000N_<name>.sql` and its checks in `supabase/tests/000N_<name>_checks.sql`. Every new rule gets an "allowed" case and a "refused" case.
2. `npm run db:migrate -- --dry-run` (applies the new migration and runs every check, then rolls back). When it passes, run `npm run db:migrate`, then `npm run test:db`. All files must pass, including the older ones.
3. Build the screens. Add unit tests for any calculation.
4. Run `npm run check`, then commit and push. Check that CI is green.
5. Vercel deploys the push. Run the phone checklist for this step **and** the smoke test below.
6. Write any bug as a test first (unit or SQL), then fix it.

## Signing in as test accounts

Sign-in is **email + password**. New accounts get a temporary password, which must be changed at first sign-in.
```
npm run passwords -- kalenahush+dev@gmail.com      # one or more people (resets their password)
npm run passwords -- --new                         # everyone who has never signed in
```
This writes `data/passwords-<time>.csv` (git-ignored). Open it, sign in, choose a new password, then delete the file.
Gmail `you+anything@gmail.com` aliases give one inbox a test account for every role (the demo org uses `kalenahush+<name>`).
In the app, HR or the super-admin can also open a person's profile → **Reset password**.

## Smoke test (every deploy, 3 minutes)

- [ ] Open the app from the home-screen icon. It opens without a browser bar.
- [ ] Sign out → sign in with email + password.
- [ ] Home shows the right name, greeting and role-specific cards (Team for managers, Admin for HR).
- [ ] People search finds a colleague. Tapping them opens the profile with their manager and reports.
- [ ] Results of the checklists from every step built so far still hold. Spot-check one item from each.

## Phone checklists per step

### S0: Foundation (AC-M0-01…05)
Test as four accounts: super-admin, HR admin, manager, employee.
- [ ] Unregistered email → "isn't registered" message.
- [ ] Temporary password → forced to "Choose your password" → new password works; the temporary one no longer does.
- [ ] Wrong password → "Email or password is incorrect".
- [ ] HR resets a password on a profile → the person signs in with the new temporary one and must change it.
- [ ] Employee: no Team card, no Admin card. Opening `/admin` or `/team` directly goes back to Home.
- [ ] Manager: Team lists exactly their direct reports.
- [ ] HR admin: Admin shows correct headcounts by role.
- [ ] Profile: data matches the HR sheet (designation, department, manager, joining date).
- [ ] Install: Android Chrome shows "Install app". On iOS, Safari → Share → Add to Home Screen. Both show the Venxr icon.

### Later slices
Each slice's SQL checks, unit tests and phone checks are listed in the [implementation map](IMPLEMENTATION_MAP.md), tied to the AC ids in [acceptance-criteria.md](product/acceptance-criteria.md). The full end-to-end run is the launch plan's dry run ([launch-plan.md §3](product/launch-plan.md)).

## Before go-live (Fri, by 12:00)

- [ ] `npm run check` and `npm run test:db` are green on the commit being demoed.
- [ ] Real office coordinates and real reporting lines are loaded. No sample data is left in production.
- [ ] Two dry-run phones (Android + iPhone) pass every step checklist.
- [ ] Temporary passwords issued for every employee (`npm run passwords -- --new`), and the sheet handed to HR.
- [ ] Rollback: note the last good Vercel deployment so it can be promoted instantly.

Record each check run (date, step, who, pass/fail, bugs) in the team's tracking sheet. The PM uses it in the demo and retro.
