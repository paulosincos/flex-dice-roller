/** Which formulas of the Dice Roller notation the Roll20 one reads in another way, or does not read. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { reviewFormula } from '../src/review-formula.ts';

test('a formula that reads the same in the two notations is left alone', () => {
  for (const formula of ['2d6+3', '4d6kh3', '3d6>=3', '3d6=3', '4d6dl1', '1d20kh1', '1d6dl0', '(2*3)d6', '(1d4)d6', 'attack+dex', 'd%', '2dF', '1d6*2.5', '(2.0)d6']) {
    assert.equal(reviewFormula(formula), null, formula);
  }
});

test('a formula that looks the same and means something else is changed', () => {
  const formulas = [
    '1d6!', '2d6!!3', '2d8r2', '3d6>3', '1d20r<2', '3d6>1d6', '1d6dl1', '1d6kl0', '4d6dl1kh2', '2d6 r', '3d6 u',
    '(5/2)d6', '(1-3)d6', '(-2)d6', '(2.5)d6', '{4d6+3d8}k4', '2d66%+1', 'dS', '2d6+1d6!', '(1d4+(1d6/2))d6',
  ];
  for (const formula of formulas) assert.deepEqual(reviewFormula(formula), { reason: 'changed' }, formula);
});

test('a lone F is changed, and a name that starts with F is not', () => {
  for (const formula of ['F', '2+F', ' F ', '(F)']) assert.deepEqual(reviewFormula(formula), { reason: 'changed' }, formula);
  for (const formula of ['Foo', 'F1', '1d20+Fe']) assert.equal(reviewFormula(formula), null, formula);
});

test('a formula that the Roll20 notation does not read is invalid, with its error', () => {
  for (const formula of ['2^3', '(4d6)kh3', '3d']) {
    const review = reviewFormula(formula);
    assert.ok(review?.reason === 'invalid' && review.error.text !== '', formula);
  }
});

test('a formula that never worked in the Dice Roller notation has nothing to review', () => {
  for (const formula of ['2d6+', '[[2d6]]', '']) assert.equal(reviewFormula(formula), null, formula);
});

test('the count and the faces that a formula leaves out are the ones of the settings', () => {
  assert.equal(reviewFormula('d6'), null);
  assert.deepEqual(reviewFormula('d6', { defaults: { count: 2 } }), { reason: 'changed' });
  assert.equal(reviewFormula('d6', { defaults: { count: 1, faces: 20 } }), null);
  assert.equal(reviewFormula('2d6', { defaults: { count: 2, faces: 20 } }), null);
});

test('a formula with a long chain of operators is reviewed too', () => {
  assert.equal(reviewFormula(Array(400).fill('1').join('+')), null);
});

test('each formula that the migration page says to look at is on the list', () => {
  const page = readFileSync(join(import.meta.dirname, '../docs/migration.md'), 'utf8').replace(/\r\n/g, '\n');
  const formulasOf = (title: string): string[] => {
    const section = page.split(/^## /m).find((part) => part.startsWith(`${title}\n`)) ?? '';
    return [...section.matchAll(/^\| (`[^|]+) \|/gm)].flatMap((row) => [...row[1].matchAll(/`([^`]+)`/g)].map((code) => code[1]));
  };
  const same = formulasOf('Same writing, different meaning');
  assert.ok(same.length >= 19);
  for (const formula of same) assert.deepEqual(reviewFormula(formula), { reason: 'changed' }, formula);
  const refused = [...formulasOf('Written differently now'), ...formulasOf('Only in the Dice Roller notation')];
  assert.ok(refused.length >= 13);
  // The new notation reads `F` as a name, so it is not refused.
  for (const formula of refused) assert.equal(reviewFormula(formula)?.reason, formula === 'F' ? 'changed' : 'invalid', formula);
});
