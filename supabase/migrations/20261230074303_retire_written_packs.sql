-- The written conversations and journeys that came with the first libraries leave Explore, as asked for.
-- Nothing is deleted: couples' answers point at these questions, and stay readable in Talk. Setting `active` back to true
-- on a pack and its questions brings it back. Questions without a pack are not touched, because Today asks them.
with retired as (
  update public.packs set active = false where id in (
    'pack-slow-evening', 'pack-money-first-talk', 'pack-long-distance', 'pack-big-decision', 'pack-gratitude', 'pack-new-us', 'pack-desire',
    'journey-listen', 'journey-repair-kit', 'journey-more-us', 'journey-first-months')
  returning id)
update public.prompts p set active = false from retired r where p.pack_id = r.id;
