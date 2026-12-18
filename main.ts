import {
  App,
  Component,
  Keymap,
  Editor,
  ItemView,
  MarkdownRenderChild,
  MarkdownRenderer,
  MarkdownView,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  SettingDefinitionItem,
  TFile,
  editorInfoField,
  debounce,
  editorLivePreviewField,
  getIcon,
  requireApiVersion,
  setIcon,
  setTooltip,
} from 'obsidian';
import type { MarkdownPostProcessorContext, WorkspaceLeaf } from 'obsidian';
import { syntaxTree } from '@codemirror/language';
import { t as tr } from './src/i18n.ts';
import { Prec, RangeSetBuilder } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';

import { check as checkFormula, isName, roll as rollFormula } from 'diceglot';
import type { Defaults, Notation, Highlight, Outcome, RollRequest } from 'diceglot';
import { Board } from './src/board.ts';
import type { View } from './src/board.ts';
import { DEFAULT_NOTATION, escapeInTable, formulaProblem, insertRollCode, readNotation, readingNotation, splitFormula } from './src/notation.ts';
import type { SelectableNotation } from './src/notation.ts';
import { itemText, listSeparator } from './src/format.ts';
import type { Rounding } from './src/format.ts';
import {
  clickAverage,
  findInlineCode,
  hasText,
  modReplacement,
  noteFields,
  occurrence,
  parseInline,
  resultParts,
  rollKey,
  tooltipText,
  totalText,
  unescapeCode,
} from './src/inline.ts';
import type { DisplayOptions, InlineRoll, ResultParts } from './src/inline.ts';
import { checkText, messageText, noteTexts, symbolText } from './src/messages.ts';
import { reviewNote, reviewSaved } from './src/review.ts';
import type { Finding } from './src/review.ts';
import { parseTableRoll } from './src/table.ts';
import type { Pick, TableRoll } from './src/table.ts';
import { Turn, after, all, isPromise, loadSource, pickAlone, rollWithTables } from './src/tables.ts';
import type { Maybe, Settled, TableHost } from './src/tables.ts';
import { DEFAULT_COUNT, DEFAULT_FACES, defaultsOf, importedDefaults, readDefault, wholeNumber, withImportedDefaults } from './src/defaults.ts';
import { addEntry, dieButton, notationLabel, entryNotation, historyFormula, importedFormulas, pickKnown, readHistory, recentFormulas, renameSource, when } from './src/history.ts';
import type { HistoryEntry } from './src/history.ts';

interface FlexDiceRollerSettings {
  showButton: boolean;
  showFormula: boolean;
  rounding: Rounding;
  signed: boolean;
  /** `dice-mod:` writes `formula -> rolls -> total` rather than the total alone. */
  modFormula: boolean;
  /** Escape `*`, `[` and `]` in what `dice-mod:` writes. */
  escapeMod: boolean;
  /** Clicking a roll in a note adds it to the history. */
  logNoteRolls: boolean;
  historySize: number;
  /** The notation that reads the formulas without a marker. */
  notation: SelectableNotation;
  /** The count and the faces of a die that omits them in the Dice Roller notation (`d6`, `3d`). */
  defaultCount: number;
  defaultFaces: number;
  /** Saved formulas by name, as in Dice Roller. */
  formulas: Record<string, string>;
}

const DEFAULT_SETTINGS: FlexDiceRollerSettings = {
  showButton: true,
  showFormula: false,
  rounding: 'none',
  signed: false,
  modFormula: true,
  escapeMod: true,
  logNoteRolls: true,
  historySize: 100,
  notation: DEFAULT_NOTATION,
  defaultCount: DEFAULT_COUNT,
  defaultFaces: DEFAULT_FACES,
  formulas: {},
};

interface StoredData extends Partial<FlexDiceRollerSettings> {
  history?: unknown;
}

const VIEW_TYPE = 'flex-dice-roller-history';
/** Where Dice Roller and Dice Rolls keep their settings, relative to the config folder, in the order they are imported. */
const IMPORT_DATA = ['plugins/obsidian-dice-roller/data.json', 'plugins/dice-rolls/data.json'];
const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100];
/** Totals outside notes follow the settings alone. */
const NO_FLAGS = { rounding: null, signed: null };

/** The highlight classes an element can carry. */
const HIGHLIGHTS = ['is-max', 'is-min', 'is-mixed'];

/** Gives `el` the class of a highlight, or none. */
function markHighlight(el: HTMLElement, highlight: Highlight): void {
  el.removeClass(...HIGHLIGHTS);
  if (highlight) el.addClass(`is-${highlight}`);
}

/** Draws `text` as Markdown into `holder`. */
type DrawMarkdown = (holder: HTMLElement, text: string) => void;

/** Writes a value into `el`: a text that came from a table (`markdown`) is drawn as Markdown when `draw` is given, anything else is plain text. */
function drawValue(el: HTMLElement, text: string, markdown: boolean, draw: DrawMarkdown | null): void {
  if (markdown && draw) draw(el.createSpan({ cls: 'flex-dice-roller-table-cell' }), text);
  else if (text !== '') el.appendText(text);
}

/** A result that is only plain `text`. */
function plainParts(text: string): ResultParts {
  return { before: '', value: text, after: '', markdown: false };
}

/**
 * Draws a result into `el`. A list with `items` options gets one span per
 * item, each with its own highlight, then the notes; anything else is `parts`,
 * whose value is Markdown when it came from a table.
 */
function drawOutcome(
  el: HTMLElement,
  outcome: Outcome,
  parts: ResultParts,
  items: { rounding: Rounding; signed: boolean } | null,
  markdown: DrawMarkdown | null,
): void {
  el.empty();
  if (!items || outcome.value.kind !== 'list') {
    if (parts.before !== '') el.appendText(parts.before);
    drawValue(el, parts.value, parts.markdown, markdown);
    if (parts.after !== '') el.appendText(parts.after);
    return;
  }
  const separator = listSeparator(outcome.value.items);
  outcome.value.items.forEach((item, i) => {
    if (i > 0) el.appendText(separator);
    const span = el.createSpan({ cls: 'flex-dice-roller-item' });
    markHighlight(span, item.highlight);
    if (item.label) span.appendText(`${item.label}: `);
    drawValue(span, itemText(item.value, outcome.average, items), item.value.kind === 'text', markdown);
  });
  if (outcome.notes.length > 0) el.appendText(` - ${noteTexts(outcome).join(', ')}`);
}

/** The link an event happened on, or null. */
function linkOf(e: UIEvent): HTMLElement | null {
  const node = e.targetNode;
  return node?.instanceOf(HTMLElement) ? node.closest<HTMLElement>('a') : null;
}

/** Something failed in a task nobody waits for: the console says so, and it does not vanish. */
function report(error: unknown): void {
  console.error('Flex Dice Roller:', error);
}

/** Lets work that may be on its way run to its end, and reports it if it fails: nothing is left without a handler. */
function guard(work: Maybe<unknown>): void {
  if (isPromise(work)) void work.catch(report);
}

/**
 * Where Markdown is drawn again and again (a roll that is clicked). Each drawing has a component of
 * its own, which the next drawing unloads, so nothing piles up while `owner` lives.
 */
class MarkdownSlot {
  private owner: Component;
  private drawing: Component | null = null;

  constructor(owner: Component) {
    this.owner = owner;
  }

  /** The component for the next drawing. The one of the drawing before is unloaded. */
  begin(): Component {
    this.end();
    this.drawing = this.owner.addChild(new Component());
    return this.drawing;
  }

  /** Unloads the component of the last drawing. */
  end(): void {
    if (this.drawing) this.owner.removeChild(this.drawing);
    this.drawing = null;
  }
}

const hasOwn = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key) as boolean;

/** What a roll in a note last showed; kept so redrawing a note does not reroll it. */
type Shown = { outcome: Outcome; notation: Notation } | { outcome: null };

/** An inline roll, rolled: the outcome and the notation that read it, or why it could not be. */
type Rolled = { outcome: Outcome; notation: Notation } | { error: string };

/** A roll typed in the dialog or the history: the formula without its marker, and the notation that read it. */
type Typed = { outcome: Outcome; formula: string; notation: Notation } | { error: string };

/** Where a roll in a note sits, so it can find its fields and, for `dice-mod:`, write its result. */
interface RollPlace {
  key: string;
  source: string;
  /** The note's text, for number fields used as names in the formula. */
  text: () => string;
  /** Writes a `dice-mod:` result into the note; resolves false if the note changed. */
  write?: (replacement: string) => Promise<boolean>;
}

export default class FlexDiceRollerPlugin extends Plugin {
  settings: FlexDiceRollerSettings = { ...DEFAULT_SETTINGS, formulas: {} };
  history: HistoryEntry[] = [];
  /** The results the notes show, by `rollKey`, shared by every panel that shows the same note. */
  private rolls = new Board<Shown>();
  private rows = new Board<Pick[]>();
  /** Set when the plugin unloads: what was still on its way is dropped, and nothing more is saved. */
  private unloaded = false;
  /** Bumped to make every roll in the editor redraw (and reroll if forgotten). */
  epoch = 0;
  private editorExtensions: Extension[] = [];

