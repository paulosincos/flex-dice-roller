import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutDecimals, numberText } from '../src/number-text.ts';

test('more than two decimals are cut towards zero', () => {
  const cases: [number, string][] = [[1.239, '1.23'], [-1.239, '-1.23'], [2 / 3, '0.66'], [-2 / 3, '-0.66'], [0.005, '0'], [7.5, '7.5'], [12.25, '12.25'], [99.999, '99.99']];
  for (const [n, text] of cases) assert.equal(numberText(n, 'none'), text, String(n));
});

test('the noise of binary numbers does not count', () => {
  const cases: [number, number][] = [[2.3, 2.3], [-2.3, -2.3], [0.1 + 0.2, 0.3], [0.7 + 0.1, 0.8], [1000.3 - 1000, 0.3], [1.1 * 3, 3.3], [4.35, 4.35], [-(0.7 + 0.1), -0.8], [2.3 - 0.3, 2]];
  for (const [n, cut] of cases) assert.equal(cutDecimals(n), cut, String(n));
});

test('every number of two decimals stays as it is', () => {
  // The + 0 is for the minus zero.
  for (let i = -30000; i <= 30000; i++) assert.equal(cutDecimals(i / 100), i / 100 + 0);
  for (const n of [1234567.89, 98765432.19, 1e10 + 0.29]) assert.equal(cutDecimals(n), n);
});

test('a whole number never changes', () => {
  for (const n of [0, 1, -7, 2 ** 53, -(2 ** 60), 1e21, 1e300]) {
    assert.equal(cutDecimals(n), n);
    assert.equal(numberText(n, 'none'), String(n));
  }
});

test('round, up and down give whole numbers as JavaScript does', () => {
  const cases: [number, string, string, string][] = [[2.5, '3', '3', '2'], [-2.5, '-2', '-2', '-3'], [2.4, '2', '3', '2'], [6, '6', '6', '6']];
  for (const [n, round, up, down] of cases) assert.deepEqual([numberText(n, 'round'), numberText(n, 'up'), numberText(n, 'down')], [round, up, down], String(n));
});

test('a minus zero is 0', () => {
  assert.equal(numberText(-0, 'none'), '0');
  assert.equal(numberText(-0.004, 'none', true), '0');
  assert.equal(numberText(-0.4, 'round', true), '0');
  assert.equal(numberText(-0.4, 'up'), '0');
  assert.ok(Object.is(cutDecimals(-0.004), 0));
});

test('with the sign on, only a positive number has a plus', () => {
  assert.equal(numberText(3, 'none', true), '+3');
  assert.equal(numberText(1.239, 'none', true), '+1.23');
  assert.equal(numberText(-3, 'none', true), '-3');
  assert.equal(numberText(0, 'none', true), '0');
  assert.equal(numberText(3, 'none'), '3');
});

test('the sign is of the number that is shown', () => {
  assert.equal(numberText(0.4, 'down', true), '0');
  assert.equal(numberText(0.001, 'none', true), '0');
  assert.equal(numberText(0.4, 'up', true), '+1');
});
