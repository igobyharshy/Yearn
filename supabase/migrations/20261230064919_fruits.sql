-- People are fruits now: which one, its expression and its colour. `shape` stays for phones that have not updated yet.

alter table public.profiles
  add column fruit text not null default 'peach'
    check (fruit in ('peach', 'apple', 'strawberry', 'orange', 'pear', 'blueberry', 'lemon', 'melon')),
  add column face text not null default 'happy'
    check (face in ('happy', 'love', 'wink', 'cheeky', 'sleepy', 'shy', 'grumpy', 'surprised')),
  add column fruit_color text not null default 'peach'
    check (fruit_color in ('peach', 'pink', 'lavender', 'blue', 'green', 'yellow', 'orange', 'cream'));

grant update (fruit, face, fruit_color) on public.profiles to authenticated;

-- Everyone who is here already gets a fruit in place of their shape, in the colour that suits it. Two people with different
-- shapes stay different, and nobody's screen has to change for this, so nobody is told.
alter table public.profiles disable trigger user;
update public.profiles p set fruit = f.fruit, fruit_color = f.color
from (values
  ('clover', 'peach', 'peach'), ('cookie', 'apple', 'green'), ('sunny', 'lemon', 'yellow'), ('flower', 'strawberry', 'pink'),
  ('pebble', 'blueberry', 'blue'), ('gem', 'pear', 'cream'), ('burst', 'orange', 'orange'), ('heart', 'melon', 'lavender')
) as f (shape, fruit, color)
where p.shape = f.shape;
alter table public.profiles enable trigger user;

-- An invite shows who sent it. A function cannot gain columns in place, so it is made again with the same rights.
drop function public.preview_invite(text);
create function public.preview_invite(p_code text)
returns table (inviter_name text, inviter_shape text, state text, inviter_fruit text, inviter_face text, inviter_fruit_color text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.shape,
    case
      when i.created_by = (select auth.uid()) then 'own'
      when i.used_at is not null or (select count(*) from public.couple_members m where m.couple_id = i.couple_id) >= 2 then 'used'
      when i.expires_at <= now() or c.ended_at is not null then 'expired'
      else 'ready' end,
    p.fruit, p.face, p.fruit_color
  from public.invites i
  join public.profiles p on p.id = i.created_by
  join public.couples c on c.id = i.couple_id
  where i.code = private.clean_code(p_code)
$$;
revoke execute on function public.preview_invite(text) from public;
grant execute on function public.preview_invite(text) to anon, authenticated;
