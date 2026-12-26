import assert from 'node:assert/strict';
import test from 'node:test';

import { blockPlaceAt, blockPlaces, numbersOf, readBlock, readLine } from '../src/block.ts';
import { readRollCode } from '../src/roll-code.ts';
import { reviewNote } from '../src/review.ts';

const roll = (line: string) => {
  const read = readLine(line);
  assert.equal(read?.kind, 'roll', line);
  return read?.kind === 'roll' ? [read.name, read.code] : [];
};

test('a line has a name before the first colon with a space after it', () => {
  assert.deepEqual(roll('Attack: 1d20+4'), ['Attack', 'dice: 1d20+4']);
  assert.deepEqual(roll('  ⚔️ Long sword : 1d8  '), ['⚔️ Long sword', 'dice: 1d8']);
  assert.deepEqual(roll('1d20+4'), [null, 'dice: 1d20+4']);
  assert.deepEqual(roll('Time 10:30: 1d4'), ['Time 10:30', 'dice: 1d4']);
  // Not the colon of a label or of a link.
  assert.deepEqual(roll('1d6|label(a: b)'), [null, 'dice: 1d6|label(a: b)']);
  assert.deepEqual(roll('[[My: note]]|list'), [null, 'dice: [[My: note]]|list']);
  assert.deepEqual(roll('Loot: [[Bags^goblin]]'), ['Loot', 'dice: [[Bags^goblin]]']);
});

test('a roll that was pasted works', () => {
  assert.deepEqual(roll('dice: 1d6'), [null, 'dice: 1d6']);
  assert.deepEqual(roll('`dice: 1d6|avg`'), [null, 'dice: 1d6|avg']);
  assert.deepEqual(roll('Hit: `dice: 1d6`'), ['Hit', 'dice: 1d6']);
  assert.deepEqual(roll('Hit: dice: 1d6'), ['Hit', 'dice: 1d6']);
  for (const code of ['dice+: 1d6', '`dice-mod: 1d6`', 'Hit: dice+: 1d6 → [3] = 3']) assert.equal(readLine(code)?.kind, 'writes', code);
});

test('titles, rules and tags', () => {
  assert.deepEqual(readBlock('# Goblin\nAttack: 1d20\n\n---\n#npc\n'), [
    { kind: 'title', text: 'Goblin' },
    { kind: 'roll', name: 'Attack', code: 'dice: 1d20', text: 'Attack: 1d20' },
    { kind: 'rule' },
    { kind: 'roll', name: null, code: 'dice: #npc', text: '#npc' },
  ]);
  assert.deepEqual(readBlock(''), []);
});

const NOTE = ['Text `dice: 1d6`', '```dice', 'Hit: 1d6', '# One', '1d4', '```', '```js', 'Hit: 1d6', '```', '> [!info]', '> ~~~dice', '> Hit: 1d6', '> ~~~', '- a', '  ````dice', '  1d4', '  ```', '  1d4', '  ````'].join('\n');

test('the lines of the blocks of a note, wherever they are', () => {
  const places = blockPlaces(NOTE);
  assert.deepEqual(places.map(({ text, nth }) => [text, nth]), [['Hit: 1d6', 0], ['1d4', 0], ['Hit: 1d6', 1], ['1d4', 1], ['```', 0], ['1d4', 2]]);
  for (const { text, from, to } of places) assert.equal(NOTE.slice(from, to), text);
  assert.deepEqual(blockPlaces('```dice'), []);
  assert.equal(blockPlaceAt(NOTE, NOTE.indexOf('> Hit') + 1)?.nth, 1);
  assert.equal(blockPlaceAt(NOTE, NOTE.indexOf('# One')), null);
  assert.equal(blockPlaceAt(NOTE, 3), null);
});

test('the numbers of the lines of a block', () => {
  assert.deepEqual(numbersOf(NOTE, ['Hit: 1d6', '1d4'], 0), [0, 0]);
  assert.deepEqual(numbersOf(NOTE, ['Hit: 1d6'], NOTE.indexOf('> [!info]')), [1]);
  assert.equal(numbersOf(NOTE, ['1d8'], 0), null);
  assert.equal(numbersOf(NOTE, ['Hit: 1d6'], NOTE.indexOf('- a')), null);
});

test('the review of the rolls reads the blocks', () => {
  const found = reviewNote('```dice\nBoom: 1d6!\nPlain: 2d6\n```', (code) => readRollCode(code));
  assert.deepEqual(found.map(({ formula }) => formula), ['1d6!']);
});
