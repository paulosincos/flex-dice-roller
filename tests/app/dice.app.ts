// What 0.7 brought: the dice of a roll cross the window, and its result shows when they land.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { LOCALES } from '../../src/i18n.ts';
import type { Messages } from '../../src/i18n.ts';
import { forgotten } from './memory.ts';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { dice3d: 'on' } });
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const ROLL = '.markdown-preview-view .flex-dice-roller-roll';
const LIVE = '.cm-content .flex-dice-roller-roll';
const PANEL = '.flex-dice-roller-history';
const EDIT = '.flex-dice-roller-edit';
const [COMMON, ALL, EXPLODING, NO_SOLID, KEPT, WRITTEN, NARRATIVE, TABLE, NO_ICON, D66, WILD] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const text = (at: number, selector = ROLL) => app.eval<string>(`document.querySelectorAll('${selector}')[${at}].textContent`);
const count = () => app.eval<number>(`${plugin}.history.length`);
const flying = () => app.eval<boolean>(`${plugin}.tray.flying`);
const canvas = () => app.eval<number>(`document.querySelectorAll('.flex-dice-roller-tray').length`);
const landed = () => app.until(`!${plugin}.tray.flying`);
const clean = () => app.until(`!document.querySelector('.flex-dice-roller-tray')`);
const noteText = () => app.eval<string>(`app.vault.adapter.read('dice.md')`);
/** The faces the next dice show, each as a part of its die, from 0 to 1. */
const next = (...parts: number[]) => app.eval(`(() => { const p = ${JSON.stringify(parts)}; let i = 0; Math.random = () => p[i++ % p.length]; })()`);
/** Saved, because the emulation of a phone loads the window again. */
const set = (key: string, value: unknown) => app.eval(`(${plugin}.settings[${JSON.stringify(key)}] = ${JSON.stringify(value)}, ${plugin}.saveSettings())`);
/** The mouse goes away, and the details of the last roll with it: they would cover the next one. */
const away = async () => {
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await app.until(`!document.querySelector('.flex-dice-roller-details')`);
};
const press = async (selector: string, name: string) => {
  const all = await app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.textContent)`);
  const at = all.findIndex((t) => t.includes(name));
  assert.ok(at >= 0, `${name} in ${all.join(' | ')}`);
  await app.click(selector, at);
};

/** Puts the dice of the next throw in `window.seen`. */
const spy = () => app.eval(`(() => { const { tray } = ${plugin}; window.seen = null; tray.throw = (dice, ...rest) => { window.seen = dice; delete tray.throw; return tray.throw(dice, ...rest); }; })()`);

beforeEach(async () => {
  await landed();
  await app.eval(`${plugin}.tray.stop()`);
  await away();
});

test('a note that is closed leaves the memory, also with the tray open and after its dice', async () => {
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); })()`);
  for (const skip of [false, true]) {
    await app.note('dice.md');
    await app.until(`document.querySelectorAll('${ROLL}').length > ${COMMON}`);
    await app.eval(`void (window.gone = new WeakRef(app.workspace.getLeavesOfType('markdown')[0].view.containerEl))`);
    await app.click(ROLL, COMMON);
    // The second click shows the result at once.
    if (skip) await app.click(ROLL, COMMON);
    await landed();
    await away();
    await clean();
    await app.eval(`app.workspace.getLeavesOfType('markdown').forEach((leaf) => leaf.detach())`);
    assert.deepEqual((await forgotten(app, '[window.gone]')).held, [], skip ? 'skipped' : 'thrown');
  }
  await app.eval(`app.workspace.rightSplit.collapse()`);
});

test('nothing is thrown when a note opens; at a click the result waits for the dice', async () => {
  await app.rolled('dice.md', 'read');
  // The first note of a program that just opened can take longer.
  await app.until(`document.querySelectorAll('${ROLL}').length > ${COMMON}`);
  assert.deepEqual([await flying(), await canvas()], [false, 0]);
  await next(0.5);
  await app.click(ROLL, COMMON);
  await landed();
  assert.equal(await text(COMMON), '19');
  const before = await count();
  await next(0.99);
  await app.click(ROLL, COMMON);
  assert.deepEqual([await flying(), await text(COMMON), await count()], [true, '19', before]);
  await sleep(200);
  await app.screenshot('dice-flight');
  await landed();
  assert.deepEqual([await text(COMMON), await count(), await canvas()], ['32', before + 1, 1]);
  await sleep(100);
  await app.screenshot('dice-landed');
  // The clicks go through the dice.
  assert.equal(await app.eval(`getComputedStyle(document.querySelector('.flex-dice-roller-tray')).pointerEvents`), 'none');
  await clean();
});

/** Where the dice of the last throw stop, and the roll. */
const places = (at: number) => app.eval<{ dice: number[][]; roll: { top: number; bottom: number; left: number; right: number } }>(`(() => { const b = document.querySelectorAll('${ROLL}')[${at}].getBoundingClientRect(); return { dice: window.placed, roll: { top: b.top, bottom: b.bottom, left: b.left, right: b.right } }; })()`);
/** Keeps the place that each throw is given. */
const watch = () => app.eval(`(() => { const t = ${plugin}.tray; if (window.watched) return; window.watched = true; const old = Object.getPrototypeOf(t).throw; t.throw = (d, o, place, land) => { window.place = JSON.parse(JSON.stringify({ roll: place.roll, above: place.above ?? null })); window.solids = d.map((x) => x.solid); return old.call(t, d, o, place, land); }; })()`);
/** The rows of the window that have something of a die in them, from the picture that is drawn. */
const drawnRows = () => app.eval<{ top: number; bottom: number; left: number; right: number }>(`(() => {
  const c = document.querySelector('.flex-dice-roller-tray');
  const { width, height, data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  const by = c.width / c.getBoundingClientRect().width;
  let [top, bottom, left, right] = [1e9, -1, 1e9, -1];
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (data[(y * width + x) * 4 + 3] > 200) { top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x); }
  return { top: top / by, bottom: bottom / by, left: left / by, right: right / by };
})()`);

