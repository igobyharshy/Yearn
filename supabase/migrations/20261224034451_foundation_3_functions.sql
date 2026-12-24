-- Yearn foundation, part 3 of 3: the functions the app calls, media storage and realtime.


-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  return v;
end $$;

create function private.require_couple() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := private.my_couple_id();
begin
  if v is null then raise exception 'You are not paired yet.' using errcode = 'P0001', hint = 'no_couple'; end if;
  return v;
end $$;

-- Start a space of my own, before my partner arrives. Safe to call twice.
create function public.start_couple() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.my_couple_id();
begin
  if v_couple is not null then return v_couple; end if;
  insert into public.couples default values returning id into v_couple;
  insert into public.couple_members (couple_id, user_id) values (v_couple, v_user);
  return v_couple;
end $$;

-- My current invite, or a new one. `p_renew` throws away the old code.
create function public.create_invite(p_renew boolean default false) returns public.invites
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
  v_couple uuid := public.start_couple();
  v public.invites;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  v_bytes bytea; v_code text;
begin
  perform 1 from public.couples c where c.id = v_couple for update;
  if (select count(*) from public.couple_members m where m.couple_id = v_couple) >= 2 then
    raise exception 'You are already paired.' using errcode = 'P0001', hint = 'already_paired';
  end if;
  if p_renew then
    update public.invites set expires_at = now()
    where couple_id = v_couple and used_at is null and expires_at > now();
  end if;
  select * into v from public.invites i
  where i.couple_id = v_couple and i.used_at is null and i.expires_at > now() + interval '1 day'
  order by i.created_at desc limit 1;
  if found then return v; end if;
  loop
    v_code := ''; v_bytes := extensions.gen_random_bytes(32);
    for i in 0..31 loop
      exit when length(v_code) = 8;
      -- 248 = 31 * 8, so discarding the rest keeps every letter equally likely.
      if get_byte(v_bytes, i) < 248 then
        v_code := v_code || substr(alphabet, 1 + get_byte(v_bytes, i) % 31, 1);
      end if;
    end loop;
    continue when length(v_code) < 8;
    insert into public.invites (code, couple_id, created_by) values (v_code, v_couple, v_user)
    on conflict (code) do nothing returning * into v;
    exit when found;
  end loop;
  return v;
end $$;

create function private.clean_code(p text) returns text
language sql immutable set search_path = '' as $$ select upper(regexp_replace(coalesce(p, ''), '[^a-zA-Z0-9]', '', 'g')) $$;

