import assert from 'node:assert/strict';
import test from 'node:test';

import { Board } from '../src/board.ts';

interface Total {
  total: number;
}
type Result = Total | { error: string };

/** A panel that writes down what it was told to draw. */
function panel() {
  const log: string[] = [];
  return {
    log,
    /** What it shows now. */
    now: () => log[log.length - 1],
    view: {
      show: (state: Total, fresh: boolean) => void log.push(`${state.total}${fresh ? '!' : ''}`),
      pending: () => void log.push('…'),
      fail: (error: string) => void log.push(`error: ${error}`),
    },
  };
}

/** A roll that ends when it is told to. */
function later() {
  let end: (result: Result) => void = () => undefined;
  let fail: (e: unknown) => void = () => undefined;
  const promise = new Promise<Result>((resolve, reject) => {
    end = resolve;
    fail = reject;
  });
  /** Lets what waits for the promise run. */
  const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  return { work: () => promise, end: (result: Result) => (end(result), settled()), fail: (e: unknown) => (fail(e), settled()) };
}

const never = (): Result => {
  throw new Error('should not roll');
};
const ignore = () => undefined;

test('a second panel of the same key shows the result that is there, and does not roll', () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  board.open('k', a.view, () => ({ total: 4 }));
  board.open('k', b.view, never);
  assert.deepEqual([a.log, b.log], [['4'], ['4']]);
});

test('a click in one panel changes every panel of the key, and no other', () => {
  const board = new Board<Total>();
  const [a, b, other] = [panel(), panel(), panel()];
  board.open('k', a.view, () => ({ total: 4 }));
  board.open('k', b.view, never);
  board.open('other', other.view, () => ({ total: 1 }));
  const done: Result[] = [];
  board.roll('k', () => ({ total: 6 }), (result) => done.push(result));
  assert.deepEqual([a.log, b.log, other.log], [['4', '6!'], ['4', '6!'], ['1']]);
  assert.deepEqual(done, [{ total: 6 }]);
  assert.deepEqual(board.state('k'), { total: 6 });
});

test('the panels wait together for a table, and one opened meanwhile waits for the same roll', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const roll = later();
  board.open('k', a.view, roll.work);
  board.open('k', b.view, never);
  assert.deepEqual([a.log, b.log], [['…'], ['…']]);
  await roll.end({ total: 3 });
  assert.deepEqual([a.log, b.log], [['…', '3'], ['…', '3']]);
});

test('only the newest click counts, in whatever panel and order they end', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  board.open('k', a.view, () => ({ total: 1 }));
  board.open('k', b.view, never);
  const [old, recent] = [later(), later()];
  const done: Result[] = [];
  board.roll('k', old.work, (result) => done.push(result));
  board.roll('k', recent.work, (result) => done.push(result));
  await recent.end({ total: 9 });
  await old.end({ total: 5 });
  assert.equal(a.now(), '9!');
  assert.equal(b.now(), '9!');
  assert.deepEqual(done, [{ total: 9 }]);
  assert.deepEqual(board.state('k'), { total: 9 });
});

test('a click before the first roll ends takes its place', async () => {
  const board = new Board<Total>();
  const a = panel();
  const first = later();
  board.open('k', a.view, first.work);
  board.roll('k', () => ({ total: 2 }), ignore);
  await first.end({ total: 8 });
  assert.deepEqual(a.log, ['…', '2!']);
  assert.deepEqual(board.state('k'), { total: 2 });
});

test('a click that fails goes back to the result, in every panel', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  board.open('k', a.view, () => ({ total: 4 }));
  board.open('k', b.view, never);
  const roll = later();
  const done: Result[] = [];
  board.roll('k', roll.work, (result) => done.push(result));
  assert.deepEqual([a.now(), b.now()], ['…', '…']);
  await roll.end({ error: 'no table' });
  assert.deepEqual([a.now(), b.now()], ['4', '4']);
  assert.deepEqual(done, [{ error: 'no table' }]);
});

test('a first roll that fails is an error, is not remembered, and a later success fixes every panel', () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  board.open('k', a.view, () => ({ error: 'bad' }));
  assert.equal(a.now(), 'error: bad');
  assert.equal(board.state('k'), undefined);
  board.open('k', b.view, () => ({ total: 7 }));
  assert.deepEqual([a.now(), b.now()], ['7', '7']);
});

test('a roll that rejects is an error, and nothing is left waiting', async () => {
  const board = new Board<Total>();
  const a = panel();
  const roll = later();
  board.open('k', a.view, roll.work);
  await roll.fail(new Error('broken'));
  assert.deepEqual(a.log, ['…', 'error: broken']);
});

test('closing the panel that was clicked does not lose the roll for the others', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const close = board.open('k', a.view, () => ({ total: 1 }));
  board.open('k', b.view, never);
  const roll = later();
  board.roll('k', roll.work, ignore);
  close();
  await roll.end({ total: 5 });
  assert.equal(a.now(), '…');
  assert.equal(b.now(), '5!');
});

test('with every panel closed the roll is dropped, and an earlier result is still there when the note opens again', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const close = board.open('k', a.view, () => ({ total: 1 }));
  const roll = later();
  let called = false;
  board.roll('k', roll.work, () => (called = true));
  close();
  await roll.end({ total: 5 });
  assert.equal(called, false);
  board.open('k', b.view, never);
  assert.deepEqual(b.log, ['1']);
});

test('a forgotten key rolls again; what was on its way ends in the open panel but is not remembered', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const roll = later();
  board.open('note\u0000x', a.view, roll.work);
  board.open('other\u0000x', b.view, () => ({ total: 2 }));
  board.forget('note\u0000');
  await roll.end({ total: 5 });
  assert.equal(a.now(), '5');
  assert.equal(board.state('note\u0000x'), undefined);
  assert.deepEqual(board.state('other\u0000x'), { total: 2 });
  board.forget();
  assert.equal(board.state('other\u0000x'), undefined);
});

test('a panel opened after the key was forgotten does not wait for the old roll', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const old = later();
  board.open('k', a.view, old.work);
  board.forget();
  board.open('k', b.view, () => ({ total: 6 }));
  await old.end({ total: 1 });
  assert.deepEqual([a.now(), b.now()], ['6', '6']);
  assert.deepEqual(board.state('k'), { total: 6 });
});

test('once it stops, nothing on its way is drawn', async () => {
  const board = new Board<Total>();
  const a = panel();
  const roll = later();
  board.open('k', a.view, roll.work);
  board.stop();
  await roll.end({ total: 5 });
  assert.deepEqual(a.log, ['…']);
});
