/** The details of a roll in a note: next to it on a computer and on a tablet, at the bottom of a phone. */
import { Menu, Modal, Platform, setIcon } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { drawDetail } from './draw.ts';
import { t } from './i18n.ts';
import { pickTexts } from './picks.ts';
import type { Action, Shown, Spot } from './spot.ts';
import { MarkdownSlot } from './ui.ts';

/** Where the details open: next to this place, which is read again when they change size. */
export type Anchor = () => DOMRect | null;

export interface Open {
  /** The keyboard goes into the details, and back to where it was when they close. */
  focus?: boolean;
  /** With every action in sight, for a finger; or else with the main ones and a menu. */
  full?: boolean;
  /** A click does not roll, so the details do. */
  again?: boolean;
}

/** How far the details are from the roll and from the border of the window, in pixels. */
const GAP = 6;

/** The id of the title of the details, for a screen reader. Only one is open at a time. */
const TITLE = 'flex-dice-roller-details-title';

/** Shows the actions as a menu of Obsidian. */
export function openMenu(actions: readonly Action[], at: { x: number; y: number }, doc: Document): Menu {
  const menu = new Menu();
  for (const group of ['roll', 'result', 'note'] as const) {
    for (const action of actions) {
      if (action.group === group) menu.addItem((item) => item.setSection(group).setTitle(action.title).setIcon(action.icon).onClick(action.run));
    }
  }
  menu.showAtPosition(at, doc);
  return menu;
}

/** The content of the details, the same in both shapes. It is drawn again when the roll changes. */
class Content {
  private readonly slot: MarkdownSlot;
  private readonly close: () => void;
  private all = false;
  private last: { state?: Shown; error?: string; pending?: boolean } = {};
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly el: HTMLElement;
  private readonly spot: Spot;
  private readonly open: Open;
  private readonly drawn: () => void;

  constructor(plugin: FlexDiceRollerPlugin, el: HTMLElement, spot: Spot, open: Open, drawn: () => void) {
    this.plugin = plugin;
    this.el = el;
    this.spot = spot;
    this.open = open;
    this.drawn = drawn;
    this.slot = new MarkdownSlot(plugin);
    if (spot.mod) {
      this.close = () => undefined;
      const checked = spot.table ? null : plugin.checkInline(spot.inline, spot.place.text);
      this.show(checked && 'error' in checked ? { error: checked.error } : {});
    } else {
      this.close = spot.open({
        show: (state) => this.show({ state }),
        pending: () => this.show({ ...this.last, pending: true }),
        fail: (error) => this.show({ error }),
      });
    }
  }

  private show(what: typeof this.last): void {
    this.last = what;
    this.draw();
  }

  stop(): void {
    this.close();
    this.slot.end();
  }

  private draw(): void {
    const { el, spot, last, open } = this;
    // What is drawn again takes the focus with it.
    const buttons = Array.from(el.querySelectorAll('button'));
    const focused = buttons.findIndex((button) => button === el.doc.activeElement);
    const id = focused < 0 ? null : buttons[focused].getAttribute('data-action');
    const tall = last.pending ? (el.querySelector<HTMLElement>('.flex-dice-roller-details__result')?.offsetHeight ?? 0) : 0;
    el.empty();
    const data = last.state?.data ?? null;
    el.createDiv({ cls: 'flex-dice-roller-details__formula', text: spot.formulaOf(data), attr: { id: TITLE } });
    const result = el.createDiv({ cls: 'flex-dice-roller-details__result' });
    if (last.pending) {
      result.setText('…');
      // It keeps its size, so its buttons stay under the mouse.
      if (tall > 0) result.setCssStyles({ minHeight: `${tall}px` });
    }
    else if (last.error !== undefined) result.createDiv({ cls: 'flex-dice-roller-details__error', text: t('tip.cantRoll', { error: last.error }) });
    else if (data) {
      const drawing = this.slot.begin();
      const { rounding, signed } = spot.options();
      const markdown = (holder: HTMLElement, text: string) => this.plugin.renderMarkdown(holder, text, spot.place.path, drawing);
      if (spot.why !== null) result.createDiv({ cls: 'flex-dice-roller-details__note', text: spot.why });
      if (data.average) result.createDiv({ cls: 'flex-dice-roller-details__note', text: t('details.average') });
      drawDetail(result, data, { rounding, signed, dice: true, markdown }, this.all, () => {
        this.all = true;
        this.draw();
      });
      for (const text of pickTexts(data.picks)) result.createDiv({ cls: 'flex-dice-roller-details__note', text });
      if (data.warning) result.createDiv({ cls: 'flex-dice-roller-details__note is-warning', text: t('tip.warning', { warning: data.warning }) });
    } else if (last.state?.raw) result.setText(last.state.raw);
    else result.createDiv({ cls: 'flex-dice-roller-details__note', text: t(spot.mod ? 'details.mod' : 'details.none') });

    const actions = spot.actions(open.full === true || open.again === true);
    const row = el.createDiv({ cls: open.full ? 'flex-dice-roller-details__list' : 'flex-dice-roller-details__buttons' });
    const button = (action: Pick<Action, 'id' | 'icon' | 'title'>, run: (button: HTMLElement) => void) => {
      const b = row.createEl('button', { cls: `flex-dice-roller-details__action is-${action.id}`, attr: { type: 'button', 'data-action': action.id } });
      setIcon(b.createSpan({ cls: 'flex-dice-roller-card__icon' }), action.icon);
      b.createSpan({ text: action.title });
      b.addEventListener('click', () => run(b));
      return b;
    };
    /** After these the roll shows another result, so the details stay. */
    const stays = (action: Action) => action.group === 'roll' && action.id !== 'change' && !spot.mod;
    const run = (action: Action) => {
      if (!stays(action) && action.id !== 'undo') this.plugin.notes.details.close();
      action.run();
    };
    if (open.full) for (const action of actions) button(action, () => run(action));
    else {
      for (const action of actions) if (['again', 'undo', 'copy'].includes(action.id)) button(action.id === 'undo' ? { ...action, title: t('notice.undo') } : action, () => run(action));
      const more = button({ id: 'more', icon: 'more-horizontal', title: '' }, (b) => {
        const box = b.getBoundingClientRect();
        openMenu(actions.map((action) => ({ ...action, run: () => run(action) })), { x: box.left, y: box.bottom }, b.doc);
      });
      more.setAttr('aria-label', t('menu.more'));
    }
    if (id !== null) (el.querySelector<HTMLElement>(`button[data-action="${id}"]`) ?? el.querySelector('button'))?.focus({ preventScroll: true });
    this.drawn();
  }
}

