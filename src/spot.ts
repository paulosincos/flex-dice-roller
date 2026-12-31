/**
 * One roll of a note: what it shows, and everything that can be done with it. The click, the menu, the details and
 * the commands all go through here, so they never do the same thing in two ways. It draws nothing.
 */
import { tryRoll } from 'diceglot';
import type { Highlight, RollPart } from 'diceglot';
import { findLinks, isInlineRoll } from 'diceglot-roll20';
import type FlexDiceRollerPlugin from '../main.ts';
import { firstD20 } from './advantage.ts';
import type { Hold, View } from './board.ts';
import { partsOf } from './engine.ts';
import type { NotationName } from './engine.ts';
import { EditModal } from './edit-modal.ts';
import { EDITABLE, makeEntry } from './history.ts';
import type { HistoryEntry } from './entry.ts';
import { t } from './i18n.ts';
import { coinFlag, coinText, hasWords, isOneCoin } from './coin.ts';
import type { Faces } from './coin.ts';
import { placeKey } from './note-codes.ts';
import { flagProblem } from './roll-code.ts';
import type { RollCode } from './roll-code.ts';
import { showsAverage, shownBy, writtenResult } from './shown.ts';
import type { Shown as ShownParts } from './shown.ts';
import { keepsResult, keptText, readKept, withKept } from './keep.ts';
import { flagFor } from './notation.ts';
import { placeText } from './pick.ts';
import { readTarget } from './table-code.ts';
import type { TableCode } from './table-code.ts';
import { Turn, after, pickAlone } from './tables.ts';
import type { Maybe } from './tables.ts';
import { formulaText, inBoxes, resultText, rollData, tableData, writtenText } from './text.ts';
import type { RollData } from './text.ts';
import { changedIcon, guard, penIcon, say } from './ui.ts';
import type { Edit } from './undo.ts';
import type { Thrown } from './dice/thrown.ts';

/** Gives what goes in the place of a code. `around` is the text of its line, before and after it. */
export type Make = (raw: string, inTable: boolean, around: { before: string; after: string }) => string;

/** Puts what `make` gives in the place of a code as it is written (`raw`), and gives what takes it back; null if the code is gone. */
export type Write = (make: Make) => Promise<Edit[] | null>;

/** A note by its path. The file of Obsidian is one, and it has the new path as soon as the note has another name. */
export interface NoteAt {
  readonly path: string;
}

/** Where a roll is. */
export interface RollPlace {
  /** The note, where its links start and its history belongs. It changes with the name of the note. */
  readonly path: string;
  /** The code, without the result it keeps. */
  code: string;
  /** How many places with the same code come before it. */
  nth: number;
  /** The result kept in the note, as text. */
  kept: string | null;
  /** Gives the whole note: a name of the formula can be one of its fields. */
  text: () => string;
  /** Takes the place of the code as the note is now, to write in it later: the note can change while the dice are in the air. */
  hold?: () => Write;
  /** Puts the cursor in the formula, where the note is being edited. */
  edit?: () => void;
  /** It is a line of a `dice` block: its name, or null when it has none. The code is the whole line. */
  line?: { name: string | null };
}

/** What a roll shows; kept so redrawing a note does not reroll it. */
export interface Shown {
  /** Null before the first click, and for a kept text that cannot be read (`raw`). */
  data: RollData | null;
  highlight: Highlight;
  notation: NotationName | null;
  /** The faces that it asked for its coins; null for the ones of the settings. */
  coin: Faces | null;
  parts: RollPart[] | null;
  /** The id of its entry in the history. */
  entry: string | null;
  /** The text kept in the note while this is the result. */
  kept: string | null;
  raw?: string;
  /** It is not a result of the formula in the note: its dice were edited, or another formula was rolled once. */
  changed?: 'edited' | 'once';
  /** Its dice crossed the window: the icon already turned, at the click. */
  flown?: boolean;
  /** Gives the dice to throw for it. Only a click asks, so an open note works out nothing. `always`: also when this window has no 3D dice. */
  thrown?: (always?: boolean) => Thrown[] | null;
}

