-- migrate: commit-first
-- Venxr People: the HR exec role (decision-log #16). Same rights as HR (admin); the
-- regularisation rules in 0021 treat the two differently. Kept in its own file because
-- Postgres can't use a new enum value in the transaction that adds it.
alter type public.app_role add value if not exists 'hr_exec' after 'admin';