/** The bottom of a phone. A window of Obsidian, so the button of the system that goes back closes it. */
class Sheet extends Modal {
  private content: Content | null = null;
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly spot: Spot;
  private readonly closed: () => void;

  constructor(plugin: FlexDiceRollerPlugin, spot: Spot, closed: () => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.spot = spot;
    this.closed = closed;
  }

  onOpen(): void {
    this.containerEl.addClass('flex-dice-roller-sheet');
    this.contentEl.addClass('flex-dice-roller-details');
    this.content = new Content(this.plugin, this.contentEl, this.spot, { full: true }, () => undefined);
  }

  onClose(): void {
    this.content?.stop();
    this.contentEl.empty();
    this.closed();
  }
}

/** The details that are open: one roll at a time. */
export class Details {
  /** The key is always asked to the roll: it changes with the name of the note. */
  private current: { spot: Spot; el: HTMLElement; anchor: Anchor; close: () => void; inside: (node: Node | null) => boolean } | null = null;
  private readonly plugin: FlexDiceRollerPlugin;

  constructor(plugin: FlexDiceRollerPlugin) {
    this.plugin = plugin;
  }

  isOpen(key?: string): boolean {
    return this.current !== null && (key === undefined || this.current.spot.key === key);
  }

  /** Is the element inside the details that are open? */
  holds(node: Node | null): boolean {
    return this.current?.inside(node) === true;
  }

  /** The details of the roll, if they are open. `used`: the mouse or the keyboard is in them. */
  of(key: unknown): { el: HTMLElement; anchor: Anchor; used: () => boolean } | null {
    const { current } = this;
    if (current === null || current.spot.key !== key) return null;
    const { el, anchor, inside } = current;
    return { el, anchor, used: () => el.matches(':hover') || inside(el.doc.activeElement) };
  }

  close(): void {
    this.current?.close();
  }

  show(spot: Spot, doc: Document, anchor: Anchor, open: Open = {}): void {
    this.close();
    if (Platform.isPhone) {
      const sheet = new Sheet(this.plugin, spot, () => {
        if (this.current?.close === close) this.current = null;
      });
      const close = () => sheet.close();
      this.current = { spot, el: sheet.modalEl, anchor, close, inside: (node) => sheet.containerEl.contains(node) };
      sheet.open();
      return;
    }
    this.popover(spot, doc, anchor, open);
  }

  private popover(spot: Spot, doc: Document, anchor: Anchor, open: Open): void {
    const back = doc.activeElement;
    const el = doc.body.createDiv({ cls: 'flex-dice-roller-details flex-dice-roller-popover', attr: { role: 'dialog', 'aria-labelledby': TITLE } });
    const win = doc.defaultView ?? window;
    const place = () => {
      const roll = anchor();
      if (!roll) return;
      const { width, height } = el.getBoundingClientRect();
      const left = Math.max(GAP, Math.min(roll.left, win.innerWidth - width - GAP));
      const below = roll.bottom + GAP;
      const top = below + height <= win.innerHeight - GAP || roll.top - GAP - height < GAP ? Math.min(below, Math.max(GAP, win.innerHeight - height - GAP)) : roll.top - GAP - height;
      el.setCssStyles({ left: `${left}px`, top: `${top}px` });
    };
    const inside = (node: Node | null) => el.contains(node);
    const away = (e: Event) => {
      const node = e.target as Node | null;
      if (inside(node)) return;
      // A menu that the details opened, and the roll itself, whose clicks draw them again.
      const own = node?.instanceOf(Element) ? node.closest('.menu, .flex-dice-roller-roll') : null;
      if (own && (own.hasClass('menu') || this.plugin.notes.keyOf(own) === spot.key)) return;
      close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (!inside(doc.activeElement) && !['Shift', 'Control', 'Alt', 'Meta', 'Enter', ' '].includes(e.key)) close();
    };
    const content = new Content(this.plugin, el, spot, open, place);
    const close = () => {
      if (this.current?.close !== close) return;
      this.current = null;
      doc.removeEventListener('pointerdown', away, true);
      doc.removeEventListener('scroll', away, true);
      doc.removeEventListener('keydown', key, true);
      const focused = inside(doc.activeElement);
      content.stop();
      el.remove();
      if (focused && back?.instanceOf(HTMLElement) && back.isConnected) back.focus({ preventScroll: true });
    };
    doc.addEventListener('pointerdown', away, true);
    doc.addEventListener('scroll', away, true);
    doc.addEventListener('keydown', key, true);
    this.current = { spot, el, anchor, close, inside };
    place();
    this.plugin.tray.cover(spot.key, el);
    if (open.focus) el.querySelector('button')?.focus({ preventScroll: true });
  }
}
