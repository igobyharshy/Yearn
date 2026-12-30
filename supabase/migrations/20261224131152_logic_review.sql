-- What the logic review found.
--
--   1. What you add alone can come with you when you join your partner's space, photos included.
--   2. An answer to a question that was swapped away is not saved under the new question.
--   3. "Just not today" brings a question back after a month. The other reasons still remove it for good.
--   4. The streak names the day off it used, and never counts a day that is not over yet for one of you.
--   5. An invite to a space that is already full says so before you try it.
--   6. More people on one network can sign up within an hour. A phone company can put hundreds behind one address.

-- ---------------------------------------------------------------------------
-- 1. Joining with what you already wrote
-- ---------------------------------------------------------------------------

-- What I have added in a space of my own, before anyone joined. Shown on the join screen, so the choice is a real one.
create function public.my_solo_start()
returns table (answers int, plans int, us int)
language sql stable security definer set search_path = '' as $$
  with here as (
    select m.couple_id as id from public.couple_members m
    where m.user_id = (select auth.uid()) and m.left_at is null
      and (select count(*) from public.couple_members o where o.couple_id = m.couple_id) = 1)
  select
    (select count(*)::int from public.answers a join public.threads t on t.id = a.thread_id where t.couple_id = here.id and not a.passed),
    ((select count(*) from public.tasks x where x.couple_id = here.id) + (select count(*) from public.events x where x.couple_id = here.id))::int,
    ((select count(*) from public.memories x where x.couple_id = here.id) + (select count(*) from public.bucket_items x where x.couple_id = here.id)
      + (select count(*) from public.checkins x where x.couple_id = here.id))::int
  from here
$$;

