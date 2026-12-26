import assert from 'node:assert/strict';
import test from 'node:test';

import { firstD20 } from '../src/advantage.ts';

test('the first d20 alone takes an advantage', () => {
  for (const [formula, adv, dis] of [
    ['1d20+5', '2d20kh1+5', '2d20kl1+5'],
    ['d20', '2d20kh1', '2d20kl1'],
    ['2d6+1d20 Attack', '2d6+2d20kh1 Attack', '2d6+2d20kl1 Attack'],
    ['each({1d20+5[1d20], 2d6})', 'each({2d20kh1+5[1d20], 2d6})', 'each({2d20kl1+5[1d20], 2d6})'],
    ['-1d20', '-2d20kh1', '-2d20kl1'],
    ['[d20 roll]+1d20', '[d20 roll]+2d20kh1', '[d20 roll]+2d20kl1'],
  ]) {
    const die = firstD20(formula);
    assert.equal(die?.has, null, formula);
    assert.equal(die?.with('advantage'), adv);
    assert.equal(die?.with('disadvantage'), dis);
  }
});

test('one that has it is switched or taken back', () => {
  const adv = firstD20('2d20kh1+5')!;
  assert.equal(adv.has, 'advantage');
  assert.equal(adv.with('disadvantage'), '2d20kl1+5');
  assert.equal(adv.with(null), '1d20+5');
  for (const formula of ['2d20k1', '2d20kh', '2d20dl1', '2d20k', '2d20dl']) assert.equal(firstD20(formula)?.has, 'advantage', formula);
  for (const formula of ['2d20kl1', '2d20kl', '2d20dh1']) assert.equal(firstD20(formula)?.has, 'disadvantage', formula);
});

test('what is not a d20 alone takes none', () => {
  for (const formula of ['2d6', '3d20', '1d200', '1d20cs>19', '1d20!', '1d20>15', '11d20', '[[1d20]]d6', '(1d4)d20', '1d20[[2]]', '2d20', '2d20kh2', 'attack', '1d20kh1']) {
    assert.equal(firstD20(formula), null, formula);
  }
});
