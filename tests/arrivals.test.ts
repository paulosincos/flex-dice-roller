import assert from 'node:assert/strict';
import test from 'node:test';

import { Arrivals, ENTERING, WAITING } from '../src/arrivals.ts';

test('a roll shows as new once, and goes on from where it was', () => {
  const arrivals = new Arrivals();
  arrivals.add('a', 1000);
  assert.deepEqual([...arrivals.show(1000)], [['a', 0]]);
  assert.deepEqual([...arrivals.show(1400)], [['a', 400]]);
  arrivals.add('b', 1500);
  assert.deepEqual([...arrivals.show(1500)], [['a', 500], ['b', 0]]);
  assert.deepEqual([...arrivals.show(1000 + ENTERING)], [['b', ENTERING - 500]]);
  assert.deepEqual([...arrivals.show(5000)], []);
  assert.deepEqual([...arrivals.show(5001)], []);
});

test('a roll that no dice tray showed waits for one, for a minute', () => {
  const arrivals = new Arrivals();
  arrivals.add('old', 0);
  arrivals.add('a', 1);
  arrivals.add('b', 30_000);
  assert.deepEqual([...arrivals.show(WAITING + 1)], [['a', 0], ['b', 0]]);
  assert.deepEqual([...arrivals.show(WAITING + 2 + ENTERING)], []);
});
