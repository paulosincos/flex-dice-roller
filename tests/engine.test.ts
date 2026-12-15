/**
 * Which engine reads a formula: the pure choice (`src/engine.ts`), the facade
 * that runs it, and the link between the two when a saved formula of one is
 * used by name in the other (D14).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { check, roll } from '../src/dice/index.ts';
import type { Engine, Outcome, Resolved, RollRequest } from '../src/dice/index.ts';
import { createRegistry } from '../src/dice/functions/registry.ts';
import { effectiveEngine, escapeInTable, flagFor, formulaProblem, insertRollCode, splitFormula } from '../src/engine.ts';
import { setLocale, t } from '../src/i18n.ts';
import { faces, script } from './helpers.ts';

setLocale('en');

// The choice of engine

test('the flag wins over the Legacy mode, and without a flag the setting decides', () => {
  assert.equal(effectiveEngine('legacy', false), 'legacy');
  assert.equal(effectiveEngine('legacy', true), 'legacy');
  assert.equal(effectiveEngine('roll20', true), 'roll20');
  assert.equal(effectiveEngine('roll20', false), 'roll20');
  assert.equal(effectiveEngine(null, false), 'roll20');
  assert.equal(effectiveEngine(null, true), 'legacy');
});

test('the flag is only written when the setting alone would read the formula differently', () => {
  assert.equal(flagFor('legacy', false), '|legacy');
  assert.equal(flagFor('legacy', true), '|legacy');
  assert.equal(flagFor('roll20', true), '|nolegacy');
  assert.equal(flagFor('roll20', false), '');
});

test('splitFormula takes the engine flag off the end', () => {
  assert.deepEqual(splitFormula('2d6|legacy'), { formula: '2d6', flag: 'legacy' });
  assert.deepEqual(splitFormula('2d6 | LEGACY'), { formula: '2d6', flag: 'legacy' });
  assert.deepEqual(splitFormula('2d6\\|legacy'), { formula: '2d6', flag: 'legacy' });
  assert.deepEqual(splitFormula('2d6|nolegacy'), { formula: '2d6', flag: 'roll20' });
  assert.deepEqual(splitFormula('  2d6+3  '), { formula: '2d6+3', flag: null });
  assert.deepEqual(splitFormula('2d6'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|'), { formula: '2d6', flag: null });
  assert.deepEqual(splitFormula('2d6|legacy|'), { formula: '2d6', flag: 'legacy' });
  assert.deepEqual(splitFormula('2d6|legacy|legacy'), { formula: '2d6', flag: 'legacy' });
});

test('splitFormula refuses an empty formula, another flag and the two engines together', () => {
  assert.deepEqual(splitFormula('|legacy'), { error: t('error.empty') });
  assert.deepEqual(splitFormula(''), { error: t('error.empty') });
  assert.deepEqual(splitFormula('  | nolegacy'), { error: t('error.empty') });
  assert.deepEqual(splitFormula('2d6|avg'), { error: t('error.flagsHere', { flag: 'avg' }) });
  assert.deepEqual(splitFormula('2d6|legacy|form'), { error: t('error.flagsHere', { flag: 'form' }) });
  assert.deepEqual(splitFormula('2d6|legacy|nolegacy'), { error: t('error.bothEngines') });
  assert.deepEqual(splitFormula('2d6|nolegacy|LEGACY'), { error: t('error.bothEngines') });
});

test('formulaProblem checks a typed or saved formula with the engine its flag or the setting picks', () => {
  assert.equal(formulaProblem('2d6+3', false), null);
  assert.equal(formulaProblem('1d6!|legacy', false), null);
  // Without a flag the setting decides: `3d` only reads in the legacy engine, and a function only in the new one.
  assert.equal(formulaProblem('3d', true), null);
  assert.notEqual(formulaProblem('3d', false), null);
  assert.equal(formulaProblem('3d|legacy', false), null);
  assert.notEqual(formulaProblem('3d|nolegacy', true), null);
  assert.equal(formulaProblem('floor(2d6/2)', false), null);
  assert.notEqual(formulaProblem('floor(2d6/2)', true), null);
  assert.equal(formulaProblem('floor(2d6/2)|nolegacy', true), null);
  // Flags that are not about the engine, both engines at once, and nothing at all.
  assert.equal(formulaProblem('2d6|avg', false), t('error.flagsHere', { flag: 'avg' }));
  assert.equal(formulaProblem('2d6|legacy|nolegacy', false), t('error.bothEngines'));
  assert.equal(formulaProblem('  ', false), t('error.empty'));
  assert.equal(formulaProblem('|legacy', false), t('error.empty'));
});

test('insertRollCode writes the flag only when needed, and \\| inside a table', () => {
  const note = ['Text', '', 'Name | Roll', '--- | ---', 'Axe | x'];
  assert.equal(insertRollCode('2d6', 'roll20', false, note, 0), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'roll20', true, note, 0), '`dice: 2d6|nolegacy`');
  assert.equal(insertRollCode('2d6', 'legacy', false, note, 0), '`dice: 2d6|legacy`');
  assert.equal(insertRollCode('2d6', 'legacy', true, note, 0), '`dice: 2d6|legacy`');
  assert.equal(insertRollCode('2d6', 'roll20', false, note, 4), '`dice: 2d6`');
  assert.equal(insertRollCode('2d6', 'legacy', false, note, 4), '`dice: 2d6\\|legacy`');
  assert.equal(insertRollCode('2d6', 'roll20', true, note, 2), '`dice: 2d6\\|nolegacy`');
  assert.equal(insertRollCode('1d20 Iniciativa', 'legacy', false, note, 1), '`dice: 1d20 Iniciativa|legacy`');
});

test('escapeInTable escapes the pipes of code inside a table, and only there', () => {
  const table = ['Name | Roll', '--- | ---', 'Axe | `dice: 1d6|legacy`', 'Bow | `dice: 1d8`', '', 'Out | here'];
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 2), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 0), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 1), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d8', table, 3), 'dice: 1d8');
  // After the blank line, and a line of a note without table.
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 5), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', ['Text', 'dice: 1d6|legacy'], 1), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', ['a | b', 'not a separator', 'c | d'], 2), 'dice: 1d6|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy', table, 99), 'dice: 1d6|legacy');
});

test('escapeInTable does not double a backslash that is already there', () => {
  const table = ['| A | B |', '|---|---|', '| x | y |'];
  assert.equal(escapeInTable('dice: 1d6\\|legacy', table, 2), 'dice: 1d6\\|legacy');
  assert.equal(escapeInTable('dice: 1d6|legacy|avg', table, 2), 'dice: 1d6\\|legacy\\|avg');
  assert.equal(escapeInTable('dice: 1d6\\|legacy|avg', table, 2), 'dice: 1d6\\|legacy\\|avg');
  assert.equal(escapeInTable('dice: 1d6', table, 2), 'dice: 1d6');
  // Alignment colons in the separator are still a separator.
  assert.equal(escapeInTable('a|b', ['| A | B |', '| :--- | ---: |', '| x | y |'], 2), 'a\\|b');
});

// The facade runs the engine it is given

const names = (saved: Record<string, string | number>) => {
  return (name: string): Resolved | undefined => {
    const found = Object.prototype.hasOwnProperty.call(saved, name) ? saved[name] : undefined;
    if (typeof found !== 'string') return found;
    const split = splitFormula(found);
    if ('error' in split) return { error: split.error };
    return { formula: split.formula, engine: effectiveEngine(split.flag, false) };
  };
};

const request = (engine: Engine, extra: Partial<RollRequest> = {}): RollRequest => ({ engine, ...extra });

function rolled(formula: string, req: RollRequest): Outcome {
  const result = roll(formula, req);
  assert.ok('outcome' in result, 'error' in result ? result.error : '');
  return result.outcome;
}

function failed(formula: string, req: RollRequest): string {
  const result = roll(formula, req);
  assert.ok('error' in result, `${formula} should fail`);
  return result.error;
}

const total = (outcome: Outcome): unknown => (outcome.value.kind === 'number' ? outcome.value.value : outcome.value);

test('a formula only the other engine reads gives the error of the chosen one, never a fallback', () => {
  // `3d` is a die of 100 faces in the legacy engine only; `repeat(...)` and `**` belong to the new one.
  assert.ok('outcome' in roll('3d', request('legacy', { random: () => 0 })));
  assert.ok('error' in roll('3d', request('roll20')));
  assert.ok('error' in roll('repeat(2, 1d6)', request('legacy')));
  assert.ok('outcome' in roll('repeat(2, 1d6)', request('roll20')));
  assert.ok('error' in check('3d', request('roll20')));
  assert.ok('ok' in check('3d', request('legacy')));
  assert.ok('error' in check('2**3d6x', request('legacy')));
});

test('the new engine suggests |legacy when the legacy one reads a formula with dice', () => {
  const hint = ` ${t('error.tryLegacy')}`;
  const plain = check('3d', request('roll20'));
  assert.ok('error' in plain && plain.error.endsWith(hint) && plain.error.length > hint.length);
  const rolling = roll('3d', request('roll20'));
  assert.ok('error' in rolling && rolling.error.endsWith(hint));
  assert.deepEqual(check('3d', request('roll20')), roll('3d', request('roll20')));
});

test('there is no hint when the legacy engine cannot read it, or the formula has no dice, or the legacy engine failed', () => {
  const hint = t('error.tryLegacy');
  // Neither reads it.
  const both = roll('2d', request('roll20'));
  assert.ok('error' in both && both.error.endsWith(hint), 'the legacy engine reads 2d');
  const neither = check('2d6+', request('roll20'));
  assert.ok('error' in neither && !neither.error.includes(hint));
  // The legacy engine reads 2^3, but it has no dice.
  const power = check('2^3', request('roll20'));
  assert.ok('error' in power && !power.error.includes(hint));
  // A formula the legacy engine does not read gets no hint, as the other engine never has one.
  const legacy = check('repeat(2, 1d6)', request('legacy'));
  assert.ok('error' in legacy && !legacy.error.includes(hint));
  // A dice term deep in the tree counts.
  const deep = check('(2+3d)*2', request('roll20'));
  assert.ok('error' in deep && deep.error.endsWith(hint));
});

test('a saved formula used by name never gets the hint, and a runtime error neither', () => {
  const hint = t('error.tryLegacy');
  const saved = names({ ruim: '3d|nolegacy' });
  const error = failed('ruim', request('roll20', { resolve: saved }));
  assert.equal(error, t('error.savedFormula', { name: 'ruim', message: (check('3d', request('roll20')) as { error: string }).error.slice(0, -hint.length - 1) }));
  assert.ok(!error.includes(hint));
  assert.ok(!failed('1/0', request('roll20')).includes(hint));
});

test('check gives where the formula ends in the new engine, and its length in the legacy one', () => {
  assert.deepEqual(check('1d20 Iniciativa', request('roll20')), { ok: true, end: 4 });
  assert.deepEqual(check('2d6+3', request('roll20')), { ok: true, end: 5 });
  assert.deepEqual(check('2d6+3', request('legacy')), { ok: true, end: 5 });
});

test('the request carries the functions of the new engine', () => {
  const none = createRegistry([]);
  assert.ok('error' in check('max(1, 2)', request('roll20', { functions: none })));
  assert.ok('ok' in check('max(1, 2)', request('roll20')));
  assert.ok('error' in roll('max(1, 2)', request('roll20', { functions: none })));
});

test('the legacy engine still gives the same outcome through the facade', () => {
  const outcome = rolled('2d6+3', request('legacy', { random: script(faces(6, 3, 4)) }));
  assert.deepEqual(outcome.value, { kind: 'number', value: 10 });
  assert.equal(outcome.breakdown, '[3, 4]+3');
  assert.equal(outcome.highlight, null);
  assert.equal(rolled('1d20', request('legacy', { random: script(faces(20, 20)) })).highlight, 'max');
  assert.equal(rolled('1d20', request('legacy', { random: script(faces(20, 1)) })).highlight, 'min');
});

test('an { error } from resolve is a saved formula error in both engines', () => {
  const resolve = (name: string): Resolved | undefined => (name === 'ruim' ? { error: 'Nope.' } : undefined);
  const expected = t('error.savedFormula', { name: 'ruim', message: 'Nope.' });
  assert.equal(failed('ruim+1', request('roll20', { resolve })), expected);
  assert.equal(failed('ruim+1', request('legacy', { resolve })), expected);
});

// Names between engines: the table of the design

const saved = {
  velho: '1d6!|legacy',
  soma: '1d6+1|legacy',
  novo: '{2d6}kh1|nolegacy',
  lista: 'repeat(2, 1d6)|nolegacy',
  a: 'b|legacy',
  b: 'a|nolegacy',
};

test('new → legacy: velho+1 keeps the explosion mark and the sum', () => {
  const outcome = rolled('velho+1', request('roll20', { resolve: names(saved), random: script(faces(6, 6, 4)) }));
  assert.equal(total(outcome), 11);
  assert.equal(outcome.breakdown, '[6!, 4]+1');
  assert.equal(outcome.highlight, null);
});

test('new → legacy: a calculation goes in parentheses unless it stands alone', () => {
  const resolve = names(saved);
  const doubled = rolled('soma*2', request('roll20', { resolve, random: script(faces(6, 3)) }));
  assert.equal(total(doubled), 8);
  assert.equal(doubled.breakdown, '([3]+1)*2');
  const alone = rolled('soma', request('roll20', { resolve, random: script(faces(6, 3)) }));
  assert.equal(total(alone), 4);
  assert.equal(alone.breakdown, '[3]+1');
  assert.equal(rolled('-soma', request('roll20', { resolve, random: script(faces(6, 3)) })).breakdown, '-([3]+1)');
});

test('new → legacy: the legacy value has no dice of its own, so wild cannot find the natural face', () => {
  const error = failed('wild(velho, 1d6!)', request('roll20', { resolve: names(saved), random: script(faces(6, 5, 2, 3, 4)) }));
  assert.equal(error, t('error.needsDice', { name: 'wild' }));
});

test('new → legacy: the highlight of the legacy roll enters like the one of a function, and the notes join the roll', () => {
  const resolve = names({ vinte: '1d20|legacy', stunt: '1dS|legacy' });
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 20)) })).highlight, 'max');
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 1)) })).highlight, 'min');
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 7)) })).highlight, null);
  // Without a highlight of its own, the other dice of the formula keep theirs.
  assert.equal(rolled('soma+1d20', request('roll20', { resolve: names(saved), random: script(faces(6, 3), faces(20, 20)) })).highlight, 'max');
  const stunt = rolled('stunt+1', request('roll20', { resolve, random: script(faces(6, 4, 2, 4)) }));
  assert.deepEqual(stunt.notes, [t('result.stuntPoints', { points: 4 })]);
  assert.equal(total(stunt), 11);
});

test('new → legacy: the average and the errors of the legacy engine pass through', () => {
  const resolve = names({ ...saved, zero: '1/0|legacy', rotto: '1d|legacy', nada: '3x|legacy' });
  assert.equal(total(rolled('soma', request('roll20', { resolve, average: true }))), 4.5);
  assert.equal(failed('zero', request('roll20', { resolve })), t('error.divZero'));
  assert.ok(failed('nada', request('roll20', { resolve })).startsWith(t('error.savedFormula', { name: 'nada', message: '' })));
});

test('legacy → new: a saved formula of the new engine comes back as a number', () => {
  const outcome = rolled('novo+1', request('legacy', { resolve: names(saved), random: script(faces(6, 2, 5)) }));
  assert.equal(total(outcome), 6);
  assert.equal(outcome.breakdown, '5+1');
});

test('legacy → new: a list or a text is not a number, and the errors are readable', () => {
  const resolve = names({ ...saved, quebra: '2d|nolegacy', zero: '1/0|nolegacy' });
  assert.equal(failed('lista+1', request('legacy', { resolve, random: script(faces(6, 2, 5)) })), t('error.notNumber'));
  assert.ok(failed('quebra+1', request('legacy', { resolve })).startsWith(t('error.savedFormula', { name: 'quebra', message: '' })));
  assert.equal(failed('zero+1', request('legacy', { resolve })), t('error.divZero'));
});

test('new → new: a saved formula can give a list, and a number pairs with every result', () => {
  const resolve = names(saved);
  const outcome = rolled('lista', request('roll20', { resolve, random: script(faces(6, 2, 5)) }));
  assert.equal(outcome.value.kind, 'list');
  // A list with a number is fine: the number pairs with every result.
  const plus = rolled('lista+1', request('roll20', { resolve, random: script(faces(6, 2, 5)) }));
  assert.deepEqual(plus.value.kind === 'list' ? plus.value.items.map((i) => i.value) : [], [
    { kind: 'number', value: 3 },
    { kind: 'number', value: 6 },
  ]);
});

test('the cycle a → b → a, across the engines, stops with a self reference', () => {
  const resolve = names(saved);
  const selfRef = (error: string) => error === t('error.selfRef', { name: 'a' }) || error === t('error.selfRef', { name: 'b' });
  for (const engine of ['roll20', 'legacy'] as const) {
    for (const name of ['a', 'b']) assert.ok(selfRef(failed(name, request(engine, { resolve }))), `${name} from ${engine}`);
  }
});

// The depth is shared: every name and every passage counts

/** n1 … n11, alternating the engines; the last one is the number 5. */
function chain(first: Engine): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 1; i <= 11; i++) {
    const engine: Engine = (i % 2 === 1) === (first === 'legacy') ? 'legacy' : 'roll20';
    out[`n${i}`] = `${i === 11 ? '5' : `n${i + 1}`}|${engine === 'legacy' ? 'legacy' : 'nolegacy'}`;
  }
  return out;
}