  async onload() {
    await this.loadSettings();

    this.registerView(VIEW_TYPE, (leaf) => new HistoryView(leaf, this));
    this.editorExtensions.push(this.buildExtension());
    this.registerEditorExtension(this.editorExtensions);
    this.registerMarkdownPostProcessor((el, ctx) => this.processReading(el, ctx));
    this.addSettingTab(new FlexDiceRollerSettingTab(this.app, this));
    this.addRibbonIcon('dices', tr('command.openHistory'), () => guard(this.openHistory()));

    this.addCommand({
      id: 'roll',
      name: tr('command.roll'),
      icon: 'dices',
      callback: () => new RollModal(this.app, this, this.app.workspace.getActiveViewOfType(MarkdownView)?.editor ?? null).open(),
    });
    this.addCommand({
      id: 'open-history',
      name: tr('command.openHistory'),
      icon: 'history',
      callback: () => guard(this.openHistory()),
    });
    this.addCommand({
      id: 'insert-roll',
      name: tr('command.insertRoll'),
      icon: 'dice-5',
      editorCallback: (editor) => this.insertRoll(editor),
    });
    this.addCommand({
      id: 'write-dice-mod',
      name: tr('command.writeMod'),
      icon: penIcon(),
      editorCallback: (editor, ctx) => this.writeAllMods(editor, ctx.file?.path ?? ''),
    });
    this.addCommand({
      id: 'reroll-note',
      name: tr('command.rerollNote'),
      icon: 'refresh-cw',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return false;
        if (!checking) this.rerollNote(file.path);
        return true;
      },
    });
    this.addCommand({
      id: 'review-rolls',
      name: tr('command.reviewRolls'),
      icon: 'list-checks',
      callback: () => guard(this.reviewRolls()),
    });

