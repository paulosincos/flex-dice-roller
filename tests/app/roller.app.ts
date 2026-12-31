// What 0.5 brought: one roller in the panel and in the dialog, saved formulas, sessions, pinned rolls and the note of rolls.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const HOUR = 60 * 60 * 1000;
const now = Date.now();
const old = (id: string, formula: string, hours: number, source?: string) => ({ id, formula, at: now - hours * HOUR, notation: 'roll20', old: { total: '7', breakdown: '' }, ...(source ? { source } : {}) });
const HISTORY = [old('a', '1d8', 1, 'roller.md'), old('b', '1d6', 2), old('c', '1d4', 30), old('d', '1d12', 31, 'roller.md'), old('e', '2d10', 80)];

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { template: 'dnd', historySize: 100, history: HISTORY, formulas: { attack: '1d1+4', big: '2d1' } } });
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const PANEL = '.flex-dice-roller-history';
const CARD = `${PANEL} .flex-dice-roller-card`;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length).map((e) => e.textContent)`);
const nth = async (selector: string, text: string) => {
  const all = await texts(selector);
  const at = all.findIndex((t) => t.includes(text));
  assert.ok(at >= 0, `${text} in ${all.join(' | ')}`);
  return at;
};
const press = async (selector: string, text: string, options = {}) => app.click(selector, await nth(selector, text), options);
const label = (inside: string, name: string) => `${inside} button[aria-label="${name}"]`;
const field = (inside: string) => app.eval<string>(`document.querySelector('${inside} .flex-dice-roller-input').value`);
const type = (inside: string, value: string) => app.eval(`(() => { const i = document.querySelector('${inside} .flex-dice-roller-input'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); })()`);
const count = () => app.eval<number>(`${plugin}.history.length`);
const openPanel = async () => {
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); app.workspace.rightSplit.setSize?.(300); })()`);
  await app.until(`document.querySelector('${PANEL}')?.getBoundingClientRect().width > 200`);
  await sleep(300);
};

test('100 rolls to keep, which nobody chose, are 500', async () => {
  assert.equal(await app.eval(`${plugin}.settings.historySize`), 500);
});

test('only the card of a new roll is seen to enter, also when the list is drawn again', async (t) => {
  t.after(() => app.lessMotion(false));
  const motions = () => app.eval<[number, string, number][]>(`document.getAnimations().filter((a) => /^flex-dice-roller-(enter|lit)$/.test(a.animationName)).map((a) => [[...document.querySelectorAll('${CARD}')].indexOf(a.effect.target), a.animationName.split('-').pop(), Math.round(a.currentTime - a.effect.getTiming().delay)]).sort()`);
  const names = async () => (await motions()).map(([card, name]) => `${card} ${name}`);
  const roll = () => app.eval(`(async () => { const p = ${plugin}; await p.rollEntry({ id: 'x', formula: '2d6', notation: 'roll20', at: 0 }); })()`);
  // The rolls that were already there do not enter.
  await openPanel();
  assert.deepEqual(await motions(), []);
  const height = () => app.eval<number>(`document.querySelector('${CARD}').offsetHeight`);
  await roll();
  assert.deepEqual(await names(), ['0 enter', '0 lit']);
  assert.ok((await height()) > 20);
  // It is above the ones that it moves, and nothing is in the way of a click.
  assert.equal(await app.eval(`getComputedStyle(document.querySelector('${CARD}'), '::after').pointerEvents`), 'none');
  await sleep(400);
  await app.eval(`app.workspace.getLeavesOfType('flex-dice-roller-history')[0].view.render()`);
  const [[card, name, past], ...rest] = await motions();
  assert.deepEqual([card, name, rest], [0, 'lit', []]);
  assert.ok(past >= 380, `It went on from ${past} ms`);
  // Two rolls in a row: both are new.
  await roll();
  await roll();
  assert.deepEqual((await names()).filter((one) => one.endsWith('enter')), ['0 enter', '1 enter']);
  await sleep(1400);
  await app.eval(`app.workspace.getLeavesOfType('flex-dice-roller-history')[0].view.render()`);
  assert.deepEqual(await motions(), []);
  assert.equal(await app.eval(`document.querySelectorAll('${CARD}.is-entering').length`), 0);
  // A roll of another device does not enter.
  await app.eval(`${plugin}.changeHistory((h) => [{ ...h[0], id: 'far', at: Date.now() }, ...h])`);
  assert.deepEqual(await motions(), []);
  await app.lessMotion(true);
  await roll();
  assert.deepEqual(await names(), ['0 lit']);
  await app.eval(`${plugin}.changeHistory((h) => h.slice(5))`);
});

