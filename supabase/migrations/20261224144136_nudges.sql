-- Nudges: how Yearn tells you that something is waiting when it is closed.
--
--   1. No nudge says what anyone wrote, or that something is about Repair.
--   2. The database decides. It asks `inbox()` and `our_repairs()` as the person who would be told, in the moment
--      before sending, so a nudge cannot disagree with the screen it opens.
--   3. You are told once. Nothing more about the same thing until you have been back.
--   4. Telling someone never gets in the way of what they are told about: if a nudge fails, the answer is still saved.
--
-- The Edge Function `nudge` delivers. It decides nothing.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- What each person wants to hear about. No row means everything below.
-- ---------------------------------------------------------------------------

create table public.nudge_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  answers boolean not null default true,
  messages boolean not null default true,
  plans boolean not null default true,
  checkins boolean not null default true,
  repair boolean not null default true,
  reminder boolean not null default true,
  reminder_at time(0) not null default '19:00',
  quiet boolean not null default true,
  quiet_from time(0) not null default '22:00',
  quiet_to time(0) not null default '08:00'
);
alter table public.nudge_settings enable row level security;
revoke all on public.nudge_settings from anon, authenticated;
grant select, insert, update on public.nudge_settings to authenticated;
create policy "what I hear about is mine" on public.nudge_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Behind the scenes: nothing here can be read through the API, not even by the person it is about.
-- ---------------------------------------------------------------------------

-- Where a nudge can be sent: a browser's push address, or an Android phone's token.
create table private.devices (
  address text primary key check (char_length(address) between 20 and 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('web', 'android')),
  key text check (char_length(key) <= 200),
  auth text check (char_length(auth) <= 100),
  seen_at timestamptz not null default now(),
  check (kind = 'android' or (key is not null and auth is not null))
);
create index devices_user on private.devices (user_id);

-- When someone last had Yearn in their hands, so they are not told what they have just seen. Never shown to a partner.
create table private.last_here (
  user_id uuid primary key references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);

create table private.nudges (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete cascade,
  kind text not null check (kind in ('answers', 'messages', 'plans', 'checkins', 'repair', 'reminder', 'joined', 'help', 'test')),
  ref text not null,
  created_at timestamptz not null default clock_timestamp(),
  send_after timestamptz not null,
  settled_at timestamptz,
  sent boolean not null default false -- false once settled: there was nothing left to tell
);
create unique index nudges_waiting on private.nudges (user_id, kind, ref) where settled_at is null;
-- One reminder a day, whatever else goes wrong.
create unique index nudges_one_reminder on private.nudges (user_id, ref) where kind = 'reminder';
create index nudges_due on private.nudges (send_after) where settled_at is null;
create index nudges_couple on private.nudges (couple_id);

-- Where the function is, and what proves that the database is calling. `url` is set by hand in each environment: see
-- docs/OPERATIONS.md. Until then nothing is sent. The function makes `web_keys` itself, so nobody ever handles them.
create table private.nudge_service (
  one boolean primary key default true check (one),
  url text,
  key text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  web_keys jsonb
);
insert into private.nudge_service default values;

alter table private.devices enable row level security;
alter table private.last_here enable row level security;
alter table private.nudges enable row level security;
alter table private.nudge_service enable row level security;
revoke all on private.devices, private.last_here, private.nudges, private.nudge_service from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Something happened
-- ---------------------------------------------------------------------------