    this.registerEvent(
      this.app.vault.on('rename', (file, oldPath) => {
        this.forget(oldPath);
        if (this.history.some((e) => e.source === oldPath)) {
          this.history = renameSource(this.history, oldPath, file.path);
          guard(this.saveHistory());
        }
      }),
    );
    this.registerEvent(this.app.vault.on('delete', (file) => this.forget(file.path)));
  }

  onunload() {
    this.unloaded = true;
    this.rolls.stop();
    this.rows.stop();
  }

  // ── Data ───────────────────────────────────────────────────────────────

  async loadSettings() {
    const stored = ((await this.loadData()) ?? {}) as StoredData;
    // Only the settings that exist: one an older version saved (the faces of `3d`) is ignored and not written back.
    const { history, ...rest } = pickKnown(stored, { ...DEFAULT_SETTINGS, history: undefined });
    this.settings = { ...DEFAULT_SETTINGS, ...rest, formulas: { ...(rest.formulas ?? {}) } };
    if (!Number.isInteger(this.settings.historySize) || this.settings.historySize < 0) this.settings.historySize = 100;
    // A value that is not one of the two notations (edited by hand, or from another version) is the default.
    this.settings.notation = readNotation(this.settings.notation);
    // Text, a fraction or a number below 1 (edited by hand) is the usual count and faces.
    this.settings.defaultCount = readDefault(this.settings.defaultCount, DEFAULT_COUNT);
    this.settings.defaultFaces = readDefault(this.settings.defaultFaces, DEFAULT_FACES);
    this.history = readHistory(history, this.settings.historySize);
  }

  async saveSettings() {
    await this.saveData({ ...this.settings, history: this.history });
    this.refreshSoon();
  }

  /** Settings change on every keystroke; redraw notes once typing stops. */
  private refreshSoon = debounce(() => this.refreshNotes(), 400, true);

  private async saveHistory() {
    await this.saveData({ ...this.settings, history: this.history });
    this.renderHistoryViews();
  }

  /** Draws the history panels again. */
  private renderHistoryViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      if (leaf.view instanceof HistoryView) leaf.view.render();
    }
  }

  /** Adds a roll to the history: `formula` has no flag, and `notation` is the one it was rolled with. */
  log(formula: string, outcome: Outcome, notation: Notation, source?: string) {
    // A roll that ends after the plugin unloaded must not save: it would overwrite the data of the next load.
    if (this.unloaded) return;
    const detail = `${outcome.breakdown}${outcome.notes.length ? ` (${noteTexts(outcome).join(', ')})` : ''}`;
    const entry: HistoryEntry = {
      formula,
      notation,
      total: totalText(NO_FLAGS, outcome, this.display()),
      breakdown: outcome.average ? tr('tip.average', { breakdown: detail }) : detail,
      at: Date.now(),
      ...(source ? { source } : {}),
    };
    this.history = addEntry(this.history, entry, this.settings.historySize);
    guard(this.saveHistory());
  }

  async clearHistory() {
    this.history = [];
    await this.saveHistory();
  }

  display(): DisplayOptions {
    return { rounding: this.settings.rounding, signed: this.settings.signed, showFormula: this.settings.showFormula };
  }

  /** The notation that reads a formula without a marker, when it is not narrative dice (see `readingNotation`). */
  defaultNotation(): SelectableNotation {
    return this.settings.notation;
  }

  /** The count and the faces a die of the Dice Roller notation has when it omits them. */
  defaults(): Defaults {
    return defaultsOf(this.settings);
  }

  /**
   * What a name can be in a formula: a saved formula, or a number field of the
   * note whose text `text` gives. The note is only read when a name is not a saved formula.
   */
  names(text: () => string): { known: (name: string) => boolean; field: (name: string) => number | undefined } {
    let fields: Map<string, number> | null = null;
    const read = (): Map<string, number> => (fields ??= noteFields(text()));
    return {
      known: (name) => hasOwn(this.settings.formulas, name) || read().has(name),
      field: (name) => read().get(name),
    };
  }

  /** The text of the note that is active now, or nothing outside a note. */
  activeText(): () => string {
    const file = this.app.workspace.getActiveFile();
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    return () => (view && view.file === file ? view.editor.getValue() : '');
  }

  /** The request to validate a formula, which needs the notation but not the note. */
  checkOptions(notation: Notation = this.defaultNotation()): RollRequest {
    return { notation, defaults: this.defaults() };
  }

  /**
   * Roll options for a formula in `text` (a note, or empty outside notes), read
   * by `notation`. A saved formula carries its own flag, or follows the setting.
   */
  rollOptions(text: () => string, average = false, notation: Notation = this.defaultNotation()): RollRequest {
    const names = this.names(text);
    return {
      notation,
      average,
      defaults: this.defaults(),
      symbolName: symbolText,
      resolve: (name) => {
        const formulas = this.settings.formulas;
        if (hasOwn(formulas, name)) {
          const split = splitFormula(formulas[name]);
          if ('error' in split) return { error: split.error };
          return { formula: split.formula, notation: readingNotation(split.formula, split.flag, this.settings.notation, names.known) };
        }
        return names.field(name);
      },
    };
  }

  /** The path of the note that is active now, or nothing outside a note: where the links of a roll made outside a note start. */
  activeSource(): string {
    return this.app.workspace.getActiveFile()?.path ?? '';
  }

  /** The text of the note `link` names, seen from the note `from` (an empty link is `from`); null when there is no such note. */
  private async readNote(link: string, from: string): Promise<string | null> {
    const file = link === '' ? this.app.vault.getAbstractFileByPath(from) : this.app.metadataCache.getFirstLinkpathDest(link, from);
    return file instanceof TFile ? this.app.vault.cachedRead(file) : null;
  }

  /**
   * Rolls `formula`. A table it names (`[[Arms#Damage]]`) is read from the vault, with its links starting
   * at the note `source`, and the result comes as a `Promise`. A formula without a table is rolled at once.
   */
  private rollTables(formula: string, request: RollRequest, source: string, text: () => string): Maybe<Settled> {
    const { known } = this.names(text);
    const host: TableHost = {
      readNote: (link, from) => this.readNote(link, from),
      reading: (cell, marker) => readingNotation(cell, marker, this.settings.notation, known),
      selected: this.settings.notation,
      defaults: this.defaults(),
    };
    return rollWithTables(
      ({ random, table }) => rollFormula(formula, { ...request, random, table }),
      (target) => loadSource(target, source, host),
    );
  }

  /** Rolls a formula without a flag with `notation`: a saved formula's name rolls that formula. `source` is the note its tables are found from. */
  rollWith(formula: string, notation: Notation, source: string): Maybe<Settled> {
    const text = this.activeText();
    return this.rollTables(formula, this.rollOptions(text, false, notation), source, text);
  }

  /**
   * Rolls a formula typed in the dialog or the history, which may end in
   * `|roll20` or `|diceroller`. The formula comes back without the marker, with the notation it was rolled with.
   * Narrative dice (`2g1y`) need no marker.
   */
  rollTyped(typed: string, source: string): Maybe<Typed> {
    const split = splitFormula(typed.trim());
    if ('error' in split) return split;
    const notation = readingNotation(split.formula, split.flag, this.settings.notation, this.names(this.activeText()).known);
    return after(this.rollWith(split.formula, notation, source), (rolled): Typed => ('error' in rolled ? rolled : { outcome: rolled.outcome, formula: split.formula, notation }));
  }

  /** Reads an inline code. */
  /** Reads an inline code; `selected` is the notation of one without a marker, the setting when left out. */
  readInline(code: string, selected: SelectableNotation = this.settings.notation): InlineRoll | null {
    return parseInline(code, selected);
  }

  /**
   * The notation of an inline roll that does not have both markers: its marker,
   * or narrative dice, or the selected notation. `text` is the note, for its number fields.
   */
  inlineNotation(roll: InlineRoll, text: () => string): Notation {
    return readingNotation(roll.formula, roll.notation === 'both' ? null : roll.notation, this.settings.notation, this.names(text).known);
  }

  /** Validates the formula of an inline roll with its own notation. */
  checkInline(roll: InlineRoll, text: () => string): ReturnType<typeof checkText> {
    if (roll.notation === 'both') return { error: tr('error.bothNotations') };
    return checkText(checkFormula(roll.formula, this.checkOptions(this.inlineNotation(roll, text))));
  }

  /** Rolls the formula of an inline roll with its own notation, and says which notation it was. The tables of the formula are found from the note `source`. */
  rollInline(roll: InlineRoll, text: () => string, average: boolean, source: string): Maybe<Rolled> {
    if (roll.notation === 'both') return { error: tr('error.bothNotations') };
    const notation = this.inlineNotation(roll, text);
    return after(this.rollTables(roll.formula, this.rollOptions(text, average, notation), source, text), (rolled): Rolled => ('error' in rolled ? rolled : { outcome: rolled.outcome, notation }));
  }

  /**
   * The selected notation changed: the results shown in notes were rolled with the
   * other notation, so they are forgotten, every open note is drawn again, and so
   * is the history, which names the notations that are not the selected one.
   */
  async setNotation(notation: SelectableNotation): Promise<void> {
    if (notation === this.settings.notation) return;
    this.settings.notation = notation;
    this.forgetAll();
    await this.saveSettings();
    this.refreshNotes();
    this.renderHistoryViews();
  }

  /** The count and the faces of an omitted die changed: the results shown were rolled with the others, so they are forgotten and every note is drawn again, as for the notation. */
  async setDefaults(count: number, faces: number): Promise<void> {
    if (count === this.settings.defaultCount && faces === this.settings.defaultFaces) return;
    this.settings.defaultCount = count;
    this.settings.defaultFaces = faces;
    this.forgetAll();
    await this.saveSettings();
    this.refreshNotes();
    this.renderHistoryViews();
  }

  async openHistory(): Promise<void> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_TYPE)[0] ?? null;
    if (!leaf) {
      leaf = workspace.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    // revealLeaf picks the history's tab: on a phone the sidebar is a drawer
    // that otherwise opens on whatever tab it showed last.
    if (requireApiVersion('1.7.2')) await workspace.revealLeaf(leaf);
    else workspace.rightSplit.expand();
    workspace.setActiveLeaf(leaf, { focus: true });
  }

  /** Redraws rolls in open notes, keeping the results already shown. */
  refreshNotes(): void {
    this.epoch++;
    this.editorExtensions.length = 0;
    this.editorExtensions.push(this.buildExtension());
    this.app.workspace.updateOptions();
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      if (leaf.view instanceof MarkdownView) leaf.view.previewMode.rerender(true);
    }
  }

  /** Forgets every result the notes show. */
  private forgetAll() {
    this.rolls.forget();
    this.rows.forget();
  }

  private forget(path: string) {
    const prefix = rollKey(path, '', 0).split('\u0000')[0] + '\u0000';
    this.rolls.forget(prefix);
    this.rows.forget(prefix);
  }

  rerollNote(path: string) {
    this.forget(path);
    this.refreshNotes();
  }

  // ── Commands ───────────────────────────────────────────────────────────

  /** Wraps the selection as `dice: …`, or inserts `dice: 1d20` with the formula selected. */
  private insertRoll(editor: Editor) {
    const sel = editor.listSelections()[0];
    const from = editor.posToOffset(sel.anchor) < editor.posToOffset(sel.head) ? sel.anchor : sel.head;
    const to = from === sel.anchor ? sel.head : sel.anchor;
    const selected = editor.getRange(from, to).trim();
    const formula = selected && !selected.includes('\n') ? selected : '1d20';
    // Inside a table a bare pipe would split the cell.
    const text = escapeInTable(`\`dice: ${formula}\``, editor.getValue().split('\n'), from.line);
    // The selection is read in the document after the change. `text` has no line break, so
    // it stays on `from`'s line (converting an offset of the old note could point past the new one).
    const at = (ch: number) => ({ line: from.line, ch: from.ch + ch });
    editor.transaction({
      changes: [{ from, to, text }],
      selection: selected ? { from: at(text.length) } : { from: at(7), to: at(7 + formula.length) },
    });
  }

  /**
   * Lists the rolls without a notation marker that are invalid in the Roll20 notation
   * or mean something else there than in the Dice Roller one. It only reads: no note is changed. The notes
   * are read one at a time, and one that cannot be read is skipped.
   */
  async reviewRolls() {
    const saved: ReviewRow[] = reviewSaved(this.settings.formulas, this.defaults()).map((f) => ({ ...f, file: null }));
    const notes: ReviewRow[] = [];
    const files = this.app.vault.getMarkdownFiles().sort((a, b) => a.path.localeCompare(b.path));
    for (const file of files) {
      let text: string;
      try {
        text = await this.app.vault.cachedRead(file);
      } catch {
        continue;
      }
      for (const f of reviewNote(text, (code) => this.readInline(code, 'roll20'), this.defaults())) notes.push({ ...f, file });
    }
    const rows = [...saved, ...notes];
    if (rows.length === 0) new Notice(tr('review.none'));
    else new ReviewModal(this.app, rows).open();
  }

  /**
   * Rolls every `dice-mod:` code of the note and writes the results, in one undoable change.
   * When a roll waits for a table, the change is written once all of them are done, and only
   * if the note is still as it was when they started: a result rolled for text that is gone is never written.
   */
  private writeAllMods(editor: Editor, source: string) {
    const text = editor.getValue();
    const found: { from: number; to: number; roll: InlineRoll }[] = [];
    const results: Maybe<Rolled>[] = [];
    for (const span of findInlineCode(text)) {
      const roll = this.readInline(span.content);
      if (!roll?.mod) continue;
      found.push({ from: span.from, to: span.to, roll });
      results.push(this.rollInline(roll, () => text, roll.average, source));
    }
    guard(
      after(all(results), (rolled) => {
        if (this.unloaded) return;
        if (editor.getValue() !== text) {
          new Notice(tr('notice.noteChanged'));
          return;
        }
        this.applyMods(editor, source, found, rolled);
      }),
    );
  }

  /** Writes the results of `writeAllMods`, which are `rolled`, one for each code of `found`. */
  private applyMods(editor: Editor, source: string, found: { from: number; to: number; roll: InlineRoll }[], rolled: Rolled[]) {
    const changes: { from: ReturnType<Editor['offsetToPos']>; to: ReturnType<Editor['offsetToPos']>; text: string }[] = [];
    let failed = 0;
    found.forEach(({ from, to, roll }, i) => {
      const result = rolled[i];
      if ('error' in result) {
        failed++;
        return;
      }
      changes.push({
        from: editor.offsetToPos(from),
        to: editor.offsetToPos(to),
        text: modReplacement(roll, result.outcome, { ...this.modOptions() }),
      });
      if (this.settings.logNoteRolls) this.log(roll.formula, result.outcome, result.notation, source || undefined);
    });
    if (changes.length > 0) editor.transaction({ changes });
    if (changes.length === 0 && failed === 0) new Notice(tr('notice.noMod'));
    else if (failed > 0) new Notice(tr('notice.modFailed', { count: failed }));
  }

  modOptions() {
    return { ...this.display(), showFormula: this.settings.modFormula, escape: this.settings.escapeMod };
  }

  // ── Rolls in notes ─────────────────────────────────────────────────────

  /** Draws `text` as Markdown into `holder`, as the note `source` would; if that fails, the plain text stays. */
  renderMarkdown(holder: HTMLElement, text: string, source: string, owner: Component): void {
    MarkdownRenderer.render(this.app, text, holder, source, owner).catch((e: unknown) => {
      report(e);
      holder.setText(text);
    });
  }

  /**
   * Draws a roll into `el`: its result (rolled now unless remembered), a dice
   * button, a tooltip with the breakdown; a click rerolls. A `dice-mod:`
   * roll shows its formula and writes the result into the note on click.
   * The result belongs to the place and not to `el`: every panel that shows the same note
   * shows the same one (see `Board`). A roll that reads a table waits for the note, and shows
   * `…` until then. The returned owner is the component of what the roll draws as Markdown, and
   * closes the panel when it unloads.
   */
  renderRoll(el: HTMLElement, content: string, roll: InlineRoll, place: RollPlace): MarkdownRenderChild {
    const owner = new MarkdownRenderChild(el);
    const slot = new MarkdownSlot(owner);
    el.empty();
    el.addClass('flex-dice-roller-roll');
    const result = el.createSpan({ cls: 'flex-dice-roller-result' });
    const showButton = roll.showButton ?? this.settings.showButton;
    if (showButton) setIcon(el.createSpan({ cls: 'flex-dice-roller-button' }), roll.mod ? penIcon() : 'dices');
    if (roll.paren) el.createSpan({ cls: 'flex-dice-roller-formula', text: ` (${roll.formula})` });
    el.setAttr('role', 'button');
    el.setAttr('tabindex', '0');

    if (roll.mod) {
      const turn = new Turn();
      owner.register(() => turn.stop());
      el.addClass('is-mod');
      result.setText(roll.formula);
      setTooltip(el, tr('tip.modRoll', { formula: roll.formula }));
      const check = this.checkInline(roll, place.text);
      if ('error' in check) this.markError(el, result, content, check.error);
      this.onActivate(el, place.source, () => {
        const id = turn.next();
        const before = place.text();
        guard(
          after(this.rollInline(roll, place.text, roll.average, place.source), (rolled) => {
            // A newer click, a roll that is gone, or an unloaded plugin: nothing is written.
            if (!turn.isCurrent(id) || this.unloaded) return;
            if ('error' in rolled) {
              new Notice(tr('notice.cantRoll', { formula: roll.formula, error: rolled.error }));
              return;
            }
            if (!place.write) return;
            // The note changed while the tables were read: the result is for text that is gone.
            if (place.text() !== before) {
              new Notice(tr('notice.noteChanged'));
              return;
            }
            const replacement = modReplacement(roll, rolled.outcome, this.modOptions());
            guard(
              place.write(replacement).then((ok) => {
                if (!ok) new Notice(tr('notice.noteChanged'));
                else if (this.settings.logNoteRolls) this.log(roll.formula, rolled.outcome, rolled.notation, place.source || undefined);
              }),
            );
          }),
        );
      });
      return owner;
    }

    let drawn: Shown | null = null;
    const show = (state: Shown) => {
      drawn = state;
      el.removeClass('is-max', 'is-min', 'is-mixed', 'is-error', 'is-empty', 'is-pending');
      if (!state.outcome) {
        slot.end();
        result.setText(roll.text ?? '');
        el.addClass('is-empty');
      } else {
        const display = this.display();
        const split = roll.text === null && !(roll.showFormula ?? display.showFormula);
        const drawing = slot.begin();
        drawOutcome(
          result,
          state.outcome,
          roll.text !== null ? plainParts(roll.text) : resultParts(roll, state.outcome, display),
          split ? { rounding: roll.rounding ?? display.rounding, signed: roll.signed ?? display.signed } : null,
          (holder, text) => this.renderMarkdown(holder, text, place.source, drawing),
        );
        markHighlight(el, state.outcome.highlight);
      }
      setTooltip(el, tooltipText(roll, state.outcome, this.display()));
    };
    /** While a table is read. */
    const pending = () => {
      el.removeClass('is-max', 'is-min', 'is-mixed', 'is-error', 'is-empty');
      el.addClass('is-pending');
      slot.end();
      result.setText('…');
      setTooltip(el, roll.formula);
    };
    const rollNow = (average: boolean): Maybe<Rolled> => this.rollInline(roll, place.text, average, place.source);
    const view: View<Shown> = {
      show: (state, fresh) => {
        show(state);
        if (fresh) this.animate(el);
      },
      pending,
      fail: (error) => (drawn ? show(drawn) : this.markError(el, result, content, error)),
    };
    owner.register(this.rolls.open(place.key, view, () => (roll.none ? { outcome: null } : rollNow(roll.average))));

    this.onActivate(el, place.source, (alt) => {
      // A formula that has no average is an error, and a click does not change that.
      const average = clickAverage(roll, alt, this.rolls.state(place.key) !== undefined);
      this.rolls.roll(place.key, () => rollNow(average), (rolled) => {
        if ('error' in rolled) new Notice(tr('notice.cantRoll', { formula: roll.formula, error: rolled.error }));
        // An average that was asked for with Alt is not a roll, so it stays out of the history.
        else if (rolled.outcome && !alt && this.settings.logNoteRolls) this.log(roll.formula, rolled.outcome, rolled.notation, place.source || undefined);
      });
    });
    return owner;
  }

  /** Runs the animation of a new result, from its start. */
  private animate(el: HTMLElement) {
    el.removeClass('is-rolled');
    void el.offsetWidth;
    el.addClass('is-rolled');
  }

  /**
   * A table roller: picks a row of the table the code points at and draws it
   * as Markdown, so images and links in the cells show. A click rolls again.
   * The row belongs to the place, as the result of a roll does (see `renderRoll`).
   */
  renderTable(el: HTMLElement, content: string, table: TableRoll, place: RollPlace): MarkdownRenderChild {
    const owner = new MarkdownRenderChild(el);
    const slot = new MarkdownSlot(owner);
    el.empty();
    el.addClass('flex-dice-roller-roll', 'is-table');
    el.setAttr('role', 'button');
    el.setAttr('tabindex', '0');
    const result = el.createSpan({ cls: 'flex-dice-roller-result' });
    if (this.settings.showButton) setIcon(el.createSpan({ cls: 'flex-dice-roller-button' }), 'dices');
    const fail = (error: string) => {
      slot.end();
      el.removeClass('is-pending');
      el.addClass('is-error');
      el.find('.flex-dice-roller-button')?.remove();
      result.empty();
      result.setText(content);
      setTooltip(el, tr('tip.cantRoll', { error }));
    };
    let drawn: Pick[] | null = null;
    const draw = (picks: Pick[]) => {
      drawn = picks;
      el.removeClass('is-error', 'is-pending');
      result.empty();
      const drawing = slot.begin();
      // A row can have several cells, so a comma would not tell two rows apart.
      const separator = picks.some((pick) => pick.cells.length > 1) ? '; ' : ', ';
      picks.forEach((pick, i) => {
        if (i > 0) result.appendText(separator);
        const row = result.createSpan({ cls: 'flex-dice-roller-item' });
        for (const cell of pick.cells) {
          this.renderMarkdown(row.createSpan({ cls: 'flex-dice-roller-table-cell' }), cell, place.source, drawing);
        }
      });
      const rolls = picks.map((pick) => pick.roll).filter((roll) => roll !== null);
      setTooltip(el, rolls.length === 0 ? tr('tip.rollAgain') : tr('tip.rolled', { roll: rolls.join(', ') }));
    };
    const view: View<Pick[]> = {
      show: (picks, fresh) => {
        draw(picks);
        if (fresh) this.animate(el);
      },
      // The row stays while the next one is picked: a table is always read first, and it would blink.
      pending: () => {
        if (drawn) return;
        el.addClass('is-pending');
        result.setText('…');
      },
      fail: (error) => (drawn ? draw(drawn) : fail(error)),
    };
    const pick = (): Promise<Pick[] | { error: string }> => pickAlone(table, place.source, (link, from) => this.readNote(link, from), Math.random, this.defaults());
    owner.register(this.rows.open(place.key, view, pick));
    this.onActivate(el, place.source, () => {
      this.rows.roll(place.key, pick, (picked) => {
        if ('error' in picked) new Notice(tr('notice.cantRoll', { formula: content, error: picked.error }));
      });
    });
    return owner;
  }

  private markError(el: HTMLElement, result: HTMLElement, content: string, error: string) {
    el.removeClass('is-pending');
    el.addClass('is-error');
    el.find('.flex-dice-roller-button')?.remove();
    result.setText(content);
    setTooltip(el, tr('tip.cantRoll', { error }));
  }

  /**
   * Opens the link that was clicked, if the click was on one: a link to a note opens as from the note `source`
   * (in a new tab with Ctrl, Cmd or the middle button), and any other link is left to Obsidian. Gives the kind of link.
   */
  followLink(e: MouseEvent, source: string): 'note' | 'other' | null {
    const link = linkOf(e);
    if (!link) return null;
    if (!link.hasClass('internal-link')) return 'other';
    // Only the left and the middle button open a link; the right one is for the menu.
    if (e.button > 1) return 'other';
    e.preventDefault();
    e.stopPropagation();
    const target = link.getAttribute('data-href') ?? link.getAttribute('href') ?? '';
    if (target !== '') guard(this.app.workspace.openLinkText(target, source, Keymap.isModEvent(e)));
    return 'note';
  }

  /** Click or Enter/Space, and whether Alt was held; the editor must not move the cursor into the code on mousedown. */
  private onActivate(el: HTMLElement, source: string, action: (alt: boolean) => void) {
    // A link in a text that came from a table opens, and does not roll.
    el.addEventListener('auxclick', (e) => void this.followLink(e, source));
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    el.addEventListener('click', (e) => {
      if (this.followLink(e, source)) return;
      e.preventDefault();
      e.stopPropagation();
      action(e.altKey);
    });
    el.addEventListener('keydown', (e) => {
      // Enter on a link is a click on it.
      if (linkOf(e)) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        action(e.altKey);
      }
    });
  }

  private processReading(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    const codes = Array.from(el.querySelectorAll('code')).filter((c) => !c.closest('pre'));
    if (codes.length === 0) return;
    const info = ctx.getSectionInfo(el);
    const text = info?.text ?? '';
    const spans = info ? findInlineCode(text) : [];
    let sectionStart = 0;
    if (info) {
      const lines = text.split('\n');
      for (let i = 0; i < info.lineStart; i++) sectionStart += lines[i].length + 1;
    }
    const seen = new Map<string, number>();
    for (const code of codes) {
      const content = unescapeCode(code.textContent ?? '');
      const roll = this.readInline(content) ?? parseTableRoll(content, this.settings.notation);
      if (!roll) continue;
      const before = spans.filter((s) => s.from < sectionStart && s.content === content).length;
      const k = seen.get(content) ?? 0;
      seen.set(content, k + 1);
      const nth = before + k;
      const key = info ? rollKey(ctx.sourcePath, content, nth) : rollKey(ctx.sourcePath, content, -1 - k);
      const chip = createSpan();
      code.replaceWith(chip);
      const path = ctx.sourcePath;
      const place: RollPlace = {
        key,
        source: path,
        text: () => text,
        write: info ? (replacement) => this.writeInFile(path, content, nth, replacement) : undefined,
      };
      ctx.addChild('note' in roll ? this.renderTable(chip, content, roll, place) : this.renderRoll(chip, content, roll, place));
    }
  }

  /** Replaces the `nth` code with this content in the note, refusing if it is no longer there. */
  private async writeInFile(path: string, content: string, nth: number, replacement: string): Promise<boolean> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return false;
    let ok = false;
    await this.app.vault.process(file, (data) => {
      const twins = findInlineCode(data).filter((s) => s.content === content);
      const span = twins[nth];
      if (!span) return data;
      ok = true;
      return data.slice(0, span.from) + replacement + data.slice(span.to);
    });
    return ok;
  }

  /**
   * Live Preview: every `dice:` code outside the selection becomes a roll.
   * Codes are found in the text, then checked against the syntax tree so
   * code blocks, comments and math stay as they are.
   */
  private buildExtension(): Extension {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the ViewPlugin class below needs the plugin.
    const plugin = this;
    const epoch = this.epoch;
    const build = (view: EditorView): DecorationSet => {
      const builder = new RangeSetBuilder<Decoration>();
      const state = view.state;
      if (state.field(editorLivePreviewField, false) !== true) return builder.finish();
      const path = state.field(editorInfoField, false)?.file?.path ?? '';
      const text = state.doc.toString();
      const tree = syntaxTree(state);
      const spans = findInlineCode(text);
      const visible = view.visibleRanges;
      for (let i = 0; i < spans.length; i++) {
        const span = spans[i];
        if (!visible.some((r) => span.to >= r.from && span.from <= r.to)) continue;
        const roll = plugin.readInline(span.content) ?? parseTableRoll(span.content, plugin.settings.notation);
        if (!roll) continue;
        if (state.selection.ranges.some((r) => r.from <= span.to && r.to >= span.from)) continue;
        const node = tree.resolveInner(span.from + 1, 1).type.name;
        if (!/inline-code/.test(node) || /comment|math/.test(node)) continue;
        const nth = occurrence(spans, i);
        const key = rollKey(path, span.content, nth);
        builder.add(
          span.from,
          span.to,
          Decoration.replace({ widget: new RollWidget(plugin, key, nth, span.content, text.slice(span.from, span.to), roll, path, epoch) }),
        );
      }
      return builder.finish();
    };

    // Highest precedence, so Obsidian's own decorations hiding the backticks
    // never win over the roll, whatever order the extensions were added in.
    return Prec.highest(
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet;
          constructor(view: EditorView) {
            this.decorations = build(view);
          }
          update(update: ViewUpdate) {
            const modeChanged =
              update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false);
            if (
              update.docChanged ||
              update.viewportChanged ||
              update.selectionSet ||
              modeChanged ||
              syntaxTree(update.startState) !== syntaxTree(update.state)
            ) {
              this.decorations = build(update.view);
            }
          }
        },
        { decorations: (v) => v.decorations },
      ),
    );
  }
}