-- Who sent this? Shown before joining, also to someone without an account yet.
create function public.preview_invite(p_code text)
returns table (inviter_name text, inviter_shape text, state text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.shape,
    case
      when i.created_by = (select auth.uid()) then 'own'
      when i.used_at is not null then 'used'
      when i.expires_at <= now() or c.ended_at is not null then 'expired'
      else 'ready' end
  from public.invites i
  join public.profiles p on p.id = i.created_by
  join public.couples c on c.id = i.couple_id
  where i.code = private.clean_code(p_code)
$$;

create function public.accept_invite(p_code text) returns uuid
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
  return v.couple_id;
end $$;

create function private.end_couple(p_couple uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.couple_members set left_at = now() where couple_id = p_couple and left_at is null;
  update public.couples set ended_at = now() where id = p_couple and ended_at is null;
  update public.invites set expires_at = now() where couple_id = p_couple and used_at is null and expires_at > now();
end $$;

-- Unpair. Ends the shared space for both people at once and for good.
create function public.end_couple() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  perform private.end_couple(private.require_couple());
end $$;

-- Topics that are on for everyone in the couple. It never says who turned one off.
create function private.couple_topics(p_couple uuid) returns setof text
language sql stable security definer set search_path = '' as $$
  select t.slug from public.topics t
  where not exists (
    select 1 from public.couple_members m
    left join public.topic_preferences tp on tp.user_id = m.user_id and tp.topic = t.slug
    where m.couple_id = p_couple and m.left_at is null
      and not coalesce(tp.enabled, not t.sensitive)) -- sensitive topics stay off until each person turns them on
$$;

create function public.our_topics() returns setof text
language sql stable security definer set search_path = '' as $$
  select * from private.couple_topics(private.my_couple_id())
$$;

create function private.pick_prompt(p_couple uuid, p_day date) returns text
language sql stable security definer set search_path = '' as $$
  select p.id
  from public.prompts p
  join public.couples c on c.id = p_couple
  where p.active and p.daily
    and p.topic in (select private.couple_topics(p_couple))
    and (p.stages is null or c.stage is null or c.stage = any (p.stages))
    and (p.living is null or c.living is null or c.living = any (p.living))
    and not exists (select 1 from public.threads t where t.couple_id = p_couple and t.prompt_id = p.id)
    and not exists (select 1 from public.prompt_feedback f where f.couple_id = p_couple and f.prompt_id = p.id and f.skipped)
  order by
    (c.depth = 'mixed' or p.depth = c.depth) desc, -- prefer the chosen depth, never run dry because of it
    -- do not ask about yesterday's topic again if there is another
    (p.topic is distinct from (select y.topic from public.threads yt join public.prompts y on y.id = yt.prompt_id
      where yt.couple_id = p_couple and yt.source = 'daily' and yt.day < p_day order by yt.day desc limit 1)) desc,
    md5(p_couple::text || p.id)
  limit 1
$$;

-- Today's question for my local date. Both phones get the same one, whoever opens first.
-- Returns null when the couple has answered everything in the topics they left on.
create function public.open_daily(p_day date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_couple uuid; v_thread uuid; v_prompt text;
begin
  perform private.require_user();
  v_couple := private.require_couple();
  if p_day not between (now() at time zone 'UTC')::date - 1 and (now() at time zone 'UTC')::date + 1 then
    raise exception 'Check the date on this device.' using errcode = 'P0001', hint = 'bad_day';
  end if;
  select id into v_thread from public.threads where couple_id = v_couple and source = 'daily' and day = p_day;
  if found then return v_thread; end if;
  perform 1 from public.couples where id = v_couple for update; -- one phone at a time
  select id into v_thread from public.threads where couple_id = v_couple and source = 'daily' and day = p_day;
  if found then return v_thread; end if;
  v_prompt := private.pick_prompt(v_couple, p_day);
  if v_prompt is null then return null; end if;
  insert into public.threads (couple_id, prompt_id, source, day) values (v_couple, v_prompt, 'daily', p_day)
  returning id into v_thread;
  return v_thread;
end $$;

-- "Not this one." Swaps an unanswered daily question for both people.
create function public.swap_daily(p_thread uuid, p_reason text default 'not_now') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v public.threads; v_prompt text;
begin
  select * into v from public.threads where id = p_thread and couple_id = v_couple and source = 'daily' for update;
  if not found then raise exception 'That question is not here any more.' using errcode = 'P0002'; end if;
  if exists (select 1 from public.answers a where a.thread_id = p_thread) then
    raise exception 'One of you has already answered, so this one stays. You can pass instead.' using errcode = 'P0001', hint = 'already_answered';
  end if;
  if (select count(*) from public.prompt_feedback f where f.couple_id = v_couple and f.skipped and f.created_at > now() - interval '20 hours') >= 5 then
    raise exception 'That is five swaps today. You can still pass on this one.' using errcode = 'P0001', hint = 'swap_limit';
  end if;
  insert into public.prompt_feedback (user_id, couple_id, prompt_id, reason, skipped)
  values (v_user, v_couple, v.prompt_id, p_reason, true);
  v_prompt := private.pick_prompt(v_couple, v.day);
  if v_prompt is null then
    raise exception 'There are no other questions left in your topics.' using errcode = 'P0001', hint = 'no_prompts';
  end if;
  update public.threads set prompt_id = v_prompt where id = p_thread;
  return p_thread;
end $$;

-- Open a prompt from the library, or return to it if we already have.
create function public.open_thread(p_prompt text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v_id uuid; v_topic text;
begin
  select id into v_id from public.threads where couple_id = v_couple and prompt_id = p_prompt;
  if found then return v_id; end if;
  select topic into v_topic from public.prompts where id = p_prompt and active;
  if not found then raise exception 'That question is not here any more.' using errcode = 'P0002'; end if;
  if v_topic not in (select private.couple_topics(v_couple)) then
    raise exception 'This topic is not on for both of you.' using errcode = 'P0001', hint = 'topic_off';
  end if;
  insert into public.threads (couple_id, prompt_id, source, created_by) values (v_couple, p_prompt, 'explore', v_user)
  on conflict (couple_id, prompt_id) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.threads where couple_id = v_couple and prompt_id = p_prompt;
  end if;
  return v_id;
end $$;

-- Save, edit or pass. Safe to send twice, so an answer written offline can be retried until it lands.
create function public.submit_answer(
  p_id uuid, p_thread uuid, p_body text default null, p_choice text default null,
  p_media_path text default null, p_media_kind text default null,
  p_passed boolean default false, p_answered_at timestamptz default now(), p_timezone text default 'UTC'
) returns public.answers
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user(); v_couple uuid := private.require_couple();
  v_thread public.threads; v_prompt public.prompts; v public.answers;
  v_body text := nullif(btrim(p_body), ''); v_at timestamptz; v_tz text := 'UTC'; v_on_time boolean := true;
begin
  select * into v_thread from public.threads where id = p_thread and couple_id = v_couple for update;
  if not found then raise exception 'That conversation is not here any more.' using errcode = 'P0002'; end if;
  select * into v_prompt from public.prompts where id = v_thread.prompt_id;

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
  if p_media_path is not null and p_media_path not like v_couple::text || '/' || v_user::text || '/%' then
    raise exception 'That file is not yours to attach.' using errcode = '42501';
  end if;

  -- Trust the moment they pressed send, within reason.
  v_at := least(now(), greatest(p_answered_at, v_thread.created_at, now() - interval '3 days'));
  if exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then v_tz := p_timezone; end if;
  if v_thread.day is not null then
    v_on_time := ((v_at at time zone v_tz) - interval '3 hours')::date <= v_thread.day; -- a day ends at 3 am
  end if;

  select * into v from public.answers where thread_id = p_thread and author_id = v_user;
  if not found then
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

-- The one source of truth for "whose turn is it?" and "what is new?".
--   open       neither of us has answered
--   your_turn  my partner has answered, I have not
--   waiting    I have answered, my partner has not
--   new        we both have, and something here is new to me
--   caught_up  we both have, and I have seen it all
--   passed     one of us passed
create function public.inbox()
returns table (
  thread_id uuid, prompt_id text, source text, day date, created_at timestamptz,
  kind text, topic text, depth text, body text, options jsonb, follow_up text,
  status text, i_answered boolean, i_passed boolean, partner_answered boolean, partner_passed boolean,
  unread int, message_count int, last_activity_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id, private.my_couple_id() as couple)
  select t.id, t.prompt_id, t.source, t.day, t.created_at,
    p.kind, p.topic, p.depth, p.body, p.options, p.follow_up,
    case
      when coalesce(mine.passed, false) or coalesce(theirs.passed, false) then 'passed'
      when mine.id is null and theirs.id is null then 'open'
      when mine.id is null then 'your_turn'
      when theirs.id is null then 'waiting'
      when n.unread > 0 then 'new'
      else 'caught_up' end,
    mine.id is not null and not mine.passed, coalesce(mine.passed, false),
    theirs.id is not null and not theirs.passed, coalesce(theirs.passed, false),
    case when mine.id is not null and not mine.passed then n.unread else 0 end,
    n.messages,
    greatest(t.created_at, mine.saved_at, mine.edited_at, theirs.saved_at, theirs.edited_at, n.last_message)
  from me
  join public.threads t on t.couple_id = me.couple
  join public.prompts p on p.id = t.prompt_id
  left join public.answers mine on mine.thread_id = t.id and mine.author_id = me.id
  left join public.answers theirs on theirs.thread_id = t.id and theirs.author_id <> me.id
  left join public.thread_reads r on r.thread_id = t.id and r.user_id = me.id
  cross join lateral (
    select
      ((count(*) filter (where m.author_id <> me.id and m.created_at > coalesce(r.last_read_at, '-infinity')))
        + (case when theirs.id is not null and not theirs.passed
             and greatest(theirs.saved_at, theirs.edited_at) > coalesce(r.last_read_at, '-infinity') then 1 else 0 end)
        + (select count(*) from public.reactions x where x.thread_id = t.id and x.user_id <> me.id
             and x.created_at > coalesce(r.last_read_at, '-infinity')))::int as unread,
      count(*)::int as messages, max(m.created_at) as last_message
    from public.messages m where m.thread_id = t.id
  ) n
  order by 19 desc
$$;

create function public.mark_read(p_thread uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.thread_reads (thread_id, user_id, last_read_at)
  select t.id, auth.uid(), clock_timestamp() from public.threads t
  where t.id = p_thread and t.couple_id = private.my_couple_id()
  on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at
$$;

-- Clears "new" everywhere. It never hides a thread where it is still my turn.
create function public.mark_all_read() returns void
language sql security definer set search_path = '' as $$
  insert into public.thread_reads (thread_id, user_id, last_read_at)
  select i.thread_id, auth.uid(), clock_timestamp() from public.inbox() i where i.status = 'new'
  on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at
$$;

-- One streak for the couple, never a score per person. A day counts when both showed up
-- (passing counts). One missed day in any seven is a rest day and does not break it.
create function public.our_streak(p_today date)
returns table (current int, today_done boolean, rest_available boolean, week jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_couple uuid := private.my_couple_id(); v_day date; v_first date; v_last_rest date; v_done boolean; v_since int := 0;
begin
  current := 0; rest_available := true;
  select min(t.day) into v_first from public.threads t where t.couple_id = v_couple and t.source = 'daily';
  today_done := private.day_done(v_couple, p_today);
  if today_done then current := 1; end if;
  v_day := p_today - 1;
  while v_first is not null and v_day >= v_first loop
    v_done := private.day_done(v_couple, v_day);
    if v_done then
      current := current + 1;
    elsif v_last_rest is null or v_last_rest - v_day >= 7 then
      if v_last_rest is null and p_today - v_day < 7 then v_since := 1; end if;
      v_last_rest := v_day;
    else
      exit;
    end if;
    v_day := v_day - 1;
  end loop;
  rest_available := v_since = 0;
  select jsonb_agg(jsonb_build_object('day', d::date, 'done', private.day_done(v_couple, d::date)) order by d)
    into week from generate_series(p_today - 6, p_today, interval '1 day') d;
  return next;
end $$;

create function private.day_done(p_couple uuid, p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 2 from public.answers a join public.threads t on t.id = a.thread_id
  where t.couple_id = p_couple and t.source = 'daily' and t.day = p_day and a.on_time
$$;

-- Agree to a next step. Only the other person can, and it lands in our to-dos.
create function public.accept_step(p_step uuid, p_due date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v public.repair_steps; v_task uuid;
begin
  select s.* into v from public.repair_steps s join public.repairs r on r.id = s.repair_id
  where s.id = p_step and r.couple_id = v_couple for update of s;
  if not found then raise exception 'That suggestion is gone.' using errcode = 'P0002'; end if;
  if v.proposed_by = v_user then
    raise exception 'Your partner agrees to this one.' using errcode = 'P0001', hint = 'own_step';
  end if;
  select id into v_task from public.tasks where repair_id = v.repair_id and title = left(v.body, 200) limit 1;
  if v.accepted_at is not null and v_task is not null then return v_task; end if;
  update public.repair_steps set accepted_at = now() where id = p_step;
  insert into public.tasks (couple_id, created_by, title, repair_id, due_on, check_in_on)
  values (v_couple, v_user, left(v.body, 200), v.repair_id, p_due, coalesce(p_due, current_date + 7))
  returning id into v_task;
  return v_task;
end $$;

-- What is left of earlier relationships, in my own words only.
create function public.my_past()
returns table (couple_id uuid, started_at timestamptz, ended_at timestamptz, answers int, messages int, other int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.created_at, c.ended_at,
    (select count(*)::int from public.answers a join public.threads t on t.id = a.thread_id where t.couple_id = c.id and a.author_id = m.user_id),
    (select count(*)::int from public.messages a join public.threads t on t.id = a.thread_id where t.couple_id = c.id and a.author_id = m.user_id),
    ((select count(*) from public.tasks x where x.couple_id = c.id and x.created_by = m.user_id)
      + (select count(*) from public.events x where x.couple_id = c.id and x.created_by = m.user_id)
      + (select count(*) from public.memories x where x.couple_id = c.id and x.created_by = m.user_id)
      + (select count(*) from public.bucket_items x where x.couple_id = c.id and x.created_by = m.user_id)
      + (select count(*) from public.checkins x where x.couple_id = c.id and x.user_id = m.user_id)
      + (select count(*) from public.repair_sides x join public.repairs r on r.id = x.repair_id where r.couple_id = c.id and x.user_id = m.user_id))::int
  from public.couple_members m join public.couples c on c.id = m.couple_id
  where m.user_id = (select auth.uid()) and m.left_at is not null
$$;

-- Delete everything I wrote in a relationship that has ended.
create function public.delete_my_past(p_couple uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user();
begin
  if not exists (select 1 from public.couple_members m where m.couple_id = p_couple and m.user_id = v_user and m.left_at is not null) then
    raise exception 'There is nothing from that time to delete.' using errcode = 'P0002';
  end if;
  delete from public.reactions x using public.threads t where t.id = x.thread_id and t.couple_id = p_couple and x.user_id = v_user;
  delete from public.messages x using public.threads t where t.id = x.thread_id and t.couple_id = p_couple and x.author_id = v_user;
  delete from public.answers x using public.threads t where t.id = x.thread_id and t.couple_id = p_couple and x.author_id = v_user;
  delete from public.repair_steps x using public.repairs r where r.id = x.repair_id and r.couple_id = p_couple and x.proposed_by = v_user;
  delete from public.repair_sides x using public.repairs r where r.id = x.repair_id and r.couple_id = p_couple and x.user_id = v_user;
  delete from public.tasks where couple_id = p_couple and created_by = v_user;
  delete from public.events where couple_id = p_couple and created_by = v_user;
  delete from public.memories where couple_id = p_couple and created_by = v_user;
  delete from public.bucket_items where couple_id = p_couple and created_by = v_user;
  delete from public.checkins where couple_id = p_couple and user_id = v_user;
  delete from public.couple_members where couple_id = p_couple and user_id = v_user;
  delete from public.couples c where c.id = p_couple and not exists (select 1 from public.couple_members m where m.couple_id = c.id);
end $$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.my_couple_id();
begin
  if v_couple is not null then perform private.end_couple(v_couple); end if;
  delete from auth.users where id = v_user;
end $$;

-- ---------------------------------------------------------------------------
-- Sign-up throttle, used by the `sign-up` Edge Function only
-- ---------------------------------------------------------------------------

create table private.signup_attempts (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index signup_attempts_ip on private.signup_attempts (ip_hash, at);

create function public.allow_signup(p_ip_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  delete from private.signup_attempts where at < now() - interval '1 day';
  select count(*) into v_count from private.signup_attempts where ip_hash = p_ip_hash and at > now() - interval '1 hour';
  if v_count >= 20 then return false; end if;
  insert into private.signup_attempts (ip_hash) values (p_ip_hash);
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  public.start_couple(), public.create_invite(boolean), public.preview_invite(text), public.accept_invite(text),
  public.end_couple(), public.our_topics(), public.open_daily(date), public.swap_daily(uuid, text),
  public.open_thread(text),
  public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text),
  public.inbox(), public.mark_read(uuid), public.mark_all_read(), public.our_streak(date),
  public.accept_step(uuid, date), public.my_past(), public.delete_my_past(uuid), public.delete_my_account()
  to authenticated;
grant execute on function public.preview_invite(text) to anon;
grant execute on function public.allow_signup(text) to service_role;
-- Helpers that policies call run as the person asking.
grant execute on function
  private.my_couple_id(), private.my_partner_id(), private.was_member(uuid), private.thread_couple(uuid),
  private.has_answered(uuid), private.thread_open_to_me(uuid), private.repair_couple(uuid),
  private.both_sides_ready(uuid), private.did_checkin(uuid, date)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Photos and voice notes: <couple id>/<author id>/<file>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg'])
on conflict (id) do nothing;

-- A photo is as locked as the answer it belongs to.
create function private.can_see_media(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.answers a where a.media_path = p_path and private.thread_open_to_me(a.thread_id))
      or exists (select 1 from public.memories m where m.media_path = p_path and m.couple_id = private.my_couple_id())
$$;
revoke execute on function private.can_see_media(text) from public, anon;
grant execute on function private.can_see_media(text) to authenticated;
create index answers_media on public.answers (media_path) where media_path is not null;
create index memories_media on public.memories (media_path) where media_path is not null;

create policy "see our media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[2] = (select auth.uid())::text or private.can_see_media(name)));
create policy "add my media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media'
    and (storage.foldername(name))[1] = (select private.my_couple_id())::text
    and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "delete my media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.couple_pulse, public.couple_members, public.thread_reads;