export interface Action {
  id: string;
  title: string;
  icon: string;
  /** Actions of one group stay together. */
  group: 'roll' | 'result' | 'note';
  run: () => void;
}

/** How a roll is made: as the note says, or once in another way. */
export interface Once {
  average?: boolean;
  formula?: string;
  notation?: NotationName;
  /** Null for the faces of the settings; the ones of the note when left out. */
  coin?: Faces | null;
  /** The players see it too, on the second screen. */
  screen?: boolean;
}

const NOTHING = { highlight: null, notation: null, coin: null, parts: null, entry: null } as const;

/** What a line of a block is called in the keys. */
export const lineCode = (text: string): string => `\u0001${text}`;

export class Spot {
  private readonly turn = new Turn();
  private readonly plugin: FlexDiceRollerPlugin;
  readonly place: RollPlace;
  readonly inline: RollCode;
  /** The table that a table roller (`dice: [[Arms^id]]`) reads; null for a formula. */
  readonly table: TableCode | null;
  /** The formula as it is shown: a table roller shows its link. */
  readonly formula: string;

  constructor(plugin: FlexDiceRollerPlugin, place: RollPlace, inline: RollCode, table: TableCode | null) {
    this.plugin = plugin;
    this.place = place;
    this.inline = inline;
    this.table = table;
    this.formula = inline.formula;
  }

  /** What tells its place from the others. The note can get another name while the roll is drawn, so it is made at each time. */
  get key(): string {
    const { path, code, nth, line } = this.place;
    // A line of a block is not the inline code with the same text.
    return placeKey(path, line ? lineCode(code) : code, nth);
  }

  // ── What it shows ──────────────────────────────────────────────────────

  get state(): Shown | undefined {
    return this.plugin.rolls.state(this.key);
  }

  /** What it shows, by its flags or else by the settings. */
  options(): ShownParts {
    return shownBy(this.inline, this.plugin.display());
  }

  get mod(): boolean {
    return this.inline.kind === 'write';
  }

  /** Is a click to be kept in the note (`dice+:`)? */
  get keeps(): boolean {
    return keepsResult(this.place.code) && this.place.hold !== undefined;
  }

  /** Shows the result in `view` until the function it gives is called. */
  open(view: View<Shown>): () => void {
    return this.plugin.rolls.open(this.key, view, () => this.first(), (state) => state.kept === this.place.kept);
  }

  /** What shows when the note opens. No die is rolled before a click: only what the note keeps, or an average, has a result. */
  private first(): Maybe<Shown | { error: string }> {
    const { inline, place, plugin, table } = this;
    if (place.kept !== null) return this.restored(place.kept);
    const checked = table ? null : plugin.checkInline(inline, place.text);
    if (checked && 'error' in checked) return { error: checked.error };
    return inline.average && !inline.waits ? this.make({ average: true }) : { ...NOTHING, data: null, kept: null };
  }

  /** A roll for when the whole note rolls. */
  renewed(): Maybe<Shown | { error: string }> {
    return this.make({});
  }

  /** The result kept in the note: with its colors and its dice when the history has it, or else what its text says. */
  private restored(kept: string): Shown {
    const { path } = this.place;
    const options = this.options();
    for (const entry of this.plugin.history) {
      if (entry.source !== path || !entry.roll || entry.undone) continue;
      const data: RollData = { formula: entry.formula, ...entry.roll };
      if (data.formula !== this.formula && !kept.startsWith(data.formula)) continue;
      if (![true, false].some((arrow) => keptText(data, this.formula, options, arrow) === kept)) continue;
      const [line] = data.lines;
      const changed = entry.from ? 'edited' : this.changed(data.formula);
      return { data, highlight: data.lines.length === 1 ? line.highlight : null, notation: entry.notation ?? null, coin: entry.coin ?? null, parts: entry.parts ?? null, entry: entry.id, kept, changed };
    }
    const data = readKept(kept, this.formula, (text) => 'ok' in this.plugin.checkInline({ ...this.inline, formula: text }, this.place.text));
    return { ...NOTHING, data, kept, ...(data ? { changed: this.changed(data.formula) } : { raw: kept }) };
  }