class RollWidget extends WidgetType {
  private plugin: FlexDiceRollerPlugin;
  readonly key: string;
  /** Which of the codes with this content it is, counting from the top of the note. */
  private nth: number;
  readonly content: string;
  /** The code as written, backticks included, to check before a `dice-mod:` writes. */
  private raw: string;
  private roll: InlineRoll | TableRoll;
  private path: string;
  readonly epoch: number;
  /**
   * What each drawn element owns. The editor keeps an element when the note changes around it, and gives it
   * to a new, equal widget, so the owner goes with the element and not with the widget that drew it.
   */
  private static owners = new WeakMap<HTMLElement, MarkdownRenderChild>();

  constructor(plugin: FlexDiceRollerPlugin, key: string, nth: number, content: string, raw: string, roll: InlineRoll | TableRoll, path: string, epoch: number) {
    super();
    this.plugin = plugin;
    this.key = key;
    this.nth = nth;
    this.content = content;
    this.raw = raw;
    this.roll = roll;
    this.path = path;
    this.epoch = epoch;
  }

  eq(other: RollWidget): boolean {
    return other.key === this.key && other.epoch === this.epoch;
  }

  toDOM(view: EditorView): HTMLElement {
    const el = createSpan();
    const owner = this.draw(el, view);
    owner.load();
    RollWidget.owners.set(el, owner);
    return el;
  }

