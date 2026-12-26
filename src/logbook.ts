/** Writes the rolls to a note as well, one line for each, when the person turns it on. */
import { TFile, TFolder } from 'obsidian';
import type { TAbstractFile } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { entryText } from './history.ts';
import type { HistoryEntry } from './entry.ts';
import { t } from './i18n.ts';
import { appended, logLine, logPath } from './rolllog.ts';
import { SESSION_GAP, sessionStart } from './sessions.ts';
import { inOneLine } from './text.ts';
import { report, say } from './ui.ts';

export class Logbook {
  private readonly plugin: FlexDiceRollerPlugin;
  /** One line after the other, so none is lost. */
  private queue: Promise<void> = Promise.resolve();
  /** When the last roll was made, and when its session started: the history can be off. */
  private session: { start: number; last: number } | null = null;

  constructor(plugin: FlexDiceRollerPlugin) {
    this.plugin = plugin;
  }

  /** Only for this device: with a synced vault, two of them would write the same roll. */
  private get key(): string {
    return `flex-dice-roller-log:${this.plugin.app.vault.getName()}`;
  }

  get on(): boolean {
    return window.localStorage.getItem(this.key) !== null;
  }

  set on(on: boolean) {
    if (on) window.localStorage.setItem(this.key, '1');
    else window.localStorage.removeItem(this.key);
  }

  /** The note of a roll made at `now`. */
  path(now = Date.now()): string {
    const { logFolder, logName } = this.plugin.settings;
    return logPath(logFolder, logName, this.start(now));
  }

  /** When the session of a roll made at `now` started, by the history, or by the last roll when the history keeps none. */
  private start(now: number): number {
    const { session } = this;
    const { history } = this.plugin;
    return history.length === 0 && session && now - session.last <= SESSION_GAP ? session.start : sessionStart(history, now);
  }

  /** A roll went into the history. */
  add(entry: HistoryEntry): void {
    const path = this.on ? this.path(entry.at) : null;
    this.session = { start: this.start(entry.at), last: entry.at };
    if (path !== null) this.write(path, entry, this.text(entry), entry.at);
  }

  undone(entry: HistoryEntry): void {
    if (this.on) this.write(this.path(), entry, `${t('view.undone')}: ${this.text(entry)}`, Date.now());
  }

  /** Always with the formula and the dice: a line of a note has no details to open. */
  private text(entry: HistoryEntry): string {
    const { rounding, signed, escape } = this.plugin.modOptions();
    const text = entryText({ ...entry, ...(entry.roll ? { roll: inOneLine(entry.roll) } : {}) }, { rounding, signed }, escape);
    return entry.from ? `${text} · ${t('view.editedFrom', { result: entry.from.text })}` : text;
  }

  private write(path: string, entry: HistoryEntry, text: string, at: number): void {
    const { plugin } = this;
    this.queue = this.queue.then(async () => {
      try {
        const note = this.real(path);
        const source = entry.source ? plugin.app.vault.getAbstractFileByPath(entry.source) : null;
        const link = source instanceof TFile ? plugin.app.metadataCache.fileToLinktext(source, note) : null;
        const line = logLine(at, link, text);
        await this.make(note);
        const done = await plugin.editNote(note, (text) => [{ from: text.length, to: text.length, text: appended(text, line) }]);
        if (!done) throw new Error(path);
      } catch (e) {
        report(e);
        say(t('notice.logFailed', { note: path }));
      }
    });
  }

  /** The path with the folders and the note as they are written in the vault: where the case of a name does not count, `rolls` is the folder `Rolls`. */
  private real(path: string): string {
    let folder: TFolder | null = this.plugin.app.vault.getRoot();
    return path
      .split('/')
      .map((name) => {
        const inside: TAbstractFile[] = folder?.children ?? [];
        const own = inside.find((one) => one.name === name) ?? inside.find((one) => one.name.toLowerCase() === name.toLowerCase());
        folder = own instanceof TFolder ? own : null;
        return own?.name ?? name;
      })
      .join('/');
  }

  /** Makes the note, and the folders it is in. */
  private async make(path: string): Promise<void> {
    const { vault } = this.plugin.app;
    if (vault.getAbstractFileByPath(path)) return;
    const folders = path.split('/').slice(0, -1);
    for (let i = 1; i <= folders.length; i++) {
      const folder = folders.slice(0, i).join('/');
      if (!vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
    }
    await vault.create(path, '');
  }

  /** Opens the note, which is made if no roll was written yet. */
  async open(): Promise<void> {
    const path = this.real(this.path());
    await this.make(path);
    await this.plugin.app.workspace.openLinkText(path, '', false);
  }
}
