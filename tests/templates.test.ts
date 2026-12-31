// What the buttons of each template of the roller write.
import assert from 'node:assert/strict';
import test from 'node:test';

import { addDie, addNumber, addText, editFormula, markFor, takeDie } from '../src/build.ts';
import type { Reading } from '../src/build.ts';
import { explode, explosionOf } from '../src/explode.ts';
import { formulaProblem } from '../src/notation.ts';
import type { SelectableNotation } from '../src/notation.ts';
import { addSymbols, takeSymbol, upgrade } from '../src/symbols.ts';
import { GAME_IDS, MOST_BUTTONS, READY_IDS, definitionOf, isExplosion, makeTemplate, needsTrait, playedWith, readTemplate, readTemplates, templateOf, wildTest } from '../src/templates.ts';
import type { GameId, OwnButton, Press } from '../src/templates.ts';

const WORDS = { hope: 'Hope', fear: 'Fear' };
const NOTATIONS: SelectableNotation[] = ['roll20', 'fvtt', 'obsidiandiceroller', 'rpgdiceroller'];

const find = (template: GameId, id: Press['id']): Press => {
  const found = templateOf(template, WORDS).buttons.find((s) => s.id === id);
  assert.ok(found, `${template} ${id}`);
  return found;
};
/** A click on a button: the formula after it, with the button pressed or not. */
const press = (template: GameId, id: Press['id'], formula: string) => {
  const button = find(template, id);
  const out = button.press(formula);
  return [out, out !== null && button.on(out)];
};

test('a template that does not exist is the basic one', () => {
  for (const id of GAME_IDS) assert.equal(readTemplate(id), id);
  for (const other of ['', 'gurps', null, undefined, 3, {}]) assert.equal(readTemplate(other), 'basic');
});

test('the basic template has the dice alone, and D&D also has the d20 rolled twice', () => {
  const basic = templateOf('basic', WORDS);
  const dnd = templateOf('dnd', WORDS);
  assert.deepEqual(basic.buttons.map((s) => s.id), ['coin']);
  assert.deepEqual(dnd.buttons.map((s) => s.id), ['advantage', 'disadvantage']);
  assert.deepEqual(press('dnd', 'advantage', ''), ['2d20kh1', true]);
  assert.deepEqual(press('dnd', 'advantage', '1d20+5'), ['2d20kh1+5', true]);
  assert.deepEqual(press('dnd', 'disadvantage', '2d20kh1+5'), ['2d20kl1+5', true]);
  assert.deepEqual(press('dnd', 'disadvantage', '2d20kl1+5'), ['1d20+5', false]);
  assert.deepEqual(press('dnd', 'advantage', '2d6+3'), [null, false]);
});

test('the wild die goes with the last trait die, and another click takes it back', () => {
  for (const [from, to, back] of [
    ['1d8!', 'wild(1d8!, 1d6!)', '1d8!'],
    ['1d8!+2', 'wild(1d8!, 1d6!)+2', '1d8!+2'],
    // A die typed without the `!` explodes too, as every trait die does.
    ['1d8+2', 'wild(1d8!, 1d6!)+2', '1d8!+2'],
    ['d10-1', 'wild(1d10!, 1d6!)-1', '1d10!-1'],
    ['3d8!', 'wild(3d8!, 1d6!)', '3d8!'],
    ['1d8! + 1d10! + 2', '1d8! + wild(1d10!, 1d6!) + 2', '1d8! + 1d10! + 2'],
    ['1d8![Fighting]+2', 'wild(1d8!, 1d6!)[Fighting]+2', '1d8![Fighting]+2'],
    // What is subtracted is not the trait.
    ['1d8!-1d4', 'wild(1d8!, 1d6!)-1d4', '1d8!-1d4'],
  ]) {
    assert.deepEqual(press('savage', 'wild', from), [to, true], from);
    assert.deepEqual(press('savage', 'wild', to), [back, false], to);
    assert.equal(formulaProblem(to, 'roll20'), null, to);
  }
  // A die added after the test does not take the wild die from it.
  assert.deepEqual(press('savage', 'wild', 'wild(1d8!, 1d6!)+1d6!'), ['1d8!+1d6!', false]);
  assert.deepEqual(press('savage', 'wild', 'wild(1d8!r1, 1d6!)'), ['1d8!r1', false]);
  for (const none of ['2d20kh1', '-1d8', '5', '']) assert.deepEqual(press('savage', 'wild', none), [null, false], none);
});

