/**
 * The real plugins that this one works with. They are not in the repository: `OTHER_PLUGINS` is a folder with one folder
 * for each (`main.js`, `manifest.json` and `styles.css` of their releases), and without it these are skipped.
 */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const folder = process.env.OTHER_PLUGINS;
const skip = folder ? false : 'OTHER_PLUGINS is not set';
let app: Obsidian;
const plugin = `app.plugins.plugins['flex-dice-roller']`;
const SCREEN = `app.workspace.getLeavesOfType('ttrpg-tools-screen-view')`;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

before(async () => {
  if (!folder) return;
  const statblock = '```statblock\nname: Ogre\nhp: 59\nhit_dice: 7d10+21\nstats: [19, 8, 16, 5, 7, 7]\nactions:\n  - name: Club\n    desc: "Melee: +6 to hit. Hit: 13 (2d8+4) damage."\n```\n';
  app = await Obsidian.start({
    plugins: readdirSync(folder).map((name) => join(folder, name)),
    notes: { 'ogre.md': statblock, 'fight.md': '```encounter\nname: Cave\ncreatures:\n  - 1d4+1: Goblin, 7, 15, 2\n```\n', 'roll.md': '`dice: 2d20kh1+5|label(Attack)`\n\nend\n' },
  });
  await app.until(`['ttrpg-tools-screen', 'initiative-tracker', 'obsidian-5e-statblocks'].every((id) => app.plugins.plugins[id])`, 15000);
});
after(() => app?.close());

test('the window of Player Screen shows a roll', { skip }, async () => {
  await app.note('roll.md', 'live');
  await app.eval(`void app.workspace.activeEditor.editor.setCursor(0, 5)`);
  await app.until(`${plugin}.screen.there`);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll-here-screen')`);
  await app.until(`${SCREEN}[0]?.view.containerEl.querySelector('.flex-dice-roller-stage.is-landed')`, 12000);
  await app.otherWindow('player-screen');
  assert.match(await app.eval<string>(`${SCREEN}[0].view.containerEl.querySelector('.flex-dice-roller-stage__text').textContent`), /^Attack/);
  await sleep(500);
  assert.equal(await app.eval(`activeDocument === document`), true);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:show-last-screen')`);
  await app.until(`${SCREEN}[0]?.view.containerEl.querySelector('.flex-dice-roller-stage.is-landed')`, 12000);
  assert.equal(await app.eval(`${SCREEN}.length`), 1);
  await app.eval(`(() => { for (const leaf of ${SCREEN}) leaf.detach(); })()`);
  await sleep(500);
});

test('Fantasy Statblocks rolls with no Dice Roller', { skip }, async () => {
  await app.until(`window.DiceRoller`, 5000);
  await app.eval(`(async () => { const p = app.plugins.plugins['obsidian-5e-statblocks']; p.settings.useDice = true; await p.saveSettings?.(); })()`);
  await app.note('ogre.md', 'read');
  await app.until(`document.querySelector('.statblock .flex-dice-roller-roll')`, 6000);
  await app.screenshot('ogre');
  await app.click('.statblock .flex-dice-roller-roll');
  await sleep(300);
  assert.match(await app.eval<string>(`document.querySelector('.statblock .flex-dice-roller-roll').textContent`), /\d/);
});

test('Initiative Tracker rolls with no Dice Roller', { skip }, async () => {
  await app.note('fight.md', 'read');
  await sleep(800);
  await app.screenshot('fight');
  assert.equal(await app.eval(`app.plugins.plugins['initiative-tracker'].canUseDiceRoller`), true);
  const rolled = await app.eval<number>(`app.plugins.plugins['initiative-tracker'].getInitiativeValue(2)`);
  assert.ok(rolled >= 3 && rolled <= 22, String(rolled));
  assert.ok(await app.eval(`document.querySelectorAll('.encounter-instance .flex-dice-roller-roll, .encounter-container .flex-dice-roller-roll').length`));
});
