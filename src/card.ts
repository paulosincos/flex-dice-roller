/** A card of the history: closed, the formula and the results; open, each result with its dice. */
import { setIcon } from 'obsidian';
import { drawDetail, drawResults } from './draw.ts';
import type { DrawOptions } from './draw.ts';
import { clockText } from './entries.ts';
import { SHOWN_DICE, SHOWN_RESULTS, isPinned, notationLabel } from './history.ts';
import type { HistoryEntry } from './entry.ts';
import { t } from './i18n.ts';
import type { SelectableNotation } from './notation.ts';
import { pickTexts } from './picks.ts';
import { formulaText } from './text.ts';
import { appLink, changedIcon, noteName } from './ui.ts';

/** What a card can ask for. */
export interface CardActions {
  /** Without it the card is always as it is. */
  toggle?: () => void;
  /** Every result and every die, however many. */
  showAll: () => void;
  again?: () => void;
  copy: () => void;
  use?: () => void;
  /** Opens the editor, or says why the roll cannot be edited. */
  edit?: () => void;
  /** Goes to another card; undefined when it is not in the history. */
  go?: (id: string) => (() => void) | undefined;
  /** Shows the other actions in a menu at this place. */
  more?: (at: { x: number; y: number }) => void;
  openNote?: (path: string) => void;
}

export interface CardState {
  open: boolean;
  all: boolean;
}

export function drawCard(list: HTMLElement, entry: HistoryEntry, state: CardState, selected: SelectableNotation, options: DrawOptions, actions: CardActions): HTMLElement {
  const card = list.createDiv({ cls: 'flex-dice-roller-card', attr: { 'data-id': entry.id } });
  card.toggleClass('is-open', state.open);
  card.toggleClass('is-undone', entry.undone === true);
  const { toggle, again, use, edit, go, more, openNote } = actions;
  if (toggle) card.addEventListener('click', (e) => {
    const on = e.targetNode;
    if (on?.instanceOf(Element) && on.closest('a, button')) return;
    // Selecting a text to copy it is not a click on the card.
    if (card.win.getSelection()?.toString()) return;
    toggle();
  });

  const head = card.createDiv({ cls: 'flex-dice-roller-card__head' });
  const name = (el: HTMLElement) => {
    if (entry.label) el.createDiv({ cls: 'flex-dice-roller-card__label', text: entry.label });
    el.appendText(entry.roll ? formulaText({ formula: entry.formula, ...entry.roll }) : entry.formula);
  };
  if (!toggle) name(head.createDiv({ cls: 'flex-dice-roller-card__formula' }));
  else {
    const formula = head.createEl('button', { cls: 'flex-dice-roller-card__formula', attr: { type: 'button', 'aria-expanded': String(state.open), title: t(state.open ? 'view.hideDice' : 'view.showDice') } });
    name(formula);
    formula.addEventListener('click', toggle);
  }
  if (isPinned(entry)) setIcon(head.createSpan({ cls: 'flex-dice-roller-card__pin' }), 'pin');
  if (again) {
    const button = head.createEl('button', { cls: 'clickable-icon flex-dice-roller-card__again', attr: { type: 'button', 'aria-label': t('view.again') } });
    setIcon(button, 'rotate-ccw');
    button.addEventListener('click', again);
  }

  const body = card.createDiv({ cls: 'flex-dice-roller-card__body' });
  if (!entry.roll) {
    const { total, breakdown } = entry.old ?? { total: '', breakdown: '' };
    body.createDiv({ cls: total.length > 12 ? 'flex-dice-roller-old' : 'flex-dice-roller-total', text: total });
    if (state.open && breakdown !== '' && breakdown !== total) body.createDiv({ cls: 'flex-dice-roller-detail flex-dice-roller-rolled', text: breakdown });
  } else if (state.open) {
    drawDetail(body, entry.roll, options, state.all, actions.showAll);
    for (const text of pickTexts(entry.roll.picks)) body.createDiv({ cls: 'flex-dice-roller-meta', text });
    if (entry.cut) body.createDiv({ cls: 'flex-dice-roller-meta', text: entry.table ? t('view.cutText') : t('view.cut', { count: SHOWN_DICE }) });
  } else drawResults(body, entry.roll, options, SHOWN_RESULTS, toggle ?? actions.showAll);

  const meta = card.createDiv({ cls: 'flex-dice-roller-meta' });
  const facts: ((el: HTMLElement) => void)[] = [(el) => el.appendText(clockText(entry.at, Date.now()))];
  const { source } = entry;
  if (source && openNote) facts.push((el) => void appLink(el, noteName(source), () => openNote(source)));
  const label = entry.table ? null : notationLabel(entry, selected);
  if (label !== null) facts.push((el) => el.appendText(label));
  // The other roll of an edit, with a link while it is there.
  const other = (id: string, text: string) => {
    const run = go?.(id);
    facts.push((el) => {
      const mark = el.createEl(run ? 'a' : 'span', { cls: 'flex-dice-roller-mark', text, ...(run ? { href: '#' } : {}) });
      if (run)
        mark.addEventListener('click', (e) => {
          e.preventDefault();
          run();
        });
    });
  };
  if (entry.from) other(entry.from.id, t('view.editedFrom', { result: entry.from.text }));
  if (entry.edited) other(entry.edited, t('view.edited'));
  if (entry.undone) facts.push((el) => el.createSpan({ cls: 'flex-dice-roller-mark', text: t('view.undone') }));
  facts.forEach((fact, i) => {
    if (i > 0) meta.appendText(' · ');
    fact(meta);
  });

  if (state.open) {
    const row = card.createDiv({ cls: 'flex-dice-roller-card__actions' });
    const button = (text: string, icon: string, action: () => void) => {
      const el = row.createEl('button', { attr: { type: 'button' } });
      setIcon(el.createSpan({ cls: 'flex-dice-roller-card__icon' }), icon);
      el.createSpan({ text });
      el.addEventListener('click', action);
      return el;
    };
    button(t('view.copy'), 'copy', actions.copy);
    if (edit) button(t('edit.title'), changedIcon(), edit);
    if (use && !entry.table) button(t('view.use'), 'text-cursor-input', use);
    if (more) {
      const el = row.createEl('button', { cls: 'flex-dice-roller-card__more', attr: { type: 'button', 'aria-label': t('menu.more') } });
      setIcon(el, 'more-horizontal');
      el.addEventListener('click', () => {
        const box = el.getBoundingClientRect();
        more({ x: box.left, y: box.bottom });
      });
    }
  }
  return card;
}
