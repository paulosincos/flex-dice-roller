// The templates of the games with dice of their own, and the ones that a person makes.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { template: 'genesys', dice3d: 'off' } });
});
after(() => app?.close());

const plugin = `app.plugins.plugins['flex-dice-roller']`;
const PANEL = '.flex-dice-roller-history';
const GAME = `${PANEL} .flex-dice-roller-roller__game button`;
const DICE = `${PANEL} .flex-dice-roller-roller__dice button`;
const MODAL = '.flex-dice-roller-template';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const texts = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim())`);
const labels = (selector: string) => app.eval<string[]>(`[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => e.getAttribute('aria-label') ?? e.textContent)`);
const press = async (selector: string, text: string) => {
  const all = await texts(selector);
  const at = all.findIndex((t) => t.includes(text));
  assert.ok(at >= 0, `${text} in ${all.join(' | ')}`);
  await app.click(selector, at);
};
const named = (name: string, inside = PANEL) => app.click(`${inside} [aria-label="${name}"]`);
const field = (inside = PANEL) => app.eval<string>(`document.querySelector('${inside} .flex-dice-roller-input').value`);
const write = (selector: string, value: string, at = 0) => app.eval(`(() => { const i = document.querySelectorAll(${JSON.stringify(selector)})[${at}]; i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input')); })()`);
const type = (value: string) => write(`${PANEL} .flex-dice-roller-input`, value);
const status = async () => (await texts(`${PANEL} .flex-dice-roller-status`)).join();
const choose = async (id: string) => {
  await app.eval(`(async () => { ${plugin}.settings.template = '${id}'; await ${plugin}.saveSettings(); })()`);
  await type('');
};
const BUTTONS = `[...(app.setting.activeTab?.containerEl.querySelectorAll('button') ?? [])].map((b) => b.textContent)`;
/** The buttons of the settings of the plugin, which may have a window of their own, or what else is read there. */
const inSettings = async (what = BUTTONS) => {
  await app.eval(`void (app.setting.open(), app.setting.openTabById('flex-dice-roller'))`);
  await app.until(`${BUTTONS}.includes('New template')`);
  const all = await app.eval<string[]>(what);
  await app.eval(`void app.setting.close()`);
  return all;
};

test('the dice of symbols have their names, colors and shapes, and are never with numbers', async () => {
  await app.rolled('roller.md', 'live');
  await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); app.workspace.rightSplit.setSize?.(300); })()`);
  await app.until(`document.querySelector('${PANEL}')?.getBoundingClientRect().width > 200`);
  await sleep(300);
  assert.deepEqual((await texts(GAME)).filter(Boolean), ['Ability', 'Proficiency', 'Difficulty', 'Challenge', 'Boost', 'Setback']);
  assert.deepEqual((await labels(GAME)).slice(-2), ['Upgrade: Ability to Proficiency', 'Upgrade: Difficulty to Challenge']);
  for (const die of ['Ability', 'Ability', 'Difficulty', 'Boost']) await press(GAME, die);
  assert.equal(await field(), '2g1p1b');
  await named('Upgrade: Ability to Proficiency');
  assert.equal(await field(), '1g1y1p1b');
  await app.screenshot('template-genesys');
  await named('Take back the last die');
  assert.equal(await field(), '1g1y1p');
  await named('Add 1');
  assert.equal(await field(), '1g1y1p');
  assert.match(await status(), /A number cannot be added/);
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history[0]?.formula === '1g1y1p'`);
  // The other kind of dice is another formula, and it says so.
  await press(DICE, 'd8');
  assert.equal(await field(), '1d8');
  assert.match(await status(), /new formula/);
  await press(GAME, 'Setback');
  assert.equal(await field(), '1k');
  await type('3');
  await press(GAME, 'Ability');
  assert.equal(await field(), '3g');
  // They are read in any notation.
  await app.eval(`${plugin}.setNotation('obsidiandiceroller')`);
  await press(GAME, 'Ability');
  assert.equal(await field(), '4g');
  await app.eval(`${plugin}.setNotation('roll20')`);
  await choose('starwars');
  assert.ok((await texts(GAME)).includes('Force'));
  await app.screenshot('template-starwars');
});

