-- Only questions you answer by choosing. The six new sets that need written answers are switched off, not deleted: ids are permanent.
update public.prompts set active = false where pack_id like 'pack-ask-%';
update public.packs set active = false where id like 'pack-ask-%';