create function private.other_member(p_couple uuid, p_user uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.couple_members m where m.couple_id = p_couple and m.user_id <> p_user and m.left_at is null
$$;

-- The short wait lets someone who has the app open see it there first, and several things in a row become one.
create function private.nudge(p_user uuid, p_couple uuid, p_kind text, p_ref text, p_wait interval default '20 seconds') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or not exists (select 1 from private.devices d where d.user_id = p_user) then return; end if;
  insert into private.nudges (user_id, couple_id, kind, ref, send_after)
  values (p_user, p_couple, p_kind, p_ref, clock_timestamp() + p_wait)
  on conflict do nothing;
exception when others then
  raise warning 'nudge: %', sqlstate;
end $$;

-- Passing says nothing, as everywhere else. A quiz or a game counts once, when the last question is answered.
create function private.nudge_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_couple uuid; v_source text; v_pack text; v_kind text; v_ref text := new.thread_id::text;
begin
  if new.passed or (tg_op = 'UPDATE' and not old.passed) then return null; end if;
  select t.couple_id, t.source, p.pack_id, k.kind into v_couple, v_source, v_pack, v_kind
  from public.threads t join public.prompts p on p.id = t.prompt_id left join public.packs k on k.id = p.pack_id
  where t.id = new.thread_id;
  if v_source = 'explore' and v_kind in ('quiz', 'game') then
    if exists (
      select 1 from public.prompts p where p.pack_id = v_pack and p.active and not exists (
        select 1 from public.threads t join public.answers a on a.thread_id = t.id and a.author_id = new.author_id
        where t.couple_id = v_couple and t.prompt_id = p.id)) then return null; end if;
    v_ref := 'pack:' || v_pack;
  end if;
  perform private.nudge(private.other_member(v_couple, new.author_id), v_couple, 'answers', v_ref);
  return null;
end $$;
create trigger nudge after insert or update of passed on public.answers for each row execute function private.nudge_answer();

create function private.nudge_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_couple uuid := private.thread_couple(new.thread_id);
begin
  perform private.nudge(private.other_member(v_couple, new.author_id), v_couple, 'messages', new.thread_id::text);
  return null;
end $$;
create trigger nudge after insert on public.messages for each row execute function private.nudge_message();

-- Whether it really is their turn is asked when it is sent, so these only say "look again".
create function private.nudge_repair() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_repair uuid; v_couple uuid;
begin
  if auth.uid() is null then return null; end if;
  v_repair := case when tg_table_name = 'repairs' then (to_jsonb(new) ->> 'id')::uuid else (to_jsonb(new) ->> 'repair_id')::uuid end;
  v_couple := private.repair_couple(v_repair);
  perform private.nudge(private.other_member(v_couple, auth.uid()), v_couple, 'repair', v_repair::text);
  return null;
end $$;
create trigger nudge after insert or update of status on public.repairs for each row execute function private.nudge_repair();
create trigger nudge after insert on public.repair_steps for each row execute function private.nudge_repair();
create trigger nudge_new after insert on public.repair_sides for each row when (new.ready_at is not null) execute function private.nudge_repair();
create trigger nudge after update on public.repair_sides for each row
  when ((new.ready_at, new.understood_at, new.confirmed_at, new.missing) is distinct from (old.ready_at, old.understood_at, old.confirmed_at, old.missing))
  execute function private.nudge_repair();

create function private.nudge_checkin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.nudge(private.other_member(new.couple_id, new.user_id), new.couple_id, 'checkins', new.week::text);
  return null;
end $$;
create trigger nudge after insert on public.checkins for each row execute function private.nudge_checkin();

-- A to-do counts when it is given to the other person. The step agreed in a repair does not: both were there.
create function private.nudge_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or new.owner_id is null or new.owner_id = auth.uid() or new.repair_id is not null or new.done_at is not null then return null; end if;
  if tg_op = 'UPDATE' and new.owner_id is not distinct from old.owner_id then return null; end if;
  perform private.nudge(private.other_member(new.couple_id, auth.uid()), new.couple_id, 'plans', 'task');
  return null;
end $$;
create trigger nudge after insert or update of owner_id on public.tasks for each row execute function private.nudge_task();

create function private.nudge_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.nudge(private.other_member(new.couple_id, new.created_by), new.couple_id, 'plans', 'date');
  return null;
end $$;
create trigger nudge after insert on public.events for each row execute function private.nudge_event();

create function private.nudge_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.nudge(private.other_member(new.couple_id, new.user_id), new.couple_id, 'joined', new.couple_id::text, '5 seconds');
  return null;
end $$;
create trigger nudge after insert on public.couple_members for each row execute function private.nudge_joined();

create function private.nudge_help() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.nudge(new.user_id, null, 'help', new.id::text);
  return null;
end $$;
create trigger nudge after update of reply on public.support_requests for each row
  when (new.reply is not null and new.reply is distinct from old.reply) execute function private.nudge_help();

-- ---------------------------------------------------------------------------
-- When
-- ---------------------------------------------------------------------------

-- The clock where someone is. A zone this database does not know counts as UTC.
create function private.clock_of(p_user uuid) returns timestamp
language plpgsql stable security definer set search_path = '' as $$
declare v_zone text;
begin
  select p.timezone into v_zone from public.profiles p where p.id = p_user;
  return now() at time zone coalesce(v_zone, 'UTC');
exception when others then return now() at time zone 'UTC';
end $$;

-- How long until quiet hours end where they are, or null when it is not quiet.
create function private.quiet_for(p_user uuid) returns interval
language plpgsql stable security definer set search_path = '' as $$
declare s public.nudge_settings; v timestamp := private.clock_of(p_user); v_end timestamp;
begin
  select * into s from public.nudge_settings n where n.user_id = p_user;
  if not coalesce(s.quiet, true) then return null; end if;
  s.quiet_from := coalesce(s.quiet_from, '22:00'); s.quiet_to := coalesce(s.quiet_to, '08:00');
  if s.quiet_from = s.quiet_to then return null; end if;
  if s.quiet_from < s.quiet_to then
    if v::time < s.quiet_from or v::time >= s.quiet_to then return null; end if;
  elsif v::time < s.quiet_from and v::time >= s.quiet_to then return null;
  end if;
  v_end := v::date + s.quiet_to;
  if v_end <= v then v_end := v_end + interval '1 day'; end if;
  return v_end - v;
end $$;

create function private.wants(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case p_kind
    when 'answers' then s.answers when 'messages' then s.messages when 'plans' then s.plans
    when 'checkins' then s.checkins when 'repair' then s.repair when 'reminder' then s.reminder end
  from public.nudge_settings s where s.user_id = p_user), true)
