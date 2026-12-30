-- Who is told what, when, and what it never says.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(57);

insert into auth.users (id, email, raw_user_meta_data) select (p || '0000000-0000-0000-0000-000000000000')::uuid, p || '@test.dev', jsonb_build_object('name', n)
from (values ('a', 'Ana'), ('b', 'Ben'), ('c', 'Cy')) v(p, n);
create table public.notes (k text primary key, v text);
grant all on public.notes to authenticated, anon, service_role;
create function public.act_as(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p || '0000000-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p || '0000000-0000-0000-0000-000000000000', true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function public.act_as(text) to public;
create function public.note(p text) returns text language sql as $$ select v from public.notes where k = p $$;
grant execute on function public.note(text) to public;
create function public.as_owner() returns void language sql as $$ select set_config('role', 'postgres', true) $$;
grant execute on function public.as_owner() to public;
-- Lets the waiting time pass, sends what is due, and returns it as "title / body / path" lines. Nobody is in the app.
create function public.sent(p_minutes_away int default 10) returns text language plpgsql as $$
declare v jsonb;
begin
  perform as_owner();
  insert into private.last_here (user_id, at) select id, now() - make_interval(mins => p_minutes_away) from auth.users where email like '%@test.dev'
  on conflict (user_id) do update set at = excluded.at;
  update private.nudges set send_after = now() - interval '1 second' where settled_at is null;
  v := public.take_nudges((select key from private.nudge_service));
  return (select string_agg(concat_ws(' / ', m ->> 'title', m ->> 'body', m ->> 'path'), E'\n' order by m ->> 'address') from jsonb_array_elements(v -> 'messages') m);
end $$;
create function public.phone(p text) returns text language sql as $$ select rpad('phone-of-' || p, 40, 'x') $$;
grant execute on function public.phone(text) to public;
-- Puts someone's clock at a time of day, by moving them to where it is that time now.
create function public.clock(p text, p_time time) returns void language plpgsql as $$
declare v_minutes int := round(extract(epoch from (p_time - (now() at time zone 'UTC')::time)) / 60);
begin
  if v_minutes > 720 then v_minutes := v_minutes - 1440; elsif v_minutes < -720 then v_minutes := v_minutes + 1440; end if;
  -- POSIX zones count the other way around.
  update public.profiles set timezone = format('<X>%s%s:%s', case when v_minutes > 0 then '-' else '+' end, abs(v_minutes) / 60, lpad((abs(v_minutes) % 60)::text, 2, '0'))
  where id = (p || '0000000-0000-0000-0000-000000000000')::uuid;
end $$;

-- Writes a message now. Inside one test everything has the time the test began, which is before anything was read.
create function public.say(p text, p_thread text, p_body text) returns void language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  perform act_as(p);
  insert into messages (id, thread_id, body) values (v, p_thread::uuid, p_body);
  perform as_owner();
  update messages set created_at = clock_timestamp() where id = v;
end $$;
-- What was sent so far was an hour ago.
create function public.an_hour_later() returns void language plpgsql as $$
begin perform as_owner(); update private.nudges set settled_at = now() - interval '1 hour' where settled_at is not null; end $$;

-- Pairing -----------------------------------------------------------------------
select act_as('a');
insert into notes select 'code', code from create_invite();
select register_device('android', phone('a'));
select act_as('b');
select register_device('android', phone('b'));
select accept_invite(note('code'));
select as_owner();
select clock('a', '12:00'); select clock('b', '12:00');
select is(sent(), 'Ben has joined you / Your first question is ready. / /today', 'the one who invited hears that they joined');

-- Answers -----------------------------------------------------------------------
select act_as('a');
insert into notes select 'day', ((now() at time zone (select timezone from profiles where id = auth.uid())) - interval '3 hours')::date::text;
insert into notes select 'daily', open_daily(note('day')::date)::text;
select submit_answer(gen_random_uuid(), note('daily')::uuid, 'the secret words');
select as_owner();
select is((select count(*)::int from private.nudges where settled_at is null and send_after > now()), 1, 'it waits a moment, in case Ben is already looking');
select is(sent(), 'Ana has answered / Answer to open it. / /today', 'an answer tells the other one, and not what it says');
select is(sent(), null, 'once');
select act_as('b');
select submit_answer(gen_random_uuid(), note('daily')::uuid, 'more secret words');
select is(sent(), 'Your answers are open / You have both answered. / /today', 'the second answer opens both');

-- Messages ----------------------------------------------------------------------
select say('b', note('daily'), 'secret one'), say('b', note('daily'), 'secret two');
select is(sent(), 'Ben wrote to you / Open your conversation. / /today', 'two messages are one nudge');
select say('b', note('daily'), 'secret three');
select is(sent(), null, 'nothing more until Ana has been back');
select say('b', note('daily'), 'secret four');
select an_hour_later();
select is(sent(30), 'Ben wrote to you / Open your conversation. / /today', 'and then again');
select say('b', note('daily'), 'secret five');
select act_as('a');
select mark_read(note('daily')::uuid);
select an_hour_later();
select is(sent(30), null, 'what has been read on another device is not told');

-- An answer is worth more than telling someone about it.
alter table private.nudges add constraint broken check (kind <> 'messages') not valid;
select act_as('b');
select lives_ok($$insert into messages (id, thread_id, body) values (gen_random_uuid(), note('daily')::uuid, 'secret and kept')$$, 'a message is saved even when telling someone fails');
select as_owner();
alter table private.nudges drop constraint broken;
select act_as('a');
select mark_read(note('daily')::uuid);

-- Being in the app ----------------------------------------------------------------
select say('b', note('daily'), 'secret six');
select act_as('a');
select i_am_here();
select as_owner();
update private.nudges set send_after = now() - interval '1 second' where settled_at is null;
select is(take_nudges((select key from private.nudge_service)) -> 'messages', '[]', 'someone who has been in the app since is not told');
select is((select count(*)::int from private.nudges where settled_at is null), 0, 'and it is not kept for later');
select act_as('a');
select mark_read(note('daily')::uuid);
select an_hour_later();
update private.last_here set at = clock_timestamp() where user_id::text like 'a%';
select say('b', note('daily'), 'secret seven');
select as_owner();
update private.nudges set send_after = now() - interval '1 second' where settled_at is null;
select is(take_nudges((select key from private.nudge_service)) -> 'messages', '[]', 'someone who had it open this minute is asked again in a minute');
select is((select count(*)::int from private.nudges where settled_at is null and send_after > now()), 1, 'so nothing is lost if they had just closed it');
select is(sent(), 'Ben wrote to you / Open your conversation. / /today', 'and then they are told');

-- Passing, and games -----------------------------------------------------------------
select act_as('a');
insert into notes select 'quiz', k.id from packs k join topics t on t.slug = k.topic where k.kind = 'quiz' and k.active and not t.sensitive order by k.id limit 1;
select open_pack(note('quiz'));
insert into notes select 'q' || row_number() over (order by p.pack_position), t.id::text from threads t join prompts p on p.id = t.prompt_id where p.pack_id = note('quiz');
select submit_answer(gen_random_uuid(), note('q1')::uuid, null, 'both');
select is(sent(), null, 'one question of a quiz says nothing');
select act_as('a');
select submit_answer(gen_random_uuid(), v::uuid, null, 'both') from notes where k ~ '^q\d+$' and k <> 'q1';
select is(sent(), 'Ana has finished a game / Play your side to compare. / /explore/' || note('quiz'), 'the last one does, once');
select act_as('b');
insert into notes select 'open1', open_thread((select p.id from prompts p join topics t on t.slug = p.topic where p.kind = 'open' and p.daily and not t.sensitive and p.pack_id is null and p.stages is null and p.living is null
  and not exists (select 1 from threads x where x.prompt_id = p.id) order by p.id limit 1))::text;
select submit_answer(gen_random_uuid(), note('open1')::uuid, p_passed => true);
select is(sent(), null, 'passing is never announced');

-- Repair ------------------------------------------------------------------------------
select act_as('a');
insert into repairs (id, couple_id, title) select 'aaaaaaaa-0000-0000-0000-000000000001', id, 'the secret argument' from couples;
select is(sent(), 'Something is waiting for you / Open Yearn when you have a quiet moment. / /repair/aaaaaaaa-0000-0000-0000-000000000001', 'a repair is announced without its name');
select act_as('a');
insert into repair_sides (repair_id, happened) values ('aaaaaaaa-0000-0000-0000-000000000001', 'first draft');
select an_hour_later();
select is((select count(*)::int from private.nudges where settled_at is null), 0, 'writing a draft tells nobody');
select act_as('a');
update repair_sides set ready_at = now() where user_id = auth.uid();
select is(sent(30), 'Something is waiting for you / Open Yearn when you have a quiet moment. / /repair/aaaaaaaa-0000-0000-0000-000000000001', 'being ready does');
select act_as('b');
select pause_repair('aaaaaaaa-0000-0000-0000-000000000001', now() + interval '1 day');
select act_as('a');
update repair_sides set own_part = 'x' where user_id = auth.uid();
select is(sent(30), null, 'a pause is a pause');
select act_as('b');
select finish_repair('aaaaaaaa-0000-0000-0000-000000000001');
select is(sent(30), null, 'closing it is quiet');

-- Check-ins, plans, help ---------------------------------------------------------------
select act_as('b');
insert into checkins (couple_id, week, closeness, energy) select id, date_trunc('week', current_date)::date, 4, 4 from couples;
select is(sent(), 'Ben has checked in / Do yours to open both. / /us/check-in', 'a check-in');
select act_as('a');
insert into checkins (couple_id, week, closeness, energy) select id, date_trunc('week', current_date)::date, 4, 4 from couples;
select is(sent(), 'Your check-ins are open / You have both done this week. / /us/check-in', 'both check-ins');
select act_as('a');
insert into tasks (couple_id, title) select id, 'for both of us' from couples;
insert into tasks (couple_id, title, owner_id) select id, 'mine', auth.uid() from couples;
select is(sent(), null, 'a to-do for both, or for me, is not news for you');
select act_as('a');
insert into tasks (id, couple_id, title, owner_id) select 'aaaaaaaa-0000-0000-0000-000000000002', id, 'secret errand', 'b0000000-0000-0000-0000-000000000000' from couples;
select is(sent(), 'Ana gave you a to-do / It is in your plans. / /plans', 'one for you is');
select act_as('a');
insert into events (couple_id, title, on_date) select id, 'secret dinner', current_date + 5 from couples;
select is(sent(), 'Ana added a date / It is in your plans. / /plans', 'a date is for both of you');
select act_as('b');
insert into support_requests (subject, body) values ('s', 'b');
select as_owner();
update support_requests set reply = 'secret reply', status = 'answered', replied_at = now();
select is(sent(), 'We have answered your question / You asked us something in Help. / /settings/help', 'an answer from Help');

-- Several at once, and switches -----------------------------------------------------------
select say('b', note('daily'), 'secret eight');
select act_as('b');
insert into tasks (couple_id, title, owner_id) select id, 'another', 'a0000000-0000-0000-0000-000000000000' from couples;
select an_hour_later();
select is(sent(30), '2 things are waiting for you / Ben wrote to you. Ben gave you a to-do. / /today', 'several things are one nudge');
select act_as('a');
insert into nudge_settings (messages) values (false);
select say('b', note('daily'), 'secret nine');
select an_hour_later();
select is(sent(30), null, 'a kind that is off stays off');
select act_as('b');
select is((select count(*)::int from nudge_settings), 0, 'your partner cannot see what you turned off');
select throws_ok($$insert into nudge_settings (user_id) values ('a0000000-0000-0000-0000-000000000000')$$, '42501', null, 'or change it');

-- Quiet hours -------------------------------------------------------------------------------
select as_owner();
select clock('b', '23:30');
select ok(private.quiet_for('b0000000-0000-0000-0000-000000000000') between interval '8 hours 28 minutes' and interval '8 hours 31 minutes', 'quiet until eight in the morning, where they are');
select clock('b', '07:00');
select ok(private.quiet_for('b0000000-0000-0000-0000-000000000000') between interval '58 minutes' and interval '61 minutes', 'on both sides of midnight');
select clock('b', '08:30');
select is(private.quiet_for('b0000000-0000-0000-0000-000000000000'), null, 'and then it is over');
select clock('b', '23:30');
select say('a', note('daily'), 'secret ten');
select an_hour_later();
select is(sent(30), null, 'nothing arrives at night');
select ok((select send_after from private.nudges where settled_at is null) > now() + interval '8 hours', 'it waits for the morning');
select clock('b', '09:00');
select is(sent(30), 'Ana wrote to you / Open your conversation. / /today', 'and then it comes');
update profiles set timezone = 'Not/AZone' where id::text like 'b%';
select lives_ok($$select private.quiet_for('b0000000-0000-0000-0000-000000000000')$$, 'a clock nobody knows breaks nothing');

-- The reminder ---------------------------------------------------------------------------------
delete from private.nudges;
select clock('a', '18:40'); select clock('b', '18:40');
select private.queue_reminders();
select is((select count(*)::int from private.nudges), 0, 'not before its time');
select clock('a', '19:05');
update private.last_here set at = now() - interval '1 hour';
select private.queue_reminders(); select private.queue_reminders();
select is((select count(*)::int from private.nudges), 1, 'one, however often we look');
delete from tasks; delete from events;
delete from threads where source = 'daily';
select is(sent(60), 'Today''s question is ready / It takes a few minutes. / /today', 'the question is still open');
select private.queue_reminders();
select is((select count(*)::int from private.nudges), 1, 'and never a second one that day');
delete from private.nudges;
insert into tasks (couple_id, created_by, title, due_on) select id, 'b0000000-0000-0000-0000-000000000000', 'secret', (private.clock_of('a0000000-0000-0000-0000-000000000000'))::date from couples where ended_at is null and exists (select 1 from couple_members m where m.couple_id = couples.id and m.user_id::text like 'a%');
insert into events (couple_id, created_by, title, on_date) select couple_id, created_by, 'secret', due_on + 1 from tasks;
delete from private.nudges;
select private.queue_reminders();
select is(sent(60), 'Today''s question is ready / 1 to-do is due today. You have something planned tomorrow / /today', 'everything left of the day in one');
delete from private.nudges;
update private.last_here set at = now() - interval '8 days';
select private.queue_reminders();
select is((select count(*)::int from private.nudges), 0, 'someone who has not been here for a week is left alone');
update private.last_here set at = now() - interval '1 hour';
update nudge_settings set reminder = false;
select private.queue_reminders();
select is((select count(*)::int from private.nudges), 0, 'and it can be off');

-- Devices -----------------------------------------------------------------------------------------
select act_as('b');
select throws_ok($$select register_device('web', 'https://example.com/anything-at-all', repeat('k', 87), repeat('a', 22))$$, 'P0001', null, 'our server only ever calls a push service');
select throws_ok($$select register_device('web', 'https://evil.dev/?https://fcm.googleapis.com/x', repeat('k', 87), repeat('a', 22))$$, 'P0001', null, 'and is not fooled by an address inside an address');
select lives_ok($$select register_device('web', 'https://fcm.googleapis.com/fcm/send/abc', repeat('k', 87), repeat('a', 22))$$, 'a browser');
select register_device('android', phone('a'));
select as_owner();
select is((select user_id::text from private.devices where address = phone('a')), 'b0000000-0000-0000-0000-000000000000', 'a phone that changes hands stops being the first person''s');
select act_as('b');
select forget_other_devices(phone('b'));
select as_owner();
select is((select array_agg(address) from private.devices where user_id::text like 'b%'), array[phone('b')], 'a new password leaves only the device in your hand');

-- What must stay shut ---------------------------------------------------------------------------------
select act_as('b');
select throws_ok('select * from private.devices', '42501', null, 'nobody can list devices');
select throws_ok('select * from private.last_here', '42501', null, 'or see when someone was last here');
select throws_ok($$select take_nudges('x')$$, '42501', null, 'or take the nudges');
select as_owner();
select throws_ok($$select take_nudges('x')$$, '42501', null, 'not even our own server without the key');

select ok(not exists (select 1 from private.nudges n where to_jsonb(n)::text ~* 'secret'), 'no words were ever stored with a nudge');

select * from finish();
rollback;
