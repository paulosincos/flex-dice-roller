import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { roll, tryRoll } from 'diceglot';
import { roll20 } from 'diceglot-roll20';
import { clockText, followNote, keepNewest, readEntries, recentOf, spanText } from '../src/entries.ts';
import { previewOf, rowsOf } from '../src/edit.ts';
import { notationChoice, partsOf } from '../src/engine.ts';
import type { HistoryEntry } from '../src/entry.ts';
import { entryNotation, entryText, historyFormula, makeEntry } from '../src/history.ts';
import { rollData } from '../src/text.ts';
import { inOrder, showing } from './helpers.ts';

const saved = (path: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(`data/${path}`, import.meta.url), 'utf8')) as Record<string, unknown>;

const NOON = new Date(2030, 4, 6, 12, 0).getTime();
const LINES = { lines: [{ value: { kind: 'number', value: 9 }, highlight: null, pieces: null }], whole: null, notes: [], average: false };
const outcome = roll('2d6+1', { notation: roll20, random: inOrder(showing(6, 3, 5)) });
const PARTS = partsOf(outcome, 'roll20') ?? [];

/** An entry as a file has it. */
const written = (more: object = {}): Record<string, unknown> => ({ id: 'a', formula: '2d6', at: NOON, roll: LINES, ...more });
/** The first entry of a list that has only this one. */
const read = (raw: unknown): HistoryEntry | undefined => readEntries([raw])[0];
const made = (id: string, more: Partial<HistoryEntry> = {}): HistoryEntry => ({ id, formula: '1d6', at: NOON, old: { total: '4', breakdown: '[4]' }, ...more });
/** `count` entries with dice, newest first. */
const many = (count: number, more: (i: number) => Partial<HistoryEntry> = () => ({})): HistoryEntry[] => Array.from({ length: count }, (_, i) => made(`e${i}`, { at: NOON - i, parts: PARTS, ...more(i) }));
const ids = (entries: readonly HistoryEntry[]): string[] => entries.map((entry) => entry.id);

/** Freezes a value and all that is in it, so that a change to it throws. */
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
}

/** What a hand, or another program, can leave in a field. */
const JUNK: unknown[] = [null, true, false, 0, -1, 1.5, 1e300, '', 'x', [], [null], ['a', 'b', 'c', 'd'], {}, { lines: [] }, { lines: [null] }, { lines: [{}] }, { total: 5 }];

test('the files of 0.3.0, 0.7.0 and 1.0.3 are read with no change', () => {
  for (const version of ['0.3.0', '0.7.0', '1.0.3']) {
    const { entries } = saved(`${version}/history.json`);
    assert.ok(Array.isArray(entries) && entries.length > 0);
    assert.deepEqual(readEntries(entries), entries, version);
  }
});

test('the rolls of older versions open in the editor with all their dice, and give the same result', () => {
  const resolve = (name: string) => (name === 'dex' ? 2 : undefined);
  for (const version of ['0.3.0', '0.4.0', '0.5.0', '0.6.0', '0.7.0', '1.0.3']) {
    const entries = readEntries(saved(`${version}/history.json`).entries).filter((entry) => entry.parts);
    assert.ok(entries.length > 10, version);
    for (const { formula, parts, roll: was, ...entry } of entries) {
      const notation = entryNotation(entry);
      const shown = previewOf(rowsOf(parts!), notation, 'samePart');
      assert.ok('chips' in shown, `${version}: ${formula}`);
      assert.deepEqual({ ...shown.summary, kept: 0 }, { kept: 0, moved: 0, new: 0, discarded: 0 }, `${version}: ${formula}`);
      const again = tryRoll(parts!, { notation: notationChoice(notation), resolve, detail: 'full', random: () => assert.fail(`${formula} rolled a die again`) });
      assert.ok(again.ok, `${version}: ${formula}`);
      assert.deepEqual(rollData(formula, again).lines.map(({ value }) => value), was!.lines.map(({ value }) => value), `${version}: ${formula}`);
    }
  }
});

test('an entry with every field comes back the same', () => {
  const full = written({ coin: 'yesNo', label: 'Stab', notation: 'fvtt', source: 'Notes/a.md', old: { total: '9', breakdown: '[4, 5]' }, parts: PARTS, table: true, cut: true, undone: true, from: { id: '17', text: '1d6 → 4' }, edited: 'b', pin: -NOON });
  assert.deepEqual(read(JSON.parse(JSON.stringify(full))), JSON.parse(JSON.stringify(full)));
});