$$;

-- Once a day, at the time each person picked. Someone who has not opened Yearn for a week is left alone.
create function private.queue_reminders() returns void
language sql security definer set search_path = '' as $$
  insert into private.nudges (user_id, couple_id, kind, ref, send_after)
  select u.user_id, m.couple_id, 'reminder', ((c.clock - interval '3 hours')::date)::text, now()
  from (select distinct d.user_id from private.devices d) u
  join public.couple_members m on m.user_id = u.user_id and m.left_at is null
  join private.last_here h on h.user_id = u.user_id and h.at > now() - interval '7 days'
  left join public.nudge_settings s on s.user_id = u.user_id
  cross join lateral (select private.clock_of(u.user_id) as clock) c
  where coalesce(s.reminder, true)
    and c.clock::time >= coalesce(s.reminder_at, '19:00') and c.clock::time - coalesce(s.reminder_at, '19:00') < interval '30 minutes'
  on conflict do nothing
$$;

-- ---------------------------------------------------------------------------
-- What it says. Runs as the person who will read it, and returns nothing when there is nothing left to say.
-- ---------------------------------------------------------------------------

create function private.nudge_words(p_kind text, p_ref text, out title text, out body text, out path text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid(); v_clock timestamp := private.clock_of(v_me); v_day date := (v_clock - interval '3 hours')::date;
  v_name text; v_status text; v_thread_day date; v_turn int; v_new int; v_due int; v_lines text[] := '{}'; v_mine boolean; v_theirs boolean;
begin
  select p.display_name into v_name from public.profiles p where p.id = private.my_partner_id();
  if v_name is null and p_kind not in ('reminder', 'help', 'test') then return; end if;

  if p_kind = 'answers' and p_ref like 'pack:%' then
    path := '/explore/' || substr(p_ref, 6);
    select count(*) filter (where i.status = 'your_turn'), count(*) filter (where i.status = 'new') into v_turn, v_new
    from public.inbox() i where i.pack_id = substr(p_ref, 6);
    if v_turn > 0 then title := v_name || ' has finished a game'; body := 'Play your side to compare.';
    elsif v_new > 0 then title := 'You have both finished a game'; body := 'See how you compare.'; end if;

  elsif p_kind in ('answers', 'messages') then
    select i.status, i.day into v_status, v_thread_day from public.inbox() i where i.thread_id = p_ref::uuid;
    path := case when v_thread_day = v_day then '/today' else '/talk/' || p_ref end;
    if p_kind = 'messages' then
      if v_status = 'new' then title := v_name || ' wrote to you'; body := 'Open your conversation.'; end if;
    elsif v_status = 'your_turn' then title := v_name || ' has answered'; body := 'Answer to open it.';
    elsif v_status = 'new' then title := 'Your answers are open'; body := 'You have both answered.'; end if;

  elsif p_kind = 'repair' then
    path := '/repair/' || p_ref;
    if exists (select 1 from public.our_repairs(v_day) r where r.id = p_ref::uuid and r.turn = 'me') then
      title := 'Something is waiting for you'; body := 'Open Yearn when you have a quiet moment.';
    end if;

  elsif p_kind = 'checkins' then
    path := '/us/check-in';
    select s.mine, s.theirs into v_mine, v_theirs from public.checkin_status(p_ref::date) s;
    if v_theirs and v_day - p_ref::date < 9 then
      if v_mine then title := 'Your check-ins are open'; body := 'You have both done this week.';
      else title := v_name || ' has checked in'; body := 'Do yours to open both.'; end if;
    end if;

  elsif p_kind = 'plans' then
    path := '/plans';
    if p_ref = 'task' and exists (select 1 from public.tasks t where t.couple_id = private.my_couple_id() and t.owner_id = v_me and t.done_at is null) then
      title := v_name || ' gave you a to-do'; body := 'It is in your plans.';
    elsif p_ref = 'date' and exists (
      select 1 from public.events e where e.couple_id = private.my_couple_id() and e.created_by <> v_me
        and (e.yearly or coalesce(e.on_date, e.starts_at::date) >= v_day)) then
      title := v_name || ' added a date'; body := 'It is in your plans.';
    end if;

  elsif p_kind = 'joined' then
    path := '/today'; title := v_name || ' has joined you'; body := 'Your first question is ready.';

  elsif p_kind = 'help' then
    path := '/settings/help'; title := 'We have answered your question'; body := 'You asked us something in Help.';

  elsif p_kind = 'test' then
    path := '/settings/notifications'; title := 'Notifications work'; body := 'This is how Yearn will reach you.';

  elsif p_kind = 'reminder' and p_ref = v_day::text then
    path := '/today';
    select i.status into v_status from public.inbox() i where i.source = 'daily' and i.day = v_day;
    if v_status = 'your_turn' then v_lines := v_lines || (v_name || ' has answered today''s question');
    elsif v_status = 'open' or (v_status is null and private.pick_prompt(private.my_couple_id(), v_day) is not null) then
      v_lines := v_lines || 'Today''s question is ready'::text;
    end if;
    select count(*) into v_due from public.tasks t
    where t.couple_id = private.my_couple_id() and t.done_at is null and t.due_on = v_clock::date and (t.owner_id is null or t.owner_id = v_me);
    if v_due > 0 then v_lines := v_lines || (case when v_due = 1 then '1 to-do is due today' else v_due || ' to-dos are due today' end); end if;
    if exists (
      select 1 from public.events e
      cross join lateral (select coalesce(e.on_date, (e.starts_at + (v_clock - now() at time zone 'UTC')) at time zone 'UTC') as on_day) d
      where e.couple_id = private.my_couple_id() and (d.on_day::date = v_clock::date + 1
        or (e.yearly and to_char(d.on_day, 'MM-DD') = to_char(v_clock::date + 1, 'MM-DD')))) then
      v_lines := v_lines || 'You have something planned tomorrow'::text;
    end if;
    if exists (select 1 from public.our_repairs(v_day) r where r.turn = 'me' and r.status = 'settled' and r.revisit_on = v_day) then
      v_lines := v_lines || 'Something is waiting for you'::text;
    end if;
    title := v_lines[1];
    body := coalesce(nullif(array_to_string(v_lines[2:], '. '), ''), case
      when v_status = 'your_turn' then 'Answer to open it.' when title = 'Today''s question is ready' then 'It takes a few minutes.' else 'Open Yearn to see it.' end);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Sending
-- ---------------------------------------------------------------------------

create function private.check_nudge_key(p_key text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_key is null or not exists (select 1 from private.nudge_service s where s.key = p_key) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end $$;

-- Everything that is due, in words, once. Several things for one person become one nudge.
create function public.take_nudges(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid; v_quiet interval; v_here timestamptz; n private.nudges; w record; v_out jsonb := '[]';
  v_titles text[]; v_title text; v_body text; v_path text; v_tag text; v_channel text;
  v_claims text := current_setting('request.jwt.claims', true); v_sub text := current_setting('request.jwt.claim.sub', true);
begin
  perform private.check_nudge_key(p_key);
  if not pg_try_advisory_xact_lock(hashtext('yearn.nudges')) then return '{"messages":[]}'; end if;
  for v_user in select distinct x.user_id from private.nudges x where x.settled_at is null and x.send_after <= clock_timestamp() limit 200 loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user)::text, true), set_config('request.jwt.claim.sub', v_user::text, true);
    v_quiet := private.quiet_for(v_user);
    v_here := coalesce((select h.at from private.last_here h where h.user_id = v_user), '-infinity');
    v_titles := '{}';
    for n in select * from private.nudges x where x.user_id = v_user and x.settled_at is null and x.send_after <= clock_timestamp() order by x.id for update loop
      -- A reminder comes at a time the person chose, so quiet hours do not hold it.
      if n.kind not in ('reminder', 'test') and v_quiet is not null then
        update private.nudges x set send_after = clock_timestamp() + v_quiet where x.id = n.id; continue;
      end if;
      -- In the app this minute: look again in a minute, when we know whether they stayed to see it.
      if n.kind <> 'test' and v_here <= n.created_at and v_here > clock_timestamp() - interval '70 seconds' then
        update private.nudges x set send_after = clock_timestamp() + interval '1 minute' where x.id = n.id; continue;
      end if;
      update private.nudges x set settled_at = clock_timestamp() where x.id = n.id;
      continue when not private.wants(v_user, n.kind);
      continue when n.couple_id is distinct from private.my_couple_id() and n.kind not in ('help', 'test');
      continue when n.kind not in ('reminder', 'test') and (v_here > n.created_at or exists (
        select 1 from private.nudges o where o.user_id = v_user and o.kind = n.kind and o.ref = n.ref and o.sent and o.settled_at > v_here));
      begin
        select * into w from private.nudge_words(n.kind, n.ref);
      exception when others then raise warning 'nudge words: % %', n.kind, sqlstate; continue; -- one bad row must not hold up everyone else
      end;
      continue when w.title is null;
      update private.nudges x set sent = true where x.id = n.id;
      if not w.title = any (v_titles) then v_titles := v_titles || w.title::text; end if;
      v_body := w.body; v_path := w.path; v_tag := md5(n.kind || n.ref);
      v_channel := case when n.kind = 'reminder' then 'reminders' when n.kind = 'messages' then 'messages' else 'partner' end;
    end loop;
    continue when cardinality(v_titles) = 0;
    if cardinality(v_titles) = 1 then v_title := v_titles[1];
    else
      v_title := cardinality(v_titles) || ' things are waiting for you'; v_body := array_to_string(v_titles, '. ') || '.';
      v_path := '/today'; v_tag := md5('several'); v_channel := 'partner';
    end if;
    select v_out || coalesce(jsonb_agg(jsonb_build_object('kind', d.kind, 'address', d.address, 'key', d.key, 'auth', d.auth,
      'title', v_title, 'body', v_body, 'path', v_path, 'tag', v_tag, 'channel', v_channel)), '[]')
    into v_out from private.devices d where d.user_id = v_user;
  end loop;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true), set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return jsonb_build_object('messages', v_out, 'web_keys', (select s.web_keys from private.nudge_service s));
