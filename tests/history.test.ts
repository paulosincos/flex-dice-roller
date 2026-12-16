import assert from 'node:assert/strict';
import test from 'node:test';

import { addDie, addEntry, dieButton, notationLabel, entryNotation, historyFormula, importedFormulas, pickKnown, readHistory, readOtherFormulas, recentFormulas, renameSource, when } from '../src/history.ts';
import type { HistoryEntry } from '../src/history.ts';
import type { Notation } from 'dice-parsers';
import { formulaProblem, readNotation } from '../src/notation.ts';

const entry = (formula: string, at = 1, source?: string, notation?: Notation): HistoryEntry => ({
  formula,
  total: '1',
  breakdown: '[1]',
  at,
  ...(source ? { source } : {}),
  ...(notation ? { notation } : {}),
});

test('addEntry puts the newest first and caps the list', () => {
  let h: HistoryEntry[] = [];
  for (let i = 0; i < 5; i++) h = addEntry(h, entry(`1d${i + 1}`, i), 3);
  assert.deepEqual(
    h.map((e) => e.formula),
    ['1d5', '1d4', '1d3'],
  );
  assert.deepEqual(addEntry(h, entry('x'), 0), []);
});

test('readHistory drops malformed entries', () => {
  const raw = [entry('1d6'), null, 'x', { formula: 1, total: '1', at: 1 }, { formula: '1d4', total: '2', at: 5, source: 3 }];
  const h = readHistory(raw, 10);
  assert.equal(h.length, 2);
  assert.equal(h[1].breakdown, '');
  assert.equal('source' in h[1], false);
  assert.deepEqual(readHistory(undefined, 10), []);
  assert.deepEqual(readHistory({}, 10), []);
  assert.equal(readHistory([entry('a'), entry('b')], 1).length, 1);
});

test('readHistory keeps the notation of an entry, narrative dice included, and ignores any other value', () => {
  const raw = [
    { ...entry('1d6'), notation: 'roll20' },
    { ...entry('1d6'), notation: 'diceroller' },
    { ...entry('1d6'), notation: 'legacy' },
    { ...entry('1d6'), notation: 'nolegacy' },
    { ...entry('1d6'), notation: 'narrative' },
    { ...entry('1d6'), notation: 'other' },
    { ...entry('1d6'), notation: 3 },
    entry('1d6'),
  ];
  const h = readHistory(raw, 10);
  assert.deepEqual(
    h.map((e) => e.notation),
    ['roll20', 'diceroller', undefined, undefined, 'narrative', undefined, undefined, undefined],
  );
  assert.equal('notation' in h[2], false);
});

test('pickKnown drops what a version no longer uses', () => {
  const stored = { legacyMode: true, defaultFaces: 20, notation: 'diceroller', history: [], extra: 1 };
  assert.deepEqual(pickKnown(stored, { notation: 'roll20', history: undefined, historySize: 100 }), { notation: 'diceroller', history: [] });
  // The setting of before the notations had names is not known, so it is not read and not saved again.
  assert.deepEqual(pickKnown({ legacyMode: true }, { notation: 'roll20', history: undefined }), {});
  assert.deepEqual(pickKnown({}, { a: 1 }), {});
});

test('a data.json with the old setting, a bad notation or no object at all loads with a valid notation', () => {
  const load = (stored: unknown) => readNotation((pickKnown(stored as object, { notation: 'roll20', history: undefined }) as { notation?: unknown }).notation);
  for (const stored of [{ legacyMode: true }, { legacyMode: false }, { legacyMode: true, notation: 'legacy' }, { notation: 5 }, { notation: null }, { notation: { name: 'roll20' } }, {}, [], 'text', 5, true]) {
    assert.equal(load(stored), 'roll20', JSON.stringify(stored));
  }
  assert.equal(load({ notation: 'diceroller', legacyMode: false }), 'diceroller');
  assert.equal(load({ notation: 'diceroller', legacyMode: true }), 'diceroller');
  assert.equal(load({ notation: 'roll20', legacyMode: true }), 'roll20');
});

test('an entry without the notation field was rolled with the Dice Roller notation', () => {
  assert.equal(entryNotation(entry('1d6')), 'diceroller');
  assert.equal(entryNotation(entry('1d6', 1, undefined, 'diceroller')), 'diceroller');
  assert.equal(entryNotation(entry('1d6', 1, undefined, 'roll20')), 'roll20');
});

