/** Which notation reads a formula: the pure choice in `src/notation.ts`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_NOTATION, effectiveNotation, escapeInTable, flagFor, formulaProblem, insertRollCode, readNotation, splitFormula } from '../src/notation.ts';
import type { SelectableNotation } from '../src/notation.ts';
import { setLocale, t } from '../src/i18n.ts';

setLocale('en');

const NOTATIONS: SelectableNotation[] = ['roll20', 'diceroller'];

// The choice of notation

test('the marker wins over the selected notation, and without a marker the selected notation reads the formula', () => {
  for (const selected of NOTATIONS) {
    assert.equal(effectiveNotation('diceroller', selected), 'diceroller');
    assert.equal(effectiveNotation('roll20', selected), 'roll20');
    assert.equal(effectiveNotation(null, selected), selected);
  }
});

test('a saved notation that is not one of the two is the default, Roll20', () => {
  assert.equal(DEFAULT_NOTATION, 'roll20');
  assert.equal(readNotation('roll20'), 'roll20');
  assert.equal(readNotation('diceroller'), 'diceroller');
  // The old name, other notations, other spellings and anything that is not a text.
  for (const bad of ['legacy', 'nolegacy', 'narrative', 'Roll20', 'DICEROLLER', ' roll20', '', 'both', 0, 1, true, false, null, undefined, {}, [], ['roll20'], () => 'roll20']) {
    assert.equal(readNotation(bad), 'roll20', String(bad));
  }
});

test('the marker is only written when the selected notation would read the formula differently', () => {
  assert.equal(flagFor('roll20', 'roll20'), '');
  assert.equal(flagFor('diceroller', 'diceroller'), '');
  assert.equal(flagFor('roll20', 'diceroller'), '|roll20');
  assert.equal(flagFor('diceroller', 'roll20'), '|diceroller');
});

test('splitFormula takes the notation marker off the end', () => {
  assert.deepEqual(splitFormula('2d6|diceroller'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6 | DiceRoller'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6\\|diceroller'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6|roll20'), { formula: '2d6', flag: 'roll20' });
  assert.deepEqual(splitFormula('2d6 | ROLL20 '), { formula: '2d6', flag: 'roll20' });
  assert.deepEqual(splitFormula('  2d6+3  '), { formula: '2d6+3', flag: null });
  assert.deepEqual(splitFormula('2d6'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|diceroller|'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6|diceroller|diceroller'), { formula: '2d6', flag: 'diceroller' });
  assert.deepEqual(splitFormula('2d6|roll20|ROLL20'), { formula: '2d6', flag: 'roll20' });
});

test('splitFormula refuses an empty formula, another flag and the two notations together', () => {
  assert.deepEqual(splitFormula('|diceroller'), { error: t('error.empty') });
  assert.deepEqual(splitFormula(''), { error: t('error.empty') });
  assert.deepEqual(splitFormula('  | roll20'), { error: t('error.empty') });
  assert.deepEqual(splitFormula('2d6|avg'), { error: t('error.flagsHere', { flag: 'avg' }) });
  assert.deepEqual(splitFormula('2d6|diceroller|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('2d6|diceroller|roll20'), { error: t('error.bothNotations') });
  assert.deepEqual(splitFormula('2d6|roll20|DICEROLLER'), { error: t('error.bothNotations') });
});

test('the markers of before the notations had names are a flag that does not work, and nothing converts them', () => {
  assert.deepEqual(splitFormula('2d6|legacy'), { error: t('error.flagsHere', { flag: 'legacy' }) });
  assert.deepEqual(splitFormula('2d6|nolegacy'), { error: t('error.flagsHere', { flag: 'nolegacy' }) });
  assert.deepEqual(splitFormula('2d6|LEGACY'), { error: t('error.flagsHere', { flag: 'LEGACY' }) });
  assert.deepEqual(splitFormula('2d6|roll20|legacy'), { error: t('error.flagsHere', { flag: 'legacy' }) });
  assert.equal(formulaProblem('1d6!|legacy', 'roll20'), t('error.flagsHere', { flag: 'legacy' }));
  assert.equal(formulaProblem('1d6!|nolegacy', 'diceroller'), t('error.flagsHere', { flag: 'nolegacy' }));
});

test('formulaProblem checks a typed or saved formula with the notation its marker or the selected notation picks', () => {
  for (const selected of NOTATIONS) {
    assert.equal(formulaProblem('2d6+3', selected), null);
    assert.equal(formulaProblem('1d6!|diceroller', selected), null);
    assert.equal(formulaProblem('3d|diceroller', selected), null);
    assert.equal(formulaProblem('floor(2d6/2)|roll20', selected), null);
    assert.notEqual(formulaProblem('3d|roll20', selected), null);
    assert.notEqual(formulaProblem('floor(2d6/2)|diceroller', selected), null);
    // Flags that are not about the notation, both notations at once, and nothing at all.
    assert.equal(formulaProblem('2d6|avg', selected), t('error.flagsHere', { flag: 'avg' }));
    assert.equal(formulaProblem('2d6|diceroller|roll20', selected), t('error.bothNotations'));
    assert.equal(formulaProblem('  ', selected), t('error.empty'));
    assert.equal(formulaProblem('|diceroller', selected), t('error.empty'));
  }
  // Without a marker the selected notation decides: `3d` only reads in the Dice Roller notation, and a function only in the Roll20 one.
  assert.equal(formulaProblem('3d', 'diceroller'), null);
  assert.notEqual(formulaProblem('3d', 'roll20'), null);
  assert.equal(formulaProblem('floor(2d6/2)', 'roll20'), null);
  assert.notEqual(formulaProblem('floor(2d6/2)', 'diceroller'), null);
});

test('a formula the selected notation cannot read but the other can names the marker, in both directions', () => {
  const toDiceRoller = formulaProblem('1d6u', 'roll20');
  assert.ok(toDiceRoller?.endsWith(' It works in the Dice Roller notation: add |diceroller.'), String(toDiceRoller));
  const toRoll20 = formulaProblem('floor(2d6/2)', 'diceroller');
  assert.ok(toRoll20?.endsWith(' It works in the Roll20 notation: add |roll20.'), String(toRoll20));
  // The marker decides the notation, so the suggestion is the other one.
  assert.ok(formulaProblem('1d6u|roll20', 'diceroller')?.endsWith('add |diceroller.'));
  assert.ok(formulaProblem('floor(2d6/2)|diceroller', 'roll20')?.endsWith('add |roll20.'));
  // Neither notation reads it: no suggestion.
  assert.ok(!formulaProblem('2d6+', 'roll20')?.includes('It works'));
  assert.ok(!formulaProblem('2d6+', 'diceroller')?.includes('It works'));
});

test('insertRollCode writes the marker only when needed, and \\| inside a table', () => {
  const note = ['Text', '', 'Name | Roll', '--- | ---', 'Axe | x'];
  assert.equal(insertRollCode('2d6', 'roll20', 'roll20', note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', 'diceroller', note, 0), '`dice: 2d6|roll20`');
  assert.equal(insertRollCode('2d6', 'diceroller', 'roll20', note, 0), '`dice: 2d6|diceroller`');
  assert.equal(insertRollCode('2d6', 'diceroller', 'diceroller', note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', 'roll20', note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'diceroller', 'roll20', note, 4), '`dice: 2d6\\|diceroller`');
  assert.equal(insertRollCode('2d6', 'roll20', 'diceroller', note, 2), '`dice: 2d6\\|roll20`');
  assert.equal(insertRollCode('2d6', 'diceroller', 'diceroller', note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('1d20 Iniciativa', 'diceroller', 'roll20', note, 1), '`dice: 1d20 Iniciativa|diceroller`');
});

test('escapeInTable escapes the pipes of code inside a table, and only there', () => {
  const table = ['Name | Roll', '--- | ---', 'Axe | `dice: 1d6|diceroller`', 'Bow | `dice: 1d8`', '', 'Out | here'];
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 2), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 0), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 1), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d8', table, 3), 'dice: 1d8');
  // After the blank line, and a line of a note without table.
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 5), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', ['Text', 'dice: 1d6|diceroller'], 1), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', ['a | b', 'not a separator', 'c | d'], 2), 'dice: 1d6|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller', table, 99), 'dice: 1d6|diceroller');
});

test('escapeInTable does not double a backslash that is already there', () => {
  const table = ['| A | B |', '|---|---|', '| x | y |'];
  assert.equal(escapeInTable('dice: 1d6\\|diceroller', table, 2), 'dice: 1d6\\|diceroller');
  assert.equal(escapeInTable('dice: 1d6|diceroller|avg', table, 2), 'dice: 1d6\\|diceroller\\|avg');
  assert.equal(escapeInTable('dice: 1d6\\|diceroller|avg', table, 2), 'dice: 1d6\\|diceroller\\|avg');
  assert.equal(escapeInTable('dice: 1d6', table, 2), 'dice: 1d6');
  // Alignment colons in the separator are still a separator.
  assert.equal(escapeInTable('a|b', ['| A | B |', '| :--- | ---: |', '| x | y |'], 2), 'a\\|b');
});

test('an inline roll is a Roll20 formula, and the Dice Roller notation says so instead of failing', () => {
  assert.equal(formulaProblem('[[2d6]]', 'roll20'), null);
  assert.equal(formulaProblem('[[2d6]]d5|form'.replace('|form', ''), 'roll20'), null);
  assert.equal(formulaProblem('[[ 3d6>[[1+3]] ]]|roll20', 'diceroller'), null);
  for (const marker of ['', '|diceroller']) {
    const problem = formulaProblem(`[[2d6]]${marker}`, 'diceroller');
    assert.equal(typeof problem, 'string', marker);
    assert.match(problem ?? '', /Roll20/, marker);
  }
  assert.deepEqual(splitFormula('[[ 3d6>[[1+3]] ]]|diceroller'), { formula: '[[ 3d6>[[1+3]] ]]', flag: 'diceroller' });
});
