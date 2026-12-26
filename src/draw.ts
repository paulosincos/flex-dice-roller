/** Draws the lines of a roll: in a note, in the roll dialog and in a card of the history. */
import { setIcon } from 'obsidian';
import type { Highlight } from 'diceglot';
import type { ValueOptions } from './format.ts';
import { listSeparator } from './format.ts';
import { SHOWN_DICE } from './history.ts';
import { t } from './i18n.ts';
import { resultSign } from './lines.ts';
import type { Line, Piece } from './lines.ts';
import { cutPieces, hasDice, inBoxes, lineValue } from './text.ts';
import type { RollData } from './text.ts';

/** Draws `text` as Markdown into `holder`. */
export type DrawMarkdown = (holder: HTMLElement, text: string) => void;

const HIGHLIGHTS = ['is-max', 'is-min', 'is-mixed'];
const SIGNS = { max: '▲', min: '▼', mixed: '▲▼' } as const;

/** Gives `el` the class of a highlight, or none. */
export function markHighlight(el: HTMLElement, highlight: Highlight): void {
  el.removeClass(...HIGHLIGHTS);
  if (highlight) el.addClass(`is-${highlight}`);
}

/** The sign of a critical, so the color does not say it alone. */
function drawSign(el: HTMLElement, highlight: Highlight): void {
  if (!highlight) return;
  el.createSpan({ cls: 'flex-dice-roller-sign', text: SIGNS[highlight], attr: { role: 'img', 'aria-label': t(`critical.${highlight}`) } });
}

/** The dice of a breakdown. `signs`: the criticals are marked on the dice, because the result does not say which one it was. */
export function drawPieces(el: HTMLElement, pieces: readonly Piece[], signs: boolean): void {
  for (const piece of pieces) {
    if (typeof piece === 'string') el.appendText(piece);
    else if (piece.dropped) el.createEl('del', { cls: 'flex-dice-roller-die is-dropped', text: piece.die });
    else {
      const die = el.createSpan({ cls: 'flex-dice-roller-die', text: piece.die });
      if (signs && piece.critical) {
        markHighlight(die, piece.critical);
        drawSign(die, piece.critical);
      }
    }
  }
}

export interface DrawOptions extends ValueOptions {
  /** The dice before each result. */
  dice: boolean;
  /** The most dice of each result; the others are a number. */
  maxDice?: number;
  /** The most results; the others are a number. */
  maxResults?: number;
  /** Draws the texts that came from a table. */
  markdown: DrawMarkdown | null;
}

/** The value of a line, with the sign of its critical. */
export function drawValue(el: HTMLElement, roll: Pick<RollData, 'average'>, line: Line, options: DrawOptions): void {
  const text = lineValue(roll, line, options);
  if (line.value.kind === 'text' && options.markdown) options.markdown(el.createSpan({ cls: 'flex-dice-roller-table-cell' }), text);
  else el.appendText(text);
  drawSign(el, resultSign(line));
}