test('a card that already entered does not enter again when the tab of the dice tray comes back', async () => {
  await openPanel();
  const motions = () => app.eval<string[]>(`document.getAnimations().map((a) => a.animationName).filter((name) => /^flex-dice-roller-(enter|lit)$/.test(name))`);
  const mine = `app.workspace.getLeavesOfType('flex-dice-roller-history')[0]`;
  await app.eval(`${plugin}.rollEntry({ id: 'x', formula: '2d6', notation: 'roll20', at: 0 })`);
  assert.equal((await motions()).length, 2);
  await sleep(1500);
  await app.eval(`(() => { const mine = ${mine}; mine.parent.selectTab(mine.parent.children.find((leaf) => leaf !== mine)); })()`);
  await app.until(`document.querySelector('${CARD}').getClientRects().length === 0`);
  await app.eval(`(() => { const mine = ${mine}; mine.parent.selectTab(mine); })()`);
  await app.until(`document.querySelector('${CARD}').getClientRects().length > 0`);
  assert.deepEqual(await motions(), []);
  await app.eval(`${plugin}.changeHistory((h) => h.slice(1))`);
});

test('a roll made with the dice tray hidden enters once, when the tray is seen', async (t) => {
  await openPanel();
  const tray = `app.workspace.getLeavesOfType('flex-dice-roller-history')[0]`;
  const entering = () => app.eval<number[]>(`[...new Set(document.getAnimations().filter((a) => /^flex-dice-roller-(enter|lit)$/.test(a.animationName)).map((a) => [...document.querySelectorAll('${CARD}')].indexOf(a.effect.target)))].sort()`);
  const roll = () => app.eval(`${plugin}.rollEntry({ id: 'x', formula: '2d6', notation: 'roll20', at: 0 })`);
  const seen = (yes: boolean) => app.until(`(document.querySelector('${PANEL}')?.getClientRects().length > 0) === ${yes}`);
  const ways: [string, string, string][] = [
    ['another tab', `(() => { const mine = ${tray}; mine.parent.selectTab(mine.parent.children.find((leaf) => leaf !== mine)); })()`, `(() => { const mine = ${tray}; mine.parent.selectTab(mine); })()`],
    ['the sidebar', 'app.workspace.rightSplit.collapse()', 'app.workspace.rightSplit.expand()'],
    ['no tray', `${tray}.detach()`, `app.commands.executeCommandById('flex-dice-roller:open-history')`],
  ];
  for (const [name, hide, show] of ways) {
    await t.test(name, async () => {
      await app.eval(`void ${hide}`);
      await seen(false);
      await roll();
      await roll();
      // Longer than the animation.
      await sleep(1500);
      await app.eval(`void ${show}`);
      await seen(true);
      assert.deepEqual(await entering(), [0, 1]);
      // Only once.
      await sleep(1500);
      assert.deepEqual(await entering(), []);
      await app.eval(`void ${hide}`);
      await seen(false);
      await app.eval(`void ${show}`);
      await seen(true);
      await sleep(100);
      assert.deepEqual(await entering(), []);
    });
  }
  await app.eval(`${plugin}.changeHistory((h) => h.slice(6))`);
  await openPanel();
});