test('every template has the full set of dice, and the games with exploding dice have the button for it', () => {
  for (const id of GAME_IDS) {
    const { dice, explosion } = templateOf(id, WORDS);
    assert.deepEqual(dice, [...(['basic', 'dnd', 'cthulhu'].includes(id) ? [2] : []), 4, 6, 8, 10, 12, 20, 100], id);
    assert.equal(explosion, ['basic', 'dnd', 'savage', 'successes'].includes(id), id);
    assert.equal(templateOf(id, WORDS).buttons.some((button) => button.id === 'coin'), ['basic', 'savage'].includes(id), id);
  }
});

test('the wild die writes every die as Roll20 reads it', () => {
  assert.deepEqual(press('savage', 'wild', '1d8!i'), ['wild(1d8!, 1d6!)', true]);
  assert.deepEqual(press('savage', 'wild', '2d4!i+1d8!i+2'), ['2d4!+wild(1d8!, 1d6!)+2', true]);
});

test('with no die in the formula, the wild die asks for the trait', () => {
  assert.deepEqual(['', '2', '+2', 'dex'].map(needsTrait), [true, true, true, true]);
  assert.deepEqual(['1d8!', '2d20kh1', '-1d4'].map(needsTrait), [false, false, false]);
  assert.equal(wildTest(12), 'wild(1d12!, 1d6!)');
});

test('the dice of Savage Worlds explode, and are joined and taken back as the others', () => {
  const { dice, explodes, add } = templateOf('savage', WORDS);
  // A d20 and a d100 are for the tables.
  assert.deepEqual(dice.filter(explodes), [4, 6, 8, 10, 12]);
  assert.deepEqual(NOTATIONS.map((notation) => add('', 8, notation)), ['1d8!', '1d8x', '1d8!i', '1d8!']);
  assert.deepEqual(NOTATIONS.map((notation) => add('1d8', 20, notation)), ['1d8+1d20', '1d8+1d20', '1d8+1d20', '1d8+1d20']);
  assert.equal(addDie('', 8, '!'), '1d8!');
  assert.equal(addDie('1d8!', 8, '!'), '2d8!');
  assert.equal(addDie('2d8!', 6, '!'), '2d8!+1d6!');
  // One more of the last die explodes as that one does.
  assert.equal(addDie('1d6', 6, '!'), '2d6');
  assert.equal(addDie('1d6!', 6), '2d6!');
  assert.equal(addDie('1d6!i', 6), '2d6!i');
  assert.equal(takeDie('2d8!i+1'), '1d8!i+1');
  assert.equal(addDie('wild(1d8!, 1d6!)', 6, '!'), 'wild(1d8!, 1d6!)+1d6!');
  assert.equal(takeDie('2d8!+1'), '1d8!+1');
  assert.equal(takeDie('1d8!+1d6!'), '1d8!');
  assert.equal(takeDie('wild(1d8!, 1d6!)+1d6!'), 'wild(1d8!, 1d6!)');
  assert.equal(takeDie('wild(1d8!, 1d6!)'), '');
  assert.equal(addNumber('wild(1d8!, 1d6!)', 1), 'wild(1d8!, 1d6!)+1');
});

test('the explosion of the last die goes round, by what the notation can write', () => {
  const round = (formula: string, notation: SelectableNotation) => {
    const out = [formula];
    for (let i = 0; i < 3; i++) out.push(explode(out[i], notation)!);
    return out;
  };
  assert.deepEqual(round('1d6', 'obsidiandiceroller'), ['1d6', '1d6!', '1d6!i', '1d6']);
  assert.deepEqual(round('1d6', 'roll20'), ['1d6', '1d6!', '1d6', '1d6!']);
  assert.deepEqual(round('1d20+2d6+3', 'rpgdiceroller'), ['1d20+2d6+3', '1d20+2d6!+3', '1d20+2d6+3', '1d20+2d6!+3']);
  assert.deepEqual(['1d6', '1d6!', '1d6!i'].map((f) => explosionOf(f, 'obsidiandiceroller')), ['off', 'once', 'endless']);
  assert.deepEqual(['1d6', '1d6!', '1d6!i'].map((f) => explosionOf(f, 'roll20')), ['off', 'endless', 'endless']);
  // It goes before what keeps dice and before a label, and after a target.
  for (const [from, to] of [
    ['4d6kh3', '4d6!kh3'],
    ['1d8[Fire]+2', '1d8![Fire]+2'],
    ['3d10>=8', '3d10>=8!'],
    ['3d10>8+1', '3d10>8!+1'],
    ['1d20 + d6 + 2', '1d20 + d6! + 2'],
    ['1d8*2', '1d8!*2'],
    ['1d%', '1d%!'],
  ]) {
    assert.equal(explode(from, 'roll20'), to);
    assert.equal(explode(to, 'roll20'), from);
    assert.equal(formulaProblem(to, 'roll20'), null, to);
  }
  // An explosion of another kind, a die that never stops, and what has rules of its own.
  for (const none of ['', '5', '1d6!!', '1d6!p', '1d6!>5', '1d6r1!', '1d1', '4dF', 'wild(1d8!, 1d6!)', '1d6+wild(1d8!, 1d6!)', '(1d6+1d8)*2', '{4d6}kh3', 'repeat(2, 1d6)', '1d[[2d4]]']) assert.equal(explode(none, 'roll20'), null, none);
  assert.equal(explode('2g1y', 'narrative'), null);
});