  /** Says if what was rolled is not what the note has. */
  private changed(formula: string, notation?: NotationName): Shown['changed'] {
    return formula !== this.formula || (notation !== undefined && notation !== this.notation()) ? 'once' : undefined;
  }

  private notation(): NotationName {
    return this.plugin.inlineNotation(this.inline, this.place.text);
  }

  private make(once: Once): Maybe<Shown | { error: string }> {
    const { path, text } = this.place;
    const { table, state } = this;
    // The note may not have been drawn again since the last result was written into it.
    const kept = state ? state.kept : this.place.kept;
    if (table) {
      const read = pickAlone(table, path, this.plugin.vaultHost(), Math.random, this.plugin.defaults(), this.formula);
      return after(read, (rows) => ('error' in rows ? rows : { ...NOTHING, data: tableData(this.formula, rows), kept }));
    }
    const formula = once.formula ?? this.formula;
    const roll = { ...this.inline, formula, ...(once.notation ? { notation: null } : {}), ...(once.coin === undefined ? {} : { coin: once.coin }) };
    return after(this.plugin.rollInline(roll, text, once.average ?? false, path, once.notation), (rolled): Shown | { error: string } => {
      if ('error' in rolled) return rolled;
      const { outcome, notation, coin } = rolled;
      const data = rollData(formula, outcome, this.plugin.coin(coin));
      return { data, highlight: data.lines[0]?.coin ? null : outcome.highlight, notation, coin, parts: partsOf(outcome, notation, this.plugin.defaults()), entry: null, kept, changed: this.changed(formula, once.notation), thrown: this.plugin.throwerOf(outcome, notation, null, coin) };
    });
  }

  /** The formula as it is shown, of a result or before there is one. A coin says which one it is from the start, and also when its result was read from the note. */
  formulaOf(data: RollData | null = null): string {
    if (data && (data.formula !== this.formula || data.average || data.lines[0]?.coin)) return formulaText(data);
    const coin = this.plugin.coin(this.inline.coin);
    return !this.table && isOneCoin(this.formula) && hasWords(coin) ? coinText(this.formula, coin, t('dialog.coin')) : this.formula;
  }

  /** Why the result that shows is not one of the formula in the note; null when it is one. */
  get why(): string | null {
    const changed = this.state?.changed;
    return changed ? t(`changed.${changed}`, { formula: this.formulaOf() }) : null;
  }

  // ── What can be done ───────────────────────────────────────────────────

  /** A click, with Alt or without. */
  click(alt = false): void {
    if (this.plugin.tray.skip(this.key)) return;
    // What it writes is a roll, unless the note asks for the average.
    if (this.mod) {
      this.roll();
      return;
    }
    // A formula that has no average is an error, and a click does not change that.
    const { state } = this;
    const shown = state !== undefined && (state.data !== null || state.raw !== undefined);
    this.roll({ average: !this.table && showsAverage(this.inline, alt, shown) });
  }

  roll(once: Once = {}): void {
    if (this.mod) {
      this.writeMod(once);
      return;
    }
    this.show(() => this.make(once), once.formula ?? this.formula, undefined, undefined, once.screen);
  }

  /** Can the players see it? Not a row of a table, an average, or what is written in the note. */
  get forScreen(): boolean {
    return !this.table && !this.mod && !this.inline.average && flagProblem(this.inline) === null && this.plugin.screen.there;
  }

