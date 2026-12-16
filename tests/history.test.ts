import assert from 'node:assert/strict';
import test from 'node:test';

import { addDie, addEntry, dieButton, entryEngine, historyFormula, importedFormulas, pickKnown, readHistory, readLegacyFormulas, recentFormulas, renameSource, when } from '../src/history.ts';
import type { HistoryEntry } from '../src/history.ts';
import type { Engine } from 'dice-parsers';

const entry = (formula: string, at = 1, source?: string, engine?: Engine): HistoryEntry => ({
  formula,
  total: '1',
  breakdown: '[1]',
  at,
  ...(source ? { source } : {}),
  ...(engine ? { engine } : {}),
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

test('readHistory keeps the engine of an entry and ignores any other value', () => {
  const raw = [
    { ...entry('1d6'), engine: 'roll20' },
    { ...entry('1d6'), engine: 'diceroller' },
    { ...entry('1d6'), engine: 'legacy' },
    { ...entry('1d6'), engine: 'other' },
    { ...entry('1d6'), engine: 3 },
    entry('1d6'),
  ];
  const h = readHistory(raw, 10);
  assert.deepEqual(
    h.map((e) => e.engine),
    ['roll20', 'diceroller', undefined, undefined, undefined, undefined],
  );
  assert.equal('engine' in h[2], false);
});

test('pickKnown drops what a version no longer uses', () => {
  const stored = { legacyMode: true, defaultFaces: 20, history: [], extra: 1 };
  assert.deepEqual(pickKnown(stored, { legacyMode: false, history: undefined, historySize: 100 }), { legacyMode: true, history: [] });
  assert.deepEqual(pickKnown({}, { a: 1 }), {});
});

test('an entry without the engine field was rolled by the Dice Roller engine', () => {
  assert.equal(entryEngine(entry('1d6')), 'diceroller');
  assert.equal(entryEngine(entry('1d6', 1, undefined, 'diceroller')), 'diceroller');
  assert.equal(entryEngine(entry('1d6', 1, undefined, 'roll20')), 'roll20');
});

test('historyFormula writes the flag only when it is needed', () => {
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), false), '1d6');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'roll20'), true), '1d6|nolegacy');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'diceroller'), false), '1d6|legacy');
  assert.equal(historyFormula(entry('1d6', 1, undefined, 'diceroller'), true), '1d6|legacy');
  assert.equal(historyFormula(entry('1d6'), false), '1d6|legacy');
});

test('recentFormulas lists distinct formulas, newest first', () => {
  const h = [entry('1d20', 1, undefined, 'roll20'), entry('2d6', 1, undefined, 'roll20'), entry('1d20', 1, undefined, 'roll20'), entry('1d4', 1, undefined, 'roll20'), entry('1d8', 1, undefined, 'roll20')];
  assert.deepEqual(recentFormulas(h, 3, false), ['1d20', '2d6', '1d4']);
  assert.deepEqual(recentFormulas([], 3, false), []);
});

test('recentFormulas keeps the same formula of two engines apart, each with the flag it needs', () => {
  const h = [entry('2d6!', 1, undefined, 'diceroller'), entry('2d6!', 1, undefined, 'roll20'), entry('1d4'), entry('2d6!', 1, undefined, 'diceroller')];
  assert.deepEqual(recentFormulas(h, 8, false), ['2d6!|legacy', '2d6!', '1d4|legacy']);
  assert.deepEqual(recentFormulas(h, 8, true), ['2d6!|legacy', '2d6!|nolegacy', '1d4|legacy']);
  assert.deepEqual(recentFormulas(h, 2, false), ['2d6!|legacy', '2d6!']);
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

test('readLegacyFormulas reads Dice Roller saved formulas', () => {
  assert.deepEqual(readLegacyFormulas({ formulas: { attack: '1d20+5', ' dmg ': ' 2d6 ', empty: '', n: 3 } }), { attack: '1d20+5', dmg: '2d6' });
  assert.deepEqual(readLegacyFormulas(null), {});
  assert.deepEqual(readLegacyFormulas({ formulas: 'x' }), {});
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
  assert.equal(addDie('2d6|legacy', 8, 3), '2d6+1d8|legacy');
  assert.equal(addDie('1d20 Iniciativa', 6, 4), '1d20+1d6 Iniciativa');
  assert.equal(addDie('1d20 Iniciativa', 20, 4), '2d20 Iniciativa');
  assert.equal(addDie('2d6\\|legacy', 6, 3), '3d6\\|legacy');
  assert.equal(addDie('|legacy', 6, 0), '1d6|legacy');
  // The end is where the engine says the formula stops, even with a space before the rest.
  assert.equal(addDie('2d6 |legacy', 8, 3), '2d6+1d8 |legacy');
  assert.equal(addDie('2d6 |legacy', 6, 4), '3d6 |legacy');
});

test('a die button reads the field: the flag and the free text stay after the die', () => {
  assert.equal(dieButton('', 20, false), '1d20');
  assert.equal(dieButton('2d6|legacy', 8, false), '2d6+1d8|legacy');
  assert.equal(dieButton('2d6 | LEGACY', 6, false), '3d6 | LEGACY');
  assert.equal(dieButton('1d20 Iniciativa', 6, false), '1d20+1d6 Iniciativa');
  assert.equal(dieButton('1d20 Iniciativa', 20, false), '2d20 Iniciativa');
  assert.equal(dieButton('  1d20 Iniciativa|nolegacy ', 6, true), '1d20+1d6 Iniciativa|nolegacy');
  assert.equal(dieButton('2d6\\|legacy', 8, false), '2d6+1d8\\|legacy');
  // The legacy engine has no free text: the formula is all of it.
  assert.equal(dieButton('1d20|legacy', 6, false), '1d20+1d6|legacy');
  assert.equal(dieButton('1d20', 6, true), '1d20+1d6');
  // A formula that does not read yet still takes the die before the flag.
  assert.equal(dieButton('2d6+(|legacy', 8, false), '2d6+(+1d8|legacy');
  // A flag that does not work here: the die goes at the end of the text.
  assert.equal(dieButton('2d6|avg', 8, false), '2d6|avg+1d8');
});

test('importedFormulas merges the files in order and marks every formula as legacy', () => {
  const dice = { formulas: { attack: '1d20+5', dmg: '2d6', wild: '1d6!|nolegacy' } };
  const rolls = { formulas: { dmg: '3d6', hit: '1d20 |LEGACY' } };
  assert.deepEqual(importedFormulas([dice, rolls]), {
    attack: '1d20+5|legacy',
    dmg: '3d6|legacy',
    wild: '1d6!|nolegacy',
    hit: '1d20 |LEGACY',
  });
  // The last file wins, so the order matters.
  assert.equal(importedFormulas([rolls, dice]).dmg, '2d6|legacy');
});

test('importedFormulas leaves out names that cannot be used and survives a missing file', () => {
  assert.deepEqual(importedFormulas([null, { formulas: { d6: '1d6', df: '4dF', ok: '1d4' } }, undefined]), { ok: '1d4|legacy' });
  assert.deepEqual(importedFormulas([null, null]), {});
  assert.deepEqual(importedFormulas([]), {});
  assert.deepEqual(importedFormulas([null, { formulas: { a: '1d6' } }]), { a: '1d6|legacy' });
});
