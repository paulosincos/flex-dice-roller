import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SelectableNotation } from '../src/engine.ts';
import { flagProblem, readRollCode } from '../src/roll-code.ts';
import type { RollCode } from '../src/roll-code.ts';

/** The roll that a code has to be. */
function roll(code: string, selected?: SelectableNotation): RollCode {
  const found = readRollCode(code, selected);
  assert.ok(found, `${code} is a roll`);
  return found;
}
const plain = (...codes: string[]) => {
  for (const code of codes) assert.equal(readRollCode(code), null, code);
};

test('a roll starts with one of four words, and only its first letter can be a capital', () => {
  for (const start of ['dice:', 'dice+:', 'dice-:', 'dice-mod:', 'Dice:', 'Dice+:', 'Dice-:', 'Dice-mod:']) assert.equal(roll(`${start} 1d20+5`).formula, '1d20+5');
  plain('DICE: 1d6', 'dIce: 1d6', 'dice-Mod: 1d6', 'dice 1d6', 'dice*: 1d6', 'dice-mode: 1d6', 'die: 1d6', '1d6', 'my dice: 1d6', '');
});

test('spaces around the formula do not count, and no formula is not a roll', () => {
  assert.equal(roll('dice:  1d6 + 2 ').formula, '1d6 + 2');
  assert.equal(roll('dice:1d6').formula, '1d6');
  plain('dice:', 'dice:   ', 'dice: |form', 'dice-mod: |text(a)');
});

test('what a click does comes from the start', () => {
  assert.equal(roll('dice: 1d6').kind, 'show');
  assert.equal(roll('dice+: 1d6').kind, 'keep');
  assert.equal(roll('Dice-mod: 1d6').kind, 'write');
  assert.deepEqual(roll('dice-: 1d6|form'), roll('dice: 1d6|form'));
});

test('a Markdown link, a tag and Dataview are not rolls', () => {
  plain('dice: [a](b)', 'dice: #npc', 'dice: 1d6 #fire', 'dice: 1d6 #1', 'dice: 1d6 #_a', 'dice: 1d6 #/a', 'dice: 1d6 #-', 'dice: 1d6 #água', 'dice: dv(1)', 'dice: [[A]](b)');
});

test('a # that does not start a tag is part of the roll', () => {
  for (const formula of ['1d20 # Stealth', '1d20 #', '1d20 #!', '1d6[a#b]', '1d20#x']) assert.equal(roll(`dice: ${formula}`).formula, formula);
});

test('the inside of a link is not looked at', () => {
  for (const formula of ['1d6+[[Arms#Damage|2]]', '1d6+[[A #tag]]', '1d6+[[dv(1)]]']) assert.equal(roll(`dice: ${formula}`).formula, formula);
  plain('dice: 1d6+[[A #tag');
});

test('a table link alone is not a roll', () => {
  plain('dice: [[Rumors]]', 'dice: [[Rumors#Tavern]]', 'dice: [[A^x]]', 'dice: d[[A]]', 'dice: 3d[[A]]', 'dice: 3[[A^x]]', 'dice: 3[[A#^x]]', 'dice: [[A|2]]|form', 'dice-mod: [[Rumors]]', 'dice+: [[Rumors]]|label(Loot)');
});

test('an inline roll of the Roll20 notation is a roll', () => {
  for (const formula of ['[[2d6]]', '[[5+3]]', '1d[[2d4]]', 'd[[2d4]]']) assert.equal(roll(`dice: ${formula}`).formula, formula);
});

test('in any other notation, a link alone is a table', () => {
  for (const notation of ['obsidiandiceroller', 'fvtt', 'rpgdiceroller'] as const) {
    assert.equal(readRollCode('dice: [[2d6]]', notation), null);
    assert.equal(roll('dice: [[2d6]]|roll20', notation).notation, 'roll20');
  }
  plain('dice: [[2d6]]|diceroller', 'dice: [[2d6]]|fvtt');
});

test('a table or an inline roll inside a longer formula is part of the roll', () => {
  for (const formula of ['1d6+[[Arms]]', 'repeat(3, [[Treasure]])', '2d6+[[1d4]]', '3[[A]]', '[[A]] + 1']) assert.equal(roll(`dice: ${formula}`).formula, formula);
});

