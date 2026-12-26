import assert from 'node:assert/strict';
import test from 'node:test';

import { endOf, newRoll } from '../src/insert.ts';

/** Asks for a roll with the part between the two `|` selected, and gives the note with the new selection between them. */
function insert(marked: string): string {
  const [before, chosen, after] = marked.split('|');
  const note = before + chosen + after;
  const end = before.length + chosen.length;
  const { from, text, select } = newRoll(note, before.length, end);
  return note.slice(0, from) + text.slice(0, select[0]) + '|' + text.slice(...select) + '|' + text.slice(select[1]) + note.slice(end);
}

test('what is selected is the formula, and the cursor goes after it', () => {
  assert.equal(insert('Hit: |2d6+3| now'), 'Hit: `dice: 2d6+3`|| now');
  assert.equal(insert('Hit: | 2d6 | now'), 'Hit: `dice: 2d6`|| now');
});

test('with nothing selected it is a 1d20, ready to be typed over', () => {
  assert.equal(insert('Hit: || now'), 'Hit: `dice: |1d20|` now');
  assert.equal(insert('Hit:|  |now'), 'Hit:`dice: |1d20|`now');
});

test('several lines stay, and the roll goes after them', () => {
  assert.equal(insert('|2d6\n1d4| end'), '2d6\n1d4`dice: |1d20|` end');
});

test('in a table, a pipe is escaped', () => {
  const table = 'x\n\n| A |\n| --- |\n| ';
  const { from, text, select } = newRoll(`${table}1d6|avg |`, table.length, table.length + 7);
  assert.deepEqual([from, text, select], [table.length, '`dice: 1d6\\|avg`', [16, 16]]);
});

test('the cursor goes to the end of the text, by the lines that it has', () => {
  assert.deepEqual(endOf({ line: 4, ch: 2 }, 'abc'), { line: 4, ch: 5 });
  assert.deepEqual(endOf({ line: 4, ch: 2 }, 'a\nb\ncd'), { line: 6, ch: 2 });
  assert.deepEqual(endOf({ line: 4, ch: 2 }, ''), { line: 4, ch: 2 });
});
