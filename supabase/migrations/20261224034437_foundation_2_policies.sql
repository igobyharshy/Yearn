-- Yearn foundation, part 2 of 3: who can read and change each row.

-- People
create policy "read myself and my partner" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id = (select private.my_partner_id()));
create policy "change myself" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update (display_name, shape, birthday, timezone, onboarded_at) on public.profiles to authenticated;

create policy "read my couple" on public.couples for select to authenticated
  using (id = (select private.my_couple_id()));
create policy "describe my couple" on public.couples for update to authenticated
  using (id = (select private.my_couple_id())) with check (id = (select private.my_couple_id()));
grant update (together_since, stage, living, depth) on public.couples to authenticated;

create policy "read my memberships and my partner's" on public.couple_members for select to authenticated
  using (user_id = (select auth.uid()) or couple_id = (select private.my_couple_id()));

create policy "read my invites" on public.invites for select to authenticated
  using (created_by = (select auth.uid()));

-- Library
create policy "read topics" on public.topics for select to authenticated using (true);
create policy "read packs" on public.packs for select to authenticated using (active);
create policy "read prompts" on public.prompts for select to authenticated using (true);

create policy "my topic choices are mine" on public.topic_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant insert, update, delete on public.topic_preferences to authenticated;

create policy "read my feedback" on public.prompt_feedback for select to authenticated
  using (user_id = (select auth.uid()));
create policy "give feedback" on public.prompt_feedback for insert to authenticated
  with check (user_id = (select auth.uid()) and couple_id is not distinct from (select private.my_couple_id()));
grant insert (id, user_id, couple_id, prompt_id, reason) on public.prompt_feedback to authenticated;

-- Conversations. Threads and answers are written through functions only.
create policy "read our threads" on public.threads for select to authenticated
  using (couple_id = (select private.my_couple_id()) or private.was_member(couple_id));

create policy "read my answers, and my partner's once I have answered" on public.answers for select to authenticated
  using (author_id = (select auth.uid()) or private.thread_open_to_me(thread_id));
create policy "delete my answers" on public.answers for delete to authenticated
  using (author_id = (select auth.uid()));
grant delete on public.answers to authenticated;

create policy "read messages once I have answered" on public.messages for select to authenticated
  using (author_id = (select auth.uid()) or private.thread_open_to_me(thread_id));
create policy "write messages once I have answered" on public.messages for insert to authenticated
  with check (author_id = (select auth.uid()) and private.thread_open_to_me(thread_id));
create policy "delete my messages" on public.messages for delete to authenticated
  using (author_id = (select auth.uid()));
grant insert (id, thread_id, author_id, body), delete on public.messages to authenticated;

create policy "read reactions" on public.reactions for select to authenticated
  using (user_id = (select auth.uid()) or private.thread_open_to_me(thread_id));
create policy "react" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and private.thread_open_to_me(thread_id));
create policy "change my reaction" on public.reactions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.thread_open_to_me(thread_id));
create policy "take back my reaction" on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()));
grant insert (thread_id, target_id, user_id, kind), update (kind), delete on public.reactions to authenticated;

create policy "my read marks are mine" on public.thread_reads for select to authenticated
  using (user_id = (select auth.uid()));

-- Repair
create policy "read our repairs" on public.repairs for select to authenticated
  using (couple_id = (select private.my_couple_id()));
create policy "open a repair" on public.repairs for insert to authenticated
  with check (couple_id = (select private.my_couple_id()) and opened_by = (select auth.uid()));
create policy "move our repair along" on public.repairs for update to authenticated
  using (couple_id = (select private.my_couple_id())) with check (couple_id = (select private.my_couple_id()));
grant insert (id, couple_id, opened_by, title), update (title, status, pause_until, revisit_on, settled_at)
  on public.repairs to authenticated;

create policy "read my side, and theirs once both are ready" on public.repair_sides for select to authenticated
  using (user_id = (select auth.uid()) or (
    private.repair_couple(repair_id) = (select private.my_couple_id()) and private.both_sides_ready(repair_id)));
