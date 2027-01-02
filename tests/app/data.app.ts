// The settings and the history that each version before this one saved (`tests/data`, made by `make-data.ts`).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const DATA = resolve(import.meta.dirname, '..', 'data');
const plugin = `app.plugins.plugins['flex-dice-roller']`;
const CARD = '.flex-dice-roller-history .flex-dice-roller-card';
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface Entry {
  id?: string;
  formula: string;
  at: number;
  source?: string;
  notation?: string;
  pin?: number;
  undone?: boolean;
  /** Of 0.2.0. */
  total?: string;
  breakdown?: string;
  roll?: unknown;
  parts?: unknown;
  old?: { total: string; breakdown: string };
}

let app: Obsidian;
before(async () => {
  app = await Obsidian.start();
});
after(() => app?.close());

const start = () => app.eval(`app.plugins.enablePlugin('flex-dice-roller')`);
const stop = () => app.eval(`app.plugins.disablePlugin('flex-dice-roller')`);
const read = () => app.eval<Entry[]>(`${plugin}.history`);

test('a setting that changes while others are being saved is never undone, and one of another device is read', async () => {
  const lost = await app.eval<string[]>(`(async () => {
    const q = ${plugin};
    const wait = (ms) => new Promise((d) => setTimeout(d, ms));
    const [stat, load] = [q.getModifiedTime.bind(q), q.loadData.bind(q)];
    let expected = '';
    const put = (name) => { expected = name; q.settings.logName = name; return q.saveSettings(); };
    const lost = [];
    for (let i = 0; i < 4; i++) {
      // Obsidian looks at the time of the file a little after a save. Another save at that moment makes it read the file again.
      const looked = new Promise((done) => {
        q.getModifiedTime = () => { q.getModifiedTime = stat; const time = stat(); void put('b' + i); done(); return time; };
      });
      // A person changes something while it is read: saved at once in a round, and in the other only chosen.
      q.loadData = () => { q.loadData = load; const data = load(); if (i % 2) void put('c' + i); else q.settings.logName = expected = 'c' + i; return data; };
      await put('a' + i);
      await Promise.race([looked, wait(3000)]);
      for (let n = 0; n < 60; n++) { await wait(10); if (q.settings.logName !== expected) { lost.push(expected + ' -> ' + q.settings.logName); break; } }
      q.loadData = load;
      await q.saveSettings();
    }
    return lost;
  })()`);
  assert.deepEqual(lost, []);
  await sleep(1200);
  const path = join(app.pluginFolder, 'data.json');
  const data = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  for (const name of ['Other {date}', 'Third {date}']) {
    writeFileSync(path, JSON.stringify({ ...data, logName: name }, null, 2));
    await app.until(`${plugin}.settings.logName === '${name}'`);
    await sleep(300);
  }
  await app.eval(`(${plugin}.settings.logName = 'Rolls {date}', ${plugin}.saveSettings())`);
});

for (const version of readdirSync(DATA)) {
  test(`what ${version} saved is all here, can be used, and stays`, async () => {
    const files = readdirSync(join(DATA, version));
    const saved = JSON.parse(readFileSync(join(DATA, version, 'data.json'), 'utf8')) as Record<string, unknown> & { history?: Entry[] };
    const entries = saved.history ?? (JSON.parse(readFileSync(join(DATA, version, 'history.json'), 'utf8')) as { entries: Entry[] }).entries;
    await stop();
    await sleep(300);
    rmSync(join(app.pluginFolder, 'history.json'), { force: true });
    for (const name of files) writeFileSync(join(app.pluginFolder, name), readFileSync(join(DATA, version, name)));
    await start();
    await app.until(`${plugin}?.history.length > 0`);

    const now = await app.eval<Record<string, unknown>>(`${plugin}.settings`);
    // The color of the Hunger dice came after 1.0.3: its rule is the only thing that is added, after the one of the coin.
    const rules = saved.diceRules as { id: string }[] | undefined;
    const hunger = { id: 'hunger', name: '', color: '', when: [{ what: 'function', value: 'hunger', number: 2 }] };
    const expected = rules?.some(({ id }) => id === 'hunger') === false ? { ...saved, diceRules: rules.flatMap((rule) => (rule.id === 'd2' ? [rule, hunger] : [rule])) } : saved;
    for (const [key, value] of Object.entries(expected)) if (key !== 'history' && key !== 'version') assert.deepEqual(now[key], value, key);

    const facts = (all: Entry[]) => all.map(({ formula, at, source, notation, pin, undone, total, breakdown, roll, parts, old }) => ({ formula, at, source, notation, pin, undone, roll, parts, old: old ?? (total === undefined ? undefined : { total, breakdown }) }));
    // The same as when it is written, with no key that has no value.
    const plain = (all: Entry[]) => JSON.parse(JSON.stringify(facts(all))) as unknown;
    const first = await read();
    assert.deepEqual(plain(first), plain(entries));

    // Every card opens, and a roll of that time rolls again.
    await app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); })()`);
    await app.until(`document.querySelectorAll('${CARD}').length === ${entries.length}`);
    await app.eval(`(() => { for (let i = 0; i < ${entries.length}; i++) document.querySelectorAll('${CARD}')[i].querySelector('.flex-dice-roller-card__formula').click(); })()`);
    const texts = await app.eval<string[]>(`[...document.querySelectorAll('${CARD}')].map((e) => e.textContent)`);
    // The pinned ones are on top.
    for (const { formula } of entries) assert.ok(texts.some((text) => text.includes(formula)), formula);
    await app.screenshot(`data-${version}`);
    await app.eval(`(async () => { await ${plugin}.rollEntry(${plugin}.history[0]); })()`);
    assert.equal((await read()).length, entries.length + 1);

    // After it starts again, it is all still there, and what is in the file of the settings is only the settings.
    await sleep(500);
    await stop();
    await sleep(300);
    await start();
    await app.until(`${plugin}?.history.length === ${entries.length + 1}`);
    assert.deepEqual(plain((await read()).slice(1)), plain(entries));
    assert.equal('history' in (JSON.parse(readFileSync(join(app.pluginFolder, 'data.json'), 'utf8')) as object), false);
  });
}

test('nothing failed in the console', () => assert.deepEqual(app.errors, []));
