import assert from 'node:assert/strict';
import test from 'node:test';

import { keepNewest, readEntries, recentOf } from '../src/entries.ts';
import { entryText, entryTotal, makeEntry, markEdited, markUndone, onlyTexts, notationLabel, entryNotation, historyFormula, pickKnown, putBack, setPinned } from '../src/history.ts';
import { formulasOf } from '../src/other-plugins.ts';
import type { Faces } from '../src/coin.ts';
import type { HistoryEntry } from '../src/entry.ts';
import { notationChoice, partsOf } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';
import { pickTexts } from '../src/picks.ts';
import type { PickedBy } from '../src/picks.ts';
import { rollData, tableData } from '../src/text.ts';
import { createEngine } from 'diceglot';
import { inOrder, showing } from './helpers.ts';
import { formulaProblem, readNotation } from '../src/notation.ts';

const entry = (formula: string, at = 1, source?: string, notation?: NotationName): HistoryEntry => ({
  id: `${formula}-${at}`,
  formula,
  old: { total: '1', breakdown: '[1]' },
  at,
  ...(source ? { source } : {}),
  ...(notation ? { notation } : {}),
});

const plain = { rounding: 'none', signed: false } as const;
/** An entry for a roll made here, as the plugin makes it, read back from its JSON. */
function made(formula: string, notation: NotationName, random?: () => number): HistoryEntry {
  const outcome = createEngine({ notation: notationChoice(notation) }).roll(formula, { detail: 'full', random });
  const saved = makeEntry(rollData(formula, outcome), { notation, source: 'a.md' }, partsOf(outcome, notation), 5);
  const [entry] = readEntries(JSON.parse(JSON.stringify([saved])));
  assert.deepEqual(entry, saved);
  return entry;
}

test('pinned entries stay and do not count, and only the newest and the pinned ones keep what an edit needs', () => {
  const h = Array.from({ length: 104 }, (_, i) => ({ ...entry(String(i)), id: String(i), at: 1000 - i, parts: [] }));
  const pinned = setPinned(setPinned(h, '103', true, 7), '1', true, 7);
  const kept = keepNewest(pinned, 101);
  assert.deepEqual([kept.length, kept.at(-1)?.id, kept.at(-1)?.pin], [103, '103', 7]);
  assert.deepEqual(kept.filter((e) => !e.parts).map((e) => e.id), ['101']);
  assert.deepEqual(keepNewest(pinned, 0).map((e) => e.id), ['1', '103']);
  assert.equal(readEntries(JSON.parse(JSON.stringify(kept)))[1].pin, 7);
  // Let go, it counts again.
  assert.deepEqual(keepNewest(setPinned(kept, '103', false), 101).at(-1)?.id, '101');
  assert.deepEqual(putBack([h[0], h[2]], [h[1], h[2]]).map((e) => e.id), ['0', '1', '2']);
});

test('an entry keeps each result with its dice, and gives the text of the roll', () => {
  const e = made('each({1d20+5[Attack], 2d6+3[Damage]})', 'roll20', inOrder(showing(20, 17), showing(6, 5, 3)));
  assert.equal(entryText(e, plain), 'each({1d20+5[Attack], 2d6+3[Damage]}) → Attack: [17]+5 → 22, Damage: [5, 3]+3 → 11');
  assert.equal(entryTotal(e, plain), 'Attack: 22, Damage: 11');
  assert.equal(entryTotal(e, { ...plain, signed: true }), 'Attack: +22, Damage: +11');
  assert.ok(e.parts);
});

test('a roll that is too large keeps its first dice, and no parts', () => {
  const e = made('300d6', 'roll20');
  assert.equal(e.cut, true);
  assert.equal(e.parts, undefined);
  assert.equal(e.roll!.lines[0].pieces!.filter((piece) => typeof piece !== 'string').length, 20);
  assert.match(entryText(e, plain), /, \+280\] → \d+$/);
  const small = made('20d6', 'roll20');
  assert.equal(small.cut, undefined);
  assert.ok(small.parts);
});