test('the dice stop near the roll that was clicked, whose old result is not seen, and the details wait', async () => {
  await watch();
  const look = (at: number) => app.eval<{ spin: string; result: string; width: number; dots: string }>(`(() => { const e = document.querySelectorAll('${ROLL}')[${at}]; const i = e.querySelector('.flex-dice-roller-button svg'); return { spin: i ? getComputedStyle(i).animationName + ' ' + getComputedStyle(i).animationIterationCount : '', result: getComputedStyle(e.querySelector('.flex-dice-roller-result')).visibility, width: e.getBoundingClientRect().width, dots: getComputedStyle(e.querySelector('.flex-dice-roller-result'), '::before').content }; })()`);
  // A roll with no 3D dice turned the icon before: the next one turns it again, and leaves nothing of it.
  // The setting is not saved here, because that draws the note again.
  await app.eval(`(${plugin}.settings.dice3d = 'off', 0)`);
  await app.click(ROLL, COMMON);
  await app.eval(`(${plugin}.settings.dice3d = 'on', 0)`);
  await sleep(600);
  await app.click(ROLL, COMMON);
  assert.equal(await app.eval(`document.querySelectorAll('${ROLL}')[${COMMON}].querySelector('.flex-dice-roller-button svg').getAnimations().some((a) => a.playState === 'running')`), true);
  await landed();
  await clean();
  // The mouse is on the roll, and its details are open.
  await app.until(`!!document.querySelector('.flex-dice-roller-popover')`);
  assert.equal(await app.eval(`getComputedStyle(document.querySelector('.flex-dice-roller-popover')).opacity`), '1');
  const rest = await look(COMMON);
  assert.equal(rest.result, 'visible');
  await app.click(ROLL, COMMON);
  const flight = await look(COMMON);
  assert.deepEqual([flight.spin, flight.result, flight.width], ['flex-dice-roller-spin 1', 'hidden', rest.width]);
  assert.equal(await app.eval(`getComputedStyle(document.querySelector('.flex-dice-roller-popover')).opacity`), '0');
  await landed();
  // The icon turned at the click, and does not turn again.
  assert.deepEqual((({ spin, result }) => [spin, result])(await look(COMMON)), ['none 1', 'visible']);
  await sleep(100);
  await app.screenshot('dice-near');
  const { roll } = await places(COMMON);
  const dice = await drawnRows();
  assert.ok(dice.top > roll.bottom && dice.top < roll.bottom + 60, JSON.stringify({ dice, roll }));
  assert.ok(dice.left < roll.right + 60 && dice.right > roll.left - 60, JSON.stringify({ dice, roll }));
  await clean();
  assert.equal(await app.eval(`getComputedStyle(document.querySelector('.flex-dice-roller-popover')).opacity`), '1');

  // From a button of the details, the dice are over neither.
  await away();
  await set('click', 'details');
  await app.click(ROLL, COMMON);
  await app.click('.flex-dice-roller-popover [data-action="again"]');
  assert.equal(await flying(), true);
  assert.equal(await app.eval(`document.querySelector('.flex-dice-roller-details__result').textContent`), '…');
  const box = await app.eval<{ top: number; bottom: number }>(`(() => { const { top, bottom } = document.querySelector('.flex-dice-roller-popover').getBoundingClientRect(); return { top, bottom }; })()`);
  await landed();
  await sleep(100);
  await app.screenshot('dice-details');
  const free = await drawnRows();
  assert.ok(free.top > box.bottom || free.bottom < Math.min(box.top, roll.top), JSON.stringify({ free, box, roll }));
  await set('click', 'roll');
  await app.key('Escape');
  await away();

  // With no icon, dots say that it is rolling.
  await next(0.5);
  await app.click(ROLL, NO_ICON);
  await landed();
  await away();
  await app.click(ROLL, NO_ICON);
  const dots = await look(NO_ICON);
  assert.deepEqual([dots.spin, dots.result, dots.dots], ['', 'hidden', '"…"']);
  await app.screenshot('dice-dots');
  await landed();
  await away();
  await app.click(ROLL, D66);
  assert.deepEqual(await app.eval('window.solids'), ['d6', 'd6', 'd6', 'd6']);
  await landed();
  await sleep(100);
  await app.screenshot('dice-d66');
  assert.match(await text(D66), /^\d+$/);
  await away();
  // The wild die has a color of its own: chosen, or from the theme.
  await next(0.95, 0.4, 0.6);
  await app.click(ROLL, WILD);
  await landed();
  await sleep(100);
  await app.screenshot('dice-wild');
  await away();
  await app.eval(`(() => { const p = ${plugin}; p.settings.diceRules.find((r) => r.id === 'wild').color = '#00ff00'; return p.saveSettings(); })()`);
  await next(0.4);
  await app.click(ROLL, WILD);
  await landed();
  await sleep(100);
  // Only a green die has much more green than red and blue.
  assert.ok(await app.eval<number>(`(() => { const c = document.querySelector('.flex-dice-roller-tray'); const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 1] > 90 && data[i] < 60 && data[i + 2] < 60) n++; return n; })()`) > 300);
  await app.eval(`(() => { const p = ${plugin}; p.settings.diceRules.find((r) => r.id === 'wild').color = ''; return p.saveSettings(); })()`);
});

