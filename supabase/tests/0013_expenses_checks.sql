-- M5 expense claims: submit, routing, approve/reject, pay, cancel, receipt privacy. Rolled back.
begin;

insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000013a1', 'ex-lead@example.test',    'EX Lead',    'manager', null),
  ('00000000-0000-0000-0000-0000000013a5', 'ex-hr@example.test',      'EX HR',      'admin',   null),
  ('00000000-0000-0000-0000-0000000013a6', 'ex-founder@example.test', 'EX Founder', 'manager', null);
insert into public.employees (id, email, full_name, role, manager_id) values
  ('00000000-0000-0000-0000-0000000013a2', 'ex-dev@example.test',  'EX Dev',  'employee', '00000000-0000-0000-0000-0000000013a1'),
  ('00000000-0000-0000-0000-0000000013a3', 'ex-peer@example.test', 'EX Peer', 'employee', '00000000-0000-0000-0000-0000000013a1');
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000013b' || substr(id::text, 36, 1))::uuid, email
  from public.employees where email like 'ex-%@example.test';

-- Uploaded receipts (one per person, in their own folder).
insert into storage.objects (bucket_id, name) values
  ('receipts', '00000000-0000-0000-0000-0000000013a2/taxi.jpg'),
  ('receipts', '00000000-0000-0000-0000-0000000013a2/lunch.jpg'),
  ('receipts', '00000000-0000-0000-0000-0000000013a3/peer.jpg'),
  ('receipts', '00000000-0000-0000-0000-0000000013a5/hr.jpg'),
  ('receipts', '00000000-0000-0000-0000-0000000013a6/founder.jpg');

set local role authenticated;

-- ---------------------------------------------------------------- Dev claims
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b2","role":"authenticated"}', true);
do $$
declare v uuid;
  procedure_ok boolean;
begin
  v := public.submit_expense('travel', 450.50, public.ist_today() - 2, 'Taxi to client office', '00000000-0000-0000-0000-0000000013a2/taxi.jpg');
  perform set_config('ex.taxi', v::text, true);
  perform set_config('ex.lunch', public.submit_expense('meals', 800, public.ist_today() - 1, 'Client lunch', '00000000-0000-0000-0000-0000000013a2/lunch.jpg')::text, true);

  -- Refusals: someone else's receipt, a receipt that was never uploaded, future date, too old, zero, paise.
  begin perform public.submit_expense('travel', 10, public.ist_today(), 'x', '00000000-0000-0000-0000-0000000013a3/peer.jpg');
        raise exception 'CHECK FAILED: used a colleague''s receipt';
  exception when raise_exception then if sqlerrm not like 'Attach the receipt%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_expense('travel', 10, public.ist_today(), 'x', '00000000-0000-0000-0000-0000000013a2/missing.jpg');
        raise exception 'CHECK FAILED: missing receipt accepted';
  exception when raise_exception then if sqlerrm not like 'The receipt upload didn''t finish%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_expense('travel', 10, public.ist_today() + 1, 'x', '00000000-0000-0000-0000-0000000013a2/taxi.jpg');
        raise exception 'CHECK FAILED: future date accepted';
  exception when raise_exception then if sqlerrm not like '%future%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_expense('travel', 10, public.ist_today() - 91, 'x', '00000000-0000-0000-0000-0000000013a2/taxi.jpg');
        raise exception 'CHECK FAILED: 91-day-old expense accepted';
  exception when raise_exception then if sqlerrm not like '%within 90 days%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_expense('travel', 0, public.ist_today(), 'x', '00000000-0000-0000-0000-0000000013a2/taxi.jpg');
        raise exception 'CHECK FAILED: zero amount accepted';
  exception when raise_exception then if sqlerrm not like 'Enter the amount%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  begin perform public.submit_expense('travel', 10.555, public.ist_today(), 'x', '00000000-0000-0000-0000-0000000013a2/taxi.jpg');
        raise exception 'CHECK FAILED: three decimals accepted';
  exception when raise_exception then if sqlerrm not like 'Use at most two decimals%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;

  -- Direct writes refused; can't approve own claim; can cancel own submitted claim.
  begin insert into public.expense_claims (employee_id, category, amount, expense_date, description, receipt_path)
        values (public.me(), 'other', 1, public.ist_today(), 'x', 'x');
        raise exception 'CHECK FAILED: direct insert accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.decide_expense(current_setting('ex.taxi')::uuid, true, null);
        raise exception 'CHECK FAILED: approved own claim';
  exception when insufficient_privilege then null; end;
  perform public.cancel_expense(current_setting('ex.lunch')::uuid);
  if (select status from public.expense_claims where id = current_setting('ex.lunch')::uuid) <> 'cancelled' then
    raise exception 'CHECK FAILED: cancel'; end if;

  -- Receipts: own folder readable.
  if (select count(*) from storage.objects where bucket_id = 'receipts' and name like '00000000-0000-0000-0000-0000000013a2/%') <> 2 then
    raise exception 'CHECK FAILED: claimant can''t read own receipts'; end if;
