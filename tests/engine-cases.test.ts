import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { DiceError } from '../src/dice/errors.ts';
import { rollFormula } from '../src/dice/evaluate.ts';
import type { Highlight } from '../src/dice/types.ts';
import { setLocale, t } from '../src/i18n.ts';

setLocale('en');

/**
 * The cases of the spec (docs/plans/engine-cases.json), by group. Each task of
 * the new engine turns on more groups here; the harness already reads every
 * field of a case, so a later task only widens `GROUPS`.
 */
const GROUPS = [
  'aritmética',
  'dados',
  'explosão',
  'rerrolagem',
  'manter e descartar',
  'sucessos e falhas',
  'críticos de exibição',
  'iguais e ordem',
  'rótulos',
  'texto livre',
];

interface Case {
  group: string;
  formula: string;
  /** The dice that come out, in order: `[faces, value, value, ...]`; "F" is a Fate die. */
  dice?: [number | 'F', ...number[]][];
  value?: number;
  list?: number[];
  breakdown?: string;
  highlight?: Highlight;
  itemHighlights?: Highlight[];
  labels?: string[];
  notes?: string[];
  average?: boolean;
  names?: boolean;
  /** Every draw gives 0: the smallest face. */
  ones?: boolean;
  error?: string;
  vars?: Record<string, string | number>;
}

const file = JSON.parse(fs.readFileSync(new URL('../docs/plans/engine-cases.json', import.meta.url), 'utf8')) as {
  names: Record<string, string | number>;
  cases: Case[];
};

const message = (key: string, vars?: Record<string, string | number>): string => t(key as never, vars as never);

/** The text of an expected error: a `vars.message` that is a key is translated too. */
function expectedError(key: string, vars: Record<string, string | number> = {}): string {
  const filled = { ...vars };
  if (typeof filled.message === 'string' && filled.message.startsWith('error.')) filled.message = message(filled.message);
  return message(key, filled);
}

/**
 * The random source of a case: one draw for each value of `dice`. For a die of
 * `n` faces, the face `v` comes from `(v - 0.5) / n`; for a Fate die, from
 * `(v + 1.5) / 3`. It fails when a draw is missing and counts the ones left.
 */
function scripted(c: Case): { random: () => number; left: () => number } {
  const queue: number[] = [];
  for (const [faces, ...values] of c.dice ?? []) {
    for (const v of values) queue.push(faces === 'F' ? (v + 1.5) / 3 : (v - 0.5) / faces);
  }
  // A formula that fails because of a limit draws until it stops; its draws are not scripted.
  const free = c.ones === true || (c.error !== undefined && c.dice === undefined);
  let next = 0;
  return {
    random: () => {
      if (free) return 0;
      if (next >= queue.length) throw new Error(`the formula asked for draw ${next + 1} and the case has only ${queue.length}`);
      return queue[next++];
    },
    left: () => (free ? 0 : queue.length - next),
  };
}

const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9;