test('Fate and the games of 2d6 put their dice before the bonus, and take them back', () => {
  assert.deepEqual(press('fate', 'base', ''), ['4dF', true]);
  assert.deepEqual(press('fate', 'base', '2'), ['4dF+2', true]);
  assert.deepEqual(press('fate', 'base', '-1'), ['4dF-1', true]);
  assert.deepEqual(press('fate', 'base', '4dF+2'), ['2', false]);
  assert.deepEqual(press('pbta', 'base', '+1'), ['2d6+1', true]);
  assert.deepEqual(press('pbta', 'base', '2d6-1'), ['-1', false]);
  assert.deepEqual(press('pbta', 'advantage', ''), ['3d6kh2', true]);
  assert.deepEqual(press('pbta', 'advantage', '2d6+1'), ['3d6kh2+1', true]);
  assert.deepEqual(press('pbta', 'disadvantage', '3d6kh2+1'), ['3d6kl2+1', true]);
  assert.deepEqual(press('pbta', 'disadvantage', '3d6kl2+1'), ['2d6+1', false]);
  assert.deepEqual(press('pbta', 'advantage', '3d6dl1'), ['2d6', false]);
  // The roll of the game is there with an advantage too.
  assert.equal(find('pbta', 'base').on('3d6kl2+1'), true);
  assert.deepEqual(press('pbta', 'base', '3d6kl2+1'), ['1', false]);
});

test('Daggerheart has two dice with a name, and a d6 for or against', () => {
  const both = '1d12[Hope]+1d12[Fear]';
  assert.deepEqual(press('daggerheart', 'base', ''), [both, true]);
  assert.deepEqual(press('daggerheart', 'base', '-1'), [`${both}-1`, true]);
  assert.deepEqual(press('daggerheart', 'base', `${both}+2`), ['2', false]);
  assert.deepEqual(press('daggerheart', 'advantage', ''), [`${both}+1d6`, true]);
  assert.deepEqual(press('daggerheart', 'advantage', `${both}+2`), [`${both}+1d6+2`, true]);
  assert.deepEqual(press('daggerheart', 'disadvantage', `${both}+1d6+2`), [`${both}-1d6+2`, true]);
  assert.deepEqual(press('daggerheart', 'disadvantage', `${both}-1d6+2`), [`${both}+2`, false]);
  // The dice of another language are the same ones.
  assert.equal(find('daggerheart', 'base').on('1d12[Esperança] + 1d12[Medo] + 2'), true);
  assert.equal(find('daggerheart', 'base').on('2d12+2'), false);
});

test('the games with a roll of their own have the dice of the damage too', () => {
  const pbta = templateOf('pbta', WORDS);
  const daggerheart = templateOf('daggerheart', WORDS);
  const fate = templateOf('fate', WORDS);
  assert.equal(fate.add('4dF', 6, 'roll20'), '4dF+1d6');
  assert.equal(fate.back('4dF+1d6+1'), '4dF+1');
  // The dice of the game came together, and go together.
  assert.equal(fate.back('4dF+1'), '1');
  // A d6 is beside the roll of the game, whose button stays pressed.
  assert.equal(pbta.add('2d6', 6, 'roll20'), '2d6+1d6');
  assert.equal(pbta.add('2d6+1d6', 6, 'roll20'), '2d6+2d6');
  assert.equal(pbta.add('2d6+2d6', 6, 'roll20'), '2d6+3d6');
  assert.equal(pbta.add('3d6kh2', 6, 'roll20'), '3d6kh2+1d6');
  assert.equal(pbta.add('2d6', 8, 'roll20'), '2d6+1d8');
  assert.equal(pbta.add('1d6', 6, 'roll20'), '2d6');
  assert.equal(find('pbta', 'base').on('2d6+1d6'), true);
  assert.equal(pbta.back('2d6+1d6+1'), '2d6+1');
  const both = '1d12[Hope]+1d12[Fear]';
  assert.equal(daggerheart.add(both, 12, 'roll20'), `${both}+1d12`);
  assert.equal(daggerheart.back(`${both}+1d12+2`), `${both}+2`);
  // The two dice came together, and go together.
  assert.equal(daggerheart.back(`${both}+2`), '2');
  assert.equal(daggerheart.back('2d8'), '1d8');
  // A d6 for the roll is what an advantage is.
  assert.equal(find('daggerheart', 'advantage').on(daggerheart.add(both, 6, 'roll20')), true);
});