/** The note that a text came from, as a link. */
function drawSource(el: HTMLElement, line: Line): void {
  if (!line.cite || !line.from) return;
  const name = line.from.replace(/#\^[\w-]+$/, '').replace(/^#/, '').split('/').pop()?.replace('#', ' › ') ?? '';
  el.createEl('a', { cls: 'internal-link flex-dice-roller-from', text: name === '' ? t('pick.here') : name, href: line.from, attr: { 'data-href': line.from } });
}

/** Texts of notes, one below the other, each one with the link of where it came from. */
function drawBoxes(el: HTMLElement, roll: Omit<RollData, 'formula'>, options: DrawOptions, max: number): void {
  const shown = roll.lines.length > max + 1 ? roll.lines.slice(0, max) : roll.lines;
  for (const line of shown) {
    const box = el.createDiv({ cls: 'flex-dice-roller-box' });
    const text = box.createDiv({ cls: 'flex-dice-roller-box__text' });
    const value = lineValue(roll, line, options);
    if (options.markdown) options.markdown(text, value);
    else text.setText(value);
    drawSource(box, line);
  }
  if (shown.length < roll.lines.length) el.createDiv({ cls: 'flex-dice-roller-rolled', text: `+${roll.lines.length - shown.length}` });
}

/** One result: its label, its dice when they are asked for, and its value. */
export function drawLine(el: HTMLElement, roll: Pick<RollData, 'average'>, line: Line, options: DrawOptions): void {
  const item = el.createSpan({ cls: 'flex-dice-roller-item' });
  markHighlight(item, line.highlight);
  const dice = options.dice && hasDice(line.pieces) ? line.pieces : null;
  // What must not be parted by the end of a line: `Attack: 22` and `= 8`.
  const kept = () => item.createSpan({ cls: line.value.kind === 'text' ? '' : 'flex-dice-roller-together' });
  if (dice) {
    const rolled = item.createSpan({ cls: 'flex-dice-roller-rolled' });
    if (line.label) rolled.appendText(`${line.label}: `);
    drawPieces(rolled, cutPieces(dice, options.maxDice ?? SHOWN_DICE), resultSign(line) === null);
    item.appendText(' ');
  }
  const end = kept();
  if (dice) end.createSpan({ cls: 'flex-dice-roller-rolled', text: '→ ' });
  else if (line.label) end.createSpan({ cls: 'flex-dice-roller-item-label', text: `${line.label}: ` });
  drawValue(end.createSpan({ cls: 'flex-dice-roller-value' }), roll, line, options);
  if (line.cite) {
    item.appendText(' ');
    drawSource(item, line);
  }
}

/** Every result one after the other, as in a note, and then what the engine says about them. */
export function drawLines(el: HTMLElement, roll: Omit<RollData, 'formula'>, options: DrawOptions): void {
  const max = options.maxResults ?? Infinity;
  if (inBoxes(roll)) {
    drawBoxes(el, roll, options, max);
    return;
  }
  // One more than the limit takes the same room as the number of the ones left out.
  const shown = roll.lines.length > max + 1 ? roll.lines.slice(0, max) : roll.lines;
  const separator = listSeparator(roll.lines);
  if (options.dice && roll.whole && hasDice(roll.whole)) {
    const rolled = el.createSpan({ cls: 'flex-dice-roller-rolled' });
    drawPieces(rolled, cutPieces(roll.whole, options.maxDice ?? SHOWN_DICE), true);
    rolled.appendText(' → ');
  }
  shown.forEach((line, i) => {
    if (i > 0) el.createSpan({ cls: 'flex-dice-roller-rolled', text: separator });
    drawLine(el, roll, line, options);
  });
  if (shown.length < roll.lines.length) el.createSpan({ cls: 'flex-dice-roller-rolled', text: `${separator}+${roll.lines.length - shown.length}` });
  if (roll.notes.length > 0) el.createSpan({ cls: 'flex-dice-roller-notes', text: ` - ${roll.notes.join(', ')}` });
}

/** The formula, before the result. */
export function drawFormula(el: HTMLElement, formula: string): void {
  el.createSpan({ cls: 'flex-dice-roller-formula', text: formula });
}

/** What the settings say about the color of the icon. */
export interface IconColors {
  /** The one that was chosen, as `#rrggbb`; empty for the automatic one. */
  iconColor: string;
  /** The one of the 3D dice, which the automatic one follows. */
  diceColor: string;
}

/** The icon of a roll. A color that was chosen is used as it is, and the one of the dice gets closer to the text, to be seen in any theme. */
export function drawIcon(el: HTMLElement, icon: string, { iconColor, diceColor }: IconColors): HTMLElement {
  const holder = el.createSpan({ cls: 'flex-dice-roller-button' });
  if (iconColor) holder.setCssStyles({ color: iconColor });
  else if (diceColor) holder.setCssProps({ '--flex-dice-roller-icon-auto': `color-mix(in srgb, ${diceColor} 60%, var(--text-normal))` });
  setIcon(holder, icon);
  return holder;
}

/** The results without their dice: one is large, and several are chips. */
export function drawResults(el: HTMLElement, roll: Omit<RollData, 'formula'>, options: DrawOptions, max: number, more: () => void): void {
  const { lines } = roll;
  if (inBoxes(roll)) {
    drawBoxes(el.createDiv({ cls: 'flex-dice-roller-boxes is-short' }), roll, options, max);
    return;
  }
  if (lines.length === 1) {
    const total = el.createDiv({ cls: 'flex-dice-roller-total' });
    markHighlight(total, lines[0].highlight);
    if (lines[0].label) total.createSpan({ cls: 'flex-dice-roller-item-label', text: `${lines[0].label}: ` });
    drawValue(total, roll, lines[0], options);
  } else {
    const chips = el.createDiv({ cls: 'flex-dice-roller-chips' });
    // One more chip than the limit takes the same room as the number of the ones left out.
    const shown = lines.length > max + 1 ? lines.slice(0, max) : lines;
    for (const line of shown) {
      const chip = chips.createSpan({ cls: line.value.kind === 'text' ? 'flex-dice-roller-chip is-text' : 'flex-dice-roller-chip' });
      markHighlight(chip, line.highlight);
      if (line.label) chip.createSpan({ cls: 'flex-dice-roller-item-label', text: `${line.label} ` });
      drawValue(chip, roll, line, options);
    }
    if (shown.length < lines.length) {
      const rest = chips.createEl('button', { cls: 'flex-dice-roller-chip is-more', text: `+${lines.length - shown.length}`, attr: { type: 'button', 'aria-label': t('view.showAll') } });
      rest.addEventListener('click', (e) => {
        e.stopPropagation();
        more();
      });
    }
  }
  if (roll.notes.length > 0) el.createDiv({ cls: 'flex-dice-roller-notes', text: roll.notes.join(', ') });
}

/** One line for each result, with its dice. `all`: every die, however many. */
export function drawDetail(el: HTMLElement, roll: Omit<RollData, 'formula'>, options: DrawOptions, all: boolean, showAll: () => void): void {
  const box = el.createDiv({ cls: 'flex-dice-roller-detail' });
  if (inBoxes(roll)) {
    drawBoxes(box, roll, options, Infinity);
    return;
  }
  const max = all ? Infinity : SHOWN_DICE;
  let hidden = false;
  const dice = (pieces: readonly Piece[]) => {
    if (pieces.filter((piece) => typeof piece !== 'string').length > max) hidden = true;
    return cutPieces(pieces, max);
  };
  if (roll.whole && hasDice(roll.whole)) drawPieces(box.createDiv({ cls: 'flex-dice-roller-detail-line flex-dice-roller-rolled' }), dice(roll.whole), true);
  for (const line of roll.lines) {
    const row = box.createDiv({ cls: 'flex-dice-roller-detail-line' });
    if (line.pieces) dice(line.pieces);
    drawLine(row, roll, line, { ...options, dice: true, maxDice: max });
  }
  if (roll.notes.length > 0) box.createDiv({ cls: 'flex-dice-roller-notes', text: roll.notes.join(', ') });
  if (hidden) {
    const more = box.createEl('button', { cls: 'flex-dice-roller-more', text: t('view.showAll'), attr: { type: 'button' } });
    more.addEventListener('click', (e) => {
      e.stopPropagation();
      showAll();
    });
  }
}
