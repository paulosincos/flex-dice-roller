/**
 * Initiative Tracker and Fantasy Statblocks roll only through `window.DiceRoller`, the API of the Dice Roller plugin.
 * When one of them is on and Dice Roller is not, this plugin is there in its place, with only what the two use.
 */
import type FlexDiceRollerPlugin from '../main.ts';
import { drawIcon } from './draw.ts';
import type { IconColors } from './draw.ts';
import { markerOf } from './engine.ts';
import { splitFormula } from './notation.ts';
import type { Outside } from './outside.ts';
import { pluginOf } from './second-screen.ts';
import { isPromise } from './tables.ts';
import { isPress, keepEvent } from './ui.ts';

const DICE_ROLLER = 'obsidian-dice-roller';
/** Initiative Tracker, and Fantasy Statblocks. */
const ASKING = ['initiative-tracker', 'obsidian-5e-statblocks'];

type Listener = () => void;

/** A roll as the other plugins use it. */
class StandInRoller {
  /** The last total. */
  result = NaN;
  /** With no dice, it is only a number. */
  isStatic = false;
  readonly original: string;
  readonly containerEl: HTMLElement;
  private readonly value: HTMLElement;
  private readonly listeners: Listener[] = [];
  private readonly throwAgain: () => { total: number; dice: number };
  private readonly outside: Outside;

  constructor(original: string, outside: Outside, colors: IconColors, throwAgain: () => { total: number; dice: number }) {
    this.original = original;
    this.outside = outside;
    this.throwAgain = throwAgain;
    const el = createSpan({ cls: 'flex-dice-roller-roll is-filled', attr: { role: 'button', tabindex: '0' } });
    drawIcon(el, 'dices', colors);
    this.value = el.createSpan({ cls: 'flex-dice-roller-result' });
    this.containerEl = el;
    const again = (event: Event) => {
      keepEvent(event);
      this.rollSync();
    };
    el.addEventListener('click', again);
    el.addEventListener('keydown', (event) => isPress(event) && again(event));
    this.make();
  }

  private make(): void {
    const { total, dice } = this.throwAgain();
    this.result = total;
    this.isStatic = dice === 0;
    this.value.setText(String(total));
    this.containerEl.setAttr('aria-label', `${this.original}: ${total}`);
  }

  on(name: string, listener: Listener): void {
    if (name === 'new-result') this.listeners.push(listener);
  }

  rollSync(): number {
    this.outside.attempt(() => {
      this.make();
      for (const listener of this.listeners) listener();
    }, null);
    return this.result;
  }

  roll(): Promise<number> {
    return Promise.resolve(this.rollSync());
  }
}

export class StandIn {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly outside: Outside;
  /** What this plugin put in the place, while it is there. */
  private mine: object | null = null;

  constructor(plugin: FlexDiceRollerPlugin) {
    this.plugin = plugin;
    this.outside = plugin.outside('standIn');
  }

  /** Takes the place of Dice Roller when it is empty and somebody asks for it, and leaves it otherwise. */
  check(): void {
    const page = window as { DiceRoller?: unknown };
    // Dice Roller is there again, and has its own.
    if (page.DiceRoller !== this.mine) this.mine = null;
    if (!this.wanted()) {
      this.leave();
      return;
    }
    if (page.DiceRoller !== undefined && page.DiceRoller !== null) return;
    this.mine = this.make();
    page.DiceRoller = this.mine;
    // The one that waits for Dice Roller is told.
    this.outside.attempt(() => this.plugin.app.workspace.trigger('dice-roller:loaded'), null);
  }

  leave(): void {
    const page = window as { DiceRoller?: unknown };
    if (this.mine && page.DiceRoller === this.mine) delete page.DiceRoller;
    this.mine = null;
  }

  private wanted(): boolean {
    if (!this.outside.on) return false;
    const { app } = this.plugin;
    const enabled = (app as { plugins?: { enabledPlugins?: unknown } }).plugins?.enabledPlugins;
    if (!(enabled instanceof Set) || enabled.has(DICE_ROLLER)) return false;
    return ASKING.some((id) => enabled.has(id) && pluginOf(app, id) !== undefined);
  }

  private make(): object {
    const { outside } = this;
    const getRoller = (formula: unknown) => outside.attempt(() => this.roller(String(formula)), null);
    return Object.freeze({
      getRoller,
      getRollerSync: getRoller,
      // Fantasy Statblocks writes it into a code of the page, which this plugin draws.
      getRollerString: (formula: unknown) => outside.attempt(() => marked(String(formula)), String(formula)),
      registerSource: () => undefined,
    });
  }

  /** Null when the formula cannot be rolled, which is not an error of the integration. */
  private roller(formula: string): StandInRoller | null {
    const { plugin } = this;
    const split = splitFormula(formula.trim());
    if ('error' in split || split.formula === '') return null;
    const roll = () => {
      const rolled = plugin.rollWith(split.formula, split.flag ?? 'obsidiandiceroller', '', () => '');
      if (isPromise(rolled) || 'error' in rolled) return null;
      const { total, dice } = rolled.outcome;
      return total === null ? null : { total, dice: dice.length };
    };
    if (roll() === null) return null;
    let last = { total: NaN, dice: 0 };
    return new StandInRoller(formula, this.outside, plugin.settings, () => (last = roll() ?? last));
  }
}

function marked(formula: string): string {
  const split = splitFormula(formula.trim());
  return 'error' in split || split.flag !== null ? formula : `${split.formula}${markerOf('obsidiandiceroller')}`;
}
