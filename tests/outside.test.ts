import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOST_FAILURES, Outside, within } from '../src/outside.ts';

// `within` waits with the clock of the window.
(globalThis as { window?: unknown }).window ??= globalThis;

const make = () => {
  const told: string[] = [];
  const state = { on: true };
  const outside = new Outside({
    on: () => state.on,
    failed: (e) => told.push(`failed: ${(e as Error).message}`),
    turnOff: (e) => {
      state.on = false;
      told.push(`off: ${(e as Error).message}`);
    },
  });
  const fail = (text = 'x') => outside.attempt(() => {
    throw new Error(text);
  }, 'fallback');
  return { outside, told, state, fail };
};

test('what another plugin breaks is caught, and three times in a row turn it off', () => {
  const { outside, told, state, fail } = make();
  assert.equal(fail('a'), 'fallback');
  assert.equal(fail('b'), 'fallback');
  assert.equal(fail('c'), 'fallback');
  assert.deepEqual(told, ['failed: a', 'failed: b', 'off: c']);
  assert.equal(outside.on, false);
  // What was still on its way is not told.
  fail('d');
  assert.equal(told.length, 3);
  // Turned on again, the count starts from nothing.
  state.on = true;
  for (let i = 1; i < MOST_FAILURES; i++) fail();
  assert.equal(outside.on, true);
});

test('one that works starts the count again, and a value goes through', () => {
  const { outside, fail } = make();
  fail();
  fail();
  outside.worked();
  fail();
  fail();
  assert.equal(outside.on, true);
  assert.equal(outside.attempt(() => 7, null), 7);
});

test('a call that does not answer is given up', async () => {
  assert.equal(await within(Promise.resolve(3), 50), 3);
  await assert.rejects(within(new Promise(() => undefined), 20), /No answer/);
  await assert.rejects(within(Promise.reject(new Error('no')), 50), /no/);
});
