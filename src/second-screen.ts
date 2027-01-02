/**
 * The window for the players of TTRPG Tools - Player Screen. All the contact with that plugin is here. A roll never waits
 * for it: whatever happens on this side, the result, the card and the dice of the person go on.
 */
import { Platform, View } from 'obsidian';
import type { App } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { Stage } from './dice/stage.ts';
import type { Thrown } from './dice/thrown.ts';
import { drawResults } from './draw.ts';
import { SHOWN_RESULTS } from './history.ts';
import { Outside, PATIENCE, within } from './outside.ts';
import { Turn } from './tables.ts';
import { forPlayers } from './text.ts';
import type { RollData } from './text.ts';

const PLUGIN = 'ttrpg-tools-screen';
/** The type of its view. It is not a promise of its author, so nothing breaks when it is another one. */
const VIEW = 'ttrpg-tools-screen-view';

/** How long a new window can take to ask for the keyboard, in milliseconds. */
const SETTLING = 1500;

/** What the players see of a roll. Never the formula, which would tell the bonus of an enemy. */
export interface Seen {
  label: string | null;
  roll: Omit<RollData, 'formula'>;
  dice: readonly Thrown[] | null;
}

type Open = () => unknown;

/** Obsidian has no public list of the plugins that are on. */
interface WithPlugins {
  plugins?: { plugins?: Record<string, unknown> };
}
export const pluginOf = (app: App, id: string): unknown => (app as App & WithPlugins).plugins?.plugins?.[id];

export class SecondScreen {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly outside: Outside;
  private readonly stage = new Stage();
  private readonly turn = new Turn();
  /** The window that is on its way: a second roll waits for the same one. */
  private opening: Promise<HTMLElement> | null = null;

  constructor(plugin: FlexDiceRollerPlugin) {
    this.plugin = plugin;
    this.outside = plugin.outside('playerScreen');
  }

  /** Is there a place to show a roll? With the setting off, the other plugin is not even looked for. */
  get there(): boolean {
    if (!this.outside.on || !Platform.isDesktopApp) return false;
    // Only a look: it is not an error when it finds nothing it knows.
    try {
      return this.host() !== null || this.opener() !== null;
    } catch {
      return false;
    }
  }

  /** The view of the window, when it is open. */
  private host(): HTMLElement | null {
    const [leaf] = this.plugin.app.workspace.getLeavesOfType(VIEW);
    const el: HTMLElement | undefined = leaf?.view?.containerEl;
    return el?.isConnected ? el : null;
  }

  private opener(): Open | null {
    const other = pluginOf(this.plugin.app, PLUGIN) as { openScreenWindow?: unknown } | undefined;
    const open = other?.openScreenWindow;
    return other && typeof open === 'function' ? () => Reflect.apply(open, other, []) as unknown : null;
  }

  /** Shows a roll that was already made. It never fails, and nobody has to wait for it. */
  async show({ label, roll, dice }: Seen): Promise<void> {
    if (!this.there) return;
    const id = this.turn.next();
    try {
      // An open window is not touched: opening it again would draw its page again.
      const host = await (this.opening ?? this.host() ?? this.open());
      if (!this.turn.isCurrent(id)) return;
      const { plugin } = this;
      const draw = (el: HTMLElement) => drawResults(el, forPlayers(roll), plugin.drawOptions(null), SHOWN_RESULTS, () => undefined);
      if (await this.stage.show(host, { dice, label, draw, colors: plugin.diceLook(), seconds: plugin.settings.screenTime, still: plugin.isStill(host.win) })) this.outside.worked();
    } catch (e) {
      // When some waited for the same window, only the last one says that it failed.
      if (this.turn.isCurrent(id)) this.outside.failed(e);
    }
  }

  private open(): Promise<HTMLElement> {
    this.opening = this.openNow().finally(() => (this.opening = null));
    return this.opening;
  }

  /** Opens the window, and gives the keyboard back to the one where the person was. */
  private async openNow(): Promise<HTMLElement> {
    const open = this.opener();
    if (!open) throw new Error('Player Screen has no window to open.');
    const { workspace } = this.plugin.app;
    const doc = activeDocument;
    const focused = doc.activeElement;
    const leaf = workspace.getActiveViewOfType(View)?.leaf;
    const until = Date.now() + PATIENCE;
    const giveBack = () => {
      doc.defaultView?.focus();
      if (leaf && leaf.view.containerEl.isConnected) workspace.setActiveLeaf(leaf, { focus: true });
      if (focused?.instanceOf(HTMLElement) && focused.isConnected) focused.focus();
    };
    try {
      await within(Promise.resolve(open()));
      let host = this.host();
      // A window that was just opened has no size, and then changes it: the dice need the last one.
      for (let size = ''; Date.now() < until; ) {
        await sleep(100);
        host = this.host();
        const now = host && host.clientWidth > 0 ? `${host.clientWidth}×${host.clientHeight}` : '';
        if (now !== '' && now === size) break;
        size = now;
      }
      if (!host) throw new Error('The window of Player Screen did not open.');
      // A new window may take the keyboard only now, or a little later.
      const win = host.doc.defaultView;
      if (win && win !== doc.defaultView) {
        win.addEventListener('focus', giveBack);
        win.setTimeout(() => win.removeEventListener('focus', giveBack), SETTLING);
      }
      return host;
    } finally {
      giveBack();
    }
  }

  stop(): void {
    this.turn.stop();
    this.stage.stop();
  }
}
