# Venxr People

Venxr's HR app: GPS attendance, leave, WFH, org chart, badges, goals and appraisals.
It is an installable web app (PWA): employees open the link and tap **Add to Home Screen**. No app store is needed.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS v4 with the Venxr theme · Supabase (Postgres, email OTP auth, row-level security) · hosted on Vercel.

## Build steps

Each step is built, tested on real phones and deployed before the next one starts.

| Step | Module | Status |
|---|---|---|
| 1 | Foundation: login, roles, profiles, people directory, employee import | ✅ built |
| 2 | M1 GPS attendance, plus office geofence and employee admin | next |
| 3 | M2 Leave + approvals + notifications | |
| 4 | M3 WFH (unlocks remote check-in) | |
| 5 | M7 Org chart | |
| 6 | M4 Badges | |
| 7 | M9 Goals / performance | |
| 8 | M8 Appraisal cycle | |

## Setup

### 1. Supabase project
1. Create a project at [supabase.com](https://supabase.com). Choose the **Mumbai (ap-south-1)** region.
2. **SQL Editor:** run `supabase/migrations/0001_core.sql`.
3. **SQL Editor:** run `supabase/tests/0001_core_checks.sql`. It should end with `ALL CHECKS PASSED` and leaves no data behind.
4. **Authentication → Email templates → Magic Link:** replace the body so the email contains the code:
   ```html
   <h2>Your Venxr People sign-in code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   <p>It expires in 1 hour. If you didn't ask for it, ignore this email.</p>
   ```
   Employees sign in by code rather than by link, so the login also works inside the installed home-screen app.
5. **Authentication → URL configuration:** set the Site URL to the deployed Vercel URL.
6. The built-in email sender allows only a few emails per hour. Before onboarding everyone, add SMTP under **Authentication → SMTP**, for example Resend or a Google Workspace app password.

### 2. Local app
```bash
cp .env.example .env.local      # fill in URL, anon key and service-role key (Project Settings → API)
npm install
npm run dev                     # http://localhost:3000
```

### 3. Employees (real HR data)
Fill in a CSV using the columns from `data/employees.sample.csv`:

| column | required | notes |
|---|---|---|
| email | ✅ | work email; this is how the person signs in |
| full_name | ✅ | |
| designation, department, phone | | |
| manager_email | | must be another row in the sheet, or someone already in the app |
| role | | `super_admin`, `admin`, `manager` or `employee`. If blank, it becomes `manager` when someone reports to the person, otherwise `employee` |
| joining_date | | `YYYY-MM-DD` |

```bash
npm run import:employees -- data/employees.csv --dry-run   # validate only
npm run import:employees -- data/employees.csv             # import / update
```
The import runs again safely after HR edits the sheet, because it updates people by email. It refuses the whole file if anything is wrong, such as a duplicate email, an unknown manager or a reporting loop. Real data under `data/` is git-ignored.

### 4. Deploy
Import the GitHub repo in Vercel and add the same three environment variables. Every push to `main` then deploys.

## Checks

Full process: [docs/TESTING.md](docs/TESTING.md).

```bash
npm test          # unit tests (CSV import rules, role matrix, formatting)
npm run typecheck
npm run lint
npm run build
npm run test:db   # role/RLS checks in supabase/tests against the real database (needs SUPABASE_DB_URL)
npm run check     # everything above except test:db: run before every commit
```

## How access is enforced

Roles live in `employees.role`. The database enforces permissions, not just the screens:
- **RLS policies:**
  - signed-in employees can read the company directory
  - only admins can write employees
  - only the super-admin can write offices
  - only admins can read the audit log
- **`guard_employee_write` trigger:** only a super-admin can grant or change the super-admin role, and nobody can re-link login accounts.
- **`link_auth_user` trigger:** sign-up fails unless HR has already added the email, so strangers cannot create accounts.
- **`is_in_chain(manager, employee)`:** walks the reporting line. Approvals in later steps use it, so a manager can act for direct and indirect reports.
- **Audit:** every change to employees or offices is written to `audit_log`.

`src/lib/roles.ts` mirrors the access matrix so the UI hides what a role can't do.

## Project layout
```
src/app/login            email + code sign-in
src/app/(app)            signed-in screens: home, attendance, requests, people, me, team, admin
src/components           Venxr UI kit (buttons, cards, chips, avatar), nav, profile
src/lib                  Supabase clients, session, roles, CSV rules, formatting
supabase/migrations      database schema + RLS (source of truth)
supabase/tests           SQL role checks
scripts                  employee import, icon generator
```
