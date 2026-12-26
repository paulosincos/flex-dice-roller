/** The quick dialog: the roller, with the last result in place of the history, and the buttons that write into the note. */
import { Component, MarkdownView, Modal, Setting } from 'obsidian';
import type { Editor } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { drawCard } from './card.ts';
import { recentOf } from './entries.ts';
import { historyFormula } from './history.ts';
import type { HistoryEntry } from './entry.ts';
import { t } from './i18n.ts';
import type { Faces } from './coin.ts';
import { insertRollCode, readingNotation, splitFormula } from './notation.ts';
import { Roller } from './roller.ts';
import type { Once } from './spot.ts';
import { Turn, after, isPromise } from './tables.ts';
import type { Maybe } from './tables.ts';
import { MarkdownSlot, guard } from './ui.ts';

/** The formula of a roll in a note, to change and roll once: the result goes to the note, and not to the dialog. */
export interface Change {
  formula: string;
  /** Can the players see it? */
  screen: boolean;
  run: (once: Once) => void;
}

export class RollModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly editor: Editor | null;
  private readonly change: Change | null;
  private roller: Roller | null = null;
  private result: HTMLElement | null = null;
  /** The roll that shows; null when it is of another formula. */
  private last: HistoryEntry | null = null;
  /** Owns what the dialog draws as Markdown; unloaded when the dialog closes. */
  private readonly owner = new Component();
  private readonly slot = new MarkdownSlot(this.owner);
  /** Which roll may still be drawn: the newest, and none once the dialog is closed or the formula is edited. */
  private readonly turn = new Turn();
  private waiting = false;

  constructor(plugin: FlexDiceRollerPlugin, editor: Editor | null, change: Change | null = null) {
    super(plugin.app);
    this.plugin = plugin;
    this.editor = editor;
    this.change = change;
  }

  onOpen() {
    const { contentEl, plugin, change } = this;
    this.titleEl.setText(t(change ? 'dialog.changeTitle' : 'dialog.title'));
    contentEl.addClass('flex-dice-roller-modal');
    this.owner.load();
    const last = plugin.lastEntry(true);
    const roller = new Roller(plugin, contentEl, {
      formula: change ? change.formula : last ? historyFormula(last, plugin.settings.notation) : '1d20',
      once: change ? { screen: change.screen } : undefined,
      hints: true,
      roll: (formula, screen) => {
        if (change) this.once(formula, change, screen);
        else guard(this.roll(formula, screen));
      },
      changed: () => {
        // Editing the formula drops a roll that is still waiting: its result is for another formula.
        this.turn.next();
        if (this.waiting) this.result?.empty();
        this.waiting = false;
        this.last = null;
      },
    });
    this.roller = roller;
    if (change) {
      window.setTimeout(() => roller.focus(), 0);
      return;
    }

    this.offer(recentOf(plugin.history, 8, plugin.settings.notation), (formula) => {
      roller.set(formula);
      roller.roll();
    });

    const result = contentEl.createDiv({ cls: 'flex-dice-roller-modal-result' });
    this.result = result;
    // A link in a text that came from a table opens its note, which the dialog would cover.
    const follow = (e: MouseEvent) => {
      if (plugin.followLink(e, this.last?.source ?? '') === 'note') this.close();
    };
    result.addEventListener('click', follow);
    result.addEventListener('auxclick', follow);

    if (this.editor) {
      new Setting(contentEl)
        .addButton((button) => button.setButtonText(t('dialog.insertRoll')).onClick(() => this.insertRoll()))
        .addButton((button) =>
          button.setButtonText(t('dialog.insertResult')).onClick(() => {
            if (!roller.check()) return;
            // The roll whose dice are in the air is the one to insert.
            plugin.tray.land();
            // The result of this roll, and not a later one: the dialog waits for the tables to be read.
            guard(after(this.last ?? this.roll(roller.value), (entry) => entry && this.insertResult(entry)));
          }),
        );
    }
    window.setTimeout(() => {
      roller.focus();
      roller.input.select();
    }, 0);
  }

  /** The formula of the field without its flags, the notation that reads it, and the faces of its coins. */
  private read(formula: string): { formula: string; notation: ReturnType<typeof readingNotation>; coin: Faces | null } | null {
    const { plugin } = this;
    const split = splitFormula(formula);
    if ('error' in split) return null;
    return { formula: split.formula, coin: split.coin, notation: readingNotation(split.formula, split.flag, plugin.settings.notation, plugin.names(plugin.activeText()).known) };
  }

  private once(formula: string, { run }: Change, screen: boolean): void {
    const read = this.read(formula);
    if (!read) return;
    this.close();
    run({ ...read, screen });
  }

  /** Rolls the formula. Gives its entry, or null if it did not roll or a newer roll took its place. */
  private roll(formula: string, screen = false): Maybe<HistoryEntry | null> {
    const { plugin, result, roller } = this;
    const id = this.turn.next();
    const source = plugin.activeSource();
    const rolled = plugin.rollTyped(formula, source);
    this.last = null;
    if (isPromise(rolled)) {
      result?.empty();
      result?.createDiv({ cls: 'flex-dice-roller-total', text: '…' });
      this.waiting = true;
    }
    return after(rolled, (done) => {
      if (!this.turn.isCurrent(id)) return null;
      this.waiting = false;
      if ('error' in done) {
        result?.empty();
        roller?.say(done.error, true);
        return null;
      }
      const dice = plugin.thrownOf(done.outcome, done.notation, null, false, done.coin);
      if (screen) plugin.showRoll(done);
      // The result before this one is not seen while the dice are in the air, and its room stays.
      if (dice) result?.addClass('is-flying');
      return plugin.fly(dice, roller, () => {
        result?.removeClass('is-flying');
        const entry = plugin.log(done.formula, done.outcome, done.notation, { source: source || undefined, coin: done.coin ?? undefined });
        // The formula was edited while the dice were in the air: the roll counts, and is not of what the field has now.
        if (!this.turn.isCurrent(id)) return null;
        this.last = entry;
        this.draw(entry, false);
        return entry;
      });
    });
  }

  private draw(entry: HistoryEntry, all: boolean): void {
    const { plugin, result } = this;
    if (!result) return;
    result.empty();
    const drawing = this.slot.begin();
    const options = plugin.drawOptions((holder, text) => plugin.renderMarkdown(holder, text, entry.source ?? '', drawing));
    drawCard(result, entry, { open: true, all }, plugin.settings.notation, options, {
      showAll: () => this.draw(entry, true),
      copy: () => plugin.copyEntry(entry),
      edit: () =>
        plugin.editEntry(entry, (made) => {
          this.last = made;
          this.draw(made, false);
        }),
    });
  }

  private insertRoll(): void {
    const { roller, plugin } = this;
    const read = roller?.check() ? this.read(roller.value) : null;
    if (!read) return;
    this.insert((editor) => plugin.insertAt(editor, (lines, line) => insertRollCode(read.formula, read.notation, plugin.settings.notation, lines, line, read.coin)));
  }

  private insertResult(entry: HistoryEntry): void {
    this.insert((editor) => this.plugin.insertResult(editor, entry, entry.source ?? ''));
  }

  /** Writes into the note of the dialog, and closes. The note may have been closed while a roll waited for its tables. */
  private insert(write: (editor: Editor) => void): void {
    const { editor } = this;
    if (!editor || !this.app.workspace.getLeavesOfType('markdown').some((leaf) => leaf.view instanceof MarkdownView && leaf.view.editor === editor)) return;
    write(editor);
    this.close();
    editor.focus();
  }

  /** A button for each of the last formulas. With none, there is no line for them. */
  private offer(formulas: readonly string[], use: (formula: string) => void) {
    if (formulas.length === 0) return;
    const line = this.contentEl.createDiv({ cls: 'flex-dice-roller-recent' });
    line.createSpan({ cls: 'flex-dice-roller-label', text: t('dialog.recent') });
    for (const text of formulas) line.createEl('button', { attr: { type: 'button' }, text }).onclick = () => use(text);
  }

  onClose() {
    this.plugin.tray.land();
    this.turn.stop();
    this.roller?.close();
    this.owner.unload();
    this.contentEl.empty();
  }
}
