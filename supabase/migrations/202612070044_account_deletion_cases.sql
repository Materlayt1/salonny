begin;

-- A case survives the deletion of auth.users and the original request. Its
-- subject is cleared when the removal and the applicant response are recorded.
create table public.account_deletion_cases (
  request_id uuid primary key,
  subject_user_id uuid,
  requested_at timestamptz not null,
  started_at timestamptz not null default now(),
  started_by uuid not null,
  completed_at timestamptz,
  completed_by uuid,
  verification_reference uuid,
  check (
    (subject_user_id is not null and completed_at is null and completed_by is null and verification_reference is null)
    or (subject_user_id is null and completed_at is not null and completed_by is not null and verification_reference is not null)
  )
);
create index account_deletion_cases_started_idx on public.account_deletion_cases (started_at, request_id);
create index account_deletion_cases_completed_idx on public.account_deletion_cases (completed_at desc, request_id desc)
  where completed_at is not null;
create index account_deletion_requests_pending_at_idx on public.account_deletion_requests (requested_at, id)
  where status in ('requested', 'processing');
create index account_deletion_requests_recent_by_user_idx on public.account_deletion_requests (user_id, requested_at desc, id desc);
alter table public.account_deletion_cases enable row level security;
revoke all on public.account_deletion_cases from public, anon, authenticated;

create function public.list_account_deletion_cases(p_completed boolean, p_offset integer)
returns table (
  request_id uuid, subject_user_id uuid, requested_at timestamptz, status text,
  started_at timestamptz, completed_at timestamptz, verification_reference uuid, identity_removed boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_completed then
    return query select c.request_id, c.subject_user_id, c.requested_at, 'completed'::text,
      c.started_at, c.completed_at, c.verification_reference, true
    from public.account_deletion_cases c where c.completed_at is not null
    order by c.completed_at desc, c.request_id desc offset greatest(p_offset, 0) limit 26;
  else
    return query with active as (
      select r.id, r.user_id, r.requested_at, r.status, c.started_at
      from public.account_deletion_requests r
      left join public.account_deletion_cases c on c.request_id = r.id
      where r.status in ('requested', 'processing') and c.completed_at is null
      union all
      select c.request_id, c.subject_user_id, c.requested_at, 'processing'::text, c.started_at
      from public.account_deletion_cases c
      where c.completed_at is null and not exists (select 1 from public.account_deletion_requests r where r.id = c.request_id)
    ), page as (
      select a.* from active a order by a.requested_at, a.id offset greatest(p_offset, 0) limit 26
    )
    select q.id, q.user_id, q.requested_at, q.status, q.started_at, null::timestamptz, null::uuid,
      not exists (select 1 from auth.users a where a.id = q.user_id)
      and not exists (select 1 from public.users u where u.id = q.user_id)
    from page q order by q.requested_at, q.id;
  end if;
end;
$$;

create function public.start_account_deletion_case(p_request uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_target uuid;
  v_date timestamptz;
  v_state text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select r.user_id into v_target from public.account_deletion_requests r where r.id = p_request;
  if not found then raise exception 'request_not_open' using errcode = '22023'; end if;
  if v_target = auth.uid() or exists (select 1 from public.users u where u.id = v_target and u.role = 'ADMIN') then
    raise exception 'protected_account' using errcode = '42501';
  end if;
  perform public.lock_business_owner_lifecycle(v_target);
  select r.status, r.requested_at into v_state, v_date
  from public.account_deletion_requests r where r.id = p_request and r.user_id = v_target for update;
  if not found or v_state not in ('requested', 'processing') then
    raise exception 'request_not_open' using errcode = '22023';
  end if;
  insert into public.account_deletion_cases(request_id, subject_user_id, requested_at, started_by)
  values (p_request, v_target, v_date, auth.uid()) on conflict (request_id) do nothing;
  if v_state = 'requested' then
    update public.account_deletion_requests set status = 'processing' where id = p_request;
  end if;
  return p_request;
end;
$$;

create function public.finish_account_deletion_case(p_request uuid, p_reference uuid, p_records_reviewed boolean, p_response_sent boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_case public.account_deletion_cases%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_reference is null or p_records_reviewed is not true or p_response_sent is not true then
    raise exception 'verification_required' using errcode = '22023';
  end if;
  select * into v_case from public.account_deletion_cases where request_id = p_request for update;
  if not found then raise exception 'case_not_started' using errcode = '22023'; end if;
  if v_case.completed_at is not null then
    if v_case.verification_reference = p_reference then return p_request; end if;
    raise exception 'case_already_completed' using errcode = '22023';
  end if;
  -- A soft-deleted user row or a self-reported checkbox cannot close a case.
  if exists (select 1 from auth.users a where a.id = v_case.subject_user_id)
    or exists (select 1 from public.users u where u.id = v_case.subject_user_id) then
    raise exception 'account_still_present' using errcode = '55000';
  end if;
  update public.account_deletion_cases set
    subject_user_id = null, completed_at = now(), completed_by = auth.uid(), verification_reference = p_reference
    where request_id = p_request;
  return p_request;
end;
$$;

revoke all on function public.list_account_deletion_cases(boolean, integer),
  public.start_account_deletion_case(uuid), public.finish_account_deletion_case(uuid, uuid, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.list_account_deletion_cases(boolean, integer),
  public.start_account_deletion_case(uuid), public.finish_account_deletion_case(uuid, uuid, boolean, boolean) to authenticated;

commit;
