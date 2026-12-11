# Venxr People

Venxr's HR app: GPS attendance, leave, WFH, org chart, badges, goals and appraisals.
It is an installable web app (PWA): employees open the link and tap **Add to Home Screen**. No app store is needed.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS v4 with the Venxr theme · Supabase (Postgres, email + password auth, row-level security) · hosted on Vercel.

## Live app

**<https://venxr-people-liart.vercel.app>**: Vercel project `harshal19/venxr-people`, connected to `hnimje14/venxr_pune`. Every push to `main` deploys automatically in about 2 minutes. Check what's live at [`/api/health`](https://venxr-people-liart.vercel.app/api/health); `commit` is the deployed commit.

`venxr-people.vercel.app` (without `-liart`) is **someone else's** app. Don't share it.

Database changes are not deployed by Vercel: apply new migrations with `npm run db:migrate`.

## Repository

The main repository is **[hnimje14/venxr_pune](https://github.com/hnimje14/venxr_pune)**. Vercel deploys and GitHub Actions run from its `main` branch.

```bash
git clone https://github.com/hnimje14/venxr_pune.git
cd venxr_pune
```

The first repository, [Nahush21/Hr_App_for_Venxr](https://github.com/Nahush21/Hr_App_for_Venxr), is kept only as an archive (history up to 10 Dec 2026, 17:42) and isn't updated. A clone that still has it can keep it as a second remote:

```bash
git remote -v                      # origin → hnimje14/venxr_pune; hr_app → the archive (optional)
git branch -u origin/main main     # make sure main pushes to venxr_pune
```

**Collaborators:** pushing needs write access to `hnimje14/venxr_pune`. The owner adds people under GitHub → Settings → Collaborators.

## Build steps

Scope comes from the [PRD](PM/PRD.md). Build order, gates and cut rules are in the **[implementation map](docs/IMPLEMENTATION_MAP.md)**. A slice is switched on only after its tests and phone checks pass.

| Slice | Module | Status |
|---|---|---|
| S0 | Foundation: login, roles, profiles, directory, employee import (M0) + live setup | built, going live |
| S1–S2 | M1 Offices, consent, GPS check-in/out, missed punch | |
| S3–S4 | M2 Leave setup + proration, requests, approvals, notifications | |
| S5 | M3 WFH + monthly limit + remote check-in | |
| S6 | M1 Regularisation | |
| S7 | Team views, CSV export, leave calendar | |
| S8 | M7 Org chart (P1) | |
| S9 | M6 Policy centre (P1, only if P0 is green by Fri 10:00) | |
| ― | M4 Badges, M5 Expenses, M8 Appraisal, M9 Goals | design only (decision log #1, #10) |

## Setup

### 1. Supabase project
1. Create a project at [supabase.com](https://supabase.com). Choose the **Mumbai (ap-south-1)** region.
2. **Migrations:** `npm run db:migrate` (needs `.env.local`, step 2 below).
3. **Checks:** `npm run test:db`: every file must pass; they leave no data behind.
4. **Authentication → Providers → Email:** keep it enabled and set the minimum password length to 8. No email template is needed: first passwords come from `npm run passwords`.
5. **Authentication → URL configuration:** set the Site URL to the deployed Vercel URL.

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
Import **`hnimje14/venxr_pune`** in Vercel (Add New → Project) and add the same three environment variables. Every push to `main` then deploys to production, and every other branch gets a preview link.

### 5. Pop-up notifications (Web Push)
Pop-ups are optional; the in-app list works without them.
1. Generate keys once: `npx web-push generate-vapid-keys`.
2. Store them, either way:
   - **Database (no Vercel access needed):** Supabase → SQL editor: `select public.set_push_keys('<public key>', '<private key>', 'mailto:hr@venxr.com');`. Only the server (service key) can read the private key.
   - **Vercel:** environment variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, then redeploy. These win over the database values.
3. Tell the database where the app lives (Supabase → SQL editor): `select public.set_push_app_url('https://venxr-people-liart.vercel.app');`. Migration 0026 enables `pg_net`, which the database uses to call `/api/push` for each new notification.
4. Each person turns pop-ups on under **Notifications → Pop-up notifications**. On an iPhone the app has to be added to the Home Screen first (iOS 16.4+).

If the Vercel project was created from the archived `Nahush21/Hr_App_for_Venxr`, reconnect it under Vercel → Project → Settings → Git → **Connected Git Repository**; otherwise new pushes won't deploy.

**CI secrets** live in the repository on GitHub: in `hnimje14/venxr_pune` → Settings → Secrets and variables → Actions, add `SUPABASE_DB_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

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

### Database commands
```bash
npm run db:migrate -- --status    # which migrations this database has
npm run db:migrate -- --dry-run   # apply pending + run all checks, then roll back (changes nothing)
npm run db:migrate                # apply pending migrations for real (each in its own transaction)
npm run backup                    # export every table to backups/ (git-ignored)
npm run passwords -- <email…>|--new  # temporary passwords → data/passwords-*.csv (git-ignored)
```
The database in `SUPABASE_DB_URL` is the one affected. Check the project id the command prints before applying.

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