const reading = (selected: SelectableNotation): Reading => ({ selected });

test('what a template writes is marked for Roll20 only where the notation would not read it', () => {
  for (const id of GAME_IDS) {
    for (const notation of NOTATIONS) {
      const { dice, add, buttons } = templateOf(id, WORDS, notation);
      const at = reading(notation);
      for (const faces of dice) {
        const text = editFormula('', at, (f, reads) => add(f, faces, reads));
        assert.equal(formulaProblem(text, notation), null, `${id} ${notation} ${text}`);
        // A marker says which notation the die is written for.
        const marked = editFormula('1|diceroller', at, (f, reads) => add(f, faces, reads));
        assert.equal(formulaProblem(marked, notation), null, `${id} ${notation} ${marked}`);
      }
      for (const button of buttons) {
        // The roller does what this one does.
        if (button.id === 'coin') continue;
        const start = button.id === 'wild' ? add('', 8, notation) : '';
        const text = markFor(editFormula(start, at, (f, reads) => button.press(f, reads) ?? f), at, button.reads);
        assert.equal(formulaProblem(text, notation), null, `${id} ${notation} ${text}`);
        assert.equal(text.endsWith('|roll20'), !button.reads.includes(notation), text);
        if (button.symbols) continue;
        // The number goes before the marker, and the button is still pressed.
        const more = editFormula(text, at, (f) => addNumber(f, 1));
        assert.equal(formulaProblem(more, notation), null, `${id} ${notation} ${more}`);
      }
    }
  }
  assert.equal(markFor('wild(1d8!, 1d6!)+1|roll20', reading('rpgdiceroller'), ['roll20']), 'wild(1d8!, 1d6!)+1|roll20');
  assert.equal(markFor('wild(1d8!, 1d6!)|diceroller', reading('roll20'), ['roll20']), 'wild(1d8!, 1d6!)|roll20');
  assert.equal(markFor('', reading('rpgdiceroller'), ['roll20']), '');
});

test('Call of Cthulhu has a d100, with bonus or penalty dice, never both', () => {
  assert.deepEqual(press('cthulhu', 'base', ''), ['1d100', true]);
  assert.deepEqual(press('cthulhu', 'base', '1d100'), ['', false]);
  assert.deepEqual(press('cthulhu', 'bonus', ''), ['bonus(1)', true]);
  assert.deepEqual(press('cthulhu', 'bonus', '1d100[Spot Hidden]+5'), ['bonus(1)[Spot Hidden]+5', true]);
  assert.deepEqual(press('cthulhu', 'bonus', 'bonus(1)[Spot Hidden]'), ['bonus(2)[Spot Hidden]', true]);
  assert.deepEqual(press('cthulhu', 'bonus', 'bonus(2)[Spot Hidden]'), ['1d100[Spot Hidden]', false]);
  assert.deepEqual(press('cthulhu', 'penalty', 'bonus(2)'), ['penalty(1)', true]);
  assert.deepEqual(['1d100', 'bonus(1)', 'bonus(2)'].map(find('cthulhu', 'bonus').times), [0, 1, 2]);
  // It is the roll of the game with the bonus too.
  assert.equal(find('cthulhu', 'base').on('penalty(1)+5'), true);
  assert.deepEqual(press('cthulhu', 'base', 'penalty(1)+5'), ['5', false]);
  const { add, back } = templateOf('cthulhu', WORDS);
  assert.equal(add('bonus(1)', 4, 'roll20'), 'bonus(1)+1d4');
  assert.equal(back('bonus(1)+1d4'), 'bonus(1)');
  assert.equal(back('bonus(1)'), '');
});