test('a new roll can be written and read again', () => {
  const entry = makeEntry(rollData('2d6+1', outcome), { notation: 'roll20', source: 'a.md' }, PARTS, NOON);
  assert.deepEqual(readEntries(JSON.parse(JSON.stringify([entry]))), JSON.parse(JSON.stringify([entry])));
});

test('what is not a list has no entries', () => {
  for (const raw of [undefined, null, 5, 'list', true, {}, { entries: [written()] }]) assert.deepEqual(readEntries(raw), []);
});

test('an entry with no formula, no time or no result is dropped', () => {
  const bad = [null, 7, 'x', [], {}, written({ formula: undefined }), written({ formula: '' }), written({ formula: '  ' }), written({ formula: 6 }), written({ at: undefined }), written({ at: '5' }), written({ at: null }), written({ at: NaN }), written({ at: Infinity }), written({ at: 1e300 }), written({ roll: undefined }), written({ roll: { lines: [] } }), written({ roll: undefined, old: { breakdown: '[4]' } }), written({ roll: undefined, total: 4 })];
  assert.deepEqual(ids(readEntries([...bad, written({ id: 'good' })])), ['good']);
  assert.equal(read(written({ at: 0 }))?.at, 0, 'zero is a time');
});

test('a field with a wrong shape is left out, and the others stay', () => {
  const plain = written();
  const wrong: Record<string, unknown[]> = {
    coin: ['silver', ['a'], ['a', 2], ['a', 'b', 'heads']],
    label: [5, null, ['a']],
    source: [5, {}],
    parts: ['x', [], [null], [{}], [{ text: 5 }], [{ text: '1d6', op: '*' }], [{ text: '1d6', dice: {} }], [{ text: '1d6', dice: [{ id: 0 }] }], [{ text: '1d6', rolled: 'x' }], [...PARTS, 1]],
    table: [1, 'true', false],
    cut: [1, false],
    undone: ['yes', false],
    from: [17],
    edited: [true],
    pin: ['1', null, true],
    old: ['4', { total: 4 }, []],
    unknown: ['x'],
  };
  for (const [field, values] of Object.entries(wrong)) {
    for (const value of values) assert.deepEqual(read(written({ [field]: value })), plain, `${field}: ${JSON.stringify(value)}`);
  }
});

test('a roll that cannot be read leaves the old total', () => {
  const entry = read(written({ roll: 'x', old: { total: '7', breakdown: 3 } }));
  assert.deepEqual(entry, { id: 'a', formula: '2d6', at: NOON, old: { total: '7', breakdown: '' } });
});

test('no value in any field throws', () => {
  for (const field of ['id', 'formula', 'coin', 'label', 'notation', 'at', 'source', 'roll', 'old', 'parts', 'table', 'cut', 'undone', 'from', 'edited', 'pin', 'total', 'breakdown']) {
    for (const value of JUNK) {
      const [entry] = readEntries([written({ [field]: value })]);
      if (!entry) continue;
      assert.equal(typeof entry.id, 'string');
      assert.equal(typeof entry.formula, 'string');
      assert.ok(entry.roll || entry.old, field);
    }
  }
  readEntries(JUNK);
});

test('the texts of 0.2.0 go in `old`', () => {
  const { history } = saved('0.2.0/data.json');
  assert.ok(Array.isArray(history));
  const entries = readEntries(history);
  assert.equal(entries.length, history.length);
  const [first] = entries;
  assert.deepEqual(first, { id: first.id, formula: '1d20', notation: 'roll20', at: 1797999072710, source: 'rolls.md', old: { total: '+4', breakdown: '[4]' } });
  assert.equal(entryText(entries[11], { rounding: 'none', signed: false }), '1d20+5 → [14]+5 → +19');
});

test('an entry of 0.2.0 gets the same id on every device', () => {
  const { history } = saved('0.2.0/data.json');
  assert.ok(Array.isArray(history));
  const here = ids(readEntries(history));
  assert.equal(new Set(here).size, here.length);
  assert.ok(here.every((id) => id !== ''));
  assert.deepEqual(ids(readEntries(structuredClone(history))), here);
  // Another device has more rolls on top, dropped the oldest ones, and has the note with another name.
  const there = [{ formula: '1d4', total: '1', breakdown: '[1]', at: NOON }, ...history.slice(0, 8).map((entry: object) => ({ ...entry, source: 'moved.md' }))];
  assert.deepEqual(ids(readEntries(there)).slice(1), here.slice(0, 8));
});