-- Moves everything from a space one person started alone into the space they are joining. Answers stay locked until the
-- other person gives theirs, as always. A question in a topic that is not on for both stays behind.
create function private.bring_along(p_from uuid, p_to uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  for t in
    select mine.id, there.id as there from public.threads mine
    join public.prompts p on p.id = mine.prompt_id
    left join public.threads there on there.couple_id = p_to and there.prompt_id = mine.prompt_id
    where mine.couple_id = p_from
      and exists (select 1 from public.answers a where a.thread_id = mine.id)
      and (there.id is not null or p.topic in (select private.couple_topics(p_to)))
  loop
    if t.there is null then
      update public.threads set couple_id = p_to, source = 'explore', day = null, created_by = p_user where id = t.id;
    else
      update public.answers set thread_id = t.there where thread_id = t.id; -- asked in both spaces, so it joins that one
    end if;
    update public.tasks set couple_id = p_to, thread_id = coalesce(t.there, t.id) where couple_id = p_from and thread_id = t.id;
    update public.memories set couple_id = p_to, thread_id = coalesce(t.there, t.id) where couple_id = p_from and thread_id = t.id;
  end loop;

  update public.tasks set couple_id = p_to, thread_id = null, repair_id = null where couple_id = p_from;
  update public.memories set couple_id = p_to, thread_id = null where couple_id = p_from;
  update public.events set couple_id = p_to where couple_id = p_from;
  update public.bucket_items set couple_id = p_to where couple_id = p_from;
  update public.checkins set couple_id = p_to where couple_id = p_from;

  -- What the other person has not filled in about the two of you.
  update public.couples c set together_since = coalesce(c.together_since, o.together_since),
    stage = coalesce(c.stage, o.stage), living = coalesce(c.living, o.living)
  from public.couples o where c.id = p_to and o.id = p_from;
end $$;

drop function public.accept_invite(text);
create function public.accept_invite(p_code text, p_bring boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v public.invites; v_mine uuid;
begin
  select * into v from public.invites i where i.code = private.clean_code(p_code) for update;
  if not found then
    raise exception 'That code does not match an invite.' using errcode = 'P0001', hint = 'invite_unknown';
  elsif v.created_by = v_user then
    raise exception 'That is your own code. Your partner needs to enter it.' using errcode = 'P0001', hint = 'invite_own';
  elsif v.used_at is not null then
    if exists (select 1 from public.couple_members m where m.couple_id = v.couple_id and m.user_id = v_user and m.left_at is null) then
      return v.couple_id; -- a retry after a dropped connection
    end if;
    raise exception 'That invite has already been used.' using errcode = 'P0001', hint = 'invite_used';
  elsif v.expires_at <= now() then
    raise exception 'That invite has expired. Ask for a new one.' using errcode = 'P0001', hint = 'invite_expired';
  end if;

  v_mine := private.my_couple_id();
  if v_mine is not null then
    if (select count(*) from public.couple_members m where m.couple_id = v_mine) >= 2 then
      raise exception 'You are already paired. Unpair first to join someone else.' using errcode = 'P0001', hint = 'already_paired';
    end if;
    perform private.end_couple(v_mine); -- a space I started alone
  end if;

  insert into public.couple_members (couple_id, user_id) values (v.couple_id, v_user);
  update public.invites set used_at = now() where code = v.code;
  if p_bring and v_mine is not null then perform private.bring_along(v_mine, v.couple_id, v_user); end if;
  return v.couple_id;
end $$;

-- A photo I brought along is still in the folder of the space I uploaded it to, so what counts is that it is mine. This
-- lets a memory I removed by mistake come back with its photo.
create or replace function private.guard_memory_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.media_path is null then return new; end if;
  if tg_op = 'UPDATE' and new.media_path is not distinct from old.media_path then return new; end if;
  if auth.uid() is not null and split_part(new.media_path, '/', 2) <> auth.uid()::text then
    raise exception 'That photo is not yours to add.' using errcode = '42501';
  end if;
  return new;
end $$;

-- Which files go when I delete what I wrote: with one relationship, or with my account when none is named. A folder is not
-- enough to go by, because what I brought along is shown in one space and kept in the folder of another.
create function public.my_files(p_couple uuid default null) returns setof text
language sql stable security definer set search_path = '' as $$
  with used as (
    select a.media_path as path, t.couple_id from public.answers a join public.threads t on t.id = a.thread_id
    where a.author_id = (select auth.uid()) and a.media_path is not null
    union all
    select m.media_path, m.couple_id from public.memories m
    where m.media_path is not null and split_part(m.media_path, '/', 2) = (select auth.uid())::text)
  select o.name from storage.objects o
  where o.bucket_id = 'media' and split_part(o.name, '/', 2) = (select auth.uid())::text
    and (p_couple is null
      or exists (select 1 from used u where u.path = o.name and u.couple_id = p_couple)
      or (split_part(o.name, '/', 1) = p_couple::text and not exists (select 1 from used u where u.path = o.name and u.couple_id <> p_couple)))
$$;

-- ---------------------------------------------------------------------------
-- 2. An answer belongs to the question it was written for
-- ---------------------------------------------------------------------------

drop function public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text);
-- Save, edit or pass. Safe to send twice, so an answer written offline can be retried until it lands.
create function public.submit_answer(
  p_id uuid, p_thread uuid, p_body text default null, p_choice text default null,
  p_media_path text default null, p_media_kind text default null,
  p_passed boolean default false, p_answered_at timestamptz default now(), p_timezone text default 'UTC',
  p_prompt text default null
) returns public.answers
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user(); v_couple uuid := private.require_couple();
  v_thread public.threads; v_prompt public.prompts; v public.answers;
  v_body text := nullif(btrim(p_body), ''); v_at timestamptz; v_tz text := 'UTC'; v_on_time boolean := true;
begin
  select * into v_thread from public.threads where id = p_thread and couple_id = v_couple for update;
  if not found then raise exception 'That conversation is not here any more.' using errcode = 'P0002'; end if;
  if p_prompt is not null and p_prompt <> v_thread.prompt_id then
    raise exception 'You wrote this for a question that has been swapped since. It was not saved here.' using errcode = 'P0001', hint = 'swapped';
  end if;
  select * into v_prompt from public.prompts where id = v_thread.prompt_id;
  select * into v from public.answers where thread_id = p_thread and author_id = v_user;

  if p_passed then
    v_body := null; p_choice := null; p_media_path := null; p_media_kind := null;
  elsif v_prompt.kind = 'open' then
    p_choice := null;
    if v_body is null and p_media_path is null then
      raise exception 'Write, say or show something first.' using errcode = '23514', hint = 'empty';
    end if;
  elsif p_choice is null or not (p_choice in ('both', 'neither')
      or exists (select 1 from jsonb_array_elements(v_prompt.options) o where o ->> 'id' = p_choice)) then
    raise exception 'Pick one of the answers.' using errcode = '23514', hint = 'bad_choice';
  end if;
  if p_media_path is not null and p_media_path is distinct from v.media_path
     and p_media_path not like v_couple::text || '/' || v_user::text || '/%' then
    raise exception 'That file is not yours to attach.' using errcode = '42501';
  end if;

  -- Trust the moment they pressed send, within reason.
  v_at := least(now(), greatest(p_answered_at, v_thread.created_at, now() - interval '3 days'));
  if exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then v_tz := p_timezone; end if;
  if v_thread.day is not null then
    v_on_time := ((v_at at time zone v_tz) - interval '3 hours')::date <= v_thread.day; -- a day ends at 3 am
  end if;

  if v.id is null then
    insert into public.answers (id, thread_id, author_id, body, choice, media_path, media_kind, passed, answered_at, on_time)
    values (p_id, p_thread, v_user, v_body, p_choice, p_media_path, p_media_kind, p_passed, v_at, v_on_time)
    returning * into v;
    return v;
  end if;

  if (v.body, v.choice, v.media_path, v.passed) is not distinct from (v_body, p_choice, p_media_path, p_passed) then
    return v; -- the same thing again
  end if;
  if v_at < coalesce(v.edited_at, v.answered_at) then return v; end if; -- an old retry must not undo a newer edit
  if v_prompt.kind <> 'open' and not v.passed
     and exists (select 1 from public.answers a where a.thread_id = p_thread and a.author_id <> v_user and not a.passed) then
    raise exception 'You have both picked, so this one is locked in.' using errcode = 'P0001', hint = 'locked_in';
  end if;
  update public.answers set body = v_body, choice = p_choice, media_path = p_media_path, media_kind = p_media_kind,
    passed = p_passed, edited_at = v_at, saved_at = now()
  where id = v.id returning * into v;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Which question comes next
-- ---------------------------------------------------------------------------

create or replace function private.pick_prompt(p_couple uuid, p_day date) returns text
language sql stable security definer set search_path = '' as $$
  select p.id
  from public.prompts p
  join public.couples c on c.id = p_couple
  where p.active and p.daily
    and p.topic in (select private.couple_topics(p_couple))
    and (p.stages is null or c.stage is null or c.stage = any (p.stages))
    and (p.living is null or c.living is null or c.living = any (p.living))
    and not exists (select 1 from public.threads t where t.couple_id = p_couple and t.prompt_id = p.id)
    and not exists (select 1 from public.prompt_feedback f where f.couple_id = p_couple and f.prompt_id = p.id and f.skipped
      and (f.reason <> 'not_now' or f.created_at > now() - interval '30 days')) -- "Just not today" is not "never"
  order by
    (c.depth = 'mixed' or p.depth = c.depth) desc, -- prefer the chosen depth, never run dry because of it
    -- do not ask about yesterday's topic again if there is another
    (p.topic is distinct from (select y.topic from public.threads yt join public.prompts y on y.id = yt.prompt_id
      where yt.couple_id = p_couple and yt.source = 'daily' and yt.day < p_day order by yt.day desc limit 1)) desc,
    md5(p_couple::text || p.id)
  limit 1
$$;

-- ---------------------------------------------------------------------------
-- 4. The streak
-- ---------------------------------------------------------------------------

-- The earliest day that is still going on for either of us. A day ends at 3 am where each person is.
create function private.open_day(p_couple uuid) returns date
language sql stable security definer set search_path = '' as $$
  select min(((now() at time zone coalesce(z.name, 'UTC')) - interval '3 hours')::date)
  from public.couple_members m
  join public.profiles p on p.id = m.user_id
  left join pg_catalog.pg_timezone_names z on z.name = p.timezone
  where m.couple_id = p_couple and m.left_at is null
$$;

drop function public.our_streak(date);
-- One streak for the couple, never a score per person. A day counts when both showed up (passing counts). One missed day
-- in any seven is a day off: `rest_day` is the one that carried this run, if it was in the last week.
create function public.our_streak(p_today date)
returns table (current int, today_done boolean, rest_available boolean, rest_day date, week jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_couple uuid := private.my_couple_id(); v_day date; v_first date; v_missed date; v_open date;
begin
  current := 0; rest_day := null;
  v_open := private.open_day(v_couple);
  select min(t.day) into v_first from public.threads t where t.couple_id = v_couple and t.source = 'daily';
  today_done := private.day_done(v_couple, p_today);
  if today_done then current := 1; end if;
  v_day := p_today - 1;
  while v_first is not null and v_day >= v_first loop
    if private.day_done(v_couple, v_day) then
      current := current + 1;
      if v_missed is not null and p_today - v_missed < 7 and rest_day is null then rest_day := v_missed; end if;
    elsif v_day >= v_open then
      null; -- it is still that day for one of us
    elsif v_missed is null or v_missed - v_day >= 7 then
      v_missed := v_day;
    else
      exit;
    end if;
    v_day := v_day - 1;
  end loop;
  rest_available := rest_day is null;
  select jsonb_agg(jsonb_build_object('day', d::date, 'done', private.day_done(v_couple, d::date)) order by d)
    into week from generate_series(p_today - 6, p_today, interval '1 day') d;
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Invites
-- ---------------------------------------------------------------------------

create or replace function public.preview_invite(p_code text)
returns table (inviter_name text, inviter_shape text, state text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.shape,
    case
      when i.created_by = (select auth.uid()) then 'own'
      when i.used_at is not null or (select count(*) from public.couple_members m where m.couple_id = i.couple_id) >= 2 then 'used'
      when i.expires_at <= now() or c.ended_at is not null then 'expired'
      else 'ready' end
  from public.invites i
  join public.profiles p on p.id = i.created_by
  join public.couples c on c.id = i.couple_id
  where i.code = private.clean_code(p_code)
$$;

-- ---------------------------------------------------------------------------
-- 6. Sign-up
-- ---------------------------------------------------------------------------

create or replace function public.allow_signup(p_ip_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  delete from private.signup_attempts where at < now() - interval '1 day';
  select count(*) into v_count from private.signup_attempts where ip_hash = p_ip_hash and at > now() - interval '1 hour';
  if v_count >= 100 then return false; end if;
  insert into private.signup_attempts (ip_hash) values (p_ip_hash);
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke execute on function private.bring_along(uuid, uuid, uuid), private.open_day(uuid) from public, anon, authenticated;
revoke execute on function
  public.my_solo_start(), public.my_files(uuid), public.accept_invite(text, boolean), public.our_streak(date),
  public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text, text)
  from public, anon;
grant execute on function
  public.my_solo_start(), public.my_files(uuid), public.accept_invite(text, boolean), public.our_streak(date),
  public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text, text)
  to authenticated;