test('a roll of the panel after a menu that was closed is not near the roll of the menu', async () => {
  await app.click(ROLL, COMMON, { button: 'right' });
  await app.until(`!!document.querySelector('.menu')`);
  await app.key('Escape');
  await app.eval(`void ${plugin}.rollEntry(${plugin}.history[0])`);
  await app.until(`${plugin}.tray.flying`);
  assert.deepEqual(await app.eval('window.place'), { roll: null, above: null });
  await landed();
});

test('a click in the flight shows the result, and does not roll again', async () => {
  await next(0.1);
  await app.click(ROLL, COMMON);
  const before = await count();
  await app.click(ROLL, COMMON);
  assert.deepEqual([await flying(), await text(COMMON), await count()], [false, '5', before + 1]);
  // A click on another roll shows the first, and throws its own.
  await app.click(ROLL, COMMON);
  await app.click(ROLL, ALL);
  assert.deepEqual([await flying(), await count(), await canvas()], [true, before + 2, 1]);
  await landed();
  assert.equal(await count(), before + 3);
});

test('Undo in the flight takes back the roll that is in the air, and in the history too', async () => {
  for (const part of [0.1, 0.5]) {
    await next(part);
    await app.click(ROLL, COMMON);
    await landed();
    await clean();
  }
  const before = await text(COMMON);
  await away();
  const rolls = await count();
  await next(0.9);
  await app.click(ROLL, COMMON);
  assert.equal(await flying(), true);
  await app.click(ROLL, COMMON, { button: 'right' });
  await press('.menu-item', 'Undo');
  assert.deepEqual([await flying(), await text(COMMON), await count()], [false, before, rolls + 1]);
  // Only the last one is undone.
  assert.deepEqual(await app.eval(`${plugin}.history.slice(0, 2).map((e) => !!e.undone)`), [true, false]);
});

test('every solid, dropped dice, explosions and the dice of symbols', async () => {
  await next(0.95, 0.4, 0.7, 0.05);
  await app.click(ROLL, ALL);
  await landed();
  await sleep(100);
  await app.screenshot('dice-all');
  await away();
  await next(0.95, 0.4, 0.7, 0.05, 0.3);
  await app.click(ROLL, EXPLODING);
  assert.equal(await flying(), true);
  await landed();
  await sleep(100);
  await app.screenshot('dice-exploding');
  await away();
  await next(0.95, 0.4, 0.7, 0.05);
  await app.click(ROLL, NARRATIVE);
  assert.equal(await flying(), true);
  await landed();
  await sleep(100);
  await app.screenshot('dice-narrative');
});

test('the tip of a flame marks the dice that exploded, and can be turned off', async () => {
  // Four dice that explode, and then none: only the first ones have a flame.
  const SIXES = [0.95, 0.95, 0.95, 0.95, 0.1, 0.1, 0.1, 0.1];
  /** How many pixels have the color of fire and are a little see-through, as no part of a die is. */
  const burning = () => app.eval<number>(`(() => { const c = document.querySelector('.flex-dice-roller-tray'); const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 150 && data[i + 1] > data[i] * 0.35 && data[i + 1] < data[i] * 0.9 && data[i + 2] < data[i] * 0.4 && data[i + 3] > 205 && data[i + 3] < 230) n++; return n; })()`);
  const see = async (name: string) => {
    await clean();
    await away();
    await next(...SIXES);
    await app.click(ROLL, EXPLODING);
    await landed();
    await sleep(700);
    await app.screenshot(name);
    return burning();
  };
  const on = await see('dice-flames');
  await set('markExploded', false);
  const off = await see('dice-no-flames');
  await set('markExploded', true);
  assert.ok(on > 200 && on > off * 5, `${on} ${off}`);
  await clean();
});

test('each die stops in the middle of its shadow, and on it', async () => {
  await clean();
  await away();
  // Every die is straight and in its place.
  await next(0.5);
  // The last picture of the dice, by what it draws: the middle of each shadow, and the corners of the faces.
  await app.eval(`(() => {
    const of = CanvasRenderingContext2D.prototype;
    const { ellipse, moveTo, lineTo, clearRect } = of;
    window.shadows = []; window.corners = [];
    const straight = (context) => { const { b, c } = context.getTransform(); return b === 0 && c === 0; };
    of.clearRect = function (...a) { window.shadows = []; window.corners = []; return clearRect.apply(this, a); };
    of.ellipse = function (...a) { window.shadows.push(a.slice(0, 4)); return ellipse.apply(this, a); };
    of.moveTo = function (...a) { if (straight(this)) window.corners.push(a); return moveTo.apply(this, a); };
    of.lineTo = function (...a) { if (straight(this)) window.corners.push(a); return lineTo.apply(this, a); };
    window.unwatch = () => Object.assign(of, { ellipse, moveTo, lineTo, clearRect });
  })()`);
  await app.click(ROLL, ALL);
  await landed();
  await sleep(300);
  const all = await app.eval<{ off: number; under: number }[]>(`(() => {
    window.unwatch();
    return window.shadows.map(([x, y, wide, tall]) => {
      const own = window.corners.filter(([cx, cy]) => Math.abs(cx - x) < wide * 1.05 && cy > y - wide * 1.65 && cy < y + wide * 0.5);
      const xs = own.map(([cx]) => cx);
      // How much of the shadow is seen under the die, in sizes of the die.
      return { off: (Math.min(...xs) + Math.max(...xs)) / 2 - x, under: ((y + tall - Math.max(...own.map(([, cy]) => cy))) / wide) * 1.05 };
    });
  })()`);
  assert.ok(all.length >= 6 && all.every(({ off, under }) => Math.abs(off) < 0.5 && under > 0.1 && under < 0.4), JSON.stringify(all));
  await clean();
});

