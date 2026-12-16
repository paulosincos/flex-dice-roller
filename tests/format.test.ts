import assert from 'node:assert/strict';
import test from 'node:test';

import { formatTotal, itemText, valueText } from '../src/format.ts';
import type { ValueOptions } from '../src/format.ts';
import { modReplacement, resultText, tooltipText, totalText } from '../src/inline.ts';
import type { InlineRoll } from '../src/inline.ts';
import { textMessage } from 'dice-parsers';
import type { ItemValue, Outcome, ResultValue } from 'dice-parsers';

const plain: ValueOptions = { rounding: 'none', signed: false };

/** An outcome built by hand: the Dice Roller notation only rolls numbers. */
function outcome(value: ResultValue, extra: Partial<Outcome> = {}): Outcome {
  return { value, breakdown: '', highlight: null, notes: [], average: false, ...extra };
}

const num = (value: number): ItemValue => ({ kind: 'number', value });

const flags = { rounding: null, signed: null };
const defaults = { rounding: 'none' as const, signed: false, showFormula: false };

test('a number follows rounding and sign', () => {
  assert.equal(valueText(outcome(num(10)), plain), '10');
  assert.equal(valueText(outcome(num(2.567)), plain), '2.56');
  assert.equal(valueText(outcome(num(2.5)), { rounding: 'round', signed: false }), '3');
  assert.equal(valueText(outcome(num(2.1)), { rounding: 'up', signed: false }), '3');
  assert.equal(valueText(outcome(num(3)), { rounding: 'none', signed: true }), '+3');
  assert.equal(valueText(outcome(num(-3)), { rounding: 'none', signed: true }), '-3');
  assert.equal(valueText(outcome(num(0)), { rounding: 'none', signed: true }), '0');
});

test('an average number is floored before it is formatted', () => {
  assert.equal(valueText(outcome(num(10.5), { average: true }), plain), '10');
  assert.equal(valueText(outcome(num(10.5), { average: true }), { rounding: 'up', signed: true }), '+10');
  assert.equal(valueText(outcome(num(10.5)), plain), '10.5');
});

test('text is shown as it came, ignoring rounding and sign', () => {
  const text: ResultValue = { kind: 'text', text: 'Yes, but 3.7 *costs*' };
  assert.equal(valueText(outcome(text), { rounding: 'round', signed: true }), 'Yes, but 3.7 *costs*');
});

test('a tally shows count and label, separated by commas', () => {
  const tally: ResultValue = {
    kind: 'tally',
    items: [
      { symbol: 'Successes', count: 2 },
      { symbol: 'Threat', count: 1 },
    ],
  };
  assert.equal(valueText(outcome(tally), { rounding: 'round', signed: true }), '2 Successes, 1 Threat');
});

test('a list shows label: value, or just the value without labels', () => {
  const labelled: ResultValue = {
    kind: 'list',
    items: [
      { label: 'STR', value: num(14), highlight: null },
      { label: 'DEX', value: num(9), highlight: 'min' },
      { label: 'CON', value: num(17), highlight: 'max' },
    ],
  };
  assert.equal(valueText(outcome(labelled), plain), 'STR: 14, DEX: 9, CON: 17');
  const bare: ResultValue = {
    kind: 'list',
    items: [
      { value: num(4), highlight: null },
      { value: num(6), highlight: 'max' },
    ],
  };
  assert.equal(valueText(outcome(bare), plain), '4, 6');
});

test('a list applies rounding and sign to its numbers only', () => {
  const list: ResultValue = {
    kind: 'list',
    items: [
      { label: 'Hit', value: num(2.5), highlight: null },
      { label: 'Note', value: { kind: 'text', text: 'Crit 2.5' }, highlight: null },
      { label: 'Gain', value: { kind: 'tally', items: [{ symbol: 'Success', count: 1 }] }, highlight: null },
    ],
  };
  assert.equal(valueText(outcome(list), { rounding: 'round', signed: true }), 'Hit: +3, Note: Crit 2.5, Gain: 1 Success');
  assert.equal(valueText(outcome(list, { average: true }), plain), 'Hit: 2, Note: Crit 2.5, Gain: 1 Success');
});

test('itemText shows one value', () => {
  assert.equal(itemText(num(7), false, plain), '7');
  assert.equal(itemText({ kind: 'text', text: 'Maybe' }, true, plain), 'Maybe');
  assert.equal(itemText({ kind: 'tally', items: [{ symbol: 'Advantage', count: 3 }] }, false, plain), '3 Advantage');
});

test('totalText resolves the flags and shows every kind', () => {
  const list = outcome({
    kind: 'list',
    items: [
      { label: 'A', value: num(1.6), highlight: null },
      { label: 'B', value: num(2.4), highlight: null },
    ],
  });
  assert.equal(totalText(flags, list, defaults), 'A: 1.6, B: 2.4');
  assert.equal(totalText({ rounding: 'round', signed: true }, list, defaults), 'A: +2, B: +2');
  assert.equal(totalText(flags, list, { ...defaults, rounding: 'down' }), 'A: 1, B: 2');
  assert.equal(totalText(flags, outcome({ kind: 'text', text: 'Yes' }), defaults), 'Yes');
});

const roll: InlineRoll = {
  mod: false,
  formula: 'oracle',
  showFormula: null,
  showButton: null,
  average: false,
  none: false,
  text: null,
  paren: false,
  rounding: null,
  signed: null,
};

test('an empty breakdown leaves out the arrow and the detail', () => {
  const o = outcome({ kind: 'text', text: 'Yes' }, { notes: [textMessage('Stunt')] });
  assert.equal(resultText({ ...roll, showFormula: true }, o, defaults), 'oracle → Yes - Stunt');
  assert.equal(resultText(roll, o, defaults), 'Yes - Stunt');
  assert.equal(modReplacement({ ...roll, showFormula: true }, o, { ...defaults, escape: false }), 'oracle -> Yes - Stunt');
  assert.equal(tooltipText(roll, o, defaults), 'oracle\nYes\nStunt');
});

test('a breakdown still shows when there is one', () => {
  const o = outcome(num(5), { breakdown: '[2, 3]' });
  assert.equal(resultText({ ...roll, showFormula: true }, o, defaults), 'oracle → [2, 3] → 5');
  assert.equal(modReplacement({ ...roll, showFormula: true }, o, { ...defaults, escape: false }), 'oracle -> [2, 3] -> 5');
  assert.equal(tooltipText(roll, o, defaults), 'oracle\n[2, 3]');
});

test('formatTotal: truncation by default, rounding modes, and signs', () => {
  assert.equal(formatTotal(3.14159, 'none'), '3.14');
  assert.equal(formatTotal(3.5, 'round'), '4');
  assert.equal(formatTotal(3.2, 'up'), '4');
  assert.equal(formatTotal(3.8, 'down'), '3');
  assert.equal(formatTotal(-3.5, 'down'), '-4');
  assert.equal(formatTotal(-0.001, 'none'), '0');
  assert.equal(formatTotal(5, 'none', true), '+5');
  assert.equal(formatTotal(0, 'none', true), '0');
  assert.equal(formatTotal(-2, 'none', true), '-2');
});