test('the buttons build a formula, and the panel rolls it with the open note', async () => {
  await app.rolled('roller.md', 'live');
  await openPanel();
  const dice = `${PANEL} .flex-dice-roller-roller__dice button`;
  // The two switches always do something: with an empty field they start the formula.
  const both = `${PANEL} .flex-dice-roller-roller__switch`;
  await press(both, 'Advantage');
  assert.equal(await field(PANEL), '2d20kh1');
  await press(both, 'Disadvantage');
  assert.equal(await field(PANEL), '2d20kl1');
  await type(PANEL, '2d6+3');
  await press(both, 'Advantage');
  assert.equal(await field(PANEL), '2d6+3');
  assert.match((await texts(`${PANEL} .flex-dice-roller-status`))[0], /no 1d20 to roll twice/);
  await app.screenshot('panel-no-d20');
  await type(PANEL, '');
  for (const die of ['d20', 'd6', 'd6']) await press(dice, die);
  assert.equal(await field(PANEL), '1d20+2d6');
  await app.click(label(PANEL, 'Take back the last die'));
  await app.click(label(PANEL, 'Add 1'));
  await app.click(label(PANEL, 'Add 1'));
  await app.click(label(PANEL, 'Subtract 1'));
  await press(`${PANEL} .flex-dice-roller-roller__switch`, 'Advantage');
  assert.equal(await field(PANEL), '2d20kh1+1d6+1');
  await app.screenshot('panel');
  await press(`${PANEL} .flex-dice-roller-roller__switch`, 'Disadvantage');
  assert.equal(await field(PANEL), '2d20kl1+1d6+1');
  // The check is live, and what is wrong is not rolled.
  await type(PANEL, '4d6 kh3');
  const before = await count();
  assert.match((await texts(`${PANEL} .flex-dice-roller-status.is-error`))[0], /kh3/);
  await press(`${PANEL} button`, 'Roll');
  assert.equal(await count(), before);
  await type(PANEL, '1d1+dex');
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history.length === ${before + 1}`);
  assert.deepEqual(await app.eval(`(({ formula, source }) => [formula, source])(${plugin}.history[0])`), ['1d1+dex', 'roller.md']);
});

test('each template has its buttons, chosen in the menu of the tray', async () => {
  const dice = `${PANEL} .flex-dice-roller-roller__dice button`;
  const mods = `${PANEL} .flex-dice-roller-roller__mods button`;
  const game = `${PANEL} .flex-dice-roller-roller__game button`;
  const SET = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];
  const choose = async (name: string) => {
    await app.click(label(PANEL, 'Dice tray options'));
    await press('.menu .menu-item', 'Template: ');
    await press('.menu .menu-item', name);
  };
  await type(PANEL, '');
  await choose('Savage Worlds');
  assert.deepEqual((await texts(dice)).filter(Boolean), SET);
  assert.equal((await texts(`${dice} .flex-dice-roller-roller__sign`)).length, 5);
  assert.equal(await app.eval(`${plugin}.settings.template`), 'savage');
  // With no die, the wild one asks for the trait.
  await app.click(label(PANEL, 'Add 1'));
  await press(game, 'Wild die');
  await app.screenshot('template-trait');
  await press('.menu .menu-item', 'd10');
  assert.equal(await field(PANEL), 'wild(1d10!, 1d6!)+1');
  await press(game, 'Wild die');
  assert.equal(await field(PANEL), '1d10!+1');
  await type(PANEL, '');
  await press(dice, 'd8');
  await press(game, 'Wild die');
  await app.click(label(PANEL, 'Add 1'));
  assert.equal(await field(PANEL), 'wild(1d8!, 1d6!)+1');
  assert.equal(await app.eval(`document.querySelector('${PANEL} .flex-dice-roller-roller__switch').getAttribute('aria-pressed')`), 'true');
  await app.screenshot('template-savage');
  // In a notation without the function, the formula is marked, and the button still works.
  await app.eval(`${plugin}.setNotation('rpgdiceroller')`);
  await type(PANEL, '1d8!');
  await press(game, 'Wild die');
  assert.equal(await field(PANEL), 'wild(1d8!, 1d6!)|roll20');
  assert.equal((await texts(`${PANEL} .flex-dice-roller-status.is-error`)).length, 0);
  await press(game, 'Wild die');
  assert.equal(await field(PANEL), '1d8!|roll20');
  await app.eval(`${plugin}.setNotation('roll20')`);
  for (const [name, base, formula] of [['Fate', '4dF', '4dF'], ['Traveller', '2d6', '2d6'], ['Daggerheart', 'Hope + Fear', '1d12[Hope]+1d12[Fear]']] as const) {
    await choose(name);
    await type(PANEL, '');
    await press(`${PANEL} .flex-dice-roller-roller__game button`, base);
    assert.equal(await field(PANEL), formula);
    assert.deepEqual((await texts(dice)).filter(Boolean), SET);
    assert.equal((await texts(mods)).length, 2);
    await app.screenshot(`template-${name.toLowerCase()}`);
  }
  await press(game, 'Disadvantage');
  assert.equal(await field(PANEL), '1d12[Hope]+1d12[Fear]-1d6');
  await press(dice, 'd8');
  assert.equal(await field(PANEL), '1d12[Hope]+1d12[Fear]-1d6+1d8');
  await choose('Basic');
  assert.deepEqual([(await texts(dice)).length, (await texts(mods)).length, (await texts(game)).length], [9, 3, 1]);
  // They are in two rows, as without the d2.
  assert.equal(await app.eval(`new Set([...document.querySelectorAll('${dice}')].map((e) => Math.round(e.getBoundingClientRect().top))).size`), 2);
  await type(PANEL, '');
  await press(dice, 'd2');
  assert.equal(await field(PANEL), '1d2');
  // The explosion of the last die goes round, by the notation that reads the formula.
  const explode = `${PANEL} [aria-label^="Exploding die"]`;
  const states: string[] = [];
  const click = async () => {
    await app.click(explode);
    states.push(`${await field(PANEL)} ${(await texts(explode))[0]}`);
  };
  await type(PANEL, '');
  await app.click(explode);
  assert.match((await texts(`${PANEL} .flex-dice-roller-status`))[0], /does not end in a die that can explode/);
  await press(dice, 'd6');
  await click();
  await app.screenshot('template-basic');
  await click();
  await app.eval(`${plugin}.setNotation('obsidiandiceroller')`);
  for (let i = 0; i < 3; i++) await click();
  assert.deepEqual(states, ['1d6! ∞', '1d6 ', '1d6! 1×', '1d6!i ∞', '1d6 ']);
  await app.eval(`${plugin}.setNotation('roll20')`);
  await choose('D&D');
  assert.deepEqual([(await texts(dice)).length, (await texts(mods)).length, await texts(game)], [9, 3, ['Advantage', 'Disadvantage']]);
});

test('the button of the coin goes round the coins, and the formula that was there comes back', async () => {
  const choose = async (name: string) => {
    await app.click(label(PANEL, 'Dice tray options'));
    await press('.menu .menu-item', 'Template: ');
    await press('.menu .menu-item', name);
  };
  await choose('Savage Worlds');
  const coin = `${PANEL} .flex-dice-roller-roller__game button`;
  const at = (await texts(coin)).findIndex((text) => text.startsWith('Coin'));
  const state = async () => [await field(PANEL), (await texts(coin))[at], await app.eval(`document.querySelectorAll('${coin}')[${at}].getAttribute('aria-pressed')`)];
  const dice = `${PANEL} .flex-dice-roller-roller__dice button`;
  assert.ok(!(await texts(dice)).includes('d2'));
  await type(PANEL, '1d8!+2');
  const round = async (last: string) => {
    for (const [formula, sign] of [['1d2|coin(yn)', 'Yes / No'], ['1d2|coin(+-)', '+ / −'], ['1d2|coin(ht)', 'Heads / Tails']]) {
      await app.click(coin, at);
      assert.deepEqual(await state(), [formula, `Coin${sign}`, 'true']);
      assert.equal(await app.eval(`document.querySelectorAll('${coin}')[${at}].getAttribute('aria-label')`), `Coin: ${sign}`);
      if (formula.includes('yn')) await app.screenshot('coin-button');
    }
    await app.click(coin, at);
    assert.deepEqual(await state(), [last, 'Coin', 'false']);
  };
  await round('1d8!+2');
  await type(PANEL, '');
  await round('');
  // Its texts are kept by the other buttons, and a die that is not a coin starts a new formula.
  await type(PANEL, '1d2|coin(Left, Right)');
  assert.deepEqual(await state(), ['1d2|coin(Left, Right)', 'CoinLeft / Right', 'true']);
  await app.click(`${PANEL} [aria-label="Add 1"]`);
  assert.equal(await field(PANEL), '1d2+1|coin(Left, Right)');
  // Long ones are cut in the button, and do not make it wider than the tray.
  await type(PANEL, '1d2|coin(The long road over the mountains, The old bridge)');
  assert.ok(await app.eval(`(() => { const b = document.querySelectorAll('${coin}')[${at}]; const p = b.parentElement; return b.getBoundingClientRect().right <= p.getBoundingClientRect().right + 1 && b.getBoundingClientRect().height < 50; })()`));
  await app.screenshot('coin-long');
  await type(PANEL, '1d2|coin(yn)');
  await press(dice, 'd6');
  assert.equal(await field(PANEL), '1d6!');
  await type(PANEL, '1d2|coin(maybe)');
  assert.match((await texts(`${PANEL} .flex-dice-roller-status`))[0], /Write \|coin\(yn\)/);
  await choose('Basic');
});

test('a coin of the tray keeps its faces in the result, in the history and in the note', async () => {
  await type(PANEL, '1d2|coin(Left, Right)');
  const count = await app.eval<number>(`${plugin}.history.length`);
  await app.eval('window.random = Math.random; Math.random = () => 0.9;');
  await app.click(`${PANEL} .flex-dice-roller-roller__go`);
  await app.until(`${plugin}.history.length > ${count}`, 8000);
  await app.eval('Math.random = window.random;');
  assert.deepEqual(await app.eval(`(({ formula, coin, roll }) => [formula, coin, roll.lines[0].coin])(${plugin}.history[0])`), ['1d2', ['Left', 'Right'], ['Left', 'Right']]);
  assert.match((await texts(`${PANEL} .flex-dice-roller-card`))[0], /^Coin: Left \/ Right.*Right/);
  await app.screenshot('coin-card');
  // A saved formula has the coin too.
  await app.eval(`(async () => { ${plugin}.settings.formulas.luck = '1d2|coin(yn)'; await ${plugin}.saveSettings(); })()`);
  const rolled = await app.eval(`(async () => { const { formula, coin } = await ${plugin}.rollTyped('luck', ''); return [formula, coin]; })()`);
  assert.deepEqual(rolled, ['luck', 'yesNo']);
  // The tests after this one count what is in the history.
  await app.eval(`(async () => { delete ${plugin}.settings.formulas.luck; await ${plugin}.saveSettings(); ${plugin}.last = null; await ${plugin}.changeHistory((all) => all.slice(1)); })()`);
  await type(PANEL, '');
});

test('the list is divided into sessions, and can show one note', async () => {
  const sessions = await texts('.flex-dice-roller-session');
  assert.equal(sessions.length, 3);
  assert.match(sessions[0], /rolls: 3$/);
  // From its first roll to its last one.
  assert.match(sessions[1], /^\d{4}-\d\d-\d\d \d\d:\d\d–\d\d:\d\d · rolls: 2$/);
  assert.equal((await texts(CARD)).length, 3);
  await app.click('.flex-dice-roller-session', 1);
  assert.equal((await texts(CARD)).length, 5);
  await press(`${PANEL} button`, 'Only this note');
  assert.deepEqual((await texts('.flex-dice-roller-session')).map((t) => t.slice(-1)), ['2', '1']);
  assert.equal((await texts(CARD)).length, 3);
  await app.screenshot('panel-note');
  await press(`${PANEL} button`, 'Only this note');
});

test('a roll is pinned, deleted and brought back, and clearing asks first and keeps the pinned ones', async () => {
  const card = await nth(CARD, '1d6');
  await app.click(`${CARD}__formula`, card);
  await app.click(`${CARD}__more`);
  await press('.menu .menu-item', 'Pin');
  assert.deepEqual(await texts('.flex-dice-roller-list__title'), ['Pinned']);
  assert.match((await texts(CARD))[0], /^1d6/);
  await app.screenshot('panel-pinned');
  const before = await count();
  await app.click(`${CARD}__formula`, await nth(CARD, '1d8'));
  await app.click(`${CARD}__more`, 1);
  await press('.menu .menu-item', 'Delete');
  await app.until(`${plugin}.history.length === ${before - 1}`);
  await app.click('.flex-dice-roller-undo');
  await app.until(`${plugin}.history.length === ${before}`);
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.click(label(PANEL, 'Dice tray options'));
  await press('.menu .menu-item', 'Clear the history');
  await app.screenshot('clear');
  assert.equal(await count(), before);
  await press('.modal button', 'Delete');
  await app.until(`${plugin}.history.length === 1 && ${plugin}.history[0].formula === '1d6'`);
});

test('a saved formula rolls with a click, and is made with a name for formulas', async () => {
  await press(`${PANEL} .flex-dice-roller-roller__saved button`, 'attack');
  await app.until(`${plugin}.history[0].formula === '1d1+4'`);
  await type(PANEL, '3d1');
  await app.click(label(PANEL, 'Save this formula'));
  await app.until(`document.querySelectorAll('.modal input').length === 3`);
  await app.eval(`(() => { const i = document.querySelector('.modal input'); i.value = 'Ataque furtivo'; i.dispatchEvent(new Event('input')); })()`);
  await app.screenshot('formula');
  await press('.modal button', 'Save');
  assert.deepEqual(await app.eval(`[${plugin}.settings.formulas.Ataque_furtivo, ${plugin}.settings.labels]`), ['3d1', { Ataque_furtivo: 'Ataque furtivo' }]);
  const at = await nth(`${PANEL} .flex-dice-roller-roller__saved button`, 'Ataque furtivo');
  await app.click(`${PANEL} .flex-dice-roller-roller__saved button`, at, { button: 'right' });
  await press('.menu .menu-item', 'Delete');
  assert.equal(await app.eval(`'Ataque_furtivo' in ${plugin}.settings.formulas`), false);
  await app.click('.flex-dice-roller-undo');
  await app.until(`${plugin}.settings.labels.Ataque_furtivo === 'Ataque furtivo'`);
  // Many of them take two rows, and the others are a number.
  await app.eval(`(async () => { for (let i = 0; i < 20; i++) ${plugin}.settings.formulas['formula_' + i] = '1d20+' + i; await ${plugin}.saveSettings(); })()`);
  await sleep(200);
  const shown = await texts(`${PANEL} .flex-dice-roller-roller__saved button`);
  assert.match(shown[shown.length - 1], /^\+\d+$/);
  const rows = `new Set([...document.querySelectorAll('${PANEL} .flex-dice-roller-roller__saved button')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top))).size`;
  assert.equal(await app.eval(rows), 2);
  await app.screenshot('panel-saved');
  await app.click(label(PANEL, 'Show all'));
  assert.equal((await texts(`${PANEL} .flex-dice-roller-roller__saved button`)).length, 23);
  // The title folds them, and says how many there are. This device remembers it.
  const title = `${PANEL} .flex-dice-roller-roller__title`;
  assert.deepEqual(await texts(title), ['Saved formulas23']);
  await app.click(title);
  assert.equal((await texts(`${PANEL} .flex-dice-roller-roller__saved button`)).length, 0);
  assert.equal(await app.eval(`app.loadLocalStorage('flex-dice-roller-saved-folded')`), 'true');
  await app.screenshot('panel-folded');
  await app.click(title);
  assert.match((await texts(`${PANEL} .flex-dice-roller-roller__saved button`)).pop() ?? '', /^\+\d+$/);
});

test('the buttons answer to the mouse, and sink while they are pressed', async () => {
  const style = (selector: string, what: string) => app.eval<string>(`getComputedStyle(document.querySelector('${selector}')).${what}`);
  const saved = `${PANEL} .flex-dice-roller-roller__saved button`;
  const die = `${PANEL} .flex-dice-roller-roller__dice button`;
  await app.hover(`${PANEL} .flex-dice-roller-input`);
  await sleep(250);
  const rest = await style(saved, 'backgroundColor');
  await app.hover(saved);
  await sleep(250);
  assert.notEqual(await style(saved, 'backgroundColor'), rest);
  await app.screenshot('saved-hover');
  for (const selector of [saved, die]) {
    assert.equal(await style(selector, 'transform'), 'none');
    await app.hover(selector);
    const at = await app.eval<{ x: number; y: number }>(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await app.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at, button: 'left', clickCount: 1 });
    await sleep(60);
    assert.equal(await style(selector, 'transform'), 'matrix(0.95, 0, 0, 0.95, 0, 0)');
    // Out of the button, so nothing is clicked.
    await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'left', buttons: 1 });
    await app.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 5, y: 5, button: 'left', clickCount: 1 });
    await sleep(300);
    assert.equal(await style(selector, 'transform'), 'none');
  }
});

test('the rolls are written to a note, with what is undone', async () => {
  await app.click(label(PANEL, 'Dice tray options'));
  await press('.menu .menu-item', 'Write the rolls to a note');
  await app.rolled('roller.md', 'read');
  await app.click('.markdown-preview-view .flex-dice-roller-roll');
  await type(PANEL, '2d1');
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.eval(`${plugin}.undone([${plugin}.history[0].id])`);
  await app.until(`app.vault.getFiles().some((f) => f.path.startsWith('Dice rolls/Rolls 20'))`);
  await app.until(`app.vault.adapter.read(${plugin}.logbook.path()).then((t) => t.split('\\n').length === 4)`);
  const lines = (await app.eval<string>(`app.vault.adapter.read(${plugin}.logbook.path())`)).split('\n').map((line) => line.replace(/^- \d\d:\d\d · /, ''));
  assert.deepEqual(lines, ['[[roller]] · 1d1+dex → \\[1\\]+3 → 4', '[[roller]] · 2d1 → \\[1, 1\\] → 2', '[[roller]] · undone: 2d1 → \\[1, 1\\] → 2', '']);
  await app.screenshot('panel-writing');
  // The note that is open goes on where it is.
  await press(`${PANEL} a`, 'Writing to');
  await app.until(`app.workspace.getActiveFile()?.path.startsWith('Dice rolls/')`);
  await app.click(label(PANEL, 'Dice tray options'));
  await press('.menu .menu-item', 'Write the rolls to a note');
  assert.equal(await app.eval(`${plugin}.logbook.on`), false);
});

test('the commands roll the last formula again and insert its result', async () => {
  await app.rolled('roller.md', 'live');
  await app.eval(`(() => { const { editor } = app.workspace.activeEditor; editor.focus(); editor.setCursor(editor.offsetToPos(editor.getValue().indexOf('here:') + 5)); })()`);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll-last')`);
  await app.until(`[...document.querySelectorAll('.notice')].some((n) => n.textContent === '2d1 → [1, 1] → 2')`);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:insert-last')`);
  await app.until(`app.workspace.activeEditor.editor.getValue().includes('here:2d1 → \\\\[1, 1\\\\] → 2')`);
  await app.click('.flex-dice-roller-undo');
  await app.until(`app.workspace.activeEditor.editor.getValue().includes('here:\\n')`);
});

