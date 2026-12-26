// The rules of accessibility, measured in every window of the plugin: names, size of what is touched, focus and contrast.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { formulas: { attack: '1d20+5' }, labels: { attack: 'Attack' } } });
  // With no focus in the window, no `:focus` is drawn, and the person can be using another one.
  await app.keepFocus();
  // The button of the second screen shows only with Player Screen.
  await app.eval(`void (app.plugins.plugins['ttrpg-tools-screen'] = { openScreenWindow() {} })`);
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const ROLL = '.markdown-preview-view .flex-dice-roller-roll';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const command = (id: string) => app.eval(`void app.commands.executeCommandById('flex-dice-roller:${id}')`);

/** What is wrong inside `selector`. `touch`: on a phone, everything that is touched has 44 px. */
const problems = (selector: string, touch: boolean) =>
  app.eval<string[]>(`(async () => {
    const root = document.querySelector(${JSON.stringify(selector)});
    if (!root) return ['nothing at ${selector}'];
    const out = [];
    // A look that changes little by little would have to be waited for.
    document.head.querySelector('#still') ?? document.head.createEl('style', { attr: { id: 'still' }, text: '* { transition: none !important; }' });
    // What Obsidian draws, such as the text of a note that was picked, and the colors of its buttons and links, are of the theme.
    const theirs = '.callout > .callout-title *, .flex-dice-roller-box__text *, .flex-dice-roller-table-cell *, .modal-header-button, .modal-close-button, .metadata-container, .metadata-container *';
    const shown = (e) => !e.matches(theirs) && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const say = (e, what) => out.push(what + ': ' + (e.className || e.tagName) + ' "' + (e.getAttribute('aria-label') || e.textContent).slice(0, 30) + '"');
    const rgb = (text) => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = text; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
    const behind = (e) => { const all = []; for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c[3] > 0) all.push(c); if (c[3] === 255) break; } return all.reverse().reduce((under, c) => under.map((u, i) => u + (c[i] - u) * c[3] / 255), [255, 255, 255]); };
    const light = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const e of root.querySelectorAll('button, input, select, textarea, a, [role=button], [tabindex], .clickable-icon')) {
      if (!shown(e)) continue;
      const name = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.labels?.length || e.title || (e.matches('input, select, textarea') ? '' : e.textContent.trim());
      if (!name) say(e, 'no name');
      if (e.matches('.clickable-icon:not(button, .is-disabled)') && e.getAttribute('tabindex') !== '0') say(e, 'not reached by the keyboard');
      // One of several is chosen by its whole line.
      const box = (e.matches('[type=radio]') ? e.closest('label') : e).getBoundingClientRect();
      // A switch and a heading are the ones of Obsidian, as in all of its settings.
      if (${touch} && !e.matches('a, .flex-dice-roller-roll, .checkbox-container, .checkbox-container *, .setting-item-heading') && (box.height < 43.5 || box.width < 43.5)) say(e, 'small ' + Math.round(box.width) + 'x' + Math.round(box.height));
      if (e.disabled || e.tabIndex < 0) continue;
      // A field with its two buttons shows the focus around the three.
      const look = () => { const s = getComputedStyle(e.matches('input') ? e.closest('.flex-dice-roller-edit__field') ?? e : e); return [s.outlineStyle, s.outlineWidth, s.boxShadow, s.borderColor, s.backgroundColor].join(); };
      e.blur();
      const was = look();
      e.focus({ focusVisible: true, preventScroll: true });
      if (document.activeElement === e && look() === was) say(e, 'focus is not seen');
      e.blur();
    }
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement;
      if (!n.data.trim() || !shown(e) || e.closest('button:disabled, .is-disabled, .mod-cta, a')) continue;
      const style = getComputedStyle(e);
      const under = behind(e);
      const c = rgb(style.color);
      let alpha = c[3] / 255;
      for (let n = e; n && n !== document.body; n = n.parentElement) alpha *= Number(getComputedStyle(n).opacity);
      const front = under.map((u, i) => u + (c[i] - u) * alpha);
      const ratio = contrast(front, under);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.6 && Number(style.fontWeight) >= 700);
      const key = e.className + style.color;
      if (ratio < (large ? 3 : 4.5) && !seen.has(key)) { seen.add(key); say(e, 'contrast ' + ratio.toFixed(2)); }
    }
    return [...new Set(out)];
  })()`);