test('Vampire has a pool of d10, where a Hunger die takes the place of a normal one', () => {
  assert.deepEqual(press('vampire', 'normalDie', ''), ['hunger(1d10>=6, 0d10>=6)', false]);
  assert.deepEqual(press('vampire', 'hungerDie', ''), ['hunger(0d10>=6, 1d10>=6)', false]);
  // A number alone is how many dice the pool has.
  assert.deepEqual(press('vampire', 'normalDie', '6'), ['hunger(6d10>=6, 0d10>=6)', false]);
  assert.deepEqual(press('vampire', 'hungerDie', '6'), ['hunger(5d10>=6, 1d10>=6)', false]);
  for (const [from, normal, hungry, back] of [
    ['hunger(4d10>=6, 2d10>=6)', 'hunger(5d10>=6, 2d10>=6)', 'hunger(3d10>=6, 3d10>=6)', 'hunger(3d10>=6, 2d10>=6)'],
    // What a person wrote stays: the difficulty, the spaces after it, the label and the rest.
    ['hunger(4d10, 2d10, 3)[Hunt]+1', 'hunger(5d10, 2d10, 3)[Hunt]+1', 'hunger(3d10, 3d10, 3)[Hunt]+1', 'hunger(3d10, 2d10, 3)[Hunt]+1'],
    ['hunger(d10,d10)', 'hunger(2d10, 1d10)', 'hunger(0d10, 2d10)', 'hunger(0d10, 1d10)'],
    // With no normal die left, there is one more, as an upgrade does.
    ['hunger(0d10>=6, 2d10>=6)', 'hunger(1d10>=6, 2d10>=6)', 'hunger(0d10>=6, 3d10>=6)', 'hunger(0d10>=6, 1d10>=6)'],
    ['2+hunger(0d10>=6, 1d10>=6)', '2+hunger(1d10>=6, 1d10>=6)', '2+hunger(0d10>=6, 2d10>=6)', '2'],
  ]) {
    assert.equal(press('vampire', 'normalDie', from)[0], normal, from);
    assert.equal(press('vampire', 'hungerDie', from)[0], hungry, from);
    assert.equal(templateOf('vampire', WORDS).back(from), back, from);
    for (const made of [from, normal, hungry]) assert.equal(formulaProblem(made, 'roll20'), null, made);
  }
  assert.deepEqual([find('vampire', 'normalDie').times('hunger(4d10, 2d10)'), find('vampire', 'hungerDie').times('hunger(4d10, 2d10)'), find('vampire', 'hungerDie').times('2d10')], [4, 2, 0]);
  // A target means something else in Foundry VTT, so the pool that starts there has none.
  assert.equal(find('vampire', 'hungerDie').press('6', 'fvtt'), 'hunger(5d10, 1d10)');
  // The dice of the damage go beside the pool, and are taken back before it.
  const { add, back } = templateOf('vampire', WORDS);
  assert.equal(add('hunger(1d10>=6, 1d10>=6)', 10, 'roll20'), 'hunger(1d10>=6, 1d10>=6)+1d10');
  assert.equal(back('hunger(1d10>=6, 1d10>=6)+1d10'), 'hunger(1d10>=6, 1d10>=6)');
  assert.equal(press('vampire', 'normalDie', '1d4')[0], 'hunger(1d10>=6, 0d10>=6)+1d4');
});

test('the difficulty of Vampire goes up by one, and after 7 there is none', () => {
  const POOL = 'hunger(4d10>=6, 2d10>=6';
  const button = find('vampire', 'hungerDifficulty');
  let formula = `${POOL})`;
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    formula = button.press(formula)!;
    assert.equal(formulaProblem(formula, 'roll20'), null, formula);
    seen.push(`${formula} ${button.on(formula)} ${button.times(formula)}`);
  }
  assert.deepEqual(seen, [...[1, 2, 3, 4, 5, 6, 7].map((n) => `${POOL}, ${n}) true ${n}`), `${POOL}) false 0`]);
  for (const [from, to] of [
    // With no pool, it starts one, and a number alone is how many dice it has.
    ['', 'hunger(1d10>=6, 0d10>=6, 1)'],
    ['6', 'hunger(6d10>=6, 0d10>=6, 1)'],
    ['1d4', 'hunger(1d10>=6, 0d10>=6, 1)+1d4'],
    // A harder one that was written is the last too, and what surrounds it stays.
    ['hunger(4d10, 2d10, 9)', 'hunger(4d10, 2d10)'],
    ['2+hunger(4d10,2d10,3)[Hunt]+1', '2+hunger(4d10, 2d10, 4)[Hunt]+1'],
    // One that is not a number alone is of the person.
    ['hunger(4d10, 2d10, dif)', 'hunger(4d10, 2d10, dif)'],
    ['hunger(4d10, 2d10, 2+1)', 'hunger(4d10, 2d10, 2+1)'],
  ]) assert.equal(button.press(from), to, from);
  assert.deepEqual([button.on('hunger(4d10, 2d10, dif)'), button.times('hunger(4d10, 2d10, dif)')], [true, 0]);
  assert.equal(button.press('6', 'fvtt'), 'hunger(6d10, 0d10, 1)');
  // A formula that is broken never holds the button.
  for (const broken of ['(2d6', 'hunger(', '1d6 kh3', '))', 'hunger(4d10, 2d10, 1, 2)']) assert.equal(typeof button.press(broken), 'string', broken);
  // The dice go on having the difficulty, and are what is taken back.
  assert.equal(press('vampire', 'hungerDie', `${POOL}, 3)`)[0], 'hunger(3d10>=6, 3d10>=6, 3)');
  assert.equal(templateOf('vampire', WORDS).back(`${POOL}, 3)`), 'hunger(3d10>=6, 2d10>=6, 3)');
});

