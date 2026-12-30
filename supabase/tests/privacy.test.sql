-- The promises Yearn makes about privacy, as tests. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(51);

-- Four people: Ana and Ben are a couple. Later Ana pairs with Cy. Dee is a stranger.
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000000', 'ana@test.dev', '{"name":"Ana"}'),
  ('b0000000-0000-0000-0000-000000000000', 'ben@test.dev', '{"name":"Ben"}'),
  ('c0000000-0000-0000-0000-000000000000', 'cy@test.dev', '{"name":"Cy"}'),
  ('d0000000-0000-0000-0000-000000000000', 'dee@test.dev', '{"name":"Dee"}');
select is((select string_agg(display_name, ' ' order by id) from profiles where id::text like '%-0000-0000-0000-000000000000'), 'Ana Ben Cy Dee', 'signing up makes a profile');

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

-- Pairing -------------------------------------------------------------------
select act_as('a');
insert into notes select 'code', code from create_invite();
select matches(note('code'), '^[A-HJKMNP-Z2-9]{8}$', 'codes avoid look-alike letters');
select is((select code from create_invite()), note('code'), 'asking again gives the same code');
select throws_like($$ select accept_invite(note('code')) $$, '%own code%', 'you cannot accept your own invite');

select act_as('b');
select is((select inviter_name from preview_invite(lower(note('code')))), 'Ana', 'the code shows who sent it, in any case');
select is((select count(*)::int from profiles), 1, 'before pairing you see only yourself');
select isnt((select accept_invite(note('code'))), null, 'the partner joins');
select lives_ok($$ select accept_invite(note('code')) $$, 'a retry after a dropped connection is fine');
select is((select count(*)::int from profiles), 2, 'after pairing you see each other');
select lives_ok($$ update profiles set fruit = 'pear', face = 'wink', fruit_color = 'green' where id = auth.uid() $$, 'you choose your own fruit');
update profiles set fruit = 'lemon' where id <> auth.uid();
select is((select string_agg(fruit, ' ' order by fruit) from profiles), 'peach pear', 'and never your partner''s');
select throws_ok($$ update profiles set fruit = 'durian' where id = auth.uid() $$, '23514', null, 'only a fruit Yearn can draw');

select act_as('d');
select throws_like($$ select accept_invite(note('code')) $$, '%already been used%', 'a code works once');
select throws_like($$ select accept_invite('ZZZZZZZZ') $$, '%does not match%', 'a wrong code says so');
select is((select count(*)::int from couples), 0, 'a stranger sees no couples');

-- Answers stay locked until both have answered --------------------------------
select act_as('a');
insert into notes select 'thread', open_daily((now() at time zone 'UTC')::date)::text;
select act_as('b');
select is(open_daily((now() at time zone 'UTC')::date)::text, note('thread'), 'both phones get the same daily question');
select is((select status from inbox() where thread_id = note('thread')::uuid), 'open', 'nobody has answered');
select act_as('a');
select lives_ok($$ select submit_answer('10000000-0000-0000-0000-00000000000a', note('thread')::uuid, 'Ana says hi') $$, 'Ana answers');
select lives_ok($$ select submit_answer('10000000-0000-0000-0000-00000000000a', note('thread')::uuid, 'Ana says hi') $$, 'sending the same answer twice is harmless');
select is((select edited_at from answers), null, 'and is not an edit');
select is((select status from inbox()), 'waiting', 'Ana is waiting');

select act_as('b');
select is((select status from inbox()), 'your_turn', 'it is Ben''s turn');
select is((select count(*)::int from answers), 0, 'Ben cannot read Ana''s answer yet');
select throws_ok($$ insert into messages (id, thread_id, body) values (gen_random_uuid(), note('thread')::uuid, 'peek?') $$, '42501', null, 'nor talk about it');
select lives_ok($$ select submit_answer('10000000-0000-0000-0000-00000000000b', note('thread')::uuid, null, p_passed => true) $$, 'Ben passes');
select is((select count(*)::int from answers where author_id <> auth.uid()), 0, 'passing does not open her answer');
select is((select status from inbox()), 'passed', 'a pass is not a turn left hanging');
select lives_ok($$ select submit_answer('10000000-0000-0000-0000-00000000000b', note('thread')::uuid, 'Ben says hi', p_answered_at => now() + interval '1 minute') $$, 'Ben changes his mind');
select is((select count(*)::int from answers), 2, 'now both answers are open');
select is((select status from inbox()), 'new', 'her answer is new to him');
select mark_read(note('thread')::uuid);
select is((select status from inbox()), 'caught_up', 'reading it clears it');

select act_as('a');
select is((select status from inbox()), 'new', 'his answer is new to her');
select mark_all_read();
select is((select status from inbox()), 'caught_up', 'mark all read clears it');
select is((select current from our_streak((now() at time zone 'UTC')::date)), 1, 'the day counts for the couple');
select lives_ok($$ insert into tasks (couple_id, title) select id, 'Book the cabin' from couples $$, 'Ana adds a to-do');
select lives_ok($$ insert into topic_preferences values (auth.uid(), 'money', false) $$, 'Ana turns a topic off');

select act_as('b');
select is((select count(*)::int from our_topics() t where t = 'money'), 0, 'which turns it off for both');
select is((select count(*)::int from topic_preferences), 0, 'without telling Ben who did it');
select is((select count(*)::int from our_topics() t where t = 'intimacy'), 0, 'sensitive topics start off');

select act_as('d');
select is((select count(*)::int from answers) + (select count(*)::int from threads) + (select count(*)::int from tasks)
  + (select count(*)::int from inbox()) + (select count(*)::int from couple_pulse), 0, 'a stranger sees nothing');
select throws_ok($$ select submit_answer(gen_random_uuid(), note('thread')::uuid, 'let me in') $$, 'P0001', 'You are not paired yet.', 'and cannot answer');

-- Unpairing: the ex-partner rule ------------------------------------------------
select act_as('b');
select end_couple();
select act_as('a');
select is((select count(*)::int from answers where author_id <> auth.uid()), 0, 'after unpairing, the other person''s answers are gone');
select is((select count(*)::int from answers), 1, 'your own words are still yours');
insert into notes select 'code2', code from create_invite();
select act_as('c');
select accept_invite(note('code2'));
select is((select count(*)::int from answers) + (select count(*)::int from inbox()) + (select count(*)::int from tasks)
  + (select count(*)::int from threads), 0, 'a new partner sees nothing from before');
select act_as('a');
select is((select count(*)::int from inbox()), 0, 'and the new space starts empty');
select is((select answers from my_past()), 1, 'Ana can see what she left behind');
select delete_my_past((select couple_id from my_past()));
select is((select count(*)::int from answers), 0, 'and delete it');

-- Signed out ------------------------------------------------------------------
select set_config('role', 'anon', true);
select throws_ok($$ select count(*) from answers $$, '42501', null, 'signed out, there is no way in');
select throws_ok($$ select * from inbox() $$, '42501', null, 'not through functions either');
select lives_ok($$ select * from preview_invite('ZZZZZZZZ') $$, 'an invite link can say who it is from');
select is((select inviter_fruit from preview_invite(note('code'))), 'peach', 'and which fruit they are');

select set_config('role', 'postgres', true);
select * from finish();
rollback;
