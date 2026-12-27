/** The panel of the sidebar: the roller, and the history below it. On a phone the roller is at the bottom, near the thumb. */
import { ItemView, Menu, Platform, setIcon } from 'obsidian';
import type { WorkspaceLeaf } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { ENTERING } from './arrivals.ts';
import { AskModal } from './ask-modal.ts';
import { drawCard } from './card.ts';
import type { CardState } from './card.ts';
import type { DrawMarkdown } from './draw.ts';
import { FormulaModal } from './formulas.ts';
import { spanText } from './entries.ts';
import { historyFormula, isPinned } from './history.ts';
import type { HistoryEntry } from './entry.ts';
import { docsUrl, t } from './i18n.ts';
import { Roller } from './roller.ts';
import { sessionsOf } from './sessions.ts';
import { templateNames } from './settings.ts';
import { after } from './tables.ts';
import { TemplateModal } from './template-modal.ts';
import { DEFAULT_TEMPLATE } from './templates.ts';
import type { TemplateId } from './templates.ts';
import { appLink, guard, MarkdownSlot, noteName } from './ui.ts';

export const VIEW_TYPE = 'flex-dice-roller-history';

/** How many cards of a session are drawn before the others are asked for. */
const SHOWN_CARDS = 100;

/**
 * Which of the buttons and links of `el` has the focus; -1 when it is none of them. It is worked out apart from what
 * draws, because a button that is drawn keeps the variables around it, and the focus can be in a note that is closed later.
 */
function focusedIn(el: Element): number {
  const { activeElement } = el.doc;
  return Array.from(el.querySelectorAll('button, a')).findIndex((one) => one === activeElement);
}

/** The card, or the session, that has the focus, and which of its buttons. */
function focusedCard(list: HTMLElement): { id: string | null; at: number } | null {
  const { activeElement } = list.doc;
  const holder = activeElement && list.contains(activeElement) ? activeElement.closest('[data-id]') : null;
  return holder && { id: holder.getAttribute('data-id'), at: focusedIn(holder) };
}

export class HistoryView extends ItemView {
  private readonly plugin: FlexDiceRollerPlugin;
  private roller: Roller | null = null;
  /** What the dice of a phone stop above. */
  private rollerEl: HTMLElement | undefined;
  /** The line on top of the history, and the history; null while the tray is closed. */
  private drawn: { head: HTMLElement; list: HTMLElement } | null = null;
  /** Which cards are open, by the id of the entry. */
  private readonly states = new Map<string, CardState>();
  /** The sessions that were folded or opened, and the ones that show every card. */
  private readonly opened = new Map<string, boolean>();
  private readonly whole = new Set<string>();
  /** Only the rolls of the note that is open. */
  private onlyNote = false;
  private readonly slot = new MarkdownSlot(this);

  constructor(leaf: WorkspaceLeaf, plugin: FlexDiceRollerPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  /** The id is saved with the place of the tray. Obsidian asks for it while the view is made, before it has any field. */
  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return t('view.title');
  }

  getIcon(): string {
    return 'dices';
  }

  onOpen(): Promise<void> {
    this.build();
    this.render();
    return Promise.resolve();
  }

  onClose(): Promise<void> {
    this.drawn = null;
    this.contentEl.empty();
    return Promise.resolve();
  }