end $$;

-- ---------------------------------------------------------------- Peer: sees nothing, decides nothing
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b3","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.expense_claims where employee_id = '00000000-0000-0000-0000-0000000013a2') then
    raise exception 'CHECK FAILED: peer reads a colleague''s claims'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'receipts' and name like '00000000-0000-0000-0000-0000000013a2/%') then
    raise exception 'CHECK FAILED: peer reads a colleague''s receipts'; end if;
  begin perform public.decide_expense(current_setting('ex.taxi')::uuid, true, null);
        raise exception 'CHECK FAILED: peer approved';
  exception when raise_exception then if sqlerrm like 'CHECK FAILED%' then raise; end if; end;
end $$;

-- ---------------------------------------------------------------- Lead: notified, sees receipt, approves; can't pay
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b1","role":"authenticated"}', true);
do $$
begin
  if not exists (select 1 from public.my_notifications(50) where expense_id = current_setting('ex.taxi')::uuid and kind = 'expense_submitted') then
    raise exception 'CHECK FAILED: manager not notified'; end if;
  if (select count(*) from public.expense_inbox() where id = current_setting('ex.taxi')::uuid) <> 1 then
    raise exception 'CHECK FAILED: claim missing from the manager''s inbox'; end if;
  if (select count(*) from storage.objects where bucket_id = 'receipts' and name = '00000000-0000-0000-0000-0000000013a2/taxi.jpg') <> 1 then
    raise exception 'CHECK FAILED: manager can''t see the receipt'; end if;
  begin perform public.decide_expense(current_setting('ex.taxi')::uuid, false, ' ');
        raise exception 'CHECK FAILED: rejection without reason';
  exception when raise_exception then if sqlerrm not like 'Add a reason%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  if public.decide_expense(current_setting('ex.taxi')::uuid, true, 'OK') <> 'approved' then raise exception 'CHECK FAILED: approve'; end if;
  begin perform public.mark_expense_paid(current_setting('ex.taxi')::uuid, 'UPI-1');
        raise exception 'CHECK FAILED: a manager marked a claim paid';
  exception when insufficient_privilege then null; end;
end $$;

-- ---------------------------------------------------------------- HR pays; can't pay twice or pay own claim
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b5","role":"authenticated"}', true);
do $$
begin
  perform public.mark_expense_paid(current_setting('ex.taxi')::uuid, 'NEFT 12345');
  if (select status::text || '/' || payment_reference from public.expense_claims where id = current_setting('ex.taxi')::uuid) <> 'paid/NEFT 12345' then
    raise exception 'CHECK FAILED: paid'; end if;
  begin perform public.mark_expense_paid(current_setting('ex.taxi')::uuid, null);
        raise exception 'CHECK FAILED: paid twice';
  exception when raise_exception then if sqlerrm not like 'Only approved claims%' then raise exception 'CHECK FAILED: %', sqlerrm; end if; end;
  perform set_config('ex.hrown', public.submit_expense('supplies', 99, public.ist_today(), 'Stationery', '00000000-0000-0000-0000-0000000013a5/hr.jpg')::text, true);
end $$;

-- The founder (no manager): routed to HR, not to a random manager.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b6","role":"authenticated"}', true);
do $$ begin
  perform set_config('ex.founder', public.submit_expense('travel', 5000, public.ist_today(), 'Flight', '00000000-0000-0000-0000-0000000013a6/founder.jpg')::text, true);
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b1","role":"authenticated"}', true);
do $$ begin
  if public.can_decide_expense(current_setting('ex.founder')::uuid) then raise exception 'CHECK FAILED: a manager can decide the founder''s claim'; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b5","role":"authenticated"}', true);
do $$ begin
  if not exists (select 1 from public.my_notifications(50) where expense_id = current_setting('ex.founder')::uuid) then
    raise exception 'CHECK FAILED: HR not notified of the founder''s claim'; end if;
  if public.can_decide_expense(current_setting('ex.hrown')::uuid) then raise exception 'CHECK FAILED: HR can decide their own claim'; end if;
  if exists (select 1 from public.expense_inbox() where id = current_setting('ex.hrown')::uuid) then
    raise exception 'CHECK FAILED: own claim in HR''s inbox'; end if;
end $$;

-- ---------------------------------------------------------------- Dev sees the paid notification with the amount
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000013b2","role":"authenticated"}', true);
do $$ begin
  if not exists (select 1 from public.my_notifications(50) where kind = 'expense_paid' and expense_amount = 450.50 and expense_category = 'travel') then
    raise exception 'CHECK FAILED: paid notification'; end if;
  raise notice 'ALL CHECKS PASSED';
end $$;
rollback;