test('the dice of successes add up, and a number alone is how many', () => {
  const [d6, year, vampire] = templateOf('successes', WORDS).buttons;
  assert.deepEqual([d6, year, vampire].map(({ text, written }) => [text, written]), [['d6 5+', '1d6>=5'], ['d6 6', '1d6>=6'], ['d10 6+', '1d10>=6']]);
  assert.equal(d6.press(''), '1d6>=5');
  assert.equal(d6.press('1d6>=5'), '2d6>=5');
  assert.equal(d6.press('12'), '12d6>=5');
  // The explosion that its button put is not lost, before or after the target.
  assert.equal(d6.press('2d6>=5!'), '3d6>=5!');
  assert.equal(d6.press('2d6!>=5'), '3d6!>=5');
  assert.equal(year.press('2d6>=5'), '2d6>=5+1d6>=6');
  assert.equal(explode('2d6>=5', 'roll20'), '2d6>=5!');
  const { back } = templateOf('successes', WORDS);
  assert.deepEqual(['3d6>=5', '2d6>=5!', '2d6!>=5+1', '1d6>=5'].map((f) => back(f)), ['2d6>=5', '1d6>=5!', '1d6!>=5+1', '']);
});

test('in Foundry VTT the buttons write its own notation', () => {
  const fvtt = reading('fvtt');
  // Once, with no end, and off: before a target, and never in one of its own or after another modifier.
  const states = (formula: string) => [formula, explode(formula, 'fvtt')!, explode(explode(formula, 'fvtt')!, 'fvtt')!].map((one) => [one, explosionOf(one, 'fvtt')]);
  assert.deepEqual(states('1d20+2d6[fire]'), [['1d20+2d6[fire]', 'off'], ['1d20+2d6xo[fire]', 'once'], ['1d20+2d6x[fire]', 'endless']]);
  assert.deepEqual(states('3d10cs>=8').map(([one]) => one), ['3d10cs>=8', '3d10xocs>=8', '3d10xcs>=8']);
  assert.equal(explode('3d10xcs>=8', 'fvtt'), '3d10cs>=8');
  assert.equal(explode('4d6max5', 'fvtt'), '4d6xomax5');
  for (const other of ['1d6x3', '1d6x>=5', '1d6xo>=5', '4d6kh3x', '4df']) assert.equal(explode(other, 'fvtt'), null, other);
  assert.equal(addDie('2d6x', 6), '3d6x');
  // The pools of successes.
  const { buttons, back } = templateOf('successes', WORDS, 'fvtt');
  const [d6, year] = buttons;
  assert.deepEqual([d6.written, d6.reads, playedWith(d6.written)], ['1d6cs>=5', ['fvtt'], 'Shadowrun']);
  assert.deepEqual(['', '12', '2d6cs>=5', '2d6xcs>=5'].map((f) => d6.press(f, 'fvtt')), ['1d6cs>=5', '12d6cs>=5', '3d6cs>=5', '3d6xcs>=5']);
  assert.equal(year.press('2d6cs>=5', 'fvtt'), '2d6cs>=5+1d6cs>=6');
  assert.deepEqual([back('3d6xcs>=5', 'fvtt'), back('1d6cs>=5', 'fvtt')], ['2d6xcs>=5', '']);
  const [fate] = templateOf('fate', WORDS, 'fvtt').buttons;
  assert.deepEqual([fate.text, fate.press(''), fate.on('4df+2')], ['4dF', '4df', true]);
  // Every button writes a formula that is read.
  for (const id of GAME_IDS)
    for (const { press, reads, symbols } of templateOf(id, WORDS, 'fvtt').buttons) {
      const made = press('', 'fvtt');
      if (made && !symbols) assert.equal(formulaProblem(markFor(made, fvtt, reads), 'fvtt'), null, `${id}: ${made}`);
    }
});

