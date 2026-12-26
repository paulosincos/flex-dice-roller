import {
  Component,
  Keymap,
  Editor,
  MarkdownRenderer,
  MarkdownView,
  Platform,
  Plugin,
  TFile,
  debounce,
  getAllTags,
  requireApiVersion,
} from 'obsidian';
import type { Pos, WorkspaceLeaf } from 'obsidian';
import { t as tr } from './src/i18n.ts';
import type { Extension } from '@codemirror/state';

import { check as checkFormula, tryRoll } from 'diceglot';
import type { DiceMessage, DicerollerDefaults, Outcome, RollOptions, RollPart, TryRollResult } from 'diceglot';
import { notationChoice, partsOf } from './src/engine.ts';
import type { NotationName } from './src/engine.ts';
import { Board } from './src/board.ts';
import { Notes } from './src/notes.ts';
import type { Once, Shown } from './src/spot.ts';
import { readTemplate, readTemplates } from './src/templates.ts';
import { asksLess, guard, iconPath, linkOf, readFlag, report, say, writeFlag } from './src/ui.ts';
import { escapeInTable, inTable, insertRollCode, readNotation, readingNotation, splitFormula } from './src/notation.ts';
import type { SelectableNotation } from './src/notation.ts';
import { codesOf, noteKeys } from './src/note-codes.ts';
import { numbersOf } from './src/note-numbers.ts';
import { flagProblem, readRollCode } from './src/roll-code.ts';
import type { RollCode } from './src/roll-code.ts';
import { writtenResult } from './src/shown.ts';
import type { Shown as ShownParts } from './src/shown.ts';
import { splitKept } from './src/keep.ts';
import type { DrawMarkdown, DrawOptions } from './src/draw.ts';
import { HistoryStore, mergeHistories } from './src/store.ts';
import { inBoxes, rollData, tableData, writtenText } from './src/text.ts';
import type { RollData } from './src/text.ts';
import { applyChanges, editsOf, undoChanges } from './src/undo.ts';
import type { Change, Edit } from './src/undo.ts';
import { checkText, symbolText } from './src/messages.ts';
import { placeText } from './src/pick.ts';
import type { NoteParts } from './src/pick.ts';
import { reviewNote, reviewSaved } from './src/review.ts';
import { readTableCode } from './src/table-code.ts';
import { after, all, loadSource, pickAlone, rollWithTables } from './src/tables.ts';
import type { Maybe, PickHost, Settled, TableHost } from './src/tables.ts';
import { DEFAULT_COUNT, DEFAULT_FACES, defaultsOf, readDefault } from './src/defaults.ts';
import { followNote, readEntries } from './src/entries.ts';
import { EDITABLE, entryNotation, entryText, entryTotal, isPinned, makeEntry, markEdited, markUndone, onlyTexts, pickKnown, putBack, setPinned } from './src/history.ts';
import type { EntryFacts } from './src/history.ts';
import type { HistoryEntry } from './src/entry.ts';
import { RollModal } from './src/dialog.ts';
import { commandsOf } from './src/commands.ts';
import { endOf, newRoll } from './src/insert.ts';
import { liveRolls } from './src/live.ts';
import { EditModal } from './src/edit-modal.ts';
import { REDISTRIBUTE } from './src/edit.ts';
import type { SavedFormula } from './src/formulas.ts';
import { Logbook } from './src/logbook.ts';
import type { Coin, Faces } from './src/coin.ts';
import { symbolFaces } from './src/dice/symbols.ts';
import { readRules } from './src/dice/rules.ts';
import type { Chosen } from './src/dice/rules.ts';
import { thrownOf } from './src/dice/thrown.ts';
import type { Before, Thrown } from './src/dice/thrown.ts';
import { MAX_THROWN } from './src/dice/thrown.ts';
import { Tray } from './src/dice/tray.ts';
import { eventOf, makeApi } from './src/api.ts';
import { Outside } from './src/outside.ts';
import { SecondScreen } from './src/second-screen.ts';
import { StandIn } from './src/stand-in.ts';
import { HistoryView, VIEW_TYPE } from './src/panel.ts';
import { ReviewModal } from './src/review-modal.ts';
import type { Reviewing } from './src/review-modal.ts';
import { cameFrom } from './src/came-from.ts';
import type { Roller } from './src/roller.ts';
import { CLICK_OPTIONS, COIN_WORDS, DEFAULT_SETTINGS, DICE_OPTIONS, LOOK_OPTIONS, readScreenTime } from './src/settings.ts';
import type { FlexDiceRollerSettings } from './src/settings.ts';
import { FlexDiceRollerSettingTab } from './src/settings-tab.ts';

interface StoredData extends Partial<FlexDiceRollerSettings> {
  history?: unknown;
}

/** A `dice-mod:` code of a note, and what it gave. */
interface FoundMod {
  from: number;
  to: number;
  roll: RollCode;
}
type ModResult = { error: string } | { data: RollData; notation: null } | { data: RollData; outcome: Outcome; notation: NotationName; coin: Faces | null };

/** How long the button that takes a written text back is there, in milliseconds. */
const UNDO_TIME = 10_000;
/** Where a device remembers that another plugin has the `dice` block. */
const BLOCK_TOLD = 'flex-dice-roller-block-told';

/** Where this device remembers that the long press was told about. It is not a setting, because settings may be synced. */
const TOUCH_TOLD = 'flex-dice-roller-touch-told';

/** The name of what this device remembers about the saved formulas. */
const FOLDED = 'flex-dice-roller-saved-folded';
/** Was the animation of the 3D dice too slow on this device? `false` when a person wants them anyway. */
const STOPPED = 'flex-dice-roller-dice-stopped';
/** Are the 3D dice thrown on this device also when the system asks for less motion? */
const ANYWAY = 'flex-dice-roller-dice-anyway';
/** Fewer pictures in a second than this do not look like dice that move. */
const SLOW = 12;

/** How long a new card of the history shows that it is new, in milliseconds. It is in `styles.css` too. */
const ENTERING = 1200;

/** How often the plugins that are on are looked at, in milliseconds. */
const LOOK_EVERY = 3000;

const hasOwn = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key) as boolean;

/** An inline roll, rolled: the outcome and the notation that read it, or why it could not be. */
type Rolled = { outcome: Outcome; notation: NotationName; coin: Faces | null } | { error: string };

/** A roll typed in the dialog or the history: the formula without its marker, and the notation that read it. */
export type Typed = { outcome: Outcome; formula: string; notation: NotationName; coin: Faces | null } | { error: string };

export default class FlexDiceRollerPlugin extends Plugin {
  settings: FlexDiceRollerSettings = { ...DEFAULT_SETTINGS, formulas: {} };
  /** The rolls made, newest first, in a file of their own. */
  readonly store = this.openStore();
  /** The results the notes show, by `placeKey`, shared by every panel that shows the same note. */
  readonly rolls = new Board<Shown>();
  readonly notes = new Notes(this);
  /** The note where the rolls are also written. */
  readonly logbook = new Logbook(this);
  /** The rollers that are open, in the panels and in the dialog, which show the saved formulas. */
  readonly rollers = new Set<Roller>();
  private folded: boolean | null = null;
  private stopped: boolean | null = null;
  private anyway: boolean | null = null;
  /** When each of the last rolls entered the history, by the id of its entry: its card shows it. */
  private readonly entered = new Map<string, number>();
  /** How many throws in a row were too slow. */
  private slow = 0;
  private telling = 0;
  /** Did this vault have no settings of this plugin yet? */
  private fresh = false;
  /** The text of the settings in the file, as it was last read or written here. */
  private inFile = '';
  /** How many times the settings were saved, and how many of them are still being written. */
  private saves = 0;
  private saving = 0;
  /** The dice on the screen. */
  readonly tray = new Tray();
  /** The window of the players. */
  readonly screen = new SecondScreen(this);
  private readonly standIn = new StandIn(this);
  /** The roll that was clicked: its dice do not land over it. */
  near: { el: HTMLElement; key: string | HTMLElement } | null = null;
  /** The last roll of this window that is not an average, also when the history is off. */
  private last: HistoryEntry | null = null;
  /** Set when the plugin unloads: what was still on its way is dropped, and nothing more is saved. */
  private unloaded = false;
  /** What the editor of Obsidian has from this plugin. It keeps this list, so a change of the settings puts another extension in it. */
  private readonly inEditor: Extension[] = [];
  /** The warnings of tables that were already told, so each one is told once. */
  private warned = new Set<string>();
  /** What a screen reader reads out when its text changes. */
  private speaker: HTMLElement | null = null;

