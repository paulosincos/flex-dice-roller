/**
 * The editor of a roll that was made: a line for each part of its formula, with the dice it has, and what will happen
 * to each of them. Only what is missing is rolled. A dialog on a computer, and a sheet on a phone.
 */
import { Menu, Modal, Platform, Setting, setIcon } from 'obsidian';
import type { Outcome, PreviewDie, Redistribute, RollPart } from 'diceglot';
import type FlexDiceRollerPlugin from '../main.ts';
import type { Before } from './dice/thrown.ts';
import { REDISTRIBUTE, editedFormula, errorOf, freshOf, isChanged, newRow, partsFrom, previewOf, rowsOf, step, typed, written } from './edit.ts';
import type { Chip, Row, Summary } from './edit.ts';
import type { NotationName } from './engine.ts';
import { t } from './i18n.ts';
import { messageText, symbolText } from './messages.ts';
import { Turn, after, isPromise } from './tables.ts';
import { guard, nameField } from './ui.ts';

/** The roll to edit. */
export interface Editable {
  formula: string;
  notation: NotationName;
  parts: RollPart[];
  /** The note its names and its tables are read from, and its text. */
  source: string;
  text: () => string;
}

/** What the edit gives: a roll like any other. */
export interface Edited {
  formula: string;
  outcome: Outcome;
  notation: NotationName;
  /** What tells the new dice from the ones it had. */
  before: Before;
}

/** What is drawn of a part, to change it with no change of the field that has the keyboard. */
interface Drawn {
  dice: HTMLElement;
  error: HTMLElement;
  input: HTMLInputElement | null;
  steps: { button: HTMLButtonElement; by: 1 | -1 }[];
}

let made = 0;

