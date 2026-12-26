// Equal codes in one note: each result goes into its own code, also when another one was written before it.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const NOTE = Array.from({ length: 5 }, (_, i) => `P${i} \`dice-mod: 1d6+4\`\n`).join('\n');
const KEEP = 'A `dice+: 1d6+4`\n\nB `dice+: 1d6+4`\n';
const plugin = `app.plugins.plugins['flex-dice-roller']`;
const SELECTOR = { read: '.markdown-preview-view .flex-dice-roller-roll', live: '.cm-content .flex-dice-roller-roll' };

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { dice3d: 'on' }, notes: { 'same.md': NOTE, 'kept.md': KEEP } });
});
after(() => app?.close());

const read = (path: string) => app.eval<string>(`app.vault.adapter.read('${path}')`);
const landed = () => app.until(`!${plugin}.tray.flying`);
/** Which paragraphs of the note still have their code. */
const left = async () => [...(await read('same.md')).matchAll(/P(\d) `dice-mod/g)].map((m) => Number(m[1]));
const until = (rest: number[]) => app.until(`app.vault.adapter.read('same.md').then((t) => JSON.stringify([...t.matchAll(/P(\\d) \`dice-mod/g)].map((m) => Number(m[1]))) === '${JSON.stringify(rest)}')`);
/** The roll of a paragraph, by its place on the screen now. */
const click = async (mode: 'read' | 'live', name: string) => {
  // The details of the last roll would cover the next one.
  await app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await app.until(`!document.querySelector('.flex-dice-roller-details')`);
  const at = await app.eval<number>(`[...document.querySelectorAll('${SELECTOR[mode]}')].findIndex((e) => e.closest('p, .cm-line').textContent.startsWith('${name}'))`);
  assert.ok(at >= 0, name);
  await app.click(SELECTOR[mode], at);
};

beforeEach(async () => {
  await landed();
  await app.eval(`${plugin}.tray.stop()`);
  await app.eval(`(async () => { await app.vault.adapter.write('same.md', ${JSON.stringify(NOTE)}); await app.vault.adapter.write('kept.md', ${JSON.stringify(KEEP)}); })()`);
  await app.until(`app.vault.cachedRead(app.vault.getAbstractFileByPath('same.md')).then((t) => t === ${JSON.stringify(NOTE)})`);
});

for (const mode of ['read', 'live'] as const) {
  test(`dice-mod writes in its own code long after another one was written, in ${mode} mode`, async () => {
    await app.rolled('same.md', mode);
    await app.until(`document.querySelectorAll('${SELECTOR[mode]}').length === 5`);
    await click(mode, 'P0');
    await landed();
    await until([1, 2, 3, 4]);
    await new Promise((done) => setTimeout(done, 1500));
    await click(mode, 'P1');
    await landed();
    await until([2, 3, 4]);
    await click(mode, 'P3');
    await landed();
    await until([2, 4]);
    assert.match(await read('same.md'), /^P0 .*\d\n\nP1 .*\d\n\nP2 `dice-mod: 1d6\+4`\n\nP3 .*\d\n\nP4 `/);
  });

  test(`dice-mod writes in its own code while the dice of others are in the air, in ${mode} mode`, async () => {
    await app.rolled('same.md', mode);
    await app.until(`document.querySelectorAll('${SELECTOR[mode]}').length === 5`);
    const before = await app.eval<number>(`${plugin}.history.length`);
    for (const name of ['P0', 'P1', 'P3']) await click(mode, name);
    await landed();
    await until([2, 4]);
    assert.equal(await app.eval(`${plugin}.history.length`), before + 3);
    assert.deepEqual(await left(), [2, 4]);
  });
}

test('typing somewhere else while the dice are in the air does not lose the roll', async () => {
  await app.rolled('same.md', 'live');
  await app.until(`document.querySelectorAll('${SELECTOR.live}').length === 5`);
  await click('live', 'P1');
  await app.eval(`(() => { const { editor } = app.workspace.activeLeaf.view; editor.replaceRange('Typed\\n\\n', { line: 0, ch: 0 }); })()`);
  await landed();
  await until([0, 2, 3, 4]);
});

test('when the code itself is gone, nothing is written and the roll is in the history', async () => {
  await app.rolled('same.md', 'live');
  await app.until(`document.querySelectorAll('${SELECTOR.live}').length === 5`);
  const before = await app.eval<number>(`${plugin}.history.length`);
  await click('live', 'P1');
  await app.eval(`(() => { const { editor } = app.workspace.activeLeaf.view; editor.replaceRange('P1 gone', { line: 2, ch: 0 }, { line: 2, ch: editor.getLine(2).length }); })()`);
  await landed();
  await app.until(`${plugin}.history.length === ${before + 1}`);
  await until([0, 2, 3, 4]);
  assert.match(await read('same.md'), /P1 gone/);
});

test('dice+ keeps its result in its own code when an equal one is added before it', async () => {
  await app.rolled('kept.md', 'read');
  await app.until(`document.querySelectorAll('${SELECTOR.read}').length === 2`);
  await click('read', 'B');
  await app.eval(`app.vault.process(app.vault.getAbstractFileByPath('kept.md'), (t) => 'New \`dice+: 1d6+4\`\\n\\n' + t)`);
  await landed();
  await app.until(`app.vault.adapter.read('kept.md').then((t) => /^New \`dice\\+: 1d6\\+4\`\\n\\nA \`dice\\+: 1d6\\+4\`\\n\\nB \`dice\\+: 1d6\\+4 →/.test(t))`);
  // The section was not drawn again, and its code is the third one now.
  await click('read', 'A');
  await landed();
  await app.until(`app.vault.adapter.read('kept.md').then((t) => /^New \`dice\\+: 1d6\\+4\`\\n\\nA \`dice\\+: 1d6\\+4 →/.test(t))`);
});
