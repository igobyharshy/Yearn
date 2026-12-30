-- Yearn foundation schema.
--
-- The privacy model, in four rules:
--   1. Everything two people share hangs off a `couples` row. A couple holds at most two people, ever.
--   2. Row level security only opens a couple's content to its two *current* members.
--   3. Ending a couple closes that row for good. Pairing again always makes a new couple, so an
--      earlier partner's answers cannot appear in a later relationship.
--   4. You see your partner's answer to a prompt only after giving your own.
-- After a couple ends, each person can still read and delete what they wrote themselves, nothing else.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- Nothing is reachable without signing in unless it is granted by name.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- People and couples
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  shape text not null default 'clover'
    check (shape in ('clover', 'cookie', 'sunny', 'flower', 'pebble', 'gem', 'burst', 'heart')),
  birthday date,
  timezone text not null default 'UTC',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  together_since date,
  stage text check (stage in ('dating', 'engaged', 'married')),
  living text check (living in ('together', 'apart')),
  depth text not null default 'mixed' check (depth in ('light', 'mixed', 'deep')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (couple_id, user_id)
);
create unique index couple_members_one_active on public.couple_members (user_id) where left_at is null;

create function private.guard_couple_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.couples c where c.id = new.couple_id and c.ended_at is null for update;
  if not found then
    raise exception 'This couple has ended.' using errcode = 'P0001', hint = 'couple_ended';
  end if;
  if (select count(*) from public.couple_members m where m.couple_id = new.couple_id) >= 2 then
    raise exception 'This couple already has two people.' using errcode = 'P0001', hint = 'couple_full';
  end if;
  return new;
end $$;
create trigger guard_couple_members before insert on public.couple_members
  for each row execute function private.guard_couple_members();

-- If one person's account disappears by any route, the space they shared ends with it.
create function private.end_couple_on_departure() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.left_at is null then perform private.end_couple(old.couple_id); end if;
  return null;
end $$;
create trigger end_couple_on_departure after delete on public.couple_members
  for each row execute function private.end_couple_on_departure();

create table public.invites (
  code text primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create index invites_couple on public.invites (couple_id);

-- Who am I with? Security definer, so policies can ask without recursing into couple_members.
create function private.my_couple_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.couple_id from public.couple_members m
  where m.user_id = (select auth.uid()) and m.left_at is null
$$;

create function private.my_partner_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.couple_members m
  where m.couple_id = private.my_couple_id()
    and m.user_id <> (select auth.uid()) and m.left_at is null
$$;

create function private.was_member(p_couple uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members m
    where m.couple_id = p_couple and m.user_id = (select auth.uid()))
$$;

-- ---------------------------------------------------------------------------
-- Content library
-- ---------------------------------------------------------------------------

create table public.topics (
  slug text primary key,
  label text not null,
  description text not null,
  sensitive boolean not null default false,
  position int not null default 0
);

create table public.packs (
  id text primary key,
  kind text not null check (kind in ('conversation', 'quiz', 'game', 'journey')),
  title text not null,
  description text not null,
  topic text not null references public.topics (slug),
  position int not null default 0,
  active boolean not null default true
);

create table public.prompts (
  id text primary key,
  kind text not null check (kind in ('open', 'choice', 'this_or_that', 'most_likely')),
  topic text not null references public.topics (slug),
  depth text not null default 'light' check (depth in ('light', 'deep')),
  body text not null,
  -- [{ "id": "a", "label": "..." }]. Every kind except `open` also accepts "both" and "neither".
  options jsonb not null default '[]',
  follow_up text,
  stages text[],
  living text[],
  daily boolean not null default true,
  pack_id text references public.packs (id),
  pack_position int,
  active boolean not null default true
);
create index prompts_topic on public.prompts (topic);
create index prompts_pack on public.prompts (pack_id, pack_position);

create table public.topic_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null references public.topics (slug) on delete cascade,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic)
);
create index topic_preferences_topic on public.topic_preferences (topic);

