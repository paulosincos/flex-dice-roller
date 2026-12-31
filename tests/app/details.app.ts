// What 0.4 brought: details, menu, undo, long press, keyboard and results kept in the note.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { forgotten } from './memory.ts';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start();
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const READ = '.markdown-preview-view .flex-dice-roller-roll';
const LIVE = '.cm-content .flex-dice-roller-roll';
const DETAILS = '.flex-dice-roller-details';
const MODES = [['read', READ], ['live', LIVE]] as const;
const action = (id: string) => `${DETAILS} button[data-action="${id}"]`;
const count = () => app.eval<number>(`${plugin}.history.length`);
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent)`);
const text = async (selector: string, index = 0) => (await texts(selector))[index];
const shown = (selector: string) => app.eval<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`);
const gone = (selector: string) => app.until(`!document.querySelector(${JSON.stringify(selector)})`);
const appears = (selector: string) => app.until(`!!document.querySelector(${JSON.stringify(selector)})`);
/** The editor of Obsidian saves a note with its own line ends. */
const READ_NOTE = `app.vault.adapter.read('details.md').then((t) => t.replace(/\\r\\n/g, '\\n'))`;
const noteText = () => app.eval<string>(READ_NOTE);
const noteHas = (part: string) => app.until(`app.vault.adapter.read('details.md').then((t) => t.includes(${JSON.stringify(part)}))`);
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** The mouse goes away from every roll. */
const away = () => app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
const menuItem = async (name: string) => {
  const items = await texts('.menu .menu-item');
  const at = items.findIndex((item) => item.startsWith(name));
  assert.ok(at >= 0, `${name} in ${items.join(' | ')}`);
  await app.click('.menu .menu-item', at);
};

for (const [mode, selector] of MODES) {
  test(`a long press opens the sheet and does not roll, in ${mode} mode of a phone`, async (t) => {
    await app.phone(true);
    // What fails here must not leave a phone for the tests after it.
    t.after(() => app.phone(false));
    await app.rolled('details.md', mode);
    const before = await count();
    const result = await text(selector);
    await app.touch(selector, 0, 700);
    // The sheet comes up with an animation.
    await sleep(700);
    const open = await shown(`.flex-dice-roller-sheet ${DETAILS}`);
    const selected = await app.eval<string>(`String(getSelection())`);
    const after = await count();
    const same = await text(selector);
    await app.screenshot(`sheet-${mode}`);
    // Roll again and undo, with the sheet open.
    await app.click(action('again'));
    await app.screenshot(`sheet-again-${mode}`);
    const rolled = await count();
    await app.click(action('undo'));
    const back = await text(selector);
    const stays = await shown(DETAILS);
    await app.key('Escape');
    await sleep(700);
    const closed = !(await shown(DETAILS));
    // A mouse over a roll does not open the sheet, which would cover it.
    await app.hover(selector, 2);
    await sleep(500);
    assert.equal(await shown(DETAILS), false);
    // A tap still rolls, and a finger that moves is a scroll.
    await app.touch(selector, 0);
    const tapped = await count();
    assert.deepEqual({ open, selected, after, same }, { open: true, selected: '', after: before, same: result });
    assert.deepEqual({ rolled, back, stays, closed, tapped }, { rolled: before + 1, back: result, stays: true, closed: true, tapped: before + 2 });
  });

  test(`hover, menu and undo with a mouse, in ${mode} mode`, async () => {
    await app.rolled('details.md', mode);
    await away();
    const first = await text(selector);
    const before = await count();
    await app.hover(selector);
    await appears(`.flex-dice-roller-popover`);
    await app.screenshot(`popover-${mode}`);
    // The mouse goes into the details, and they stay.
    await app.hover(`${DETAILS}__formula`);
    await sleep(600);
    assert.ok(await shown(DETAILS));
    await away();
    await gone(DETAILS);
    assert.equal(await count(), before);

    await app.click(selector, 0, { button: 'right' });
    await app.screenshot(`menu-${mode}`);
    await menuItem('Roll with advantage');
    await app.until(`${plugin}.history[0].formula === '2d20kh1+5'`);
    await app.click(selector, 0, { button: 'right' });
    // The menu has the result alone, with no sign of a highest or lowest face.
    await menuItem(`Undo: back to ${first.replace(/[▲▼]/gu, '')}`);
    await app.until(`${plugin}.history[0].undone === true`);
    assert.equal(await text(selector), first);
    await app.click(selector, 0, { button: 'right' });
    await menuItem('Open in the history').catch((e: Error) => assert.match(e.message, /Open in the history/));
    await app.key('Escape');
    await away();
  });

  test(`a dice+ writes at the click, and Undo and the menu take it back, in ${mode} mode`, async () => {
    await app.rolled('details.md', mode);
    const original = await noteText();
    const at = (await texts(selector)).findIndex((t) => t === '+4');
    assert.ok(at >= 0);
    await app.click(selector, at);
    await noteHas('`dice+: 3d1+1|signed → [1, 1, 1]+1 → +4`');
    await app.until(`document.querySelectorAll('${selector} .flex-dice-roller-pin').length === 1`);
    // Rolled again: only the result changes, and the menu goes back by one.
    await app.click(selector, at);
    await app.until(`${plugin}.rolls.before('["details.md","dice+: 3d1+1|signed",0]')?.kept === '[1, 1, 1]+1 → +4'`);
    await app.screenshot(`kept-${mode}`);
    for (let i = 0; i < 2; i++) {
      await app.click(selector, at, { button: 'right' });
      await menuItem('Undo');
      await sleep(300);
    }
    await app.until(`${READ_NOTE}.then((t) => t === ${JSON.stringify(original)})`);
    // In a table the pipes are escaped.
    const cell = (await texts(selector)).findIndex((t) => t.startsWith('2d1'));
    if (mode === 'read') {
      await app.click(selector, cell);
      await noteHas('| `dice+: 2d1\\|form → [1, 1] → 2` |');
      // The notices of the other rolls are before it.
      await app.click('.flex-dice-roller-undo', (await texts('.flex-dice-roller-undo')).length - 1);
      await app.until(`${READ_NOTE}.then((t) => t === ${JSON.stringify(original)})`);
    }
    await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
    await away();
  });
}

