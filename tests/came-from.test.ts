import assert from 'node:assert/strict';
import test from 'node:test';
import { cameFrom } from '../src/came-from.ts';
import { reviewNote } from '../src/review.ts';
import { readRollCode } from '../src/roll-code.ts';

/** A vault with these folders, that remembers where it was looked at. */
const vault = (...folders: string[]) => {
  const asked: string[] = [];
  const adapter = { exists: (path: string) => (asked.push(path), Promise.resolve(folders.includes(path))) };
  return { asked, vault: { configDir: '.config', adapter } as unknown as Parameters<typeof cameFrom>[0] };
};

test('a vault says which plugin it had, by the folder of the plugin alone', async () => {
  assert.equal(await cameFrom(vault().vault), null);
  assert.equal(await cameFrom(vault('.config/plugins/dice-rolls').vault), 'Dice Rolls');
  const both = vault('.config/plugins/obsidian-dice-roller', '.config/plugins/dice-rolls');
  assert.equal(await cameFrom(both.vault), 'Dice Roller');
  assert.deepEqual(both.asked, ['.config/plugins/obsidian-dice-roller']);
});

test('the check skips the notes with no roll, and no other one', () => {
  const read = (code: string) => readRollCode(code, 'roll20');
  assert.deepEqual(reviewNote('`1d6!` and `code`', read), []);
  for (const text of ['`dice: 1d6!`', '`Dice: 1d6!`', '`dice-mod: 1d6!`', '```dice\nHit: 1d6!\n```']) assert.equal(reviewNote(text, read).length, 1, text);
});