test('ten names across the two engines are fine, and the eleventh is a self reference', () => {
  const resolve = names(chain('legacy'));
  assert.equal(total(rolled('n2', request('roll20', { resolve }))), 5);
  assert.equal(failed('n1', request('roll20', { resolve })), t('error.selfRef', { name: 'n11' }));
  assert.equal(total(rolled('n3', request('roll20', { resolve }))), 5);
});

test('the same chain from the legacy engine counts each passage', () => {
  const resolve = names(chain('legacy'));
  // n2 is a name of the new engine; n11 is a name of the legacy one.
  assert.equal(total(rolled('n1', request('legacy', { resolve }))), 5);
  // n11 calls n1 again: a loop through both engines.
  const loop = failed('n1', request('legacy', { resolve: names({ ...chain('legacy'), n11: 'n1|legacy' }) }));
  assert.equal(loop, t('error.selfRef', { name: loop.match(/n\d+/)?.[0] ?? '' }));
});

// The dice of both engines count toward the same limit

const always = (value: number) => () => value;

test('the limit of dice adds up the dice of the two engines', () => {
  const resolve = names({ legado: '5000d6|legacy', novo: '5000d6|nolegacy' });
  // 4999 dice, the name (1) and 5000 dice of the other engine: exactly 10,000.
  assert.equal(total(rolled('4999d1+legado', request('roll20', { resolve, random: always(0) }))), 4999 + 5000);
  assert.equal(failed('5000d6+legado', request('roll20', { resolve, random: always(0) })), t('error.tooManyDice', { max: 10_000 }));
  assert.equal(total(rolled('4999d1+novo', request('legacy', { resolve, random: always(0) }))), 4999 + 5000);
  assert.equal(failed('5000d6+novo', request('legacy', { resolve, random: always(0) })), t('error.tooManyDice', { max: 10_000 }));
  // Each alone is within the limit.
  assert.equal(total(rolled('legado', request('roll20', { resolve, random: always(0) }))), 5000);
  assert.equal(total(rolled('novo', request('legacy', { resolve, random: always(0) }))), 5000);
});

test('the dice of the legacy engine are counted as it draws them, explosions included', () => {
  const resolve = names({ explode: '1d6!|legacy' });
  // The name (1), one die and its explosion: 3 draws.
  const sixes = always(0.99);
  assert.equal(total(rolled('9997d1+explode', request('roll20', { resolve, random: sixes }))), 9997 + 12);
  assert.equal(failed('9998d1+explode', request('roll20', { resolve, random: sixes })), t('error.tooManyDice', { max: 10_000 }));
});

test('two saved formulas that call each other across engines also stop at the limit of dice', () => {
  // Each name counts as a die, so a long chain of names cannot loop forever even when the depth is not what stops it.
  const resolve = names({ muitos: '4000d6+muitos2|nolegacy', muitos2: '4000d6+muitos3|legacy', muitos3: '4000d6|nolegacy' });
  assert.equal(failed('muitos', request('roll20', { resolve, random: always(0) })), t('error.tooManyDice', { max: 10_000 }));
});
