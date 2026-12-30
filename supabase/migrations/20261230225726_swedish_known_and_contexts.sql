-- A sentence is retired for its answer, not for every other useful blank.
-- Leave all existing prompts, ratings and timestamps intact.
alter table public.swedish_word_reviews
  add column skip_state text,
  add constraint swedish_review_skip_state check (
    skip_state is null or (skip_state in ('known', 'restored') and result is true)
  ),
  add constraint swedish_review_word_sentence unique(user_id,word,sentence),
  drop constraint swedish_word_reviews_user_id_sentence_key;

-- A stale tab cannot reserve another example for a word that was just skipped.
create unique index swedish_word_active on public.swedish_word_reviews(user_id,word)
  where result is null or skip_state = 'known';
drop index public.swedish_word_unfinished;

grant update(skip_state) on public.swedish_word_reviews to authenticated;
alter policy finish_word on public.swedish_word_reviews
  using (user_id = (select auth.uid()) and (select public.is_approved())
    and (result is null or skip_state = 'known'))
  with check (user_id = (select auth.uid()) and (select public.is_approved()) and result is not null);

-- Skips close an attempt without advancing the review schedule. The sole
-- permitted edit to a closed attempt is restoring a skipped word.
create or replace function public.stamp_swedish_word() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if old.result is not null then
    if old.skip_state is distinct from 'known' or new.skip_state is distinct from 'restored'
      or new.result is distinct from old.result then
      raise insufficient_privilege using message = 'A completed answer cannot be changed';
    end if;
  else
    if new.skip_state = 'restored' then
      raise insufficient_privilege using message = 'Only known words can be restored';
    end if;
    new.rated_at := now();
  end if;
  return new;
end;
$$;
drop trigger stamp_review on public.swedish_word_reviews;
create trigger stamp_review before update of result, skip_state on public.swedish_word_reviews
  for each row execute function public.stamp_swedish_word();