test('a formula of Foundry VTT goes to Roll20 only when it means the same there', () => {
  const fvtt = reading('fvtt');
  const wild = templateOf('savage', WORDS, 'fvtt').buttons.find(({ id }) => id === 'wild')!;
  assert.equal(markFor(wild.press('1d8x+1', 'fvtt')!, fvtt, wild.reads), 'wild(1d8!, 1d6!)+1|roll20');
  assert.equal(markFor('2d6x[Fire]+3d6kh2+bonus(1)', fvtt, ['roll20']), '2d6![Fire]+3d6kh2+bonus(1)|roll20');
  // These would count, reroll or explode in another way, and nothing would say so.
  for (const other of ['3d6cs>=5', '3d6cs6', '4d6r1', '4d6r<3', '1d6xo', '1d6x5', '4d6kh3x', '3d6ms3']) {
    const made = `${other}+bonus(1)`;
    assert.equal(markFor(made, fvtt, ['roll20']), made, other);
    assert.notEqual(formulaProblem(made, 'fvtt'), null, other);
  }
  // Dice Roller has two ways to explode, and Roll20 only one of them.
  assert.equal(markFor('1d6!i+bonus(1)', reading('obsidiandiceroller'), ['roll20']), '1d6!+bonus(1)|roll20');
});

test('a button that writes a text puts it at the end, with its sign', () => {
  for (const [formula, text, to] of [
    ['', '1d8+2', '1d8+2'],
    ['', '-1d4', '-1d4'],
    ['1d20', '1d8+2', '1d20+1d8+2'],
    ['1d20', '-1d4', '1d20-1d4'],
    ['1d20-1d4', '-1d4', '1d20-2d4'],
    ['1d20-1d4', '1d4', '1d20-1d4+1d4'],
    ['1d20+1d4', '+1d4', '1d20+2d4'],
    ['1d20 + d4', '2d4', '1d20 + 3d4'],
    ['1d4[Fire]', '1d4', '1d4[Fire]+1d4'],
    ['1d6', '1d6!', '1d6+1d6!'],
    ['12', '1d6', '12+1d6'],
    ['3', '2d6>=5', '6d6>=5'],
    ['1d20', '+5', '1d20+5'],
  ]) {
    assert.equal(addText(formula, text), to, `${formula} and ${text}`);
    assert.equal(formulaProblem(to, 'roll20'), null, to);
  }
});

test('the dice of symbols are joined, taken back and changed into better ones', () => {
  assert.equal(addSymbols('', '1g'), '1g');
  assert.equal(addSymbols('2g1p', '1g'), '3g1p');
  assert.equal(addSymbols('3', '1g'), '3g');
  assert.equal(addSymbols('ggp', '1y'), '2g1p1y');
  assert.equal(takeSymbol('3g2p'), '3g1p');
  assert.equal(takeSymbol('3g1p'), '3g');
  assert.equal(takeSymbol('1g'), '');
  assert.equal(upgrade('2g1p', 'ability', 'proficiency'), '1g1y1p');
  assert.equal(upgrade('1g1y1p', 'ability', 'proficiency'), '2y1p');
  // With none to change, there is one more.
  assert.equal(upgrade('2y1p', 'ability', 'proficiency'), '2y1p1g');
  assert.equal(upgrade('', 'difficulty', 'challenge'), '1p');
  // A `p` typed with the other letters is a proficiency die, and goes on being one.
  assert.equal(addSymbols('1a2p', '1p'), '1g2y1p');
  assert.equal(takeSymbol('5'), '');
  const { back, buttons } = templateOf('genesys', WORDS);
  assert.equal(back('2g1y', 'narrative'), '2g');
  assert.deepEqual([buttons.length, templateOf('starwars', WORDS).buttons.length], [8, 9]);
  assert.deepEqual(buttons.filter(({ symbols }) => !symbols), []);
});

test('the copy of a template writes what the template writes', () => {
  for (const id of GAME_IDS) {
    for (const notation of NOTATIONS) {
      const made = makeTemplate(definitionOf(id, WORDS, notation), WORDS);
      const game = templateOf(id, WORDS, notation);
      if (id !== 'savage') assert.deepEqual(made.buttons.map(({ id: one, text }) => [one, text]), game.buttons.map(({ id: one, text }) => [one, text]), id);
      else for (const [i, faces] of game.dice.entries()) assert.equal(made.buttons.filter((b) => b.id === 'add')[i].press(''), game.add('', faces, notation));
    }
  }
});