test('flags come in any order, with any letter case and spaces around', () => {
  const code = roll('dice: 1d6 | SIGNED |  Form|noDice ');
  assert.deepEqual([code.formula, code.signed, code.showFormula, code.icon], ['1d6', true, true, false]);
  assert.deepEqual(roll('dice: 1d6|nodice|form|signed'), code);
});

test('an empty flag is ignored, and a pipe inside a link does not separate', () => {
  assert.deepEqual(roll('dice: 1d6||form| |'), roll('dice: 1d6|form'));
  const code = roll('dice: 1d6+[[A|form]]|signed');
  assert.deepEqual([code.formula, code.showFormula, code.signed], ['1d6+[[A|form]]', null, true]);
});

test('a flag that does not exist is an error that says its name, and the first of them', () => {
  for (const flag of ['noicon', '2', 'No Form', 'constructor', '__proto__', 'xy']) assert.equal(roll(`dice: 1d6|form| ${flag} |bar`).unknown, flag);
  assert.equal(flagProblem(roll('dice: 1d6|noicon|noform')), 'There is no flag |noicon.');
  // One that exists, and that a table does not take.
  for (const unknown of ['nodice', 'FVTT', 'text(a)']) assert.equal(flagProblem({ notation: null, unknown }), `The flag |${unknown} does not work in this roll.`);
  assert.match(flagProblem(roll('dice: 1d2|coin(x)')) ?? '', /^Write \|coin/);
  assert.equal(flagProblem(roll('dice: 1d6|nodice|noform')), null);
  assert.match(flagProblem(roll('dice: 1d6|roll20|fvtt')) ?? '', /only one/);
  // It can be the column of a table, and what others read is never a roll.
  plain('dice: [[2d6]]|2', 'dice: [a](b)|foo', 'dice: 1d6 #fire|foo');
});

test('a very long code takes little time', () => {
  const start = performance.now();
  for (const part of ['|', '|form', '|text(a', '|text(a)', '[', '[[', '[[a]]', '#', ' #', '(', ' ']) readRollCode(`dice: 1d6${part.repeat(20_000)}`);
  assert.ok(performance.now() - start < 8000, `${performance.now() - start} ms`);
});

test('a display flag is on, off or not written', () => {
  const none = roll('dice: 1d6');
  assert.deepEqual([none.showFormula, none.showDice, none.icon, none.signed, none.rounding, none.paren], [null, null, null, null, null, false]);
  const names = [['form', 'showFormula'], ['rolls', 'showDice'], ['dice', 'icon'], ['signed', 'signed'], ['paren', 'paren']] as const;
  for (const [flag, field] of names) {
    assert.equal(roll(`dice: 1d6|${flag}`)[field], true, flag);
    assert.equal(roll(`dice: 1d6|no${flag}`)[field], false, `no${flag}`);
  }
});

test('each rounding flag', () => {
  for (const [flag, rounding] of [['round', 'round'], ['ceil', 'up'], ['floor', 'down'], ['noround', 'none']]) assert.equal(roll(`dice: 1d6/4|${flag}`).rounding, rounding);
});

test('of two that disagree, the last one wins', () => {
  assert.equal(roll('dice: 1d6|signed|nosigned').signed, false);
  assert.equal(roll('dice: 1d6|nosigned|signed').signed, true);
  assert.equal(roll('dice: 1d6|noform|form').showFormula, true);
  assert.equal(roll('dice: 1d6|ceil|floor').rounding, 'down');
  assert.equal(roll('dice: 1d6|paren|noparen').paren, false);
});

test('form sets the dice too, but rolls wins for them in any order', () => {
  const both = (flags: string) => [roll(`dice: 1d6|${flags}`).showFormula, roll(`dice: 1d6|${flags}`).showDice];
  assert.deepEqual(both('form'), [true, true]);
  assert.deepEqual(both('noform'), [false, false]);
  assert.deepEqual(both('form|norolls'), [true, false]);
  assert.deepEqual(both('norolls|form'), [true, false]);
  assert.deepEqual(both('rolls|noform'), [false, true]);
  assert.deepEqual(both('rolls'), [null, true]);
  assert.deepEqual(both('norolls|rolls|noform|form'), [true, true]);
});

