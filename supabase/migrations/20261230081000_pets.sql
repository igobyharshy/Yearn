-- Pets the two of you look after together.
--
--   * A pet belongs to the couple. Either of them can feed, pet, clean and rename any of them. All of that is free.
--   * The first pet is free. The next ones cost coins, and so does the tank that pets in the water live in.
--   * Coins come from answering questions. They are worked out from the answers and never stored, so they cannot drift,
--     and answers from before there were pets count too. They are for the two of you: nobody can see who earned what.
--   * Nothing bad ever happens to a pet that is left alone.

create table public.pet_types (
  kind text not null,
  type text not null,
  in_water boolean not null,
  primary key (kind, type)
);
insert into public.pet_types (kind, type, in_water) values
  ('cat', 'tabby', false), ('cat', 'calico', false), ('cat', 'black', false), ('cat', 'white', false), ('cat', 'siamese', false),
  ('dog', 'golden', false), ('dog', 'shiba', false), ('dog', 'husky', false), ('dog', 'dalmatian', false), ('dog', 'chocolate', false),
  ('bunny', 'snow', false), ('bunny', 'cocoa', false), ('bunny', 'dutch', false), ('bunny', 'lop', false), ('bunny', 'grey', false),
  ('hamster', 'golden', false), ('hamster', 'snow', false), ('hamster', 'striped', false), ('hamster', 'cinnamon', false), ('hamster', 'panda', false),
  ('fox', 'red', false), ('fox', 'arctic', false), ('fox', 'silver', false), ('fox', 'fennec', false), ('fox', 'marble', false),
  ('bear', 'brown', false), ('bear', 'panda', false), ('bear', 'polar', false), ('bear', 'black', false), ('bear', 'honey', false),
  ('penguin', 'classic', false), ('penguin', 'emperor', false), ('penguin', 'baby', false), ('penguin', 'little-blue', false), ('penguin', 'rockhopper', false),
  ('frog', 'tree', false), ('frog', 'tomato', false), ('frog', 'blue-dart', false), ('frog', 'golden', false), ('frog', 'leopard', false),
  ('fish', 'goldfish', true), ('fish', 'clownfish', true), ('fish', 'blue-tang', true), ('fish', 'koi', true), ('fish', 'betta', true),
  ('octopus', 'coral', true), ('octopus', 'blue-ringed', true), ('octopus', 'dumbo', true), ('octopus', 'mimic', true), ('octopus', 'violet', true),
  ('jellyfish', 'moon', true), ('jellyfish', 'rose', true), ('jellyfish', 'golden', true), ('jellyfish', 'violet', true), ('jellyfish', 'spotted', true),
  ('axolotl', 'pink', true), ('axolotl', 'wild', true), ('axolotl', 'golden', true), ('axolotl', 'black', true), ('axolotl', 'blue', true),
  ('pufferfish', 'yellow', true), ('pufferfish', 'spotted', true), ('pufferfish', 'mint', true), ('pufferfish', 'night', true), ('pufferfish', 'blush', true),
  ('turtle', 'sea', true), ('turtle', 'painted', true), ('turtle', 'leopard', true), ('turtle', 'golden', true), ('turtle', 'blue', true);

-- What things cost. The app reads the prices from here.
create table public.pet_shop (
  id text primary key,
  price int not null check (price >= 0)
);
insert into public.pet_shop (id, price) values ('pet', 60), ('tank', 80);

create table public.pets (
  id uuid primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  type text not null,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  cost int not null check (cost >= 0),
  fed_at timestamptz,
  petted_at timestamptz,
  cleaned_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (kind, type) references public.pet_types (kind, type)
);
create index pets_couple on public.pets (couple_id, created_at);
create index pets_created_by on public.pets (created_by);
create index pets_type on public.pets (kind, type);

-- What a couple has bought that is not a pet.
create table public.pet_things (
  couple_id uuid not null references public.couples (id) on delete cascade,
  thing text not null references public.pet_shop (id),
  cost int not null check (cost >= 0),
  created_at timestamptz not null default now(),
  primary key (couple_id, thing)
);
create index pet_things_thing on public.pet_things (thing);

alter table public.pet_types enable row level security;
alter table public.pet_shop enable row level security;
alter table public.pets enable row level security;
alter table public.pet_things enable row level security;
revoke all on public.pet_types, public.pet_shop, public.pets, public.pet_things from anon, authenticated;
grant select on public.pet_types, public.pet_shop, public.pets, public.pet_things to authenticated;
create policy "read pet types" on public.pet_types for select to authenticated using (true);
create policy "read prices" on public.pet_shop for select to authenticated using (true);
create policy "see our pets" on public.pets for select to authenticated using (couple_id = (select private.my_couple_id()));
create policy "see what we bought" on public.pet_things for select to authenticated using (couple_id = (select private.my_couple_id()));

-- A name, and another type of the same animal, are free to change. Everything else goes through the functions below.
grant update (name, type) on public.pets to authenticated;
create policy "rename our pets" on public.pets for update to authenticated
  using (couple_id = (select private.my_couple_id())) with check (couple_id = (select private.my_couple_id()));

create trigger pulse after insert or update or delete on public.pets for each row execute function private.pulse_by_couple('pets');
create trigger pulse after insert or delete on public.pet_things for each row execute function private.pulse_by_couple('pets');

-- 5 for an answer in your own words, 1 for a pick in a quiz or game. A pass earns nothing.
create function private.coins_earned(p_couple uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case p.kind when 'open' then 5 else 1 end), 0)::int
  from public.threads t
  join public.answers a on a.thread_id = t.id and not a.passed
  join public.prompts p on p.id = t.prompt_id
  where t.couple_id = p_couple
