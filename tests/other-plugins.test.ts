import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formulasOf } from '../src/other-plugins.ts';

/** The formulas of one file that has these. */
const from = (formulas: unknown) => formulasOf([{ formulas }]);

test('the names and the texts, trimmed', () => {
  assert.deepEqual(from({ ' stab ': '  1d4+2 ', slash: '1d8' }), { stab: '1d4+2|diceroller', slash: '1d8|diceroller' });
});

test('what is empty, or is not a text, is left out', () => {
  assert.deepEqual(from({ '': '1d4', '  ': '1d4', blank: '', spaces: ' \t', number: 6, none: null, list: ['1d4'], more: { a: '1d4' }, good: '1d4' }), { good: '1d4|diceroller' });
});

test('anything else gives none', () => {
  for (const raw of [undefined, null, 0, 'formulas', true, [], {}, [{ formulas: { a: '1d4' } }]]) assert.deepEqual(formulasOf([raw]), {});
  for (const formulas of [undefined, null, 3, '1d4', ['1d4', '1d6'], () => '1d4']) assert.deepEqual(from(formulas), {});
  assert.deepEqual(formulasOf([]), {});
});

test('of several files, the last one wins', () => {
  const files = [{ formulas: { hit: '1d20', stab: '1d4' } }, null, { formulas: { ' hit': '1d20+1' } }, { formulas: { hit: '' } }];
  assert.deepEqual(formulasOf(files), { hit: '1d20+1|diceroller', stab: '1d4|diceroller' });
});

test('a name that a formula cannot have is left out', () => {
  assert.deepEqual(from({ d6: '1', dF: '1', 'two words': '1d4', '2nd': '1d4', _ok: '1d4' }), { _ok: '1d4|diceroller' });
});

test('a name that objects have is a name like any other', () => {
  const found = formulasOf([JSON.parse('{"formulas":{"__proto__":"1d4","constructor":"1d6"}}')]);
  assert.deepEqual(Object.entries(found), [['__proto__', '1d4|diceroller'], ['constructor', '1d6|diceroller']]);
});

test('a formula with a marker stays as it is', () => {
  for (const formula of ['1d6!|roll20', '1d6!|diceroller', '1d6|obsidiandiceroller', '1d6|fvtt', '1d6 | RPGDiceRoller', '1d6|form|roll20']) {
    assert.deepEqual(from({ x: formula }), { x: formula });
  }
});

test('narrative dice get no marker', () => {
  assert.deepEqual(from({ check: ' 2g1y1p ', w: '1w', shown: '2g1y | noform' }), { check: '2g1y1p', w: '1w', shown: '2g1y | noform' });
});

test('any other `|` is not a marker', () => {
  assert.deepEqual(from({ arms: '1d6+[[Arms#Damage|2]]', fake: '[[Arms|roll20]]', form: '1d6|form' }), {
    arms: '1d6+[[Arms#Damage|2]]|diceroller',
    fake: '[[Arms|roll20]]|diceroller',
    form: '1d6|form|diceroller',
  });
});
