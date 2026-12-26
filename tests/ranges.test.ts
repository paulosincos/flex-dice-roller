import assert from 'node:assert/strict';
import test from 'node:test';

import { covers, overlap, readRanges } from '../src/ranges.ts';

test('readRanges reads numbers, ranges, open ends and lists', () => {
  assert.deepEqual(readRanges('5'), [[5, 5]]);
  assert.deepEqual(readRanges(' 05–11 '), [[5, 11]]);
  assert.deepEqual(readRanges('**2-3**'), [[2, 3]]);
  for (const text of ['19+', '19 +', '≥19', '>=19', '>= 19']) assert.deepEqual(readRanges(text), [[19, Infinity]], text);
  for (const text of ['≤5', '<=5']) assert.deepEqual(readRanges(text), [[-Infinity, 5]], text);
  assert.deepEqual(readRanges('1,5'), [[1, 1], [5, 5]]);
  assert.deepEqual(readRanges('1, 3-5; 9+'), [[1, 1], [3, 5], [9, Infinity]]);
  for (const text of ['', 'six', '1 to 5', '1-', '1,', '1-2-3', '-1', '1.5']) assert.equal(readRanges(text), null, text);
});

test('00 is 100 only where the die goes to 100', () => {
  assert.deepEqual(readRanges('00', true), [[100, 100]]);
  assert.deepEqual(readRanges('96-00', true), [[96, 100]]);
  assert.deepEqual(readRanges('00'), [[0, 0]]);
});

test('covers and overlap', () => {
  assert.equal(covers([[1, 2], [5, Infinity]], 3), false);
  assert.equal(covers([[1, 2], [5, Infinity]], 900), true);
  assert.equal(overlap([[[1, 3]], [[4, 5]], [[6, Infinity]]]), null);
  assert.equal(overlap([[[1, 3]], [[3, 5]]]), 3);
  assert.equal(overlap([[[1, 10]], [[4, 5]]]), 4);
  assert.equal(overlap([[[-Infinity, 5]], [[-Infinity, 3]]]), 3);
  // Twice in the same row is not a problem.
  assert.equal(overlap([[[1, 3], [2, 2]], [[4, 4]]]), null);
  assert.equal(overlap([]), null);
});
