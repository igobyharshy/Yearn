-- More than one answer to a question with several options.
--
-- "More than one of these" used to be saved as `both`, without which ones, so nobody could read back what they meant.
-- `choices` now holds the ones that were picked, in the order the question lists them. `choice` stays `both` beside it, so
-- an app that was installed before this still shows and sends what it always did. Row level security is on the whole row, so
-- a partner's `choices` open exactly when the rest of the answer does.

alter table public.answers add column choices text[]
  constraint answers_choices_check check (choices is null or (choice is not null and choice = 'both' and cardinality(choices) between 2 and 12));

drop function public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text, text);
-- Save, edit or pass. Safe to send twice, so an answer written offline can be retried until it lands.
create function public.submit_answer(
  p_id uuid, p_thread uuid, p_body text default null, p_choice text default null,
  p_media_path text default null, p_media_kind text default null,
  p_passed boolean default false, p_answered_at timestamptz default now(), p_timezone text default 'UTC',
  p_prompt text default null, p_choices text[] default null
) returns public.answers
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user(); v_couple uuid := private.require_couple();
  v_thread public.threads; v_prompt public.prompts; v public.answers; v_choices text[];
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
  elsif p_choices is not null then
    -- Which ones. Each has to be an answer to this question, and there have to be at least two.
    select array_agg(o.value ->> 'id' order by o.ordinality) into v_choices
    from jsonb_array_elements(v_prompt.options) with ordinality o where o.value ->> 'id' = any (p_choices);
    if v_prompt.kind <> 'choice' or p_choice <> 'both' or coalesce(cardinality(v_choices), 0) < 2
       or exists (select 1 from unnest(p_choices) c where c is null or c <> all (v_choices)) then
      raise exception 'Pick from the answers to this question.' using errcode = '23514', hint = 'bad_choice';
    end if;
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
    insert into public.answers (id, thread_id, author_id, body, choice, choices, media_path, media_kind, passed, answered_at, on_time)
    values (p_id, p_thread, v_user, v_body, p_choice, v_choices, p_media_path, p_media_kind, p_passed, v_at, v_on_time)
    returning * into v;
    return v;
  end if;

  if (v.body, v.choice, v.choices, v.media_path, v.passed) is not distinct from (v_body, p_choice, v_choices, p_media_path, p_passed) then
    return v; -- the same thing again
  end if;
  if v_at < coalesce(v.edited_at, v.answered_at) then return v; end if; -- an old retry must not undo a newer edit
  if v_prompt.kind <> 'open' and not v.passed
     and exists (select 1 from public.answers a where a.thread_id = p_thread and a.author_id <> v_user and not a.passed) then
    raise exception 'You have both picked, so this one is locked in.' using errcode = 'P0001', hint = 'locked_in';
  end if;
  update public.answers set body = v_body, choice = p_choice, choices = v_choices, media_path = p_media_path, media_kind = p_media_kind,
    passed = p_passed, edited_at = v_at, saved_at = now()
  where id = v.id returning * into v;
  return v;
end $$;

revoke execute on function public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text, text, text[]) from public, anon;
grant execute on function public.submit_answer(uuid, uuid, text, text, text, text, boolean, timestamptz, text, text, text[]) to authenticated;
