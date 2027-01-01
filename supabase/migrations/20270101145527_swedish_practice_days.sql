-- An early success counts toward the daily goal without closing the review.
-- Leave both review tables, their uniqueness constraints and all grades intact.
create table public.swedish_practice_days (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word text not null,
  revision integer not null check (revision > 1),
  practised_on date not null default (now() at time zone 'Europe/Stockholm')::date,
  primary key(user_id,word,revision,practised_on)
);

alter table public.swedish_practice_days enable row level security;
revoke all on public.swedish_practice_days from public, anon, authenticated;
grant select, insert(word,revision) on public.swedish_practice_days to authenticated;

create policy read_own_practice on public.swedish_practice_days for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()));

create policy practise_open_prompt on public.swedish_practice_days for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select public.is_approved())
    and (exists (
      select 1 from public.swedish_word_reviews r
      where r.user_id = (select auth.uid()) and r.word = swedish_practice_days.word
        and r.revision = swedish_practice_days.revision and r.result is null
    ) or exists (
      select 1 from public.swedish_drill_reviews r
      where r.user_id = (select auth.uid()) and r.word = swedish_practice_days.word
        and r.revision = swedish_practice_days.revision and r.result is null
    ))
  );