test('avg and none, and the flags that do nothing', () => {
  const read = (flags: string) => [roll(`dice: 1d6${flags}`).average, roll(`dice: 1d6${flags}`).waits];
  assert.deepEqual(read(''), [false, false]);
  assert.deepEqual(read('|avg'), [true, false]);
  assert.deepEqual(read('|none|avg'), [true, true]);
  assert.deepEqual(roll('dice: 1d6|render|norender'), roll('dice: 1d6'));
});

test('the marker of a notation', () => {
  assert.equal(roll('dice: 1d6').notation, null);
  for (const [flag, notation] of [['roll20', 'roll20'], ['FVTT', 'fvtt'], ['diceroller', 'obsidiandiceroller'], ['obsidiandiceroller', 'obsidiandiceroller'], ['rpgdiceroller', 'rpgdiceroller']]) assert.equal(roll(`dice: 1d6|${flag}`).notation, notation);
});

test('two different markers are a conflict, and the same one twice is not', () => {
  assert.equal(roll('dice: 1d6|roll20|fvtt').notation, 'conflict');
  assert.equal(roll('dice: 1d6|roll20|fvtt|roll20').notation, 'conflict');
  assert.equal(roll('dice: 1d6|roll20|roll20').notation, 'roll20');
  assert.equal(roll('dice: 1d6|diceroller|obsidiandiceroller').notation, 'obsidiandiceroller');
});

test('with a conflict, a link is a roll only when one of the notations rolls it', () => {
  assert.equal(roll('dice: [[2d6]]|fvtt|roll20').notation, 'conflict');
  plain('dice: [[2d6]]|fvtt|diceroller', 'dice: [[Rumors]]|fvtt|roll20');
});

test('the text ends at the parenthesis that closes the first one', () => {
  assert.equal(roll('dice: 1d8|label(Fighting (un(armed)))|form').label, 'Fighting (un(armed))');
  assert.equal(roll('dice: 1d8|TEXT(a) | Label(b)').text, 'a');
  assert.equal(roll('dice: 1d8| text(a) | Label(b)').label, 'b');
});

test('an escaped parenthesis is a character of the text', () => {
  assert.equal(roll('dice: 1d8|label(smile :\\))').label, 'smile :)');
  assert.equal(roll('dice: 1d8|text(a \\( b)|form').text, 'a ( b');
});

test('with no pair the first ) ends it, and with no ) it is not such a flag', () => {
  assert.equal(roll('dice: 1d8|label(a (b)').label, 'a (b');
  for (const flag of ['label(a', 'text(', 'text', 'label (a)']) assert.equal(roll(`dice: 1d8|${flag}`).unknown, flag);
});

test('the text can have pipes, spaces and emojis', () => {
  const code = roll('dice: 1d8+2|label(⚔️ a|signed b)|text( x | y )');
  assert.deepEqual([code.formula, code.label, code.text, code.signed], ['1d8+2', '⚔️ a|signed b', ' x | y ', null]);
});

test('the last of two equal flags wins, and an empty label is none', () => {
  assert.equal(roll('dice: 1d8|label(a)|label( b )').label, 'b');
  assert.equal(roll('dice: 1d8|text(a)|text(b)').text, 'b');
  assert.equal(roll('dice: 1d8|label(  )').label, null);
  assert.equal(roll('dice: 1d8|text()').text, '');
  assert.deepEqual([roll('dice: 1d8').label, roll('dice: 1d8').text, roll('dice: 1d8').coin], [null, null, null]);
});

test('a coin, and one that cannot be read', () => {
  assert.equal(roll('dice: 1d2|coin(YN)').coin, 'yesNo');
  assert.deepEqual(roll('dice: 1d2|coin(Left, Right)').coin, ['Left', 'Right']);
  assert.equal(roll('dice: 1d2|coin(x)|coin(ht)').coin, 'heads');
  for (const flag of ['coin(x)', 'coin()', 'coin(a, b, c)']) assert.equal(roll(`dice: 1d2|${flag}`).unknown, flag);
  assert.equal(roll('dice: 1d2|coin(yn)|coin(x)').unknown, 'coin(x)');
});

test('what a flag says is not looked at, and a name can end in dv', () => {
  assert.equal(readRollCode('dice: 1d6|label(Hit #2)')?.label, 'Hit #2');
  assert.equal(readRollCode('dice: 1d6|text([a](b) dv(c))')?.formula, '1d6');
  assert.equal(readRollCode('dice: adv(2)')?.formula, 'adv(2)');
  assert.equal(readRollCode('dice: 1+dv(x)'), null);
});