test('the dialog has the same roller, works with the keyboard and writes into the note', async () => {
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:roll')`);
  await app.until(`document.activeElement?.matches('.flex-dice-roller-modal .flex-dice-roller-input')`);
  assert.equal(await field('.flex-dice-roller-modal'), '2d1');
  await app.key('Enter', { text: '\r' });
  await app.until(`!!document.querySelector('.flex-dice-roller-modal .flex-dice-roller-card.is-open .flex-dice-roller-detail')`);
  await app.screenshot('dialog-roller');
  // A formula saved here shows here at once.
  const saved = '.flex-dice-roller-modal .flex-dice-roller-roller__count';
  const before = Number((await texts(saved))[0]);
  await app.click(label('.flex-dice-roller-modal', 'Save this formula'));
  await app.until(`document.querySelectorAll('.modal').length === 2`);
  await app.eval(`(() => { const i = [...document.querySelectorAll('.modal')].pop().querySelector('input'); i.value = 'Star'; i.dispatchEvent(new Event('input')); })()`);
  await press('.modal button.mod-cta', 'Save');
  await app.until(`document.querySelectorAll('.modal').length === 1`);
  await app.until(`document.querySelector('${saved}').textContent === '${before + 1}'`);
  await app.eval(`${plugin}.deleteFormula('Star')`);
  await press('.flex-dice-roller-modal button', 'Insert result');
  await app.until(`app.workspace.activeEditor.editor.getValue().includes('2d1 → \\\\[1, 1\\\\] → 2')`);
  assert.equal(await app.eval(`!!document.querySelector('.flex-dice-roller-modal')`), false);
  assert.equal(await app.eval(`${plugin}.rollers.size`), 1);
  await app.click('.flex-dice-roller-undo');
});

