import assert from 'node:assert/strict';
import test from 'node:test';

import type { HistoryEntry } from '../src/entry.ts';
import { HistoryStore, mergeHistories } from '../src/store.ts';
import type { Disk } from '../src/store.ts';

const entry = (id: string, at: number): HistoryEntry => ({ id, formula: id, at, old: { total: '1', breakdown: '' } });
const ids = (entries: readonly HistoryEntry[]) => entries.map((e) => e.id).join(' ');

/** A file that several devices write. */
class File {
  text: string | null = null;
  aside: string | null = null;
  time = 0;
  writes = 0;
  readonly disk: Disk = {
    read: async () => this.text,
    write: async (text) => {
      // Another write may come while this one is on its way.
      await new Promise((done) => setTimeout(done, 1));
      this.put(text);
      this.writes++;
    },
    changed: async () => (this.text === null ? null : this.time),
    setAside: async (text) => void (this.aside = text),
  };
  put(text: string) {
    this.text = text;
    this.time++;
  }
  get ids() {
    return ids((JSON.parse(this.text!) as { entries: HistoryEntry[] }).entries);
  }
}
const device = (file: File, limit = 100) => {
  let changes = 0;
  const store = new HistoryStore(file.disk, () => limit, () => void changes++);
  return Object.assign(store, { changes: () => changes });
};
const add = (id: string, at: number) => (h: HistoryEntry[]) => [entry(id, at), ...h];

test('the entries are written and read again', async () => {
  const file = new File();
  const a = device(file);
  assert.equal(await a.load(), false);
  assert.equal(file.text, null, 'opening writes nothing');
  await a.change(add('a', 1));
  await a.change(add('b', 2));
  const again = device(file);
  await again.load();
  assert.equal(ids(again.entries), 'b a');
});

test('rolls made one right after the other are all saved', async () => {
  const file = new File();
  const a = device(file);
  await a.load();
  await Promise.all([1, 2, 3, 4, 5].map((n) => a.change(add(String(n), n))));
  assert.equal(file.ids, '5 4 3 2 1');
  assert.ok(file.writes <= 2, `${file.writes} writes`);
});

test('the history of 0.2.0 is moved once', async () => {
  const file = new File();
  const a = device(file);
  assert.equal(await a.load([entry('old-1', 1)]), true);
  assert.equal(file.ids, 'old-1');
  await a.change(add('new', 2));
  // The settings of an older device come back with the same history.
  const b = device(file);
  assert.equal(await b.load([entry('old-1', 1)]), true);
  assert.equal(file.ids, 'new old-1');
});

test('two devices keep the rolls of both, and what was deleted stays deleted', async () => {
  const file = new File();
  const a = device(file);
  const b = device(file);
  await a.load();
  await b.load();
  await a.change(add('a', 1));
  await b.change(add('b', 2));
  assert.equal(file.ids, 'b a');
  assert.equal(b.changes(), 1);
  await a.change((h) => h.filter((e) => e.id !== 'a'));
  assert.equal(file.ids, 'b');
  await b.change(add('c', 3));
  assert.equal(file.ids, 'c b');
  assert.equal(ids(b.entries), 'c b');
});

test('a panel that comes back shows what the other device left, and does not write when it has nothing to add', async () => {
  const file = new File();
  const a = device(file);
  const b = device(file);
  await a.load();
  await b.load();
  await a.change(add('a', 1));
  await b.refresh();
  assert.equal(ids(b.entries), 'a');
  assert.equal(file.writes, 1);
  await b.refresh();
  assert.equal(b.changes(), 1);
});

test('a file that cannot be read is kept aside', async () => {
  const file = new File();
  file.put('{"entries": [');
  const a = device(file);
  await a.load();
  assert.deepEqual(a.entries, []);
  assert.equal(file.aside, '{"entries": [');
  await a.change(add('a', 1));
  assert.equal(file.ids, 'a');
});

test('the limit counts for both lists', async () => {
  const file = new File();
  const a = device(file, 2);
  await a.load();
  for (const n of [1, 2, 3]) await a.change(add(String(n), n));
  assert.equal(file.ids, '3 2');
});

test('a mark of either side is kept', () => {
  const marked = { ...entry('a', 1), undone: true as const };
  assert.deepEqual(mergeHistories([entry('a', 1)], [marked], new Set(['a'])), [marked]);
  assert.deepEqual(mergeHistories([marked], [entry('a', 1)], new Set(['a'])), [marked]);
});

test('the last device that pinned an entry, or let it go, wins', () => {
  const at = (pin?: number) => [{ ...entry('a', 1), ...(pin === undefined ? {} : { pin }) }];
  const pin = (mine?: number, theirs?: number) => mergeHistories(at(mine), at(theirs), new Set(['a']))[0].pin;
  assert.deepEqual([pin(), pin(5), pin(undefined, 5), pin(5, -7), pin(-7, 5), pin(-5, 7)], [undefined, 5, 5, -7, -7, 7]);
});

test('a roll edited on another device is marked here too', () => {
  const [merged] = mergeHistories([entry('a', 1)], [{ ...entry('a', 1), edited: 'b' }], new Set(['a']));
  assert.equal(merged.edited, 'b');
});