test('Call of Cthulhu and the pools of successes write what the game rolls', async () => {
  await choose('cthulhu');
  await press(GAME, 'Bonus');
  assert.equal(await field(), 'bonus(1)');
  await press(GAME, 'Bonus');
  assert.equal(await field(), 'bonus(2)');
  await app.screenshot('template-cthulhu');
  await press(GAME, 'Penalty');
  assert.equal(await field(), 'penalty(1)');
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history[0]?.formula === 'penalty(1)'`);
  await app.eval(`${plugin}.setNotation('rpgdiceroller')`);
  await type('');
  await press(GAME, 'Bonus');
  assert.equal(await field(), 'bonus(1)|roll20');
  await app.eval(`${plugin}.setNotation('roll20')`);
  await choose('successes');
  await type('7');
  await press(GAME, 'd10 8+');
  assert.equal(await field(), '7d10>=8');
  await press(GAME, 'd10 8+');
  await app.click(`${PANEL} [aria-label^="Exploding die"]`);
  assert.equal(await field(), '8d10>=8!');
  await app.screenshot('template-successes');
});

test('Vampire has a button for each kind of die, and its result says what the Hunger did', async () => {
  await choose('vampire');
  await type('6');
  await press(GAME, 'Hunger die');
  await press(GAME, 'Hunger die');
  assert.equal(await field(), 'hunger(4d10>=6, 2d10>=6)');
  assert.deepEqual(await texts(GAME), ['Normal die4', 'Hunger die2', 'Difficulty']);
  // The ones of the dice only add, so they are not said to be pressed.
  const pressed = () => app.eval<(string | null)[]>(`[...document.querySelectorAll('${GAME}')].map((b) => b.getAttribute('aria-pressed'))`);
  assert.deepEqual(await pressed(), [null, null, 'false']);
  for (let i = 0; i < 3; i++) await press(GAME, 'Difficulty');
  assert.equal(await field(), 'hunger(4d10>=6, 2d10>=6, 3)');
  assert.deepEqual(await texts(GAME), ['Normal die4', 'Hunger die2', 'Difficulty3']);
  assert.deepEqual(await pressed(), [null, null, 'true']);
  await app.screenshot('template-vampire');
  // After the last one there is none.
  for (let i = 0; i < 5; i++) await press(GAME, 'Difficulty');
  assert.equal(await field(), 'hunger(4d10>=6, 2d10>=6)');
  assert.deepEqual(await pressed(), [null, null, 'false']);
  await named('Take back the last die');
  assert.equal(await field(), 'hunger(3d10>=6, 2d10>=6)');
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history[0]?.formula === 'hunger(3d10>=6, 2d10>=6)'`);
  // With so many dice, each formula has only one end.
  const ends = [];
  for (const formula of ['hunger(100d10, 0d10)', 'hunger(1d10, 100d10)', 'hunger(1d10, 100d10, 100)']) {
    ends.push(await app.eval(`(async () => { const p = ${plugin}; await p.rollEntry({ id: 'x', formula: '${formula}', notation: 'roll20', at: 0 }); return p.history[0].roll.notes; })()`));
  }
  assert.deepEqual(ends, [['Critical success'], ['Messy critical'], ['Bestial failure']]);
  // In another notation, the formula gets the one that reads it.
  await app.eval(`${plugin}.setNotation('fvtt')`);
  await type('6');
  await press(GAME, 'Hunger die');
  assert.equal(await field(), 'hunger(5d10, 1d10)|roll20');
  assert.equal((await texts(`${PANEL} .flex-dice-roller-status.is-error`)).length, 0);
  await app.eval(`${plugin}.setNotation('roll20')`);
  await type('');
});