test('the pin of a kept result is never alone in a line', async () => {
  // The last one keeps a result that is not of its formula, with the sign of it before the pin.
  const kept = 'Kept: `dice+: 3d6+5 → [2, 4, 6]+5 = 17` and `dice+: 1d20 → [7] = 7` and `dice+: 1d20 → 1d20+2 → [5]+2 → 7`';
  await app.eval(`(async () => { await app.vault.create('pin.md', ${JSON.stringify(kept)}); })()`);
  await app.note('pin.md', 'read');
  const alone = await app.eval<number[]>(`(() => {
    const pins = [...document.querySelectorAll('.markdown-preview-view .flex-dice-roller-marks')];
    const box = pins[0].closest('p');
    const out = [];
    for (let width = 60; width < 420; width += 3) {
      box.style.width = width + 'px';
      if (pins.some((pin) => pin.getBoundingClientRect().top > [...pin.previousElementSibling.getClientRects()].pop().bottom - 2)) out.push(width);
    }
    return out;
  })()`);
  assert.deepEqual(await app.eval(`[...document.querySelectorAll('.markdown-preview-view .flex-dice-roller-marks')].map((m) => m.children.length)`), [1, 1, 2]);
  await app.eval(`document.querySelector('.markdown-preview-view .flex-dice-roller-marks').closest('p').style.width = ''`);
  await app.screenshot('pin');
  assert.deepEqual(alone, []);
});

test('the details close when the note changes under the mouse', async () => {
  await app.rolled('details.md', 'read');
  await away();
  await app.hover(READ);
  await appears('.flex-dice-roller-popover');
  await app.note('edit.md', 'read');
  await gone(DETAILS);
});

test('the keyboard rolls, opens the details and gets back', async () => {
  await app.rolled('details.md', 'read');
  await app.eval(`document.querySelector('${READ}').focus()`);
  const before = await count();
  await app.key('Enter', { text: '\r' });
  assert.equal(await count(), before + 1);
  await app.key('Enter', { modifiers: 8, text: '\r' });
  assert.ok(await app.eval(`document.querySelector('${DETAILS}').contains(document.activeElement)`));
  await app.key('Escape');
  assert.equal(await shown(DETAILS), false);
  assert.ok(await app.eval(`document.activeElement === document.querySelector('${READ}')`));
  assert.equal(await count(), before + 1);
});