  async onload() {
    await this.loadAll();
    const speaker = activeDocument.body.createDiv({ cls: 'flex-dice-roller-speaker', attr: { 'aria-live': 'polite' } });
    this.speaker = speaker;
    this.register(() => speaker.remove());

    this.addSettingTab(new FlexDiceRollerSettingTab(this));
    this.registerView(VIEW_TYPE, (leaf) => new HistoryView(leaf, this));
    this.registerMarkdownPostProcessor((el, ctx) => this.notes.process(el, ctx));
    this.inEditor.push(liveRolls(this.notes));
    this.registerEditorExtension(this.inEditor);
    this.registerBlock();
    this.addRibbonIcon('dices', tr('command.openHistory'), () => guard(this.openHistory()));

    for (const command of commandsOf(this)) this.addCommand(command);

    const { vault } = this.app;
    this.registerEvent(vault.on('delete', ({ path }) => this.rolls.forget(noteKeys(path))));
    this.registerEvent(vault.on('rename', ({ path }, before) => this.follow(before, path)));
    // Another device may have rolled while this window was not in use.
    this.registerDomEvent(window, 'focus', () => guard(this.store.refresh()));
    this.registerIntegrations();
    if (this.fresh) this.app.workspace.onLayoutReady(() => guard(this.askToCheck()));
  }

  /**
   * In a vault that had Dice Roller or Dice Rolls, asks once if the notes are to be checked. Only the folders of the
   * plugins are looked at: no note is read before the answer. Closing the notice is a no.
   */
  private async askToCheck(): Promise<void> {
    const plugin = await cameFrom(this.app.vault);
    if (plugin === null || this.unloaded) return;
    const text = createFragment();
    text.createDiv({ text: tr('notice.cameFrom', { plugin }) });
    const buttons = text.createDiv({ cls: 'flex-dice-roller-answers' });
    const yes = buttons.createEl('button', { cls: 'mod-cta', text: tr('notice.cameFrom.check'), attr: { type: 'button' } });
    buttons.createEl('button', { text: tr('notice.cameFrom.later'), attr: { type: 'button' } });
    // It stays until it is answered.
    const notice = say(text, 0);
    this.register(() => notice.hide());
    yes.closest<HTMLElement>('.notice')?.addEventListener('click', (e) => {
      notice.hide();
      // The file of the settings is what tells that it was asked, on every device of the vault.
      guard(this.saveSettings());
      if (e.target === yes) new ReviewModal(this.app, (list) => this.reviewRolls(list)).open();
    }, { once: true });
  }

  /** What other plugins use of this one, and what this one uses of them. */
  private registerIntegrations(): void {
    const { workspace } = this.app;
    const page = window as { FlexDiceRoller?: unknown };
    const api = makeApi(this);
    page.FlexDiceRoller = api;
    this.register(() => {
      if (page.FlexDiceRoller === api) delete page.FlexDiceRoller;
      this.standIn.leave();
      this.screen.stop();
    });
    // Nobody tells when a plugin is turned on or off.
    this.registerInterval(window.setInterval(() => this.lookAround(), LOOK_EVERY));
    workspace.onLayoutReady(() => {
      if (this.unloaded) return;
      this.lookAround();
      workspace.trigger('flex-dice-roller:loaded', api);
    });
  }

  /** Looks at which plugins are on, and does what depends on them. */
  lookAround(): void {
    this.standIn.check();
    for (const roller of this.rollers) roller.checkScreen();
  }

  /** The errors of an integration: each one is a notice, and after some in a row its setting goes off. */
  outside(key: 'playerScreen' | 'standIn'): Outside {
    const name = tr(`setting.${key}.name`);
    const set = (on: boolean) => {
      this.settings[key] = on;
      guard(this.saveSettings());
      this.lookAround();
    };
    return new Outside({
      on: () => this.settings[key],
      failed: (error) => {
        report(error);
        say(tr('notice.outsideFailed', { name }));
      },
      turnOff: (error) => {
        report(error);
        set(false);
        const text = createFragment();
        text.appendText(`${tr('notice.outsideOff', { name })} `);
        const button = text.createEl('button', { cls: 'flex-dice-roller-undo', text: tr('notice.turnOn'), attr: { type: 'button' } });
        // It stays until it is closed.
        const notice = say(text, 0);
        button.addEventListener('click', (e) => {
          e.stopPropagation();
          notice.hide();
          set(true);
        });
      },
    });
  }

  /** The `dice` block. When another plugin already has it, it stays with it, and a notice says so once on each device. */
  private registerBlock(): void {
    try {
      this.registerMarkdownCodeBlockProcessor('dice', (source, el, ctx) => this.notes.block(source, el, ctx));
    } catch {
      if (readFlag(this.app, BLOCK_TOLD)) return;
      writeFlag(this.app, BLOCK_TOLD, true);
      say(tr('notice.blockTaken'), 10_000);
    }
  }

  onunload() {
    // First, so a result whose dice are in the air is not lost.
    this.tray.stop();
    window.clearTimeout(this.telling);
    this.unloaded = true;
    this.notes.details.close();
    this.rolls.stop();
  }

  // ── Data ───────────────────────────────────────────────────────────────

  async loadSettings() {
    return this.takeSettings(await this.loadData());
  }

