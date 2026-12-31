// The notations of the two Discord bots, Avrae and Rollem, and the basic one: where each one can be asked for, and what
// the buttons do with it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { check, random, tryRoll } from 'diceglot';
import { firstD20 } from '../src/advantage.ts';
import { addDie, addNumber, addText, editFormula, markFor, takeDie } from '../src/build.ts';
import { flagFor } from '../src/notation.ts';
import { markedNotation, markerOf, notationChoice, realHint } from '../src/engine.ts';
import type { MarkedNotation, NotationName } from '../src/engine.ts';
import { explode } from '../src/explode.ts';
import { linesOf } from '../src/lines.ts';
import { NOTATION_NAMES } from '../src/messages.ts';
import { formulaProblem, readNotation, splitFormula } from '../src/notation.ts';
import type { SelectableNotation } from '../src/notation.ts';
import { readRollCode } from '../src/roll-code.ts';
import { NOTATION_OPTIONS } from '../src/settings.ts';
import { readTableCode } from '../src/table-code.ts';
import { ANY, templateOf } from '../src/templates.ts';

const NEW: MarkedNotation[] = ['avrae', 'basic', 'rollem'];
const WORDS = { hope: 'Hope', fear: 'Fear' };

const rollIn = (notation: NotationName, formula: string, seed = 'x') => {
  const dice = random.seeded(seed);
  return tryRoll(formula, { notation: notationChoice(notation), random: () => dice.next() });
};

/** What a button leaves in the field, with the marker of what it needs. */
function press(selected: SelectableNotation, text: string, change: (formula: string, notation: NotationName) => string | null, reads?: readonly MarkedNotation[]): string {
  const after = editFormula(text, { selected }, (formula, notation) => change(formula, notation) ?? formula);
  return reads && after !== text ? markFor(after, { selected }, reads, text) : after;
}

test('each one has its marker, in the same places as the others', () => {
  for (const notation of NEW) {
    assert.equal(markedNotation(notation), notation);
    assert.equal(markerOf(notation), `|${notation}`);
    assert.equal(readRollCode(`dice: 1d6+2|${notation}`)?.notation, notation);
    assert.equal(readRollCode(`dice: 1d6+2|${notation}|roll20`)?.notation, 'conflict');
    assert.deepEqual(splitFormula(`1d6+2|${notation.toUpperCase()}`), { formula: '1d6+2', flag: notation, coin: null });
    assert.equal(flagFor(notation, 'roll20'), `|${notation}`);
    const rolled = rollIn(notation, '1d6+2');
    assert.ok(rolled.ok);
    assert.equal(rolled.notation, notation);
  }
});

test('the basic one is only a marker: it is not in the settings, and nothing suggests it', () => {
  assert.equal(readNotation('basic'), 'roll20');
  assert.equal(readNotation('avrae'), 'avrae');
  assert.equal(readNotation('rollem'), 'rollem');
  assert.ok(!('basic' in NOTATION_OPTIONS));
  for (const selected of ANY) for (const formula of ['1 d6', '2(1d6)', '1d6 +', '1d6+2)']) assert.doesNotMatch(formulaProblem(formula, selected) ?? '', /\|basic/, `${selected}: ${formula}`);
  assert.equal(formulaProblem('(1d6+2)*2|basic', 'roll20'), null);
  for (const formula of ['4d6kh3', '1d6 dex', '1d6[fire]', '1d20+dex', 'floor(1d6)']) assert.notEqual(formulaProblem(`${formula}|basic`, 'roll20'), null, formula);
});

test('the list of the settings is in alphabetical order, with the default in it', () => {
  const names = (Object.keys(NOTATION_OPTIONS) as SelectableNotation[]).map((notation) => NOTATION_NAMES[notation]);
  assert.deepEqual(names, ['Avrae', 'Dice Roller', 'Foundry VTT', 'Roll20', 'Rollem', 'RPG Dice Roller']);
  assert.deepEqual([...names].sort((a, b) => a.localeCompare(b, 'en')), names);
  // What is seen starts with that name.
  for (const [i, label] of Object.values(NOTATION_OPTIONS).entries()) assert.ok(label.startsWith(names[i]), label);
});

test('an error says when one of the bots reads the formula, after the ones that were there before', () => {
  assert.match(formulaProblem('4d6mi2', 'roll20') ?? '', /Avrae notation: add \|avrae\.$/);
  assert.match(formulaProblem('4#1d20+2', 'roll20') ?? '', /Rollem notation: add \|rollem\.$/);
  assert.match(formulaProblem('4d6!', 'fvtt') ?? '', /Roll20 notation: add \|roll20\.$/);
  assert.match(formulaProblem('1d20+@dex', 'roll20') ?? '', /Foundry VTT notation: add \|fvtt\.$/);
});

