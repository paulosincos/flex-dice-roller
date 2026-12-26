import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine, random } from 'diceglot';
import { notationChoice } from '../src/engine.ts';
import { readRollCode } from '../src/roll-code.ts';
import type { RollCode } from '../src/roll-code.ts';
import { shownBy, showsAverage, writtenResult } from '../src/shown.ts';
import type { Shown } from '../src/shown.ts';
import { rollData, tableData } from '../src/text.ts';

function read(code: string): RollCode {
  const found = readRollCode(code);
  assert.ok(found, code);
  return found;
}
/** Rolls it with these numbers, from 0 to 1. */
const rolled = (formula: string, ...numbers: number[]) => createEngine({ notation: notationChoice('roll20'), random: random.sequence(numbers) }).roll(formula);

const OFF: Shown = { rounding: 'none', signed: false, formula: false, dice: false };
const ON: Shown = { rounding: 'up', signed: true, formula: true, dice: true };
const FULL = { rounding: 'none', signed: false, formula: true, dice: true, escape: false } as const;

test('with no flag, the settings decide', () => {
  assert.deepEqual(shownBy(read('dice: 1d6'), OFF), OFF);
  assert.deepEqual(shownBy(read('dice: 1d6'), ON), ON);
});

test('a flag wins over its setting, and the others stay', () => {
  assert.deepEqual(shownBy(read('dice: 1d6|form|signed|round'), OFF), { rounding: 'round', signed: true, formula: true, dice: true });
  assert.deepEqual(shownBy(read('dice: 1d6|noform|nosigned|noround'), ON), OFF);
  assert.deepEqual(shownBy(read('dice: 1d6|norolls'), ON), { ...ON, dice: false });
});

test('a click shows the average with Alt, or with avg while there is no result', () => {
  for (const [code, alt, hasResult, average] of [
    ['dice: 2d6', false, false, false],
    ['dice: 2d6', true, false, true],
    ['dice: 2d6', true, true, true],
    ['dice: 2d6|avg', false, false, true],
    ['dice: 2d6|avg', false, true, false],
    ['dice: 2d6|avg', true, true, true],
    ['dice: 2d6|avg|none', false, false, true],
  ] as const) assert.equal(showsAverage(read(code), alt, hasResult), average, `${code} ${alt} ${hasResult}`);
});

test('the text has an arrow, by the settings or the flags', () => {
  const result = rolled('1d20+5', 0.8);
  assert.equal(writtenResult(read('dice-mod: 1d20+5'), result, FULL), '1d20+5 → [17]+5 → 22');
  assert.equal(writtenResult(read('dice-mod: 1d20+5|noform|signed'), result, FULL), '+22');
  assert.equal(writtenResult(read('dice-mod: 1d20+5|norolls'), result, FULL), '1d20+5 → 22');
  assert.equal(writtenResult(read('dice-mod: 1d20+5'), result, { ...FULL, escape: true }), '1d20+5 → \\[17\\]+5 → 22');
});

test('a roll that was already read gives the same text', () => {
  const result = rolled('1d20+5', 0.8);
  const code = read('dice-mod: 1d20+5');
  assert.equal(writtenResult(code, rollData('1d20+5', result), FULL), writtenResult(code, result, FULL));
});

test('a label is written in the place of the formula', () => {
  const result = rolled('1d20+5', 0.8);
  assert.equal(writtenResult(read('dice-mod: 1d20+5|label(Stealth)|norolls'), result, FULL), 'Stealth → 22');
  assert.equal(writtenResult(read('dice-mod: 1d20+5|label(Stealth)|noform'), result, FULL), 'Stealth → 22');
});

test('the words of a coin', () => {
  assert.equal(writtenResult(read('dice-mod: 1d2|coin(Left, Right)|noform'), rolled('1d2', 0.9), FULL), 'Right');
});

test('every pipe is escaped, once', () => {
  assert.equal(writtenResult(read('dice-mod: 1d20|label(a|b|c)|norolls'), rolled('1d20', 0.8), FULL), 'a\\|b\\|c → 17');
  const row = tableData('[[A]]', [{ roll: null, cells: ['x | y \\| z'] }]);
  assert.equal(writtenResult(read('dice-mod: 1d6|noform'), row, FULL), 'x \\| y \\| z');
});

test('a text of several lines keeps its pipes', () => {
  const table = '| a | b |\n| - | - |\n| 1 | 2 |';
  const row = tableData('[[A]]', [{ roll: null, cells: [table], box: true }]);
  assert.equal(writtenResult(read('dice-mod: 1d6|noform'), row, FULL), table);
});