test('a die with no solid is a spinner, and the die of a table is not thrown', async () => {
  const before = await count();
  await spy();
  await app.click(ROLL, NO_SOLID);
  assert.deepEqual([await flying(), await count()], [true, before]);
  assert.deepEqual(await app.eval('window.seen.map((die) => die.solid)'), ['spinner']);
  await landed();
  assert.equal(await count(), before + 1);
  await away();
  await app.click(ROLL, TABLE);
  assert.equal(await flying(), false);
});

test('the faces of a coin come from its flag, or else from the settings, and their word is in the result', async () => {
  const rolls = ['dice: 1d2|coin(yn)', 'dice: 1d2|coin(ht)', 'dice: 1d2|coin(Left, Right)', 'dice: 1d2', 'dice+: 1d2|coin(+-)', 'dice: 2d2|coin(yn)', 'dice: 1d2!|coin(yn)|form'];
  await app.eval(`app.vault.create('coin.md', ${JSON.stringify(rolls.map((roll) => `\`${roll}\``).join('\n\n'))}).then(() => null)`);
  await app.rolled('coin.md', 'read');
  await app.until(`document.querySelectorAll('${ROLL}').length === ${rolls.length}`);
  const toss = async (at: number, ...parts: number[]) => {
    await next(...parts);
    await spy();
    await app.click(ROLL, at);
    await landed();
    await away();
    return [await text(at), ...(await app.eval<string[]>('window.seen.flatMap((die) => [die.solid, die.faces[die.lands]])'))];
  };
  assert.deepEqual(await toss(0, 0.8), ['Yes', 'coin', 'Yes']);
  // What is painted: F a fill, s the thin line between two parts of the edge, L a line that is seen.
  await app.eval(`(() => { const c = CanvasRenderingContext2D.prototype; const { fill, stroke } = c; window.drawn = ''; c.fill = function (...a) { window.drawn += 'F'; return fill.apply(this, a); }; c.stroke = function (...a) { window.drawn += this.lineWidth < 0.7 ? 's' : 'L'; return stroke.apply(this, a); }; window.undraw = () => { c.fill = fill; c.stroke = stroke; }; })()`);
  assert.deepEqual(await toss(1, 0.2), ['Tails', 'coin', 'Tails']);
  await app.eval('window.undraw()');
  // The parts of the edge come first, and none of them is over the line of another one: on the large dice of the second screen, it had teeth.
  const drawn = await app.eval<string>('window.drawn');
  assert.match(drawn, /(Fs){5}/);
  assert.doesNotMatch(drawn, /LFs(?!Fs)/);
  assert.equal(await app.eval('window.seen[0].pictures'), 'tails');
  assert.deepEqual(await toss(2, 0.8), ['Right', 'coin', 'Right']);
  // Neither side is a critical, and the history has the word too.
  assert.equal(await app.eval(`[...document.querySelectorAll('${ROLL}')].slice(0, 3).filter((e) => e.matches('.is-min, .is-max') || e.querySelector('.is-min, .is-max')).length`), 0);
  assert.deepEqual(await app.eval(`${plugin}.history[0].roll.lines[0].coin`), ['Left', 'Right']);
  // Rolled again from the history, it is the same coin.
  await next(0.2);
  await app.eval(`${plugin}.rollEntry(${plugin}.history[0]).then(() => { window.again = ${plugin}.history[0]; })`);
  assert.deepEqual(await app.eval('window.again.roll.lines[0].coin'), ['Left', 'Right']);
  await landed();
  assert.deepEqual(await toss(3, 0.2), ['1▼', 'coin', '1']);
  assert.deepEqual(await toss(4, 0.2), ['−', 'coin', '−']);
  await app.until(`app.vault.adapter.read('coin.md').then((t) => t.includes('\`dice+: 1d2|coin(+-) → −\`'))`);
  // Two coins are a number, and their faces still say the words.
  assert.deepEqual(await toss(5, 0.2, 0.8), ['3', 'coin', 'No', 'coin', 'Yes']);
  // One that explodes says each face, and its name does not change with the first roll.
  assert.equal(await text(6), '1d2!: Yes / No');
  assert.deepEqual(await toss(6, 0.8, 0.2), ['1d2!: Yes / NoYes, No', 'coin', 'Yes', 'coin', 'No']);
  assert.deepEqual(await app.eval(`${plugin}.history[0].roll.lines[0].tosses`), [2, 1]);
  await app.rolled('dice.md', 'read');
});

test('a result is written into the note when the dice land, and also if the note closes before it', async () => {
  const original = await noteText();
  await next(0.5);
  await app.click(ROLL, KEPT);
  assert.equal(await noteText(), original);
  await landed();
  await app.until(`app.vault.adapter.read('dice.md').then((t) => t.includes('dice+: 1d6+1 → [4]+1 → 5'))`);
  // Drawn again when it is written, the icon does not turn again either.
  assert.equal(await app.eval(`document.querySelectorAll('${ROLL}')[${KEPT}].matches('.is-rolled, .is-flying')`), false);
  await sleep(300);
  await app.click(ROLL, WRITTEN);
  assert.ok((await noteText()).includes('dice-mod: 1d6+2'));
  await app.rolled('edit.md', 'read');
  await app.until(`app.vault.adapter.read('dice.md').then((t) => !t.includes('dice-mod:'))`);
  await app.eval(`app.vault.adapter.write('dice.md', ${JSON.stringify(original)})`);
  await sleep(300);
  await app.rolled('dice.md', 'live');
  await app.click(LIVE, COMMON);
  const before = await count();
  await app.rolled('edit.md', 'read');
  await landed();
  assert.equal(await count(), before + 1);
});

test('an edit throws only the new dice, and none for a bonus', async () => {
  await app.rolled('dice.md', 'read');
  await app.click(ROLL, COMMON);
  await landed();
  const thrown = async (part: number, value: string) => {
    await app.click(ROLL, COMMON, { button: 'right' });
    await press('.menu .menu-item', 'Edit this roll');
    await app.until(`!!document.querySelector('${EDIT}')`);
    await app.eval(`(() => { const i = document.querySelectorAll('${EDIT}__part')[${part}].querySelector('input'); i.value = '${value}'; i.dispatchEvent(new Event('input')); window.dice = null; const t = ${plugin}.tray; const old = Object.getPrototypeOf(t).throw; t.throw = (d, ...rest) => { window.dice = d.map((x) => x.solid); return old.call(t, d, ...rest); }; })()`);
    await app.click(`${EDIT}__buttons .mod-cta`);
    await app.until(`!document.querySelector('${EDIT}')`);
    await landed();
    return app.eval<string[] | null>('window.dice');
  };
  assert.deepEqual(await thrown(0, '3d6'), ['d6']);
  assert.equal(await thrown(1, '7'), null);
});

test('the panel and the dialog wait for the dice too', async () => {
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); })()`);
  await app.until(`document.querySelector('${PANEL}')?.getBoundingClientRect().width > 100`);
  const type = (inside: string) => app.eval(`(() => { const i = document.querySelector('${inside} .flex-dice-roller-input'); i.value = '3d8'; i.dispatchEvent(new Event('input')); i.focus(); })()`);
  await type(PANEL);
  const before = await count();
  await app.key('Enter', { text: '\r' });
  assert.deepEqual([await flying(), await count()], [true, before]);
  await app.key('Enter', { text: '\r' });
  assert.deepEqual([await flying(), await count()], [false, before + 1]);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll')`);
  await app.until(`!!document.querySelector('.modal .flex-dice-roller-input')`);
  await type('.modal');
  await app.key('Enter', { text: '\r' });
  assert.deepEqual([await flying(), await count()], [true, before + 1]);
  await landed();
  await sleep(100);
  await app.screenshot('dice-dialog');
  assert.equal(await count(), before + 2);
  await app.key('Enter', { text: '\r' });
  // Closed with the dice in the air: the roll is not lost.
  await app.key('Escape');
  assert.deepEqual([await flying(), await count()], [false, before + 3]);
});

