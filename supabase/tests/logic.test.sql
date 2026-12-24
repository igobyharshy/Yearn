-- The rules around the edges: joining with what you wrote alone, swapped questions, the streak over time zones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(39);

insert into auth.users (id, email, raw_user_meta_data) select (p || '0000000-0000-0000-0000-000000000000')::uuid, p || '@test.dev', jsonb_build_object('name', n)
from (values ('a', 'Ana'), ('b', 'Ben'), ('c', 'Cy'), ('d', 'Dee')) v(p, n);
create table public.notes (k text primary key, v text);
grant all on public.notes to authenticated, anon;
create function public.act_as(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p || '0000000-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p || '0000000-0000-0000-0000-000000000000', true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function public.act_as(text) to public;
create function public.note(p text) returns text language sql as $$ select v from public.notes where k = p $$;
grant execute on function public.note(text) to public;
-- What the person running the project could see, for checking what happened behind the rules.
create function public.as_owner() returns void language sql as $$ select set_config('role', 'postgres', true) $$;
grant execute on function public.as_owner() to public;

-- Joining with what you wrote alone -------------------------------------------
select act_as('a');
insert into notes select 'code', code from create_invite();
insert into notes select 'space_a', id::text from couples;
insert into notes select 'p' || row_number() over (order by p.id), p.id from (
  select p.id from prompts p join topics t on t.slug = p.topic where p.daily and not t.sensitive and p.stages is null and p.living is null order by p.id limit 4) p;
insert into notes select 'p_sensitive', p.id from prompts p join topics t on t.slug = p.topic where p.daily and t.sensitive and p.stages is null and p.living is null order by p.id limit 1;
insert into notes select 'a_p1', open_thread(note('p1'))::text;
select submit_answer(gen_random_uuid(), note('a_p1')::uuid, 'Ana, asked in both');

select act_as('b');
select is((select count(*)::int from my_solo_start()), 0, 'without a space there is nothing to bring');
select start_couple();
insert into notes select 'space_b', id::text from couples;
insert into topic_preferences (user_id, topic, enabled) select auth.uid(), slug, true from topics where sensitive;
select submit_answer(gen_random_uuid(), open_thread(note('p1')), 'Ben, asked in both');
insert into notes select 'b_p2', open_thread(note('p2'))::text;
select as_owner();
insert into storage.objects (bucket_id, name) values ('media', note('space_b') || '/b0000000-0000-0000-0000-000000000000/one.jpg'),
  ('media', note('space_b') || '/b0000000-0000-0000-0000-000000000000/two.jpg'), ('media', note('space_b') || '/b0000000-0000-0000-0000-000000000000/unused.jpg');
select act_as('b');
select submit_answer(gen_random_uuid(), note('b_p2')::uuid, 'Ben alone', p_media_path => note('space_b') || '/' || auth.uid() || '/one.jpg', p_media_kind => 'photo');
select submit_answer(gen_random_uuid(), open_thread(note('p_sensitive')), 'Ben, too private');
insert into tasks (couple_id, title, thread_id) values (note('space_b')::uuid, 'From the talk', note('b_p2')::uuid), (note('space_b')::uuid, 'On its own', null);
insert into memories (couple_id, title, media_path) values (note('space_b')::uuid, 'A day out', note('space_b') || '/' || auth.uid() || '/two.jpg');
insert into bucket_items (couple_id, title) values (note('space_b')::uuid, 'See the sea');
select is((select (answers, plans, us) from my_solo_start()), row(3, 2, 2), 'the join screen can say what you have');
select isnt((select accept_invite(note('code'), true)), null, 'Ben joins Ana and brings it');
select is((select (answers, plans, us) from my_solo_start()), null, 'after that he has no space of his own');
select is((select count(*)::int from threads where couple_id = note('space_a')::uuid), 2, 'the question asked in both is there once');
select is((select status from inbox() where prompt_id = note('p1')), 'new', 'and is open to both, since both answered it');
select is((select status from inbox() where prompt_id = note('p2')), 'waiting', 'the other one waits for Ana');
select is((select count(*)::int from inbox() where prompt_id = note('p_sensitive')), 0, 'a topic that is not on for both does not come along');
select is((select answers from my_past()), 1, 'it stays with his own words from before');
select is((select count(*)::int from tasks where couple_id = note('space_a')::uuid), 2, 'his to-dos come along');
select is((select thread_id::text from tasks where title = 'From the talk'), note('b_p2'), 'still linked to the conversation');

select act_as('a');
select is((select status from inbox() where prompt_id = note('p2')), 'your_turn', 'for Ana it is her turn');
select is((select count(*)::int from answers where body = 'Ben alone'), 0, 'and she cannot read his answer yet');
select is((select count(*)::int from memories) + (select count(*)::int from bucket_items), 2, 'memories and wishes are shared at once');
select is((select count(*)::int from storage.objects where name like '%two.jpg'), 1, 'she can open the photo of a memory he brought');
select is((select count(*)::int from storage.objects where name like '%one.jpg'), 0, 'but not the photo of a locked answer');
select submit_answer(gen_random_uuid(), note('b_p2')::uuid, 'Ana too');
select is((select count(*)::int from storage.objects where name like '%one.jpg'), 1, 'which opens when she has answered');

-- Deleting what I wrote takes exactly the right files ----------------------------
select act_as('b');
select is((select string_agg(right(f, 10), ' ') from my_files(note('space_b')::uuid) f), 'unused.jpg', 'deleting the old space keeps photos that moved on');
select is((select count(*)::int from my_files(note('space_a')::uuid)), 2, 'deleting the shared space takes them');
select is((select count(*)::int from my_files()), 3, 'and deleting the account takes everything');
select act_as('a');
select is((select count(*)::int from my_files()), 0, 'nobody gets a list of someone else''s files');

-- Leaving it behind is the default --------------------------------------------
select act_as('b');
select end_couple();
insert into notes select 'code2', code from create_invite();
select act_as('d');
select start_couple();
insert into tasks (couple_id, title) select id, 'About someone else' from couples;
select accept_invite(note('code2'));
select is((select count(*)::int from tasks where couple_id = (select id from couples where ended_at is null)), 0, 'without a yes, nothing comes along');
select act_as('b');
select is((select count(*)::int from tasks t join couples c on c.id = t.couple_id where c.ended_at is null), 0, 'and the partner never sees it');

-- An answer belongs to its question --------------------------------------------
insert into notes select 'daily', open_daily((now() at time zone 'UTC')::date)::text;
insert into notes select 'asked', prompt_id from threads where id = note('daily')::uuid;
select act_as('d');
select swap_daily(note('daily')::uuid, 'not_now');
select act_as('b');
select isnt((select prompt_id from threads where id = note('daily')::uuid), note('asked'), 'Dee swapped the question');
select throws_like($$ select submit_answer(gen_random_uuid(), note('daily')::uuid, 'for the old one', p_prompt => note('asked')) $$, '%swapped since%', 'an answer to the old one is not saved under the new one');
select lives_ok($$ select submit_answer(gen_random_uuid(), note('daily')::uuid, 'for the new one', p_prompt => (select prompt_id from threads where id = note('daily')::uuid)) $$, 'an answer to the new one is');

-- "Just not today" is not "never" -----------------------------------------------
select as_owner();
insert into notes select 'couple', couple_id::text from couple_members where user_id = 'b0000000-0000-0000-0000-000000000000' and left_at is null;
delete from threads where couple_id = note('couple')::uuid;
delete from prompt_feedback;
insert into notes select 'next', private.pick_prompt(note('couple')::uuid, current_date);
insert into prompt_feedback (user_id, couple_id, prompt_id, reason, skipped) values ('b0000000-0000-0000-0000-000000000000', note('couple')::uuid, note('next'), 'not_now', true);
select isnt(private.pick_prompt(note('couple')::uuid, current_date), note('next'), 'a question swapped today does not come straight back');
update prompt_feedback set created_at = now() - interval '31 days' where couple_id = note('couple')::uuid;
select is(private.pick_prompt(note('couple')::uuid, current_date), note('next'), 'it comes back after a month');
update prompt_feedback set reason = 'not_us' where couple_id = note('couple')::uuid;
select isnt(private.pick_prompt(note('couple')::uuid, current_date), note('next'), 'but not when it was never for them');

-- The streak ------------------------------------------------------------------
-- Days before today, both answered, except the ones in `missed`.
create function public.play(days int, missed int[]) returns void language plpgsql as $$
declare v_thread uuid; d int; v_day date := (now() at time zone 'UTC' - interval '3 hours')::date;
begin
  delete from public.threads where couple_id = public.note('couple')::uuid;
  for d in 0..days loop
    insert into public.threads (couple_id, prompt_id, source, day, created_at)
    select public.note('couple')::uuid, p.id, 'daily', v_day - d, now() from public.prompts p where p.daily order by p.id offset d limit 1 returning id into v_thread;
    if d = any (missed) then continue; end if;
    insert into public.answers (id, thread_id, author_id, body, answered_at) select gen_random_uuid(), v_thread, m.user_id, 'x', now() from public.couple_members m where m.couple_id = public.note('couple')::uuid;
  end loop;
end $$;
create function public.streak(ahead int default 0) returns table (current int, rest_ago int, rest_available boolean) language sql as $$
  select s.current, ((now() at time zone 'UTC' - interval '3 hours')::date - s.rest_day), s.rest_available from public.our_streak((now() at time zone 'UTC' - interval '3 hours')::date + ahead) s
$$;
grant execute on function public.streak(int) to authenticated;
update profiles set timezone = 'UTC';

select play(5, '{0}'); select act_as('b');
select is((select (current, rest_ago, rest_available) from streak()), row(5, null::int, true), 'today does not count against you while it lasts');
select as_owner(); select play(9, '{3}'); select act_as('b');
select is((select (current, rest_ago, rest_available) from streak()), row(9, 3, false), 'one missed day is a day off, and it is named');
select as_owner(); select play(9, '{3,5}'); select act_as('b');
select is((select current from streak()), 4, 'two in a week end the run');
select as_owner(); select play(12, '{2,9}'); select act_as('b');
select is((select (current, rest_ago) from streak()), row(11, 2), 'one in each of two weeks does not');
select as_owner(); select play(3, '{1,2,3}'); select act_as('b');
select is((select (current, rest_ago, rest_available) from streak()), row(1, null::int, true), 'a missed day with nothing before it is not a day off');
-- Ben is already a day ahead. For Dee it is still "today", which is open until 3 am.
select as_owner(); select play(5, '{0,3}'); select act_as('b');
select is((select (current, rest_ago) from streak(1)), row(4, 3), 'a day that is still open for my partner is not missed yet');
select as_owner(); update profiles set timezone = 'Nowhere/Land'; select act_as('b');
select is((select current from streak(1)), 4, 'a time zone nobody knows does not break it');

-- Invites ---------------------------------------------------------------------
select as_owner();
insert into invites (code, couple_id, created_by) values ('ABCDEFGH', note('couple')::uuid, 'b0000000-0000-0000-0000-000000000000');
select act_as('c');
select is((select state from preview_invite('ABCDEFGH')), 'used', 'an invite to a space that is full says so before you try');

-- An empty space goes ---------------------------------------------------------
select act_as('d'); select delete_my_account();
select as_owner();
select isnt((select ended_at from couples where id = note('couple')::uuid), null, 'a space one person has left is closed, and kept for the other');
select act_as('b'); select delete_my_account();
select as_owner();
select is((select count(*) from couples where id = note('couple')::uuid), 0::bigint, 'and is gone once both accounts are');

select * from finish();
rollback;
