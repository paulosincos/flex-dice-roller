// What `docs/promise.md` says that keeps working in every 1.x. A test here that fails means that notes people already
// wrote would change: fix the code, and not the test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { check, createEngine } from 'diceglot';
import type * as Docs from '../docs/flex-dice-roller.d.ts';
import { answerOf } from '../src/api.ts';
import type * as Api from '../src/api.ts';
import { notationChoice } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';
import { readRollCode } from '../src/roll-code.ts';
import { VARIABLES } from '../src/dice/rules.ts';
import { readKept, splitKept } from '../src/keep.ts';
import { readBlock } from '../src/block.ts';
import { readTableCode } from '../src/table-code.ts';
import { rollData, writtenText } from '../src/text.ts';

const file = (name: string) => readFileSync(join(resolve(import.meta.dirname, '..'), name), 'utf8');

const ROLLS: [notation: NotationName, formula: string, faces: number[], text: string][] = [
  ['roll20', '1d20+5', [17], '[17]+5 → 22'],
  ['roll20', '2d20kh1+5', [4, 18], '[~~4~~, 18]+5 → 23'],
  ['roll20', '4d6dl1', [3, 6, 1, 5], '[3, 6, ~~1~~, 5] → 14'],
  ['roll20', '3d6!>5', [5, 2, 6, 1, 4], '[5!, 1, 2, 6!, 4] → 18'],
  ['roll20', '2d6!!', [6, 2, 3], '[9!, 2] → 11'],
  ['roll20', '2d8r<2', [1, 2, 5, 7], '[5r, 7r] → 12'],
  ['roll20', '5d10>=8f1', [8, 9, 1, 3, 10], '[8*, 9*, 1-, 3, 10*] → 2'],
  ['roll20', '4dF+2', [1, 2, 3, 3], '[-1, 0, 1, 1]+2 → 3'],
  ['roll20', '(2+1)d6*2', [1, 2, 3], '[1, 2, 3]*2 → 12'],
  ['roll20', '{2d6,1d10}kh1', [3, 4, 9], '{[~~3~~, ~~4~~],[9]} → 9'],
  ['roll20', 'repeat(2, 1d20+1)', [10, 12], '[10]+1 → 11, [12]+1 → 13'],
  ['roll20', 'each({1d20+5[Attack], 2d6+3[Damage]})', [17, 5, 3], 'Attack: [17]+5 → 22, Damage: [5, 3]+3 → 11'],
  ['roll20', 'wild(1d8!, 1d6!)+2', [3, 5], 'wild([~~3~~], [5])+2 → 7'],
  ['roll20', 'bonus(1)', [8, 5, 4], 'bonus(1)[~~70~~, 40, 3] → 43'],
  ['roll20', 'hunger(2d10>=6, 1d10>=6)', [10, 3, 10], 'hunger([10*, 3], [10*]) → 4 - Messy critical'],
  ['roll20', 'penalty(1)+5', [8, 5, 4], 'penalty(1)[70, ~~40~~, 3]+5 → 78'],
  ['obsidiandiceroller', '1d6!', [6, 6], '[6!, 6] → 12'],
  ['obsidiandiceroller', '4d6kh3', [3, 6, 1, 5], '[3, 6, ~~1~~, 5] → 14'],
  ['rpgdiceroller', '4d6kh3', [3, 6, 1, 5], '[3, 6, ~~1~~, 5] → 14'],
  ['fvtt', '4d6kh3', [3, 6, 1, 5], '[3, 6, ~~1~~, 5] → 14'],
  ['fvtt', '2d6x+1', [6, 2, 3], '[6!, 3, 2]+1 → 12'],
  ['fvtt', '3d10cs>=8', [8, 2, 10], '[8*, 2, 10*] → 2'],
  ['avrae', '4d6mi2kh3', [3, 6, 1, 5], '[3, 6, ~~2^~~, 5] → 14'],
  ['avrae', '1d20+4 >= 13', [9], '[9]+4 >= 13 → 1'],
  ['rollem', '7d10>>8', [8, 9, 1, 3, 10, 2, 7], '[10*, 9*, 8*, 7, 3, 2, 1] → 3'],
  ['rollem', '2#1d20+2', [5, 13], '[5]+2 → 7, [13]+2 → 15'],
  ['basic', '(1d6+2)*2', [3], '([3]+2)*2 → 10'],
  ['narrative', '2g1y1p', [4, 2, 12, 3], '[2 Success, Success][Triumph][2 Failure] → 2 Success, 1 Triumph'],
];

const rollOf = (formula: string, left: number[], notation: NotationName = 'roll20') =>
  rollData(formula, createEngine({ notation: notationChoice(notation) }).roll(formula, { rollDice: (dice) => dice.map(() => left.shift() ?? null) }));

test('a formula gives the same result with the same dice, and it is written the same way', () => {
  for (const [notation, formula, faces, text] of ROLLS) {
    const left = [...faces];
    assert.equal(writtenText(rollOf(formula, left, notation), { formula: false, dice: true, rounding: 'none', signed: false, escape: false }), text, `${notation}: ${formula}`);
    assert.equal(left.length, 0, formula);
  }
});