export class EditModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly roll: Editable;
  private readonly done: (edited: Edited) => void;
  private rows: Row[];
  private drawn: Drawn[] = [];
  private list!: HTMLElement;
  private summary!: HTMLElement;
  private reset!: HTMLButtonElement;
  private go!: HTMLButtonElement;
  private readonly turn = new Turn();
  /** A start for the ids of this window, for the errors that a field points at. */
  private readonly id = `flex-dice-roller-edit-${made++}`;

  constructor(plugin: FlexDiceRollerPlugin, roll: Editable, done: (edited: Edited) => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.roll = roll;
    this.done = done;
    this.rows = rowsOf(roll.parts);
  }

  onOpen(): void {
    const { contentEl, plugin } = this;
    this.titleEl.setText(t('edit.title'));
    contentEl.addClass('flex-dice-roller-edit');
    contentEl.createDiv({ cls: 'flex-dice-roller-edit__formula', text: this.roll.formula });
    this.list = contentEl.createDiv({ cls: 'flex-dice-roller-edit__parts' });
    // What is for the whole roll is below its own line.
    const foot = contentEl.createDiv({ cls: 'flex-dice-roller-edit__foot' });
    const lost = new Setting(foot).setName(t('edit.lost'));
    lost.addDropdown((dropdown) => {
      nameField(lost, dropdown.selectEl);
      for (const choice of REDISTRIBUTE) dropdown.addOption(choice, t(`edit.${choice}`));
      dropdown.setValue(plugin.settings.redistribute).onChange((value) => {
        plugin.settings.redistribute = value as Redistribute;
        guard(plugin.saveSettings());
        this.refresh();
      });
    });
    this.summary = foot.createDiv({ cls: 'flex-dice-roller-status flex-dice-roller-edit__summary', attr: { role: 'status' } });
    const buttons = foot.createDiv({ cls: 'flex-dice-roller-edit__buttons' });
    this.reset = buttons.createEl('button', { text: t('edit.reset'), attr: { type: 'button' } });
    this.reset.addEventListener('click', () => {
      this.rows = rowsOf(this.roll.parts);
      this.draw();
    });
    // It always has the same name: how many dice are rolled is in the line above it.
    this.go = buttons.createEl('button', { cls: 'mod-cta', text: t('edit.apply'), attr: { type: 'button' } });
    this.go.addEventListener('click', () => this.run());
    this.draw();
    // On a touch device the keyboard opens only when a field is touched.
    if (!Platform.isMobile) window.setTimeout(() => this.drawn[0]?.input?.focus(), 0);
    else window.setTimeout(() => (contentEl.doc.activeElement as HTMLElement | null)?.blur(), 0);
  }

  private focus(row: number): void {
    if (!Platform.isMobile) this.drawn[row]?.input?.focus();
  }

  private insert(at: number): void {
    this.rows.splice(at, 0, newRow());
    this.draw();
    // Nothing else can be done with an empty part, so here a field opens the keyboard on a phone too.
    this.drawn[at]?.input?.focus();
  }

  private move(from: number, to: number): void {
    this.rows.splice(to, 0, ...this.rows.splice(from, 1));
    this.draw();
    this.focus(to);
  }

  /** A line where a part can be put, with its button in the middle. */
  private gap(at: number): void {
    const last = at === this.rows.length;
    // On a phone the parts are close to each other, and the menu of each one puts another before it.
    if (Platform.isPhone && !last) return;
    const button = this.list.createDiv({ cls: 'flex-dice-roller-edit__gap' }).createEl('button', { cls: 'flex-dice-roller-edit__insert', attr: { type: 'button' } });
    setIcon(button, 'plus');
    button.setAttr('aria-label', t(last ? 'edit.add' : 'edit.insertHere'));
    button.addEventListener('click', () => this.insert(at));
  }

  private remove(at: number): void {
    // A part that was never rolled has nothing to come back for.
    const { part } = this.rows[at];
    if (part) this.rows[at] = { ...this.rows[at], removed: true };
    else this.rows.splice(at, 1);
    this.draw();
    // The button that was pressed is gone, and the keyboard stays near it.
    if (Platform.isMobile) return;
    if (part) this.list.findAll('.flex-dice-roller-edit__part')[at]?.find('button')?.focus();
    else this.focus(Math.min(at, this.rows.length - 1));
  }

  /** Draws the parts again: how many there are, or their order, is another. */
  private draw(): void {
    this.list.empty();
    const symbols = this.roll.notation === 'narrative';
    this.drawn = this.rows.map((row, i): Drawn => {
      this.gap(i);
      const el = this.list.createDiv({ cls: 'flex-dice-roller-edit__part', attr: { role: 'group', 'aria-label': t('edit.part', { n: i + 1 }) } });
      el.toggleClass('is-removed', row.removed);
      const line = el.createDiv({ cls: 'flex-dice-roller-edit__line' });
      const errorId = `${this.id}-${i}`;
      const icon = (name: string, label: string, run: () => void, parent = line) => {
        const button = parent.createEl('button', { cls: 'clickable-icon', attr: { type: 'button', 'aria-label': label } });
        setIcon(button, name);
        button.addEventListener('click', run);
        return button;
      };
      const steps: Drawn['steps'] = [];
      let input: HTMLInputElement | null = null;
      // Dice of symbols are not added, so they have no sign.
      const shown = () => (symbols ? row.text : written(this.rows[i], i === 0));
      if (row.removed) {
        line.createEl('s', { cls: 'flex-dice-roller-edit__text', text: shown() });
        icon('undo-2', t('edit.restore'), () => {
          this.rows[i] = { ...this.rows[i], removed: false };
          this.draw();
          this.focus(i);
        });
      } else {
        // "−" and "+" are of the number, so they are joined to its field, away from what adds and removes a part.
        const box = line.createDiv({ cls: 'flex-dice-roller-edit__field' });
        const field = box.createEl('input', {
          type: 'text',
          cls: 'flex-dice-roller-input flex-dice-roller-edit__text',
          attr: { 'aria-label': t('edit.part', { n: i + 1 }), 'aria-describedby': errorId, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'go' },
        });
        input = field;
        field.value = shown();
        field.addEventListener('input', () => {
          this.rows[i] = typed(this.rows[i], field.value);
          this.refresh();
        });
        field.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' || e.isComposing) return;
          e.preventDefault();
          if (!this.go.disabled) this.run();
        });
        for (const by of [-1, 1] as const) {
          const button = icon(by < 0 ? 'minus' : 'plus', t(by < 0 ? 'edit.less' : 'edit.more'), () => {
            this.rows[i] = step(this.rows[i], by) ?? this.rows[i];
            field.value = shown();
            this.refresh();
          }, box);
          if (by < 0) box.prepend(button);
          steps.push({ button, by });
        }
        const more = icon('more-horizontal', t('menu.more'), () => {
          const at = more.getBoundingClientRect();
          const menu = new Menu()
            .addItem((item) => item.setTitle(t('setting.moveUp')).setIcon('arrow-up').setDisabled(i === 0).onClick(() => this.move(i, i - 1)))
            .addItem((item) => item.setTitle(t('setting.moveDown')).setIcon('arrow-down').setDisabled(i === this.rows.length - 1).onClick(() => this.move(i, i + 1)));
          if (Platform.isPhone) menu.addItem((item) => item.setTitle(t('edit.insert')).setIcon('plus').onClick(() => this.insert(i)));
          menu.showAtPosition({ x: at.left, y: at.bottom }, el.doc);
        });
        icon('trash-2', t('edit.remove'), () => this.remove(i));
      }
      return { dice: el.createDiv({ cls: 'flex-dice-roller-edit__dice' }), error: el.createDiv({ cls: 'flex-dice-roller-status is-error', attr: { id: errorId } }), input, steps };
    });
    this.gap(this.rows.length);
    this.refresh();
  }

  /** Shows what the roll will do now. */
  private refresh(): void {
    const { rows, plugin, roll, drawn } = this;
    this.turn.next();
    rows.forEach((row, i) => {
      for (const { button, by } of drawn[i].steps) button.disabled = step(row, by) === null;
    });
    const changed = isChanged(rows, roll.parts);
    this.reset.disabled = !changed;
    const shown = previewOf(rows, roll.notation, plugin.settings.redistribute, plugin.defaults());
    if ('error' in shown) {
      this.fail(messageText(shown.error), shown.row);
      this.go.disabled = true;
      return;
    }
    this.fail('', null);
    shown.chips.forEach((chips, i) => this.drawDice(drawn[i].dice, i, chips));
    this.go.disabled = !changed;
    // What only the roll tells, such as the dice of a saved formula, may need more dice than these.
    this.summary.setText(changed ? this.sum(shown.summary) + (shown.unknown ? ` ${t('edit.unknown')}` : '') : t('edit.hint'));
  }

  private sum(summary: Summary): string {
    const facts = [t('edit.kept', { count: summary.kept })];
    for (const key of ['moved', 'new', 'discarded'] as const) if (summary[key] > 0) facts.push(t(`edit.${key}`, { count: summary[key] }));
    return facts.join(' · ');
  }

  /** Shows an error at its part, or below the parts; an empty text takes it away. */
  private fail(text: string, row: number | null): void {
    this.drawn.forEach(({ error, input }, i) => {
      const own = i === row ? text : '';
      if (error.textContent !== own) error.setText(own);
      input?.setAttr('aria-invalid', String(own !== ''));
    });
    this.summary.toggleClass('is-error', text !== '' && row === null);
    this.summary.setText(row === null ? text : '');
  }

  private face(die: PreviewDie): string {
    const one = (rolls: readonly number[]) => rolls.join('→');
    const face = die.symbols ? die.symbols.map(symbolText).join(' + ') || '–' : one(die.rolls);
    return [face, ...die.explosions.map(({ rolls }) => one(rolls))].join('! ');
  }

  private drawDice(holder: HTMLElement, r: number, chips: readonly Chip[]): void {
    // A click on a die draws the dice again, and it keeps the keyboard.
    const active = holder.doc.activeElement;
    const focused = holder.contains(active) ? active?.getAttribute('data-own') : null;
    holder.empty();
    const name = (row: number) => this.rows[row].text || t('edit.part', { n: row + 1 });
    for (const chip of chips) {
      const cls = `flex-dice-roller-chip flex-dice-roller-edit__die is-${chip.state}`;
      if (chip.state === 'new') {
        holder.createSpan({ cls, text: '?', attr: { role: 'img', 'aria-label': t('edit.dieNew') } });
        continue;
      }
      const face = this.face(chip.die);
      if (chip.state === 'moved') {
        // The words are the same for the eyes and for a screen reader.
        holder.createSpan({ cls, text: chip.from === r ? face : t('edit.dieFrom', { die: face, part: name(chip.from) }) });
        continue;
      }
      const text = chip.state === 'gone' ? t('edit.dieTo', { die: face, part: name(chip.to) }) : face;
      const { own } = chip;
      // A die that already lost its place cannot be taken out.
      if (own === null || (chip.state === 'discarded' && !chip.out)) {
        holder.createEl('s', { cls, text, attr: { 'aria-label': t('edit.dieOut', { die: face }) } });
        continue;
      }
      const out = chip.state === 'discarded';
      const label = chip.state === 'gone' ? text : t(out ? 'edit.dieOut' : 'edit.dieStays', { die: face });
      const button = holder.createEl('button', { cls, attr: { type: 'button', 'aria-pressed': String(out), 'aria-label': label, 'data-own': String(own) } });
      button.createEl(out ? 's' : 'span', { text });
      button.addEventListener('click', () => {
        const row = this.rows[r];
        this.rows[r] = { ...row, out: row.out.includes(own) ? row.out.filter((i) => i !== own) : [...row.out, own] };
        this.refresh();
      });
    }
    if (focused !== null && focused !== undefined) holder.find(`[data-own="${focused}"]`)?.focus({ preventScroll: true });
  }

  private run(): void {
    const { plugin, roll, rows } = this;
    const id = this.turn.next();
    const work = plugin.rollParts(partsFrom(rows), roll.notation, roll.source, roll.text);
    if (isPromise(work)) {
      this.go.disabled = true;
      this.summary.setText('…');
    }
    guard(
      after(work, (result) => {
        // The window closed, or something changed while a table was read.
        if (!this.turn.isCurrent(id)) return;
        this.go.disabled = false;
        if ('error' in result) {
          const at = result.detail ? errorOf(result.detail, rows) : null;
          const row = at?.row ?? null;
          this.fail(at ? messageText(at.error) : result.error, row);
          if (row !== null) this.focus(row);
          return;
        }
        this.close();
        const { outcome } = result;
        this.done({
          formula: editedFormula(outcome, roll.formula, roll.notation, plugin.defaults()),
          outcome,
          notation: roll.notation,
          before: { parts: roll.parts, fresh: roll.notation === 'narrative' ? freshOf(rows, roll.notation, plugin.settings.redistribute) : null },
        });
      }),
    );
  }

  onClose(): void {
    this.turn.stop();
    this.contentEl.empty();
  }
}