test('a column with the name of a new marker is still a column', () => {
  for (const name of ['basic', 'Avrae', 'rollem']) assert.notEqual(readTableCode(`dice: [[Note^id]]|${name}`, 'roll20'), null, name);
});

test('many rolls of Rollem have a line for each one', () => {
  const rolled = rollIn('rollem', '4#1d20+2');
  assert.ok(rolled.ok);
  const { lines, whole } = linesOf(rolled);
  assert.equal(whole, null);
  assert.deepEqual(lines.map(({ value }) => value.kind === 'number' && value.value), [...rolled.totals]);
  assert.equal(lines.length, 4);
});

test('a button changes what is compared, and not what it is compared with', () => {
  const d6 = (formula: string) => addDie(formula, 6);
  assert.equal(press('avrae', '1d20 + 4 >= 13 longbow', d6), '1d20 + 4+1d6 >= 13 longbow');
  assert.equal(press('avrae', '1d20 + 4 >= 13', (formula) => addNumber(formula, 1)), '1d20 + 5 >= 13');
  assert.equal(press('rollem', '1d20+3 >= 12 save', d6), '1d20+3+1d6 >= 12 save');
  // These signs are of the dice, or are inside parentheses.
  assert.equal(press('avrae', '4d6k>3', d6), '4d6k>3+1d6');
  assert.equal(press('avrae', '(1d20+4 >= 13)*8', d6), '(1d20+4 >= 13)*8+1d6');
  // In the other notations they are of the last dice.
  assert.equal(press('roll20', '1d20>=13', d6), '1d20>=13+1d6');
});

test('a count of Rollem gets parentheses when something is added to it', () => {
  assert.equal(press('rollem', '7d10>>8', (formula) => addNumber(formula, 1)), '(7d10>>8)+1');
  assert.equal(press('rollem', '7d10<<2', (formula) => addDie(formula, 6)), '(7d10<<2)+1d6');
  assert.equal(press('rollem', '4#7d10>>8', (formula) => addNumber(formula, -1)), '4#(7d10>>8)-1');
  assert.equal(press('rollem', '7d10>>8', (formula, notation) => addText(formula, '1d10>>8', notation)), '8d10>>8');
  assert.equal(press('rollem', '7d10>>8', takeDie), '6d10>>8');
  for (const formula of ['(7d10>>8)+1', '4#(7d10>>8)-1']) assert.equal(formulaProblem(formula, 'rollem'), null, formula);
});

test('the button of the explosion writes it as each one does', () => {
  assert.equal(press('avrae', '3d6', explode, ANY), '3d6e6');
  assert.equal(press('avrae', '3d6e6', explode, ANY), '3d6');
  assert.equal(press('rollem', '3d6', explode, ANY), '3d6!');
  assert.equal(press('rollem', '3d10>>8', explode, ANY), '3d10!>>8');
  // An explosion on another face is of the person.
  assert.equal(press('avrae', '3d6e5', explode, ANY), '3d6e5');
  // The basic one has none.
  assert.equal(press('roll20', '3d6|basic', explode, ANY), '3d6!|roll20');
});

test('one more die is the same die, with its explosion', () => {
  assert.equal(press('avrae', '3d6e6', (formula) => addDie(formula, 6)), '4d6e6');
  assert.equal(press('rollem', '3d6!', (formula) => addDie(formula, 6)), '4d6!');
});

test('the advantage of a d20 is written in the same way, and k1 of Avrae is another thing', () => {
  for (const notation of ['avrae', 'rollem'] as const) for (const to of ['advantage', 'disadvantage'] as const) assert.equal(formulaProblem(firstD20('1d20+5', notation)!.with(to), notation), null);
  assert.equal(firstD20('2d20k1', 'avrae'), null);
  assert.equal(firstD20('2d20k1', 'rollem')?.has, 'advantage');
  assert.equal(firstD20('2d20kh1', 'avrae')?.has, 'advantage');
});