  private build(): void {
    const { contentEl, plugin } = this;
    contentEl.addClass('flex-dice-roller-history');
    const holder = contentEl.createDiv();
    this.rollerEl = holder;
    const head = contentEl.createDiv({ cls: 'flex-dice-roller-head' });
    const list = contentEl.createDiv({ cls: 'flex-dice-roller-list' });
    this.drawn = { head, list };
    // The order of the page is the one the keyboard and a screen reader follow.
    if (Platform.isPhone) contentEl.append(holder);

    const roller = new Roller(plugin, holder, {
      formula: '',
      roll: (formula, screen) => {
        const source = plugin.activeSource();
        // Each click is a roll of its own and goes to the history when it ends, even if the panel was closed meanwhile.
        guard(
          after(plugin.rollTyped(formula, source), (rolled) => {
            if ('error' in rolled) {
              roller.say(rolled.error, true);
              return;
            }
            if (screen) plugin.showRoll(rolled);
            void plugin.fly(
              plugin.thrownOf(rolled.outcome, rolled.notation, null, false, rolled.coin),
              roller,
              () => {
                plugin.log(rolled.formula, rolled.outcome, rolled.notation, { source: source || undefined, coin: rolled.coin ?? undefined });
                list.scrollTop = 0;
              },
              holder,
            );
          }),
        );
      },
    });
    this.roller = roller;
    let inSight = false;
    const size = new ResizeObserver(() => {
      roller.limit(contentEl.clientHeight / 2);
      // A tab or a sidebar that is hidden has no size, and gets it back before it is painted.
      const before = inSight;
      inSight = this.inSight();
      if (inSight && !before) this.enter(list);
    });
    size.observe(contentEl);
    this.register(() => {
      size.disconnect();
      roller.close();
    });

    // A link in a text that came from a table opens from the note of its entry.
    const follow = (e: MouseEvent) => {
      const card = e.targetNode?.instanceOf(Element) ? e.targetNode.closest('.flex-dice-roller-card') : null;
      plugin.followLink(e, plugin.history.find((entry) => entry.id === card?.getAttribute('data-id'))?.source ?? '');
    };
    list.addEventListener('click', follow);
    list.addEventListener('auxclick', follow);
    this.registerEvent(
      this.app.workspace.on('file-open', () => {
        // The names of a formula are the ones of the open note.
        roller.check();
        if (this.onlyNote) this.render();
      }),
    );
  }

