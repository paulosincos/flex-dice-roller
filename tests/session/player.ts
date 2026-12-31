/**
 * The hands of a person at the table: each method is one thing that is done in Obsidian, with the mouse and the
 * keyboard when it can be, and it checks what it did. What was done is remembered, so a failure says how to get there.
 */
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Obsidian } from '../app/obsidian.ts';
import { forgotten } from '../app/memory.ts';

export const plugin = `app.plugins.plugins['flex-dice-roller']`;
export const PANEL = '.flex-dice-roller-history';
const CARD = `${PANEL} .flex-dice-roller-card`;
const EDIT = '.flex-dice-roller-edit';
const DETAILS = '.flex-dice-roller-details';
const HAND = '[data-hand]';
/** The key held with a click. */
const ALT = 1;

export type Mode = 'read' | 'live';

/** What the newest card of the history has. */
export interface Last {
  id: string;
  formula: string;
  label: string | null;
  source: string | null;
  /** The number of each result; null for a text. */
  values: (number | null)[];
  edited: boolean;
  /** What the roll says of itself, such as a critical success. */
  notes: string[];
  /** How the rows of its tables were picked. */
  picks: { by: unknown; table?: string; rolls?: number[] }[];
}

/** What is left in the window when nothing is going on. */
export interface Rest {
  heap: number;
  nodes: number;
  listeners: number;
  /** The closed notes that only Chromium keeps in the memory. */
  closed: number;
  /** The rolls that are drawn, on their way and remembered. */
  views: number;
  running: number;
  results: number;
  history: number;
}

const js = (value: unknown): string => JSON.stringify(value);

