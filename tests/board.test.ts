import assert from 'node:assert/strict';
import test from 'node:test';

import { Board } from '../src/board.ts';
import type { Before } from '../src/board.ts';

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
/** What a `renew` with no roll that waits gives at once. */
const now = (before: ReturnType<Board<Total>['renew']>) => {
  assert.ok(before instanceof Map);
  return before as Before<Total>;
};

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

test('a result whose dice are in the air waits for them, and is never lost', () => {
  const start = () => {
    const board = new Board<Total>();
    const a = panel();
    const close = board.open('k', a.view, () => ({ total: 1 }));
    const done: Result[] = [];
    let land: () => void = () => undefined;
    const roll = (total: number) => board.roll('k', () => ({ total }), (result) => done.push(result), (_, then) => (land = then));
    return { board, a, close, done, roll, land: () => land() };
  };
  const one = start();
  one.roll(2);
  assert.deepEqual([one.a.now(), one.done], ['…', []]);
  one.land();
  one.land();
  assert.deepEqual([one.a.now(), one.done], ['2!', [{ total: 2 }]]);
  // The panel closes, another roll starts, or the one before comes back.
  const two = start();
  two.roll(2);
  two.close();
  assert.deepEqual([two.done, two.board.state('k')], [[{ total: 2 }], { total: 2 }]);
  const three = start();
  three.roll(2);
  three.roll(3);
  three.land();
  assert.deepEqual([three.done, three.a.now()], [[{ total: 2 }, { total: 3 }], '3!']);
  const four = start();
  four.roll(2);
  assert.deepEqual([four.board.undo('k'), four.a.now(), four.done], [{ total: 2 }, '1', [{ total: 2 }]]);
});

test('the whole note rolls: what was rolled, what was not, and what is not on the screen; one undo takes it all back', () => {
  const board = new Board<Total>();
  const [seen, other] = [panel(), panel()];
  board.open('note\u0000a', seen.view, () => ({ total: 0 }));
  board.open('other\u0000a', other.view, () => ({ total: 0 }));
  const rolls = new Map([['note\u0000a', () => ({ total: 5 })], ['note\u0000far', () => ({ total: 6 })]]);
  const before = now(board.renew('note\u0000', rolls));
  assert.deepEqual([...before.keys()], ['note\u0000a', 'note\u0000far']);
  assert.deepEqual([seen.log, other.log], [['0', '5!'], ['0']]);
  assert.deepEqual(board.state('note\u0000far'), { total: 6 });
  board.takeBack(before);
  assert.equal(seen.now(), '0');
  assert.equal(board.state('note\u0000far'), undefined);
});

test('the whole note rolls, but not what keeps its result nor what cannot be rolled', () => {
  const board = new Board<Total>();
  const [kept, wrong, mine] = [panel(), panel(), panel()];
  board.open('n\u0000kept', kept.view, () => ({ total: 1 }));
  board.open('n\u0000wrong', wrong.view, () => ({ total: 2 }));
  // A panel of a place that the text of the note does not say, such as a card of a canvas, rolls by itself.
  board.open('n\u0000mine', { ...mine.view, roll: () => ({ total: 9 }) }, () => ({ total: 3 }));
  const before = now(board.renew('n\u0000', new Map<string, () => Result>([['n\u0000kept', never], ['n\u0000wrong', () => ({ error: 'bad' })]]), (state) => state.total === 1));
  assert.deepEqual([...before.keys()], ['n\u0000mine']);
  assert.deepEqual([kept.log, wrong.log, mine.log], [['1'], ['2'], ['3', '9!']]);
});

test('the undo of the whole note goes back to before it, also after another click', () => {
  const board = new Board<Total>();
  const a = panel();
  board.open('n\u0000a', a.view, () => ({ total: 1 }));
  board.roll('n\u0000a', () => ({ total: 2 }), ignore);
  const before = now(board.renew('n\u0000', new Map([['n\u0000a', () => ({ total: 3 })]])));
  board.roll('n\u0000a', () => ({ total: 4 }), ignore);
  board.takeBack(before);
  assert.deepEqual([a.now(), board.state('n\u0000a')], ['2', { total: 2 }]);
  // And the undo of the roll still has what came before.
  assert.deepEqual([board.undo('n\u0000a'), a.now()], [{ total: 2 }, '1']);
});

test('a roll of the whole note that waits and fails keeps its result, and does not count', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  board.open('n\u0000a', a.view, () => ({ total: 1 }));
  board.open('n\u0000b', b.view, () => ({ total: 2 }));
  const [bad, good] = [later(), later()];
  const ends = board.renew('n\u0000', new Map([['n\u0000a', bad.work], ['n\u0000b', good.work]]));
  await bad.fail(new Error('gone'));
  await good.end({ total: 5 });
  const before = await ends;
  assert.deepEqual([...before.keys()], ['n\u0000b']);
  assert.deepEqual([a.now(), board.state('n\u0000a')], ['1', { total: 1 }]);
  assert.deepEqual([b.now(), board.state('n\u0000b')], ['5!', { total: 5 }]);
});

test('the panels of a note that gets another name stay open, and a click in them is for the new name', () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const close = board.open('old\u0000a', a.view, () => ({ total: 1 }));
  board.rename('old\u0000', 'new\u0000');
  assert.deepEqual([board.isOpen('old\u0000a'), board.isOpen('new\u0000a')], [false, true]);
  board.roll('new\u0000a', () => ({ total: 7 }), ignore);
  assert.deepEqual([a.log, board.state('new\u0000a')], [['1', '7!'], { total: 7 }]);
  // Another panel of the note shares it, and each one closes by itself.
  const closeB = board.open('new\u0000a', b.view, never);
  assert.equal(b.now(), '7');
  close();
  assert.equal(board.isOpen('new\u0000a'), true);
  closeB();
  assert.equal(board.isOpen('new\u0000a'), false);
});

test('the last panel that closes after the new name still shows the dice that are in the air', () => {
  const board = new Board<Total>();
  const a = panel();
  const close = board.open('old\u0000a', a.view, () => ({ total: 1 }));
  board.rename('old\u0000', 'new\u0000');
  board.roll('new\u0000a', () => ({ total: 7 }), ignore, () => undefined);
  close();
  assert.deepEqual([a.now(), board.state('new\u0000a')], ['7!', { total: 7 }]);
});

test('a roll on its way goes with the new name of the note', async () => {
  const board = new Board<Total>();
  const [a, b] = [panel(), panel()];
  const roll = later();
  const close = board.open('old\u0000a', a.view, () => ({ total: 1 }));
  board.roll('old\u0000a', roll.work, ignore);
  board.rename('old\u0000', 'new\u0000');
  close();
  board.open('new\u0000a', b.view, never);
  assert.equal(b.now(), '…');
  await roll.end({ total: 7 });
  assert.deepEqual([b.now(), board.state('new\u0000a')], ['7!', { total: 7 }]);
});