  private draw(el: HTMLElement, view: EditorView): MarkdownRenderChild {
    if ('note' in this.roll) {
      return this.plugin.renderTable(el, this.content, this.roll, { key: this.key, source: this.path, text: () => '' });
    }
    return this.plugin.renderRoll(el, this.content, this.roll, {
      key: this.key,
      source: this.path,
      text: () => view.state.doc.toString(),
      write: (replacement) => {
        // Found again in the text as it is now, so a change made since the
        // roll was drawn cannot send the result to the wrong place.
        const doc = view.state.doc.toString();
        const span = findInlineCode(doc).filter((s) => s.content === this.content)[this.nth];
        if (!span || doc.slice(span.from, span.to) !== this.raw) return Promise.resolve(false);
        view.dispatch({ changes: { from: span.from, to: span.to, insert: replacement }, userEvent: 'input' });
        return Promise.resolve(true);
      },
    });
  }

  destroy(el: HTMLElement): void {
    RollWidget.owners.get(el)?.unload();
    RollWidget.owners.delete(el);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

// ── Roll dialog ──────────────────────────────────────────────────────────

class RollModal extends Modal {
  private plugin: FlexDiceRollerPlugin;
  private editor: Editor | null;
  private formula = '';
  private last: Outcome | null = null;
  /** Owns what the dialog draws as Markdown; unloaded when the dialog closes. */
  private owner = new Component();
  private slot = new MarkdownSlot(this.owner);
  /** The note the last roll was made from, where its links start. */
  private source = '';
  /** Which roll may still be drawn: the newest, and none once the dialog is closed or the formula is edited. */
  private turn = new Turn();

  constructor(app: App, plugin: FlexDiceRollerPlugin, editor: Editor | null) {
    super(app);
    this.plugin = plugin;
    this.editor = editor;
    const last = plugin.history[0];
    this.formula = last ? historyFormula(last, plugin.settings.notation) : '1d20';
  }

  onOpen() {
    const { contentEl } = this;
    this.titleEl.setText(tr('dialog.title'));
    contentEl.addClass('flex-dice-roller-modal');
    this.owner.load();

    const input = contentEl.createEl('input', { type: 'text', cls: 'flex-dice-roller-input', attr: { placeholder: '2d6+3', 'aria-label': tr('dialog.formula'), spellcheck: 'false' } });
    input.value = this.formula;
    // The names a formula may use: the saved formulas and the number fields of the active note.
    const { known } = this.plugin.names(this.plugin.activeText());
    const status = contentEl.createDiv({ cls: 'flex-dice-roller-status' });
    const quick = contentEl.createDiv({ cls: 'flex-dice-roller-quick' });
    for (const faces of QUICK_DICE) {
      const b = quick.createEl('button', { text: `d${faces}` });
      b.addEventListener('click', () => {
        input.value = dieButton(input.value, faces, this.plugin.settings.notation, known, this.plugin.defaults());
        validate();
        input.focus();
      });
    }
    const clear = quick.createEl('button', { cls: 'flex-dice-roller-clear', attr: { 'aria-label': tr('dialog.clear') } });
    setIcon(clear, 'x');
    clear.addEventListener('click', () => {
      input.value = '';
      validate();
      input.focus();
    });

    const recent = recentFormulas(this.plugin.history, 8, this.plugin.settings.notation);
    if (recent.length > 0) {
      const row = contentEl.createDiv({ cls: 'flex-dice-roller-recent' });
      row.createSpan({ text: tr('dialog.recent'), cls: 'flex-dice-roller-label' });
      for (const f of recent) {
        const b = row.createEl('button', { text: f });
        b.addEventListener('click', () => {
          input.value = f;
          guard(doRoll());
        });
      }
    }

    const resultEl = contentEl.createDiv({ cls: 'flex-dice-roller-modal-result' });
    // A link in a text that came from a table opens its note, which the dialog would cover.
    const follow = (e: MouseEvent) => {
      if (this.plugin.followLink(e, this.source) === 'note') this.close();
    };
    resultEl.addEventListener('click', follow);
    resultEl.addEventListener('auxclick', follow);
    const buttons = new Setting(contentEl);
    buttons.addButton((b) =>
      b
        .setButtonText(tr('dialog.roll'))
        .setCta()
        .onClick(() => guard(doRoll())),
    );
    if (this.editor) {
      buttons.addButton((b) =>
        b.setButtonText(tr('dialog.insertRoll')).onClick(() => {
          const split = splitFormula(input.value.trim());
          if ('error' in split || formulaProblem(input.value, this.plugin.settings.notation, known, this.plugin.defaults()) !== null) {
            validate();
            return;
          }
          const notation = readingNotation(split.formula, split.flag, this.plugin.settings.notation, known);
          this.insert((lines, line) => insertRollCode(split.formula, notation, this.plugin.settings.notation, lines, line));
        }),
      );
      buttons.addButton((b) =>
        b.setButtonText(tr('dialog.insertResult')).onClick(() => {
          // The result of this roll, and not a later one: the dialog waits for the tables to be read.
          guard(
            after(this.last ?? doRoll(), (outcome) => {
              if (!outcome) return;
              const total = totalText(NO_FLAGS, outcome, this.plugin.display());
              this.insert(() => total);
            }),
          );
        }),
      );
    }

    const validate = () => {
      const f = input.value.trim();
      status.removeClass('is-error');
      if (f === '') {
        status.setText(tr('dialog.hintEmpty'));
        return;
      }
      const problem = formulaProblem(f, this.plugin.settings.notation, known, this.plugin.defaults());
      if (problem !== null) {
        status.setText(problem);
        status.addClass('is-error');
      } else {
        status.setText(tr('dialog.hintReady'));
      }
    };

    let waiting = false;
    /** Rolls the formula of the field. Gives the outcome, or null if it did not roll or a newer roll took its place. */
    const doRoll = (): Maybe<Outcome | null> => {
      const f = input.value.trim();
      if (f === '') {
        validate();
        return null;
      }
      const id = this.turn.next();
      const source = this.plugin.activeSource();
      const rolled = this.plugin.rollTyped(f, source);
      this.last = null;
      if (isPromise(rolled)) {
        resultEl.empty();
        resultEl.createDiv({ cls: 'flex-dice-roller-total', text: '…' });
        waiting = true;
      }
      return after(rolled, (done) => (this.turn.isCurrent(id) ? finish(done, source) : null));
    };

    const finish = (rolled: Typed, source: string): Outcome | null => {
      this.source = source;
      waiting = false;
      resultEl.empty();
      if ('error' in rolled) {
        status.setText(rolled.error);
        status.addClass('is-error');
        this.last = null;
        return null;
      }
      this.last = rolled.outcome;
      const display = this.plugin.display();
      const total = resultEl.createDiv({ cls: 'flex-dice-roller-total' });
      const parts: ResultParts = { before: '', value: totalText(NO_FLAGS, rolled.outcome, display), after: '', markdown: hasText(rolled.outcome) };
      const drawing = this.slot.begin();
      drawOutcome(total, rolled.outcome, parts, display, (holder, text) => this.plugin.renderMarkdown(holder, text, source, drawing));
      markHighlight(total, rolled.outcome.highlight);
      const detail = rolled.outcome.breakdown;
      resultEl.createDiv({ cls: 'flex-dice-roller-breakdown', text: detail === '' ? rolled.formula : `${rolled.formula} → ${detail}` });
      if (rolled.outcome.notes.length) resultEl.createDiv({ cls: 'flex-dice-roller-breakdown', text: noteTexts(rolled.outcome).join(', ') });
      this.plugin.log(rolled.formula, rolled.outcome, rolled.notation, source || undefined);
      validate();
      return rolled.outcome;
    };

    input.addEventListener('input', () => {
      // Editing the formula drops a roll that is still waiting: its result is for another formula.
      this.turn.next();
      if (waiting) {
        resultEl.empty();
        waiting = false;
      }
      this.last = null;
      validate();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        guard(doRoll());
      }
    });
    validate();
    window.setTimeout(() => input.select(), 0);
  }

  /** Replaces the selection with the text `make` gives for the note's lines and the line where the cursor is. */
  private insert(make: (lines: string[], line: number) => string) {
    const editor = this.editor;
    // The note may have been closed while a roll waited for its tables.
    if (!editor || !this.app.workspace.getLeavesOfType('markdown').some((leaf) => leaf.view instanceof MarkdownView && leaf.view.editor === editor)) return;
    const sel = editor.listSelections()[0];
    const a = editor.posToOffset(sel.anchor);
    const h = editor.posToOffset(sel.head);
    const text = make(editor.getValue().split('\n'), editor.offsetToPos(Math.min(a, h)).line);
    const from = editor.offsetToPos(Math.min(a, h));
    const to = editor.offsetToPos(Math.max(a, h));
    editor.transaction({ changes: [{ from, to, text }], selection: { from: editor.offsetToPos(Math.min(a, h) + text.length) } });
    this.close();
    editor.focus();
  }

  onClose() {
    this.turn.stop();
    this.owner.unload();
    this.contentEl.empty();
  }
}

// ── History view ─────────────────────────────────────────────────────────

class HistoryView extends ItemView {
  private plugin: FlexDiceRollerPlugin;
  private listEl: HTMLElement | null = null;
  private input: HTMLInputElement | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: FlexDiceRollerPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return tr('view.title');
  }