test('an id that is empty or is not a text is as none', () => {
  const without = read(written({ id: undefined }))?.id;
  assert.ok(without);
  for (const id of ['', 5, null, ['a']]) assert.equal(read(written({ id }))?.id, without);
});

test('repeated ids become different, in the same way each time', () => {
  const list = ['x', 'x-2', 'x', 'y', 'x'].map((id) => written({ id }));
  const first = readEntries(list);
  assert.deepEqual(ids(first), ['x', 'x-2', 'x-3', 'y', 'x-4']);
  assert.deepEqual(readEntries(list), first);
  assert.deepEqual(readEntries(first), first, 'and they stay when they are read again');
  assert.deepEqual(ids(readEntries(['x', 'x', 'x-2'].map((id) => written({ id })))), ['x', 'x-3', 'x-2'], 'an id that was there wins');
});

test('two equal rolls of 0.2.0 have two ids', () => {
  const twin = { formula: '1d6', total: '2', breakdown: '[2]', at: NOON };
  const [one, two] = ids(readEntries([twin, twin]));
  assert.notEqual(one, two);
});

test('with no notation, or an unknown one, it is the Dice Roller one', () => {
  for (const notation of [undefined, null, 5, '', 'gurps', 'Roll20', 'toString', ['roll20']]) {
    const entry = read(written({ notation }));
    assert.ok(entry);
    assert.equal('notation' in entry, false, String(notation));
    assert.equal(entryNotation(entry), 'obsidiandiceroller');
  }
});

test('the known ones stay, and narrative dice are one of them', () => {
  for (const notation of ['avrae', 'basic', 'fvtt', 'narrative', 'obsidiandiceroller', 'roll20', 'rollem', 'rpgdiceroller']) assert.equal(read(written({ notation }))?.notation, notation);
  assert.equal(read(written({ notation: 'diceroller' }))?.notation, 'obsidiandiceroller', 'the name it had before');
});

test('the limit keeps the newest', () => {
  assert.deepEqual(ids(keepNewest(many(5), 3)), ['e0', 'e1', 'e2']);
  assert.deepEqual(keepNewest(many(5), 0), []);
});

test('the pinned ones stay, and do not count', () => {
  const list = many(6, (i) => (i === 1 || i === 5 ? { pin: NOON } : {}));
  assert.deepEqual(ids(keepNewest(list, 2)), ['e0', 'e1', 'e2', 'e5']);
  assert.deepEqual(ids(keepNewest(list, 0)), ['e1', 'e5']);
  assert.deepEqual(ids(keepNewest(many(3, () => ({ pin: -NOON })), 1)), ['e0'], 'one that was let go is like any other');
});

test('only the newest 100 and the pinned ones keep their parts', () => {
  const list = frozen(many(130, (i) => (i === 3 || i === 120 ? { pin: NOON } : {})));
  const kept = keepNewest(list, 500);
  assert.equal(kept.length, 130);
  const editable = kept.filter((entry) => entry.parts);
  assert.equal(editable.length, 102);
  assert.deepEqual(ids(editable).slice(-2), ['e100', 'e120']);
  assert.equal('parts' in kept[101], false);
  assert.equal(kept[0], list[0], 'what did not change is the same entry');
});

test('when nothing changes, the same list comes back', () => {
  const short = many(100);
  assert.equal(keepNewest(short, 100), short);
  const long = many(150, (i) => (i < 100 ? {} : { parts: undefined }));
  assert.equal(keepNewest(long, 150), long);
  const trimmed = keepNewest(many(150), 120);
  assert.equal(keepNewest(trimmed, 120), trimmed);
  const none: HistoryEntry[] = [];
  assert.equal(keepNewest(none, 10), none);
});

test('the marker is there only when the notation is not the selected one', () => {
  assert.equal(historyFormula(made('a', { notation: 'roll20' }), 'roll20'), '1d6');
  assert.equal(historyFormula(made('a', { notation: 'roll20' }), 'fvtt'), '1d6|roll20');
  assert.equal(historyFormula(made('a'), 'roll20'), '1d6|diceroller');
  assert.equal(historyFormula(made('a'), 'obsidiandiceroller'), '1d6');
  assert.equal(historyFormula(made('a', { formula: '2g1y', notation: 'narrative' }), 'roll20'), '2g1y');
});

test('the coin is there when the entry has one', () => {
  assert.equal(historyFormula(made('a', { formula: '1d2', notation: 'roll20', coin: 'yesNo' }), 'roll20'), '1d2|coin(yn)');
  assert.equal(historyFormula(made('a', { formula: '1d2', coin: ['Sun', 'Moon'] }), 'roll20'), '1d2|diceroller|coin(Sun, Moon)');
});