test('the rows of a table are an entry that is not a formula', () => {
  const e = makeEntry(tableData('[[Arms]]', [{ roll: 3, cells: ['Sword', '1d8'] }, { roll: null, cells: ['Bow'] }]), { table: true });
  assert.equal(entryText(e, plain), '[[Arms]] → [3] → Sword · 1d8, Bow');
  assert.deepEqual(recentOf([e], 8, 'roll20'), []);
  assert.deepEqual(readEntries([e]), [e]);
});

test('an entry keeps how the rows of a table were picked', () => {
  const saved = (...ways: (PickedBy | undefined)[]): HistoryEntry[] => {
    const rows = ways.map((by) => ({ roll: null, cells: ['a'], ...(by ? { by } : {}) }));
    return readEntries(JSON.parse(JSON.stringify([makeEntry(tableData('[[Arms]]', rows), { table: true })])));
  };
  const said = (...ways: Parameters<typeof saved>) => pickTexts(saved(...ways)[0].roll!.picks);
  assert.deepEqual(said({ formula: '2D6' }, { formula: '2D6' }), ['Picked with dice: 2D6']);
  assert.deepEqual(said('row'), ['Picked by row']);
  assert.deepEqual(said({ formula: 'd6' }, 'row'), ['Picked with dice: d6', 'Picked by row']);
  assert.deepEqual(said('cell', 'cell', 'row'), ['Picked by cell', 'Picked by row']);
  const counted = readEntries(JSON.parse(JSON.stringify([makeEntry(tableData('1d4[[Arms^id]]', [{ roll: null, cells: ['a'], by: 'row', count: { formula: '1d4', total: 1 } }]), { table: true })])));
  assert.deepEqual(pickTexts(counted[0].roll!.picks), ['How many: 1d4 → 1', 'Picked by row']);
  // An item of a list, and a roll of before this was kept.
  assert.deepEqual(said(undefined), []);
  // Something else in the file does not take the roll away.
  assert.deepEqual(said({ formula: 6 } as never), []);
});

test('readEntries keeps the notation of an entry, narrative dice included, and ignores any other value', () => {
  const raw = ['roll20', 'obsidiandiceroller', 'legacy', 'nolegacy', 'narrative', 'other', 3, undefined].map((notation) => ({ ...entry('1d6'), notation }));
  const h = readEntries(raw);
  assert.deepEqual(
    h.map((e) => e.notation),
    ['roll20', 'obsidiandiceroller', undefined, undefined, 'narrative', undefined, undefined, undefined],
  );
  assert.equal('notation' in h[2], false);
});

test('markUndone marks one entry and keeps it', () => {
  const h = markUndone([entry('a', 1), entry('b', 2)], 'b-2');
  assert.deepEqual(h.map((e) => e.undone), [undefined, true]);
  assert.deepEqual(readEntries(h), h);
});

test('pickKnown drops what a version no longer uses', () => {
  const stored = { legacyMode: true, defaultFaces: 20, notation: 'obsidiandiceroller', history: [], extra: 1 };
  assert.deepEqual(pickKnown(stored, { notation: 'roll20', history: undefined, historySize: 100 }), { notation: 'obsidiandiceroller', history: [] });
  // The setting of before the notations had names is not known, so it is not read and not saved again.
  assert.deepEqual(pickKnown({ legacyMode: true }, { notation: 'roll20', history: undefined }), {});
  assert.deepEqual(pickKnown({}, { a: 1 }), {});
});

test('saved formulas and labels that are not texts are left out', () => {
  assert.deepEqual(onlyTexts({ hit: '1d20', bad: 5, none: null, list: ['1d6'] }), { hit: '1d20' });
  for (const saved of [undefined, null, 'x', 3]) assert.deepEqual(onlyTexts(saved), {});
});