  /** A new result: what `work` gives shows, goes to the history and, for a `dice+:`, into the note. `first` gives the roll it was edited from. */
  private show(work: () => Maybe<Shown | { error: string }>, formula: string, first: () => HistoryEntry['from'] = () => undefined, hold?: Hold<Shown>, screen = false): void {
    const write = this.keeps ? this.place.hold?.() : undefined;
    if (!hold) this.plugin.tray.land();
    this.plugin.rolls.roll(this.key, work, (rolled) => {
      if ('error' in rolled) {
        say(t('notice.cantRoll', { formula, error: rolled.error }));
        return;
      }
      const { data } = rolled;
      if (!data) return;
      if (data.warning) this.plugin.warnTable(this.place.path, data.warning);
      this.plugin.rolled(rolled);
      if (!hold) this.plugin.announce(data, this.inline.label);
      // An average is not a roll, so it stays out of the history and of the note.
      if (data.average) return;
      rolled.entry = this.log(data, rolled, first());
      if (write) guard(this.keep(rolled, data, write));
    }, hold ?? ((rolled, then) => {
      const dice = rolled.thrown?.() ?? null;
      rolled.flown = dice !== null;
      // The players see dice of their own, and this window does what it does in any roll.
      if (screen && rolled.data) void this.plugin.screen.show({ label: this.inline.label, roll: rolled.data, dice: rolled.thrown?.(true) ?? null });
      this.plugin.throwDice(dice, this.key, then);
    }));
  }

  /** Shows a result that was made with others: `hold` throws the dice of all of them, and tells a screen reader. */
  showWith(rolled: Shown | { error: string }, hold: Hold<Shown>): void {
    this.show(() => rolled, this.formula, undefined, hold);
  }

  private log(data: RollData, { notation, parts, coin }: Pick<Shown, 'notation' | 'parts' | 'coin'>, from?: HistoryEntry['from'], at = Date.now()): string | null {
    const { path } = this.place;
    const keep = this.plugin.settings.logNoteRolls;
    const entry = this.plugin.record(makeEntry(data, { label: this.inline.label ?? undefined, coin: coin ?? undefined, notation: notation ?? undefined, source: path, table: this.table ? true : undefined, from }, parts, at), keep);
    return keep ? entry.id : null;
  }

  /** Writes the result of a `dice+:` into its code. */
  private async keep(state: Shown, data: RollData, write: Write): Promise<void> {
    // A code has one line.
    if (inBoxes(data)) {
      say(t('pick.notKept'));
      return;
    }
    const kept = keptText(data, this.formula, this.options());
    const before = state.kept;
    // The note draws the code again as soon as it changes, and looks for the result that has this text.
    state.kept = kept;
    const edits = await write((raw, inTable) => withKept(raw, kept, inTable));
    if (edits) {
      this.plugin.undoNotice(t('notice.written'), this.place.path, edits, [state.entry]);
      return;
    }
    state.kept = before;
    say(t('notice.noteChanged'));
  }

  /** A `dice-mod:` rolls and puts the result in the place of its code. */
  private writeMod(once: Once): void {
    const id = this.turn.next();
    const { place, plugin } = this;
    const write = place.hold?.();
    if (!write) {
      say(t('notice.noPlace'));
      return;
    }
    guard(
      after(this.make({ average: this.inline.average, ...once }), (rolled) => (!this.turn.isCurrent(id) ? null : plugin.fly('error' in rolled ? null : (rolled.thrown?.() ?? null), this.key, async () => {
        // The dice may land after the note is closed, and it is written there too.
        if ('error' in rolled) {
          say(t('notice.cantRoll', { formula: once.formula ?? this.formula, error: rolled.error }));
          return;
        }
        if (!rolled.data) return;
        const { data } = rolled;
        const { make, refused } = this.written(data);
        const edits = await write(make);
        if (refused()) return;
        if (!edits) {
          // The code is gone, and the person saw the dice.
          if (!data.average) this.log(data, rolled);
          say(t('notice.noteChanged'));
          return;
        }
        // The editor can give the element of this code to the next equal one, and nothing would close them.
        if (plugin.notes.details.isOpen(this.key)) plugin.notes.details.close();
        plugin.announce(data, this.inline.label);
        plugin.undoNotice(t('notice.written'), place.path, edits, [data.average ? null : this.log(data, rolled)]);
      }))),
    );
  }

  /** The place is gone: a roll that still waits for its tables is not written. */
  stop(): void {
    this.turn.stop();
  }