  /** Opens the card of an entry and brings it into sight. */
  reveal(id: string): void {
    const session = sessionsOf(this.plugin.history).find((s) => s.entries.some((entry) => entry.id === id));
    if (session) {
      this.opened.set(session.id, true);
      if (session.entries.findIndex((entry) => entry.id === id) >= SHOWN_CARDS) this.whole.add(session.id);
    }
    this.onlyNote = false;
    this.states.set(id, { open: true, all: false });
    this.render();
    this.drawn?.list.find(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  private chooseTemplate(near: HTMLElement): void {
    const { plugin } = this;
    const menu = new Menu();
    for (const [id, name] of Object.entries(templateNames(plugin.settings))) {
      menu.addItem((item) =>
        item
          .setTitle(name)
          .setChecked(plugin.settings.template === id)
          .onClick(() => {
            plugin.settings.template = id as TemplateId;
            guard(plugin.saveSettings());
          }),
      );
      // It is out of the order of the names, and the line says that it is on purpose.
      if (id === DEFAULT_TEMPLATE) menu.addSeparator();
    }
    const inUse = plugin.settings.templates.find(({ id }) => id === plugin.settings.template);
    menu.addSeparator();
    if (inUse) menu.addItem((item) => item.setTitle(t('template.edit')).setIcon('pencil').onClick(() => new TemplateModal(plugin, inUse).open()));
    menu.addItem((item) => item.setTitle(t('template.new')).setIcon('plus').onClick(() => new TemplateModal(plugin, null).open()));
    const box = near.getBoundingClientRect();
    menu.showAtPosition({ x: box.left, y: box.bottom }, near.doc);
  }

  // ── The line on top of the list ────────────────────────────────────────

  private drawHead(): void {
    const { plugin } = this;
    const head = this.drawn?.head;
    if (!head) return;
    const focused = focusedIn(head);
    head.empty();
    const row = head.createDiv({ cls: 'flex-dice-roller-head__row' });
    const filter = row.createEl('button', { cls: 'flex-dice-roller-head__filter', attr: { type: 'button', 'aria-pressed': String(this.onlyNote) } });
    filter.toggleClass('is-active', this.onlyNote);
    setIcon(filter.createSpan({ cls: 'flex-dice-roller-card__icon' }), 'filter');
    filter.createSpan({ text: t('view.onlyNote') });
    filter.addEventListener('click', () => {
      this.onlyNote = !this.onlyNote;
      this.render();
    });
    const more = row.createEl('button', { cls: 'clickable-icon', attr: { type: 'button', 'aria-label': t('view.options') } });
    setIcon(more, 'more-horizontal');
    more.addEventListener('click', () => {
      const box = more.getBoundingClientRect();
      const { logbook } = plugin;
      const { roller } = this;
      const editor = plugin.noteEditor();
      new Menu()
        .addItem((item) => item.setTitle(t('view.insertRoll')).setIcon('dice-5').setDisabled(!editor || !roller?.check()).onClick(() => editor && roller && plugin.insertFormula(editor, roller.value)))
        .addItem((item) => item.setTitle(t('view.writeNote')).setIcon('notebook-pen').setChecked(logbook.on).onClick(() => {
          logbook.on = !logbook.on;
          this.drawHead();
        }))
        .addItem((item) => item.setTitle(t('view.template', { name: templateNames(plugin.settings)[plugin.settings.template] })).setIcon('layout-grid').onClick(() => this.chooseTemplate(more)))
        .addItem((item) => item.setTitle(t('view.docs')).setIcon('book-open').onClick(() => window.open(docsUrl())))
        .addItem((item) => item.setTitle(t('view.clear')).setIcon('trash-2').setSection('danger').setDisabled(plugin.history.every(isPinned)).onClick(() => this.askToClear()))
        .showAtPosition({ x: box.left, y: box.bottom }, head.doc);
    });
    if (plugin.logbook.on) {
      const line = head.createDiv({ cls: 'flex-dice-roller-meta' });
      appLink(line, t('view.writing', { note: noteName(plugin.logbook.path()) }), () => guard(plugin.logbook.open()));
    }
    if (focused >= 0) head.querySelectorAll<HTMLElement>('button, a')[focused]?.focus({ preventScroll: true });
  }

  // ── The cards ──────────────────────────────────────────────────────────

  render(): void {
    this.drawHead();
    const { plugin } = this;
    const list = this.drawn?.list;
    if (!list) return;
    // The list is drawn again at each roll and each click: what has the focus keeps it, and so does its place.
    const focused = focusedCard(list);
    const top = list.scrollTop;
    list.empty();
    const drawing = this.slot.begin();
    const { history } = plugin;
    const ids = new Set(history.map((entry) => entry.id));
    for (const id of this.states.keys()) if (!ids.has(id)) this.states.delete(id);

    const note = this.onlyNote ? plugin.activeSource() : null;
    const shown = (entry: HistoryEntry) => note === null || entry.source === note;
    if (!history.some(shown)) {
      list.createDiv({ cls: 'flex-dice-roller-empty', text: t(history.length === 0 ? 'view.empty' : 'view.emptyNote') });
      return;
    }
    const pinned = history.filter((entry) => isPinned(entry) && shown(entry));
    // The sessions are the ones of the whole history, so a filter does not divide them in another way.
    const sessions = sessionsOf(history)
      .map((session, i) => ({ ...session, newest: i === 0, entries: session.entries.filter((entry) => !isPinned(entry) && shown(entry)) }))
      .filter((session) => session.entries.length > 0);
    if (pinned.length > 0) {
      list.createDiv({ cls: 'flex-dice-roller-label flex-dice-roller-list__title', text: t('view.pinned') });
      for (const entry of pinned) this.drawEntry(list, entry, drawing);
    }
    for (const { id, newest, entries } of sessions) {
      let open = true;
      if (pinned.length > 0 || sessions.length > 1) {
        open = this.opened.get(id) ?? newest;
        const title = list.createDiv({ attr: { 'data-id': `session-${id}` } }).createEl('button', { cls: 'flex-dice-roller-session', attr: { type: 'button', 'aria-expanded': String(open) } });
        setIcon(title.createSpan({ cls: 'flex-dice-roller-card__icon' }), open ? 'chevron-down' : 'chevron-right');
        title.createSpan({ text: t('view.session', { when: spanText(entries[entries.length - 1].at, entries[0].at, Date.now()), count: entries.length }) });
        title.addEventListener('click', () => {
          this.opened.set(id, !open);
          this.render();
        });
      }
      if (!open) continue;
      const cards = this.whole.has(id) ? entries : entries.slice(0, SHOWN_CARDS);
      for (const entry of cards) this.drawEntry(list, entry, drawing);
      if (cards.length < entries.length) {
        const more = list.createEl('button', { text: `${t('view.showAll')} (+${entries.length - cards.length})`, attr: { type: 'button' } });
        more.addEventListener('click', () => {
          this.whole.add(id);
          this.render();
        });
      }
    }
    this.enter(list);
    list.scrollTop = top;
    if (focused?.id) list.find(`[data-id="${focused.id}"]`)?.querySelectorAll<HTMLElement>('button, a')[focused.at]?.focus({ preventScroll: true });
  }

  private inSight(): boolean {
    return this.contentEl.clientHeight > 0;
  }

  /**
   * The cards of the rolls that were just made open their place, and are lit for a moment. The list can be drawn again, or
   * hidden, meanwhile: they go on from where they were. While the tray is hidden, a new roll waits for it.
   */
  private enter(list: HTMLElement): void {
    if (!this.inSight()) return;
    const entering = this.plugin.arrivals.show(Date.now());
    for (const card of list.findAll('.flex-dice-roller-card')) {
      const past = entering.get(card.getAttribute('data-id') ?? '');
      if (past === undefined) continue;
      card.addClass('is-entering');
      card.setCssProps({ '--flex-dice-roller-tall': `${card.offsetHeight}px`, '--flex-dice-roller-past': `-${past}ms` });
      // The browser starts the animations again each time that a hidden tab comes back, so they do not stay in the card.
      card.win.setTimeout(() => card.removeClass('is-entering'), ENTERING - past);
    }
  }

  private drawEntry(list: HTMLElement, entry: HistoryEntry, drawing: ReturnType<MarkdownSlot['begin']>): void {
    const { plugin } = this;
    const state = this.states.get(entry.id) ?? { open: false, all: false };
    const change = (next: Partial<CardState>) => {
      this.states.set(entry.id, { ...state, ...next });
      this.render();
    };
    const markdown: DrawMarkdown = (holder, text) => plugin.renderMarkdown(holder, text, entry.source ?? '', drawing);
    drawCard(list, entry, state, plugin.settings.notation, plugin.drawOptions(markdown), {
      toggle: () => change({ open: !state.open, all: false }),
      showAll: () => change({ open: true, all: true }),
      again: () => guard(plugin.rollEntry(entry, this.rollerEl)),
      copy: () => plugin.copyEntry(entry),
      edit: () => plugin.editEntry(entry, (made) => this.reveal(made.id), this.rollerEl),
      go: (id) => (plugin.history.some((e) => e.id === id) ? () => this.reveal(id) : undefined),
      use: () => {
        this.roller?.set(historyFormula(entry, plugin.settings.notation));
        this.roller?.focus();
      },
      more: (at) => {
        const menu = new Menu();
        const pinned = isPinned(entry);
        menu.addItem((item) => item.setTitle(t(pinned ? 'view.unpin' : 'view.pin')).setIcon(pinned ? 'pin-off' : 'pin').onClick(() => plugin.pinEntry(entry.id, !pinned)));
        if (entry.roll && !entry.table && plugin.screen.there) menu.addItem((item) => item.setTitle(t('view.screen')).setIcon('monitor').onClick(() => guard(plugin.showEntry(entry))));
        if (!entry.table) menu.addItem((item) => item.setTitle(t('view.save')).setIcon('star').onClick(() => new FormulaModal(plugin, { formula: historyFormula(entry, plugin.settings.notation) }).open()));
        menu.addItem((item) => item.setTitle(t('view.delete')).setIcon('trash-2').setSection('danger').onClick(() => plugin.deleteEntry(entry)));
        menu.showAtPosition(at, list.doc);
      },
      openNote: (path) => guard(this.app.workspace.openLinkText(path, '', false)),
    });
  }

  private askToClear(): void {
    const { plugin } = this;
    const count = plugin.history.filter((entry) => !isPinned(entry)).length;
    new AskModal(this.app, { title: t('view.clear'), text: t('view.clearAsk', { count }), yes: () => guard(plugin.clearHistory()) }).open();
  }
}
