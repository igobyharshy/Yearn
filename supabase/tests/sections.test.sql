-- The rules behind Explore, Plans, Us and Repair, as tests. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(87);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000000', 'ana@test.dev', '{"name":"Ana"}'),
  ('b0000000-0000-0000-0000-000000000000', 'ben@test.dev', '{"name":"Ben"}'),
  ('d0000000-0000-0000-0000-000000000000', 'dee@test.dev', '{"name":"Dee"}'),
  ('e0000000-0000-0000-0000-000000000000', 'eva@test.dev', '{"name":"Eva"}');
insert into couples (id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2');
insert into couple_members (couple_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-000000000000'),
  ('00000000-0000-0000-0000-0000000000c1', 'b0000000-0000-0000-0000-000000000000'),
  ('00000000-0000-0000-0000-0000000000c2', 'd0000000-0000-0000-0000-000000000000');
insert into storage.objects (bucket_id, name) values
  ('media', '00000000-0000-0000-0000-0000000000c1/a0000000-0000-0000-0000-000000000000/hill.jpg'),
  ('media', '00000000-0000-0000-0000-0000000000c1/a0000000-0000-0000-0000-000000000000/other.jpg');
create function public.act_as(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p || '0000000-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p || '0000000-0000-0000-0000-000000000000', true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function public.act_as(text) to public;
create function public.step(p_pack text, n int) returns text language sql security definer as $$ select id from public.prompts where pack_id = p_pack and pack_position = n $$;
grant execute on function public.step(text, int) to public;
create function public.care(n int) returns uuid language sql security definer as $$ select t.id from public.threads t where t.prompt_id = public.step('pack-care-quiz', n) $$;
grant execute on function public.care(int) to public;

-- The written packs from the first libraries are gone from Explore ----------------
select is((select count(*)::int from packs where active and position <= 21 and kind in ('conversation', 'journey')), 0, 'no old conversation or journey is left');
select is((select count(*)::int from packs where active and position <= 21), 10, 'the old games and quizzes stay');
select is((select count(*)::int from prompts p join packs k on k.id = p.pack_id where p.active <> k.active), 0, 'a pack and its questions go together');
select cmp_ok((select count(*)::int from prompts where active and daily and kind = 'open'), '>', 300, 'Today keeps its written questions');
-- As it was when couples answered them.
update packs set active = true where id in ('journey-listen', 'pack-desire');
update prompts set active = true where pack_id in ('journey-listen', 'pack-desire');

-- Explore: games open at once, journeys one step at a time ----------------------
select act_as('a');
select lives_ok($$ select open_pack('pack-home-habits') $$, 'a game opens');
select lives_ok($$ select open_pack('pack-home-habits') $$, 'opening it again is harmless');
select is((select count(*)::int from inbox() where pack_id = 'pack-home-habits'), 10, 'all of its questions, once');
select throws_ok($$ select open_pack('journey-listen') $$, 'P0002', null, 'a journey does not open at once');
select throws_like($$ select open_thread(step('journey-listen', 2)) $$, '%both answered the one before%', 'step two is closed before step one');
select lives_ok($$ select submit_answer(gen_random_uuid(), open_thread(step('journey-listen', 1)), 'Trains') $$, 'Ana takes step one');
select throws_like($$ select open_thread(step('journey-listen', 2)) $$, '%both answered the one before%', 'one of them is not enough');
select act_as('b');
select is((select count(*)::int from search_talk('trains')), 0, 'search does not find an answer that is still locked');
select lives_ok($$ select submit_answer(gen_random_uuid(), open_thread(step('journey-listen', 1)), 'Boats') $$, 'Ben takes step one');
select is((select snippet from search_talk('TRAINS')), 'Trains', 'and finds it once it is open');
select is((select count(*)::int from search_talk('%%')), 0, 'a percent sign is only a percent sign');
select isnt(open_thread(step('journey-listen', 2)), null, 'then step two opens');
reset role;
update packs set active = false where id = 'journey-listen';
update prompts set active = false where pack_id = 'journey-listen';
select act_as('b');
select is((select i_answered and partner_answered from inbox() where prompt_id = step('journey-listen', 1)), true, 'an answered question stays in Talk after its pack is gone');
select is((select snippet from search_talk('TRAINS')), 'Trains', 'and can still be found and read');
select throws_ok($$ select open_thread(step('journey-listen', 3)) $$, 'P0002', null, 'but no new one opens');
select act_as('d');
select is((select count(*)::int from search_talk('trains')), 0, 'a stranger finds nothing');
select throws_like($$ select open_thread(step('pack-desire', 1)) $$, '%not on for both%', 'a sensitive topic stays shut until both turn it on');

-- Sets on a shelf ---------------------------------------------------------------
select act_as('a');
select is((select count(*)::int from packs where shelf is not null), 31, 'the shelves are filled');
select is((select count(*)::int from packs k where shelf is not null and not exists (select 1 from prompts p where p.pack_id = k.id)), 0, 'no set is empty');
select is((select count(*)::int from prompts p join packs k on k.id = p.pack_id where k.shelf in ('rather', 'wrong') and (p.kind <> 'this_or_that' or jsonb_array_length(p.options) <> 2)), 0, 'a choice between two has two sides');
select lives_ok($$ select open_pack('pack-wyr-terrible') $$, 'a set opens like any game');
select is((select count(*)::int from inbox() where pack_id = 'pack-wyr-terrible'), 12, 'with all of its questions');
select throws_like($$ select open_pack('pack-wyr-politics') $$, '%not on for both%', 'politics stays shut until both turn it on');

-- A question with several options takes more than one -----------------------------
select act_as('a');
select open_pack('pack-care-quiz');
select lives_ok($$ select submit_answer(gen_random_uuid(), care(1), null, 'both', p_choices => array['c', 'a']) $$, 'Ana picks two');
select is((select choices from answers where thread_id = care(1)), array['a', 'c'], 'both are kept, in the order of the question');
select lives_ok($$ select submit_answer(gen_random_uuid(), care(1), null, 'both', p_choices => array['a', 'c']) $$, 'sending it twice is harmless');
select is((select edited_at from answers where thread_id = care(1)), null, 'and is not an edit');
select throws_like($$ select submit_answer(gen_random_uuid(), care(2), null, 'both', p_choices => array['a', 'z']) $$, '%Pick from the answers%', 'only answers to this question');
select throws_like($$ select submit_answer(gen_random_uuid(), care(2), null, 'both', p_choices => array['a', 'a']) $$, '%Pick from the answers%', 'the same one twice is not several');
select throws_like($$ select submit_answer(gen_random_uuid(), care(2), null, 'a', p_choices => array['a', 'b']) $$, '%Pick from the answers%', 'and it has to say so');
select lives_ok($$ select submit_answer(gen_random_uuid(), care(2), null, 'both') $$, 'an app from before can still send more than one without saying which');
select act_as('b');
select is((select count(*)::int from answers where thread_id = care(1)), 0, 'Ben cannot see what Ana picked before he has');
select submit_answer(gen_random_uuid(), care(1), null, 'b');
select is((select choices from answers where thread_id = care(1) and author_id::text like 'a%'), array['a', 'c'], 'and sees every pick after');
select act_as('a');
select throws_like($$ select submit_answer(gen_random_uuid(), care(1), null, 'both', p_choices => array['a', 'b']) $$, '%locked in%', 'then picks stay as they are');
select lives_ok($$ select submit_answer(gen_random_uuid(), care(2), null, 'b') $$, 'until then they can change');
select is((select choices from answers where thread_id = care(2)), null, 'and one pick leaves no list behind');

-- Repair -----------------------------------------------------------------------
select act_as('a');
insert into repairs (id, couple_id, title) values ('90000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'Sunday');
select is((select turn from our_repairs(current_date)), 'me', 'whoever opens it writes first');
select throws_ok($$ insert into repair_sides (repair_id, ready_at) values ('90000000-0000-0000-0000-000000000001', now()) $$, '23514', null, 'an empty side cannot be ready');
insert into repair_sides (repair_id, happened, ready_at) values ('90000000-0000-0000-0000-000000000001', 'You left', now());
select throws_ok($$ update repairs set status = 'closed' $$, '42501', null, 'nobody moves a repair on by hand');
select is((select turn from our_repairs(current_date)), 'them', 'then it is with Ben');
select act_as('b');
select is((select turn || their_ready from our_repairs(current_date)), 'metrue', 'Ben knows she is ready');
select is((select count(*)::int from repair_sides), 0, 'and cannot read it');
select throws_like($$ select confirm_reflection('90000000-0000-0000-0000-000000000001', true); insert into repair_steps (repair_id, body) values ('90000000-0000-0000-0000-000000000001', 'x') $$, '%row-level security%', 'no step before both are heard');
insert into repair_sides (repair_id, happened, ready_at) values ('90000000-0000-0000-0000-000000000001', 'He laughed', now());
select is((select count(*)::int from repair_sides), 2, 'both sides open together');
select is((select status from our_repairs(current_date)), 'listening', 'and the repair moves on');
select throws_like($$ update repair_sides set happened = 'Something else' where user_id = auth.uid() $$, '%stay as they were written%', 'nobody rewrites a side that has been read');
delete from repair_sides where user_id = auth.uid();
select is((select count(*)::int from repair_sides), 2, 'or takes it back in the middle');
update repair_sides set reflection = 'You felt left' where user_id = auth.uid();
select throws_ok($$ update repair_sides set confirmed_at = now() where user_id = auth.uid() $$, '42501', null, 'you cannot say yourself that you understood');
select confirm_reflection('90000000-0000-0000-0000-000000000001', true);
select is((select confirmed_at from repair_sides where user_id = auth.uid()), null, 'not even through the function');
select act_as('a');
select confirm_reflection('90000000-0000-0000-0000-000000000001', false, 'And ashamed');
select act_as('b');
select is((select missing from repair_sides where user_id = auth.uid()), 'And ashamed', 'Ben hears what was missing');
update repair_sides set reflection = 'Left, and ashamed' where user_id = auth.uid();
select is((select missing from repair_sides where user_id = auth.uid()), null, 'saying it again clears that');
select lives_ok($$ select pause_repair('90000000-0000-0000-0000-000000000001', now() + interval '1 hour') $$, 'Ben asks for a break');
select act_as('a');
select throws_like($$ select resume_repair('90000000-0000-0000-0000-000000000001') $$, '%asked for this pause%', 'Ana cannot cut it short');
select is((select turn from our_repairs(current_date)), 'nobody', 'a pause is nobody''s turn');
select act_as('b');
select resume_repair('90000000-0000-0000-0000-000000000001');
select act_as('a');
select confirm_reflection('90000000-0000-0000-0000-000000000001', true);
update repair_sides set reflection = 'You felt laughed at' where user_id = auth.uid();
select act_as('b');
select confirm_reflection('90000000-0000-0000-0000-000000000001', true);
select is((select status from our_repairs(current_date)), 'agreeing', 'both understood, now a step');
insert into repair_steps (id, repair_id, body) values ('91000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', 'A sign for help');
select throws_like($$ select accept_step('91000000-0000-0000-0000-000000000001') $$, '%Your partner agrees%', 'you cannot agree with yourself');
select act_as('a');
select isnt(accept_step('91000000-0000-0000-0000-000000000001'), null, 'Ana agrees');
select accept_step('91000000-0000-0000-0000-000000000001');
select is((select count(*)::int from tasks where repair_id is not null), 1, 'it becomes one to-do, even when pressed twice');
select is((select turn from our_repairs(current_date)), 'nobody', 'then there is nothing to do');
select is((select turn from our_repairs(current_date + 7)), 'me', 'until a week later');
select act_as('d');
select is((select count(*)::int from our_repairs(current_date)) + (select count(*)::int from repair_sides), 0, 'a stranger sees none of it');
select throws_ok($$ select finish_repair('90000000-0000-0000-0000-000000000001') $$, 'P0002', null, 'and cannot close it');

-- The weekly check-in ------------------------------------------------------------
select act_as('a');
insert into checkins (couple_id, week, closeness, energy, want_more) values ('00000000-0000-0000-0000-0000000000c1', date_trunc('week', current_date)::date, 4, 2, 'Slow mornings');
select act_as('b');
select is((select mine::text || theirs from checkin_status(date_trunc('week', current_date)::date)), 'falsetrue', 'Ben sees that she did it');
select is((select count(*)::int from checkins), 0, 'and not what she said');
select throws_like($$ insert into checkins (couple_id, week, closeness, energy) values ('00000000-0000-0000-0000-0000000000c1', (date_trunc('week', current_date) - interval '35 days')::date, 1, 1) $$, '%week has passed%', 'old weeks are closed, so nobody can fish for them');
insert into checkins (couple_id, week, closeness, energy) values ('00000000-0000-0000-0000-0000000000c1', date_trunc('week', current_date)::date, 3, 3);
select is((select count(*)::int from checkins), 2, 'both done, both open');
select act_as('a');
select throws_like($$ update checkins set closeness = 5 where user_id = auth.uid() $$, '%this week is set%', 'and nobody changes theirs after reading');

-- Memories and what they point at --------------------------------------------------
select throws_ok($$ insert into memories (couple_id, title, media_path) values ('00000000-0000-0000-0000-0000000000c1', 'x', '00000000-0000-0000-0000-0000000000c1/b0000000-0000-0000-0000-000000000000/locked.jpg') $$, '42501', null, 'a memory cannot open a file my partner has not shared');
select lives_ok($$ insert into memories (couple_id, title, media_path) values ('00000000-0000-0000-0000-0000000000c1', 'Hill', '00000000-0000-0000-0000-0000000000c1/a0000000-0000-0000-0000-000000000000/hill.jpg') $$, 'my own photo is fine');
select act_as('b');
select is((select count(*)::int from memories), 1, 'and Ben sees the memory');
select set_config('storage.allow_delete_query', 'true', true);
select is((select count(*)::int from storage.objects where name like '%hill.jpg'), 1, 'with its photo');
delete from storage.objects where bucket_id = 'media';
select is((select count(*)::int from storage.objects where name like '%hill.jpg'), 0, 'which either of them can take down');
select act_as('a');
select is((select count(*)::int from storage.objects where name like '%other.jpg'), 1, 'but not a file that is in no memory');
select act_as('d');
select throws_ok(format($$ insert into tasks (couple_id, title, thread_id) values ('00000000-0000-0000-0000-0000000000c2', 'x', %L) $$, '00000000-0000-0000-0000-000000000009'), '42501', null, 'a to-do cannot point at a conversation that is not ours');
select throws_ok($$ insert into memories (couple_id, title) values ('00000000-0000-0000-0000-0000000000c1', 'x') $$, '42501', null, 'nor go into another couple');

-- Calendars: when, never what ---------------------------------------------------------
select act_as('a');
insert into calendar_sources (label, url) values ('Work', 'https://calendar.google.com/secret.ics');
select throws_ok($$ insert into busy_blocks (user_id, source_id, starts_at, ends_at) select auth.uid(), id, now(), now() + interval '1 hour' from calendar_sources $$, '42501', null, 'only the server writes busy times');
select act_as('b');
select is((select count(*)::int from calendar_sources), 0, 'Ben never sees her link');
select is((select theirs from calendars_connected()), 1, 'only that there is one');

-- Asking for help ------------------------------------------------------------------------
insert into support_requests (subject, body) values ('Photos', 'They look dark');
select act_as('a');
select is((select count(*)::int from support_requests), 0, 'nobody sees that I asked for help, not even my partner');
select act_as('b');

-- After it ends --------------------------------------------------------------------------
select end_couple();
select is((select count(*)::int from our_repairs(current_date)) + (select count(*)::int from repair_sides where user_id <> auth.uid())
  + (select count(*)::int from checkins where user_id <> auth.uid()) + (select count(*)::int from memories where created_by <> auth.uid())
  + (select count(*)::int from search_talk('trains')) + (select theirs from calendars_connected()), 0, 'nothing of hers is left for him');
select is((select happened from repair_sides), 'He laughed', 'his own words stay his');
select lives_ok($$ select delete_my_past('00000000-0000-0000-0000-0000000000c1') $$, 'and he can delete them');
select is((select count(*)::int from repair_sides) + (select count(*)::int from answers) + (select count(*)::int from checkins), 0, 'all of them');

select * from finish();
rollback;