test('what a game writes can be rolled in the two bots, or has the marker of Roll20', () => {
  for (const selected of ['avrae', 'rollem'] as const) {
    for (const id of ['basic', 'dnd', 'fate', 'pbta', 'daggerheart', 'cthulhu', 'vampire', 'successes'] as const) {
      for (const button of templateOf(id, WORDS, selected).buttons) {
        if (button.id === 'coin') continue;
        const text = press(selected, '', button.press, button.reads);
        assert.equal(formulaProblem(text, selected), null, `${selected} ${id}: ${text}`);
      }
    }
  }
  const [five] = templateOf('successes', WORDS, 'avrae').buttons;
  assert.equal(press('avrae', '', five.press, five.reads), '1d6>=5|roll20');
});

test('a bot is suggested only when it reads what the notation does not, and not when it takes a mistake as a comment', () => {
  const hint = (formula: string, notation: NotationName) => {
    const result = realHint(check(formula, { notation: notationChoice(notation) }), formula);
    assert.ok(!result.ok, formula);
    return result.otherNotation;
  };
  for (const notation of ['roll20', 'fvtt', 'obsidiandiceroller', 'rpgdiceroller'] as const) {
    for (const wrong of ['1d20 + 5 )', '(2d6+3 ) )', '2d6 [fogo']) assert.equal(hint(wrong, notation), undefined, `${notation}: ${wrong}`);
    for (const right of ['4d6mi2kh3', '4d6mi2kh3 stealth', '(2d8, 1d12 + 1)kh1', '2d6+3>=10']) assert.equal(hint(right, notation), 'avrae', `${notation}: ${right}`);
  }
  for (const right of ['4#1d20+2', '4#1d20 attack']) assert.equal(hint(right, 'roll20'), 'rollem', right);
  // The others are as they were, and the error is the same one.
  assert.equal(hint('1d20 stealth', 'fvtt'), 'roll20');
  const failed = check('2d6 )', { notation: notationChoice('fvtt') });
  assert.deepEqual(realHint(failed, '2d6 )'), { ok: false, error: !failed.ok && failed.error, notation: 'fvtt' });
  assert.equal(formulaProblem('2d6 )', 'fvtt'), 'There is a ")" with no "(" before it.');
});

test('a formula that Roll20 would read in another way gets no marker of it', () => {
  for (const [selected, formula] of [['avrae', '4d6k3'], ['avrae', '4d6kh2kl1'], ['avrae', '7/2+1d6'], ['avrae', '1d20 >= 13'], ['rollem', '5d6++1'], ['rollem', '5d10!9'], ['rollem', '4d6c5'],
    ...['2d6>5', '2d6<3', '1d8!', '2d6!!', '2d6r', '1d6dl1', '(2.5)d6', '1d66%'].map((formula) => ['obsidiandiceroller', formula] as const),
    ...['2d6>5', '4d6r<3', '1d6!>5', '4d6kh3dl1', '4d6kh2kl1', '{2d6}>3', '{2d6!!}kh1', '(5/2)d6'].map((formula) => ['rpgdiceroller', formula] as const)] as const) {
    const added = `${formula}+bonus(1)`;
    assert.equal(markFor(added, { selected }, ['roll20'], formula), added, formula);
    assert.notEqual(formulaProblem(added, selected), null, formula);
  }
  // These are the same in Roll20, so the button works.
  for (const [selected, formulas] of [['obsidiandiceroller', ['1d20+5', '4d6kh3', '4d6dl1', '4d10>=6', '1d6 + 1.5']], ['rpgdiceroller', ['1d20+5', '4d6kh3', '1d8!', '4d10>=6', '{1d6,1d8}kh1', '2d6r']]] as const) {
    for (const formula of formulas) assert.equal(markFor(`${formula}+bonus(1)`, { selected }, ['roll20'], formula), `${formula}+bonus(1)|roll20`, formula);
  }
  assert.equal(markFor('1d8!i+bonus(1)', { selected: 'obsidiandiceroller' }, ['roll20'], '1d8!i'), '1d8!+bonus(1)|roll20');
  // The `d6` of someone who set two dice for one without a number is a `2d6`.
  for (const [count, marker] of [[1, '|roll20'], [2, '']] as const) assert.equal(markFor('d6+bonus(1)', { selected: 'obsidiandiceroller', defaults: { count, faces: 100 } }, ['roll20'], 'd6'), `d6+bonus(1)${marker}`);
  assert.equal(markFor('4d6kh3+bonus(1)', { selected: 'avrae' }, ['roll20'], '4d6kh3'), '4d6kh3+bonus(1)|roll20');
  assert.equal(markFor('1d8e8+bonus(1)', { selected: 'avrae' }, ['roll20'], '1d8e8'), '1d8!+bonus(1)|roll20');
});