test('the commands work on the roll where the cursor is', async () => {
  await app.rolled('details.md', 'live');
  await app.eval(`(() => { const { editor } = app.workspace.activeEditor; editor.focus(); editor.setCursor(editor.offsetToPos(editor.getValue().indexOf('1d20+5') + 2)); })()`);
  const before = await count();
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll-here')`);
  await appears('.flex-dice-roller-popover');
  assert.equal(await count(), before + 1);
  await app.screenshot('at-cursor');
  await app.key('Escape');
  await gone(DETAILS);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:details-here')`);
  await appears('.flex-dice-roller-popover');
  assert.equal(await count(), before + 1);
  await app.key('Escape');
  assert.equal(await app.eval(`document.querySelector('.cm-content').contains(document.activeElement)`), true);
});

test('a roll with a change counts once, and the note stays', async () => {
  await app.rolled('details.md', 'read');
  const original = await noteText();
  await app.click(READ, 0, { button: 'right' });
  await menuItem('Change and roll');
  await appears('.flex-dice-roller-modal input');
  await app.eval(`(() => { const i = document.querySelector('.flex-dice-roller-modal input'); i.value = '7d1'; i.dispatchEvent(new Event('input')); })()`);
  await app.screenshot('change');
  await app.key('Enter', { text: '\r' });
  await app.until(`document.querySelector('${READ}').textContent === '7'`);
  assert.equal(await shown('.flex-dice-roller-modal'), false);
  // It is not a result of the formula in the note, and says so until the next roll of that one.
  const why = () => app.eval<string | null>(`document.querySelector('${READ}').querySelector('.flex-dice-roller-changed')?.getAttribute('aria-label') ?? null`);
  assert.equal(await why(), 'Rolled once with a change: it is not a result of 1d20+5, the formula in the note.');
  await away();
  await app.hover(READ);
  await appears('.flex-dice-roller-popover');
  assert.match(await app.eval<string>(`document.querySelector('${DETAILS}').textContent`), /it is not a result of 1d20\+5/);
  await app.screenshot('changed');
  await away();
  await app.click(READ, 0);
  assert.equal(await why(), null);
  assert.equal(await app.eval(`${plugin}.history[0].formula`), '1d20+5');
  assert.equal(await noteText(), original);
  await away();
});

test('the note rolled again is taken back whole, and a new name keeps its results', async () => {
  await app.rolled('details.md', 'read');
  const before = await texts(READ);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:reroll-note')`);
  await app.click('.flex-dice-roller-undo');
  await app.until(`JSON.stringify([...document.querySelectorAll('${READ}')].map((e) => e.textContent)) === ${JSON.stringify(JSON.stringify(before))}`);
  await app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath('details.md'), 'renamed.md')`);
  await sleep(900);
  assert.deepEqual(await texts(READ), before);
  await app.click(READ, 0, { button: 'right' });
  assert.ok((await texts('.menu .menu-item')).some((item) => item.startsWith('Undo: back to 7')));
  await app.key('Escape');
  await app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath('renamed.md'), 'details.md')`);
  await sleep(900);
});

test('the details that are open when the note gets another name still close with the mouse', async () => {
  await app.note('details.md');
  await away();
  await app.hover(READ, 0);
  await app.until(`document.querySelector('.flex-dice-roller-details')`);
  await app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath('details.md'), 'renamed.md')`);
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await app.until(`!document.querySelector('.flex-dice-roller-details')`, 2000);
  await app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath('renamed.md'), 'details.md')`);
});

test('a note that was closed does not stay in the memory because of its results', async () => {
  // With the mouse on a roll, the details stay open, and they need it.
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await app.until(`!document.querySelector('.flex-dice-roller-details')`);
  for (const [mode, selector] of MODES) {
    await app.eval(`(async () => {
      const leaf = app.workspace.getLeaf('tab');
      await leaf.openFile(app.vault.getAbstractFileByPath('details.md'), { active: true, state: { mode: '${mode === 'read' ? 'preview' : 'source'}', source: false } });
      window.tab = leaf;
    })()`);
    await app.until(`window.tab.view.containerEl.querySelectorAll('${selector}').length > 2`);
    await app.eval(`(async () => {
      const roll = () => window.tab.view.containerEl.querySelector('${selector}');
      window.gone = new WeakRef(window.tab.view.containerEl);
      for (let i = 0; i < 3; i++) roll().click();
      window.tab.detach();
      delete window.tab;
    })()`);
    assert.ok(await app.eval(`${plugin}.history.length > 0`));
    assert.deepEqual((await forgotten(app, '[window.gone]')).held, [], mode);
  }
});

