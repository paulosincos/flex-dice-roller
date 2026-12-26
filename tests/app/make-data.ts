// Keeps what a version saves, for the tests of the versions after it: `node tests/app/make-data.ts 0.6.0 <folder>`, where
// the folder has the build of that version (`git archive 0.6.0`, then `npm run build`). It writes `tests/data/0.6.0`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Obsidian } from './obsidian.ts';

const [version, build] = process.argv.slice(2);
if (!version || !build) throw new Error('make-data.ts <version> <folder of its build>');

// Every setting is not the one it starts with. What a version does not know, it does not keep.
const SETTINGS = {
  showButton: false, showFormula: true, showRolls: true, rounding: 'up', signed: true, modFormula: false, modRolls: false, escapeMod: false, click: 'details', look: 'outline',
  historySize: 250, defaultCount: 2, defaultFaces: 8, formulas: { attack: '1d20+5', damage: '2d6+3' }, labels: { attack: 'Attack!' }, logFolder: 'Rolls', logName: 'Day {date}', redistribute: 'all', dice3d: 'computer', diceColor: '#c02020', version: 1,
};

const app = await Obsidian.start({ build: resolve(build), data: SETTINGS });
try {
  const plugin = `app.plugins.plugins['flex-dice-roller']`;
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  // The clicks roll, whatever the setting says. It is put back before the end.
  await app.eval(`void ('click' in ${plugin}.settings && (${plugin}.settings.click = 'roll'))`);
  await app.note('rolls.md', 'read');
  await app.eval(`document.querySelectorAll('.markdown-preview-view .flex-dice-roller-roll').forEach((e) => { if (!e.matches('.is-mod')) e.click(); })`);
  await sleep(500);
  // Marks that only some versions have.
  await app.eval(`(async () => {
    const p = ${plugin};
    const at = (i) => p.history[i];
    if (p.pinEntry) p.pinEntry(at(1).id, true);
    if (p.undone) p.undone([at(2).id]);
    if ('click' in p.settings) p.settings.click = ${JSON.stringify(SETTINGS.click)};
    await p.saveSettings();
  })()`);
  await sleep(1000);
  const to = resolve(import.meta.dirname, '..', 'data', version);
  mkdirSync(to, { recursive: true });
  for (const name of ['data.json', 'history.json']) {
    const from = join(app.pluginFolder, name);
    if (existsSync(from)) writeFileSync(join(to, name), `${JSON.stringify(JSON.parse(readFileSync(from, 'utf8')), null, 1)}\n`);
  }
} finally {
  await app.close();
}
