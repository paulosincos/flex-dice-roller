/**
 * Which engine reads a formula: the pure choice (`src/engine.ts`), the facade
 * that runs it, and the link between the two when a saved formula of one is
 * used by name in the other.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { check, roll } from '../src/dice/index.ts';
import type { Engine, Outcome, Resolved, RollRequest } from '../src/dice/index.ts';
import { createRegistry } from '../src/dice/functions/registry.ts';
import { effectiveEngine, escapeInTable, flagFor, formulaProblem, insertRollCode, splitFormula } from '../src/engine.ts';
import { setLocale, t } from '../src/i18n.ts';
import { english, faces, script } from './helpers.ts';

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
  assert.ok('outcome' in result, 'error' in result ? result.error.text : '');
  return result.outcome;
}

function failed(formula: string, req: RollRequest): string {
  const result = roll(formula, req);
  assert.ok('error' in result, `${formula} should fail`);
  return result.error.text;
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

test('the new engine suggests the legacy one when it reads a formula with dice', () => {
  const plain = check('3d', request('roll20'));
  assert.ok('error' in plain && plain.otherEngine === 'legacy' && plain.error.text.length > 0);
  // The message is only the failure: the suggestion is a field, never part of the text.
  assert.ok(!plain.error.text.includes('legacy'));
  const rolling = roll('3d', request('roll20'));
  assert.ok('error' in rolling && rolling.otherEngine === 'legacy');
  assert.deepEqual(check('3d', request('roll20')), roll('3d', request('roll20')));
});

test('there is no suggestion when the other engine cannot read it, or the formula has no dice or function', () => {
  const both = roll('2d', request('roll20'));
  assert.ok('error' in both && both.otherEngine === 'legacy', 'the legacy engine reads 2d');
  // Neither reads it.
  const neither = check('2d6+', request('roll20'));
  assert.ok('error' in neither && !('otherEngine' in neither));
  // The legacy engine reads 2^3, but it has no dice.
  const power = check('2^3', request('roll20'));
  assert.ok('error' in power && !('otherEngine' in power));
  // A dice term deep in the tree counts.
  const deep = check('(2+3d)*2', request('roll20'));
  assert.ok('error' in deep && deep.otherEngine === 'legacy');
});

test('the legacy engine suggests the Roll20 one when it reads a formula with a die or a function', () => {
  // A function, and a die inside a group: only the Roll20 engine reads them.
  const call = check('repeat(2, 1d6)', request('legacy'));
  assert.ok('error' in call && call.otherEngine === 'roll20');
  const group = roll('{1d6, 1d8}kh1', request('legacy'));
  assert.ok('error' in group && group.otherEngine === 'roll20');
  // A formula neither engine reads has no suggestion.
  const neither = check('2d6+', request('legacy'));
  assert.ok('error' in neither && !('otherEngine' in neither));
});

test('a saved formula used by name never gets the suggestion, and a runtime error neither', () => {
  const saved = names({ ruim: '3d|nolegacy' });
  const result = roll('ruim', request('roll20', { resolve: saved }));
  assert.ok('error' in result && !('otherEngine' in result));
  assert.equal(result.error.text, english('error.savedFormula', { name: 'ruim', message: (check('3d', request('roll20')) as { error: { text: string } }).error.text }));
  const runtime = roll('1/0', request('roll20'));
  assert.ok('error' in runtime && !('otherEngine' in runtime));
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
  const expected = english('error.savedFormula', { name: 'ruim', message: 'Nope.' });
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
  // The one tree and the one evaluator: the exploded 6 is a natural maximum, so the highlight is on.
  assert.equal(outcome.highlight, 'max');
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

test('new → legacy: the legacy value has dice of its own, so wild finds the natural face', () => {
  const outcome = rolled('wild(velho, 1d6!)', request('roll20', { resolve: names(saved), random: script(faces(6, 5, 2, 3, 4)) }));
  assert.equal(total(outcome), 5);
  assert.equal(outcome.breakdown, 'wild([5], [2d])');
});

test('new → legacy: the highlight of the legacy roll enters like the one of a function, and the notes join the roll', () => {
  const resolve = names({ vinte: '1d20|legacy', stunt: '1dS|legacy' });
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 20)) })).highlight, 'max');
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 1)) })).highlight, 'min');
  assert.equal(rolled('vinte+1', request('roll20', { resolve, random: script(faces(20, 7)) })).highlight, null);
  // Without a highlight of its own, the other dice of the formula keep theirs.
  assert.equal(rolled('soma+1d20', request('roll20', { resolve: names(saved), random: script(faces(6, 3), faces(20, 20)) })).highlight, 'max');
  const stunt = rolled('stunt+1', request('roll20', { resolve, random: script(faces(6, 4, 2, 4)) }));
  assert.deepEqual(stunt.notes.map((note) => note.text), [english('result.stuntPoints', { points: 4 })]);
  assert.equal(total(stunt), 11);
});

test('new → legacy: the average and the errors of the legacy engine pass through', () => {
  const resolve = names({ ...saved, zero: '1/0|legacy', rotto: '1d|legacy', nada: '3x|legacy' });
  assert.equal(total(rolled('soma', request('roll20', { resolve, average: true }))), 4.5);
  assert.equal(failed('zero', request('roll20', { resolve })), english('error.divZero'));
  assert.ok(failed('nada', request('roll20', { resolve })).startsWith(english('error.savedFormula', { name: 'nada', message: '' })));
});

test('legacy → new: a saved formula of the new engine comes back as a number', () => {
  const outcome = rolled('novo+1', request('legacy', { resolve: names(saved), random: script(faces(6, 2, 5)) }));
  assert.equal(total(outcome), 6);
  assert.equal(outcome.breakdown, '({[2d, 5]})+1');
});

test('legacy → new: a list or a text is not a number, and the errors are readable', () => {
  const resolve = names({ ...saved, quebra: '2d|nolegacy', zero: '1/0|nolegacy' });
  // A list now pairs with the number, as it does in the Roll20 engine.
  const list = rolled('lista+1', request('legacy', { resolve, random: script(faces(6, 2, 5)) }));
  assert.deepEqual(list.value.kind === 'list' ? list.value.items.map((i) => i.value) : [], [
    { kind: 'number', value: 3 },
    { kind: 'number', value: 6 },
  ]);
  assert.ok(failed('quebra+1', request('legacy', { resolve })).startsWith(english('error.savedFormula', { name: 'quebra', message: '' })));
  assert.equal(failed('zero+1', request('legacy', { resolve })), english('error.divZero'));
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
  const selfRef = (error: string) => error === english('error.selfRef', { name: 'a' }) || error === english('error.selfRef', { name: 'b' });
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
  assert.equal(failed('n1', request('roll20', { resolve })), english('error.selfRef', { name: 'n11' }));
  assert.equal(total(rolled('n3', request('roll20', { resolve }))), 5);
});

test('the same chain from the legacy engine counts each passage', () => {
  const resolve = names(chain('legacy'));
  // n11 is the eleventh passage: it is a self reference, as it is from the Roll20 engine.
  assert.equal(failed('n1', request('legacy', { resolve })), english('error.selfRef', { name: 'n11' }));
  assert.equal(total(rolled('n2', request('legacy', { resolve }))), 5);
  // n11 calls n1 again: a loop through both engines.
  const loop = failed('n1', request('legacy', { resolve: names({ ...chain('legacy'), n11: 'n1|legacy' }) }));
  assert.equal(loop, english('error.selfRef', { name: loop.match(/n\d+/)?.[0] ?? '' }));
});

// The dice of both engines count toward the same limit

const always = (value: number) => () => value;

test('the limit of dice adds up the dice of the two engines', () => {
  const resolve = names({ legado: '5000d6|legacy', novo: '5000d6|nolegacy' });
  // 4999 dice, the name (1) and 5000 dice of the other engine: exactly 10,000.
  assert.equal(total(rolled('4999d1+legado', request('roll20', { resolve, random: always(0) }))), 4999 + 5000);
  assert.equal(failed('5000d6+legado', request('roll20', { resolve, random: always(0) })), english('error.tooManyDice', { max: 10_000 }));
  assert.equal(total(rolled('4999d1+novo', request('legacy', { resolve, random: always(0) }))), 4999 + 5000);
  // The Dice Roller engine does not count the name as a die, so 5000 dice plus `novo` is exactly 10,000 and rolls; one more die is too many.
  assert.equal(total(rolled('5000d6+novo', request('legacy', { resolve, random: always(0) }))), 5000 + 5000);
  assert.equal(failed('5001d6+novo', request('legacy', { resolve, random: always(0) })), english('error.tooManyDice', { max: 10_000 }));
  // Each alone is within the limit.
  assert.equal(total(rolled('legado', request('roll20', { resolve, random: always(0) }))), 5000);
  assert.equal(total(rolled('novo', request('legacy', { resolve, random: always(0) }))), 5000);
});

test('the dice of the legacy engine are counted as it draws them, explosions included', () => {
  const resolve = names({ explode: '1d6!|legacy' });
  // The name (1), one die and its explosion: 3 draws.
  const sixes = always(0.99);
  assert.equal(total(rolled('9997d1+explode', request('roll20', { resolve, random: sixes }))), 9997 + 12);
  assert.equal(failed('9998d1+explode', request('roll20', { resolve, random: sixes })), english('error.tooManyDice', { max: 10_000 }));
});

test('two saved formulas that call each other across engines also stop at the limit of dice', () => {
  // Each name counts as a die, so a long chain of names cannot loop forever even when the depth is not what stops it.
  const resolve = names({ muitos: '4000d6+muitos2|nolegacy', muitos2: '4000d6+muitos3|legacy', muitos3: '4000d6|nolegacy' });
  assert.equal(failed('muitos', request('roll20', { resolve, random: always(0) })), english('error.tooManyDice', { max: 10_000 }));
});

// The Roll20 engine through the facade: what the first measurement of the tests found loose

const roll20 = (formula: string, random: () => number, extra: Partial<RollRequest> = {}): Outcome => rolled(formula, request('roll20', { random, ...extra }));
const oneNumber = (outcome: Outcome): { total: unknown; breakdown: string } => ({ total: total(outcome), breakdown: outcome.breakdown });

test('a target that starts with a point counts, and k and d alone work on one die', () => {
  const dice = () => script(faces(6, 4, 3, 1, 5));
  assert.deepEqual(oneNumber(roll20('3d6>.5', script(faces(6, 4, 3, 1)))), { total: 3, breakdown: '[4*, 3*, 1*]' });
  assert.deepEqual(oneNumber(roll20('4d6k', dice())), { total: 5, breakdown: '[4d, 3d, 1d, 5]' });
  assert.deepEqual(oneNumber(roll20('4d6d', dice())), { total: 12, breakdown: '[4, 3, 1d, 5]' });
  assert.deepEqual(oneNumber(roll20('4d6k', dice())), oneNumber(roll20('4d6kh1', dice())));
  assert.deepEqual(oneNumber(roll20('4d6d', dice())), oneNumber(roll20('4d6dl1', dice())));
});

test('the text after a separator stays out of the roll', () => {
  assert.deepEqual(oneNumber(roll20('1d6, ', script(faces(6, 4)))), { total: 4, breakdown: '[4],' });
});

test('the targets of a match and of a success roll in the order they were written, whichever comes first', () => {
  const dice = faces(6, 4, 4, 1, 5, 2);
  // The first target takes the 0.99 and the second the 0: a 1d4 of 4 and a 1d6 of 1, or the 1d6 of 6 and the 1d4 of 1.
  const match = oneNumber(roll20('5d6m2>(1d4)>(1d6)', script(dice, [0.99, 0])));
  assert.deepEqual(match, oneNumber(roll20('5d6m2>4>1', script(dice))));
  assert.notDeepEqual(match, oneNumber(roll20('5d6m2>1>6', script(dice))));
  const success = oneNumber(roll20('5d6>(1d6)m2>(1d4)', script(dice, [0.99, 0])));
  assert.deepEqual(success, oneNumber(roll20('5d6>6m2>1', script(dice))));
  assert.notDeepEqual(success, oneNumber(roll20('5d6>1m2>4', script(dice))));
});

test('a sum of two functions is mixed when one is at its highest and the other at its lowest', () => {
  const both = roll20('max(1d20)+max(1d20)', script(faces(20, 20, 1)));
  assert.equal(both.highlight, 'mixed');
  assert.equal(roll20('floor(1d20)+floor(1d20)', script(faces(20, 20, 1))).highlight, 'mixed');
  assert.equal(roll20('max(1d20)+max(1d20)', script(faces(20, 20, 20))).highlight, 'max');
  assert.equal(roll20('max(1d20)+max(1d20)', script(faces(20, 1, 1))).highlight, 'min');
  assert.equal(roll20('max(1d20)+max(1d20)', script(faces(20, 7, 1))).highlight, 'min');
  assert.equal(roll20('max(1d20)+max(1d20)', script(faces(20, 7, 8))).highlight, null);
});

test('a saved formula of the Roll20 engine keeps its parentheses in the breakdown unless it stands alone', () => {
  const resolve = names({ x: '2d6+1|nolegacy', fixo: '2+3|nolegacy', um: '1d6|nolegacy', neg: '-1d6|nolegacy' });
  const dice = () => script(faces(6, 3, 4));
  assert.deepEqual(oneNumber(roll20('x', dice(), { resolve })), { total: 8, breakdown: '[3, 4]+1' });
  assert.deepEqual(oneNumber(roll20('x*2', dice(), { resolve })), { total: 16, breakdown: '([3, 4]+1)*2' });
  assert.deepEqual(oneNumber(roll20('-x', dice(), { resolve })), { total: -8, breakdown: '-([3, 4]+1)' });
  assert.deepEqual(oneNumber(roll20('fixo*2', dice(), { resolve })), { total: 10, breakdown: '(2+3)*2' });
  assert.deepEqual(oneNumber(roll20('um*2', dice(), { resolve })), { total: 6, breakdown: '[3]*2' });
  assert.deepEqual(oneNumber(roll20('neg*2', dice(), { resolve })), { total: -6, breakdown: '(-[3])*2' });
});

test('a die with explosions inside each stays one item, with the highlight of its own faces', () => {
  const items = (formula: string, ...values: number[]) => {
    const outcome = roll20(formula, script(faces(6, ...values)));
    assert.ok(outcome.value.kind === 'list');
    return { breakdown: outcome.breakdown, items: outcome.value.items.map((i) => [i.value, i.highlight]) };
  };
  assert.deepEqual(items('each(3d6!)', 6, 2, 3, 1), {
    breakdown: 'each([6!, 2, 3, 1])',
    items: [[{ kind: 'number', value: 8 }, 'max'], [{ kind: 'number', value: 3 }, null], [{ kind: 'number', value: 1 }, 'min']],
  });
  assert.deepEqual(items('each(3d6!!)', 6, 2, 3, 1), {
    breakdown: 'each([8!, 3, 1])',
    items: [[{ kind: 'number', value: 8 }, null], [{ kind: 'number', value: 3 }, null], [{ kind: 'number', value: 1 }, 'min']],
  });
  assert.deepEqual(items('each(3d6!p)', 6, 2, 3, 1), {
    breakdown: 'each([6!, 1, 3, 1])',
    items: [[{ kind: 'number', value: 7 }, 'mixed'], [{ kind: 'number', value: 3 }, null], [{ kind: 'number', value: 1 }, 'min']],
  });
  assert.deepEqual(items('each(2d6!s)', 6, 2, 3, 1), {
    breakdown: 'each([2, 3, 6!])',
    items: [[{ kind: 'number', value: 8 }, 'max'], [{ kind: 'number', value: 3 }, null]],
  });
});

test('the highlight of two functions joins as a table: only a max, only a min, or both make it mixed', () => {
  const states = {
    none: ['floor(1d20)', faces(20, 10)],
    max: ['floor(1d20)', faces(20, 20)],
    min: ['floor(1d20)', faces(20, 1)],
    mixed: ['floor(2d20cs20cf1)', faces(20, 20, 1)],
  } as const;
  for (const [a, [fa, da]] of Object.entries(states)) {
    for (const [b, [fb, db]] of Object.entries(states)) {
      const high = a === 'max' || a === 'mixed' || b === 'max' || b === 'mixed';
      const low = a === 'min' || a === 'mixed' || b === 'min' || b === 'mixed';
      const expected = high && low ? 'mixed' : high ? 'max' : low ? 'min' : null;
      assert.equal(roll20(`${fa}+${fb}`, script(da, db)).highlight, expected, `${a} and ${b}`);
    }
  }
});

test('the items of a list keep the highlight a function gave them', () => {
  const highlights = (formula: string) => {
    const outcome = roll20(formula, script(faces(20, 20), faces(6, 3)));
    assert.ok(outcome.value.kind === 'list');
    return outcome.value.items.map((i) => i.highlight);
  };
  assert.deepEqual(highlights('each({max(1d20), 1d6})'), ['max', null]);
  assert.deepEqual(highlights('each({floor(1d20), 2})'), ['max', null]);
});

test('among equal dice the first written is kept first, dropped first and sorted first', () => {
  const same = (formula: string, ...values: number[]) => oneNumber(roll20(formula, script(faces(6, ...values)))).breakdown;
  assert.equal(same('4d6kh2', 3, 3, 3, 3), '[3, 3, 3d, 3d]');
  assert.equal(same('4d6kl2', 3, 3, 3, 3), '[3, 3, 3d, 3d]');
  assert.equal(same('4d6dh2', 3, 3, 3, 3), '[3d, 3d, 3, 3]');
  assert.equal(same('4d6dl2', 3, 3, 3, 3), '[3d, 3d, 3, 3]');
  assert.equal(same('4d6r1kh2', 3, 1, 3, 3, 3), '[3, 3r, 3d, 3d]');
  assert.equal(same('4d6r1dl2', 3, 1, 3, 3, 3), '[3d, 3rd, 3, 3]');
  assert.equal(same('4d6r1s', 3, 1, 3, 3, 3), '[3, 3r, 3, 3]');
  assert.equal(same('4d6r1sd', 3, 1, 3, 3, 3), '[3, 3r, 3, 3]');
});

test('the limit of dice is reached exactly at 10,000, and every saved formula used counts as one', () => {
  const resolve = names({ x: '1+1|nolegacy' });
  assert.equal(total(roll20('9999d1+x', () => 0, { resolve })), 9999 + 2);
  assert.equal(failed('10000d1+x', request('roll20', { resolve, random: () => 0 })), english('error.tooManyDice', { max: 10_000 }));
  assert.equal(total(roll20('10000d1', () => 0)), 10_000);
  assert.equal(failed('10001d1', request('roll20', { random: () => 0 })), english('error.tooManyDice', { max: 10_000 }));
});

test('the Dice Roller engine through the facade reads the fields of the note, and refuses an unknown name', () => {
  const resolve = names({ dex: 3, ataque: '1d20+5|legacy' });
  assert.equal(total(rolled('dex+1', request('legacy', { resolve }))), 4);
  assert.equal(total(rolled('ataque+dex', request('legacy', { resolve, random: script(faces(20, 7)) }))), 15);
  assert.equal(failed('nada', request('legacy', { resolve })), english('error.unknownName', { name: 'nada' }));
});

test('a saved formula that is already in parentheses does not get a second pair', () => {
  const resolve = names({ fixo: '(2+3)|nolegacy', um: '(1d6)|nolegacy', dois: '(1d6+1d6)|nolegacy' });
  assert.deepEqual(oneNumber(roll20('fixo*2', script(), { resolve })), { total: 10, breakdown: '(2+3)*2' });
  assert.deepEqual(oneNumber(roll20('um*2', script(faces(6, 3)), { resolve })), { total: 6, breakdown: '([3])*2' });
  assert.deepEqual(oneNumber(roll20('dois*2', script(faces(6, 3, 4)), { resolve })), { total: 14, breakdown: '([3]+[4])*2' });
});

test('a calculation function keeps the labels of the results it was given', () => {
  const labels = (formula: string) => {
    const outcome = roll20(formula, script(faces(20, 10), faces(6, 3, 4)));
    assert.ok(outcome.value.kind === 'list');
    return outcome.value.items.map((item) => [item.label, item.value]);
  };
  const expected = [
    ['Atk', { kind: 'number', value: 10 }],
    ['Dano', { kind: 'number', value: 7 }],
  ];
  assert.deepEqual(labels('floor(each({1d20[Atk], 2d6[Dano]}))'), expected);
  assert.deepEqual(labels('each({floor(1d20[Atk]), ceil(2d6[Dano])})'), expected);
});

test('k and d on a group without a number keep the highest and drop the lowest one', () => {
  const group = (suffix: string) => oneNumber(roll20(`{1d6, 1d8, 1d4}${suffix}`, script(faces(6, 4), faces(8, 7), faces(4, 2))));
  assert.deepEqual(group('k'), { total: 7, breakdown: '{[4d], [7], [2d]}' });
  assert.deepEqual(group('kh'), { total: 7, breakdown: '{[4d], [7], [2d]}' });
  assert.deepEqual(group('kl'), { total: 2, breakdown: '{[4d], [7d], [2]}' });
  assert.deepEqual(group('d'), { total: 11, breakdown: '{[4], [7], [2d]}' });
  assert.deepEqual(group('dl'), { total: 11, breakdown: '{[4], [7], [2d]}' });
  assert.deepEqual(group('dh'), { total: 6, breakdown: '{[4], [7d], [2]}' });
});

test('a saved calculation with a function in it still goes in parentheses', () => {
  const resolve = names({ a: 'max(1d6, 2)+1|nolegacy', b: '1+max(1d6, 2)|nolegacy', c: 'floor(1d6)+floor(1d6)|nolegacy' });
  assert.deepEqual(oneNumber(roll20('a*2', script(faces(6, 3)), { resolve })), { total: 8, breakdown: '(max([3], 2)+1)*2' });
  assert.deepEqual(oneNumber(roll20('b*2', script(faces(6, 3)), { resolve })), { total: 8, breakdown: '(1+max([3], 2))*2' });
  assert.deepEqual(oneNumber(roll20('c*2', script(faces(6, 3, 4)), { resolve })), { total: 14, breakdown: '(floor([3])+floor([4]))*2' });
  assert.deepEqual(oneNumber(roll20('a', script(faces(6, 3)), { resolve })), { total: 4, breakdown: 'max([3], 2)+1' });
});

test('a die of the Dice Roller engine that explodes in two steps stays one item inside each', () => {
  const resolve = names({ duas: '2d6!1!1|legacy' });
  // 6 and 2; the first `!` gives a 6; the second `!` gives a 6 to the first 6 and a 2 to the other.
  const outcome = roll20('each(duas)', script(faces(6, 6, 2, 6, 6, 2)), { resolve });
  assert.ok(outcome.value.kind === 'list');
  assert.deepEqual(outcome.value.items.map((i) => i.value), [
    { kind: 'number', value: 20 },
    { kind: 'number', value: 2 },
  ]);
  assert.equal(outcome.breakdown, 'each([6!, 6, 6!, 2, 2])');
});