create table public.prompt_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete cascade,
  prompt_id text not null references public.prompts (id) on delete cascade,
  reason text not null check (reason in ('not_us', 'too_personal', 'answered_before', 'too_shallow', 'not_now', 'loved_it')),
  skipped boolean not null default false,
  created_at timestamptz not null default now()
);
create index prompt_feedback_couple on public.prompt_feedback (couple_id, prompt_id);
create index prompt_feedback_user on public.prompt_feedback (user_id);
create index prompt_feedback_prompt on public.prompt_feedback (prompt_id);

-- ---------------------------------------------------------------------------
-- Conversations: one thread per prompt per couple
-- ---------------------------------------------------------------------------

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  prompt_id text not null references public.prompts (id),
  source text not null check (source in ('daily', 'explore')),
  day date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((source = 'daily') = (day is not null))
);
create unique index threads_one_daily on public.threads (couple_id, day) where source = 'daily';
-- A couple is never asked the same thing twice.
create unique index threads_no_repeats on public.threads (couple_id, prompt_id);
create index threads_prompt on public.threads (prompt_id);
create index threads_created_by on public.threads (created_by);

create table public.answers (
  id uuid primary key,
  thread_id uuid not null references public.threads (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text check (char_length(body) <= 4000),
  choice text check (char_length(choice) <= 40),
  media_path text,
  media_kind text check (media_kind in ('photo', 'voice')),
  passed boolean not null default false,
  answered_at timestamptz not null,           -- when the person pressed send, even if offline
  saved_at timestamptz not null default now(), -- when it reached us
  edited_at timestamptz,
  on_time boolean not null default true,
  unique (thread_id, author_id),
  check ((media_path is null) = (media_kind is null)),
  check (passed = (body is null and choice is null and media_path is null))
);
create index answers_author on public.answers (author_id);

create table public.messages (
  id uuid primary key,
  thread_id uuid not null references public.threads (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_thread on public.messages (thread_id, created_at);
create index messages_author on public.messages (author_id);

create table public.reactions (
  thread_id uuid not null references public.threads (id) on delete cascade,
  target_id uuid not null, -- an answer or a message in the thread
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('love', 'laugh', 'same', 'wow', 'hug', 'more')),
  created_at timestamptz not null default now(),
  primary key (target_id, user_id)
);
create index reactions_thread on public.reactions (thread_id);
create index reactions_user on public.reactions (user_id);

create table public.thread_reads (
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index thread_reads_user on public.thread_reads (user_id);

create function private.thread_couple(p_thread uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select t.couple_id from public.threads t where t.id = p_thread
$$;

-- True once I have really answered. Passing does not open my partner's answer.
create function private.has_answered(p_thread uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.answers a
    where a.thread_id = p_thread and a.author_id = (select auth.uid()) and not a.passed)
$$;

create function private.thread_open_to_me(p_thread uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.thread_couple(p_thread) = private.my_couple_id() and private.has_answered(p_thread)
$$;

-- ---------------------------------------------------------------------------
-- Repair: a guided way through a disagreement
-- ---------------------------------------------------------------------------
-- The safety questions asked before a repair are answered on the device and never sent here:
-- a partner, or anyone holding their phone, must not be able to find them.

create table public.repairs (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  opened_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  status text not null default 'writing' check (status in ('writing', 'listening', 'agreeing', 'settled', 'closed')),
  pause_until timestamptz,
  revisit_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  settled_at timestamptz
);
create index repairs_couple on public.repairs (couple_id, created_at desc);
create index repairs_opened_by on public.repairs (opened_by);

create table public.repair_sides (
  repair_id uuid not null references public.repairs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  happened text check (char_length(happened) <= 4000),
  feelings text[] not null default '{}',
  need text check (char_length(need) <= 2000),
  own_part text check (char_length(own_part) <= 2000),
  ready_at timestamptz,     -- set once: "my side is ready to be read"
  understood_at timestamptz, -- "I have read your side and can say it back"
  reflection text check (char_length(reflection) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (repair_id, user_id)
);
create index repair_sides_user on public.repair_sides (user_id);

create table public.repair_steps (
  id uuid primary key default gen_random_uuid(),
  repair_id uuid not null references public.repairs (id) on delete cascade,
  proposed_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 280),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index repair_steps_repair on public.repair_steps (repair_id);
create index repair_steps_proposed_by on public.repair_steps (proposed_by);

create function private.repair_couple(p_repair uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select r.couple_id from public.repairs r where r.id = p_repair
$$;

create function private.both_sides_ready(p_repair uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 2 from public.repair_sides s where s.repair_id = p_repair and s.ready_at is not null
$$;

-- ---------------------------------------------------------------------------
-- Plans: to-dos, dates and free time
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  note text check (char_length(note) <= 2000),
  owner_id uuid references auth.users (id) on delete set null, -- null means both of us
  due_on date,
  check_in_on date,
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null,
  thread_id uuid references public.threads (id) on delete set null,
  repair_id uuid references public.repairs (id) on delete set null,
  created_at timestamptz not null default now()
);
create index tasks_couple on public.tasks (couple_id, done_at, due_on);
create index tasks_created_by on public.tasks (created_by);
create index tasks_owner on public.tasks (owner_id);
create index tasks_done_by on public.tasks (done_by);
create index tasks_thread on public.tasks (thread_id);
create index tasks_repair on public.tasks (repair_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'other' check (kind in ('date_night', 'check_in', 'visit', 'special_day', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  note text check (char_length(note) <= 2000),
  place text check (char_length(place) <= 200),
  on_date date,             -- all-day events and special days
  starts_at timestamptz,    -- timed events
  ends_at timestamptz,
  yearly boolean not null default false,
  created_at timestamptz not null default now(),
  check ((on_date is null) <> (starts_at is null)),
  check (ends_at is null or ends_at > starts_at)
);
create index events_couple on public.events (couple_id);
create index events_created_by on public.events (created_by);

create table public.calendar_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  url text not null check (url like 'https://%'), -- a private calendar link: only its owner may read it
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index calendar_sources_user on public.calendar_sources (user_id);

-- Times only. Titles from someone's own calendar never leave their calendar.
create table public.busy_blocks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  source_id uuid references public.calendar_sources (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);
create index busy_blocks_user on public.busy_blocks (user_id, starts_at);
create index busy_blocks_source on public.busy_blocks (source_id);

-- ---------------------------------------------------------------------------
-- Us: memories, wishes and the weekly check-in
-- ---------------------------------------------------------------------------

create table public.bucket_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  note text check (char_length(note) <= 2000),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index bucket_items_couple on public.bucket_items (couple_id);
create index bucket_items_created_by on public.bucket_items (created_by);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text check (char_length(body) <= 4000),
  happened_on date not null default current_date,
  media_path text,
  thread_id uuid references public.threads (id) on delete set null,
  bucket_item_id uuid references public.bucket_items (id) on delete set null,
  created_at timestamptz not null default now()
);
create index memories_couple on public.memories (couple_id, happened_on desc);
create index memories_created_by on public.memories (created_by);
create index memories_thread on public.memories (thread_id);
create index memories_bucket_item on public.memories (bucket_item_id);

create table public.checkins (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  closeness int not null check (closeness between 1 and 5),
  energy int not null check (energy between 1 and 5),
  went_well text check (char_length(went_well) <= 2000),
  want_more text check (char_length(want_more) <= 2000),
  created_at timestamptz not null default now(),
  primary key (couple_id, week, user_id)
);
create index checkins_user on public.checkins (user_id);

create function private.did_checkin(p_couple uuid, p_week date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.checkins c
    where c.couple_id = p_couple and c.week = p_week and c.user_id = (select auth.uid()))
$$;

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  status text not null default 'sent' check (status in ('sent', 'seen', 'answered')),
  reply text,
  created_at timestamptz not null default now(),
  replied_at timestamptz
);
create index support_requests_user on public.support_requests (user_id);

-- ---------------------------------------------------------------------------
-- Pulse: "something in this area changed", with no content.
-- Both phones listen to this one small table and refetch, so they cannot disagree.
-- ---------------------------------------------------------------------------

create table public.couple_pulse (
  couple_id uuid not null references public.couples (id) on delete cascade,
  area text not null,
  at timestamptz not null default clock_timestamp(),
  primary key (couple_id, area)
);

create function private.pulse(p_couple uuid, p_area text) returns void
language sql security definer set search_path = '' as $$
  insert into public.couple_pulse (couple_id, area)
  select p_couple, p_area where exists (select 1 from public.couples c where c.id = p_couple)
  on conflict (couple_id, area) do update set at = clock_timestamp()
$$;

create function private.pulse_by_couple() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.pulse(case when tg_op = 'DELETE' then old.couple_id else new.couple_id end, tg_argv[0]);
  return null;
end $$;

create function private.pulse_by_thread() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.pulse(private.thread_couple(case when tg_op = 'DELETE' then old.thread_id else new.thread_id end), 'talk');
  return null;
end $$;

create function private.pulse_by_repair() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.pulse(private.repair_couple(case when tg_op = 'DELETE' then old.repair_id else new.repair_id end), 'repair');
  return null;
end $$;

create function private.pulse_by_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.pulse(m.couple_id, 'couple') from public.couple_members m
  where m.user_id = new.id and m.left_at is null;
  return null;
end $$;

create trigger pulse after insert or update on public.couple_members for each row execute function private.pulse_by_couple('couple');
create trigger pulse after update on public.profiles for each row execute function private.pulse_by_profile();
create trigger pulse after insert or update or delete on public.threads for each row execute function private.pulse_by_couple('talk');
create trigger pulse after insert or update or delete on public.answers for each row execute function private.pulse_by_thread();
create trigger pulse after insert or update or delete on public.messages for each row execute function private.pulse_by_thread();
create trigger pulse after insert or update or delete on public.reactions for each row execute function private.pulse_by_thread();
create trigger pulse after insert or update or delete on public.repairs for each row execute function private.pulse_by_couple('repair');
create trigger pulse after insert or update or delete on public.repair_sides for each row execute function private.pulse_by_repair();
create trigger pulse after insert or update or delete on public.repair_steps for each row execute function private.pulse_by_repair();
create trigger pulse after insert or update or delete on public.tasks for each row execute function private.pulse_by_couple('plans');
create trigger pulse after insert or update or delete on public.events for each row execute function private.pulse_by_couple('plans');
create trigger pulse after insert or update or delete on public.memories for each row execute function private.pulse_by_couple('us');
create trigger pulse after insert or update or delete on public.bucket_items for each row execute function private.pulse_by_couple('us');
create trigger pulse after insert or update or delete on public.checkins for each row execute function private.pulse_by_couple('us');

create function private.pulse_couple_row() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform private.pulse(new.id, 'couple'); return null; end $$;
create trigger pulse after update on public.couples for each row execute function private.pulse_couple_row();

-- ---------------------------------------------------------------------------
-- Housekeeping triggers
-- ---------------------------------------------------------------------------

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch before update on public.repairs for each row execute function private.touch_updated_at();
create trigger touch before update on public.repair_sides for each row execute function private.touch_updated_at();

create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), 'You'), 40));
  return new;
end $$;
create trigger on_new_user after insert on auth.users for each row execute function private.on_new_user();

-- An owner has to be one of the two people the task belongs to.
create function private.guard_task_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null and not exists (
    select 1 from public.couple_members m where m.couple_id = new.couple_id and m.user_id = new.owner_id) then
    raise exception 'A to-do can only belong to one of you, or both.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger guard_owner before insert or update of owner_id on public.tasks
  for each row execute function private.guard_task_owner();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

