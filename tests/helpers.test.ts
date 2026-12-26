import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roll } from 'diceglot';
import { roll20 } from 'diceglot-roll20';
import { inOrder, showing } from './helpers.ts';

test('every face of a die can be chosen', () => {
  for (const sides of [1, 2, 3, 6, 7, 20, 100, 1000]) {
    const faces = Array.from({ length: sides }, (_, i) => i + 1);
    assert.deepEqual(showing(sides, ...faces).map((n) => Math.floor(n * sides) + 1), faces, `d${sides}`);
  }
  assert.deepEqual(showing(6), []);
});

test('a face that the die does not have is a mistake of the test', () => {
  for (const face of [0, 7, -1, 2.5, NaN]) assert.throws(() => showing(6, face), /d6 has no face/);
});

test('several lists come one after the other', () => {
  const next = inOrder([0.1, 0.2], [], [0.3]);
  assert.deepEqual([next(), next(), next()], [0.1, 0.2, 0.3]);
});

test('running out fails, and says how many there were', () => {
  const next = inOrder(showing(6, 3), showing(20, 11));
  next();
  next();
  assert.throws(next, /one die more than the 2 /);
  assert.throws(next, /one die more/, 'and it goes on failing');
  assert.throws(inOrder(), /one die more than the 0 /);
});

test('the engine rolls the chosen faces', () => {
  const random = inOrder(showing(6, 6, 2), showing(20, 13));
  assert.equal(roll('2d6+1d20', { notation: roll20, random }).total, 21);
});
