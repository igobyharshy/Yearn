-- The rules behind the pets. Run with `npm run test:db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(61);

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
create function public.act_as(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p || '0000000-0000-0000-0000-000000000000', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p || '0000000-0000-0000-0000-000000000000', true);
  perform set_config('role', 'authenticated', true);
end $$;
grant execute on function public.act_as(text) to public;
create function public.as_owner() returns void language plpgsql as $$ begin perform set_config('role', 'postgres', true); end $$;
grant execute on function public.as_owner() to public;
create function public.pet(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000f' || n)::uuid $$;
grant execute on function public.pet(int) to public;
-- Answers as they would be after a while: n questions of one kind, answered by one person.
create function public.answered(p_couple uuid, p_who text, p_kind text, n int, p_passed boolean default false) returns void language sql security definer set search_path = public as $$
  with q as (select p.id from prompts p where p.kind = p_kind and not exists (select 1 from threads t where t.couple_id = p_couple and t.prompt_id = p.id) order by p.id limit n),
  t as (insert into threads (couple_id, prompt_id, source) select p_couple, id, 'explore' from q returning id)
  insert into answers (id, thread_id, author_id, body, passed, answered_at)
  select gen_random_uuid(), t.id, (p_who || '0000000-0000-0000-0000-000000000000')::uuid, case when not p_passed then 'x' end, p_passed, now() from t
$$;

-- The first pet -------------------------------------------------------------------
select act_as('a');
select is(our_coins(), 0, 'nobody starts with coins');
select throws_like($$ select adopt_pet(pet(1), 'cat', 'purple', 'Miso', 0) $$, '%not here any more%', 'only types there are');
select throws_like($$ select adopt_pet(pet(1), 'cat', 'calico', '   ', 0) $$, '%a name%', 'a pet has a name');
select throws_like($$ select adopt_pet(pet(1), 'cat', 'calico', 'Miso', 60) $$, '%price has changed%', 'the first one is free, whatever the screen said');
select lives_ok($$ select adopt_pet(pet(1), 'cat', 'calico', ' Miso ', 0) $$, 'Ana brings home a cat');
select lives_ok($$ select adopt_pet(pet(1), 'cat', 'calico', 'Miso', 0) $$, 'sending it twice is harmless');
select act_as('b');
select is((select string_agg(name, ',') from pets), 'Miso', 'and Ben has the same one, once');
select throws_like($$ select adopt_pet(pet(2), 'dog', 'husky', 'Bo', 0) $$, '%price has changed%', 'a second one is not free');
select throws_like($$ select adopt_pet(pet(2), 'dog', 'husky', 'Bo', 60) $$, '%enough coins%', 'and needs coins');

-- Coins ---------------------------------------------------------------------------
select answered('00000000-0000-0000-0000-0000000000c1', 'a', 'open', 10);
select answered('00000000-0000-0000-0000-0000000000c1', 'b', 'choice', 12);
select answered('00000000-0000-0000-0000-0000000000c1', 'b', 'open', 3, true);
select is(our_coins(), 62, 'five for words, one for a pick, nothing for a pass');
select act_as('a');
select is(our_coins(), 62, 'the same for both of them');
select lives_ok($$ select adopt_pet(pet(2), 'dog', 'husky', 'Bo', 60) $$, 'enough for a dog');
select lives_ok($$ select adopt_pet(pet(2), 'dog', 'husky', 'Bo', 60) $$, 'a retry');
select is(our_coins(), 2, 'is not paid twice');
select throws_like($$ select adopt_pet(pet(3), 'fish', 'koi', 'Bubbles', 60) $$, '%price has changed%', 'a first fish needs a tank as well');
select answered('00000000-0000-0000-0000-0000000000c1', 'a', 'open', 40);
select lives_ok($$ select adopt_pet(pet(3), 'fish', 'koi', 'Bubbles', 140) $$, 'a fish and its tank');
select is(our_coins(), 62, 'are both paid for');
select is((select string_agg(thing, ',') from pet_things), 'tank', 'and the tank is theirs');
select lives_ok($$ select adopt_pet(pet(4), 'octopus', 'dumbo', 'Otto', 60) $$, 'the next one moves in with the fish');

-- Care ----------------------------------------------------------------------------
select act_as('b');
select lives_ok($$ select care_for_pet(pet(1), 'feed') $$, 'Ben feeds the cat for free');
select is(our_coins(), 2, 'it costs nothing');
select ok((select fed_at is not null and petted_at is null and cleaned_at is null from pets where id = pet(1)), 'feeding is not petting');
select throws_ok($$ select care_for_pet(pet(1), 'sell') $$, '22023', null, 'there is nothing else to do to it');
select lives_ok($$ update pets set name = 'Mochi', type = 'tabby' where id = pet(1) $$, 'either of them can change its name and its coat');
select throws_ok($$ update pets set type = 'husky' where id = pet(1) $$, '23503', null, 'a cat does not become a husky');
select throws_ok($$ update pets set cost = 0 $$, '42501', null, 'nobody changes what was paid');
select throws_ok($$ update pets set fed_at = now() $$, '42501', null, 'or the clock');
select throws_ok($$ delete from pets $$, '42501', null, 'or makes a pet go away');
select throws_ok($$ insert into pet_things (couple_id, thing, cost) values ('00000000-0000-0000-0000-0000000000c1', 'head:crown', 0) $$, '42501', null, 'or helps themselves');

-- The shop --------------------------------------------------------------------------
select throws_like($$ select buy_pet_thing('head:crown', 60) $$, '%enough coins%', 'a crown needs coins');
select throws_like($$ select dress_pet(pet(1), 'head', 'head:crown') $$, '%do not have that%', 'nobody wears what they have not bought');
select answered('00000000-0000-0000-0000-0000000000c1', 'b', 'open', 30);
select throws_like($$ select buy_pet_thing('head:crown', 1) $$, '%price has changed%', 'the price is the price');
select lives_ok($$ select buy_pet_thing('head:crown', 60) $$, 'Ben buys a crown');
select lives_ok($$ select buy_pet_thing('head:crown', 60) $$, 'a retry');
select is(our_coins(), 92, 'is not paid twice');
select throws_ok($$ select buy_pet_thing('food:cake', 10) $$, 'P0002', null, 'a cake is eaten, not kept');
select throws_ok($$ select buy_pet_thing('pet', 60) $$, 'P0002', null, 'a pet is brought home, not bought here');
select act_as('a');
select lives_ok($$ select dress_pet(pet(1), 'head', 'head:crown') $$, 'Ana puts it on the cat');
select lives_ok($$ select dress_pet(pet(2), 'head', 'head:crown') $$, 'and on the dog');
select throws_like($$ select dress_pet(pet(1), 'neck', 'head:crown') $$, '%do not have that%', 'but not around its neck');
select lives_ok($$ select dress_pet(pet(1), 'head', null) $$, 'it can come off');
select is((select string_agg(name, ',') from pets where head = 'head:crown'), 'Bo', 'then only the dog has it');
select throws_ok($$ update pets set head = 'head:wizard' $$, '42501', null, 'and there is no way around the shop');
select lives_ok($$ select treat_pet(pet(9), pet(2), 'food:cake', 10) $$, 'a cake for the dog');
select lives_ok($$ select treat_pet(pet(9), pet(2), 'food:cake', 10) $$, 'sent twice');
select is(our_coins(), 82, 'and eaten once');
select ok((select fed_at is not null and petted_at is not null and cleaned_at is null from pets where id = pet(2)), 'it is full and happy');
select lives_ok($$ select place_pet_thing('sand', 'sand:golden') $$, 'what everybody has needs no buying');
select throws_like($$ select place_pet_thing('home', 'home:garden') $$, '%do not have that%', 'a garden does');
select throws_ok($$ select place_pet_thing('water', null) $$, '22023', null, 'a tank without water is no tank');
select place_pet_thing('left', 'ornament:castle');
select place_pet_thing('plants', null);
select is((select string_agg(spot || '=' || coalesce(thing, 'nothing'), ' ' order by spot) from pet_places), 'left=ornament:castle plants=nothing sand=sand:golden', 'the tank is as they left it');

-- Someone else --------------------------------------------------------------------
select act_as('d');
select is((select count(*)::int from pets) + (select count(*)::int from pet_things) + (select count(*)::int from pet_treats) + (select count(*)::int from pet_places) + our_coins(), 0, 'a stranger sees no pets, no tank and no coins');
select throws_like($$ select care_for_pet(pet(1), 'feed') $$, '%not here any more%', 'and cannot reach them');
select lives_ok($$ select adopt_pet(pet(5), 'jellyfish', 'moon', 'Luna', 0) $$, 'her own first pet is free, tank and all');
select is((select cost from pet_things), 0, 'the tank came with it');
select as_owner();
select ok((select at is not null from couple_pulse where couple_id = '00000000-0000-0000-0000-0000000000c1' and area = 'pets'), 'the other phone hears that something changed');

-- Moving in together ----------------------------------------------------------------
select act_as('e');
create temp table code as select code from create_invite();
grant select on code to public;
select adopt_pet(pet(6), 'fish', 'betta', 'Fin', 0);
select act_as('d');
select is((select us from my_solo_start()), 1, 'a pet counts as something to bring');
select accept_invite((select code from code), true);
select is((select string_agg(name, ',' order by name) from pets), 'Fin,Luna', 'the pets of both live together');
select is((select count(*)::int from pet_things), 1, 'in one tank');

-- After it ends ---------------------------------------------------------------------
select act_as('b');
select end_couple();
select is((select count(*)::int from pets) + our_coins(), 0, 'the pets stay in the space that closed');
select act_as('a');
select delete_my_past('00000000-0000-0000-0000-0000000000c1');
select as_owner();
select is((select count(*)::int from pets where couple_id = '00000000-0000-0000-0000-0000000000c1'), 0, 'and go when Ana deletes what she wrote');

select * from finish();
rollback;
