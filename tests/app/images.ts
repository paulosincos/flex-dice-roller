// Makes the images of the docs: `npm run build`, then `SHOTS=docs/images node tests/app/images.ts`. The dice are
// rolled each time, so look at them before they are committed. The one of the second screen needs `OTHER_PLUGINS`, as in
// `others.app.ts`.
import { join } from 'node:path';
import { Obsidian } from './obsidian.ts';

const NOTE = `The ogre swings its club: \`dice: 1d20+6\` against your armor, and then \`dice: 2d8+4\`.

Ability scores: \`dice: repeat(6, 4d6dl1)\`

Advantage on a skill check: \`dice: 2d20kh1+5|form\`

Attack and damage: \`dice: each({1d20+5[Attack], 2d6+3[Damage]})\`

Savage Worlds: \`dice: wild(1d8!, 1d6!)+2\`
`;

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const others = process.env.OTHER_PLUGINS;
const app = await Obsidian.start({ plugins: others ? [join(others, 'screen')] : [], data: { version: 3, template: 'dnd', showFormula: true, showRolls: false, formulas: { attack: '1d20+5', damage: '2d6+3', initiative: '1d20+2' }, labels: { attack: 'Attack', damage: 'Damage', initiative: 'Initiative' } } });
try {
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const box = (selector: string, pad = 0) =>
    app.eval<{ x: number; y: number; width: number; height: number }>(`(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: b.x - ${pad}, y: b.y - ${pad}, width: b.width + ${2 * pad}, height: b.height + ${2 * pad} }; })()`);
  await app.eval(`(async () => { await app.vault.create('Session 12.md', ${JSON.stringify(NOTE)}); app.workspace.leftSplit.collapse(); })()`);
  await app.rolled('Session 12.md', 'read');
  await sleep(500);
  const page = await box('.workspace-leaf.mod-active .markdown-preview-sizer');
  const last = await box('.workspace-leaf.mod-active .markdown-preview-section > div:last-of-type');
  await app.screenshot('note', { ...page, x: page.x - 16, width: page.width + 32, height: Math.min(page.height, last.y + last.height - page.y + 16) });

  await app.hover('.markdown-preview-view .flex-dice-roller-roll', 2);
  await sleep(900);
  const details = await box('.flex-dice-roller-popover', 12);
  await app.screenshot('details', details);
  await app.key('Escape');

  // A block, with each of its lines rolled.
  await app.eval(`(async () => { ${plugin}.settings.dice3d = 'off'; await app.vault.create('Wolf.md', '\`\`\`dice\\n# Wolf\\nInitiative: 1d20+2\\nBite: 1d20+4\\nBite damage: 2d4+2\\n---\\nPerception: 2d20kh1+3\\n\`\`\`\\n\\nend'); })()`);
  await app.note('Wolf.md', 'read');
  await app.send('Emulation.setDeviceMetricsOverride', { width: 560, height: 500, deviceScaleFactor: 2, mobile: false });
  await app.until(`document.querySelector('.markdown-preview-view .flex-dice-roller-block')`);
  await app.click('.markdown-preview-view .flex-dice-roller-block__head button', 0);
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 540, y: 480 });
  await sleep(1200);
  await app.eval(`document.activeElement.blur()`);
  await app.screenshot('block', await box('.markdown-preview-view .flex-dice-roller-block', 12));
  await app.send('Emulation.clearDeviceMetricsOverride');
  await app.eval(`(async () => { await ${plugin}.changeHistory((h) => h.slice(4)); })()`);

  // The first image of the README moves: `frames.txt` has its frames for ffmpeg, which makes the GIF:
  // ffmpeg -f concat -i frames.txt -vf "fps=20,scale=732:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" roll.gif
  await app.eval(`(async () => { ${plugin}.settings.dice3d = 'on'; await app.vault.create('Ogre.md', 'The door falls, and the ogre behind it is not happy.\\n\\nIts club: \`dice: 1d20+6\`\\n\\nDamage: \`dice: 2d8+4\`\\n\\n&nbsp;'); })()`);
  await app.note('Ogre.md', 'read');
  await app.send('Emulation.setDeviceMetricsOverride', { width: 732, height: 400, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const ogre = await box('.workspace-leaf.mod-active .markdown-preview-view');
  await app.film('roll', { ...ogre, width: ogre.width - 14, height: 400 - ogre.y - 30 }, async () => {
    await sleep(500);
    for (const i of [0, 1]) {
      await app.click('.markdown-preview-view .flex-dice-roller-roll', i);
      await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 120 });
      await app.until(`!${plugin}.tray.flying`);
      await sleep(1100);
    }
    await sleep(700);
  });
  await app.send('Emulation.clearDeviceMetricsOverride');
  await app.eval(`(async () => { ${plugin}.tray.stop(); await ${plugin}.changeHistory((h) => h.slice(2)); })()`);

  // The 3D dice, below the roll.
  await app.eval(`(async () => { ${plugin}.settings.dice3d = 'on'; await app.vault.create('Session 13.md', 'A new hero: \`dice: 4d6dl1+1d20|form|rolls\`'); })()`);
  await app.rolled('Session 13.md', 'read');
  await app.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 400, deviceScaleFactor: 2, mobile: false });
  await sleep(500);
  await app.click('.markdown-preview-view .flex-dice-roller-roll', 0);
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 500, y: 200 });
  await app.until(`!${plugin}.tray.flying`);
  await sleep(200);
  const leaf = await box('.workspace-leaf.mod-active .markdown-preview-view');
  await app.screenshot('dice', { ...leaf, height: 400 - leaf.y - 30 });
  await app.send('Emulation.clearDeviceMetricsOverride');
  await app.eval(`(async () => { ${plugin}.settings.dice3d = 'off'; ${plugin}.tray.stop(); await ${plugin}.changeHistory((h) => h.slice(1)); })()`);
  await app.rolled('Session 12.md', 'read');

  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); app.workspace.rightSplit.setSize?.(320); })()`);
  await sleep(500);
  for (const i of [1, 2, 0]) {
    await app.click('.flex-dice-roller-roller__saved button', i);
    await sleep(200);
  }
  await app.click('.flex-dice-roller-history .flex-dice-roller-card__formula', 0);
  await sleep(300);
  await app.eval(`(async () => { const p = app.plugins.plugins['flex-dice-roller']; const text = () => ''; p.log('4d6+5', p.rollWith('4d6+5', 'roll20', '', text).outcome, 'roll20'); p.editEntry(p.history[0]); p.history.length; })()`);
  await sleep(500);
  await app.click('.flex-dice-roller-edit__part button[aria-label="One more"]', 1);
  await app.click('.flex-dice-roller-edit__die', 1);
  await app.eval(`document.activeElement.blur()`);
  await app.screenshot('edit', await box('.modal'));
  await app.key('Escape');
  await sleep(300);
  await app.eval(`app.plugins.plugins['flex-dice-roller'].changeHistory((h) => h.slice(1))`);
  await sleep(300);

  await app.eval(`document.activeElement.blur()`);
  const panel = await box('.flex-dice-roller-history');
  await app.screenshot('panel', { ...panel, height: Math.min(panel.height, 566) });

  if (others) {
    const stage = `app.workspace.getLeavesOfType('ttrpg-tools-screen-view')[0]?.view.containerEl.querySelector('.flex-dice-roller-stage.is-landed')`;
    await app.eval(`(async () => { await app.vault.create('Session 14.md', '\`dice: 2d20kh1+1d6+5|label(Attack)\`\\n\\nend'); })()`);
    await app.note('Session 14.md', 'live');
    await app.eval(`void app.workspace.activeEditor.editor.setCursor(0, 5)`);
    await app.until(`${plugin}.screen.there`);
    await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll-here-screen')`);
    await app.until(stage, 12000);
    const seen = await app.eval<{ width: number; height: number }>(`(({ width, height }) => ({ width, height }))(${stage}.getBoundingClientRect())`);
    await app.otherWindow('second-screen', { x: 0, y: seen.height * 0.2, width: seen.width, height: seen.height * 0.6 });
    await app.eval(`(() => { app.workspace.getLeavesOfType('ttrpg-tools-screen-view')[0].detach(); ${plugin}.notes.details.close(); })()`);
    await sleep(500);
  }

  // The colors, with a rule of a person.
  // As high as the whole list and the dice.
  await app.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1000, deviceScaleFactor: 1, mobile: false });
  await app.eval(`(() => {
    const p = ${plugin};
    p.settings.diceRules.push({ id: 'fire', name: 'Fire damage', color: '#d03030', when: [{ what: 'label', value: 'fire' }] });
    const b = { setButtonText: () => b, onClick: (f) => (f(), b) };
    app.setting.pluginTabs.find((x) => x.id === 'flex-dice-roller').colorsRow({ addButton: (f) => f(b) });
    const i = document.querySelector('.flex-dice-roller-colors__try input');
    i.value = '1d20!+wild(1d8!, 1d6!)+2d6[fire]+1d2'; i.dispatchEvent(new Event('input'));
  })()`);
  await app.until(`(() => { const s = document.querySelector('.flex-dice-roller-colors canvas').getAttribute('aria-label'); if (s?.includes('Fire') && s.includes('explosion')) return true; document.querySelector('.flex-dice-roller-colors [aria-label="Roll again"]').click(); return false; })()`);
  await app.eval(`document.activeElement.blur()`);
  await app.screenshot('colors', await box('.modal'));
} finally {
  await app.close();
}