test('what nobody chose becomes on, once', async () => {
  const again = async (saved: object) => {
    await app.eval(`(async () => { const p = ${plugin}; const old = await p.loadData(); await p.saveData({ ...old, version: 1, showFormula: false, ...${JSON.stringify(saved)} }); await p.loadSettings(); })()`);
    return app.eval<[string, boolean]>(`[${plugin}.settings.dice3d, ${plugin}.settings.showFormula]`);
  };
  assert.deepEqual(await again({ dice3d: 'off' }), ['on', true]);
  assert.deepEqual(await again({ dice3d: 'on' }), ['on', true]);
  assert.deepEqual(await again({ dice3d: 'off', version: 2 }), ['off', true]);
  assert.deepEqual(await again({ dice3d: 'what', version: 2 }), ['on', true]);
  assert.deepEqual(await again({ dice3d: 'computer', version: 2 }), ['computer', true]);
  assert.deepEqual(await again({ dice3d: 'off', version: 3 }), ['off', false]);
  assert.equal(await app.eval(`${plugin}.settings.version`), 6);
  await set('dice3d', 'on');
});

test('with less motion in the system, the old result goes away before the new one shows', async (t) => {
  t.after(() => app.lessMotion(false));
  await set('dice3d', 'off');
  await app.rolled('dice.md');
  const roll = `document.querySelectorAll('${ROLL}')[0]`;
  // What runs in the roll right after a click, and how much its result is seen then and later.
  const click = () => app.eval<{ names: string[]; seen: number[] }>(`(async () => {
    ${roll}.click();
    const names = ${roll}.getAnimations({ subtree: true }).map((a) => a.animationName);
    const seen = [];
    for (const at of [0, 100, 349]) { for (const a of ${roll}.getAnimations({ subtree: true })) { a.pause(); a.currentTime = at; } seen.push(Math.round(getComputedStyle(${roll}.querySelector('.flex-dice-roller-result')).opacity * 10) / 10); }
    for (const a of ${roll}.getAnimations({ subtree: true })) a.finish();
    return { names, seen };
  })()`);
  await app.lessMotion(true);
  assert.deepEqual(await click(), { names: ['flex-dice-roller-appear'], seen: [0, 0, 1] });
  assert.equal(await app.eval(`getComputedStyle(${roll}.querySelector('.flex-dice-roller-result')).opacity`), '1');
  // Otherwise it is the icon that turns.
  await app.lessMotion(false);
  assert.deepEqual(await click(), { names: ['flex-dice-roller-spin'], seen: [1, 1, 1] });
  await set('dice3d', 'on');
});

