import assert from 'node:assert/strict';
import test from 'node:test';

import { applyChanges, editsOf, undoChanges } from '../src/undo.ts';

const note = 'a `dice-mod: 1d6` b `dice-mod: 1d4` c';
const changes = [
  { from: 2, to: 17, text: '1d6 → 5' },
  { from: 20, to: 35, text: '2' },
];
const written = applyChanges(note, changes);
const edits = editsOf(note, changes);
const undo = (text: string) => {
  const back = undoChanges(text, edits);
  return back && applyChanges(text, back);
};

test('what was written is taken back', () => {
  assert.equal(written, 'a 1d6 → 5 b 2 c');
  assert.equal(undo(written), note);
});

test('text typed above, below or between does not get in the way, or stops all of it', () => {
  assert.equal(undo(`New line\n${written} end`), `New line\n${note} end`);
  // Between two results they are no longer where they were in relation to each other.
  assert.equal(undo('a 1d6 → 5 bb 2 c'), null);
});

test('a result that was changed is left alone', () => {
  assert.equal(undo('a 1d6 → 6 b 2 c'), null);
  assert.equal(undo(''), null);
  assert.equal(undoChanges(written, []), null);
});

test('what is around a result tells it from an equal text', () => {
  const text = '5 and `dice-mod: 1d6`';
  const made = editsOf(text, [{ from: 6, to: text.length, text: '5' }]);
  assert.equal(applyChanges(text, [{ from: 6, to: text.length, text: '5' }]), '5 and 5');
  for (const typed of ['', '012', '0123456789', 'A line with 5 dice.\n']) {
    const now = `${typed}5 and 5`;
    const back = undoChanges(now, made);
    assert.equal(back && applyChanges(now, back), `${typed}${text}`, typed);
  }
  // Nothing says which one it was.
  assert.equal(undoChanges('x5x5x', made), null);
});

test('of two equal results, the nearest is taken back', () => {
  const [edit] = editsOf('x', [{ from: 0, to: 1, text: '7' }]);
  assert.deepEqual(undoChanges('7 7', [edit]), [{ from: 0, to: 1, text: 'x' }]);
  assert.deepEqual(undoChanges('7 7', [{ ...edit, at: 2 }]), [{ from: 2, to: 3, text: 'x' }]);
});
