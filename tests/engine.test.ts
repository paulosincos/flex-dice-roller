/** Which engine reads a formula: the pure choice in `src/engine.ts`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { effectiveEngine, escapeInTable, flagFor, formulaProblem, insertRollCode, splitFormula } from '../src/engine.ts';
import { setLocale, t } from '../src/i18n.ts';

setLocale('en');

// The choice of engine

test('the flag wins over the Legacy mode, and without a flag the setting decides', () => {
  assert.equal(effectiveEngine('diceroller', false), 'diceroller');
  assert.equal(effectiveEngine('diceroller', true), 'diceroller');
  assert.equal(effectiveEngine('roll20', true), 'roll20');
  assert.equal(effectiveEngine('roll20', false), 'roll20');
  assert.equal(effectiveEngine(null, false), 'roll20');
  assert.equal(effectiveEngine(null, true), 'diceroller');
});

test('the flag is only written when the setting alone would read the formula differently', () => {
  assert.equal(flagFor('diceroller', false), '|legacy');
  assert.equal(flagFor('diceroller', true), '|legacy');
  assert.equal(flagFor('roll20', true), '|nolegacy');
  assert.equal(flagFor('roll20', false), '');
});

test('splitFormula takes the engine flag off the end', () => {
  assert.deepEqual(splitFormula('2d6|legacy'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6 | LEGACY'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6\\|legacy'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6|nolegacy'), { formula: '2d6', flag: 'roll20' });
  assert.deepEqual(splitFormula('  2d6+3  '), { formula: '2d6+3', flag: null });
  assert.deepEqual(splitFormula('2d6'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|legacy|'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6|legacy|legacy'), { formula: '2d6', flag: 'diceroller' });
});

test('splitFormula refuses an empty formula, another flag and the two engines together', () => {
  assert.deepEqual(splitFormula('|legacy'), { error: t('error.empty') });
  assert.deepEqual(splitFormula(''), { error: t('error.empty') });
  assert.deepEqual(splitFormula('  | nolegacy'), { error: t('error.empty') });
  assert.deepEqual(splitFormula('2d6|avg'), { error: t('error.flagsHere', { flag: 'avg' }) });
  assert.deepEqual(splitFormula('2d6|legacy|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('2d6|legacy|nolegacy'), { error: t('error.bothEngines') });
  assert.deepEqual(splitFormula('2d6|nolegacy|LEGACY'), { error: t('error.bothEngines') });
});

test('formulaProblem checks a typed or saved formula with the engine its flag or the setting picks', () => {
  assert.equal(formulaProblem('2d6+3', false), null);
  assert.equal(formulaProblem('1d6!|legacy', false), null);
  // Without a flag the setting decides: `3d` only reads in the legacy engine, and a function only in the new one.
  assert.equal(formulaProblem('3d', true), null);
  assert.notEqual(formulaProblem('3d', false), null);
  assert.equal(formulaProblem('3d|legacy', false), null);
  assert.notEqual(formulaProblem('3d|nolegacy', true), null);
  assert.equal(formulaProblem('floor(2d6/2)', false), null);
  assert.notEqual(formulaProblem('floor(2d6/2)', true), null);
  assert.equal(formulaProblem('floor(2d6/2)|nolegacy', true), null);
  // Flags that are not about the engine, both engines at once, and nothing at all.
  assert.equal(formulaProblem('2d6|avg', false), t('error.flagsHere', { flag: 'avg' }));
  assert.equal(formulaProblem('2d6|legacy|nolegacy', false), t('error.bothEngines'));
  assert.equal(formulaProblem('  ', false), t('error.empty'));
  assert.equal(formulaProblem('|legacy', false), t('error.empty'));
});

test('insertRollCode writes the flag only when needed, and \\| inside a table', () => {
  const note = ['Text', '', 'Name | Roll', '--- | ---', 'Axe | x'];
  assert.equal(insertRollCode('2d6', 'roll20', false, note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', true, note, 0), '`dice: 2d6|nolegacy`');
  assert.equal(insertRollCode('2d6', 'diceroller', false, note, 0), '`dice: 2d6|legacy`');
  assert.equal(insertRollCode('2d6', 'diceroller', true, note, 0), '`dice: 2d6|legacy`');
  assert.equal(insertRollCode('2d6', 'roll20', false, note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'diceroller', false, note, 4), '`dice: 2d6\\|legacy`');
  assert.equal(insertRollCode('2d6', 'roll20', true, note, 2), '`dice: 2d6\\|nolegacy`');
  assert.equal(insertRollCode('1d20 Iniciativa', 'diceroller', false, note, 1), '`dice: 1d20 Iniciativa|legacy`');
});

test('escapeInTable escapes the pipes of code inside a table, and only there', () => {
  const table = ['Name | Roll', '--- | ---', 'Axe | `dice: 1d6|legacy`', 'Bow | `dice: 1d8`', '', 'Out | here'];
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 2), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 0), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 1), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d8', table, 3), 'dice: 1d8');
  // After the blank line, and a line of a note without table.
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 5), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', ['Text', 'dice: 1d6|legacy'], 1), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', ['a | b', 'not a separator', 'c | d'], 2), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 99), 'dice: 1d6|legacy');
});

test('escapeInTable does not double a backslash that is already there', () => {
  const table = ['| A | B |', '|---|---|', '| x | y |'];
  assert.equal(escapeInTable('dice: 1d6\\|legacy', table, 2), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy|avg', table, 2), 'dice: 1d6\\|legacy\\|avg');
  assert.equal(escapeInTable('dice: 1d6\\|legacy|avg', table, 2), 'dice: 1d6\\|legacy\\|avg');
  assert.equal(escapeInTable('dice: 1d6', table, 2), 'dice: 1d6');
  // Alignment colons in the separator are still a separator.
  assert.equal(escapeInTable('a|b', ['| A | B |', '| :--- | ---: |', '| x | y |'], 2), 'a\\|b');
});