test('Ctrl and a click open the table', async () => {
  await app.rolled('details.md', 'read');
  const rows = await app.eval<number>(`[...document.querySelectorAll('${READ}')].findIndex((e) => e.classList.contains('is-table'))`);
  const before = await count();
  await app.click(READ, rows, { modifiers: 2 });
  await app.until(`[...app.workspace.getLeavesOfType('markdown')].some((l) => l.view.file?.path === 'tables.md')`);
  assert.equal(await count(), before);
  await app.eval(`app.workspace.getLeavesOfType('markdown').slice(1).forEach((l) => l.detach())`);
});

test('a click that opens the details does not roll, and the looks change', async () => {
  await app.eval(`(async () => { Object.assign(${plugin}.settings, { click: 'details', look: 'outline' }); await ${plugin}.saveSettings(); })()`);
  await sleep(700);
  await app.rolled('details.md', 'read');
  const before = await count();
  await app.click(READ, 0);
  await appears('.flex-dice-roller-popover');
  assert.equal(await count(), before);
  await app.screenshot('look-outline');
  await app.click(action('again'));
  assert.equal(await count(), before + 1);
  await app.key('Escape');
  await app.eval(`(async () => { Object.assign(${plugin}.settings, { click: 'roll', look: 'text' }); await ${plugin}.saveSettings(); })()`);
  await sleep(700);
  await away();
  await app.screenshot('look-text');
  await app.eval(`(async () => { ${plugin}.settings.look = 'filled'; await ${plugin}.saveSettings(); })()`);
});

test('a kept result is the same after the plugin starts again, and its details have the dice', async () => {
  await app.rolled('details.md', 'read');
  await app.eval(`(async () => {
    const file = app.vault.getAbstractFileByPath('details.md');
    await app.vault.process(file, (t) => t.replace('dice: 2d6+3|form|rolls', 'dice+: 2d6+3|form|rolls'));
  })()`);
  await app.until(`document.querySelectorAll('${READ}')[1]?.textContent.startsWith('2d6+3')`);
  await sleep(400);
  await app.click(READ, 1);
  await noteHas('dice+: 2d6+3|form|rolls → [');
  const kept = await text(READ, 1);
  await sleep(1500);
  await app.eval(`(async () => { await app.plugins.disablePlugin('flex-dice-roller'); await app.plugins.enablePlugin('flex-dice-roller'); })()`);
  await app.note('tables.md', 'read');
  await app.rolled('details.md', 'read');
  await appears(READ);
  assert.equal(await text(READ, 1), kept);
  assert.ok(await app.eval(`Object.values([...${plugin}.rolls.results.values()]).some((r) => r.now?.kept && r.now.entry)`));
  // A text changed by hand is shown whole.
  await app.eval(`app.vault.process(app.vault.getAbstractFileByPath('details.md'), (t) => t.replace(/(dice\\+: 2d6\\+3\\|form\\|rolls → ).*?\`/, '$1a → lot → of\`'))`);
  await app.until(`document.querySelectorAll('${READ}')[1]?.textContent.startsWith('a → lot → of')`);
});

test('a roll of each notation of the bots, and of the basic one, which has the advantage of Roll20', async () => {
  const NOTE = 'A `dice: 1d1+4|basic`, `dice: 1d20+5|basic`, `dice: 2d1mi3 [cold]|avrae`, `dice: 3#1d1+2|rollem` and `dice: 4d6kh3|basic`\n';
  await app.eval(`(async () => { await app.vault.create('bots.md', ${JSON.stringify(NOTE)}); })()`);
  await app.note('bots.md');
  await app.until(`document.querySelectorAll('${READ}').length === 5`);
  for (const [at, formula, notation, total] of [[0, '1d1+4', 'basic', '5'], [2, '2d1mi3 [cold]', 'avrae', '6'], [3, '3#1d1+2', 'rollem', '3, 3, 3']] as const) {
    await app.click(READ, at);
    await app.until(`${plugin}.history[0]?.formula === ${JSON.stringify(formula)}`);
    assert.deepEqual(await app.eval(`[${plugin}.history[0].notation, ${plugin}.history[0].roll.lines.map((line) => line.value.value).join(', ')]`), [notation, total], formula);
  }
  await app.screenshot('bots');
  await app.click(READ, 1, { button: 'right' });
  await menuItem('Roll with advantage');
  await app.until(`${plugin}.history[0].formula === '2d20kh1+5'`);
  assert.equal(await app.eval(`${plugin}.history[0].notation`), 'roll20');
  // It refuses what is more than dice and math.
  const before = await count();
  await app.click(READ, 4);
  await sleep(300);
  assert.equal(await count(), before);
  await away();
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