  /** Goes back to the result before, in the note too when it is kept there. */
  async undo(): Promise<void> {
    // A roll whose dice are in the air ends first, and is the one that is taken back.
    this.plugin.tray.skip(this.key);
    const undone = this.plugin.rolls.undo(this.key);
    const now = this.state;
    if (!undone || !now) return;
    if (undone.entry) this.plugin.undone([undone.entry]);
    if (undone.kept === now.kept) return;
    if (!(await this.place.hold?.()((raw, inTable) => withKept(raw, now.kept, inTable)))) say(t('notice.noteChanged'));
  }

  /** Opens the editor of the result that shows, or says why it cannot be edited. The formula in the note does not change. */
  editRoll(): void {
    const { state, plugin, place } = this;
    if (!state?.data) return;
    const { data, parts, notation } = state;
    if (!parts || !notation) {
      say(this.table ? t('edit.noTable') : data.average ? t('edit.noAverage') : notation === null ? t('edit.notInHistory') : t('edit.notKept', { count: EDITABLE }));
      return;
    }
    new EditModal(plugin, { formula: data.formula, notation, parts, source: place.path, text: place.text }, ({ formula, outcome, before }) => {
      const { coin } = state;
      const made = rollData(formula, outcome, plugin.coin(coin));
      const shown: Shown = { data: made, highlight: made.lines[0]?.coin ? null : outcome.highlight, notation, coin, parts: partsOf(outcome, notation, plugin.defaults()), entry: null, kept: this.state?.kept ?? null, changed: 'edited', thrown: plugin.throwerOf(outcome, notation, before, coin) };
      this.show(() => shown, formula, () => {
        // A roll of the command that rolls the whole note is not in the history, and it goes there before the one that came from it.
        state.entry ??= this.log(data, state, undefined, Date.now() - 1);
        return state.entry ? { id: state.entry, text: resultText(data, this.options()) } : undefined;
      });
    }).open();
  }

  copy(): void {
    const data = this.state?.data;
    if (!data) return;
    const { rounding, signed } = this.options();
    const text = writtenText(data, { rounding, signed, formula: true, dice: true, escape: false });
    guard(navigator.clipboard.writeText(text).then(() => say(t('notice.copied'))));
  }

  /** What `dice-mod:` writes. A text of several lines does not fit in the cell of a table, where the code stays, and a notice says so. */
  private written(data: RollData): { make: Make; refused: () => boolean } {
    let no = false;
    const make: Make = (raw, inTable, { before, after }) => {
      const text = writtenResult(this.inline, data, this.plugin.modOptions());
      if (!inBoxes(data)) return text;
      if (!inTable) return placeText(text, before, after);
      no = true;
      say(t('pick.noCell'));
      return raw;
    };
    return { make, refused: () => no };
  }

  /** Puts the result that shows in the place of the code, as `dice-mod:` does. */
  private async replace(data: RollData): Promise<void> {
    const { make, refused } = this.written(data);
    const edits = await this.place.hold?.()(make);
    if (refused()) return;
    if (edits) this.plugin.undoNotice(t('notice.written'), this.place.path, edits, []);
    else say(t('notice.noteChanged'));
  }

  /** The tables of the formula, as links of Obsidian. */
  tables(): string[] {
    const link = (note: string, section: TableCode['section']) => note + (section ? `#${section.kind === 'block' ? '^' : ''}${section.name}` : '');
    // What was picked says where it is, and a tag alone has no place.
    const picked = this.table ? (this.state?.data?.lines ?? []).flatMap((line) => (line.from === undefined ? [] : [line.from])) : [];
    if (picked.length > 0) return [...new Set(picked)].slice(0, 5);
    if (this.table) return this.table.tag === undefined ? [link(this.table.note, this.table.section)] : [];
    const out: string[] = [];
    for (const { start, end } of findLinks(this.formula)) {
      const inside = this.formula.slice(start + 2, end - 2);
      const [name] = inside.split('|');
      const target = isInlineRoll(inside) ? null : readTarget(name);
      if (target) out.push(link(target.note, target.section));
    }
    return [...new Set(out)];
  }

