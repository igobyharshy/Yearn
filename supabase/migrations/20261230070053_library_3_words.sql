-- The new sets that are answered in your own words are back on.
update public.packs set active = true where id like 'pack-ask-%';
update public.prompts set active = true where pack_id like 'pack-ask-%';
