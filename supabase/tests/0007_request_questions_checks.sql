-- S4 add-on: questioning a pending request. Rolled back; success = "ALL CHECKS PASSED".
--
-- Org:  Head ── Lead ─┬─ Dev
--                     └─ Peer
--       HR (admin), Outsider (no manager)
begin;

do $$
declare
  v_mon date := (public.ist_today() + 7) - (extract(isodow from public.ist_today() + 7)::int - 1);
begin
  while extract(year from v_mon) <> extract(year from v_mon + 4) loop
    v_mon := v_mon + 7;
  end loop;
  perform set_config('q.mon', v_mon::text, true);
end $$;

create function pg_temp.expect_error(p_sql text, p_like text, p_label text) returns void
language plpgsql as $$
begin
  execute p_sql;
  raise exception 'CHECK FAILED: % was allowed', p_label;
exception when others then
  if sqlerrm like 'CHECK FAILED%' then raise; end if;
  if sqlerrm not ilike p_like then
    raise exception 'CHECK FAILED: % failed with an unexpected message: %', p_label, sqlerrm;
  end if;
end $$;
do $$ begin
  execute format('grant usage on schema %I to authenticated', pg_my_temp_schema()::regnamespace);
end $$;

insert into public.employees (id, email, full_name, role) values
  ('00000000-0000-0000-0000-0000000007a1', 'q-hr@example.test',   'Q HR',       'admin'),
  ('00000000-0000-0000-0000-0000000007a3', 'q-head@example.test', 'Q Head',     'manager'),
  ('00000000-0000-0000-0000-0000000007a4', 'q-lead@example.test', 'Q Lead',     'manager'),
  ('00000000-0000-0000-0000-0000000007a5', 'q-dev@example.test',  'Q Dev',      'employee'),
  ('00000000-0000-0000-0000-0000000007a6', 'q-peer@example.test', 'Q Peer',     'employee'),
  ('00000000-0000-0000-0000-0000000007a7', 'q-out@example.test',  'Q Outsider', 'employee');
update public.employees set manager_id = '00000000-0000-0000-0000-0000000007a3' where id = '00000000-0000-0000-0000-0000000007a4';
update public.employees set manager_id = '00000000-0000-0000-0000-0000000007a4'
 where id in ('00000000-0000-0000-0000-0000000007a5', '00000000-0000-0000-0000-0000000007a6');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000007b1', 'q-hr@example.test'),
  ('00000000-0000-0000-0000-0000000007b3', 'q-head@example.test'),
  ('00000000-0000-0000-0000-0000000007b4', 'q-lead@example.test'),
  ('00000000-0000-0000-0000-0000000007b5', 'q-dev@example.test'),
  ('00000000-0000-0000-0000-0000000007b6', 'q-peer@example.test'),
  ('00000000-0000-0000-0000-0000000007b7', 'q-out@example.test');

insert into public.leave_types (id, name, yearly_quota) values
  ('00000000-0000-0000-0000-0000000007c1', 'Q Test Casual', 5);
insert into public.leave_balances (employee_id, leave_type_id, year, entitled)
select e.id, '00000000-0000-0000-0000-0000000007c1', extract(year from current_setting('q.mon')::date), 5
  from public.employees e where e.email like 'q-%@example.test';

set local role authenticated;

-- ── Dev submits two requests; nobody has asked yet, so Dev can't "reply" ──
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b5","role":"authenticated"}', true);
do $$
declare m date := current_setting('q.mon')::date;
begin
  perform set_config('q.r1', public.submit_leave('00000000-0000-0000-0000-0000000007c1', m, m + 1, null, 'Wedding')::text, true);
  perform set_config('q.r2', public.submit_leave('00000000-0000-0000-0000-0000000007c1', m + 3, m + 3, null, 'Errand')::text, true);
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), 'Hello?'),
    '%Nobody has asked anything yet%', 'reply before any question');
  perform pg_temp.expect_error(
    format('insert into public.request_messages (request_id, author_id, body) values (%L, %L, ''x'')',
           current_setting('q.r1'), '00000000-0000-0000-0000-0000000007a5'),
    '%permission denied%', 'direct insert into request_messages');
end $$;