/** Numbers from 0 to 1 that are always the same for a seed. */
export function numbers(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs in the window: the element of a note, or of what is open over it, that `find` looks for. */
const ROLLS = `(() => {
  const view = app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf()?.view;
  const root = view?.containerEl?.querySelector(view.getMode() === 'preview' ? '.markdown-preview-view' : '.cm-content');
  const all = '.flex-dice-roller-roll, .flex-dice-roller-block__row';
  return [...(root?.querySelectorAll(all) ?? [])].filter((e) => e.getClientRects().length && !e.parentElement.closest(all));
})()`;

/** Runs in the window: what scrolls the open note. Only what is near the screen is drawn. */
const SCROLLER = `(app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf()?.view)?.containerEl.querySelector((app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf().view).getMode() === 'preview' ? '.markdown-preview-view' : '.cm-scroller')`;

export class Player {
  readonly app: Obsidian;
  readonly seed: number;
  readonly steps: string[] = [];
  private depth = 0;
  private readonly next: () => number;
  /** What the rolls of a note showed when it was left. */
  private readonly left = new Map<string, { mode: Mode; texts: string[] }>();

  constructor(app: Obsidian, seed: number) {
    this.app = app;
    this.seed = seed;
    this.next = numbers(seed);
  }

  /** One of them, by the seed. */
  pick<T>(all: readonly T[]): T {
    return all[Math.floor(this.next() * all.length)];
  }

  chance(part: number): boolean {
    return this.next() < part;
  }

  /** Does something, and looks if the program is still well. A failure says what was done before it. */
  async step<T>(what: string, work: () => Promise<T>): Promise<T> {
    if (this.depth > 0) return work();
    this.depth++;
    this.steps.push(what);
    try {
      const out = await work();
      await this.healthy();
      return out;
    } catch (e) {
      const before = this.steps.slice(-15, -1).map((s, i, all) => `  ${this.steps.length - all.length + i}. ${s}`);
      throw new Error(`Step ${this.steps.length} of seed ${this.seed}: ${what}\n${e instanceof Error ? e.message : String(e)}\nBefore it:\n${before.join('\n')}`, { cause: e });
    } finally {
      this.depth--;
    }
  }

  /** No error in the console, and no notice of something that failed. The notes that are open are written down, to see later if they leave the memory. */
  private async healthy(): Promise<void> {
    await this.app.eval(`void app.workspace.getLeavesOfType('markdown').forEach(({ view: { containerEl: e } }) => { window.notesSeen ??= []; if (!window.notesSeen.some((ref) => ref.deref() === e)) window.notesSeen.push(new WeakRef(e)); })`);
    assert.deepEqual(this.app.errors, []);
    const bad = await this.app.eval<string[]>(`[...document.querySelectorAll('.notice')].map((n) => n.textContent).filter((t) => /can't|not work|fail|could not|nothing was|not found/i.test(t))`);
    assert.deepEqual(bad, []);
  }

  // ── What the window has ──────────────────────────────────────────────

  async texts(selector: string): Promise<string[]> {
    return this.app.eval(`[...document.querySelectorAll(${js(selector)})].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim())`);
  }

  /** What each roll of the open note shows. */
  async shown(): Promise<string[]> {
    return this.app.eval(`${ROLLS}.map((e) => e.textContent.trim())`);
  }

  /** What one roll of the open note shows. */
  async text(name: string): Promise<string> {
    const found = (await this.shown()).find((t) => t.includes(name));
    assert.ok(found !== undefined, `${name} in ${(await this.shown()).join(' | ')}`);
    return found;
  }

  async last(): Promise<Last | null> {
    return this.app.eval(`(() => {
      const e = ${plugin}.history[0];
      return e ? { id: e.id, formula: e.formula, label: e.label ?? null, source: e.source ?? null, values: (e.roll?.lines ?? []).map((l) => (l.value.kind === 'number' ? l.value.value : null)), edited: !!e.from, notes: e.roll?.notes ?? [], picks: e.roll?.picks ?? [] } : null;
    })()`);
  }

  async noteText(path: string): Promise<string> {
    return this.app.eval(`app.vault.adapter.read(${js(path)}).then((t) => t.replace(/\\r\\n/g, '\\n'))`);
  }

  async where(): Promise<{ path: string; mode: Mode; tabs: number }> {
    return this.app.eval(`(() => {
      const v = app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf()?.view;
      return { path: v?.file?.path ?? '', mode: v?.getMode?.() === 'preview' ? 'read' : 'live', tabs: app.workspace.getLeavesOfType('markdown').length };
    })()`);
  }

  // ── Hands ────────────────────────────────────────────────────────────

  private async run(id: string): Promise<void> {
    assert.equal(await this.app.eval(`app.commands.executeCommandById(${js(id)})`), true, `The command ${id}`);
  }

  /** The mouse goes away from every roll, and its details close. */
  private async away(): Promise<void> {
    await this.app.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
    await this.app.until(`!document.querySelector('${DETAILS}')`);
  }

  private async press(selector: string, text: string, options = {}): Promise<void> {
    await this.app.until(`[...document.querySelectorAll(${js(selector)})].some((e) => e.getClientRects().length && e.textContent.includes(${js(text)}))`).catch(async () => {
      assert.fail(`${text} in ${(await this.texts(selector)).join(' | ')}`);
    });
    const all = await this.texts(selector);
    await this.app.click(selector, all.findIndex((t) => t.includes(text)), options);
  }

  /** The note that is being used is the active one again, after the tray. */
  private async toNote(): Promise<void> {
    await this.app.eval(`(() => { const leaf = app.workspace.getMostRecentLeaf(); if (leaf) app.workspace.setActiveLeaf(leaf, { focus: true }); })()`);
  }

  /** Puts the hand over a roll of the open note, the first one that has `name`, and goes down the note until it is there. */
  private async over(name: string): Promise<void> {
    await this.toNote();
    await this.away();
    const find = `(() => {
      document.querySelectorAll('${HAND}').forEach((e) => e.removeAttribute('data-hand'));
      const e = ${ROLLS}.find((e) => e.textContent.includes(${js(name)}));
      e?.setAttribute('data-hand', '');
      if (!e) { const s = ${SCROLLER}; s.scrollTop = s.scrollTop + s.clientHeight >= s.scrollHeight - 2 ? 0 : s.scrollTop + s.clientHeight / 2; }
      return !!e;
    })()`;
    await this.app.until(find).catch(async () => {
      assert.fail(`${name} in ${(await this.shown()).join(' | ')}`);
    });
  }

  /** Presses a roll. A note that was just opened can be drawn again under the hand, before anything is pressed: the hand looks for the roll again. */
  private async hit(name: string, options: Parameters<Obsidian['click']>[2] = {}): Promise<void> {
    for (let i = 0; ; i++) {
      await this.over(name);
      try {
        await this.app.click(HAND, 0, options);
        return;
      } catch (e) {
        if (i === 3 || !(e instanceof Error && e.message.startsWith('Nothing on the screen'))) throw e;
      }
    }
  }

  private async land(watch: boolean): Promise<void> {
    if (watch) await this.app.until(`!${plugin}.tray.flying`, 9000);
    else await this.app.eval(`${plugin}.tray.land()`);
  }

  /** Does what has to make one card, or more, and gives the newest. */
  private async makes(work: () => Promise<void>, watch = false): Promise<Last> {
    const before = (await this.last())?.id ?? '';
    await work();
    // A roll that reads a table is only thrown when it is there.
    await this.land(watch);
    await this.app.until(`(${watch ? '' : `${plugin}.tray.land(), `}${plugin}.history[0] && ${plugin}.history[0].id !== ${js(before)})`);
    const last = await this.last();
    assert.ok(last);
    return last;
  }

  // ── Notes and tabs ───────────────────────────────────────────────────

  /** Goes to the start of the note, and gives what its rolls show there. */
  private async fromTop(): Promise<string[]> {
    await this.app.eval(`(() => { const s = ${SCROLLER}; if (s) s.scrollTop = 0; })()`);
    await sleep(120);
    return this.shown();
  }

  /** Remembers what the note shows, so it has to be the same when it is opened again. */
  private async leave(): Promise<void> {
    await this.land(false);
    const { path, mode } = await this.where();
    if (path) this.left.set(path, { mode, texts: await this.fromTop() });
  }

  private async sameAsLeft(): Promise<void> {
    const { path, mode } = await this.where();
    const had = this.left.get(path);
    if (!had || had.mode !== mode || had.texts.length === 0) return;
    await this.fromTop();
    // How many are drawn changes with the size of the panel.
    await this.app.until(`(() => { const had = ${js(had.texts)}; const now = ${ROLLS}.map((e) => e.textContent.trim()); return now.length > 0 && now.every((t, i) => i >= had.length || t === had[i]); })()`).catch(async () => {
      assert.deepEqual(await this.shown(), had.texts, `${path} does not show what it had`);
    });
  }

  async open(path: string, mode: Mode = 'read', place: 'here' | 'tab' | 'split' = 'here'): Promise<void> {
    await this.step(`open ${path} to ${mode}, ${place}`, async () => {
      await this.leave();
      await this.app.eval(`(async () => {
        const leaf = app.workspace.getLeaf(${place === 'here' ? 'false' : js(place)});
        await leaf.openFile(app.vault.getAbstractFileByPath(${js(path)}), { active: true, state: { mode: ${js(mode === 'read' ? 'preview' : 'source')}, source: false } });
        app.workspace.setActiveLeaf(leaf, { focus: true });
      })()`);
      const rolls = /`dice|```dice/.test(await this.noteText(path));
      await this.app.until(`(app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf().view).file?.path === ${js(path)}${rolls ? ` && ${ROLLS}.length > 0` : ''}`);
      await this.sameAsLeft();
    });
  }

  /** From reading to writing, or back. */
  async turn(): Promise<void> {
    await this.step('change between reading and writing', async () => {
      await this.toNote();
      const { mode, path } = await this.where();
      const had = (await this.shown()).length;
      await this.leave();
      await this.run('markdown:toggle-preview');
      await this.app.until(`(app.workspace.activeEditor ?? app.workspace.getMostRecentLeaf().view).getMode() === '${mode === 'read' ? 'source' : 'preview'}'${had > 0 ? ` && ${ROLLS}.length > 0` : ''}`);
      assert.equal((await this.where()).path, path);
    });
  }

  async close(): Promise<void> {
    await this.step('close the tab', async () => {
      await this.toNote();
      await this.leave();
      const { tabs } = await this.where();
      await this.app.eval(`(() => { const leaf = app.workspace.getMostRecentLeaf(); leaf.setPinned(false); leaf.detach(); })()`);
      await this.app.until(`app.workspace.getLeavesOfType('markdown').length < ${tabs}`);
      await this.toNote();
    });
  }

  /** The tab that was just closed comes back, with its results. */
  async reopen(): Promise<void> {
    await this.step('open the closed tab again', async () => {
      const { tabs } = await this.where();
      await this.run('workspace:undo-close-pane');
      await this.app.until(`app.workspace.getLeavesOfType('markdown').length > ${tabs}`);
      // Obsidian opens its note twice in a row, and another one that is opened between them is lost.
      await this.app.until(`(() => { const leaf = app.workspace.getMostRecentLeaf(); return !leaf.working && !!leaf.view.file; })()`);
      await sleep(200);
      await this.toNote();
      await this.sameAsLeft();
    });
  }

  async pin(on: boolean): Promise<void> {
    await this.step(on ? 'pin the tab' : 'unpin the tab', async () => {
      await this.toNote();
      await this.app.eval(`app.workspace.getMostRecentLeaf().setPinned(${on})`);
    });
  }

  /** Goes to another tab that is already open. */
  async otherTab(): Promise<void> {
    await this.step('go to another tab', async () => {
      await this.leave();
      const at = Math.floor(this.next() * 1000);
      await this.app.eval(`(async () => { const all = app.workspace.getLeavesOfType('markdown'); const leaf = all[${at} % all.length]; await leaf.loadIfDeferred?.(); app.workspace.setActiveLeaf(leaf, { focus: true }); })()`);
      await sleep(100);
    });
  }

  /** Goes to the tab that has this note, which is still open. */
  async goTo(path: string): Promise<void> {
    await this.step(`go to the tab of ${path}`, async () => {
      await this.leave();
      assert.equal(await this.app.eval(`(() => { const leaf = app.workspace.getLeavesOfType('markdown').find((l) => l.getViewState().state?.file === ${js(path)}); if (leaf) app.workspace.setActiveLeaf(leaf, { focus: true }); return !!leaf; })()`), true);
      await this.app.until(`${ROLLS}.length > 0`);
      await this.sameAsLeft();
    });
  }

  /** Each roll shows the same in every panel that has the note. */
  async panelsAgree(path: string): Promise<void> {
    await this.step(`the panels of ${path} show the same`, async () => {
      await this.app.eval(`app.workspace.getLeavesOfType('markdown').forEach((l) => l.view.containerEl.querySelectorAll('.markdown-preview-view, .cm-scroller').forEach((s) => (s.scrollTop = 0)))`);
      const results = `app.workspace.getLeavesOfType('markdown').filter((l) => l.view.file?.path === ${js(path)}).map((l) => [...l.view.containerEl.querySelectorAll((l.view.getMode() === 'preview' ? '.markdown-preview-view' : '.cm-content') + ' .flex-dice-roller-result')].map((e) => e.textContent).join('|'))`;
      await this.app.until(`(() => { const all = ${results}; const [short, ...long] = all.sort((a, b) => a.length - b.length); return long.length > 0 && short !== '' && long.every((t) => t.startsWith(short)); })()`).catch(async () => {
        assert.fail(`They are not the same: ${js(await this.app.eval(results))}`);
      });
    });
  }

  /**
   * Waits until what was written in a note is in its file. Obsidian saves up to two seconds after the last change, and
   * then reads the file again: when the name changes in that moment, it looks for the old one and fails in the console.
   */
  private async saved(path: string): Promise<void> {
    await this.app.until(`app.vault.adapter.read(${js(path)}).then((t) => app.workspace.getLeavesOfType('markdown').every(({ view }) => view.file?.path !== ${js(path)} || view.getViewData().replace(/\\r\\n/g, '\\n') === t.replace(/\\r\\n/g, '\\n')))`);
  }

  async rename(path: string, to: string): Promise<void> {
    await this.step(`rename ${path} to ${to}`, async () => {
      const before = await this.shown();
      await this.saved(path);
      await this.app.eval(`app.fileManager.renameFile(app.vault.getAbstractFileByPath(${js(path)}), ${js(to)})`);
      this.left.delete(path);
      await this.app.until(`(() => { const now = ${ROLLS}.map((e) => e.textContent.trim()); return ${js(before)}.every((t) => now.includes(t)); })()`);
    });
  }

  /** Writes a paragraph at the end of the open note, as a person who types. */
  async write(text: string): Promise<void> {
    await this.step(`write: ${text}`, async () => {
      await this.toNote();
      const { path, mode } = await this.where();
      assert.equal(mode, 'live');
      await this.app.eval(`(() => { const e = app.workspace.activeEditor.editor; e.focus(); const end = { line: e.lastLine(), ch: e.getLine(e.lastLine()).length }; e.replaceRange('\\n\\n', end); e.setCursor(e.lastLine(), 0); })()`);
      await this.app.send('Input.insertText', { text });
      await this.app.until(`app.workspace.activeEditor.editor.getValue().endsWith(${js(text)})`);
      await this.app.eval(`app.workspace.activeEditor.editor.setCursor(0, 0)`);
      await this.app.until(`app.vault.adapter.read(${js(path)}).then((t) => t.trimEnd().endsWith(${js(text)}))`);
    });
  }

  /** Waits for the open note to have, or to no longer have, a text. */
  async noteHas(text: string | RegExp, has = true): Promise<void> {
    const { path } = await this.where();
    const test = typeof text === 'string' ? `t.includes(${js(text)})` : `${String(text)}.test(t)`;
    await this.app.until(`app.vault.adapter.read(${js(path)}).then((t) => (${test}) === ${has})`).catch(async () => {
      assert.fail(`${path} ${has ? 'does not have' : 'still has'} ${String(text)}:\n${(await this.noteText(path)).slice(-600)}`);
    });
  }

  // ── Rolls of a note ──────────────────────────────────────────────────

  /** A click on a roll. `watch`: waits for the dice to land, and does not cut them short. */
  async roll(name: string, options: { watch?: boolean; key?: boolean } = {}): Promise<Last> {
    return this.step(`roll ${name}${options.key ? ' with the keyboard' : ''}`, async () => {
      const last = await this.makes(async () => {
        if (options.key) {
          await this.over(name);
          await this.app.eval(`document.querySelector('${HAND}').focus()`);
          await this.app.key('Enter', { text: '\r' });
        } else await this.hit(name);
      }, options.watch);
      const { path } = await this.where();
      assert.equal(last.source, path);
      await this.app.until(`${ROLLS}.find((e) => e.textContent.includes(${js(name)}))?.querySelector('.flex-dice-roller-result, .flex-dice-roller-table-cell')?.textContent.trim()`);
      return last;
    });
  }

  /** Clicks one after the other, faster than the dice land: one throws them, and the next one shows the result at once. Gives the time of a click, in milliseconds. */
  async hurry(name: string, rolls: number): Promise<number> {
    const times = rolls * 2;
    return this.step(`click ${name} ${times} times with no wait`, async () => {
      await this.over(name);
      const before = await this.app.eval<string[]>(`${plugin}.history.slice(0, 2).map((e) => e.id)`);
      const took = await this.app.eval<number[]>(`(async () => {
        const out = [];
        for (let i = 0; i < ${times}; i++) {
          const from = performance.now();
          ${ROLLS}.find((e) => e.textContent.includes(${js(name)})).click();
          document.body.offsetHeight;
          out.push(performance.now() - from);
          await new Promise((done) => requestAnimationFrame(done));
        }
        ${plugin}.tray.land();
        return out;
      })()`);
      await this.app.until(`${plugin}.history.findIndex((e) => e.id === ${js(before[0])}) === ${rolls}`);
      return took.sort((a, b) => a - b)[Math.floor(times / 2)];
    });
  }

  /** With Alt, a click shows the average, and nothing goes to the history. */
  async average(name: string): Promise<void> {
    await this.step(`the average of ${name}`, async () => {
      const before = await this.last();
      await this.hit(name, { modifiers: ALT });
      await this.app.until(`${ROLLS}.find((e) => e.textContent.includes(${js(name)}))?.querySelector('.flex-dice-roller-result')`);
      assert.equal((await this.last())?.id, before?.id);
    });
  }

  /** Every line of the first block of the note. */
  async rollAll(lines: number): Promise<void> {
    await this.step('roll all the lines of a block', async () => {
      await this.toNote();
      await this.away();
      const before = (await this.last())?.id ?? '';
      await this.app.eval(`(() => { document.querySelectorAll('${HAND}').forEach((e) => e.removeAttribute('data-hand')); ${ROLLS}.find((e) => e.closest('.flex-dice-roller-block')).closest('.flex-dice-roller-block').querySelector('.flex-dice-roller-block__all').setAttribute('data-hand', ''); })()`);
      await this.app.click(HAND);
      await this.app.until(`(${plugin}.tray.land(), ${plugin}.history.findIndex((e) => e.id === ${js(before)}) === ${lines})`);
    });
  }

  /** An action of the menu of a roll. */
  private async menu(name: string, item: string): Promise<void> {
    await this.hit(name, { button: 'right' });
    await this.press('.menu .menu-item', item);
  }

  /** An action of the menu that rolls. */
  async rollWith(name: string, item: string): Promise<Last> {
    return this.step(`${item}: ${name}`, () => this.makes(() => this.menu(name, item)));
  }

  /** Takes back the last result of a roll, by its menu. */
  async undo(name: string, was: string): Promise<void> {
    await this.step(`undo ${name}`, async () => {
      await this.menu(name, 'Undo: back to');
      await this.app.until(`${ROLLS}.find((e) => e.textContent.includes(${js(name)}))?.textContent.trim() === ${js(was)}`).catch(async () => {
        assert.equal(await this.text(name), was);
      });
    });
  }

  async copy(name: string): Promise<void> {
    await this.step(`copy ${name}`, () => this.menu(name, 'Copy'));
  }

  /** The formula of the roll, changed for this time only. */
  async change(name: string, formula: string): Promise<Last> {
    return this.step(`roll ${name} once as ${formula}`, async () => {
      await this.menu(name, 'Change and roll');
      await this.app.until(`!!document.querySelector('.modal .flex-dice-roller-input')`);
      await this.field('.modal', formula);
      const last = await this.makes(() => this.app.key('Enter', { text: '\r' }));
      await this.app.until(`!document.querySelector('.modal')`);
      assert.equal(last.formula, formula);
      return last;
    });
  }

  /** One more in the last part of the formula, or the first die out. */
  async edit(name: string, how: 'more' | 'die'): Promise<Last> {
    return this.step(`edit ${name}: ${how === 'more' ? 'one more' : 'another die'}`, async () => {
      await this.menu(name, 'Edit this roll');
      return this.inEditor(how);
    });
  }

  private async inEditor(how: 'more' | 'die'): Promise<Last> {
    await this.app.until(`!!document.querySelector('${EDIT}')`);
    if (how === 'more') await this.app.click(`${EDIT}__part button[aria-label="One more"]`, (await this.texts(`${EDIT}__part button[aria-label="One more"]`)).length - 1);
    else await this.app.click(`${EDIT}__die`);
    const last = await this.makes(() => this.app.click(`${EDIT}__buttons .mod-cta`));
    await this.app.until(`!document.querySelector('${EDIT}')`);
    assert.equal(last.edited, true);
    return last;
  }

  /** The details, with the mouse over the roll: rolls again, and takes it back there. */
  async details(name: string): Promise<void> {
    await this.step(`roll and undo ${name} in its details`, async () => {
      const was = await this.text(name);
      await this.over(name);
      await this.app.hover(HAND);
      await this.app.until(`!!document.querySelector('${DETAILS}')`);
      // With a result there is a button to copy, and a click on the roll is the one that rolls again.
      await this.makes(() => this.app.click(HAND));
      // They are not seen while there are dice in their place.
      await this.app.until(`!!document.querySelector('${DETAILS}:not(.is-covered) button[data-action="undo"]')`, 9000);
      await this.app.click(`${DETAILS} button[data-action="undo"]`);
      await this.app.until(`${ROLLS}.find((e) => e.textContent.includes(${js(name)}))?.textContent.trim() === ${js(was)}`);
      // The button that was pressed has the focus, so the details stay when the mouse leaves.
      await this.app.key('Escape');
      await this.away();
    });
  }

  /** The note of the table of a roll opens, and the one with the roll comes back. */
  async table(name: string, item: string): Promise<void> {
    await this.step(`open the table of ${name}, and go back`, async () => {
      const { path } = await this.where();
      await this.leave();
      await this.menu(name, item);
      await this.app.until(`app.workspace.getActiveFile()?.path !== ${js(path)}`);
      await this.run('app:go-back');
      await this.app.until(`app.workspace.getActiveFile()?.path === ${js(path)} && ${ROLLS}.length > 0`);
      await this.sameAsLeft();
    });
  }

  /** Every roll of the note rolls, and one Undo brings all of them back. */
  async rerollNote(): Promise<void> {
    await this.step('roll the whole note, and undo', async () => {
      await this.toNote();
      await this.land(false);
      await this.clearNotices();
      const before = await this.shown();
      await this.run('flex-dice-roller:reroll-note');
      await this.takeBack();
      await this.app.until(`(() => { const now = ${ROLLS}.map((e) => e.textContent.trim()); return ${js(before)}.every((t, i) => now[i] === t); })()`).catch(async () => {
        assert.deepEqual(await this.shown(), before);
      });
    });
  }

  /** The Undo of the newest notice. */
  private async takeBack(): Promise<void> {
    await this.app.until(`!!document.querySelector('.flex-dice-roller-undo')`);
    await this.app.click('.flex-dice-roller-undo');
  }

  async clearNotices(): Promise<void> {
    await this.app.eval(`document.querySelectorAll('.notice').forEach((n) => n.click())`);
    await this.app.until(`!document.querySelector('.notice')`);
  }

  /** The command for the code where the cursor is. */
  async atCursor(code: string, what: 'roll-here' | 'details-here' | 'roll-here-screen'): Promise<void> {
    await this.step(`${what} at ${code}`, async () => {
      await this.toNote();
      await this.away();
      await this.app.eval(`(() => { const e = app.workspace.activeEditor.editor; e.focus(); e.setCursor(e.offsetToPos(e.getValue().indexOf(${js(code)}) + 3)); })()`);
      // The editor goes to the cursor, and a note that moves closes the details.
      await sleep(250);
      if (what === 'details-here') await this.run(`flex-dice-roller:${what}`);
      else await this.makes(() => this.run(`flex-dice-roller:${what}`), what === 'roll-here-screen');
      if (what !== 'roll-here-screen') await this.app.until(`!!document.querySelector('${DETAILS}')`);
      await this.app.key('Escape');
      await this.app.eval(`app.workspace.activeEditor?.editor.setCursor(0, 0)`);
      await this.app.until(`!document.querySelector('${DETAILS}')`);
    });
  }

  /** A click on a code that writes its result in its place in the note, and the Undo of its notice. */
  async mod(name: string, code: string, undo: boolean): Promise<void> {
    await this.step(`write the result of ${name}${undo ? ', and undo' : ''}`, async () => {
      await this.clearNotices();
      await this.makes(async () => {
        await this.hit(name);
      });
      await this.noteHas(code, false);
      if (!undo) return;
      await this.takeBack();
      await this.noteHas(code);
    });
  }

  /** A command that writes in the note, at its end. */
  async command(id: string, has: string | RegExp, undo = false): Promise<void> {
    await this.step(id, async () => {
      await this.toNote();
      await this.land(false);
      await this.clearNotices();
      await this.app.eval(`(() => { const e = app.workspace.activeEditor.editor; e.focus(); e.replaceRange('\\n\\n', { line: e.lastLine(), ch: e.getLine(e.lastLine()).length }); e.setCursor(e.lastLine(), 0); })()`);
      await this.run(`flex-dice-roller:${id}`);
      await this.app.eval(`${plugin}.tray.land()`);
      await this.noteHas(has);
      if (undo) {
        await this.takeBack();
        await this.noteHas(has, false);
      }
      await this.app.eval(`app.workspace.activeEditor.editor.setCursor(0, 0)`);
    });
  }

  /** The result goes into the note in the place of the code. */
  async replace(name: string, code: string): Promise<void> {
    await this.step(`replace ${name} with its result`, async () => {
      await this.menu(name, 'Replace with the result');
      await this.noteHas(code, false);
    });
  }

  async showInHistory(name: string): Promise<void> {
    await this.step(`${name} in the history`, async () => {
      await this.menu(name, 'Open in the history');
      await this.app.until(`document.querySelector('${PANEL}')?.getClientRects().length`);
    });
  }

  // ── The dialog ───────────────────────────────────────────────────────

  private async field(inside: string, formula: string): Promise<void> {
    await this.app.eval(`(() => { const i = document.querySelector(${js(`${inside} .flex-dice-roller-input`)}); i.focus(); i.value = ${js(formula)}; i.dispatchEvent(new Event('input')); })()`);
  }

  /** Rolls formulas in the dialog, one after the other, and closes it, or inserts the last one in the note. */
  async dialog(formulas: string[], end: 'close' | 'Insert roll' | 'Insert result' = 'close'): Promise<void> {
    await this.step(`dialog: ${formulas.join(', ')}; ${end}`, async () => {
      await this.toNote();
      await this.away();
      const at = end === 'close' ? null : `(() => { const e = app.workspace.activeEditor.editor; e.replaceRange('\\n\\n', { line: e.lastLine(), ch: e.getLine(e.lastLine()).length }); e.setCursor(e.lastLine(), 0); return e.getValue().length; })()`;
      const size = at ? await this.app.eval<number>(at) : 0;
      await this.run('flex-dice-roller:roll');
      await this.app.until(`!!document.querySelector('.modal .flex-dice-roller-input')`);
      for (const formula of formulas) {
        await this.field('.modal', formula);
        await this.makes(() => this.app.key('Enter', { text: '\r' }));
        await this.app.until(`document.querySelector('.modal .flex-dice-roller-modal-result .flex-dice-roller-card')`);
      }
      if (end === 'close') {
        await this.press('.modal .flex-dice-roller-recent button', '');
        await this.land(false);
        await this.app.key('Escape');
      } else await this.press('.modal button', end);
      await this.app.until(`!document.querySelector('.modal')`);
      if (at) {
        await this.app.until(`app.workspace.activeEditor.editor.getValue().length > ${size}`);
        await this.app.eval(`app.workspace.activeEditor.editor.setCursor(0, 0)`);
      }
    });
  }

  // ── The tray ─────────────────────────────────────────────────────────

  async tray(): Promise<void> {
    await this.step('open the tray', async () => {
      await this.app.eval(`(async () => { await app.commands.executeCommandById('flex-dice-roller:open-history'); app.workspace.rightSplit.expand(); app.workspace.rightSplit.setSize?.(320); })()`);
      await this.app.until(`document.querySelector('${PANEL}')?.getBoundingClientRect().width > 200`);
    });
  }

  /** Writes a formula in the tray and rolls it. */
  async trayRoll(formula: string, watch = false): Promise<Last> {
    return this.step(`tray: ${formula}`, async () => {
      await this.away();
      await this.field(PANEL, formula);
      return this.makes(() => this.app.click(`${PANEL} .flex-dice-roller-roller__go`), watch);
    });
  }

  /** Builds a formula with the buttons of the tray; `+1`, `-1` and `back` are the ones with a sign. */
  async trayBuild(buttons: string[], formula: string | RegExp): Promise<Last> {
    return this.step(`tray, with the buttons: ${buttons.join(' ')}`, async () => {
      const signs: Record<string, string> = { '+1': 'Add 1', '-1': 'Subtract 1', back: 'Take back the last die' };
      await this.away();
      await this.field(PANEL, '');
      for (const name of buttons) {
        if (signs[name]) await this.app.click(`${PANEL} button[aria-label="${signs[name]}"]`);
        else await this.press(`${PANEL} .flex-dice-roller-roller__dice button, ${PANEL} .flex-dice-roller-roller__switch`, name);
      }
      const value = await this.app.eval<string>(`document.querySelector('${PANEL} .flex-dice-roller-input').value`);
      if (typeof formula === 'string') assert.equal(value, formula);
      else assert.match(value, formula);
      return this.makes(() => this.app.click(`${PANEL} .flex-dice-roller-roller__go`));
    });
  }

  /** The formula of the tray gets a name, is rolled by its button, is deleted, and comes back. */
  async save(formula: string, name: string): Promise<void> {
    const button = `${PANEL} .flex-dice-roller-roller__saved button`;
    await this.step(`save ${formula} as ${name}, use it, delete it and undo`, async () => {
      await this.away();
      await this.clearNotices();
      await this.field(PANEL, formula);
      await this.app.click(`${PANEL} button[aria-label="Save this formula"]`);
      await this.app.until(`document.querySelectorAll('.modal input').length === 3`);
      await this.app.eval(`(() => { const i = document.querySelector('.modal input'); i.value = ${js(name)}; i.dispatchEvent(new Event('input')); })()`);
      await this.press('.modal button', 'Save');
      await this.app.until(`!document.querySelector('.modal')`);
      const last = await this.makes(() => this.press(button, name));
      assert.equal(last.formula, formula);
      await this.press(button, name, { button: 'right' });
      await this.press('.menu .menu-item', 'Delete');
      await this.app.until(`![...document.querySelectorAll('${button}')].some((e) => e.textContent.includes(${js(name)}))`);
      await this.takeBack();
      await this.app.until(`[...document.querySelectorAll('${button}')].some((e) => e.textContent.includes(${js(name)}))`);
    });
  }

  /** An item of the menu over the cards. */
  async trayMenu(item: string): Promise<void> {
    await this.step(`the menu of the tray: ${item}`, async () => {
      await this.away();
      await this.app.click(`${PANEL} button[aria-label="Dice tray options"]`);
      await this.press('.menu .menu-item', item);
    });
  }

  /** The buttons of a game. */
  async template(name: string): Promise<void> {
    await this.step(`the buttons of ${name}`, async () => {
      await this.trayMenu('Template: ');
      await this.press('.menu .menu-item', name);
      await this.app.until(`!document.querySelector('.menu')`);
    });
  }

  /** Only the cards of the open note, and all of them again. */
  async filter(): Promise<void> {
    await this.step('only the cards of this note', async () => {
      await this.away();
      const button = `${PANEL} .flex-dice-roller-head__filter`;
      await this.app.click(button);
      const { path } = await this.where();
      const wrong = `[...document.querySelectorAll('${CARD}')].filter((c) => ${plugin}.history.find((e) => e.id === c.dataset.id)?.source !== ${js(path)}).length`;
      assert.equal(await this.app.eval(wrong), 0);
      await this.app.click(button);
      assert.equal(await this.app.eval(`document.querySelector('${button}').getAttribute('aria-pressed')`), 'false');
    });
  }

  /** The old sessions open and close. */
  async sessions(): Promise<void> {
    await this.step('open and close an old session', async () => {
      await this.away();
      const titles = `${PANEL} .flex-dice-roller-session`;
      const before = (await this.texts(CARD)).length;
      const open = await this.app.eval<string[]>(`[...document.querySelectorAll('${titles}')].map((e) => e.getAttribute('aria-expanded'))`);
      const at = open.lastIndexOf('false');
      if (at < 0) {
        // The old ones only go away when the history is full, and then there is only the one of today.
        const { kept, most } = await this.app.eval<{ kept: number; most: number }>(`({ kept: ${plugin}.history.length, most: ${plugin}.settings.historySize })`);
        assert.ok(kept >= most, `${open.length} sessions, all open, with ${kept} rolls of ${most}`);
        return;
      }
      await this.app.click(titles, at);
      await this.app.until(`document.querySelectorAll('${CARD}').length > ${before}`);
      await this.app.click(titles, at);
      await this.app.until(`document.querySelectorAll('${CARD}').length === ${before}`);
    });
  }

  /** The card of a roll: opens it, and presses one of its buttons, or one of its menu after `More actions`. */
  private async card(id: string, button: string, item?: string): Promise<void> {
    const card = `${CARD}[data-id="${id}"]`;
    await this.away();
    await this.app.until(`!!document.querySelector('${card}')`);
    if (!(await this.app.eval(`!!document.querySelector('${card} .flex-dice-roller-card__actions')`))) await this.app.click(`${card} .flex-dice-roller-card__formula`);
    await this.app.until(`!!document.querySelector('${card} .flex-dice-roller-card__actions')`);
    if (item === undefined) await this.press(`${card} .flex-dice-roller-card__actions button`, button);
    else {
      await this.app.click(`${card} .flex-dice-roller-card__more`);
      await this.press('.menu .menu-item', item);
    }
  }

  /** What is done with the newest card: it is used, rolled again, edited, pinned, unpinned, deleted, and comes back. */
  async cards(): Promise<void> {
    const now = async (): Promise<string> => (await this.last())?.id ?? '';
    const has = (id: string, test: string) => this.app.until(`(() => { const e = ${plugin}.history.find((e) => e.id === ${js(id)}); return ${test}; })()`);
    await this.step('use the formula of a card', async () => {
      const last = await this.trayRoll('2d6+3');
      await this.field(PANEL, '');
      await this.card(last.id, 'Use formula');
      assert.equal(await this.app.eval(`document.querySelector('${PANEL} .flex-dice-roller-input').value`), last.formula);
      await this.card(last.id, 'Copy');
    });
    await this.step('roll a card again', async () => {
      const id = await now();
      await this.away();
      const made = await this.makes(() => this.app.click(`${CARD}[data-id="${id}"] .flex-dice-roller-card__again`));
      assert.equal(made.formula, '2d6+3');
    });
    await this.step('edit a card', async () => {
      await this.card(await now(), 'Edit this roll');
      assert.equal((await this.inEditor('more')).formula, '2d6+4');
    });
    await this.step('pin, unpin and pin a card', async () => {
      const id = await now();
      await this.card(id, '', 'Pin');
      await has(id, 'e.pin > 0');
      await this.card(id, '', 'Unpin');
      await has(id, 'e.pin < 0');
      await this.card(id, '', 'Pin');
      await has(id, 'e.pin > 0');
    });
    await this.step('delete a card, and undo', async () => {
      const { id } = await this.trayRoll('1d6');
      await this.clearNotices();
      await this.card(id, '', 'Delete');
      await has(id, '!e');
      await this.takeBack();
      await has(id, '!!e');
    });
  }

  /** Another plugin rolls, for the history and only for itself, and asks about a formula. */
  async api(): Promise<void> {
    await this.step('another plugin rolls', async () => {
      const last = await this.makes(async () => {
        const roll = await this.app.eval<{ ok: boolean; total: number }>(`FlexDiceRoller.roll('2d6+3', { label: 'Script', history: true })`);
        assert.ok(roll.ok && roll.total >= 5 && roll.total <= 15);
      });
      assert.equal(last.label, 'Script');
      assert.deepEqual(await this.app.eval(`FlexDiceRoller.roll('1d2|coin(ht)').then((r) => [r.ok, /^(Heads|Tails)$/.test(r.text)])`), [true, true]);
      assert.deepEqual(await this.app.eval(`[FlexDiceRoller.check('1d20+').ok, FlexDiceRoller.check('1d20').ok]`), [false, true]);
      assert.equal((await this.last())?.id, last.id);
    });
  }

  /** The note of the rolls has the last one. */
  async logHas(formula: string): Promise<void> {
    await this.step(`the note of the rolls has ${formula}`, () => this.app.until(`(async () => { const f = app.vault.getFiles().find((f) => f.path.startsWith('Dice rolls/')); return !!f && (await app.vault.adapter.read(f.path)).trimEnd().split('\\n').pop().includes(${js(formula)}); })()`));
  }

  // ── The players ──────────────────────────────────────────────────────

  /** A roll goes to the window of the players, the last one is shown there again, and the window closes. */
  async players(code: string): Promise<void> {
    await this.step(`show ${code} to the players`, async () => {
      const leaves = `app.workspace.getLeavesOfType('ttrpg-tools-screen-view')`;
      const landed = `[...(${leaves}[0]?.view.containerEl.querySelectorAll('.flex-dice-roller-stage.is-landed') ?? [])].length > 0`;
      await this.atCursor(code, 'roll-here-screen');
      await this.app.until(landed, 9000);
      await this.app.until(`!(${landed})`, 9000);
      await this.run('flex-dice-roller:show-last-screen');
      await this.app.until(landed, 9000);
      await this.app.eval(`${leaves}.forEach((leaf) => leaf.detach())`);
      await this.app.until(`${leaves}.length === 0`);
      await sleep(300);
    });
  }

  /** The emulation of a phone: a tap rolls, and a finger that stays opens the sheet with what the roll can do. */
  async phone(): Promise<void> {
    await this.step('on a phone', async () => {
      const roll = '.markdown-preview-view .flex-dice-roller-roll';
      await this.app.phone(true);
      try {
        await this.app.note('Fight.md');
        await this.app.until(`document.querySelectorAll('${roll}').length > 5`);
        for (let i = 0; i < 8; i++) await this.makes(() => this.app.touch(roll, 5 + (i % 3)));
        for (let i = 0; i < 3; i++) {
          await this.app.touch(roll, 5, 700);
          await this.app.until(`!!document.querySelector('${DETAILS} button[data-action="again"]')`);
          await sleep(500);
          await this.makes(() => this.app.click(`${DETAILS} button[data-action="again"]`));
          await this.app.key('Escape');
          await this.app.until(`!document.querySelector('.modal')`);
        }
      } finally {
        await this.app.phone(false);
      }
    });
  }

  // ── What has to be true ──────────────────────────────────────────────

  /** The history is whole, in memory and in its file. */
  async historyIsWhole(): Promise<void> {
    await this.step('the history is whole', async () => {
      await this.land(false);
      const wrong = await this.app.eval<string[]>(`(() => {
        const p = ${plugin};
        const all = p.history;
        const out = [];
        if (new Set(all.map((e) => e.id)).size !== all.length) out.push('an id is repeated');
        if (all.some((e, i) => i > 0 && all[i - 1].at < e.at)) out.push('it is not from the newest to the oldest');
        const free = all.filter((e) => !(e.pin > 0)).length;
        if (free > p.settings.historySize) out.push(free + ' rolls');
        return out;
      })()`);
      assert.deepEqual(wrong, []);
      await this.app.until(`app.vault.adapter.read(${plugin}.manifest.dir + '/history.json').then((t) => JSON.stringify(JSON.parse(t).entries) === JSON.stringify(${plugin}.history))`, 10_000);
    });
  }

  /** Closes everything, and says what is still in the window. */
  async rest(): Promise<Rest> {
    return this.step('close every note and rest', async () => {
      await this.toNote();
      await this.leave();
      await this.away();
      await this.clearNotices();
      await this.app.eval(`(() => { for (const leaf of app.workspace.getLeavesOfType('markdown')) { leaf.setPinned(false); leaf.detach(); } })()`);
      await this.app.until(`!document.querySelector('.flex-dice-roller-tray')`, 15_000);
      const open = await this.app.eval<string[]>(`[...document.querySelectorAll('.menu, .modal, ${DETAILS}, .workspace-leaf-content[data-type="markdown"]')].map((e) => e.className)`);
      assert.deepEqual(open, []);
      const { left: closed, held } = await forgotten(this.app, 'window.notesSeen', 15_000);
      assert.deepEqual(held, [], 'A closed note is still in the memory');
      await this.app.eval(`void (window.notesSeen = window.notesSeen.filter((ref) => ref.deref()))`);
      await this.app.send('Performance.enable');
      const { metrics } = (await this.app.send('Performance.getMetrics')) as { metrics: { name: string; value: number }[] };
      const of = (name: string): number => metrics.find((m) => m.name === name)?.value ?? NaN;
      const own = await this.app.eval<Pick<Rest, 'views' | 'running' | 'results' | 'history'>>(`(() => { const p = ${plugin}; return { views: p.rolls.views.size, running: p.rolls.running.size, results: p.rolls.results.size, history: p.history.length }; })()`);
      return { heap: of('JSHeapUsedSize'), nodes: of('Nodes'), listeners: of('JSEventListeners'), closed, ...own };
    });
  }

  /** The window of Obsidian loads again, as after a break: only what was saved is there. */
  async restart(): Promise<void> {
    await this.step('open Obsidian again', async () => {
      await this.land(false);
      this.left.clear();
      await this.app.settled();
      await this.app.eval(`window.old = true; location.reload()`);
      await this.app.until(`!window.old && window.app?.workspace?.layoutReady === true && !!${plugin}?.history.length`, 20_000);
    });
  }

  /** The dice of this window follow the seed too. */
  async seedDice(): Promise<void> {
    await this.app.eval(`void (Math.random = (${numbers.toString()})(${this.seed}))`);
  }
}