  openTable(link: string, newLeaf: boolean | 'tab' | 'split' | 'window' = false): void {
    guard(this.plugin.app.workspace.openLinkText(link, this.place.path, newLeaf));
  }

  /** The average the formula has, if it has one. */
  private hasAverage(): boolean {
    if (this.table || flagProblem(this.inline) !== null) return false;
    return tryRoll(this.formula, this.plugin.rollOptions(this.place.text, true, this.notation())).ok;
  }

  /** What the roll can do now, in the order of a phone. `again`: a click does not roll, so there is an action for it. */
  actions(again: boolean): Action[] {
    const { plugin, place, state, formula, mod } = this;
    const data = state?.data ?? null;
    const out: Action[] = [];
    const add = (id: string, group: Action['group'], icon: string, title: string, run: () => void) => out.push({ id, group, icon, title, run });
    if (mod) add('again', 'roll', penIcon(), t('menu.write'), () => this.roll());
    else if (again) add('again', 'roll', 'dices', t(data ? 'view.again' : 'dialog.roll'), () => this.click());
    const reads = this.notation();
    const die = this.table ? null : firstD20(formula, reads);
    if (die) {
      // The basic notation keeps no die, and the Roll20 one reads the rest of it in the same way.
      const roll = (to: Parameters<typeof die.with>[0]) => () => this.roll({ formula: die.with(to), notation: reads === 'basic' ? 'roll20' : undefined });
      if (die.has !== 'advantage') add('advantage', 'roll', 'chevrons-up', t('menu.advantage'), roll('advantage'));
      if (die.has !== 'disadvantage') add('disadvantage', 'roll', 'chevrons-down', t('menu.disadvantage'), roll('disadvantage'));
      if (die.has) add('plain', 'roll', 'dice-5', t('menu.plain'), roll(null));
    }
    const before = mod ? undefined : plugin.rolls.before(this.key);
    if (before) {
      const text = before.data ? resultText(before.data, this.options()) : before.raw;
      add('undo', 'result', 'undo-2', text ? t('menu.undoTo', { result: text.length > 30 ? `${text.slice(0, 29)}…` : text }) : t('notice.undo'), () => guard(this.undo()));
    }
    if (data) add('copy', 'result', 'copy', t('view.copy'), () => this.copy());
    if (data && !mod) add('edit-roll', 'result', changedIcon(), t('edit.title'), () => this.editRoll());
    if (this.forScreen) add('screen', 'roll', 'monitor', t('menu.screen'), () => this.roll({ screen: true }));
    if (!this.table && flagProblem(this.inline) === null) {
      add('change', 'roll', 'sliders-horizontal', t('menu.change'), () => plugin.changeOnce(formula + flagFor(reads, plugin.settings.notation) + (this.inline.coin ? coinFlag(this.inline.coin) : ''), this.forScreen, (once) => this.roll(once)));
    }
    if (!mod && this.hasAverage()) add('average', 'roll', 'equal-approximately', t('menu.average'), () => this.roll({ average: true }));
    if (data && place.hold) add('replace', 'note', 'replace', t('menu.replace'), () => guard(this.replace(data)));
    if (place.edit) add('edit', 'note', penIcon(), t('menu.edit'), place.edit);
    const entry = state?.entry;
    if (entry && plugin.history.some((e) => e.id === entry)) add('history', 'note', 'history', t('menu.history'), () => guard(plugin.openHistory(entry)));
    const other = this.table !== null && (this.table.want !== undefined || data?.lines.some((line) => line.from !== undefined) === true);
    for (const link of this.tables()) add(`table-${link}`, 'note', other ? 'file-text' : 'table', t(other ? 'menu.open' : 'menu.table', { name: link.replace(/^#\^?/, '').replace(/#\^[\w-]+$/, '') || t('pick.here') }), () => this.openTable(link));
    return out;
  }
}

