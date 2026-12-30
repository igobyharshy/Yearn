-- What Explore, Repair, Plans, Us and Settings need on top of the foundation.

-- ---------------------------------------------------------------------------
-- Explore: packs in the inbox, games that open in one go, journeys in order
-- ---------------------------------------------------------------------------

-- A few sentences to read before the question. Used by journeys.
alter table public.prompts add column intro text;

create function private.pack_step_done(p_couple uuid, p_pack text, p_position int) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 2 from public.prompts p
  join public.threads t on t.prompt_id = p.id and t.couple_id = p_couple
  join public.answers a on a.thread_id = t.id
  where p.pack_id = p_pack and p.pack_position = p_position
$$;

create or replace function public.open_thread(p_prompt text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v_id uuid; v public.prompts; v_kind text;
begin
  select id into v_id from public.threads where couple_id = v_couple and prompt_id = p_prompt;
  if found then return v_id; end if;
  select * into v from public.prompts where id = p_prompt and active;
  if not found then raise exception 'That question is not here any more.' using errcode = 'P0002'; end if;
  if v.topic not in (select private.couple_topics(v_couple)) then
    raise exception 'This topic is not on for both of you.' using errcode = 'P0001', hint = 'topic_off';
  end if;
  select kind into v_kind from public.packs where id = v.pack_id;
  if v_kind = 'journey' and v.pack_position > 1 and not private.pack_step_done(v_couple, v.pack_id, v.pack_position - 1) then
    raise exception 'The next step opens when you have both answered the one before.' using errcode = 'P0001', hint = 'journey_locked';
  end if;
  insert into public.threads (couple_id, prompt_id, source, created_by) values (v_couple, p_prompt, 'explore', v_user)
  on conflict (couple_id, prompt_id) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.threads where couple_id = v_couple and prompt_id = p_prompt;
  end if;
  return v_id;
end $$;

-- Opens a whole game or quiz at once, so it can be played without waiting between questions.
create function public.open_pack(p_pack text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v public.packs;
begin
  select * into v from public.packs where id = p_pack and active and kind in ('quiz', 'game');
  if not found then raise exception 'That one is not here any more.' using errcode = 'P0002'; end if;
  if v.topic not in (select private.couple_topics(v_couple)) then
    raise exception 'This topic is not on for both of you.' using errcode = 'P0001', hint = 'topic_off';
  end if;
  insert into public.threads (couple_id, prompt_id, source, created_by)
  select v_couple, p.id, 'explore', v_user from public.prompts p where p.pack_id = p_pack and p.active
  on conflict (couple_id, prompt_id) do nothing;
end $$;

-- The same list as before, now saying which pack a conversation belongs to.
drop function public.inbox();
create function public.inbox()
returns table (
  thread_id uuid, prompt_id text, source text, day date, created_at timestamptz,
  kind text, topic text, depth text, body text, options jsonb, follow_up text,
  status text, i_answered boolean, i_passed boolean, partner_answered boolean, partner_passed boolean,
  unread int, message_count int, last_activity_at timestamptz,
  intro text, pack_id text, pack_position int, pack_kind text, pack_title text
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
    greatest(t.created_at, mine.saved_at, mine.edited_at, theirs.saved_at, theirs.edited_at, n.last_message),
    p.intro, p.pack_id, p.pack_position, k.kind, k.title
  from me
  join public.threads t on t.couple_id = me.couple
  join public.prompts p on p.id = t.prompt_id
  left join public.packs k on k.id = p.pack_id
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

-- Looking at the results of a game is reading all of it.
create function public.mark_pack_read(p_pack text) returns void
language sql security definer set search_path = '' as $$
  insert into public.thread_reads (thread_id, user_id, last_read_at)
  select i.thread_id, auth.uid(), clock_timestamp() from public.inbox() i where i.pack_id = p_pack and i.status = 'new'
  on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at
$$;

-- ---------------------------------------------------------------------------
-- Repair: the database moves it from step to step, so two phones cannot disagree
-- ---------------------------------------------------------------------------
--   writing    each writes their side in private
--   listening  both sides are open; each says back what they understood, the other confirms it
--   agreeing   both feel understood; one suggests a step, the other agrees
--   settled    a step is agreed; look back on `revisit_on`
--   closed     done

alter table public.repairs add column paused_by uuid references auth.users (id) on delete set null;
create index repairs_paused_by on public.repairs (paused_by);
alter table public.repair_sides
  add column confirmed_at timestamptz,                                  -- the other person: "yes, that is what I meant"
  add column missing text check (char_length(missing) <= 1000);         -- or: "not quite, you missed this"
revoke update (status, settled_at, pause_until, revisit_on) on public.repairs from authenticated;

create function private.guard_repair_side() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_status text; v_open boolean;
begin
  select r.status into v_status from public.repairs r where r.id = new.repair_id for update;
  if v_status in ('settled', 'closed') then
    raise exception 'This one is already finished.' using errcode = 'P0001', hint = 'repair_finished';
  end if;
  v_open := private.both_sides_ready(new.repair_id);
  if new.ready_at is not null and nullif(btrim(new.happened), '') is null then
    raise exception 'Write what happened first.' using errcode = '23514', hint = 'empty';
  end if;
  if tg_op = 'INSERT' then
    new.understood_at := null; new.reflection := null;
    return new;
  end if;
  if v_open and (new.happened, new.feelings, new.need, new.own_part, new.ready_at)
      is distinct from (old.happened, old.feelings, old.need, old.own_part, old.ready_at) then
    raise exception 'Both sides are open now, so they stay as they were written.' using errcode = 'P0001', hint = 'sides_open';
  end if;
  if new.reflection is distinct from old.reflection then
    if not v_open then
      raise exception 'Their side is not open yet.' using errcode = 'P0001', hint = 'sides_closed';
    end if;
    if old.confirmed_at is not null then return old; end if; -- a late repeat must not undo a yes
    new.understood_at := now(); new.confirmed_at := null; new.missing := null;
  end if;
  return new;
end $$;
create trigger guard_side before insert or update on public.repair_sides
  for each row execute function private.guard_repair_side();

create function private.advance_repair() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.repairs r set status = 'listening'
  where r.id = new.repair_id and r.status = 'writing' and private.both_sides_ready(r.id);
  update public.repairs r set status = 'agreeing'
  where r.id = new.repair_id and r.status = 'listening'
    and (select count(*) from public.repair_sides s where s.repair_id = r.id and s.confirmed_at is not null) = 2;
  return null;
end $$;
create trigger advance after insert or update on public.repair_sides
  for each row execute function private.advance_repair();

create function private.our_repair(p_repair uuid) returns public.repairs
language plpgsql security definer set search_path = '' as $$
declare v public.repairs; v_couple uuid := private.require_couple();
begin
  perform private.require_user();
  select * into v from public.repairs r where r.id = p_repair and r.couple_id = v_couple for update;
  if not found then raise exception 'That is not here any more.' using errcode = 'P0002'; end if;
  return v;
end $$;

-- "Yes, that is what I meant", or what is missing. Only the person who was listened to can say it.
create function public.confirm_reflection(p_repair uuid, p_ok boolean, p_missing text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.repairs := private.our_repair(p_repair);
begin
  if v.status <> 'listening' then return; end if;
  update public.repair_sides s set
    confirmed_at = case when p_ok then now() end,
    missing = case when p_ok then null else nullif(btrim(p_missing), '') end
  where s.repair_id = p_repair and s.user_id <> auth.uid() and s.understood_at is not null;
end $$;

create function public.pause_repair(p_repair uuid, p_until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.repairs := private.our_repair(p_repair);
begin
  if v.status in ('settled', 'closed') then return; end if;
  if p_until <= now() or p_until > now() + interval '8 days' then
    raise exception 'Pick a time within the next week.' using errcode = 'P0001', hint = 'bad_time';
  end if;
  if v.pause_until is not null and v.pause_until >= p_until and v.paused_by is distinct from auth.uid() then return; end if;
  update public.repairs set pause_until = p_until, paused_by = auth.uid() where id = p_repair;
end $$;

-- Whoever asked for the pause can end it early. After it has passed, nobody has to.
create function public.resume_repair(p_repair uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.repairs := private.our_repair(p_repair);
begin
  if v.pause_until > now() and v.paused_by is distinct from auth.uid() then
    raise exception 'Your partner asked for this pause. It ends by itself.' using errcode = 'P0001', hint = 'not_your_pause';
  end if;
  update public.repairs set pause_until = null, paused_by = null where id = p_repair;
end $$;

-- Looking back at an agreed step, or stopping early. `p_again` opens it for another step.
create function public.finish_repair(p_repair uuid, p_again boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.repairs := private.our_repair(p_repair);
begin
  if p_again then
    if v.status <> 'settled' then return; end if;
    update public.repairs set status = 'agreeing', settled_at = null, revisit_on = null where id = p_repair;
  else
    update public.repairs set status = 'closed', pause_until = null, paused_by = null, revisit_on = null where id = p_repair;
  end if;
end $$;

create or replace function public.accept_step(p_step uuid, p_due date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v public.repair_steps; v_status text; v_task uuid;
begin
  select s.* into v from public.repair_steps s join public.repairs r on r.id = s.repair_id
  where s.id = p_step and r.couple_id = v_couple for update of s, r;
  if not found then raise exception 'That suggestion is gone.' using errcode = 'P0002'; end if;
  if v.proposed_by = v_user then
    raise exception 'Your partner agrees to this one.' using errcode = 'P0001', hint = 'own_step';
  end if;
  select id into v_task from public.tasks where repair_id = v.repair_id and title = left(v.body, 200) limit 1;
  if v.accepted_at is not null and v_task is not null then return v_task; end if;
  select r.status into v_status from public.repairs r where r.id = v.repair_id;
  if v_status <> 'agreeing' then
    raise exception 'You have already agreed on a step.' using errcode = 'P0001', hint = 'already_agreed';
  end if;
  update public.repair_steps set accepted_at = now() where id = p_step;
  insert into public.tasks (couple_id, created_by, title, repair_id, due_on, check_in_on)
  values (v_couple, v_user, left(v.body, 200), v.repair_id, p_due, coalesce(p_due, current_date + 7))
  returning id into v_task;
  update public.repairs set status = 'settled', settled_at = now(), pause_until = null, paused_by = null,
    revisit_on = coalesce(p_due, current_date + 7) where id = v.repair_id;
  return v_task;
end $$;

drop policy "suggest a next step" on public.repair_steps;
create policy "suggest a next step" on public.repair_steps for insert to authenticated
  with check (proposed_by = (select auth.uid()) and accepted_at is null and exists (
    select 1 from public.repairs r where r.id = repair_id and r.couple_id = (select private.my_couple_id()) and r.status = 'agreeing'));

-- Your own words can go, except while you are both in the middle of reading them.
create policy "take back my side" on public.repair_sides for delete to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.repairs r where r.id = repair_id and r.status in ('writing', 'settled', 'closed')));
grant delete on public.repair_sides to authenticated;
create policy "drop a repair my partner has not joined" on public.repairs for delete to authenticated
  using (opened_by = (select auth.uid()) and status = 'writing' and couple_id = (select private.my_couple_id()));
grant delete on public.repairs to authenticated;

create function private.guard_repair_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (
    select 1 from public.repair_sides s where s.repair_id = old.id and s.user_id <> auth.uid() and s.ready_at is not null)
    and exists (select 1 from public.couples c where c.id = old.couple_id and c.ended_at is null) then
    raise exception 'Your partner has already written their side. You can close it instead.' using errcode = 'P0001', hint = 'partner_wrote';
  end if;
  return old;
end $$;
create trigger guard_delete before delete on public.repairs for each row execute function private.guard_repair_delete();

-- Whose turn it is in every repair, worked out in one place. It says whether my partner is ready, never what they wrote.
create function public.our_repairs(p_today date)
returns table (
  id uuid, title text, status text, opened_by uuid, created_at timestamptz, updated_at timestamptz,
  pause_until timestamptz, paused_by uuid, revisit_on date, settled_at timestamptz,
  my_ready boolean, their_ready boolean, turn text
)
language sql stable security definer set search_path = '' as $$
  select r.id, r.title, r.status, r.opened_by, r.created_at, r.updated_at, r.pause_until, r.paused_by, r.revisit_on, r.settled_at,
    mine.ready_at is not null, theirs.ready_at is not null,
    case
      when r.pause_until > now() then 'nobody'
      when r.status = 'writing' then case when mine.ready_at is null then 'me' else 'them' end
      when r.status = 'listening' then case
        when mine.understood_at is null or mine.missing is not null then 'me'
        when theirs.understood_at is not null and theirs.confirmed_at is null and theirs.missing is null then 'me'
        else 'them' end
      when r.status = 'agreeing' then case
        when exists (select 1 from public.repair_steps s where s.repair_id = r.id and s.accepted_at is null and s.proposed_by <> auth.uid()) then 'me'
        when exists (select 1 from public.repair_steps s where s.repair_id = r.id and s.accepted_at is null) then 'them'
        else 'me' end
      when r.status = 'settled' and r.revisit_on <= p_today then 'me'
      else 'nobody' end
  from public.repairs r
  left join public.repair_sides mine on mine.repair_id = r.id and mine.user_id = auth.uid()
  left join public.repair_sides theirs on theirs.repair_id = r.id and theirs.user_id <> auth.uid()
  where r.couple_id = private.my_couple_id()
  order by r.status in ('settled', 'closed'), r.updated_at desc
$$;

-- ---------------------------------------------------------------------------
-- Us: the weekly check-in, and photos
-- ---------------------------------------------------------------------------

-- Who has checked in this week. Whether, never what.
create function public.checkin_status(p_week date)
returns table (mine boolean, theirs boolean)
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_or(c.user_id = auth.uid()), false), coalesce(bool_or(c.user_id <> auth.uid()), false)
  from public.checkins c where c.couple_id = private.my_couple_id() and c.week = p_week
$$;

create function private.guard_checkin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.week not between current_date - 21 and current_date + 1 then
      raise exception 'That week has passed.' using errcode = 'P0001', hint = 'bad_week';
    end if;
  elsif (new.closeness, new.energy, new.went_well, new.want_more) is distinct from (old.closeness, old.energy, old.went_well, old.want_more)
    and exists (select 1 from public.checkins c where c.couple_id = new.couple_id and c.week = new.week and c.user_id <> new.user_id) then
    raise exception 'You have both checked in, so this week is set.' using errcode = 'P0001', hint = 'locked_in';
  end if;
  return new;
end $$;
create trigger guard_checkin before insert or update on public.checkins for each row execute function private.guard_checkin();

-- A shared item can only point at our own conversations, and at a photo its author uploaded. Without this, a memory
-- could name the file of an answer that is still locked and open it.
create function private.guard_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.thread_id is not null and private.thread_couple(new.thread_id) is distinct from new.couple_id then
    raise exception 'That conversation is not yours to link.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_links before insert or update of thread_id on public.tasks for each row execute function private.guard_links();
create trigger guard_links before insert or update of thread_id on public.memories for each row execute function private.guard_links();

create function private.guard_memory_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.media_path is null then return new; end if;
  if tg_op = 'UPDATE' and new.media_path is not distinct from old.media_path then return new; end if;
  if auth.uid() is not null and new.media_path not like new.couple_id::text || '/' || auth.uid()::text || '/%' then
    raise exception 'That photo is not yours to add.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_photo before insert or update of media_path on public.memories for each row execute function private.guard_memory_photo();

-- Either of us can remove a shared memory, and its photo goes with it.
create function private.is_our_memory_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memories m where m.media_path = p_path and m.couple_id = private.my_couple_id())
$$;
create policy "delete a photo from our memories" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and private.is_our_memory_photo(name));

-- ---------------------------------------------------------------------------
-- Plans: tell both devices when a calendar has been read
-- ---------------------------------------------------------------------------

create function private.pulse_by_calendar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.pulse(m.couple_id, 'plans') from public.couple_members m
  where m.user_id = (case when tg_op = 'DELETE' then old.user_id else new.user_id end) and m.left_at is null;
  return null;
end $$;
create trigger pulse after insert or update or delete on public.calendar_sources for each row execute function private.pulse_by_calendar();

-- How many calendars each of us has connected, so the app can say what a free evening is based on.
create function public.calendars_connected()
returns table (mine int, theirs int, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where s.user_id = auth.uid())::int, count(*) filter (where s.user_id <> auth.uid())::int, min(s.last_synced_at)
  from public.calendar_sources s where s.user_id = auth.uid() or s.user_id = private.my_partner_id()
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.preview_invite(text) to anon;
revoke execute on function
  private.pack_step_done(uuid, text, int), private.guard_repair_side(), private.advance_repair(), private.our_repair(uuid),
  private.guard_repair_delete(), private.guard_checkin(), private.guard_links(), private.guard_memory_photo(),
  private.pulse_by_calendar() from public, anon, authenticated;
revoke execute on function private.is_our_memory_photo(text) from public, anon;
grant execute on function private.is_our_memory_photo(text) to authenticated;
revoke execute on function
  public.open_pack(text), public.inbox(), public.mark_pack_read(text), public.confirm_reflection(uuid, boolean, text),
  public.pause_repair(uuid, timestamptz), public.resume_repair(uuid), public.finish_repair(uuid, boolean),
  public.our_repairs(date), public.checkin_status(date), public.calendars_connected() from authenticated;
grant execute on function
  public.open_pack(text), public.inbox(), public.mark_pack_read(text), public.confirm_reflection(uuid, boolean, text),
  public.pause_repair(uuid, timestamptz), public.resume_repair(uuid), public.finish_repair(uuid, boolean),
  public.our_repairs(date), public.checkin_status(date), public.calendars_connected() to authenticated;

-- ---------------------------------------------------------------------------
-- Talk: find something either of us said
-- ---------------------------------------------------------------------------
-- Runs as the person asking, so row level security decides what can be found: a locked answer cannot.
-- A function rather than a filter, because a filter would put the words in a web address and in request logs.
create function public.search_talk(p_query text)
returns table (thread_id uuid, snippet text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern),
  hits as (
    select a.thread_id, a.body, a.answered_at as at from public.answers a, q where a.body ilike q.pattern
    union all
    select m.thread_id, m.body, m.created_at from public.messages m, q where m.body ilike q.pattern)
  select distinct on (h.thread_id) h.thread_id, left(h.body, 240)
  from hits h join public.threads t on t.id = h.thread_id
  where char_length(btrim(p_query)) >= 2 and t.couple_id = (select private.my_couple_id())
  order by h.thread_id, h.at desc
  limit 200
$$;
revoke execute on function public.search_talk(text) from public, anon;
grant execute on function public.search_talk(text) to authenticated;