test('with less motion in the system, the settings say why no dice are thrown, and can throw them anyway', async (t) => {
  await set('dice3d', 'on');
  await app.rolled('dice.md', 'read');
  await app.lessMotion(true);
  t.after(() => app.lessMotion(false));
  const row = `[...app.setting.activeTab.containerEl.querySelectorAll('.setting-item')].find((e) => e.querySelector('.setting-item-name')?.textContent === 'Throw 3D dice')`;
  const said = () => app.eval<string[]>(`[...${row}.querySelectorAll('.flex-dice-roller-stopped, .setting-item-control > :not([aria-hidden])')].map((e) => e.tagName === 'SELECT' ? 'choice' : e.textContent)`);
  const [still, moving] = ['Your system is set to reduce motion, so they are not thrown here.', 'Your system is set to reduce motion, but they are thrown here anyway.'];
  const open = async () => {
    await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
    await app.until(`!!${row}`);
  };
  const thrown = async () => {
    await app.eval('app.setting.close()');
    await clean();
    await app.click(ROLL, COMMON);
    const yes = await flying();
    if (yes) await landed();
    await away();
    await open();
    return yes;
  };
  await open();
  assert.deepEqual(await said(), [still, 'Throw them anyway', 'choice']);
  assert.equal(await thrown(), false);
  await app.eval(`${row}.scrollIntoView({ block: 'center' })`);
  await sleep(200);
  await app.screenshot('dice-less-motion');
  await app.eval(`${row}.querySelector('button').click()`);
  assert.deepEqual(await said(), [moving, 'Do not throw them here', 'choice']);
  assert.equal(await thrown(), true);
  // It is only for this device: the settings, which may be synced, are the same.
  assert.equal(await app.eval(`JSON.stringify(${plugin}.settings).includes('nyway')`), false);
  await app.eval(`${row}.querySelector('button').click()`);
  assert.equal(await thrown(), false);
  // With the dice off, there is nothing to say.
  const choose = (value: string) => app.eval(`(() => { const s = ${row}.querySelector('select'); s.value = '${value}'; s.dispatchEvent(new Event('change')); })()`);
  await choose('off');
  assert.deepEqual(await said(), ['choice']);
  await choose('on');
  assert.deepEqual(await said(), [still, 'Throw them anyway', 'choice']);
  await app.eval('app.setting.close()');
});

test('off, only on a computer, and reduced motion', async (t) => {
  await app.rolled('dice.md', 'read');
  await set('dice3d', 'off');
  await app.click(ROLL, COMMON);
  assert.equal(await canvas(), 0);
  await set('dice3d', 'computer');
  await app.click(ROLL, COMMON);
  assert.equal(await flying(), true);
  await landed();
  await app.lessMotion(true);
  await away();
  await app.click(ROLL, ALL);
  assert.equal(await flying(), false);
  await app.lessMotion(false);
  await app.phone(true);
  t.after(() => app.phone(false));
  await app.rolled('dice.md', 'read');
  await app.touch(ROLL, COMMON);
  assert.equal(await flying(), false);
  await set('dice3d', 'on');
  await app.touch(ROLL, COMMON);
  assert.equal(await flying(), true);
  await landed();
  await sleep(100);
  await app.screenshot('dice-phone');
  await clean();
  // The dice go with the roll when the note scrolls.
  // Two taps in a row are two rolls: the note does not open to write.
  await app.touch(ROLL, COMMON);
  await landed();
  assert.equal(await app.eval(`app.workspace.activeLeaf.view.getMode()`), 'preview');
  await clean();
  await app.touch(ROLL, COMMON);
  const tops = () => app.eval<[number, number]>(`[document.querySelectorAll('${ROLL}')[${COMMON}].getBoundingClientRect().top, document.querySelector('.flex-dice-roller-tray').getBoundingClientRect().top]`);
  const [from, still] = await tops();
  await app.eval(`document.querySelector('.markdown-preview-view .markdown-preview-sizer').style.marginTop = '-90px'`);
  await sleep(100);
  const [to, moved] = await tops();
  assert.ok(from - to > 50, `${from} ${to}`);
  assert.ok(Math.abs(moved - still - (to - from)) < 1.5, `${moved - still} ${to - from}`);
  await landed();
});

/** What the list of the part of a function says, in every language. */
const CHOICES = (await Promise.all(LOCALES.map(async (locale) => ((await import(`../../src/locales/${locale}.ts`)) as { default: Messages }).default))).flatMap((texts) => (['any', 'first', 'last', 'start', 'end'] as const).map((from) => texts[`rule.from.${from}`]));