test('on a phone the roller is at the bottom, and at least half of the panel is for the cards', async (t) => {
  await app.phone(true);
  t.after(() => app.phone(false));
  await app.rolled('roller.md', 'read');
  await app.eval(`(async () => { for (let i = 0; i < 6; i++) await ${plugin}.rollEntry({ id: 'x', formula: (i + 1) + 'd6', notation: 'roll20', at: 0 }); await app.commands.executeCommandById('flex-dice-roller:open-history'); })()`);
  await sleep(1000);
  await app.screenshot('panel-phone-open');
  // A phone that never folded them starts with them folded.
  await app.eval(`(() => { app.saveLocalStorage('flex-dice-roller-saved-folded', null); ${plugin}.folded = null; for (const r of ${plugin}.rollers) r.refresh(); })()`);
  assert.equal((await texts(`${PANEL} .flex-dice-roller-roller__saved button`)).length, 0);
  await app.screenshot('panel-phone');
  // Every template fits, with its formulas open too.
  for (const id of ['basic', 'savage', 'fate', 'pbta', 'daggerheart', 'cthulhu', 'vampire', 'dnd']) {
    for (const folded of [false, true]) {
      await app.eval(`(async () => { ${plugin}.settings.template = '${id}'; await ${plugin}.saveSettings(); ${plugin}.foldSaved(${folded}); })()`);
      const share = await app.eval<number>(`document.querySelector('${PANEL} .flex-dice-roller-roller').getBoundingClientRect().height / document.querySelector('${PANEL}').getBoundingClientRect().height`);
      assert.ok(share <= 0.52, `${id}: the roller takes ${share}`);
    }
    await app.screenshot(`phone-${id}`);
    // What a game always rolls is never behind the "…".
    if (id === 'pbta' || id === 'daggerheart') {
      assert.deepEqual([(await texts(`${PANEL} .flex-dice-roller-roller__game button`)).length, (await texts(`${PANEL} .flex-dice-roller-roller__mods button`)).length], [3, 2]);
      const more = `${PANEL} .flex-dice-roller-roller__more`;
      if ((await app.eval<number>(`document.querySelector('${more}').getClientRects().length`)) > 0) await app.click(more);
      assert.ok((await texts(`${PANEL} .flex-dice-roller-roller__dice button`)).length > 5);
      await app.screenshot(`phone-${id}-whole`);
      await app.eval(`document.querySelector('${PANEL} .flex-dice-roller-roller').classList.remove('is-whole')`);
    }
  }
  const box = await app.eval<Record<string, number | boolean>>(`(() => {
    const at = (s) => document.querySelector('${PANEL} ' + s).getBoundingClientRect();
    const panel = document.querySelector('${PANEL}').getBoundingClientRect();
    const roller = at('.flex-dice-roller-roller');
    const small = [...document.querySelectorAll('${PANEL} button')].filter((b) => b.getClientRects().length && !b.matches('.flex-dice-roller-roller__clear, .is-more') && b.getBoundingClientRect().height < 43).map((b) => b.className + b.textContent);
    return { below: roller.top >= at('.flex-dice-roller-list').bottom - 1, share: roller.height / panel.height, small: small.join(), focus: document.activeElement?.tagName === 'INPUT' };
  })()`);
  assert.equal(box.below, true);
  assert.ok((box.share as number) <= 0.52, `the roller takes ${box.share}`);
  assert.deepEqual([box.small, box.focus], ['', false]);
  // A button does not open the keyboard.
  await app.click(`${PANEL} .flex-dice-roller-roller__dice button`, 5);
  assert.equal(await app.eval(`document.activeElement?.tagName === 'INPUT'`), false);
  await app.eval(`document.querySelector('${PANEL} .flex-dice-roller-input').focus()`);
  assert.equal((await texts(`${PANEL} .flex-dice-roller-roller__dice button`)).length, 0);
  await app.screenshot('panel-phone-typing');
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