-- ── People who may not question ─────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b6","role":"authenticated"}', true);
do $$ begin
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), 'Why?'),
    '%doesn''t exist%', 'peer asking');
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b7","role":"authenticated"}', true);
do $$ begin
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), 'Why?'),
    '%doesn''t exist%', 'outsider asking');
end $$;
-- Skip-level sees the request but doesn't decide it while the lead is present.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b3","role":"authenticated"}', true);
do $$ begin
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), 'Why?'),
    '%Only the person who approves this request can question Q%', 'skip-level asking');
end $$;

-- ── The lead asks ───────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b4","role":"authenticated"}', true);
do $$
declare r record;
begin
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), '   '),
    '%Write your message%', 'blank question');
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), repeat('x', 501)),
    '%under 500%', 'question too long');
  if public.post_request_message(current_setting('q.r1')::uuid, '  Can you hand over the release checklist first?  ') <> 'asked' then
    raise exception 'CHECK FAILED: lead asking';
  end if;
  select * into r from public.approval_inbox('mine') where id = current_setting('q.r1')::uuid;
  if not r.awaiting_reply or r.message_count <> 1 then
    raise exception 'CHECK FAILED: inbox should show R1 waiting for a reply with 1 message (got %, %)', r.awaiting_reply, r.message_count;
  end if;
  if (select body from public.request_messages where request_id = current_setting('q.r1')::uuid) <> 'Can you hand over the release checklist first?' then
    raise exception 'CHECK FAILED: the question should be stored trimmed';
  end if;
  -- Asking is not a decision.
  if (select status from public.requests where id = current_setting('q.r1')::uuid) <> 'pending' then
    raise exception 'CHECK FAILED: asking changed the status';
  end if;
end $$;

-- ── Dev sees the question, is notified, and replies ─────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b5","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where kind = 'request_question' and request_id = current_setting('q.r1')::uuid and read_at is null;
  if n <> 1 then raise exception 'CHECK FAILED: dev should have 1 unread question notification (got %)', n; end if;
  select count(*) into n from public.request_messages where request_id = current_setting('q.r1')::uuid;
  if n <> 1 then raise exception 'CHECK FAILED: dev should see the question (got %)', n; end if;
  if not (select awaiting_reply from public.requests where id = current_setting('q.r1')::uuid) then
    raise exception 'CHECK FAILED: R1 should be awaiting the dev''s reply';
  end if;

  if public.post_request_message(current_setting('q.r1')::uuid, 'Yes, done. Asha has it.') <> 'replied' then
    raise exception 'CHECK FAILED: dev replying';
  end if;
  if (select awaiting_reply from public.requests where id = current_setting('q.r1')::uuid) then
    raise exception 'CHECK FAILED: the reply should clear awaiting_reply';
  end if;
  select count(*) into n from public.notifications where kind = 'request_question' and read_at is null;
  if n <> 0 then raise exception 'CHECK FAILED: replying should mark the question notification read'; end if;
end $$;

-- The peer (same manager) can't read the conversation.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b6","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.request_messages;
  if n <> 0 then raise exception 'CHECK FAILED: peer can read % messages', n; end if;
end $$;

-- ── The lead gets the reply, then approves ──────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b4","role":"authenticated"}', true);
do $$
declare n int;
begin
  select count(*) into n from public.notifications
   where kind = 'request_reply' and request_id = current_setting('q.r1')::uuid and read_at is null;
  if n <> 1 then raise exception 'CHECK FAILED: lead should have 1 unread reply notification (got %)', n; end if;
  if public.decide_request(current_setting('q.r1')::uuid, true) <> 'approved' then
    raise exception 'CHECK FAILED: approving after the conversation';
  end if;
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r1'), 'One more thing'),
    '%already approved%conversation is closed%', 'asking after a decision');
end $$;

-- ── HR can question any request; the dev's cancel closes it ─────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b1","role":"authenticated"}', true);
do $$ begin
  if public.post_request_message(current_setting('q.r2')::uuid, 'Is this the same week as the audit?') <> 'asked' then
    raise exception 'CHECK FAILED: HR asking';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007b5","role":"authenticated"}', true);
do $$ begin
  perform public.cancel_request(current_setting('q.r2')::uuid);
  perform pg_temp.expect_error(format('select public.post_request_message(%L, %L)', current_setting('q.r2'), 'Never mind'),
    '%already cancelled%', 'replying after cancelling');
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
