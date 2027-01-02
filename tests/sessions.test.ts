import assert from 'node:assert/strict';
import test from 'node:test';

import type { HistoryEntry } from '../src/entry.ts';
import { suggestName } from '../src/names.ts';
import { appended, logLine, logPath } from '../src/rolllog.ts';
import { sessionStart, sessionsOf } from '../src/sessions.ts';

const HOUR = 60 * 60 * 1000;
const at = (hour: number): HistoryEntry => ({ id: String(hour), formula: '1d20', at: hour * HOUR });

test('a session ends after four hours with no roll', () => {
  const sessions = sessionsOf([at(30), at(26), at(23), at(18.9), at(1)]);
  assert.deepEqual(sessions.map((s) => [s.id, s.start / HOUR, s.entries.length]), [['23', 23, 3], ['18.9', 18.9, 1], ['1', 1, 1]]);
  assert.deepEqual(sessionsOf([]), []);
  assert.equal(sessionStart([at(30), at(26)], 34 * HOUR), 26 * HOUR);
  assert.equal(sessionStart([at(30), at(26)], 34.1 * HOUR), 34.1 * HOUR);
});

test('the note of rolls has the day its session started, and a name a file can have', () => {
  const start = new Date(2026, 11, 5, 23, 50).getTime();
  assert.equal(logPath('Dice rolls', 'Rolls {date}', start), 'Dice rolls/Rolls 2026-12-05.md');
  assert.equal(logPath('/a/../b\\c/', 'x: {date}#1.md', start), 'a/b/c/x 2026-12-051.md');
  assert.equal(logPath('', ' ? ', start), 'Rolls 2026-12-05.md');
});

test('each roll is a line at the end', () => {
  const time = new Date(2026, 11, 5, 9, 4).getTime();
  assert.equal(logLine(time, 'Session 12', '1d20 → [7] = 7'), '- 09:04 · [[Session 12]] · 1d20 → [7] = 7');
  assert.equal(logLine(time, null, 'a\n b'), '- 09:04 · a b');
  assert.deepEqual(['', 'x', 'x\n'].map((note) => appended(note, '- y')), ['- y\n', '\n- y\n', '- y\n']);
});

test('the name for formulas comes from the one of the button', () => {
  const none = () => false;
  assert.equal(suggestName('Ataque furtivo', none), 'Ataque_furtivo');
  assert.equal(suggestName('Poção (maior)!', none), 'Pocao_maior');
  assert.equal(suggestName('攻撃', none), 'formula_1');
  assert.equal(suggestName('攻撃', (n) => n === 'formula_1'), 'formula_2');
  assert.equal(suggestName('attack', (n) => n === 'attack'), 'attack_2');
  // Dice Roller reads a lone F as a Fate die.
  assert.equal(suggestName('F', none), 'F_2');
  // What reads as dice, or starts with a digit, is not a name.
  for (const label of ['d20', '2 swords', '3d6', '']) assert.match(suggestName(label, none), /^[A-Za-z_]\w*$/, label);
});