test('the settings open a window with the colors and their rules, which go back to the ones they had', async () => {
  await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
  // The settings may have a window of their own, so they are found by their tab, and the new window by its content.
  const tab = 'app.setting.activeTab.containerEl';
  const button = `[...(${tab}?.querySelectorAll('button') ?? [])].find((b) => b.textContent === 'Choose…')`;
  await app.until(button);
  // Only the one of the icon: the others have a window.
  assert.equal(await app.eval(`${tab}.querySelectorAll('input[type=color]').length`), 1);
  await app.eval(`(${button}).click()`);
  const docs = `[...new Set([document, ${tab}.ownerDocument])]`;
  const all = (selector: string) => `${docs}.flatMap((d) => [...d.querySelectorAll('.flex-dice-roller-colors ${selector}')])`;
  const rows = () => app.eval<string[]>(`${all('.setting-item.mod-toggle .setting-item-name')}.map((e) => e.textContent.split(',')[0])`);
  const field = (name: string) => `${all('.setting-item')}.find((e) => e.querySelector('.setting-item-name').textContent.startsWith(${JSON.stringify(name)}))?.querySelector('input')`;
  const [DEFAULT, COIN, HUNGER, EXPLOSION, WILD_DIE] = ['Default color', 'Coin (d2)', 'Hunger dice', 'Dice of an explosion', 'Wild die'];
  await app.until(field(WILD_DIE));
  const started = [DEFAULT, COIN, HUNGER, EXPLOSION, WILD_DIE];
  assert.deepEqual(await rows(), started);
  assert.match(await app.eval<string>(`${all('> p')}[0].textContent`), /in the order of the list, from top to bottom/);
  const color = (name: string) => app.eval<string>(`${field(name)}.value`);
  const choose = (name: string, value: string) => app.eval(`(() => { const i = ${field(name)}; i.value = '${value}'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()`);
  const push = (label: string) => app.eval(`${all('[aria-label]')}.find((e) => e.getAttribute('aria-label').startsWith(${JSON.stringify(label)})).click()`);
  const push2 = (name: string) => app.eval(`${all('button')}.find((b) => b.textContent === '${name}').click()`);
  const rules = () => app.eval<{ id: string; name: string; color: string; when: unknown[] }[]>(`${plugin}.settings.diceRules`);
  const undo = () => app.eval(`${docs}.flatMap((d) => [...d.querySelectorAll('.flex-dice-roller-undo')]).pop().click()`);
  const focused = () => app.eval<string>(`${docs}.map((d) => d.activeElement?.getAttribute('data-row') ?? d.activeElement?.getAttribute('aria-label')).join()`);
  const [theme, wild] = [await color(DEFAULT), await color(WILD_DIE)];
  assert.notEqual(theme, wild);
  // The one of the wild die is far from the others, also from a new one.
  await choose(DEFAULT, wild);
  await app.until(`${plugin}.settings.diceColor === ${JSON.stringify(wild)}`);
  assert.notEqual(await color(WILD_DIE), wild);
  await push('Use the color of the theme');
  await app.until(`${plugin}.settings.diceColor === ''`);
  assert.deepEqual([await color(DEFAULT), await color(WILD_DIE)], [theme, wild]);

  // A rule of a person: the conditions are chosen, and all have to be complete.
  await push2('New rule');
  const lists = `${all('.flex-dice-roller-rule')}`;
  await app.until(`${lists}.length === 1`);
  // Obsidian puts a hidden list after each one, to measure it.
  const pick = (at: number, list: number, value: string) => app.eval(`(() => { const s = ${lists}[${at}].querySelectorAll('select:not([aria-hidden])')[${list}]; s.value = '${value}'; s.dispatchEvent(new Event('change')); })()`);
  const write = (selector: string, value: string) => app.eval(`(() => { const i = ${all(selector)}[0]; i.value = '${value}'; i.dispatchEvent(new Event('input')); })()`);
  await pick(0, 1, 'd6');
  await push2('Add a condition');
  await pick(1, 0, 'face');
  await pick(1, 1, 'atLeast');
  await push2('Save');
  assert.match(await app.eval<string>(`${all('.is-error')}.map((e) => e.textContent).join()`), /Complete every condition/);
  await write('.flex-dice-roller-rule input[type=number]', '5');
  await push2('Add a condition');
  assert.equal(await app.eval(`${all('button')}.find((b) => b.textContent === 'Add a condition').disabled`), true);
  await push('Remove the condition: 3');
  await push2('Save');
  await app.until(`${plugin}.settings.diceRules.length === 5`);
  const NEW = 'd6 + Face 5 or more';
  assert.deepEqual(await rows(), [...started, NEW]);
  const made = (await rules())[4];
  assert.deepEqual(made.when, [{ what: 'die', value: 'd6' }, { what: 'face', value: 'atLeast', number: 5 }]);
  assert.match(made.color, /^#[0-9a-f]{6}$/);
  // The formula that is tried says which rule paints each die.
  const trying = `${all('canvas')}[0].getAttribute('aria-label')`;
  await app.eval(`(() => { const i = ${field('Try a formula')}; i.value = '20d6'; i.dispatchEvent(new Event('input')); })()`);
  await app.until(`${trying}?.split(', ').length === 20`);
  const said = (await app.eval<string>(trying)).split(', ');
  for (const die of said) assert.equal(die.includes(NEW), /^d6 [56]/.test(die), die);
  const count = await app.eval<number>(`${plugin}.history.length`);
  await app.eval(`(() => { const i = ${field('Try a formula')}; i.value = '21d6'; i.dispatchEvent(new Event('input')); })()`);
  await app.until(`${all('.flex-dice-roller-status')}.some((e) => e.textContent === 'This formula throws no 3D dice.')`);
  assert.equal(await app.eval(`${plugin}.history.length`), count);

  // It gets a name, changes places, and is saved.
  await push(`Edit the rule: ${NEW}`);
  await app.until(`${lists}.length === 2`);
  await app.eval(`(() => { const i = ${all('.setting-item')}.find((e) => e.querySelector('.setting-item-name').textContent === 'Name').querySelector('input'); i.value = 'High'; i.dispatchEvent(new Event('input')); })()`);
  await push2('Save');
  await app.until(`${plugin}.settings.diceRules[4].name === 'High'`);
  await push('Move up: High');
  assert.deepEqual(await rows(), [DEFAULT, COIN, HUNGER, EXPLOSION, 'High', WILD_DIE]);
  assert.match(await focused(), /Move up: High/);
  await push('Move up: High');
  await push('Move up: High');
  await push('Move up: High');
  assert.match(await focused(), /Move down: High/);
  await app.eval(`${plugin}.loadSettings()`);
  assert.deepEqual((await rules()).map(({ name, id }) => name || id), ['High', 'd2', 'hunger', 'exploding', 'wild']);
  // A rule of the plugin can be deleted too, and its notice brings it back to its place.
  await push('Edit the rule: Dice of an explosion');
  await app.until(`${lists}.length === 1`);
  await push2('Delete the rule');
  await app.until(`${plugin}.settings.diceRules.length === 4`);
  assert.deepEqual(await rows(), [DEFAULT, 'High', COIN, HUNGER, WILD_DIE]);
  await undo();
  await app.until(`${plugin}.settings.diceRules.length === 5`);
  assert.deepEqual(await rows(), [DEFAULT, 'High', COIN, HUNGER, EXPLOSION, WILD_DIE]);
  // The one of the coin does not come back by itself when the settings are read.
  await push('Edit the rule: Coin (d2)');
  await app.until(`${lists}.length === 1`);
  await push2('Delete the rule');
  await app.until(`${plugin}.settings.diceRules.length === 4`);
  await app.eval(`${plugin}.saveSettings().then(() => ${plugin}.loadSettings())`);
  assert.deepEqual((await rules()).map(({ name, id }) => name || id), ['High', 'hunger', 'exploding', 'wild']);
  await undo();
  await app.until(`${plugin}.settings.diceRules.length === 5`);
  // The part of a function is chosen from a list, and only one counted from a side has a number to write.
  await push('Edit the rule: Wild die');
  await app.until(`${lists}.length === 1`);
  const lastPart = [{ what: 'function', value: 'wild', number: -1 }];
  assert.deepEqual((await rules())[4].when, lastPart);
  const from = `${all('.flex-dice-roller-rule__from')}[0]`;
  const numbers = () => app.eval<number>(`${all('.flex-dice-roller-rule input[type=number]')}.length`);
  assert.deepEqual([await app.eval(`${from}.selectedOptions[0].textContent`), await numbers()], ['Last part', 0]);
  await pick(0, 2, 'end');
  assert.equal(await numbers(), 1);
  assert.match(await focused(), /Number of the part/);
  await push2('Save');
  assert.match(await app.eval<string>(`${all('.is-error')}.map((e) => e.textContent).join()`), /Complete every condition/);
  // The side stays when the rule is drawn again with nothing written.
  await push2('Add a condition');
  await push('Remove the condition: 2');
  assert.equal(await app.eval(`${from}.value`), 'end');
  await write('.flex-dice-roller-rule input[type=number]', '2');
  await push2('Save');
  await app.until(`${plugin}.settings.diceRules[4].when[0].number === -2`);
  assert.equal((await rows())[5], 'wild()');
  await push('Edit the rule: wild(), part 2 from the end');
  await app.until(`${lists}.length === 1`);
  assert.deepEqual([await app.eval(`${from}.value`), await app.eval(`${all('.flex-dice-roller-rule input[type=number]')}[0].value`)], ['end', '2']);
  await pick(0, 2, 'last');
  assert.equal(await numbers(), 0);
  assert.match(await focused(), /Which part of the function/);
  await push2('Save');
  await app.until(`${plugin}.settings.diceRules[4].when[0].number === -1`);
  assert.deepEqual(await rows(), [DEFAULT, 'High', COIN, HUNGER, EXPLOSION, WILD_DIE]);
  // One button takes all of it back to the start, and its notice brings it back.
  await choose(EXPLOSION, '#123456');
  await push2('Restore the defaults');
  assert.deepEqual(await rows(), started);
  assert.deepEqual((await rules()).map(({ color: own }) => own), ['', '', '', '']);
  await undo();
  await app.until(`${plugin}.settings.diceRules[3]?.color === '#123456'`);
  assert.deepEqual(await rows(), [DEFAULT, 'High', COIN, HUNGER, EXPLOSION, WILD_DIE]);
  await push2('Restore the defaults');
  assert.equal(await app.eval(`${all('button')}.find((b) => b.textContent === 'Restore the defaults').disabled`), true);
  await app.key('Escape');
  await app.eval(`void app.setting.close()`);

  // The same windows over the note, on a computer and on a phone.
  const over = () => app.eval(`(() => { const b = { setButtonText: () => b, onClick: (f) => (f(), b) }; app.setting.pluginTabs.find((x) => x.id === 'flex-dice-roller').colorsRow({ addButton: (f) => f(b) }); })()`);
  // Now the only window is the one of the note.
  const here = (expression: string) => expression.split(docs).join('[document]');
  // Nothing goes out of the side of the screen.
  const fits = async () => assert.deepEqual(await app.eval(`[...document.querySelectorAll('.flex-dice-roller-colors')].map((e) => e.scrollWidth - e.clientWidth)`), Array(await app.eval<number>(`document.querySelectorAll('.flex-dice-roller-colors').length`)).fill(0));
  const look = async (name: string) => {
    await over();
    await sleep(500);
    await app.screenshot(`dice-colors${name}`);
    await fits();
    await app.eval(here(`${all('[aria-label]')}.find((e) => e.getAttribute('aria-label').startsWith('Edit the rule: Wild die')).click()`));
    await sleep(500);
    await app.eval(here(`${all('button')}.find((b) => b.textContent === 'Add a condition').click()`));
    for (const [list, value] of [[0, 'face'], [1, 'atLeast']]) await app.eval(here(`(() => { const s = ${lists}[1].querySelectorAll('select:not([aria-hidden])')[${list}]; s.value = '${value}'; s.dispatchEvent(new Event('change')); })()`));
    await app.screenshot(`dice-rule${name}`);
    await fits();
    // The longest of the choices of a part, with its number, in one line.
    await app.eval(here(`(() => { const s = ${all('.flex-dice-roller-rule__from')}[0]; s.value = 'end'; s.dispatchEvent(new Event('change')); })()`));
    const tops = await app.eval<number[]>(here(`[...${lists}[0].querySelectorAll('.flex-dice-roller-rule__from, input, .clickable-icon')].map((e) => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; })`));
    // Each choice can be read to its end, in every language.
    const cut = await app.eval<string[]>(here(`(() => {
      const s = ${all('.flex-dice-roller-rule__from')}[0];
      const style = getComputedStyle(s);
      const pen = document.createElement('canvas').getContext('2d');
      pen.font = style.font;
      const room = s.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return ${JSON.stringify(CHOICES)}.filter((text) => pen.measureText(text).width > room);
    })()`));
    assert.deepEqual(cut, []);
    assert.ok(tops.length === 3 && tops.every((top) => Math.abs(top - tops[0]) < 4), tops.join());
    await app.screenshot(`dice-rule-part${name}`);
    await fits();
    await app.key('Escape');
    await sleep(500);
    await app.key('Escape');
    await sleep(500);
  };
  await look('');
  await app.phone(true);
  await look('-phone');
  await app.phone(false);
  assert.deepEqual(app.errors, []);
});