  getIcon(): string {
    return 'dices';
  }

  onOpen(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('flex-dice-roller-history');

    const form = contentEl.createDiv({ cls: 'flex-dice-roller-history-form' });
    const input = form.createEl('input', { type: 'text', cls: 'flex-dice-roller-input', attr: { placeholder: '2d6+3', 'aria-label': tr('dialog.formula'), spellcheck: 'false' } });
    this.input = input;
    const go = form.createEl('button', { cls: 'mod-cta', text: tr('dialog.roll') });
    const roll = () => {
      const f = input.value.trim();
      if (f === '') return;
      // Each click is a roll of its own and goes to the history when it ends, even if the panel was closed meanwhile.
      guard(
        after(this.plugin.rollTyped(f, this.plugin.activeSource()), (rolled) => {
          if ('error' in rolled) {
            new Notice(tr('notice.cantRoll', { formula: f, error: rolled.error }));
            return;
          }
          this.plugin.log(rolled.formula, rolled.outcome, rolled.notation);
        }),
      );
    };
    go.addEventListener('click', roll);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        roll();
      }
    });

    const quick = contentEl.createDiv({ cls: 'flex-dice-roller-quick' });
    for (const faces of QUICK_DICE) {
      const b = quick.createEl('button', { text: `d${faces}`, attr: { 'aria-label': tr('dialog.addDie', { faces }) } });
      // As in the dialog: the die goes into the formula, and Enter or the button rolls it.
      b.addEventListener('click', () => {
        // The panel stays open while the active note changes, so the known names are read at each click.
        const { known } = this.plugin.names(this.plugin.activeText());
        input.value = dieButton(input.value, faces, this.plugin.settings.notation, known, this.plugin.defaults());
        input.focus();
      });
    }
    const clear = quick.createEl('button', { cls: 'flex-dice-roller-clear', attr: { 'aria-label': tr('view.clear') } });
    setIcon(clear, 'trash-2');
    clear.addEventListener('click', () => guard(this.plugin.clearHistory()));

    this.listEl = contentEl.createDiv({ cls: 'flex-dice-roller-list' });
    this.render();
    return Promise.resolve();
  }

  onClose(): Promise<void> {
    this.contentEl.empty();
    this.listEl = null;
    return Promise.resolve();
  }

  render(): void {
    const list = this.listEl;
    if (!list) return;
    list.empty();
    if (this.plugin.history.length === 0) {
      list.createDiv({ cls: 'flex-dice-roller-empty', text: tr('view.empty') });
      return;
    }
    const now = Date.now();
    for (const entry of this.plugin.history) {
      const row = list.createDiv({ cls: 'flex-dice-roller-entry' });
      row.createDiv({ cls: 'flex-dice-roller-total', text: entry.total });
      const body = row.createDiv({ cls: 'flex-dice-roller-entry-body' });
      body.createDiv({ cls: 'flex-dice-roller-entry-formula', text: entry.formula });
      if (entry.breakdown && entry.breakdown !== entry.total) body.createDiv({ cls: 'flex-dice-roller-breakdown', text: entry.breakdown });
      const meta = body.createDiv({ cls: 'flex-dice-roller-meta' });
      meta.createSpan({ text: when(entry.at, now) });
      const label = notationLabel(entry, this.plugin.settings.notation);
      if (label !== null) meta.createSpan({ text: ` · ${label}` });
      const source = entry.source;
      if (source) {
        meta.createSpan({ text: ' · ' });
        const link = meta.createEl('a', { text: source.replace(/\.md$/, '').split('/').pop() ?? source, cls: 'flex-dice-roller-source' });
        link.addEventListener('click', (e) => {
          e.preventDefault();
          guard(this.app.workspace.openLinkText(source, '', false));
        });
      }
      const actions = row.createDiv({ cls: 'flex-dice-roller-actions' });
      const again = actions.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': tr('view.again') } });
      setIcon(again, 'rotate-ccw');
      again.addEventListener('click', () => {
        // The notation of the entry, even if the selected notation changed since.
        const notation = entryNotation(entry);
        // The links of its tables start at the note of the entry.
        guard(
          after(this.plugin.rollWith(entry.formula, notation, entry.source || this.plugin.activeSource()), (rolled) => {
            if ('error' in rolled) new Notice(tr('notice.cantRoll', { formula: entry.formula, error: rolled.error }));
            else this.plugin.log(entry.formula, rolled.outcome, notation, entry.source);
          }),
        );
      });
      const edit = actions.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': tr('view.edit') } });
      setIcon(edit, 'pencil');
      edit.addEventListener('click', () => {
        if (!this.input) return;
        this.input.value = historyFormula(entry, this.plugin.settings.notation);
        this.input.focus();
      });
      const copy = actions.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': tr('view.copy') } });
      setIcon(copy, 'copy');
      copy.addEventListener('click', () => {
        guard(navigator.clipboard.writeText(`${entry.formula} → ${entry.breakdown} → ${entry.total}`).then(() => new Notice(tr('notice.copied'))));
      });
    }
  }
}

