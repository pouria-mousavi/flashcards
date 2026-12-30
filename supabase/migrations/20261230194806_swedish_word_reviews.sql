-- Reserve a sentence before displaying it. The unique keys handle races between devices.
create table public.swedish_word_reviews (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  word text not null check (length(word) between 1 and 80),
  revision integer not null check (revision > 0),
  sentence text not null check (length(sentence) between 1 and 500),
  answer text not null check (lower(answer) = word and position(answer in sentence) > 0),
  english text not null check (length(english) between 1 and 800),
  shown_at timestamptz not null default now(),
  result boolean,
  rated_at timestamptz,
  primary key(user_id,word,revision),
  unique(user_id,sentence),
  check ((result is null) = (rated_at is null))
);
create unique index swedish_word_unfinished on public.swedish_word_reviews(user_id,word)
  where result is null;

alter table public.swedish_word_reviews enable row level security;
revoke all on public.swedish_word_reviews from public, anon, authenticated;
grant select, insert(user_id,word,revision,sentence,answer,english), update(result)
  on public.swedish_word_reviews to authenticated;

create policy read_words on public.swedish_word_reviews for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()));
create policy start_word on public.swedish_word_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_approved()) and result is null);
create policy finish_word on public.swedish_word_reviews for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()) and result is null)
  with check (user_id = (select auth.uid()) and result is not null);

create function public.stamp_swedish_word() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.rated_at := now();
  return new;
end;
$$;
revoke all on function public.stamp_swedish_word() from public, anon, authenticated;
create trigger stamp_review before update of result on public.swedish_word_reviews
  for each row execute function public.stamp_swedish_word();
