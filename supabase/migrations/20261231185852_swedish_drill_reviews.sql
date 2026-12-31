-- Pattern IDs are independent of the actual words used as examples.
-- Leave the existing vocabulary table and all its rows untouched.
create table public.swedish_drill_reviews (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word text not null check (word ~ '^(grammar|sentence):[a-z0-9-]{1,60}$'),
  revision integer not null check (revision > 0),
  sentence text not null check (length(sentence) between 1 and 500),
  answer text not null check (length(answer) > 0 and position(answer in sentence) > 0),
  english text not null check (length(english) between 1 and 800),
  shown_at timestamptz not null default now(),
  result boolean,
  rated_at timestamptz,
  skip_state text,
  primary key(user_id,word,revision),
  unique(user_id,word,sentence),
  check ((result is null) = (rated_at is null)),
  check (skip_state is null or (skip_state in ('known', 'restored') and result is true))
);
create unique index swedish_drill_active on public.swedish_drill_reviews(user_id,word)
  where result is null or skip_state = 'known';

alter table public.swedish_drill_reviews enable row level security;
revoke all on public.swedish_drill_reviews from public, anon, authenticated;
grant select, insert(user_id,word,revision,sentence,answer,english), update(result,skip_state)
  on public.swedish_drill_reviews to authenticated;

create policy read_drills on public.swedish_drill_reviews for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()));
create policy start_drill on public.swedish_drill_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()) and result is null);
create policy finish_drill on public.swedish_drill_reviews for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved())
    and (result is null or skip_state = 'known'))
  with check (user_id = (select auth.uid()) and (select public.is_approved()) and result is true);

-- Reuse the server timestamp and restore-only guard for completed attempts.
create trigger stamp_drill before update of result, skip_state on public.swedish_drill_reviews
  for each row execute function public.stamp_swedish_word();