test('historyFormula writes the marker only when it is needed', () => {
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), 'roll20'), '1d6');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), 'diceroller'), '1d6|roll20');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'diceroller'), 'roll20'), '1d6|diceroller');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'diceroller'), 'diceroller'), '1d6');
  // An entry without a notation was rolled with the Dice Roller notation.
  assert.equal(historyFormula(entry('1d6'), 'roll20'), '1d6|diceroller');
  assert.equal(historyFormula(entry('1d6'), 'diceroller'), '1d6');
});

test('the history names the notation of an entry only when it is not the selected one', () => {
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'roll20'), 'roll20'), null);
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'roll20'), 'diceroller'), 'Roll20');
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'diceroller'), 'roll20'), 'Dice Roller');
  assert.equal(notationLabel(entry('1d6', 1, undefined, 'diceroller'), 'diceroller'), null);
  assert.equal(notationLabel(entry('1d6'), 'roll20'), 'Dice Roller');
  assert.equal(notationLabel(entry('1d6'), 'diceroller'), null);
});

test('recentFormulas lists distinct formulas, newest first', () => {
  const h = [entry('1d20', 1, undefined, 'roll20'), entry('2d6', 1, undefined, 'roll20'), entry('1d20', 1, undefined, 'roll20'), entry('1d4', 1, undefined, 'roll20'), entry('1d8', 1, undefined, 'roll20')];
  assert.deepEqual(recentFormulas(h, 3, 'roll20'), ['1d20', '2d6', '1d4']);
  assert.deepEqual(recentFormulas([], 3, 'roll20'), []);
});

test('recentFormulas keeps the same formula of two notations apart, each with the flag it needs', () => {
  const h = [entry('2d6!', 1, undefined, 'diceroller'), entry('2d6!', 1, undefined, 'roll20'), entry('1d4'), entry('2d6!', 1, undefined, 'diceroller')];
  assert.deepEqual(recentFormulas(h, 8, 'roll20'), ['2d6!|diceroller', '2d6!', '1d4|diceroller']);
  assert.deepEqual(recentFormulas(h, 8, 'diceroller'), ['2d6!', '2d6!|roll20', '1d4']);
  assert.deepEqual(recentFormulas(h, 2, 'roll20'), ['2d6!|diceroller', '2d6!']);
});

test('renameSource follows a renamed note', () => {
  const h = renameSource([entry('1d6', 1, 'a.md'), entry('1d6', 1, 'b.md'), entry('1d6')], 'a.md', 'c.md');
  assert.deepEqual(
    h.map((e) => e.source),
    ['c.md', 'b.md', undefined],
  );
});

test('when shows the time today and the date before', () => {
  const now = new Date(2026, 9, 14, 18, 0).getTime();
  assert.equal(when(new Date(2026, 9, 14, 9, 5).getTime(), now), '09:05');
  assert.equal(when(new Date(2026, 9, 13, 23, 59).getTime(), now), '2026-10-13 23:59');
});

test('readOtherFormulas reads the saved formulas of another plugin', () => {
  assert.deepEqual(readOtherFormulas({ formulas: { attack: '1d20+5', ' dmg ': ' 2d6 ', empty: '', n: 3 } }), { attack: '1d20+5', dmg: '2d6' });
  assert.deepEqual(readOtherFormulas(null), {});
  assert.deepEqual(readOtherFormulas({ formulas: 'x' }), {});
});

test('addDie builds a formula from die buttons', () => {
  assert.equal(addDie('', 20), '1d20');
  assert.equal(addDie('  ', 6), '1d6');
  assert.equal(addDie('1d20', 20), '2d20');
  assert.equal(addDie('d20', 20), '2d20');
  assert.equal(addDie('9d20', 20), '10d20');
  assert.equal(addDie('1d20', 6), '1d20+1d6');
  assert.equal(addDie('1d20+1d6', 6), '1d20+2d6');
  // 1d100 is not a d10.
  assert.equal(addDie('1d100', 10), '1d100+1d10');
  assert.equal(addDie('2d6+3', 6), '2d6+3+1d6');
  assert.equal(addDie('(1d6', 6), '(2d6');
});