// ── Settings ─────────────────────────────────────────────────────────────

/** Names and descriptions shared by the declarative tab (1.13+) and the older one. */
const TEXT = {
  notation: { name: tr('setting.notation.name'), desc: tr('setting.notation.desc') },
  diceroller: tr('setting.diceroller'),
  defaultCount: { name: tr('setting.defaultCount.name'), desc: tr('setting.defaultCount.desc') },
  defaultFaces: { name: tr('setting.defaultFaces.name'), desc: tr('setting.defaultFaces.desc') },
  notes: tr('setting.notes'),
  showButton: { name: tr('setting.showButton.name'), desc: tr('setting.showButton.desc') },
  showFormula: { name: tr('setting.showFormula.name'), desc: tr('setting.showFormula.desc') },
  rounding: { name: tr('setting.rounding.name'), desc: tr('setting.rounding.desc') },
  signed: { name: tr('setting.signed.name'), desc: tr('setting.signed.desc') },
  mod: tr('setting.mod'),
  modFormula: { name: tr('setting.modFormula.name'), desc: tr('setting.modFormula.desc') },
  escapeMod: { name: tr('setting.escapeMod.name'), desc: tr('setting.escapeMod.desc') },
  history: tr('setting.history'),
  logNoteRolls: { name: tr('setting.logNoteRolls.name'), desc: tr('setting.logNoteRolls.desc') },
  historySize: { name: tr('setting.historySize.name'), desc: tr('setting.historySize.desc') },
  formulas: tr('setting.formulas'),
  formulasDesc: tr('setting.formulasDesc'),
  addFormula: tr('setting.addFormula'),
  import: { name: tr('setting.import.name'), desc: tr('setting.import.desc') },
};

const NOTATION_OPTIONS: Record<SelectableNotation, string> = { roll20: tr('setting.notation.roll20'), diceroller: tr('setting.notation.diceroller') };

const ROUNDING_OPTIONS: Record<Rounding, string> = { none: tr('setting.rounding.none'), round: tr('setting.rounding.round'), up: tr('setting.rounding.up'), down: tr('setting.rounding.down') };

type ControlKey = 'showButton' | 'showFormula' | 'rounding' | 'signed' | 'modFormula' | 'escapeMod' | 'logNoteRolls' | 'historySize' | 'notation' | 'defaultCount' | 'defaultFaces';

class FlexDiceRollerSettingTab extends PluginSettingTab {
  private plugin: FlexDiceRollerPlugin;
  /** Set once Obsidian has drawn the tab through `display()`, which it does only before 1.13. */
  private drawn = false;

  constructor(app: App, plugin: FlexDiceRollerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  /**
   * The settings, described rather than drawn. Obsidian 1.13 and later
   * renders this itself and indexes it for the settings search. Older
   * versions ignore it and call `display()`.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const s = this.plugin.settings;
    return [
      { ...TEXT.notation, control: { type: 'dropdown', key: 'notation', options: NOTATION_OPTIONS, defaultValue: DEFAULT_SETTINGS.notation } },
      {
        type: 'group',
        heading: TEXT.notes,
        items: [
          { ...TEXT.showButton, control: { type: 'toggle', key: 'showButton', defaultValue: DEFAULT_SETTINGS.showButton } },
          { ...TEXT.showFormula, control: { type: 'toggle', key: 'showFormula', defaultValue: DEFAULT_SETTINGS.showFormula } },
          { ...TEXT.rounding, control: { type: 'dropdown', key: 'rounding', options: ROUNDING_OPTIONS, defaultValue: DEFAULT_SETTINGS.rounding } },
          { ...TEXT.signed, control: { type: 'toggle', key: 'signed', defaultValue: DEFAULT_SETTINGS.signed } },
        ],
      },
      {
        type: 'group',
        heading: TEXT.mod,
        items: [
          { ...TEXT.modFormula, control: { type: 'toggle', key: 'modFormula', defaultValue: DEFAULT_SETTINGS.modFormula } },
          { ...TEXT.escapeMod, control: { type: 'toggle', key: 'escapeMod', defaultValue: DEFAULT_SETTINGS.escapeMod } },
        ],
      },
      {
        type: 'group',
        heading: TEXT.diceroller,
        items: [
          { ...TEXT.defaultCount, control: this.defaultControl('defaultCount') },
          { ...TEXT.defaultFaces, control: this.defaultControl('defaultFaces') },
        ],
      },
      {
        type: 'group',
        heading: TEXT.history,
        items: [
          { ...TEXT.logNoteRolls, control: { type: 'toggle', key: 'logNoteRolls', defaultValue: DEFAULT_SETTINGS.logNoteRolls } },
          {
            ...TEXT.historySize,
            control: {
              type: 'number',
              key: 'historySize',
              min: 0,
              defaultValue: DEFAULT_SETTINGS.historySize,
              validate: (v: number) => (Number.isInteger(v) && v >= 0 ? undefined : tr('setting.historySize.invalid')),
            },
          },
        ],
      },
      {
        type: 'list',
        heading: TEXT.formulas,
        emptyState: TEXT.formulasDesc,
        items: Object.entries(s.formulas).map(([name, formula]) => ({
          name,
          aliases: [formula],
          render: (setting: Setting) => this.formulaRow(setting, name),
        })),
        onDelete: (index: number) => {
          const name = Object.keys(s.formulas)[index];
          if (name !== undefined) delete s.formulas[name];
          this.saveAndRedraw();
        },
        addItem: { name: TEXT.addFormula, action: () => this.addFormula() },
      },
      { ...TEXT.import, action: () => guard(this.importFormulas()) },
    ];
  }

  /** The number field of a default: a whole number from 1 up, and anything else is refused. */
  private defaultControl(key: 'defaultCount' | 'defaultFaces') {
    return { type: 'number' as const, key, min: 1, defaultValue: DEFAULT_SETTINGS[key], validate: (v: number) => (wholeNumber(v) !== null ? undefined : tr('setting.default.invalid')) };
  }

  getControlValue(key: string): unknown {
    return this.plugin.settings[key as ControlKey];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === 'notation') {
      await this.plugin.setNotation(readNotation(value));
      // The saved formulas without a marker are read by the other notation now: mark the ones that no longer work.
      this.redraw();
      return;
    }
    if (key === 'defaultCount' || key === 'defaultFaces') {
      // Text that is not a whole number from 1 up is not saved: the last valid value stays.
      const n = wholeNumber(value);
      if (n === null) return;
      const s = this.plugin.settings;
      await this.plugin.setDefaults(key === 'defaultCount' ? n : s.defaultCount, key === 'defaultFaces' ? n : s.defaultFaces);
      return;
    }
    Object.assign(this.plugin.settings, { [key]: value });
    if (key === 'historySize') this.plugin.history = this.plugin.history.slice(0, this.plugin.settings.historySize);
    await this.plugin.saveSettings();
  }

  /** The pre-1.13 rendering. Obsidian skips it once `getSettingDefinitions()` returns anything. */
  display(): void {
    this.drawn = true;
    this.draw();
  }