end $$;

-- A browser or phone that said it is gone.
create function public.drop_devices(p_key text, p_addresses text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_nudge_key(p_key);
  delete from private.devices d where d.address = any (p_addresses);
end $$;

-- The function makes the browser keys the first time it runs. The first pair wins, because every browser signs up to it.
create function public.keep_web_keys(p_key text, p_keys jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.check_nudge_key(p_key);
  update private.nudge_service set web_keys = p_keys where web_keys is null;
  select s.web_keys into v from private.nudge_service s;
  return v;
end $$;

create function private.send_nudges() returns void
language plpgsql security definer set search_path = '' as $$
declare s private.nudge_service;
begin
  select * into s from private.nudge_service;
  if s.url is null then return; end if;
  if s.web_keys is null or exists (select 1 from private.nudges n where n.settled_at is null and n.send_after <= clock_timestamp()) then
    perform net.http_post(url := s.url, body := '{}'::jsonb, timeout_milliseconds := 20000,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-nudge-key', s.key));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- What the app calls
-- ---------------------------------------------------------------------------

-- Only the addresses of the browsers' own push services are taken: our server is going to call them.
create function public.register_device(p_kind text, p_address text, p_key text default null, p_auth text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user();
begin
  if not coalesce(case p_kind
    when 'web' then p_address ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|google\.com/fcm|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/' and p_key ~ '^[A-Za-z0-9_-]{80,100}$' and p_auth ~ '^[A-Za-z0-9_-]{16,40}$'
    when 'android' then p_address ~ '^[A-Za-z0-9_:-]+$' and char_length(p_address) between 20 and 1000 end, false) then
    raise exception 'This device cannot get notifications.' using errcode = 'P0001', hint = 'bad_device';
  end if;
  -- The same phone, now in someone else's hands: it stops being the first person's.
  insert into private.devices (address, user_id, kind, key, auth) values (p_address, v_user, p_kind, p_key, p_auth)
  on conflict (address) do update set user_id = excluded.user_id, kind = excluded.kind, key = excluded.key, auth = excluded.auth, seen_at = now();
  delete from private.devices d where d.user_id = v_user and d.address not in (
    select k.address from private.devices k where k.user_id = v_user order by k.seen_at desc, k.address = p_address desc limit 10);
end $$;

create function public.forget_device(p_address text) returns void
language sql security definer set search_path = '' as $$
  delete from private.devices where address = p_address and user_id = auth.uid()
$$;

-- After a new password, only the device in your hand stays.
create function public.forget_other_devices(p_address text default null) returns void
language sql security definer set search_path = '' as $$
  delete from private.devices where user_id = auth.uid() and address is distinct from p_address
$$;

create function public.i_am_here() returns void
language sql security definer set search_path = '' as $$
  insert into private.last_here (user_id, at) select auth.uid(), clock_timestamp() where auth.uid() is not null
  on conflict (user_id) do update set at = excluded.at
$$;

create function public.web_push_key() returns text
language sql stable security definer set search_path = '' as $$
  select s.web_keys ->> 'public' from private.nudge_service s
$$;

create function public.test_nudge() returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user();
begin
  if not exists (select 1 from private.devices d where d.user_id = v_user) then
    raise exception 'Turn notifications on first.' using errcode = 'P0001', hint = 'no_device';
  end if;
  if exists (select 1 from private.nudges n where n.user_id = v_user and n.kind = 'test' and n.created_at > now() - interval '20 seconds') then return; end if;
  perform private.nudge(v_user, null, 'test', 'test', '0 seconds');
  perform private.send_nudges();
end $$;

revoke execute on function
  private.other_member(uuid, uuid), private.nudge(uuid, uuid, text, text, interval), private.nudge_answer(), private.nudge_message(),
  private.nudge_repair(), private.nudge_checkin(), private.nudge_task(), private.nudge_event(), private.nudge_joined(), private.nudge_help(),
  private.clock_of(uuid), private.quiet_for(uuid), private.wants(uuid, text), private.queue_reminders(), private.nudge_words(text, text),
  private.check_nudge_key(text), private.send_nudges() from public, anon, authenticated;
revoke execute on function
  public.take_nudges(text), public.drop_devices(text, text[]), public.keep_web_keys(text, jsonb), public.register_device(text, text, text, text),
  public.forget_device(text), public.forget_other_devices(text), public.i_am_here(), public.web_push_key(), public.test_nudge()
  from public, anon, authenticated;
grant execute on function public.take_nudges(text), public.drop_devices(text, text[]), public.keep_web_keys(text, jsonb) to service_role;
grant execute on function
  public.register_device(text, text, text, text), public.forget_device(text), public.forget_other_devices(text), public.i_am_here(),
  public.web_push_key(), public.test_nudge() to authenticated;

select cron.schedule('nudges', '20 seconds', 'select private.send_nudges()');
select cron.schedule('nudge-reminders', '*/5 * * * *', 'select private.queue_reminders()');
select cron.schedule('nudge-tidy', '17 3 * * *', $$
  delete from private.nudges where settled_at < now() - interval '14 days';
  delete from private.devices where seen_at < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '2 days';
$$);