test('a data.json with the old setting, a bad notation or no object at all loads with a valid notation', () => {
  const load = (stored: unknown) => readNotation((pickKnown(stored as object, { notation: 'roll20', history: undefined }) as { notation?: unknown }).notation);
  for (const stored of [{ legacyMode: true }, { legacyMode: false }, { legacyMode: true, notation: 'legacy' }, { notation: 5 }, { notation: null }, { notation: { name: 'roll20' } }, {}, [], 'text', 5, true]) {
    assert.equal(load(stored), 'roll20', JSON.stringify(stored));
  }
  assert.equal(load({ notation: 'obsidiandiceroller', legacyMode: false }), 'obsidiandiceroller');
  assert.equal(load({ notation: 'obsidiandiceroller', legacyMode: true }), 'obsidiandiceroller');
  assert.equal(load({ notation: 'roll20', legacyMode: true }), 'roll20');
});

test('an entry without the notation field was rolled with the Dice Roller notation', () => {
  assert.equal(entryNotation(entry('1d6')), 'obsidiandiceroller');
  assert.equal(entryNotation(entry('1d6', 1, undefined, 'obsidiandiceroller')), 'obsidiandiceroller');
  assert.equal(entryNotation(entry('1d6', 1, undefined, 'roll20')), 'roll20');
});

test('historyFormula writes the marker only when it is needed', () => {
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), 'roll20'), '1d6');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), 'obsidiandiceroller'), '1d6|roll20');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'obsidiandiceroller'), 'roll20'), '1d6|diceroller');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'obsidiandiceroller'), 'obsidiandiceroller'), '1d6');
  // An entry without a notation was rolled with the Dice Roller notation.
  assert.equal(historyFormula(entry('1d6'), 'roll20'), '1d6|diceroller');
  assert.equal(historyFormula(entry('1d6'), 'obsidiandiceroller'), '1d6');
});

test('the history names the notation of an entry only when it is not the selected one', () => {
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'roll20'), 'roll20'), null);
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'roll20'), 'obsidiandiceroller'), 'Roll20');
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'obsidiandiceroller'), 'roll20'), 'Dice Roller');
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'obsidiandiceroller'), 'obsidiandiceroller'), null);
  assert.equal(notationLabel(entry('1d6'), 'roll20'), 'Dice Roller');
  assert.equal(notationLabel(entry('1d6'), 'obsidiandiceroller'), null);
});

test('an old marker in an imported formula is a flag that does not work: it is not read and not converted', () => {
  const imported = formulasOf([{ formulas: { a: '1d6|legacy', b: '1d6|nolegacy' } }]);
  assert.deepEqual(imported, { a: '1d6|legacy|diceroller', b: '1d6|nolegacy|diceroller' });
  for (const formula of Object.values(imported)) assert.notEqual(formulaProblem(formula, 'roll20'), null);
});

test('an edited roll and the first one point at each other, and are read back', () => {
  const first = made('1d6', 'roll20');
  const second: HistoryEntry = { ...made('2d6', 'roll20'), from: { id: first.id, text: '4' } };
  const history = [second, ...markEdited([first], first.id, second.id)];
  const read = readEntries(JSON.parse(JSON.stringify(history)));
  assert.deepEqual(read, history);
  assert.deepEqual([read[0].from, read[1].edited], [{ id: first.id, text: '4' }, second.id]);
  // Anything else in their place is dropped.
  const [wrong] = readEntries([{ ...first, from: 'x', edited: 3 }]);
  assert.deepEqual([wrong.from, wrong.edited], [undefined, undefined]);
});

test('an entry keeps the label of its roll, and its text starts with it', () => {
  const roll = { lines: [{ value: { kind: 'number' as const, value: 7 }, highlight: null, pieces: ['[', { die: '5' }, ']+2'] }], whole: null, notes: [], average: false };
  const entry = makeEntry({ formula: '1d8+2', ...roll }, { label: 'Fighting', notation: 'roll20' });
  assert.equal(entry.label, 'Fighting');
  const [read] = readEntries(JSON.parse(JSON.stringify([entry])));
  assert.equal(read.label, 'Fighting');
  assert.equal(entryText(read, { rounding: 'none', signed: false }), 'Fighting: 1d8+2 → [5]+2 → 7');
  assert.equal('label' in makeEntry({ formula: '1d8+2', ...roll }, {}), false);
  assert.equal('label' in readEntries([{ ...entry, label: 3 }])[0], false);
});