test('the codes and the flags are read', () => {
  for (const prefix of ['dice:', 'dice-:', 'dice+:', 'dice-mod:']) assert.equal(readRollCode(`${prefix} 1d6`)?.formula, '1d6', prefix);
  const flags = ['nodice', 'dice', 'form', 'noform', 'rolls', 'norolls', 'avg', 'none', 'text(Dexterity save)', 'label(Dexterity save)', 'coin(yn)', 'coin(+-)', 'coin(ht)', 'coin(Left, Right)', 'signed', 'nosigned', 'round', 'ceil', 'floor', 'noround', 'paren', 'noparen', 'render', 'norender', 'roll20', 'fvtt', 'diceroller', 'rpgdiceroller'];
  for (const flag of flags) assert.equal(readRollCode(`dice: 1d6|${flag}`)?.formula, '1d6', flag);
  for (const table of ['[[Note^loot]]', '[[Note^loot]]|Item', '3d[[Note^loot]]']) assert.ok(readTableCode(`dice: ${table}`, 'roll20'), table);
  for (const pick of ['[[Note]]|table', '[[Note]]|list', '[[Note]]|line', '[[Note]]|block', '[[Note]]|paragraph,callout', '[[Note]]|heading-2', '3d[[Note]]', '#tag', '#tag|+', '#tag|-', '#tag|link', '#tag|-|list']) assert.ok(readTableCode(`dice: ${pick}`, 'roll20'), pick);
});

test('the lines of a dice block are read', () => {
  assert.deepEqual(readBlock('# Goblin\nAttack: 1d20+4\n1d6\n---\n#npc').map((line) => [line.kind, line.kind === 'roll' ? line.name : null]), [['title', null], ['roll', 'Attack'], ['roll', null], ['rule', null], ['roll', null]]);
});

test('what a dice+ keeps since 0.4 is read', () => {
  const isFormula = (text: string) => check(text).ok;
  const kept: [code: string, value: string][] = [
    ['dice+: 1d20+5|signed → [17]+5 = +22', '+22'],
    ['dice+: 1d20 → 7', '7'],
    ['dice+: 1d20+5|signed → [17]+5 → +22', '+22'],
    ['dice+: 4d6dl1 → [3, 6, ~~1~~, 5] = 14', '14'],
  ];
  for (const [code, value] of kept) {
    const split = splitKept(code);
    assert.ok(split.kept, code);
    const formula = readRollCode(split.code)?.formula ?? '';
    const line = readKept(split.kept, formula, isFormula)?.lines[0].value;
    assert.deepEqual(line, { kind: 'written', text: value }, code);
  }
});

test('the commands and the CSS variables have the same names', () => {
  const commands = file('src/commands.ts');
  for (const id of ['roll', 'roll-last', 'insert-last', 'open-history', 'insert-roll', 'write-dice-mod', 'roll-here', 'details-here', 'reroll-note', 'review-rolls']) assert.ok(commands.includes(`command('${id}', `), id);
  for (const id of ['roll-here-screen', 'show-last-screen']) assert.ok(commands.includes(`command('${id}', `), id);
  const styles = file('styles.css');
  for (const name of ['background', 'background-hover', 'border', 'radius', 'color', 'icon', 'max', 'min', 'mixed']) assert.ok(styles.includes(`var(--flex-dice-roller-${name},`), name);
  for (const name of ['', '-d2', '-d4', '-d6', '-d8', '-d10', '-d12', '-d20', '-d100', '-df', '-other', '-exploding', '-wild', '-ability', '-proficiency', '-difficulty', '-challenge', '-boost', '-setback', '-force']) assert.ok(VARIABLES.includes(`--flex-dice-roller-dice${name}`), name);
});

const PLAIN = { rounding: 'none', signed: false } as const;

/** True only when the two types are the same. */
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const same: [Same<Docs.FlexDiceRollerApi, Api.FlexDiceRollerApi>, Same<Docs.RollRequest, Api.RollRequest>, Same<Docs.RollAnswer, Api.RollAnswer>, Same<Docs.RolledEvent, Api.RolledEvent>] = [true, true, true, true];

test('the API has the types of the file that others copy, and gives what it says', () => {
  assert.ok(same.every(Boolean));
  const one = answerOf(rollOf('2d20kh1+5', [3, 17]), PLAIN);
  assert.deepEqual(one, { ok: true, total: 22, results: [{ label: null, value: 22, text: '22' }], text: '22', breakdown: '[~~3~~, 17]+5 → 22', highlight: null });
  const many = answerOf(rollOf('repeat(2, 1d20)', [20, 1]), PLAIN);
  assert.equal(many.total, null);
  assert.equal(many.highlight, null);
  assert.deepEqual(many.results.map(({ value }) => value), [20, 1]);
  const api = file('src/api.ts');
  for (const name of ['roll:', 'check:', 'render:']) assert.ok(api.includes(`    ${name}`), name);
  const main = file('main.ts');
  for (const name of ['flex-dice-roller:loaded', 'flex-dice-roller:rolled']) assert.ok(main.includes(`'${name}'`), name);
});
