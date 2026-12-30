-- A space belongs to the people in it. When the last account in one is deleted, nobody can ever open it again, so the
-- empty row goes too. Someone who unpaired still belongs to the old space, which keeps their own words for them.
create function private.tidy_empty_couple() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Both may be leaving at the same moment. The second one waits here, and then sees that the first has gone.
  perform 1 from public.couples c where c.id = old.couple_id for update;
  delete from public.couples c where c.id = old.couple_id and not exists (select 1 from public.couple_members m where m.couple_id = c.id);
  return null;
end $$;
revoke execute on function private.tidy_empty_couple() from public, anon, authenticated;
create trigger tidy_empty_couple after delete on public.couple_members for each row execute function private.tidy_empty_couple();
