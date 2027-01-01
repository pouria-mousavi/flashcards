import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const owner = '00000000-0000-4000-8000-000000000001';
const friend = '00000000-0000-4000-8000-000000000002';
const unapproved = '00000000-0000-4000-8000-000000000003';
const first = ['Jag väntar på bussen.', 'I’m waiting for the bus.'];
const second = ['Vi väntar på tåget.', 'We’re waiting for the train.'];
const denied = { code: '42501' };
const duplicate = { code: '23505' };

before(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${owner}'), ('${friend}'), ('${unapproved}');
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function public.is_approved() returns boolean language sql stable as $$
      select auth.uid() in ('${owner}'::uuid, '${friend}'::uuid)
    $$;
  `);
  const migration = new URL('../supabase/migrations/20261230194806_swedish_word_reviews.sql', import.meta.url);
  await db.exec(readFileSync(migration, 'utf8'));
  const known = new URL('../supabase/migrations/20261230225726_swedish_known_and_contexts.sql', import.meta.url);
  await db.exec(readFileSync(known, 'utf8'));
  const drills = new URL('../supabase/migrations/20261231185852_swedish_drill_reviews.sql', import.meta.url);
  await db.exec(readFileSync(drills, 'utf8'));
  const practice = new URL('../supabase/migrations/20270101145527_swedish_practice_days.sql', import.meta.url);
  await db.exec(readFileSync(practice, 'utf8'));
});

async function login(uid) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
}

beforeEach(async () => {
  await db.exec('reset role; truncate public.swedish_word_reviews, public.swedish_drill_reviews, public.swedish_practice_days');
  await login(owner);
});
after(async () => db.close());

const history = () => db.query('select * from public.swedish_word_reviews order by revision').then(r => r.rows);
const reserve = (revision = 1, pair = first, word = 'väntar') => db.query(`
  insert into public.swedish_word_reviews (word, revision, sentence, answer, english)
  values ($1, $2, $3, $1, $4) returning *
`, [word, revision, ...pair]).then(r => r.rows[0]);
const finish = (result, revision = 1) => db.query(`
  update public.swedish_word_reviews set result = $1
  where word = 'väntar' and revision = $2 returning *
`, [result, revision]).then(r => r.rows);

const practise = (word = 'väntar', revision = 2) => db.query(`
  insert into public.swedish_practice_days (word, revision) values ($1, $2)
  returning *, practised_on = (now() at time zone 'Europe/Stockholm')::date as today
`, [word, revision]).then(r => r.rows[0]);
const practiceDays = (word = 'väntar', revision = 2) => db.query(`
  select * from public.swedish_practice_days where word = $1 and revision = $2 order by practised_on desc
`, [word, revision]).then(r => r.rows);

test('extra practice records one Stockholm day per open word or drill without grading it', async () => {
  const drill = 'grammar:verb-on';
  await reserve();
  await assert.rejects(practise('väntar', 1), { code: '23514' });
  await finish(true);
  await reserve(2, second);
  await db.query(`
    insert into public.swedish_drill_reviews (word, revision, sentence, answer, english)
    values ($1, 2, $2, 'på', $3)
  `, [drill, ...first]);
  const drills = () => db.query('select * from public.swedish_drill_reviews').then(r => r.rows);
  const wordsBefore = await history();
  const drillsBefore = await drills();
  // Simulate a previous practice day on the same reservation in the isolated database.
  await db.exec('reset role');
  await db.query(`
    insert into public.swedish_practice_days (user_id, word, revision, practised_on)
    values ($1, 'väntar', 2, (now() at time zone 'Europe/Stockholm')::date - 1)
  `, [owner]);
  await login(owner);
  for (const word of ['väntar', drill]) {
    const { today, ...saved } = await practise(word);
    assert.equal(today, true);
    assert.equal(saved.user_id, owner);
    // A retry after a lost response can recover the same success by lookup.
    await assert.rejects(practise(word), duplicate);
    const days = await practiceDays(word);
    assert.deepEqual(days[0], saved);
    assert.equal(days.length, word === drill ? 1 : 2);
    await assert.rejects(practise(word, 3), denied);
  }
  assert.deepEqual(await history(), wordsBefore);
  assert.deepEqual(await drills(), drillsBefore);
  await finish(true, 2);
  await db.query('update public.swedish_drill_reviews set result = true');
  for (const word of ['väntar', drill]) await assert.rejects(practise(word), denied);
});

test('practice days are private and cannot be forged, overwritten or deleted by learners', async () => {
  await reserve(2);
  const { today, ...saved } = await practise();
  assert.equal(today, true);
  for (const field of ['user_id', 'practised_on']) {
    await assert.rejects(db.query(`
      insert into public.swedish_practice_days (word, revision, ${field}) values ('väntar', 2, $1)
    `, [field === 'user_id' ? friend : '2000-01-01']), denied);
  }
  await assert.rejects(db.query('update public.swedish_practice_days set revision = 3'), denied);
  await assert.rejects(db.query('delete from public.swedish_practice_days'), denied);
  await login('');
  await assert.rejects(practise(), denied);
  await assert.rejects(practiceDays(), denied);
  for (const id of [unapproved, friend]) {
    await login(id);
    assert.deepEqual(await practiceDays(), []);
    await assert.rejects(practise(), denied);
  }
  await reserve(2);
  assert.equal((await practise()).user_id, friend);
  await login(owner);
  assert.deepEqual(await practiceDays(), [saved]);
});

test('rules have their own private review history, independent of the example word', async () => {
  const insert = (key, revision = 1, pair = first) => db.query(`
    insert into public.swedish_drill_reviews (word, revision, sentence, answer, english)
    values ($1,$2,$3,'på',$4) returning *`, [key, revision, ...pair]);
  const read = async () => (await db.query('select * from public.swedish_drill_reviews')).rows;
  const update = async () => (await db.query("update public.swedish_drill_reviews set result = true, skip_state = 'known' returning *")).rows;
  const original = await reserve(1, first, 'på');
  const key = 'grammar:verb-on';
  await assert.rejects(insert('på'), { code: '23514' });
  await insert(key);
  await assert.rejects(insert(key, 2, second), duplicate);
  await assert.rejects(db.query('delete from public.swedish_drill_reviews'), denied);
  await assert.rejects(db.query('update public.swedish_drill_reviews set rated_at = now()'), denied);
  await login('');
  await assert.rejects(read(), denied);
  await assert.rejects(insert(key), denied);
  for (const id of [unapproved, friend]) {
    await login(id);
    assert.deepEqual(await read(), []);
    assert.deepEqual(await update(), []);
    if (id === unapproved) await assert.rejects(insert(key), denied);
    else await insert(key);
  }
  await login(owner);
  const [known] = await update();
  assert.ok(known.rated_at instanceof Date);
  await assert.rejects(insert(key, 2, second), duplicate);
  await db.query("update public.swedish_drill_reviews set skip_state = 'restored'");
  assert.deepEqual(await read(), [{ ...known, skip_state: 'restored' }]);
  await assert.rejects(insert(key, 2), duplicate);
  await insert(key, 2, second);
  await insert('sentence:statement');
  await db.query('update public.swedish_drill_reviews set result = true where result is null');
  assert.equal((await read()).every(r => r.rated_at && r.result), true);
  assert.deepEqual(await update(), []);
  assert.deepEqual(await history(), [original]);
});

test('anonymous and unapproved accounts cannot read, reserve or finish someone’s sentence', async () => {
  const saved = await reserve();
  await login('');
  await assert.rejects(history(), denied);
  await assert.rejects(reserve(), denied);
  await assert.rejects(finish(true), denied);
  await login(unapproved);
  assert.deepEqual(await history(), []);
  await assert.rejects(reserve(), denied);
  assert.deepEqual(await finish(false), []);
  await login(owner);
  assert.deepEqual(await history(), [saved]);
});

test('two learners can review the same word and sentence independently', async () => {
  const own = await reserve();
  assert.equal(own.user_id, owner);
  await login(friend);
  assert.deepEqual(await history(), []);
  assert.deepEqual(await finish(true), []);
  await assert.rejects(db.query(`
    insert into public.swedish_word_reviews (user_id, word, revision, sentence, answer, english)
    values ($1, 'tåget', 1, 'Här kommer tåget.', 'tåget', 'Here comes the train.')
  `, [owner]), denied);
  const theirs = await reserve();
  assert.equal(theirs.user_id, friend);
  const [miss] = await finish(false);
  assert.equal(miss.result, false);
  await login(owner);
  assert.deepEqual(await history(), [own]);
  const [known] = await finish(true);
  assert.equal(known.user_id, owner);
  assert.deepEqual(await history(), [known]);
  await login(friend);
  assert.deepEqual(await history(), [miss]);
});

test('competing reservations keep one unfinished sentence for the word until it is rated', async () => {
  // PGlite serializes statements on one connection. Submit both stale clients’ choices
  // before awaiting either response to test the uniqueness guard in commit order.
  const attempts = await Promise.allSettled([reserve(1, first), reserve(1, second)]);
  assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(attempts.find(r => r.status === 'rejected').reason.code, duplicate.code);
  const saved = attempts.find(r => r.status === 'fulfilled').value;
  assert.equal(saved.result, null);
  assert.equal(saved.rated_at, null);
  const other = saved.sentence === first[0] ? second : first;
  await assert.rejects(reserve(2, other), duplicate);
  assert.deepEqual(await history(), [saved]);
  await finish(false);
  await assert.rejects(reserve(1, other), duplicate);
  assert.equal((await reserve(2, other)).sentence, other[0]);
});

test('the server timestamps both rating outcomes, and a second submission cannot change either', async () => {
  const clock = () => db.query('select now() as ts').then(r => r.rows[0].ts);
  for (const [revision, pair, result] of [[1, first, false], [2, second, true]]) {
    const beforeShow = await clock();
    const pending = await reserve(revision, pair);
    const beforeGrade = await clock();
    assert.ok(pending.shown_at >= beforeShow && pending.shown_at <= beforeGrade);
    await assert.rejects(finish(null, revision), denied);
    const [graded] = await finish(result, revision);
    assert.equal(graded.result, result);
    assert.equal(graded.shown_at.getTime(), pending.shown_at.getTime());
    assert.ok(graded.rated_at >= beforeGrade && graded.rated_at <= await clock());
    assert.deepEqual(await finish(!result, revision), []);
    assert.deepEqual((await history()).at(-1), graded);
  }
});

test('a different target can reuse a sentence but the same word cannot', async () => {
  await reserve();
  await finish(false);
  await assert.rejects(reserve(2, first), duplicate);
  const other = await reserve(1, first, 'bussen');
  assert.equal(other.answer, 'bussen');
  await reserve(2, second);
  await finish(true, 2);
  await assert.rejects(reserve(3, second), duplicate);
  assert.deepEqual((await history()).map(r => r.sentence), [first[0], first[0], second[0]]);
});

test('Known blocks stale tabs until the owner restores the word, preserving the original timestamp', async () => {
  const skip = () => db.query("update public.swedish_word_reviews set result = true, skip_state = 'known' where result is null returning *");
  const restore = () => db.query("update public.swedish_word_reviews set skip_state = 'restored' where skip_state = 'known' returning *");
  await reserve();
  await assert.rejects(db.query("update public.swedish_word_reviews set result = true, skip_state = 'restored'"), denied);
  const [known] = (await skip()).rows;
  assert.equal(known.skip_state, 'known');
  assert.ok(known.rated_at instanceof Date);
  await assert.rejects(reserve(2, second), duplicate);
  await assert.rejects(finish(false), denied);
  await login(friend);
  assert.deepEqual((await restore()).rows, []);
  await login(owner);
  assert.deepEqual((await restore()).rows, [{ ...known, skip_state: 'restored' }]);
  assert.deepEqual(await finish(false), []);
  await assert.rejects(reserve(2, first), duplicate);
  await reserve(2, second);
  await finish(false, 2);
  assert.equal((await history())[1].skip_state, null);
});

test('learners cannot forge timestamps, insert graded reviews, rewrite sentences or delete history', async () => {
  for (const [field, value] of [['shown_at', 'now()'], ['rated_at', 'now()'], ['result', 'true']]) {
    await assert.rejects(db.query(`
      insert into public.swedish_word_reviews (word, revision, sentence, answer, english, ${field})
      values ('väntar', 1, $1, 'väntar', $2, ${value})
    `, first), denied);
  }
  const pending = await reserve();
  for (const field of ['user_id', 'word', 'revision', 'sentence', 'answer', 'english', 'shown_at', 'rated_at']) {
    await assert.rejects(db.query(`update public.swedish_word_reviews set ${field} = ${field}`), denied);
  }
  await assert.rejects(db.query('delete from public.swedish_word_reviews'), denied);
  assert.deepEqual(await history(), [pending]);
});

test('invalid reservations cannot consume a review or admit an unrelated answer', async () => {
  const invalid = { code: '23514' };
  await assert.rejects(reserve(0), invalid);
  await assert.rejects(reserve(1, first, 'tåget'), invalid);
  await assert.rejects(reserve(1, [first[0], '']), invalid);
  await assert.rejects(db.query(`
    insert into public.swedish_word_reviews (word, revision, sentence, answer, english)
    values ('bussen', 1, $1, 'väntar', $2)
  `, first), invalid);
  assert.deepEqual(await history(), []);
});
