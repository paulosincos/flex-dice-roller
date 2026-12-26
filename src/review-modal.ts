/** The window of the formulas that need a look: it opens at once, and shows how far the check is and what it found so far. */
import { App, Modal, TFile, setIcon } from 'obsidian';
import { t as tr } from './i18n.ts';
import { messageText } from './messages.ts';
import type { Finding } from './review.ts';
import { appLink, guard } from './ui.ts';

/** A formula to review: in a note, or saved under a name. */
export type ReviewRow = Finding & { file: TFile | null; name?: string };

/** What the check tells the window, and what the window tells it. */
/** The class of what says where a formula is. */
const SOURCE = 'flex-dice-roller-review-source';

export interface Reviewing {
  /** The person cancelled it, or closed the window: nothing else has to be read. */
  readonly stopped: boolean;
  found(rows: readonly ReviewRow[]): void;
  /** How many notes were read. The window is drawn, and can be clicked, while this waits. */
  progress(done: number, total: number): Promise<void>;
}

/** How long the check works before the window is drawn again, in milliseconds. */
const SLICE = 40;

/** Lists the formulas that need a look, with their note (a link) or their saved name. */
export class ReviewModal extends Modal implements Reviewing {
  stopped = false;
  private readonly check: (window: Reviewing) => Promise<void>;
  private list!: HTMLElement;
  private bar!: HTMLElement;
  private status!: HTMLElement;
  private count = 0;
  private at = { done: 0, total: 0 };
  /** When the window was last drawn. */
  private drawn = 0;
  private draw: () => void = () => undefined;

  constructor(app: App, check: (window: Reviewing) => Promise<void>) {
    super(app);
    this.check = check;
  }

  onOpen() {
    this.titleEl.setText(tr('review.title'));
    this.modalEl.addClass('flex-dice-roller-review-modal');
    this.contentEl.addClass('flex-dice-roller-modal');
    this.bar = this.contentEl.createDiv({ cls: 'flex-dice-roller-review-progress' });
    const bar = this.bar.createEl('progress');
    const text = this.bar.createSpan();
    this.draw = () => {
      const { done, total } = this.at;
      bar.max = Math.max(1, total);
      bar.value = done;
      const words = tr('review.progress', { done, total });
      bar.setAttr('aria-label', words);
      text.setText(words);
    };
    this.draw();
    const cancel = this.bar.createEl('button', { text: tr('view.cancel'), attr: { type: 'button' } });
    cancel.addEventListener('click', () => {
      this.stopped = true;
      this.end();
    });
    // Read out once, at the end: the count of the notes would never stop talking.
    this.status = this.contentEl.createDiv({ cls: 'flex-dice-roller-status', attr: { role: 'status' } });
    this.list = this.contentEl.createDiv({ cls: 'flex-dice-roller-review', attr: { tabindex: '-1' } });
    guard(this.check(this).finally(() => this.end()));
  }

  async progress(done: number, total: number): Promise<void> {
    this.at = { done, total };
    if (performance.now() - this.drawn < SLICE) return;
    this.draw();
    // Nobody sees a hidden window, and its timers are slow.
    if (!this.contentEl.doc.hidden) await sleep(0);
    this.drawn = performance.now();
  }

  /** The bar gives its place to what came out of the check. */
  private end(): void {
    if (!this.bar.isConnected) return;
    const { done, total } = this.at;
    const focused = this.bar.contains(this.contentEl.doc.activeElement);
    this.bar.remove();
    const parts = [this.stopped ? tr('review.stopped', { done, total }) : '', this.count > 0 ? tr('review.count', { count: this.count }) : tr('review.none')];
    this.status.setText(parts.filter(Boolean).join(' '));
    if (this.count > 0) {
      // Over the list, so its place is the same however many there are.
      const note = createDiv({ cls: 'flex-dice-roller-review-note' });
      this.list.before(note);
      setIcon(note.createSpan(), 'info');
      note.createSpan({ text: tr('review.note') });
    }
    // The button that had the keyboard is gone.
    if (focused) this.list.focus({ preventScroll: true });
  }

  found(rows: readonly ReviewRow[]): void {
    if (this.stopped) return;
    this.count += rows.length;
    for (const row of rows) {
      const { file } = row;
      const item = this.list.createDiv({ cls: 'flex-dice-roller-review-item' });
      const open = (to: TFile) => {
        guard(this.app.workspace.getLeaf(false).openFile(to));
        this.close();
      };
      if (file) appLink(item, file.path, () => open(file), SOURCE);
      else item.createSpan({ cls: SOURCE, text: tr('review.saved', { name: row.name ?? '' }) });
      item.createEl('code', { text: row.formula });
      const reason = row.result.reason === 'invalid' ? messageText(row.result.error) : tr('review.changed');
      item.createDiv({ text: reason, cls: row.result.reason === 'invalid' ? 'flex-dice-roller-review-reason is-error' : 'flex-dice-roller-review-reason' });
    }
  }

  onClose() {
    this.stopped = true;
    this.contentEl.empty();
  }
}