$$;

create function private.coins_spent(p_couple uuid) returns int
language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(x.cost) from public.pets x where x.couple_id = p_couple), 0)
    + coalesce((select sum(x.cost) from public.pet_things x where x.couple_id = p_couple), 0))::int
$$;

create function public.our_coins() returns int
language sql stable security definer set search_path = '' as $$
  select greatest(0, private.coins_earned(private.my_couple_id()) - private.coins_spent(private.my_couple_id()))
$$;

-- Bring a pet home. Safe to send twice. `p_cost` is what the screen said, so nobody pays more than they saw.
create function public.adopt_pet(p_id uuid, p_kind text, p_type text, p_name text, p_cost int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_user(); v_couple uuid := private.require_couple(); v_water boolean; v_count int; v_pet int := 0; v_tank int := 0;
begin
  perform 1 from public.couples c where c.id = v_couple for update; -- both may be buying at the same moment
  if exists (select 1 from public.pets x where x.id = p_id and x.couple_id = v_couple) then return; end if;
  select x.in_water into v_water from public.pet_types x where x.kind = p_kind and x.type = p_type;
  if not found then raise exception 'That pet is not here any more.' using errcode = 'P0002'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 20 then
    raise exception 'Give your pet a name of up to 20 letters.' using errcode = 'P0001', hint = 'bad_name';
  end if;
  select count(*) into v_count from public.pets x where x.couple_id = v_couple;
  if v_count >= 10 then
    raise exception 'Your home is full. Ten pets is the most that fit.' using errcode = 'P0001', hint = 'home_full';
  end if;
  v_water := v_water and not exists (select 1 from public.pet_things x where x.couple_id = v_couple and x.thing = 'tank');
  if v_count > 0 then
    select s.price into v_pet from public.pet_shop s where s.id = 'pet';
    if v_water then select s.price into v_tank from public.pet_shop s where s.id = 'tank'; end if;
  end if;
  if v_pet + v_tank is distinct from p_cost then
    raise exception 'The price has changed. Have another look.' using errcode = 'P0001', hint = 'price_changed';
  end if;
  if p_cost > 0 and p_cost > private.coins_earned(v_couple) - private.coins_spent(v_couple) then
    raise exception 'You do not have enough coins for that yet.' using errcode = 'P0001', hint = 'too_few_coins';
  end if;
  if v_water then insert into public.pet_things (couple_id, thing, cost) values (v_couple, 'tank', v_tank); end if;
  insert into public.pets (id, couple_id, created_by, kind, type, name, cost) values (p_id, v_couple, v_user, p_kind, p_type, btrim(p_name), v_pet);
end $$;

-- Feed, pet or clean. It never says who did it.
create function public.care_for_pet(p_pet uuid, p_how text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_couple uuid := private.require_couple();
begin
  if p_how not in ('feed', 'pet', 'clean') then raise exception 'Unknown care' using errcode = '22023'; end if;
  update public.pets x set
    fed_at = case p_how when 'feed' then now() else x.fed_at end,
    petted_at = case p_how when 'pet' then now() else x.petted_at end,
    cleaned_at = case p_how when 'clean' then now() else x.cleaned_at end
  where x.id = p_pet and x.couple_id = v_couple;
  if not found then raise exception 'That pet is not here any more.' using errcode = 'P0002'; end if;
end $$;

revoke execute on function private.coins_earned(uuid), private.coins_spent(uuid) from public, anon, authenticated;
revoke execute on function public.our_coins(), public.adopt_pet(uuid, text, text, text, int), public.care_for_pet(uuid, text) from public, anon;
grant execute on function public.our_coins(), public.adopt_pet(uuid, text, text, text, int), public.care_for_pet(uuid, text) to authenticated;

-- Pets move, and go, with everything else ---------------------------------------
-- The four functions below are as they were, with the lines about pets added.

create or replace function public.my_solo_start()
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
      + (select count(*) from public.checkins x where x.couple_id = here.id) + (select count(*) from public.pets x where x.couple_id = here.id))::int
  from here
$$;

create or replace function private.bring_along(p_from uuid, p_to uuid, p_user uuid) returns void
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
  update public.pets set couple_id = p_to where couple_id = p_from;
  update public.pet_things x set couple_id = p_to where x.couple_id = p_from
    and not exists (select 1 from public.pet_things y where y.couple_id = p_to and y.thing = x.thing);

  -- What the other person has not filled in about the two of you.
  update public.couples c set together_since = coalesce(c.together_since, o.together_since),
    stage = coalesce(c.stage, o.stage), living = coalesce(c.living, o.living)
  from public.couples o where c.id = p_to and o.id = p_from;
end $$;

create or replace function public.my_past()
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
      + (select count(*) from public.pets x where x.couple_id = c.id and x.created_by = m.user_id)
      + (select count(*) from public.repair_sides x join public.repairs r on r.id = x.repair_id where r.couple_id = c.id and x.user_id = m.user_id))::int
  from public.couple_members m join public.couples c on c.id = m.couple_id
  where m.user_id = (select auth.uid()) and m.left_at is not null
$$;

create or replace function public.delete_my_past(p_couple uuid) returns void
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
  delete from public.pets where couple_id = p_couple and created_by = v_user;
  delete from public.checkins where couple_id = p_couple and user_id = v_user;
  delete from public.couple_members where couple_id = p_couple and user_id = v_user;
  delete from public.couples c where c.id = p_couple and not exists (select 1 from public.couple_members m where m.couple_id = c.id);
end $$;