test('the template of a person has the buttons that were chosen, in their order', () => {
  assert.deepEqual(makeTemplate({ set: true, buttons: [] }, WORDS).dice, [2, 4, 6, 8, 10, 12, 20, 100]);
  const make = (...buttons: OwnButton[]) => makeTemplate({ set: false, buttons }, WORDS);
  const first = make({ text: 'Test', write: '3d6', first: true }, { text: '', write: '1d8+2' }, { ready: 'wild' });
  assert.deepEqual([first.dice, first.explosion, first.buttons.map(({ id, text }) => [id, text])], [[], false, [['base', 'Test'], ['add', '1d8+2'], ['wild', '']]]);
  const [test3d6] = first.buttons;
  assert.equal(test3d6.press('5'), '3d6+5');
  assert.equal(test3d6.on('3d6+5'), true);
  assert.equal(test3d6.press('3d6+5'), '5');
  assert.equal(first.back('3d6+5'), '5');
  assert.equal(makeTemplate({ set: true, buttons: [{ text: '', write: '3d6', first: true }] }, WORDS).add('3d6', 6, 'roll20'), '3d6+1d6');
  // More than one term, and more than one of them.
  const two = make({ text: '', write: '1d20+1d4', first: true }, { text: '', write: '2d10', first: true }).buttons;
  assert.equal(two[0].press('1d20+1d4+3'), '3');
  assert.equal(two[1].press('1d20+1d4'), '2d10+1d20+1d4');
  assert.equal(two[0].on('2d10+1d20+1d4'), true);
  // The marker of the text is the notation that reads it.
  const [marked] = make({ text: '', write: '1d6!i|diceroller' }).buttons;
  assert.deepEqual([marked.text, marked.reads], ['1d6!i', ['obsidiandiceroller']]);
  assert.equal(markFor('1d6!i', { selected: 'roll20' }, marked.reads), '1d6!i|diceroller');
  // Without a marker, it is right where it can be read.
  assert.deepEqual(make({ text: '', write: '1d6!i' }, { text: '', write: '1d12[Hope]' }).buttons.map(({ reads }) => reads), [['obsidiandiceroller'], ['roll20', 'fvtt', 'rpgdiceroller', 'avrae']]);
  // Dice of symbols.
  assert.deepEqual(make({ text: '', write: '2g1y' }, { text: '', write: '1b' }).buttons.map(({ symbols, kinds }) => [symbols, kinds]), [[true, []], [true, ['boost']]]);
  for (const id of READY_IDS) assert.equal(make({ ready: id }).buttons.length, id === 'explosion' ? 0 : 1, id);
});

test('the button of the explosion has no place among the others, and is not lost when there are many', () => {
  const button = { text: '', write: '1d6' };
  const read = (buttons: unknown[]) => readTemplates([{ id: 'own-1', name: 'Mine', set: true, buttons }])[0].buttons;
  assert.deepEqual(read([{ ready: 'explosion' }, button, { ready: 'explosion' }, { ready: 'wild' }]), [button, { ready: 'wild' }, { ready: 'explosion' }]);
  const full = read([...Array.from({ length: MOST_BUTTONS + 5 }, () => button), { ready: 'explosion' }]);
  assert.deepEqual([full.length, full.filter(isExplosion).length], [MOST_BUTTONS + 1, 1]);
});

test('the templates that were saved are read, and what is wrong in them goes away', () => {
  const good = { id: 'own-1', name: 'Mine', set: false, buttons: [{ text: 'Hit', write: '1d20', first: true }, { ready: 'wild' }] };
  assert.deepEqual(readTemplates([good]), [good]);
  assert.equal(readTemplate('own-1', readTemplates([good])), 'own-1');
  assert.equal(readTemplate('own-2', readTemplates([good])), 'basic');
  for (const bad of [undefined, null, 'x', {}, 3]) assert.deepEqual(readTemplates(bad), []);
  assert.deepEqual(readTemplates([null, 1, { ...good, id: 'dnd' }, { ...good, name: ' ' }, { ...good, buttons: 'x' }, { ...good, id: 7 }]), []);
  assert.deepEqual(readTemplates([good, { ...good, name: 'Again' }]).map(({ name }) => name), ['Mine']);
  const odd = { id: 'own-3', name: 'Odd', buttons: [null, 2, {}, { ready: 'none' }, { write: ' ' }, { write: 4 }, { write: '1d6', text: 3, first: 'yes' }] };
  assert.deepEqual(readTemplates([odd]), [{ id: 'own-3', name: 'Odd', set: true, buttons: [{ text: '', write: '1d6' }] }]);
  assert.equal(readTemplates([{ ...good, buttons: Array(500).fill({ ready: 'wild' }) }])[0].buttons.length, MOST_BUTTONS);
});