  /** Puts what was in the file in the place of the settings, and gives the history that was with them. */
  private takeSettings(data: unknown) {
    this.inFile = JSON.stringify(data);
    const stored = (data ?? {}) as StoredData;
    // Only the settings that exist: one an older version saved (the faces of `3d`) is ignored and not written back.
    const { history, ...rest } = pickKnown(stored, { ...DEFAULT_SETTINGS, history: undefined });
    // Up to 0.2.0 one setting was for the formula and the dice.
    if (rest.showRolls === undefined && rest.showFormula !== undefined) rest.showRolls = rest.showFormula;
    if (rest.modRolls === undefined && rest.modFormula !== undefined) rest.modRolls = rest.modFormula;
    this.settings = { ...DEFAULT_SETTINGS, ...rest, formulas: onlyTexts(rest.formulas), labels: onlyTexts(rest.labels) };
    for (const key of ['logFolder', 'logName'] as const) if (typeof this.settings[key] !== 'string') this.settings[key] = DEFAULT_SETTINGS[key];
    // Up to 0.4 the history kept 100 rolls when nobody chose a number.
    if (rest.version === undefined && rest.historySize === 100) this.settings.historySize = DEFAULT_SETTINGS.historySize;
    this.settings.version = DEFAULT_SETTINGS.version;
    const { historySize: size } = this.settings;
    if (!(Number.isInteger(size) && size >= 0)) this.settings.historySize = DEFAULT_SETTINGS.historySize;
    // A value that is not a notation (edited by hand, or from another version) is the default.
    this.settings.notation = readNotation(this.settings.notation);
    this.settings.templates = readTemplates(this.settings.templates);
    this.settings.template = readTemplate(this.settings.template, this.settings.templates);
    if (!hasOwn(CLICK_OPTIONS, this.settings.click)) this.settings.click = 'roll';
    if (!hasOwn(LOOK_OPTIONS, this.settings.look)) this.settings.look = 'filled';
    // Up to 1.0.0-beta.1 the 3D dice started off, and every setting was saved with the first change of any of them.
    if ((rest.version ?? 0) < 2 && this.settings.dice3d === 'off') this.settings.dice3d = DEFAULT_SETTINGS.dice3d;
    // The same for the formula before the result, up to 1.0.0-beta.2.
    if ((rest.version ?? 0) < 3) this.settings.showFormula = DEFAULT_SETTINGS.showFormula;
    if (readScreenTime(this.settings.screenTime) === null) this.settings.screenTime = DEFAULT_SETTINGS.screenTime;
    for (const key of ['playerScreen', 'standIn', 'markExploded'] as const) if (typeof this.settings[key] !== 'boolean') this.settings[key] = DEFAULT_SETTINGS[key];
    if (!hasOwn(DICE_OPTIONS, this.settings.dice3d)) this.settings.dice3d = DEFAULT_SETTINGS.dice3d;
    for (const key of ['diceColor', 'iconColor'] as const) if (!/^(#[0-9a-f]{6})?$/i.test(this.settings[key])) this.settings[key] = '';
    this.settings.diceRules = readRules(this.settings.diceRules, rest.version ?? 0);
    if (!REDISTRIBUTE.includes(this.settings.redistribute)) this.settings.redistribute = DEFAULT_SETTINGS.redistribute;
    // Text, a fraction or a number below 1 (edited by hand) is the usual count and faces.
    this.settings.defaultCount = readDefault(this.settings.defaultCount, DEFAULT_COUNT);
    this.settings.defaultFaces = readDefault(this.settings.defaultFaces, DEFAULT_FACES);
    return history;
  }

  /** Reads the settings and the history. The history of 0.2.0 was with the settings, and is moved to its file. */
  private async loadAll() {
    const data: unknown = await this.loadData();
    this.fresh = data === null || data === undefined;
    const old = readEntries(this.takeSettings(data));
    if (await this.store.load(old)) await this.saveData(this.settings);
  }

  /** The settings were changed outside: by another device that syncs them. */
  async onExternalSettingsChange() {
    // Obsidian can take a save of this window for one of outside, when it looks at the file just as another one starts.
    // Reading the file then would undo what a person changed in the meantime.
    const { saves } = this;
    const data: unknown = await this.loadData();
    if (this.saving > 0 || this.saves !== saves || JSON.stringify(data) === this.inFile) return;
    const before = JSON.stringify(this.settings);
    const { notation, defaultCount, defaultFaces } = this.settings;
    // A device that still has 0.2.0 writes its history there.
    const old = readEntries(this.takeSettings(data));
    if (old.length > 0) await this.changeHistory((history) => mergeHistories(history, old, new Set()));
    if (JSON.stringify(this.settings) === before) return;
    const now = this.settings;
    // As in `setNotation` and `setDefaults`.
    if (now.notation !== notation || now.defaultCount !== defaultCount || now.defaultFaces !== defaultFaces) this.rolls.forget();
    for (const roller of this.rollers) roller.refresh();
    this.redraw();
  }

  /** Are the saved formulas of the roller folded? Each device has its own answer, and a phone or a tablet starts with them folded. */
  savedFolded(): boolean {
    return (this.folded ??= readFlag(this.app, FOLDED) ?? Platform.isMobile);
  }

  foldSaved(folded: boolean): void {
    this.folded = folded;
    writeFlag(this.app, FOLDED, folded);
    for (const roller of this.rollers) roller.refresh();
  }

  async saveSettings() {
    this.saves++;
    this.saving++;
    this.inFile = JSON.stringify(this.settings);
    try {
      await this.saveData(this.settings);
    } finally {
      this.saving--;
    }
    for (const roller of this.rollers) roller.refresh();
    this.refreshSoon();
  }

  /** Settings change on every keystroke; the notes and the dice tray are drawn again once typing stops. */
  private refreshSoon = debounce(() => this.redraw(), 400, true);

  private redraw(): void {
    // The plugin may be gone by then.
    if (this.unloaded) return;
    this.refreshNotes();
    this.renderHistoryViews();
  }

  get history(): HistoryEntry[] {
    return this.store.entries;
  }

  private openStore(): HistoryStore {
    const { adapter, configDir } = this.app.vault;
    const folder = this.manifest.dir ?? `${configDir}/plugins/${this.manifest.id}`;
    const path = `${folder}/history.json`;
    return new HistoryStore(
      {
        read: async () => ((await adapter.exists(path)) ? adapter.read(path) : null),
        write: (text) => adapter.write(path, text),
        changed: async () => (await adapter.stat(path))?.mtime ?? null,
        setAside: (text) => adapter.write(`${folder}/history-unreadable.json`, text),
      },
      () => this.settings.historySize,
      () => this.renderHistoryViews(),
    );
  }

  /** Changes the history, draws it again and saves it. */
  async changeHistory(make: (entries: HistoryEntry[]) => HistoryEntry[]) {
    const saved = this.store.change(make);
    this.renderHistoryViews();
    await saved;
  }

  /** How long ago a roll entered the history, in milliseconds, while its card still shows it; or else null. */
  entering(id: string): number | null {
    const past = Date.now() - (this.entered.get(id) ?? -Infinity);
    return past < ENTERING ? past : null;
  }

  /** A note has another path now. Its results stay with it, and so does what can be taken back. */
  private follow(before: string, path: string) {
    this.rolls.rename(noteKeys(before), noteKeys(path));
    // The rolls that are drawn have the old path.
    this.refreshSoon();
    if (this.history.some(({ source }) => source === before)) guard(this.changeHistory((history) => followNote(history, before, path)));
  }

  /** The views of this kind that are open. A tab that was not looked at yet has none, since Obsidian 1.7. */
  private viewsOf<Kind>(type: string, kind: abstract new (...args: never[]) => Kind): Kind[] {
    return this.app.workspace.getLeavesOfType(type).flatMap(({ view }) => (view instanceof kind ? [view] : []));
  }

  /** Draws the history panels again. */
  private renderHistoryViews() {
    for (const tray of this.viewsOf(VIEW_TYPE, HistoryView)) tray.render();
  }

  /** Adds a roll to the history: `formula` has no flag, and `notation` is the one it was rolled with. Gives its entry. */
  log(formula: string, outcome: Outcome, notation: NotationName, rest: Omit<EntryFacts, 'notation' | 'table'> = {}, keep = true): HistoryEntry {
    const data = rollData(formula, outcome, this.coin(rest.coin));
    this.announce(data, rest.label);
    return this.record(makeEntry(data, { ...rest, notation }, partsOf(outcome, notation, this.defaults())), keep);
  }

  /** The dice to throw for a roll, or null when it throws none; nothing is worked out when 3D dice are off. `before` is the roll an edit came from. `always`: for the second screen, which does not follow the setting. */
  thrownOf(outcome: Outcome, notation: NotationName, before: Before | null = null, always = false, coin?: Faces | null): Thrown[] | null {
    const { dice3d } = this.settings;
    if (always) return thrownOf(outcome, partsOf(outcome, notation, this.defaults()), symbolFaces, before, this.coin(coin));
    if (dice3d === 'off' || (dice3d === 'computer' && Platform.isMobile) || this.diceStopped() || this.isStill(activeWindow)) return null;
    return thrownOf(outcome, partsOf(outcome, notation, this.defaults()), symbolFaces, before, this.coin(coin));
  }

  /** What the faces of a coin say: what the roll chose, or else 1 and 2. */
  coin(own?: Faces | null): Coin {
    const coin = own ?? 'numbers';
    return typeof coin === 'string' ? COIN_WORDS[coin] : coin;
  }

  /** Works out the dice to throw when they are asked for. It is made here because the result keeps it: made in the place of a roll, it would keep the whole note in the memory after it is closed. */
  throwerOf(outcome: Outcome, notation: NotationName, before: Before | null, coin: Faces | null): (always?: boolean) => Thrown[] | null {
    return (always) => this.thrownOf(outcome, notation, before, always, coin);
  }

  /** The faces that a roll asks for: its own, or the ones of the saved formula that it is. */
  facesOf(formula: string, own: Faces | null): Faces | null {
    const { formulas } = this.settings;
    if (own || !hasOwn(formulas, formula)) return own;
    const split = splitFormula(formulas[formula]);
    return 'error' in split ? null : split.coin;
  }

  /** Throws the dice for `owner` and calls `then` when they land, or at once when there is none. `above` is what the dice of a phone land above. */
  throwDice(dice: Thrown[] | null, owner: unknown, then: () => void, above?: HTMLElement): void {
    // A roll that was clicked before this one, and rolled nothing, is not its place.
    const place = this.near;
    const near = place && place.key === owner && place.el.isConnected ? place.el : null;
    this.near = null;
    if (!dice || this.unloaded) {
      then();
      return;
    }
    const details = this.notes.details.of(owner);
    // The details that a person is using stay in sight, and any other one waits for the dice to go away.
    const used = details && (!near || details.used()) ? details : null;
    const roll = used ? used.anchor() : (near?.getBoundingClientRect() ?? null);
    const box = used?.el.getBoundingClientRect() ?? null;
    const both = roll && box && !Platform.isPhone ? { left: Math.min(roll.left, box.left), right: Math.max(roll.right, box.right), top: Math.min(roll.top, box.top), bottom: Math.max(roll.bottom, box.bottom) } : roll;
    const doc = near?.doc ?? used?.el.doc ?? above?.doc ?? activeDocument;
    this.tray.throw(dice, owner, { doc, roll: both, follow: () => (used ? used.anchor() : near?.isConnected ? near.getBoundingClientRect() : null), above: Platform.isPhone ? (box ?? above?.getBoundingClientRect()) : null, covers: used ? null : details?.el, phone: Platform.isPhone, colors: this.diceLook(), paced: (rate) => this.paced(rate, doc) }, then);
  }

  /** Do the 3D dice stay still in this window? The system asked for less motion, and nobody asked for them anyway. */
  isStill(win: Window): boolean {
    return asksLess(win) && !this.throwsAnyway();
  }

  /** Did a person ask for the 3D dice on this device, whatever its system asks for? */
  throwsAnyway(): boolean {
    return (this.anyway ??= readFlag(this.app, ANYWAY)) === true;
  }

  throwAnyway(anyway: boolean): void {
    this.anyway = anyway;
    writeFlag(this.app, ANYWAY, anyway);
  }

  /** Were the 3D dice too slow on this device? Then it only shows the results. */
  diceStopped(): boolean {
    return (this.stopped ??= readFlag(this.app, STOPPED)) === true;
  }

  /** `false` is the answer of a person: from then on the speed does not count. */
  stopDice(stopped: boolean): void {
    this.stopped = stopped;
    writeFlag(this.app, STOPPED, stopped);
  }

  /** Two throws in a row that were too slow stop the dice on this device: one alone can be Obsidian at work. */
  private paced(rate: number, doc: Document): void {
    // A window of a computer that is behind another one draws less.
    if (this.diceStopped() || this.stopped === false || (!Platform.isMobile && !doc.hasFocus())) return;
    this.slow = rate < SLOW ? this.slow + 1 : 0;
    if (this.slow < 2) return;
    this.slow = 0;
    this.stopDice(true);
    this.sayStopped();
  }

  /** Says that the dice stopped. A phone shows one notice at a time, so the button that takes back what this roll wrote goes first. */
  private sayStopped(): void {
    window.clearTimeout(this.telling);
    this.telling = window.setTimeout(() => {
      if (Platform.isPhone && activeDocument.querySelector('.notice .flex-dice-roller-undo')) this.sayStopped();
      else if (this.diceStopped()) this.offer(tr('notice.slowDice'), tr('notice.slowDice.keep'), () => this.stopDice(false));
    }, 500);
  }

  /** The colors of the 3D dice, and the flame of the ones that exploded. */
  diceLook(): Chosen {
    const { diceColor, diceRules, markExploded } = this.settings;
    return { diceColor, diceRules, flame: markExploded ? iconPath('flame') : null };
  }

  /** The same, and gives what `then` gives. */
  fly<T>(dice: Thrown[] | null, owner: unknown, then: () => T, above?: HTMLElement): Maybe<Awaited<T>> {
    if (!dice) {
      this.near = null;
      return then() as Maybe<Awaited<T>>;
    }
    return new Promise<T>((done) => this.throwDice(dice, owner, () => done(then()), above)) as Promise<Awaited<T>>;
  }

  /** A roll that a person made. Without `keep`, it is only the last one, and does not go to the history. */
  record(entry: HistoryEntry, keep = true): HistoryEntry {
    // A roll that ends after the plugin unloaded must not save: it would overwrite the data of the next load.
    if (this.unloaded) return entry;
    this.last = entry;
    if (keep) {
      this.logbook.add(entry);
      const { from } = entry;
      for (const [id, at] of this.entered) if (Date.now() - at > ENTERING) this.entered.delete(id);
      this.entered.set(entry.id, Date.now());
      guard(this.changeHistory((history) => [entry, ...(from ? markEdited(history, from.id, entry.id) : history)]));
      const event = eventOf(entry, this.drawOptions(null));
      try {
        if (event) this.app.workspace.trigger('flex-dice-roller:rolled', event);
      } catch (e) {
        // What listens is of another plugin.
        report(e);
      }
    }
    return entry;
  }

  /** Shows a roll that is being made to the players too, on dice of their own. */
  showRoll({ formula, outcome, notation, coin }: Extract<Typed, { outcome: Outcome }>): void {
    void this.screen.show({ label: null, roll: rollData(formula, outcome, this.coin(coin)), dice: this.thrownOf(outcome, notation, null, true, coin) });
  }

  /** Shows a roll of the history to the players, with its dice on the same faces. Nothing is rolled. */
  async showEntry(entry: HistoryEntry): Promise<void> {
    const { roll, parts, source = '' } = entry;
    if (!roll) return;
    const seen = { label: entry.label ?? null, roll };
    // With more dice than a throw has, the result shows alone.
    const count = [roll.whole, ...roll.lines.map((line) => line.pieces)].reduce((sum, pieces) => sum + (pieces?.filter((piece) => typeof piece !== 'string').length ?? 0), 0);
    if (count > MAX_THROWN || entry.cut) {
      await this.screen.show({ ...seen, dice: null });
      return;
    }
    if (!parts) {
      say(tr('screen.notKept', { count: EDITABLE }));
      return;
    }
    const notation = entryNotation(entry);
    const read = source ? ((await this.readNote('', source)) ?? '') : null;
    const text = read === null ? this.activeText() : () => read;
    // A saved formula that is another one now would throw a die that the roll did not have.
    let fresh = false;
    const rollDice: RollOptions['rollDice'] = (dice) => {
      fresh ||= dice.length > 0;
      return dice.map(() => null);
    };
    const again = await this.rollTables(parts, { ...this.rollOptions(text, false, notation), rollDice }, source, text);
    if ('error' in again || fresh) {
      say(tr('screen.changed'));
      return;
    }
    await this.screen.show({ ...seen, dice: this.thrownOf(again.outcome, notation, null, true, roll.lines[0]?.coin ?? entry.coin) });
  }

  /** The last roll. `typed`: the last one that has a formula to type. */
  lastEntry(typed = false): HistoryEntry | null {
    return [this.last, ...this.history].find((entry) => entry && !(typed && entry.table)) ?? null;
  }

  /** Rolls the last formula again, and says the result: the panel may be closed. */
  async rollLast(): Promise<void> {
    // The last roll may be the one whose dice are in the air.
    this.tray.land();
    const last = this.lastEntry();
    if (!last) {
      say(tr('notice.noLast'));
      return;
    }
    const entry = await this.rollEntry(last);
    if (entry) say(entryText(entry, this.drawOptions(null)));
  }

  /** Deletes every roll, but the pinned ones. */
  async clearHistory() {
    this.last = null;
    await this.changeHistory((history) => history.filter(isPinned));
  }

  /** Opens the editor of a roll of the history, or says why it cannot be edited. `done` gets the new entry. */
  editEntry(entry: HistoryEntry, done: (made: HistoryEntry) => void = () => undefined, above?: HTMLElement) {
    const { parts, source = '' } = entry;
    if (!parts) {
      say(tr(entry.table ? 'edit.noTable' : 'edit.notKept', { count: EDITABLE }));
      return;
    }
    guard(
      after(source ? this.readNote('', source) : null, (note) => {
        const text = source ? () => note ?? '' : this.activeText();
        new EditModal(this, { formula: entry.formula, notation: entryNotation(entry), parts, source: source || this.activeSource(), text }, ({ formula, outcome, notation, before }) => {
          const { coin } = entry;
          this.throwDice(this.thrownOf(outcome, notation, before, false, coin), entry.id, () => {
            const from = { id: entry.id, text: entryTotal(entry, this.drawOptions(null)) };
            done(this.log(formula, outcome, notation, { label: entry.label, source: entry.source, from, coin }));
          }, above);
        }).open();
      }),
    );
  }

  pinEntry(id: string, pinned: boolean) {
    guard(this.changeHistory((history) => setPinned(history, id, pinned)));
  }

  /** Deletes a roll of the history, with a button that brings it back. */
  deleteEntry(entry: HistoryEntry) {
    if (this.last?.id === entry.id) this.last = null;
    guard(this.changeHistory((history) => history.filter((e) => e.id !== entry.id)));
    this.takeBack(tr('notice.rollDeleted'), async () => {
      await this.changeHistory((history) => putBack(history, [entry]));
      return true;
    });
  }

  copyEntry(entry: HistoryEntry) {
    guard(navigator.clipboard.writeText(entryText(entry, this.drawOptions(null))).then(() => say(tr('notice.copied'))));
  }

  // ── Saved formulas ─────────────────────────────────────────────────────

  savedFormulas(): SavedFormula[] {
    const { formulas, labels } = this.settings;
    return Object.entries(formulas).map(([name, formula]) => ({ name, label: hasOwn(labels, name) ? labels[name] : name, formula }));
  }

  private setFormulas(saved: readonly SavedFormula[]) {
    this.settings.formulas = Object.fromEntries(saved.map(({ name, formula }) => [name, formula]));
    this.settings.labels = Object.fromEntries(saved.filter(({ name, label }) => label !== name).map(({ name, label }) => [name, label]));
    guard(this.saveSettings());
  }

  /** Saves a formula: a new one at the end, or in the place of the one named `old`. */
  saveFormula(formula: SavedFormula, old?: string) {
    const saved = this.savedFormulas();
    const at = saved.findIndex(({ name }) => name === old);
    if (at < 0) saved.push(formula);
    else saved[at] = formula;
    this.setFormulas(saved);
  }

  moveFormula(from: number, to: number) {
    const saved = this.savedFormulas();
    saved.splice(to, 0, ...saved.splice(from, 1));
    this.setFormulas(saved);
  }

  /** Deletes a saved formula, with a button that brings it back. `done` is called after both. */
  deleteFormula(name: string, done: () => void = () => undefined) {
    const saved = this.savedFormulas();
    const at = saved.findIndex((formula) => formula.name === name);
    if (at < 0) return;
    const [gone] = saved.splice(at, 1);
    this.setFormulas(saved);
    done();
    this.takeBack(tr('notice.formulaDeleted'), () => {
      const now = this.savedFormulas();
      // Another formula took the name meanwhile.
      if (now.some((formula) => formula.name === name)) return false;
      now.splice(at, 0, gone);
      this.setFormulas(now);
      done();
      return true;
    });
  }

  /** Tells a screen reader the result of a gesture; a note that opens tells nothing. */
  announce(data: RollData, label?: string | null) {
    this.speaker?.setText(writtenText(data, { ...this.drawOptions(null), label, formula: true, dice: false, escape: false }));
  }

  /** The same for rolls that were made together. */
  announceAll(rolls: readonly { data: RollData; label: string | null }[]) {
    this.speaker?.setText(rolls.map(({ data, label }) => writtenText(data, { ...this.drawOptions(null), label, formula: true, dice: false, escape: false })).join('. '));
  }

  private lastRolled: { state: Shown; at: number } | null = null;

  /** Was this result rolled by a gesture just now? */
  isFresh(state: Shown): boolean {
    return this.lastRolled?.state === state && Date.now() - this.lastRolled.at < 500;
  }

  /** A roll in a note was made by a gesture. The first one of a finger tells about the long press, which nobody guesses. */
  rolled(state: Shown) {
    this.lastRolled = { state, at: Date.now() };
    if (!Platform.isMobile || window.localStorage.getItem(TOUCH_TOLD)) return;
    window.localStorage.setItem(TOUCH_TOLD, '1');
    say(tr('notice.touch'), 8000);
  }

  /** Opens the dialog to change a formula and roll it once. `screen`: the players can see it too. */
  changeOnce(formula: string, screen: boolean, run: (once: Once) => void) {
    new RollModal(this, null, { formula, screen, run }).open();
  }

  /** The person took the roll back: it stays in the history, and says so. */
  undone(ids: readonly (string | null)[]) {
    for (const entry of this.history) if (ids.includes(entry.id) && !entry.undone) this.logbook.undone(entry);
    guard(this.changeHistory((history) => ids.reduce((all, id) => (id === null ? all : markUndone(all, id)), history)));
  }

  display(): ShownParts {
    const { rounding, signed, showFormula: formula, showRolls: dice } = this.settings;
    return { rounding, signed, formula, dice };
  }

  /** The notation that reads a formula without a marker, when it is not narrative dice (see `readingNotation`). */
  defaultNotation(): SelectableNotation {
    return this.settings.notation;
  }

  /** The count and the faces a die of the Dice Roller notation has when it omits them. */
  defaults(): DicerollerDefaults {
    return defaultsOf(this.settings);
  }

  /**
   * What a name can be in a formula: a saved formula, or a number field of the
   * note whose text `text` gives. The note is only read when a name is not a saved formula.
   */
  names(text: () => string): { known: (name: string) => boolean; field: (name: string) => number | undefined } {
    let numbers: ReturnType<typeof numbersOf> | undefined;
    const field = (name: string) => (numbers ??= numbersOf(text())).get(name);
    return { known: (name) => hasOwn(this.settings.formulas, name) || field(name) !== undefined, field };
  }

  /** The text of the note that is open now, also while the panel is what has the focus, or nothing outside a note. */
  activeText(): () => string {
    const file = this.app.workspace.getActiveFile();
    const note = this.noteView();
    return () => (note?.file === file ? note.editor.getValue() : '');
  }

  /** The note that is open, also while the dice tray has the focus. */
  private noteView(): MarkdownView | null {
    const { workspace } = this.app;
    const last = workspace.getMostRecentLeaf()?.view;
    return workspace.getActiveViewOfType(MarkdownView) ?? (last instanceof MarkdownView ? last : null);
  }

  /** The request to validate a formula, which needs the notation but not the note. */
  checkOptions(notation: NotationName = this.defaultNotation()): RollOptions {
    return { notation: notationChoice(notation, this.defaults()) };
  }

  /**
   * Roll options for a formula in `text` (a note, or empty outside notes), read
   * by `notation`. A saved formula carries its own flag, or follows the setting.
   */
  rollOptions(text: () => string, average = false, notation: NotationName = this.defaultNotation()): RollOptions {
    const names = this.names(text);
    return {
      notation: notationChoice(notation, this.defaults()),
      average,
      // The dice of each result, and the parts to edit it, are read from how the roll was worked out.
      detail: 'full',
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
  async readNote(link: string, from: string): Promise<string | null> {
    const file = link === '' ? this.app.vault.getAbstractFileByPath(from) : this.app.metadataCache.getFirstLinkpathDest(link, from);
    return file instanceof TFile ? this.app.vault.cachedRead(file) : null;
  }

  /** What reads the vault for the links and the tags of a roll. */
  vaultHost(): PickHost {
    return {
      readNote: (link, from) => this.readNote(link, from),
      readParts: (link, from) => this.readParts(link, from),
      tagged: (tag, from) => this.tagged(tag, from),
    };
  }

  /** The note `link` names with its blocks and its lists, which Obsidian already knows. */
  private async readParts(link: string, from: string): Promise<NoteParts | null> {
    const { metadataCache, vault } = this.app;
    const file = link === '' ? vault.getAbstractFileByPath(from) : metadataCache.getFirstLinkpathDest(link, from);
    if (!(file instanceof TFile)) return null;
    const text = await vault.cachedRead(file);
    const cache = metadataCache.getFileCache(file);
    const place = ({ position, id }: { position: Pos; id?: string }) => ({ from: position.start.offset, to: position.end.offset, ...(id ? { id } : {}) });
    return {
      path: file.path,
      link: metadataCache.fileToLinktext(file, from),
      text,
      blocks: (cache?.sections ?? []).map((section) => ({ type: section.type, ...place(section) })),
      // The parent of an item that is below no other is not a line: it is below 0.
      items: (cache?.listItems ?? []).map((item) => ({ top: item.parent < 0 || Object.is(item.parent, -0), ...place(item) })),
    };
  }

  /** The notes with a tag in the text or in the properties, or with one below it, as links from the note `from`, which is left out. */
  private tagged(tag: string, from: string): string[] {
    const { metadataCache, vault } = this.app;
    const name = `#${tag.toLowerCase()}`;
    const has = (file: TFile) => {
      const cache = metadataCache.getFileCache(file);
      return cache !== null && (getAllTags(cache) ?? []).some((one) => one.toLowerCase() === name || one.toLowerCase().startsWith(`${name}/`));
    };
    return vault
      .getMarkdownFiles()
      .filter((file) => file.path !== from && has(file))
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((file) => metadataCache.fileToLinktext(file, from));
  }

  /**
   * Rolls `formula`. A table it names (`[[Arms#Damage]]`) is read from the vault, with its links starting
   * at the note `source`, and the result comes as a `Promise`. A formula without a table is rolled at once.
   */
  private rollTables(formula: string | RollPart[], request: RollOptions, source: string, text: () => string, seen?: (result: TryRollResult) => void): Maybe<Settled> {
    const { known } = this.names(text);
    const host: TableHost = {
      ...this.vaultHost(),
      reading: (cell, marker) => readingNotation(cell, marker, this.settings.notation, known),
      selected: this.settings.notation,
      defaults: this.defaults(),
      warn: (warning) => this.warnTable(source, warning),
    };
    return rollWithTables(
      ({ random, table }) => {
        const result = tryRoll(formula, { ...request, random, table });
        seen?.(result);
        return result;
      },
      (target) => loadSource(target, source, host),
    );
  }

  /** Tells once what is wrong with the ranges of a table: a tooltip is not seen on a phone. */
  warnTable(source: string, warning: string) {
    const key = `${source}\u0000${warning}`;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    say(tr('tip.warning', { warning }));
  }

  /**
   * Rolls a formula without a flag with `notation`: a saved formula's name rolls that formula. `source` is the note
   * its tables are found from, and `text` the one its names are read from.
   */
  rollWith(formula: string, notation: NotationName, source: string, text = this.activeText()): Maybe<Settled> {
    return this.rollTables(formula, this.rollOptions(text, false, notation), source, text);
  }

  /** Rolls the parts of a roll that was edited, with the choice the editor has for the dice that lost their place. `detail` is the error of the engine, which says its part. */
  rollParts(parts: RollPart[], notation: NotationName, source: string, text: () => string): Maybe<{ outcome: Outcome } | { error: string; detail: DiceMessage | null }> {
    let detail: DiceMessage | null = null;
    const options = { ...this.rollOptions(text, false, notation), redistribute: this.settings.redistribute };
    const rolled = this.rollTables(parts, options, source, text, (result) => {
      detail = result.ok || result.error.code === 'tableNotLoaded' ? null : result.error;
    });
    return after(rolled, (done) => ('error' in done ? { error: done.error, detail } : done));
  }

  /**
   * Rolls a formula typed in the dialog or the history, which may end in
   * a notation marker (`|roll20`, `|fvtt`, `|diceroller`, `|rpgdiceroller`). The formula comes back without the marker, with the notation it was rolled with.
   * Narrative dice (`2g1y`) need no marker.
   */
  rollTyped(typed: string, source: string): Maybe<Typed> {
    const split = splitFormula(typed.trim());
    if ('error' in split) return split;
    const notation = readingNotation(split.formula, split.flag, this.settings.notation, this.names(this.activeText()).known);
    return after(this.rollWith(split.formula, notation, source), (rolled): Typed => ('error' in rolled ? rolled : { outcome: rolled.outcome, formula: split.formula, notation, coin: this.facesOf(split.formula, split.coin) }));
  }

  /** Reads an inline code, without the result it keeps; `selected` is the notation of one without a marker, the setting when left out. */
  readInline(code: string, selected: SelectableNotation = this.settings.notation): RollCode | null {
    return readRollCode(splitKept(code).code, selected);
  }

  /**
   * The notation of an inline roll that does not have both markers: its marker,
   * or narrative dice, or the selected notation. `text` is the note, for its number fields.
   */
  inlineNotation(roll: RollCode, text: () => string): NotationName {
    return readingNotation(roll.formula, roll.notation === 'conflict' ? null : roll.notation, this.settings.notation, this.names(text).known);
  }

  /** Validates the formula of an inline roll with its own notation. */
  checkInline(roll: RollCode, text: () => string): ReturnType<typeof checkText> {
    const problem = flagProblem(roll);
    if (problem !== null) return { error: problem };
    return checkText(checkFormula(roll.formula, this.checkOptions(this.inlineNotation(roll, text))));
  }

  /** Rolls the formula of an inline roll with its own notation, and says which notation it was. The tables of the formula are found from the note `source`. */
  rollInline(roll: RollCode, text: () => string, average: boolean, source: string, wanted?: NotationName): Maybe<Rolled> {
    const problem = flagProblem(roll);
    if (problem !== null) return { error: problem };
    const notation = wanted ?? this.inlineNotation(roll, text);
    return after(this.rollTables(roll.formula, this.rollOptions(text, average, notation), source, text), (rolled): Rolled => ('error' in rolled ? rolled : { outcome: rolled.outcome, notation, coin: this.facesOf(roll.formula, roll.coin) }));
  }

  /**
   * The selected notation changed: the results shown in notes were rolled with the
   * other notation, so they are forgotten, every open note is drawn again, and so
   * is the history, which names the notations that are not the selected one.
   */
  async setNotation(notation: SelectableNotation): Promise<void> {
    if (notation === this.settings.notation) return;
    this.settings.notation = notation;
    this.rolls.forget();
    await this.saveSettings();
    this.redraw();
  }

  /** The count and the faces of an omitted die changed: the results shown were rolled with the others, so they are forgotten and every note is drawn again, as for the notation. */
  async setDefaults(count: number, faces: number): Promise<void> {
    if (count === this.settings.defaultCount && faces === this.settings.defaultFaces) return;
    this.settings.defaultCount = count;
    this.settings.defaultFaces = faces;
    this.rolls.forget();
    await this.saveSettings();
    this.redraw();
  }

  /** Shows the dice tray, and in it the entry `id`. */
  async openHistory(id?: string): Promise<void> {
    const { workspace } = this.app;
    const [open] = workspace.getLeavesOfType(VIEW_TYPE);
    const tab: WorkspaceLeaf | null = open ?? workspace.getRightLeaf(false);
    await (open ? undefined : tab?.setViewState({ type: VIEW_TYPE }));
    if (!tab) return;
    // The side of a phone opens on the tab it had, and not on this one. Since 1.7.2 Obsidian has a function for it.
    if (requireApiVersion('1.7.2')) await workspace.revealLeaf(tab);
    else workspace.rightSplit.expand();
    workspace.setActiveLeaf(tab, { focus: true });
    const { view } = tab;
    if (id !== undefined && view instanceof HistoryView) view.reveal(id);
  }

  /** Draws the rolls of the open notes again. Each one has its result still. */
  refreshNotes(): void {
    this.notes.epoch++;
    this.inEditor.splice(0, 1, liveRolls(this.notes));
    this.app.workspace.updateOptions();
    for (const { previewMode } of this.viewsOf('markdown', MarkdownView)) previewMode.rerender(true);
    this.notes.redrawFound();
  }

  /** Rolls every roll of the note, clicked before or not, but not the ones that keep their result in it. One undo brings all of them back. */
  async rerollNote(file: TFile): Promise<void> {
    const { path } = file;
    // Only a note has places to find: in any other file, such as a canvas, the rolls are the ones on the screen.
    const text = file.extension === 'md' ? await this.noteText(file) : '';
    if (this.unloaded) return;
    const before = await this.rolls.renew(noteKeys(path), this.notes.rollsOf(path, text), (state) => state.kept !== null);
    if (before.size === 0 || this.unloaded) return;
    this.takeBack(tr('notice.rerolled', { count: before.size }), () => {
      // The note may have another name by then.
      this.rolls.takeBack(new Map([...before].map(([key, had]) => [noteKeys(file.path) + key.slice(noteKeys(path).length), had])));
      return true;
    });
  }

  /** The text of a note as it is on the screen, or else in its file. */
  private async noteText(file: TFile): Promise<string> {
    const open = this.viewsOf('markdown', MarkdownView).find((view) => view.file?.path === file.path);
    return open ? open.editor.getValue() : this.app.vault.cachedRead(file);
  }

  // ── What is written in the notes ────────────────────────────────────────

  /** Where the selection of an editor starts and ends. */
  private selected(editor: Editor): [from: number, to: number] {
    const [{ anchor, head }] = editor.listSelections();
    const [a, b] = [editor.posToOffset(anchor), editor.posToOffset(head)];
    return a < b ? [a, b] : [b, a];
  }

  /** Puts a text in the place of a part of the note, and selects a part of it; with none, the cursor goes after it. */
  private put(editor: Editor, from: number, to: number, text: string, [first, last] = [text.length, text.length]): void {
    const start = editor.offsetToPos(from);
    // These are places of the note as it is after the change.
    const selection = { from: endOf(start, text.slice(0, first)), to: endOf(start, text.slice(0, last)) };
    editor.transaction({ changes: [{ from: start, to: editor.offsetToPos(to), text }], selection });
  }

  /** Makes a roll of what is selected, or a new one. */
  insertRoll(editor: Editor): void {
    const [from, to] = this.selected(editor);
    const roll = newRoll(editor.getValue(), from, to);
    this.put(editor, roll.from, to, roll.text, roll.select);
  }

  /**
   * Lists the rolls without a notation marker that are invalid in the Roll20 notation
   * or mean something else there than in the Dice Roller one. It only reads: no note is changed. The notes
   * are read one at a time, and one that cannot be read is skipped.
   */
  async reviewRolls(list: Reviewing): Promise<void> {
    list.found(reviewSaved(this.settings.formulas, this.defaults()).map((f) => ({ ...f, file: null })));
    const files = this.app.vault.getMarkdownFiles().sort((a, b) => a.path.localeCompare(b.path));
    for (const [i, file] of files.entries()) {
      await list.progress(i, files.length);
      if (list.stopped || this.unloaded) return;
      let text: string;
      try {
        text = await this.app.vault.cachedRead(file);
      } catch {
        continue;
      }
      list.found(reviewNote(text, (code) => this.readInline(code, 'roll20'), this.defaults()).map((f) => ({ ...f, file })));
    }
  }

  /**
   * For the whole note: each `dice-mod:` gives its place to its result, and one undo brings all of them back. A roll can
   * wait for a table, so the results go in together, at the end, and only in the text that they were made for.
   */
  writeMods(editor: Editor, source: string) {
    const text = editor.getValue();
    const found: FoundMod[] = [];
    const results: Maybe<ModResult>[] = [];
    for (const { start, end, code: written } of codesOf(text)) {
      const code = this.notes.read(splitKept(written).code);
      if (code?.inline.kind !== 'write') continue;
      const { inline: roll, table } = code;
      found.push({ from: start, to: end, roll });
      results.push(
        table
          ? after(pickAlone(table, source, this.vaultHost(), Math.random, this.defaults(), roll.formula), (rows) => ('error' in rows ? rows : { data: tableData(roll.formula, rows), notation: null }))
          : after(this.rollInline(roll, () => text, roll.average, source), (rolled) => ('error' in rolled ? rolled : { data: rollData(roll.formula, rolled.outcome, this.coin(rolled.coin)), outcome: rolled.outcome, notation: rolled.notation, coin: rolled.coin })),
      );
    }
    guard(
      after(all(results), (rolled) => {
        if (this.unloaded) return;
        if (editor.getValue() !== text) {
          say(tr('notice.noteChanged'));
          return;
        }
        this.applyMods(editor, source, found, rolled);
      }),
    );
  }

  /** Writes the results of `writeMods`, which are `rolled`, one for each code of `found`. */
  private applyMods(editor: Editor, source: string, found: FoundMod[], rolled: ModResult[]) {
    const text = editor.getValue();
    const changes: Change[] = [];
    const ids: (string | null)[] = [];
    let failed = 0;
    const lines = text.split('\n');
    found.forEach(({ from, to, roll }, i) => {
      const result = rolled[i];
      if ('error' in result) {
        failed++;
        return;
      }
      const written = writtenResult(roll, result.data, this.modOptions());
      const start = text.lastIndexOf('\n', from - 1) + 1;
      const line = text.slice(0, start).split('\n').length - 1;
      const long = inBoxes(result.data);
      // A text of several lines would break the table.
      if (long && inTable(lines, line)) {
        failed++;
        return;
      }
      changes.push({ from, to, text: long ? placeText(written, text.slice(start, from), lines[line].slice(to - start)) : written });
      const keep = this.settings.logNoteRolls;
      // An average is not a roll.
      if (result.data.average) {
        this.announce(result.data, roll.label);
        return;
      }
      const entry = result.notation === null ? this.logRows(result.data, source, roll.label ?? undefined, keep) : this.log(roll.formula, result.outcome, result.notation, { label: roll.label ?? undefined, source: source || undefined, coin: result.coin ?? undefined }, keep);
      if (keep) ids.push(entry.id);
    });
    if (changes.length > 0) {
      const edits = editsOf(text, changes);
      this.changeEditor(editor, changes);
      this.undoNotice(tr('notice.manyWritten', { count: changes.length }), source, edits, ids);
    }
    if (changes.length === 0 && failed === 0) say(tr('notice.noMod'));
    else if (failed > 0) say(tr('notice.modFailed', { count: failed }));
  }

  /** Puts the text that `make` gives, for the lines of the note and the one of the cursor, in the place of the selection. */
  insertAt(editor: Editor, make: (lines: string[], line: number) => string): Edit {
    const [from, to] = this.selected(editor);
    const note = editor.getValue();
    const text = make(note.split('\n'), editor.offsetToPos(from).line);
    this.put(editor, from, to, text);
    return { at: from, written: text, original: note.slice(from, to) };
  }

  /** The editor of the note that is open, also while the dice tray has the focus; null when it is not being edited. */
  noteEditor(): Editor | null {
    const note = this.noteView();
    return note?.getMode() === 'source' ? note.editor : null;
  }

  /** Writes a formula of the dice tray into the note, as a roll. The space after it takes the cursor out of the code, which then shows as a roll. */
  insertFormula(editor: Editor, typed: string): void {
    const split = splitFormula(typed);
    if ('error' in split) return;
    const notation = readingNotation(split.formula, split.flag, this.settings.notation, this.names(this.activeText()).known);
    this.insertAt(editor, (lines, line) => `${insertRollCode(split.formula, notation, this.settings.notation, lines, line, split.coin)} `);
    // The tray covers the note there.
    if (Platform.isMobile) this.app.workspace.rightSplit.collapse();
    else editor.focus();
  }

  /** Writes a roll into the note `path`, as `dice-mod:` does. */
  insertResult(editor: Editor, entry: HistoryEntry, path: string) {
    const { escape, ...shown } = this.modOptions();
    const { roll } = entry;
    const text = roll ? writtenText({ formula: entry.formula, ...roll }, { ...shown, label: entry.label, escape }) : entryText(entry, shown);
    this.undoNotice(tr('notice.written'), path, [this.insertAt(editor, (lines, line) => escapeInTable(text, lines, line))], []);
  }

  private changeEditor(editor: Editor, changes: readonly Change[]) {
    editor.transaction({ changes: changes.map(({ from, to, text }) => ({ from: editor.offsetToPos(from), to: editor.offsetToPos(to), text })) });
  }

  /**
   * Changes the note `path` with what `make` gives for its text; null, for a note that is not what it was, changes
   * nothing. An open editor is changed, and not the file, so nothing typed in it is lost.
   */
  async editNote(path: string, make: (text: string) => Change[] | null): Promise<Edit[] | null> {
    for (const view of this.viewsOf('markdown', MarkdownView)) {
      if (view.file?.path !== path || view.getMode() !== 'source') continue;
      const text = view.editor.getValue();
      const changes = make(text);
      if (!changes) return null;
      this.changeEditor(view.editor, changes);
      return editsOf(text, changes);
    }
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return null;
    let edits: Edit[] | null = null;
    await this.app.vault.process(file, (text) => {
      const changes = make(text);
      if (!changes) return text;
      edits = editsOf(text, changes);
      return applyChanges(text, changes);
    });
    return edits;
  }

  /** Says that a text was written into the note, with a button that takes it back and marks its rolls. */
  undoNotice(message: string, path: string, edits: readonly Edit[], ids: readonly (string | null)[]) {
    const file = this.app.vault.getAbstractFileByPath(path);
    this.takeBack(message, async () => {
      // The note may have another name by then.
      const done = await this.editNote(file?.path ?? path, (now) => undoChanges(now, edits));
      if (done) this.undone(ids);
      return done !== null;
    });
  }

  /** Says what was done, with a button that takes it back. `undo` tells if it could. */
  takeBack(message: string, undo: () => Maybe<boolean>) {
    this.offer(message, tr('notice.undo'), () => guard(after(undo(), (done) => void say(tr(done ? 'notice.undone' : 'notice.undoChanged')))));
  }

  /** A notice with a button. */
  private offer(message: string, label: string, act: () => void) {
    const text = createFragment();
    text.appendText(`${message} `);
    const button = text.createEl('button', { cls: 'flex-dice-roller-undo', text: label, attr: { type: 'button' } });
    const notice = say(text, UNDO_TIME);
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      notice.hide();
      act();
    });
  }

  modOptions() {
    return { ...this.display(), formula: this.settings.modFormula, dice: this.settings.modRolls, escape: this.settings.escapeMod };
  }

  // ── What is drawn ───────────────────────────────────────────────────────

  /** Draws `text` as Markdown into `holder`, as the note `source` would; if that fails, the plain text stays. */
  renderMarkdown(holder: HTMLElement, text: string, source: string, owner: Component): void {
    MarkdownRenderer.render(this.app, text, holder, source, owner).catch((e: unknown) => {
      report(e);
      holder.setText(text);
    });
  }

  /** The notation that reads a formula: the one of its marker, narrative dice, or the setting. */
  readsAs(formula: string, marked: SelectableNotation | null, text: () => string): NotationName {
    return readingNotation(formula, marked, this.settings.notation, this.names(text).known);
  }

  /** Adds the rows picked from a table to the history. */
  logRows(data: RollData, source: string, label?: string, keep = true): HistoryEntry {
    this.announce(data, label);
    return this.record(makeEntry(data, { label, table: true, source }), keep);
  }

  /** Rolls an entry of the history again, with the notation it had and the names and tables of its note. Gives the new one, or null when it cannot be rolled. */
  async rollEntry(entry: HistoryEntry, above?: HTMLElement): Promise<HistoryEntry | null> {
    if (this.tray.skip(entry.id)) return null;
    const source = entry.source || this.activeSource();
    if (entry.table) {
      const table = readTableCode(`dice: ${entry.formula}`, this.settings.notation);
      const rows = table ? await pickAlone(table, source, this.vaultHost(), Math.random, this.defaults(), entry.formula) : { error: tr('table.noTable') };
      if (!('error' in rows)) return this.logRows(tableData(entry.formula, rows), source, entry.label);
      say(tr('notice.cantRoll', { formula: entry.formula, error: rows.error }));
      return null;
    }
    const text = entry.source ? ((await this.readNote('', entry.source)) ?? '') : null;
    const notation = entryNotation(entry);
    const rolled = await this.rollWith(entry.formula, notation, source, text === null ? undefined : () => text);
    if (!('error' in rolled)) {
      const { outcome } = rolled;
      const { coin } = entry;
      return this.fly(this.thrownOf(outcome, notation, null, false, coin), entry.id, () => this.log(entry.formula, outcome, notation, { label: entry.label, source: entry.source, coin }), above);
    }
    say(tr('notice.cantRoll', { formula: entry.formula, error: rolled.error }));
    return null;
  }

  /** How the history and the dialog draw a value: by the settings alone. */
  drawOptions(markdown: DrawMarkdown | null): DrawOptions {
    const { rounding, signed } = this.settings;
    return { rounding, signed, dice: true, markdown };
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

}
