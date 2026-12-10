-- Venxr People — S4 addition: the approver can ask a question before deciding,
-- and the requester replies (request thread). Reconstructed from the database where
-- it was first applied; function bodies are copied verbatim.

alter table public.requests add column awaiting_reply boolean not null default false;

create table public.request_messages (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  author_id  uuid references public.employees (id) on delete set null,
  body       text not null check (length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index request_messages_request_idx on public.request_messages (request_id, created_at);

create trigger request_messages_audit after insert or update or delete on public.request_messages
  for each row execute function public.write_audit();

alter table public.request_messages enable row level security;
create policy request_messages_read on public.request_messages
  for select to authenticated using (exists (select 1 from public.requests r where r.id = request_messages.request_id));

revoke all on public.request_messages from anon;
revoke insert, update, delete, truncate, references, trigger on public.request_messages from authenticated;
grant select on public.request_messages to authenticated;
grant all on public.request_messages to service_role;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'request_submitted', 'request_approved', 'request_rejected', 'request_question', 'request_reply']));

-- The inbox now shows whether a question is waiting and how many messages there are.
drop function public.approval_inbox(text);
CREATE OR REPLACE FUNCTION public.approval_inbox(p_scope text DEFAULT 'mine'::text)
 RETURNS TABLE(id uuid, kind request_kind, requester_id uuid, requester_name text, requester_photo text, leave_type text, start_date date, end_date date, half half_day, days numeric, reason text, created_at timestamp with time zone, awaiting_reply boolean, message_count integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select r.id, r.kind, r.requester_id, e.full_name, e.photo_url, t.name::text,
         r.start_date, r.end_date, r.half, r.days, r.reason, r.created_at, r.awaiting_reply,
         (select count(*)::integer from request_messages m where m.request_id = r.id)
    from requests r
    join employees e on e.id = r.requester_id
    left join leave_types t on t.id = r.leave_type_id
   where r.status = 'pending'
     and case when p_scope = 'all' then can_decide(r.id) else is_routed_to_me(r.id) end
   order by r.created_at
$function$;

CREATE OR REPLACE FUNCTION public.post_request_message(p_request_id uuid, p_body text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_me  uuid := me();
  r     requests;
  v_who text;
begin
  if v_me is null then
    raise exception 'Sign in again to continue.' using errcode = 'insufficient_privilege';
  end if;
  p_body := nullif(trim(p_body), '');
  if p_body is null then raise exception 'Write your message first.'; end if;
  if length(p_body) > 500 then raise exception 'Keep the message under 500 characters.'; end if;

  -- Row lock: keeps awaiting_reply consistent with a decision or a cancel happening at the same time.
  select * into r from requests where id = p_request_id for update;
  if not found or not (r.requester_id = v_me or is_admin() or is_in_chain(v_me, r.requester_id)) then
    raise exception 'This request doesn''t exist.';
  end if;
  if r.status <> 'pending' then
    raise exception 'This request is already %, so the conversation is closed.', r.status;
  end if;

  if r.requester_id = v_me then
    if not exists (select 1 from request_messages where request_id = r.id and author_id <> v_me) then
      raise exception 'Nobody has asked anything yet. Your reason is already with your manager.';
    end if;

    insert into request_messages (request_id, author_id, body) values (r.id, v_me, p_body);
    update requests set awaiting_reply = false where id = r.id;

    -- Tell everyone who asked (and is still active) that there's an answer.
    insert into notifications (recipient_id, request_id, kind, actor_id)
    select distinct m.author_id, r.id, 'request_reply', v_me
      from request_messages m
      join employees e on e.id = m.author_id and e.active
     where m.request_id = r.id and m.author_id <> v_me;
    update notifications set read_at = now()
     where request_id = r.id and recipient_id = v_me and kind = 'request_question' and read_at is null;
    return 'replied';
  end if;

  if not can_decide(r.id) then
    select split_part(full_name, ' ', 1) into v_who from employees where id = r.requester_id;
    raise exception 'Only the person who approves this request can question %.', v_who
      using errcode = 'insufficient_privilege';
  end if;

  insert into request_messages (request_id, author_id, body) values (r.id, v_me, p_body);
  update requests set awaiting_reply = true where id = r.id;
  insert into notifications (recipient_id, request_id, kind, actor_id)
  values (r.requester_id, r.id, 'request_question', v_me);
  update notifications set read_at = now()
   where request_id = r.id and recipient_id = v_me and kind = 'request_reply' and read_at is null;
  return 'asked';
end $function$;

revoke execute on function public.approval_inbox(p_scope text) from public, anon;
grant execute on function public.approval_inbox(p_scope text) to authenticated;
revoke execute on function public.post_request_message(p_request_id uuid, p_body text) from public, anon;
grant execute on function public.post_request_message(p_request_id uuid, p_body text) to authenticated;