test('with the notation of Foundry VTT, the buttons write it, and what is rolled keeps it', async () => {
  const flame = `${PANEL} [aria-label^="Exploding die"]`;
  await choose('successes');
  // The panel is open, and its buttons change with the setting.
  await app.eval(`${plugin}.setNotation('fvtt')`);
  await type('7');
  await press(GAME, 'd10 8+');
  assert.equal(await field(), '7d10cs>=8');
  await app.click(flame);
  assert.equal(await field(), '7d10xocs>=8');
  await app.click(flame);
  assert.equal(await field(), '7d10xcs>=8');
  assert.equal((await texts(`${PANEL} .flex-dice-roller-status.is-error`)).length, 0);
  await app.screenshot('template-foundry');
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history[0]?.formula === '7d10xcs>=8'`);
  assert.equal(await app.eval(`${plugin}.history[0].notation`), 'fvtt');
  await choose('fate');
  await type('');
  await press(GAME, '4dF');
  assert.equal(await field(), '4df');
  await choose('savage');
  await type('1d8x');
  await press(GAME, 'Wild die');
  assert.equal(await field(), 'wild(1d8!, 1d6!)|roll20');
  // One roll of a note can have it, whatever the setting is.
  await app.eval(`${plugin}.setNotation('roll20')`);
  await type('{1d20, 10}kh + 3 # Stealth|fvtt');
  assert.equal((await texts(`${PANEL} .flex-dice-roller-status.is-error`)).length, 0);
  await type('5d10x10cs>=8');
  assert.match((await texts(`${PANEL} .flex-dice-roller-status.is-error`)).join(), /Foundry VTT notation: add \|fvtt/);
  await type('');
});

test('with the notations of the bots, the buttons write them, and a comparison stays at the end', async () => {
  const flame = `${PANEL} [aria-label^="Exploding die"]`;
  const errors = async () => (await texts(`${PANEL} .flex-dice-roller-status.is-error`)).length;
  await choose('successes');
  await app.eval(`${plugin}.setNotation('avrae')`);
  await type('3d6 >= 12');
  await app.click(flame);
  assert.equal(await field(), '3d6e6 >= 12');
  assert.equal(await errors(), 0);
  await type('');
  await press(GAME, 'd6 5+');
  assert.equal(await field(), '1d6>=5|roll20');
  assert.equal(await errors(), 0);
  await app.eval(`${plugin}.setNotation('rollem')`);
  await type('4#1d20+2');
  assert.equal(await errors(), 0);
  await press(`${PANEL} .flex-dice-roller-roller__go`, 'Roll');
  await app.until(`${plugin}.history[0]?.formula === '4#1d20+2'`);
  assert.equal(await app.eval(`${plugin}.history[0].notation`), 'rollem');
  await app.eval(`${plugin}.setNotation('roll20')`);
  await type('');
});

// The one from the start, and then all the others by their names, with the ones of the person among them.
const NAMES = ['Basic', '2d6 (PbtA, Traveller)', 'Call of Cthulhu', 'D&D', 'Daggerheart', 'Fate', 'Genesys', 'My game', 'Savage Worlds', 'Star Wars', 'Successes', 'Vampire (V5)'];

test('a person makes a template from another one, and changes it', async () => {
  await choose('dnd');
  assert.ok(!(await inSettings()).includes('Edit the template'));
  await named('Dice tray options');
  await press('.menu .menu-item', 'Template: D&D');
  await press('.menu .menu-item', 'New template');
  await app.until(`!!document.querySelector('${MODAL}')`);
  assert.deepEqual(await texts(`${MODAL} .setting-item-name`).then((all) => all.filter(Boolean).slice(-4)), ['Explosion button', 'Buttons', 'Advantage (d20)', 'Disadvantage (d20)']);
  // The buttons can be tried, and nothing is rolled.
  await press(`${MODAL} .flex-dice-roller-roller__game button`, 'Advantage');
  assert.equal(await field(MODAL), '2d20kh1');
  assert.equal((await texts(`${MODAL} .flex-dice-roller-roller__go`)).length, 0);
  await app.screenshot('own-new');
  await press(`${MODAL} button`, 'Add a button');
  await app.until(`document.querySelectorAll('.modal').length > 1 && !!document.querySelector('.modal input[placeholder="1d8+2"]')`);
  const inputs = '.modal-container:last-of-type .modal input[type="text"]';
  await press('.modal-container:last-of-type button', 'Save');
  assert.equal((await texts('.modal-container:last-of-type .is-error')).filter(Boolean).length, 1);
  await write(inputs, '1d20+5');
  await write(inputs, 'Attack', 1);
  // It always adds, until the other is chosen.
  const radios = '.modal-container:last-of-type input[type="radio"]';
  assert.deepEqual(await app.eval(`[...document.querySelectorAll('${radios}')].map((r) => r.checked)`), [true, false]);
  await app.click(radios, 1);
  await app.screenshot('own-button');
  await press('.modal-container:last-of-type button', 'Save');
  await app.until(`!document.querySelector('.modal input[placeholder="1d8+2"]')`);
  assert.ok((await texts(`${MODAL} .flex-dice-roller-roller__game button`)).includes('Attack'));
  assert.ok((await texts(`${MODAL} .setting-item-description`)).includes('1d20+5 · Add or remove'));
  // The explosion button is a switch, and has no place in the list.
  const explosion = `${MODAL} .flex-dice-roller-roller__mods [aria-label^="Exploding die"]`;
  assert.equal((await labels(explosion)).length, 1);
  await app.click(`${MODAL} .mod-toggle .checkbox-container`, 1);
  assert.equal((await labels(explosion)).length, 0);
  await named('Move up: Attack, 3', MODAL);
  await press(`${MODAL} button`, 'Add a ready button');
  assert.ok(!(await texts('.menu .menu-item')).includes('Exploding die'));
  await press('.menu .menu-item', 'Wild die');
  // It has to have a name.
  await press(`${MODAL} button`, 'Save');
  assert.match((await texts(`${MODAL} .is-error`)).join(), /name/);
  await write(`${MODAL} .setting-item input[type="text"]`, 'My game');
  await app.screenshot('own-ready');
  await press(`${MODAL} button`, 'Save');
  await app.until(`!document.querySelector('${MODAL}')`);
  assert.deepEqual(await app.eval(`${plugin}.settings.templates.map(({ name, set, buttons }) => ({ name, set, buttons }))`), [
    { name: 'My game', set: true, buttons: [{ ready: 'advantage' }, { text: 'Attack', write: '1d20+5', first: true }, { ready: 'disadvantage' }, { ready: 'wild' }] },
  ]);
  assert.ok((await inSettings()).includes('Edit the template'));
  assert.deepEqual(await inSettings(`[...app.setting.activeTab.containerEl.querySelectorAll('select')].map((s) => [...s.options].map((o) => o.textContent)).find(([first]) => first === 'Basic')`), NAMES);
  assert.deepEqual(await texts(GAME), ['Advantage', 'Attack', 'Disadvantage', 'Wild die']);
  await press(GAME, 'Attack');
  assert.equal(await field(), '1d20+5');
  assert.equal(await app.eval(`document.querySelectorAll('${GAME}')[1].getAttribute('aria-pressed')`), 'true');
  await app.screenshot('own-tray');
});

test('the menu of the tray has it too, and what is deleted comes back', async () => {
  await named('Dice tray options');
  await press('.menu .menu-item', 'Template: My game');
  const items = await texts('.menu .menu-item');
  assert.deepEqual(items, [...NAMES, 'Edit the template', 'New template']);
  assert.deepEqual(await app.eval(`[...document.querySelectorAll('.menu .menu-item, .menu .menu-separator')].flatMap((e, i) => (e.matches('.menu-separator') ? [i] : []))`), [1, NAMES.length + 1]);
  await app.screenshot('own-menu');
  await press('.menu .menu-item', 'Edit the template');
  await app.until(`!!document.querySelector('${MODAL}')`);
  await press(`${MODAL} button`, 'Delete the template');
  await app.until(`${plugin}.settings.template === 'basic'`);
  assert.deepEqual(await app.eval(`${plugin}.settings.templates`), []);
  await app.click('.flex-dice-roller-undo');
  await app.until(`${plugin}.settings.templates.length === 1 && ${plugin}.settings.template === ${plugin}.settings.templates[0].id`);
  assert.deepEqual((await texts(GAME)).slice(0, 3), ['Advantage', 'Attack', 'Disadvantage']);
});

test('twelve buttons can be used in a narrow panel and on a phone', async (t) => {
  await app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
  await app.eval(`(async () => { const s = ${plugin}.settings; s.templates = [{ id: 'own-many', name: 'Many', set: true, buttons: Array.from({ length: 12 }, (_, i) => ({ text: 'Button ' + (i + 1), write: '1d' + (i + 2) })) }]; s.template = 'own-many'; await ${plugin}.saveSettings(); })()`);
  assert.equal((await texts(GAME)).length, 12);
  const out = `(() => { const box = document.querySelector('${PANEL}').getBoundingClientRect(); return [...document.querySelectorAll('${GAME}')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < box.left || r.right > box.right + 1; }).length; })()`;
  assert.equal(await app.eval(out), 0);
  await app.screenshot('own-many');
  await app.phone(true);
  t.after(() => app.phone(false));
  await app.eval(`app.commands.executeCommandById('flex-dice-roller:open-history')`);
  await sleep(800);
  for (const id of ['own-many', 'genesys', 'starwars', 'successes', 'cthulhu', 'vampire']) {
    await app.eval(`(async () => { ${plugin}.settings.template = '${id}'; await ${plugin}.saveSettings(); })()`);
    const share = await app.eval<number>(`document.querySelector('${PANEL} .flex-dice-roller-roller').getBoundingClientRect().height / document.querySelector('${PANEL}').getBoundingClientRect().height`);
    await app.screenshot(`phone-${id}`);
    assert.ok(share <= 0.52, `${id}: the roller takes ${share}`);
    assert.equal(await app.eval(out), 0, id);
    // The last one is reached.
    await app.click(GAME, (await texts(GAME)).length - 1);
    assert.notEqual(await field(), '', id);
    await type('');
  }
  await app.eval(`(async () => { ${plugin}.settings.template = 'own-many'; await ${plugin}.saveSettings(); document.querySelectorAll('.modal-close-button').forEach((b) => b.click()); })()`);
});

test('nothing failed in the console', () => {
  assert.deepEqual(app.errors, []);
});