test('addDie puts the die where the formula ends and keeps the rest', () => {
  assert.equal(addDie('2d6|diceroller', 8, 3), '2d6+1d8|diceroller');
  assert.equal(addDie('1d20 Iniciativa', 6, 4), '1d20+1d6 Iniciativa');
  assert.equal(addDie('1d20 Iniciativa', 20, 4), '2d20 Iniciativa');
  assert.equal(addDie('2d6\\|diceroller', 6, 3), '3d6\\|diceroller');
  assert.equal(addDie('|roll20', 6, 0), '1d6|roll20');
  // The end is where the engine says the formula stops, even with a space before the rest.
  assert.equal(addDie('2d6 |diceroller', 8, 3), '2d6+1d8 |diceroller');
  assert.equal(addDie('2d6 |diceroller', 6, 4), '3d6 |diceroller');
});

test('a die button reads the field: the flag and the free text stay after the die', () => {
  assert.equal(dieButton('', 20, 'roll20'), '1d20');
  assert.equal(dieButton('2d6|diceroller', 8, 'roll20'), '2d6+1d8|diceroller');
  assert.equal(dieButton('2d6 | DICEROLLER', 6, 'roll20'), '3d6 | DICEROLLER');
  assert.equal(dieButton('1d20 Iniciativa', 6, 'roll20'), '1d20+1d6 Iniciativa');
  assert.equal(dieButton('1d20 Iniciativa', 20, 'roll20'), '2d20 Iniciativa');
  assert.equal(dieButton('  1d20 Iniciativa|roll20 ', 6, 'diceroller'), '1d20+1d6 Iniciativa|roll20');
  assert.equal(dieButton('2d6\\|diceroller', 8, 'roll20'), '2d6+1d8\\|diceroller');
  // The Dice Roller notation has no free text: the formula is all of it.
  assert.equal(dieButton('1d20|diceroller', 6, 'roll20'), '1d20+1d6|diceroller');
  assert.equal(dieButton('1d20', 6, 'diceroller'), '1d20+1d6');
  assert.equal(dieButton('1d20 Iniciativa', 6, 'diceroller'), '1d20 Iniciativa+1d6');
  // A formula that does not read yet still takes the die before the marker.
  assert.equal(dieButton('2d6+(|diceroller', 8, 'roll20'), '2d6+(+1d8|diceroller');
  // A flag that does not work here: the die goes at the end of the text.
  assert.equal(dieButton('2d6|avg', 8, 'roll20'), '2d6|avg+1d8');
  // The markers of before the notations had names do not work either.
  assert.equal(dieButton('2d6|legacy', 8, 'roll20'), '2d6|legacy+1d8');
});

test('importedFormulas merges the files in order and marks every formula as Dice Roller', () => {
  const dice = { formulas: { attack: '1d20+5', dmg: '2d6', wild: '1d6!|roll20' } };
  const rolls = { formulas: { dmg: '3d6', hit: '1d20 |DICEROLLER' } };
  assert.deepEqual(importedFormulas([dice, rolls]), {
    attack: '1d20+5|diceroller',
    dmg: '3d6|diceroller',
    wild: '1d6!|roll20',
    hit: '1d20 |DICEROLLER',
  });
  // The last file wins, so the order matters.
  assert.equal(importedFormulas([rolls, dice]).dmg, '2d6|diceroller');
});

test('an old marker in an imported formula is a flag that does not work: it is not read and not converted', () => {
  const imported = importedFormulas([{ formulas: { a: '1d6|legacy', b: '1d6|nolegacy' } }]);
  assert.deepEqual(imported, { a: '1d6|legacy|diceroller', b: '1d6|nolegacy|diceroller' });
  for (const formula of Object.values(imported)) assert.notEqual(formulaProblem(formula, 'roll20'), null);
});

test('importedFormulas leaves out names that cannot be used and survives a missing file', () => {
  assert.deepEqual(importedFormulas([null, { formulas: { d6: '1d6', df: '4dF', ok: '1d4' } }, undefined]), { ok: '1d4|diceroller' });
  assert.deepEqual(importedFormulas([null, null]), {});
  assert.deepEqual(importedFormulas([]), {});
  assert.deepEqual(importedFormulas([null, { formulas: { a: '1d6' } }]), { a: '1d6|diceroller' });
});