  private draw(): void {
    const { containerEl } = this;
    const s = this.plugin.settings;
    containerEl.empty();
    const toggle = (key: 'showButton' | 'showFormula' | 'signed' | 'modFormula' | 'escapeMod' | 'logNoteRolls', text: { name: string; desc: string }) =>
      new Setting(containerEl)
        .setName(text.name)
        .setDesc(text.desc)
        .addToggle((t) => t.setValue(s[key]).onChange((v) => guard(this.setControlValue(key, v))));
    const number = (key: 'historySize' | 'defaultCount' | 'defaultFaces', text: { name: string; desc: string }, min: number) =>
      new Setting(containerEl)
        .setName(text.name)
        .setDesc(text.desc)
        .addText((t) =>
          // Applied when the field is left or Enter is pressed: each change of the defaults rerolls the open notes.
          t.setValue(String(s[key])).inputEl.addEventListener('change', () => {
            const v = t.getValue();
            const n = Number(v);
            if (v.trim() !== '' && Number.isInteger(n) && n >= min) guard(this.setControlValue(key, n));
          }),
        );

    new Setting(containerEl)
      .setName(TEXT.notation.name)
      .setDesc(TEXT.notation.desc)
      .addDropdown((d) => d.addOptions(NOTATION_OPTIONS).setValue(s.notation).onChange((v) => guard(this.setControlValue('notation', v))));

    new Setting(containerEl).setName(TEXT.notes).setHeading();
    toggle('showButton', TEXT.showButton);
    toggle('showFormula', TEXT.showFormula);
    new Setting(containerEl)
      .setName(TEXT.rounding.name)
      .setDesc(TEXT.rounding.desc)
      .addDropdown((d) => d.addOptions(ROUNDING_OPTIONS).setValue(s.rounding).onChange((v) => guard(this.setControlValue('rounding', v))));
    toggle('signed', TEXT.signed);

    new Setting(containerEl).setName(TEXT.mod).setHeading();
    toggle('modFormula', TEXT.modFormula);
    toggle('escapeMod', TEXT.escapeMod);

    new Setting(containerEl).setName(TEXT.diceroller).setHeading();
    number('defaultCount', TEXT.defaultCount, 1);
    number('defaultFaces', TEXT.defaultFaces, 1);

    new Setting(containerEl).setName(TEXT.history).setHeading();
    toggle('logNoteRolls', TEXT.logNoteRolls);
    number('historySize', TEXT.historySize, 0);

    new Setting(containerEl).setName(TEXT.formulas).setHeading();
    containerEl.createEl('p', { cls: 'setting-item-description', text: TEXT.formulasDesc });
    for (const name of Object.keys(s.formulas)) {
      const row = new Setting(containerEl);
      this.formulaRow(row, name);
      row.addExtraButton((b) =>
        b.setIcon('trash-2').onClick(() => {
          delete s.formulas[name];
          this.saveAndRedraw();
        }),
      );
    }
    new Setting(containerEl).addButton((b) => b.setButtonText(TEXT.addFormula).setCta().onClick(() => this.addFormula()));
    new Setting(containerEl)
      .setName(TEXT.import.name)
      .setDesc(TEXT.import.desc)
      .addButton((b) => b.setButtonText(tr('setting.import.button')).onClick(() => guard(this.importFormulas())));
  }

  /** One saved formula: its name, and its formula to edit in place. */
  private formulaRow(row: Setting, name: string): void {
    const s = this.plugin.settings;
    // There is no note here: a name is a saved formula.
    const { known } = this.plugin.names(() => '');
    row.setName(name);
    row.addText((t) => {
      const mark = (v: string) => {
        const ok = formulaProblem(v, s.notation, known, this.plugin.defaults()) === null;
        t.inputEl.toggleClass('flex-dice-roller-invalid', !ok);
        return ok;
      };
      t.setValue(s.formulas[name] ?? '');
      // Opening the tab, or changing the notation, shows the saved formulas that do not work.
      mark(t.getValue());
      t.onChange((v) => {
        if (!mark(v)) return;
        s.formulas[name] = v.trim();
        guard(this.plugin.saveSettings());
      });
    });
  }

  private addFormula(): void {
    new FormulaModal(this.app, this.plugin.settings, this.plugin.names(() => '').known, (name, formula) => {
      this.plugin.settings.formulas[name] = formula;
      this.saveAndRedraw();
    }).open();
  }

  /** Reads the settings of another plugin; a file that is missing or unreadable counts as empty. */
  private async readData(relative: string): Promise<unknown> {
    const path = `${this.app.vault.configDir}/${relative}`;
    try {
      if (await this.app.vault.adapter.exists(path)) return JSON.parse(await this.app.vault.adapter.read(path)) as unknown;
    } catch {
      // Unreadable: nothing to import from it.
    }
    return null;
  }

  private async importFormulas(): Promise<void> {
    const raws: unknown[] = [];
    for (const relative of IMPORT_DATA) raws.push(await this.readData(relative));
    const found = Object.entries(importedFormulas(raws));
    // A default the user changed here is kept.
    const defaults = withImportedDefaults(this.plugin.settings, importedDefaults(raws));
    if (found.length === 0 && !defaults.changed) {
      new Notice(tr('notice.noImport'));
      return;
    }
    for (const [name, formula] of found) this.plugin.settings.formulas[name] = formula;
    if (defaults.changed) await this.plugin.setDefaults(defaults.defaultCount, defaults.defaultFaces);
    this.saveAndRedraw();
    if (found.length > 0) new Notice(tr('notice.imported', { count: found.length }));
    if (defaults.changed) new Notice(tr('notice.importedDefaults', { count: defaults.defaultCount, faces: defaults.defaultFaces }));
  }

  private saveAndRedraw(): void {
    guard(this.plugin.saveSettings());
    this.redraw();
  }

  /** Draws the tab again, in whichever version of the settings screen Obsidian uses. */
  private redraw(): void {
    if (this.drawn) {
      this.draw();
      return;
    }
    // Obsidian 1.13's re-render of the declarative definitions. Looked up
    // rather than called directly, because older versions do not have it.
    const tab = this as unknown as { update?: () => void };
    tab.update?.();
  }
}

/** A formula to review: in a note, or saved under a name. */
type ReviewRow = Finding & { file: TFile | null; name?: string };

/** Lists the formulas that need a look, with their note (a link) or their saved name. */
class ReviewModal extends Modal {
  private rows: ReviewRow[];

  constructor(app: App, rows: ReviewRow[]) {
    super(app);
    this.rows = rows;
  }

  onOpen() {
    this.titleEl.setText(tr('review.title'));
    this.contentEl.addClass('flex-dice-roller-modal');
    const list = this.contentEl.createDiv({ cls: 'flex-dice-roller-review' });
    for (const row of this.rows) {
      const item = list.createDiv({ cls: 'flex-dice-roller-review-item' });
      const file = row.file;
      if (file) {
        const link = item.createEl('a', { text: file.path, cls: 'flex-dice-roller-review-source' });
        link.addEventListener('click', (e) => {
          e.preventDefault();
          guard(this.app.workspace.getLeaf(false).openFile(file));
          this.close();
        });
      } else {
        item.createSpan({ text: tr('review.saved', { name: row.name ?? '' }), cls: 'flex-dice-roller-review-source' });
      }
      item.createEl('code', { text: row.formula });
      const reason = row.result.reason === 'invalid' ? messageText(row.result.error) : tr('review.changed');
      item.createDiv({ text: reason, cls: row.result.reason === 'invalid' ? 'flex-dice-roller-review-reason is-error' : 'flex-dice-roller-review-reason' });
    }
  }

  onClose() {
    this.contentEl.empty();
  }
}

/** Asks for a new saved formula's name and formula. */
class FormulaModal extends Modal {
  private settings: FlexDiceRollerSettings;
  private known: (name: string) => boolean;
  private done: (name: string, formula: string) => void;

  constructor(app: App, settings: FlexDiceRollerSettings, known: (name: string) => boolean, done: (name: string, formula: string) => void) {
    super(app);
    this.settings = settings;
    this.known = known;
    this.done = done;
  }

  onOpen() {
    this.titleEl.setText(TEXT.addFormula);
    let name = '';
    let formula = '';
    const error = this.contentEl.createDiv({ cls: 'flex-dice-roller-status' });
    new Setting(this.contentEl)
      .setName(tr('formula.name'))
      .setDesc(tr('formula.nameDesc'))
      .addText((t) => t.onChange((v) => (name = v.trim())));
    new Setting(this.contentEl)
      .setName(tr('dialog.formula'))
      .setDesc(tr('formula.formulaDesc'))
      .addText((t) => t.onChange((v) => (formula = v.trim())));
    new Setting(this.contentEl).addButton((b) =>
      b
        .setButtonText(tr('formula.add'))
        .setCta()
        .onClick(() => {
          error.addClass('is-error');
          if (!isName(name)) {
            error.setText(tr('formula.badName'));
            return;
          }
          const problem = formulaProblem(formula, this.settings.notation, this.known, defaultsOf(this.settings));
          if (problem !== null) {
            error.setText(problem);
            return;
          }
          this.done(name, formula);
          this.close();
        }),
    );
    this.contentEl.prepend(error);
  }

  onClose() {
    this.contentEl.empty();
  }
}

/** `pen-line`, or `edit-3`, its name in the icon set of Obsidian before 1.7. */
function penIcon(): string {
  return getIcon('pen-line') ? 'pen-line' : 'edit-3';
}
