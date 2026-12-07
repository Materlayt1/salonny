begin;

create table public.mobile_push_devices (
  id uuid primary key default gen_random_uuid(),
  installation_id uuid not null unique,
  user_id uuid not null references public.users(id) on delete cascade,
  expo_token text not null unique check (expo_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,200}\]$'),
  platform text not null check (platform in ('android', 'ios')),
  refreshed_at timestamptz not null default now()
);
create index mobile_push_devices_user on public.mobile_push_devices(user_id, refreshed_at desc);

create table public.mobile_push_jobs (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.mobile_push_devices(id) on delete cascade,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  attempts integer not null default 0,
  run_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  lease_id uuid,
  ticket text,
  unique(notification_id, device_id)
);
create index mobile_push_jobs_ready on public.mobile_push_jobs(run_at);
create index mobile_push_jobs_device on public.mobile_push_jobs(device_id);
alter table public.mobile_push_devices enable row level security;
alter table public.mobile_push_jobs enable row level security;
revoke all on public.mobile_push_devices, public.mobile_push_jobs from public, anon, authenticated;

create function public.set_mobile_push_device(p_user uuid, p_installation uuid, p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null then
    delete from public.mobile_push_devices where user_id = p_user and installation_id = p_installation;
    return;
  end if;

  -- Use the existing owner lifecycle lock so a pending deletion and opt-in cannot race.
  perform public.lock_business_owner_lifecycle(p_user);
  if not exists (select 1 from public.users where id = p_user and deleted_at is null)
    or exists (select 1 from public.account_deletion_requests where user_id = p_user
      and status in ('requested', 'processing', 'completed')) then
    raise exception 'push_account_unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_token, 0));
  -- A replacement registration on the same installation or token drops old queued jobs.
  delete from public.mobile_push_devices
  where (installation_id = p_installation or expo_token = p_token)
    and (user_id, installation_id, expo_token, platform) is distinct from (p_user, p_installation, p_token, p_platform);
  insert into public.mobile_push_devices(user_id, installation_id, expo_token, platform)
  values (p_user, p_installation, p_token, p_platform)
  on conflict (installation_id) do update set refreshed_at = now();

  delete from public.mobile_push_devices where id in (
    select id from public.mobile_push_devices where user_id = p_user and installation_id <> p_installation
    order by refreshed_at desc, id offset 9
  );
end;
$$;

create function public.enqueue_mobile_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_expires timestamptz;
begin
  -- Only transactional types. Campaigns require a separate marketing flow.
  if new.type not in (
    'new_appointment', 'appointment_confirmed', 'appointment_pending', 'appointment_cancelled',
    'appointment_status_changed', 'appointment_cancelled_by_customer', 'appointment_rescheduled',
    'appointment_rescheduled_by_customer', 'appointment_business_status', 'appointment_reminder',
    'appointment_business_reminder', 'appointment_waitlist_available', 'appointment_waitlist_accepted', 'new_review', 'review_replied',
    'business_publication_changed'
  ) then return new; end if;

  v_expires := case
    when new.type = 'appointment_waitlist_available' then (new.data->>'expiresAt')::timestamptz
    when new.type in ('appointment_reminder', 'appointment_business_reminder') then (new.data->>'startsAt')::timestamptz
    else now() + interval '1 hour' end;

  insert into public.mobile_push_jobs(device_id, notification_id, expires_at)
  select d.id, new.id, v_expires from public.mobile_push_devices d
  join public.users u on u.id = d.user_id and u.deleted_at is null
  left join public.notification_preferences p on p.user_id = d.user_id
  where d.user_id = new.user_id and d.refreshed_at > now() - interval '30 days'
    and v_expires > now() and coalesce(p.push_enabled, true);
  return new;
end;
$$;
create trigger enqueue_mobile_push after insert on public.notifications
  for each row execute function public.enqueue_mobile_push();

create function public.claim_mobile_push(p_lease uuid, p_limit integer)
returns table(id uuid, expo_token text, ticket text, attempts integer, expires_at timestamptz)
language sql security definer set search_path = '' as $$
  with selected as (
    select j.id from public.mobile_push_jobs j
    join public.mobile_push_devices d on d.id = j.device_id
    join public.users u on u.id = d.user_id and u.deleted_at is null
    join public.notifications n on n.id = j.notification_id and n.user_id = d.user_id
    left join public.notification_preferences p on p.user_id = d.user_id
    left join public.appointments a on a.id = n.appointment_id
    where j.run_at <= now() and j.created_at > now() - interval '1 day' and j.attempts < 6
      and d.refreshed_at > now() - interval '30 days'
      and (j.ticket is not null or (j.expires_at > now() and coalesce(p.push_enabled, true)
        and (n.type not in ('appointment_reminder', 'appointment_business_reminder')
          or (a.status = 'confirmed' and a.starts_at = j.expires_at))
        and (n.type <> 'appointment_waitlist_available' or exists (
          select 1 from public.waitlist_entries w
          where w.id = (n.data->>'waitlistId')::uuid and w.status = 'offered' and w.offer_expires_at = j.expires_at
        ))
      ))
    order by j.run_at, j.id limit least(greatest(p_limit, 1), 100) for update of j skip locked
  ), claimed as (
    update public.mobile_push_jobs j set lease_id = p_lease, run_at = now() + interval '2 minutes',
      attempts = j.attempts + 1 from selected s where j.id = s.id
    returning j.*
  )
  select q.id, d.expo_token, q.ticket, q.attempts, q.expires_at
  from claimed q join public.mobile_push_devices d on q.device_id = d.id;
$$;

create function public.resolve_mobile_push(p_lease uuid, p_results jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Only delete the exact registration associated with an invalid ticket.
  delete from public.mobile_push_devices d using public.mobile_push_jobs j,
    jsonb_to_recordset(p_results) as result(id uuid, action text)
  where j.device_id = d.id and j.id = result.id and j.lease_id = p_lease and result.action = 'unregister';

  update public.mobile_push_jobs j
  set ticket = coalesce(result.ticket, j.ticket), lease_id = null,
    attempts = case when result.ticket is not null then 0 else j.attempts end,
    run_at = now() + case when result.ticket is not null or j.ticket is not null then interval '15 minutes'
      else make_interval(mins => (1 << least(j.attempts, 5))) end
  from jsonb_to_recordset(p_results) as result(id uuid, action text, ticket text)
  where j.id = result.id and j.lease_id = p_lease and result.action = 'retry';

  delete from public.mobile_push_jobs j using jsonb_to_recordset(p_results) as result(id uuid, action text)
  where j.id = result.id and j.lease_id = p_lease and result.action = 'finish';
end;
$$;

create index mobile_push_reminder_window on public.appointments(starts_at) where status = 'confirmed';
create unique index mobile_push_reminder_once on public.notifications(
  appointment_id, user_id, type, (data->>'startsAt')
) where type in ('appointment_reminder', 'appointment_business_reminder');

create function public.maintain_mobile_push()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.mobile_push_jobs where created_at < now() - interval '1 day';
  delete from public.mobile_push_devices d where refreshed_at < now() - interval '30 days'
    or exists (select 1 from public.users u where u.id = d.user_id and u.deleted_at is not null);

  insert into public.notifications(user_id, business_id, appointment_id, type, title, body, data)
  select u.id, a.business_id, a.id, r.type, 'Yaklaşan randevu',
    'Onaylanan randevunun başlamasına bir saatten az kaldı.', jsonb_build_object('startsAt', a.starts_at)
  from public.appointments a
  cross join lateral (
    select a.customer_user_id as user_id, 'appointment_reminder' as type
    union all
    select bm.user_id, 'appointment_business_reminder'
    from public.business_members bm where bm.business_id = a.business_id and bm.active
      and bm.role in ('OWNER', 'MANAGER') and bm.user_id is distinct from a.customer_user_id
  ) r
  join public.users u on u.id = r.user_id and u.deleted_at is null
  where a.status = 'confirmed' and a.starts_at > now() and a.starts_at <= now() + interval '1 hour'
    and not exists (select 1 from public.account_deletion_requests f
      where f.user_id = u.id and f.status in ('requested', 'processing', 'completed'))
  on conflict (appointment_id, user_id, type, (data->>'startsAt'))
    where type in ('appointment_reminder', 'appointment_business_reminder') do nothing;
end;
$$;

create function public.notify_business_appointment_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The customer cancellation RPC already informs the business.
  if auth.uid() is not null and auth.uid() = new.customer_user_id then return new; end if;
  insert into public.notifications(user_id, business_id, appointment_id, type, title, body, data)
  select bm.user_id, new.business_id, new.id, 'appointment_business_status', 'Randevu durumu güncellendi',
    case new.status when 'confirmed' then 'Randevu onaylandı.' when 'cancelled' then 'Randevu iptal edildi.'
      when 'completed' then 'Randevu tamamlandı.' when 'no_show' then 'Randevu gelmedi olarak işaretlendi.'
      else 'Randevu durumu değişti.' end,
    jsonb_build_object('status', new.status)
  from public.business_members bm where bm.business_id = new.business_id and bm.active
    and bm.role in ('OWNER', 'MANAGER') and bm.user_id is distinct from auth.uid()
    and bm.user_id is distinct from new.customer_user_id;
  return new;
end;
$$;
create trigger notify_business_appointment_status after update of status on public.appointments
  for each row when (new.status is distinct from old.status) execute function public.notify_business_appointment_status();

create function public.notify_waitlist_progress()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'offered' and new.offer_expires_at is not null then
    insert into public.notifications(user_id, business_id, type, title, body, data)
    select c.user_id, new.business_id, 'appointment_waitlist_available', 'Bekleme listende boş yer var',
      'Teklifi süre dolmadan randevularından inceleyebilirsin.',
      jsonb_build_object('waitlistId', new.id, 'expiresAt', new.offer_expires_at)
    from public.customers c where c.id = new.customer_id and c.business_id = new.business_id and c.user_id is not null;
  elsif new.status = 'accepted' and old.status is distinct from new.status then
    insert into public.notifications(user_id, business_id, type, title, body, data)
    select bm.user_id, new.business_id, 'appointment_waitlist_accepted', 'Bekleme listesi teklifi kabul edildi',
      'Kabul edilen teklifi işletme panelinden inceleyebilirsin.', jsonb_build_object('waitlistId', new.id)
    from public.business_members bm where bm.business_id = new.business_id and bm.active
      and bm.role in ('OWNER', 'MANAGER') and bm.user_id is distinct from auth.uid();
  end if;
  return new;
end;
$$;
create trigger notify_waitlist_progress after update of status, offer_expires_at on public.waitlist_entries
  for each row when (new.status in ('offered', 'accepted')
    and (old.status is distinct from new.status or old.offer_expires_at is distinct from new.offer_expires_at))
  execute function public.notify_waitlist_progress();

create function public.notify_visible_review_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if nullif(btrim(new.business_reply), '') is not null and new.moderation_status = 'approved'
    and (new.business_reply is distinct from old.business_reply or old.moderation_status <> 'approved') then
    insert into public.notifications(user_id, business_id, appointment_id, type, title, body)
    values(new.customer_user_id, new.business_id, new.appointment_id, 'review_replied',
      'Değerlendirmen yanıtlandı', 'İşletmenin yanıtını randevu geçmişinden inceleyebilirsin.');
  end if;
  return new;
end;
$$;
create trigger notify_visible_review_reply after update of business_reply, moderation_status on public.reviews
  for each row execute function public.notify_visible_review_reply();

create function public.notify_business_publication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('published', 'suspended') and not exists (
    select 1 from public.account_deletion_requests where user_id = new.owner_user_id
      and status in ('requested', 'processing', 'completed')
  ) then
    insert into public.notifications(user_id, business_id, type, title, body)
    values(new.owner_user_id, new.id, 'business_publication_changed', 'İşletmenin yayın durumu değişti',
      case new.status when 'published' then 'İşletmen Salonny’de yayına alındı.'
        else 'İşletmen yayından çekildi. Ayrıntıları işletme panelinden inceleyebilirsin.' end);
  end if;
  return new;
end;
$$;
create trigger notify_business_publication after update of status on public.businesses
  for each row when (old.status is distinct from new.status) execute function public.notify_business_publication();

create function public.revoke_deleted_user_push()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('requested', 'processing', 'completed') then
    delete from public.mobile_push_devices where user_id = new.user_id;
  end if;
  return new;
end;
$$;
create trigger revoke_deleted_user_push after insert or update of status on public.account_deletion_requests
  for each row execute function public.revoke_deleted_user_push();

revoke all on function public.set_mobile_push_device(uuid,uuid,text,text),
  public.claim_mobile_push(uuid,integer), public.resolve_mobile_push(uuid,jsonb),
  public.maintain_mobile_push(), public.enqueue_mobile_push(),
  public.notify_business_appointment_status(), public.notify_waitlist_progress(),
  public.notify_visible_review_reply(), public.notify_business_publication(),
  public.revoke_deleted_user_push() from public, anon, authenticated;
grant execute on function public.set_mobile_push_device(uuid,uuid,text,text),
  public.claim_mobile_push(uuid,integer), public.resolve_mobile_push(uuid,jsonb),
  public.maintain_mobile_push() to service_role;

commit;
