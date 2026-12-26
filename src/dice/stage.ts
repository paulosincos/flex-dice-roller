/** The big dice of a second screen, with the label and the result, over what is there. They show a roll that was already made. */
import { burnt, landing, heightOf, plan } from './flight.ts';
import { themeColors } from './paint.ts';
import type { Chosen } from './rules.ts';
import type { Thrown } from './thrown.ts';
import { drawDice, nothing, painted } from './tray.ts';

export interface Scene {
  /** The dice to throw; null when only the label and the result show. */
  dice: readonly Thrown[] | null;
  label: string | null;
  /** Draws the result. */
  draw: (el: HTMLElement) => void;
  colors: Chosen;
  /** How long it stays after the dice stop, in seconds. */
  seconds: number;
  /** The dice are at rest from the start. */
  still: boolean;
}

/** The time it takes to go away, in milliseconds. It is in `styles.css` too. */
const LEAVING = 400;

export class Stage {
  private clear: () => void = nothing;

  /**
   * Shows the scene over `host`. Gives true when the dice stopped, and false when it was taken away before that: by
   * another scene, or because its window closed. What breaks in the drawing is an error of the promise.
   */
  show(host: HTMLElement, { dice, label, draw, colors, seconds, still }: Scene): Promise<boolean> {
    this.clear();
    const win = host.doc.defaultView;
    if (!win) return Promise.resolve(false);
    return new Promise<boolean>((done, fail) => {
      const el = host.createDiv({ cls: 'flex-dice-roller-stage' });
      let frame = 0;
      const timers: number[] = [];
      const later = (ms: number, run: () => void) => timers.push(win.setTimeout(guarded(run), ms));
      const closed = () => clear();
      const clear = () => {
        win.cancelAnimationFrame(frame);
        for (const timer of timers) win.clearTimeout(timer);
        win.removeEventListener('pagehide', closed);
        el.remove();
        if (this.clear === clear) this.clear = nothing;
        done(false);
      };
      const guarded = (run: () => void) => () => {
        try {
          run();
        } catch (e) {
          fail(e instanceof Error ? e : new Error(String(e)));
          clear();
        }
      };
      this.clear = clear;
      win.addEventListener('pagehide', closed);
      guarded(() => {
        const place = el.createDiv({ cls: 'flex-dice-roller-stage__dice' });
        const text = el.createDiv({ cls: 'flex-dice-roller-stage__text' });
        if (label) text.createDiv({ cls: 'flex-dice-roller-stage__label', text: label });
        draw(text);
        const stopped = () => {
          el.addClass('is-landed');
          done(true);
          later(seconds * 1000, () => {
            el.addClass('is-leaving');
            later(LEAVING, clear);
          });
        };
        if (!dice) {
          place.remove();
          stopped();
          return;
        }
        const { width, height } = el.getBoundingClientRect();
        const size = Math.max(18, Math.min(120, Math.min(width, height) * 0.1));
        const gap = parseFloat(win.getComputedStyle(text).marginTop) || 0;
        const room = Math.max(40, height * 0.9 - text.offsetHeight - gap);
        place.setCssStyles({ height: `${Math.min(room, heightOf(dice, width * 0.9, size))}px` });
        const outer = el.getBoundingClientRect();
        const inner = place.getBoundingClientRect();
        const flying = plan(dice, { x: width * 0.05, y: inner.top - outer.top, width: width * 0.9, height: inner.height }, size);
        const canvas = el.createEl('canvas', { cls: 'flex-dice-roller-stage__canvas', attr: { 'aria-hidden': 'true' } });
        const context = canvas.getContext('2d');
        if (!context) throw new Error('The dice cannot be drawn.');
        const scale = Math.min(win.devicePixelRatio || 1, 3);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const drawing = painted(flying, colors, themeColors(host.doc));
        const at = landing(flying);
        // The flames go on for a little after the result shows.
        const end = colors.flame ? burnt(flying) : at;
        const frameAt = (now: number) => {
          context.setTransform(scale, 0, 0, scale, 0, 0);
          context.clearRect(0, 0, width, height);
          drawDice(context, drawing, now, { flame: colors.flame, leaving: 1, scale });
        };
        if (still) {
          frameAt(Infinity);
          stopped();
          return;
        }
        const from = win.performance.now();
        const step = guarded(() => {
          const now = win.performance.now() - from;
          frameAt(now);
          if (now < end) frame = win.requestAnimationFrame(step);
        });
        step();
        // A window that is not seen draws nothing, and its result does not wait.
        later(at, stopped);
        later(end, () => {
          win.cancelAnimationFrame(frame);
          frameAt(Infinity);
        });
      })();
    });
  }

  stop(): void {
    this.clear();
  }
}