test('different formulas, newest first, up to a number', () => {
  const list = ['1d8', '1d4', '1d8', '1d6', '1d4', '1d10'].map((formula, i) => made(`e${i}`, { formula, notation: 'roll20' }));
  assert.deepEqual(recentOf(list, 10, 'roll20'), ['1d8', '1d4', '1d6', '1d10']);
  assert.deepEqual(recentOf(list, 3, 'roll20'), ['1d8', '1d4', '1d6']);
  assert.deepEqual(recentOf(list, 0, 'roll20'), []);
  assert.deepEqual(recentOf([], 3, 'roll20'), []);
});

test('a table is not a formula, and does not take a place', () => {
  const list = [made('a', { formula: '[[Arms^id]]', table: true }), made('b', { notation: 'roll20' })];
  assert.deepEqual(recentOf(list, 1, 'roll20'), ['1d6']);
});

test('the same formula in two notations, or with two coins, is two', () => {
  const list = [made('a', { notation: 'roll20' }), made('b'), made('c', { notation: 'fvtt' }), made('d', { notation: 'roll20', coin: 'heads' })];
  assert.deepEqual(recentOf(list, 9, 'roll20'), ['1d6', '1d6|diceroller', '1d6|fvtt', '1d6|coin(ht)']);
  assert.deepEqual(recentOf(list, 9, 'fvtt'), ['1d6|roll20', '1d6|diceroller', '1d6', '1d6|roll20|coin(ht)']);
});

test('a note takes its entries with it', () => {
  const list = frozen([made('a', { source: 'old.md' }), made('b', { source: 'older.md' }), made('c'), made('d', { source: 'old.md' })]);
  const moved = followNote(list, 'old.md', 'Folder/new.md');
  assert.deepEqual(moved.map((entry) => entry.source), ['Folder/new.md', 'older.md', undefined, 'Folder/new.md']);
  assert.equal('source' in moved[2], false);
  assert.notEqual(moved, list);
  assert.deepEqual(list.map((entry) => entry.source), ['old.md', 'older.md', undefined, 'old.md']);
});

test('nothing that is given is changed', () => {
  const list = frozen(many(130, (i) => ({ source: 'a.md', formula: `${i}d6` })));
  keepNewest(list, 50);
  keepNewest(list, 500);
  recentOf(list, 5, 'roll20');
  followNote(list, 'a.md', 'b.md');
  readEntries(frozen([written(), written(), { formula: '1d6', total: '2', breakdown: '[2]', at: NOON }]));
});

test('the time alone for today, with the day for any other', () => {
  const at = (...when: [number, number, number, number, number]) => new Date(...when).getTime();
  const now = at(2026, 11, 24, 0, 30);
  assert.equal(clockText(at(2026, 11, 24, 0, 5), now), '00:05');
  assert.equal(clockText(at(2026, 11, 24, 21, 4), now), '21:04', 'later today');
  assert.equal(clockText(at(2026, 11, 23, 23, 59), now), '2026-12-23 23:59', 'minutes ago, and yesterday');
  assert.equal(clockText(at(2025, 11, 24, 9, 7), now), '2025-12-24 09:07', 'the same day of another year');
  assert.equal(clockText(at(2027, 0, 2, 3, 4), now), '2027-01-02 03:04');
});

test('a session says from when to when it was', () => {
  const at = (...when: [number, number, number, number, number]) => new Date(...when).getTime();
  const now = at(2026, 11, 24, 21, 0);
  assert.equal(spanText(at(2026, 11, 24, 14, 5), at(2026, 11, 24, 19, 30), now), '14:05–19:30');
  assert.equal(spanText(at(2026, 11, 24, 14, 5), at(2026, 11, 24, 14, 5) + 30_000, now), '14:05', 'one minute');
  assert.equal(spanText(at(2026, 11, 20, 20, 13), at(2026, 11, 20, 23, 50), now), '2026-12-20 20:13–23:50');
  assert.equal(spanText(at(2026, 11, 23, 20, 13), at(2026, 11, 24, 1, 10), now), '2026-12-23 20:13–01:10', 'past midnight');
  assert.equal(spanText(at(2026, 11, 20, 20, 13), at(2026, 11, 22, 1, 10), now), '2026-12-20 20:13 – 2026-12-22 01:10', 'more than a day');
});