create policy "start my side" on public.repair_sides for insert to authenticated
  with check (user_id = (select auth.uid()) and private.repair_couple(repair_id) = (select private.my_couple_id()));
create policy "write my side" on public.repair_sides for update to authenticated
  using (user_id = (select auth.uid()) and private.repair_couple(repair_id) = (select private.my_couple_id()))
  with check (user_id = (select auth.uid()));
grant insert (repair_id, user_id, happened, feelings, need, own_part, ready_at),
      update (happened, feelings, need, own_part, ready_at, understood_at, reflection)
  on public.repair_sides to authenticated;

create policy "read our next steps" on public.repair_steps for select to authenticated
  using (private.repair_couple(repair_id) = (select private.my_couple_id()));
create policy "suggest a next step" on public.repair_steps for insert to authenticated
  with check (proposed_by = (select auth.uid()) and accepted_at is null
    and private.repair_couple(repair_id) = (select private.my_couple_id()));
create policy "withdraw my suggestion" on public.repair_steps for delete to authenticated
  using (proposed_by = (select auth.uid()) and accepted_at is null);
grant insert (id, repair_id, proposed_by, body), delete on public.repair_steps to authenticated;

-- Shared lists: either of us can change anything in them.
do $$
declare t text;
begin
  foreach t in array array['tasks', 'events', 'memories', 'bucket_items'] loop
    execute format('create policy "read ours" on public.%I for select to authenticated using (couple_id = (select private.my_couple_id()) or created_by = (select auth.uid()))', t);
    execute format('create policy "add to ours" on public.%I for insert to authenticated with check (couple_id = (select private.my_couple_id()) and created_by = (select auth.uid()))', t);
    execute format('create policy "change ours" on public.%I for update to authenticated using (couple_id = (select private.my_couple_id())) with check (couple_id = (select private.my_couple_id()))', t);
    execute format('create policy "remove ours" on public.%I for delete to authenticated using (couple_id = (select private.my_couple_id()) or created_by = (select auth.uid()))', t);
    execute format('grant insert, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant update (title, note, owner_id, due_on, check_in_on, done_at, done_by) on public.tasks to authenticated;
grant update (kind, title, note, place, on_date, starts_at, ends_at, yearly) on public.events to authenticated;
grant update (title, body, happened_on, media_path) on public.memories to authenticated;
grant update (title, note, done_at) on public.bucket_items to authenticated;

create policy "my calendar links are mine" on public.calendar_sources for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant insert (id, user_id, label, url), update (label, url), delete on public.calendar_sources to authenticated;

create policy "read when we are busy" on public.busy_blocks for select to authenticated
  using (user_id = (select auth.uid()) or user_id = (select private.my_partner_id()));

create policy "read my check-in, and theirs once I have done mine" on public.checkins for select to authenticated
  using (user_id = (select auth.uid())
    or (couple_id = (select private.my_couple_id()) and private.did_checkin(couple_id, week)));
create policy "check in" on public.checkins for insert to authenticated
  with check (user_id = (select auth.uid()) and couple_id = (select private.my_couple_id()));
create policy "change my check-in" on public.checkins for update to authenticated
  using (user_id = (select auth.uid()) and couple_id = (select private.my_couple_id()))
  with check (user_id = (select auth.uid()) and couple_id = (select private.my_couple_id()));
create policy "delete my check-in" on public.checkins for delete to authenticated
  using (user_id = (select auth.uid()));
grant insert (couple_id, user_id, week, closeness, energy, went_well, want_more),
      update (closeness, energy, went_well, want_more), delete on public.checkins to authenticated;

create policy "read my requests" on public.support_requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "ask for help" on public.support_requests for insert to authenticated
  with check (user_id = (select auth.uid()));
grant insert (id, user_id, subject, body) on public.support_requests to authenticated;

create policy "hear our pulse" on public.couple_pulse for select to authenticated
  using (couple_id = (select private.my_couple_id()));