test('a saved coin keeps its words, and one that cannot be read goes away', () => {
  const outcome = createEngine({ notation: notationChoice('roll20') }).roll('1d2', { detail: 'full', rollDice: () => [2] });
  const entry = makeEntry(rollData('1d2', outcome, ['Heads', 'Tails', 'heads']), { notation: 'roll20' });
  const [read] = readEntries(JSON.parse(JSON.stringify([entry])));
  assert.equal(entryTotal(read, plain), 'Tails');
  // The coin is in the place of the formula, and a saved formula keeps its name.
  assert.equal(entryText(read, plain), 'Coin: Heads / Tails → Tails');
  assert.equal(entryText({ ...read, formula: 'luck' }, plain), 'luck: Heads / Tails → Tails');
  assert.deepEqual(read.roll?.lines[0].coin, ['Heads', 'Tails', 'heads']);
  const [yes] = readEntries(JSON.parse(JSON.stringify([makeEntry(rollData('1d2', outcome, ['No', 'Yes', 'turned']), { notation: 'roll20' })])));
  assert.equal(entryText(yes, plain), 'Coin: Yes / No → Yes');
  const [heads] = readEntries(JSON.parse(JSON.stringify([makeEntry(rollData('1d2', outcome, ['Tails', 'Heads', 'tails']), { notation: 'roll20' })])));
  assert.equal(entryText(heads, plain), 'Coin: Heads / Tails → Heads');
  const again = JSON.parse(JSON.stringify(heads)) as { roll: { lines: { tosses: unknown }[] } };
  again.roll.lines[0].tosses = [2, 1];
  assert.equal(entryText(readEntries([again])[0], plain), 'Coin: Heads / Tails → Heads, Tails');
  again.roll.lines[0].tosses = [3];
  assert.deepEqual(readEntries([again]), []);
  for (const coin of ['x', [], ['a'], ['a', 2], ['a', 'b', 'c']]) {
    const bad = JSON.parse(JSON.stringify(entry)) as { roll: { lines: { coin: unknown }[] } };
    bad.roll.lines[0].coin = coin;
    assert.deepEqual(readEntries([bad]), [], JSON.stringify(coin));
  }
});

test('an entry keeps the faces that the roll asked for, and types them back', () => {
  const outcome = createEngine({ notation: notationChoice('roll20') }).roll('2d2', { detail: 'full', rollDice: () => [2, 1] });
  const made = (coin?: Faces) => makeEntry(rollData('2d2', outcome), { notation: 'roll20', coin });
  const back = (coin?: Faces) => readEntries(JSON.parse(JSON.stringify([made(coin)])))[0];
  assert.equal(historyFormula(back(), 'roll20'), '2d2');
  assert.equal(historyFormula(back('yesNo'), 'roll20'), '2d2|coin(yn)');
  // The numbers were asked for, also when the settings have other faces.
  assert.equal(historyFormula(back('numbers'), 'roll20'), '2d2|coin(1, 2)');
  assert.equal(historyFormula(back(['Left', 'Right']), 'rpgdiceroller'), '2d2|roll20|coin(Left, Right)');
  assert.deepEqual(recentOf([made('yesNo'), made(), made('yesNo')], 8, 'roll20'), ['2d2|coin(yn)', '2d2']);
  // What cannot be read goes away, and the entry stays.
  for (const coin of ['x', [], ['a'], ['a', 2], 3]) assert.equal('coin' in readEntries([{ ...made(), coin }])[0], false, JSON.stringify(coin));
});