/** Opens each window of the plugin, looks, and closes it. */
async function look(touch: boolean): Promise<Record<string, string[]>> {
  const found: Record<string, string[]> = {};
  const see = async (name: string, selector: string) => {
    await app.until(`!!document.querySelector(${JSON.stringify(selector)})`);
    await sleep(touch ? 700 : 200);
    const all = await problems(selector, touch);
    if (all.length > 0) found[name] = all;
  };
  const close = async () => {
    await app.key('Escape');
    await sleep(touch ? 700 : 200);
  };
  await app.rolled('rolls.md', 'read');
  await see('note', '.markdown-preview-view');
  await app.eval(`document.querySelectorAll('${ROLL}').forEach((e) => { if (!e.matches('.is-mod')) e.click(); })`);
  await app.eval(`(async () => { const p = ${plugin}; const h = p.history; p.pinEntry(h[0].id, true); p.undone([h[1].id]); })()`);
  await command('open-history');
  await app.eval(`app.workspace.rightSplit.expand()`);
  await sleep(500);
  await app.eval(`document.querySelectorAll('.flex-dice-roller-history .flex-dice-roller-card__formula').forEach((e) => e.click())`);
  await see('panel', '.flex-dice-roller-history');
  if (touch) await app.eval(`app.workspace.rightSplit.collapse()`);
  await command('roll');
  await app.until(`!!document.querySelector('.modal .flex-dice-roller-input')`);
  await app.eval(`(() => { const i = document.querySelector('.modal .flex-dice-roller-input'); i.value = '3d6+2'; i.dispatchEvent(new Event('input')); })()`);
  await app.key('Enter', { text: '\r' });
  await see('dialog', '.modal');
  await app.eval(`document.querySelector('.modal .svg-icon.lucide-star').closest('button').click()`);
  await sleep(300);
  await see('formula', '.modal-container:last-of-type .modal');
  await close();
  await close();
  await app.eval(`void ${plugin}.editEntry(${plugin}.history[0])`);
  await see('editor', '.flex-dice-roller-edit');
  await close();
  await app.eval(`document.querySelector('${ROLL}').scrollIntoView({ block: 'center' })`);
  if (touch) await app.touch(ROLL, 0, 700);
  else await app.hover(ROLL, 0);
  await see('details', '.flex-dice-roller-details');
  await close();
  await app.eval(`(() => { const b = { setButtonText: () => b, onClick: (f) => (f(), b) }; app.setting.pluginTabs.find((x) => x.id === 'flex-dice-roller').colorsRow({ addButton: (f) => f(b) }); })()`);
  await see('colors', '.flex-dice-roller-colors');
  await app.eval(`document.querySelector('.flex-dice-roller-colors [aria-label^="Edit the rule: Wild die"]').click()`);
  await see('rule', '.modal-container:last-of-type .flex-dice-roller-colors');
  await close();
  await close();
  // The window of a template, of a game with buttons of two kinds.
  await app.eval(`(async () => { const s = ${plugin}.settings; s.templates = [{ id: 'own-a11y', name: 'Mine', set: true, buttons: [{ text: '', write: '1g' }, { ready: 'upgradeAbility' }, { text: 'Hit', write: '1d20+5', first: true }] }]; s.template = 'own-a11y'; await ${plugin}.saveSettings(); })()`);
  await app.eval(`(() => { const b = { setButtonText: (text) => ((b.edit = b.edit || text === 'Edit the template'), b), onClick: (f) => (b.edit && !b.done && ((b.done = true), f()), b) }; app.setting.pluginTabs.find((x) => x.id === 'flex-dice-roller').templatesRow({ addButton: (f) => f(b) }); })()`);
  await see('template', '.flex-dice-roller-template');
  await app.eval(`document.querySelector('.flex-dice-roller-template [aria-label^="Edit the button: Hit"]').click()`);
  await see('button', '.modal-container:last-of-type .modal');
  await close();
  await close();
  await app.eval(`(async () => { const s = ${plugin}.settings; s.templates = []; s.template = 'genesys'; await ${plugin}.saveSettings(); })()`);
  await command('roll');
  await see('genesys', '.modal');
  await close();
  await app.eval(`(async () => { ${plugin}.settings.template = 'basic'; await ${plugin}.saveSettings(); })()`);
  await command('review-rolls');
  await see('review', '.modal');
  await close();
  // Texts of notes, and a block of rolls.
  await app.rolled('picks.md', 'read');
  await app.until(`document.querySelectorAll('.markdown-preview-view .flex-dice-roller-box').length > 1`);
  await see('picks', '.markdown-preview-view');
  return found;
}

for (const theme of ['dark', 'light'] as const) {
  test(`with a mouse and a keyboard, in a ${theme} theme`, async () => {
    await app.eval(`app.changeTheme('${theme === 'dark' ? 'obsidian' : 'moonstone'}')`);
    assert.deepEqual(await look(false), {});
  });
}

test('on a phone', async (t) => {
  await app.phone(true);
  t.after(() => app.phone(false));
  assert.deepEqual(await look(true), {});
});