function check(c: Case): void {
  const { random, left } = scripted(c);
  const names = c.names ? file.names : {};
  const request = { average: c.average, random, resolve: (name: string) => names[name] };
  const where = `${c.group}: ${c.formula}`;

  let failure: string | null = null;
  let outcome: ReturnType<typeof rollFormula> | null = null;
  try {
    outcome = rollFormula(c.formula, request);
  } catch (e) {
    if (!(e instanceof DiceError)) throw new Error(`${where}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
    failure = e.message;
  }

  if (c.error !== undefined) {
    assert.equal(failure, expectedError(c.error, c.vars), `${where}: wrong error`);
    assert.equal(outcome, null, `${where}: it should fail`);
  } else {
    assert.equal(failure, null, `${where}: failed with "${failure}"`);
  }
  assert.equal(left(), 0, `${where}: ${left()} scripted dice were not used`);
  if (c.error !== undefined || outcome === null) return;

  const expected = c.list ?? (c.value === undefined ? [] : [c.value]);
  const actual =
    outcome.value.kind === 'list'
      ? outcome.value.items.map((item) => (item.value.kind === 'number' ? item.value.value : NaN))
      : outcome.value.kind === 'number'
        ? [outcome.value.value]
        : [NaN];
  assert.equal(outcome.value.kind === 'list', c.list !== undefined, `${where}: ${c.list ? 'it should be a list' : 'it should be a single value'}`);
  assert.equal(actual.length, expected.length, `${where}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  actual.forEach((value, i) => assert.ok(close(value, expected[i]), `${where}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`));

  if (c.breakdown !== undefined) assert.equal(outcome.breakdown, c.breakdown, `${where}: wrong breakdown`);
  if (c.highlight !== undefined) assert.equal(outcome.highlight, c.highlight, `${where}: wrong highlight`);
  assert.deepEqual(outcome.notes, c.notes ?? [], `${where}: wrong notes`);
  assert.equal(outcome.average, c.average === true, `${where}: wrong average flag`);

  const items = outcome.value.kind === 'list' ? outcome.value.items : null;
  const highlights = items ? items.map((item) => item.highlight) : [outcome.highlight];
  assert.deepEqual(highlights, c.itemHighlights ?? highlights.map(() => c.highlight ?? null), `${where}: wrong highlight of the items`);
  const labels = items ? items.map((item) => item.label) : [];
  assert.deepEqual(labels, c.labels ?? labels.map(() => undefined), `${where}: wrong labels`);
}

const selected = file.cases.filter((c) => GROUPS.includes(c.group));

test('the groups turned on have cases', () => {
  assert.ok(selected.length > 100);
  for (const group of GROUPS) assert.ok(selected.some((c) => c.group === group), `no case in the group ${group}`);
});

for (const c of selected) {
  test(`${c.group}: ${c.formula}${c.error ? ` fails with ${c.error}` : ''}`, () => check(c));
}

// Distribution: every face comes up about the same number of times.

test('the faces of 1d6 come up evenly in 60,000 rolls', () => {
  const seen = new Map<number, number>();
  for (let i = 0; i < 60_000; i++) {
    const { value } = rollFormula('1d6', { random: Math.random });
    assert.equal(value.kind, 'number');
    if (value.kind === 'number') seen.set(value.value, (seen.get(value.value) ?? 0) + 1);
  }
  assert.deepEqual([...seen.keys()].sort(), [1, 2, 3, 4, 5, 6]);
  for (const [face, times] of seen) assert.ok(times >= 9500 && times <= 10_500, `the face ${face} came up ${times} times`);
});

test('the faces of 1dF come up evenly in 60,000 rolls', () => {
  const seen = new Map<number, number>();
  for (let i = 0; i < 60_000; i++) {
    const { value } = rollFormula('1dF', { random: Math.random });
    assert.equal(value.kind, 'number');
    if (value.kind === 'number') seen.set(value.value, (seen.get(value.value) ?? 0) + 1);
  }
  assert.deepEqual([...seen.keys()].sort(), [-1, 0, 1]);
  for (const [face, times] of seen) assert.ok(times >= 19_300 && times <= 20_700, `the face ${face} came up ${times} times`);
});

// Details the cases do not reach

test('a total of -0 is shown as 0', () => {
  const { value } = rollFormula('-0');
  assert.ok(value.kind === 'number' && Object.is(value.value, 0));
});

test('the limit of dice also holds for an average and for a calculated quantity', () => {
  const tooMany = t('error.tooManyDice', { max: 10_000 });
  assert.throws(() => rollFormula('10001d6', { average: true }), { message: tooMany });
  assert.throws(() => rollFormula('(5000*3)d6', { random: () => 0 }), { message: tooMany });
  assert.doesNotThrow(() => rollFormula('10000d6', { random: () => 0 }));
});

test('the target of a success is rolled after the dice, once for the written die', () => {
  // 5d6>(1d6): the five dice come first, then the target die (4), which every die is compared with.
  const random = ((values: number[]) => () => values.shift() ?? NaN)([2.5 / 6, 1.5 / 6, 4.5 / 6, 3.5 / 6, 3.5 / 6, 3.5 / 6]);
  const { value, breakdown } = rollFormula('5d6>(1d6)', { random });
  assert.equal(breakdown, '[3, 2, 5*, 4*, 4*]');
  assert.deepEqual(value, { kind: 'number', value: 3 });
});
