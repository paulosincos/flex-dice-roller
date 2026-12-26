/**
 * Throws the dice of a roll over the window. The roll is already made: the dice only show it, and what waits for them
 * (`land`) runs when the last one stops, at a click, or when the place of the roll closes, whichever is first.
 */
import { FADE, GAP, REST, flameOf, heightOf, landing, moment, plan, tipOf } from './flight.ts';
import type { Box, Flying, Moment } from './flight.ts';
import type { Pictures } from '../coin.ts';
import type { Thrown } from './thrown.ts';
import type { Color } from './color.ts';
import { dropOf } from './ink.ts';
import { themeColors } from './paint.ts';
import { colorOf } from './rules.ts';
import type { Chosen, ReadColor } from './rules.ts';
import { sidesOf } from './view.ts';
import type { Point } from './view.ts';

/**
 * A sign for each symbol, in a square of 24. The result says them in words. They are shapes and not letters: the font of a
 * phone has them in other sizes, and some as an emoji, with a color of its own.
 */
const SIGNS: Readonly<Record<string, string>> = {
  success: 'M12 .5L14.1 8.4L22 6.2L16.2 12L22 17.8L14.1 15.6L12 23.5L9.9 15.6L2 17.8L7.8 12L2 6.2L9.9 8.4z',
  advantage: 'M12 2.5L22.5 21.5H1.5z',
  triumph: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22zM12 3.5L14 9.3L20.1 9.4L15.2 13.1L17 18.9L12 15.4L7 18.9L8.8 13.1L3.9 9.4L10 9.3z',
  failure: 'M5.5 2L12 8.5L18.5 2L22 5.5L15.5 12L22 18.5L18.5 22L12 15.5L5.5 22L2 18.5L8.5 12L2 5.5z',
  threat: 'M12 21.5L22.5 2.5H1.5z',
  despair: 'M12 1a11 11 0 1 1 0 22a11 11 0 1 1 0-22zM12 3.9a8.1 8.1 0 1 1 0 16.2a8.1 8.1 0 1 1 0-16.2zM12 10L16.7 5.3L18.7 7.3L14 12L18.7 16.7L16.7 18.7L12 14L7.3 18.7L5.3 16.7L10 12L5.3 7.3L7.3 5.3z',
  light: 'M12 5a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM12 7.4a4.6 4.6 0 1 1 0 9.2a4.6 4.6 0 1 1 0-9.2z',
  dark: 'M12 5a7 7 0 1 1 0 14a7 7 0 1 1 0-14z',
};

export type Rect = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

export interface Place {
  doc: Document;
  /** The roll that was clicked: the dice stop next to it, and never over it. */
  roll?: Rect | null;
  /** Where the roll is now, as the note scrolls: the dice go with it. */
  follow?: () => Rect | null;
  /** What is at the bottom of the window, such as the roller of a phone: the dice stop above it, and between its sides. */
  above?: Rect | null;
  /** What is in the place of the dice, and comes back when they are gone. */
  covers?: HTMLElement | null;
  phone: boolean;
  colors: Chosen;
  /** How many pictures in a second were drawn, when the dice stop by themselves. */
  paced?: (rate: number) => void;
}

/** What clears when there is nothing to clear. There is only one: made at the end of a throw, it would keep the place of that throw, and the note it was in. */
export const nothing = (): void => undefined;

export class Tray {
  private flight: { owner: unknown; land: () => void; from: number; at: number } | null = null;
  /** Whose dice are drawn, in the air or at rest, and what they cover. */
  private drawn: { owner: unknown; covered: Set<HTMLElement> } | null = null;
  /** Takes away what is drawn. */
  private clear: () => void = nothing;

  get flying(): boolean {
    return this.flight !== null;
  }

  /** Throws the dice, and calls `land` when they stop. The dice before them land now. */
  throw(dice: readonly Thrown[], owner: unknown, place: Place, land: () => void): void {
    this.land();
    this.clear();
    const { doc } = place;
    const win = doc.defaultView;
    const canvas = doc.body.createEl('canvas', { cls: 'flex-dice-roller-tray', attr: { 'aria-hidden': 'true' } });
    const context = canvas.getContext('2d');
    if (!win || !context || doc.hidden) {
      canvas.remove();
      land();
      return;
    }
    // On a phone the keyboard covers a part of the window.
    const width = win.innerWidth;
    const height = Math.min(win.innerHeight, win.visualViewport?.height ?? win.innerHeight);
    const size = place.phone ? 26 : 34;
    const tip = place.colors.flame ? tipOf(dice) * size : 0;
    const box = boxOf(width, place.phone ? floorOf(doc, win, height) : height, place, (wide) => heightOf(dice, wide, size) + tip);
    const flying = plan(dice, { ...box, y: box.y + tip, height: box.height - tip }, size);
    const scale = Math.min(win.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.setCssStyles({ width: `${width}px`, height: `${height}px` });
    const drawing = painted(flying, place.colors, themeColors(doc));

    const flight = { owner, land: () => undefined as void, from: win.performance.now(), at: landing(flying) };
    let frame = 0;
    const first = place.follow?.();
    let moved = 0;
    let pictures = 0;
    const timer = win.setTimeout(() => {
      const took = win.performance.now() - flight.from;
      this.land();
      place.paced?.((pictures * 1000) / took);
    }, flight.at);
    const hidden = () => this.land();
    flight.land = () => {
      win.clearTimeout(timer);
      doc.removeEventListener('visibilitychange', hidden);
      // Dice that are cut short stop where they were going, and go away.
      flight.from = Math.min(flight.from, win.performance.now() - flight.at);
      land();
    };
    // A window that is not seen draws nothing, and nobody should wait for it.
    doc.addEventListener('visibilitychange', hidden);
    this.flight = flight;
    const drawn = { owner, covered: new Set<HTMLElement>() };
    this.drawn = drawn;
    if (place.covers) this.cover(owner, place.covers);
    this.clear = () => {
      win.cancelAnimationFrame(frame);
      canvas.remove();
      for (const el of drawn.covered) el.removeClass('is-covered');
      this.drawn = null;
      this.clear = nothing;
    };
    const draw = () => {
      pictures++;
      const now = win.performance.now() - flight.from;
      const gone = (now - flight.at - REST) / FADE;
      if (gone >= 1) {
        this.clear();
        return;
      }
      // With the roll out of the page, they stay where they were.
      const at = first && place.follow?.();
      if (at && at.bottom > at.top && at.top - first.top !== moved) {
        moved = at.top - first.top;
        canvas.setCssStyles({ transform: `translateY(${moved}px)` });
      }
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      drawDice(context, drawing, now, { flame: place.colors.flame, leaving: gone > 0 ? 1 - gone : 1, scale });
      frame = win.requestAnimationFrame(draw);
    };
    draw();
  }

  /** Something opens where the dice of `owner` are: it is seen when they are gone. The dice of another roll that already stopped go away. */
  cover(owner: unknown, el: HTMLElement): void {
    const { drawn } = this;
    if (drawn && drawn.owner === owner) {
      drawn.covered.add(el);
      el.addClass('is-covered');
    } else if (!this.flight) this.clear();
  }

  /** Shows the result now, if dice are on their way. */
  land(): void {
    const { flight } = this;
    this.flight = null;
    flight?.land();
  }

  /** A click on what is being thrown only shows its result. True when it did. */
  skip(owner: unknown): boolean {
    if (this.flight?.owner !== owner || owner === undefined) return false;
    this.land();
    return true;
  }

  stop(): void {
    this.land();
    this.clear();
  }
}

/** The colors of each die: in the air, where nothing tells the result, and when it stopped. */
export const painted = (flying: readonly Flying[], colors: Chosen, theme: ReadColor) => flying.map((die) => ({ die, air: colorOf(die.die.facts, colors, theme, false), stopped: colorOf(die.die.facts, colors, theme) }));

/** Draws dice at rest, all in one place that is `width` pixels wide and as tall as they need. They are always the same for the same dice. */
export function drawStill(canvas: HTMLCanvasElement, dice: readonly Thrown[], colors: Chosen, width: number): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const size = 22;
  const tip = colors.flame ? tipOf(dice) * size : 0;
  const tall = Math.max(GAP * size, heightOf(dice, width, size));
  const height = tall + tip;
  const scale = Math.min(canvas.doc.defaultView?.devicePixelRatio || 1, 3);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.setCssStyles({ width: `${width}px`, height: `${height}px` });
  drawDice(context, painted(plan(dice, { x: 0, y: tip, width, height: tall }, size, () => 0.5), colors, themeColors(canvas.doc)), Infinity, { flame: colors.flame, leaving: 1, scale });
}

interface Drawing {
  flame?: Path2D | null;
  /** From 1 to 0, as they go away. */
  leaving: number;
  scale: number;
}

/** The dice as they are `now`. The shadows are under everything, and the flames are under every die. */
export function drawDice(context: CanvasRenderingContext2D, dice: ReturnType<typeof painted>, now: number, { flame, leaving, scale }: Drawing): void {
  const there = dice.flatMap(({ die, air, stopped }) => {
    const at = moment(die, now);
    return at ? [{ die, at, color: at.done === 1 ? stopped : air }] : [];
  });
  for (const { die, at } of there) drawShadow(context, die, at, leaving, scale);
  if (flame) for (const { die, at } of there) drawFlame(context, flame, die, at, flameOf(die, now), leaving, scale);
  for (const { die, at, color } of there) drawDie(context, die, at, color, leaving, scale);
}

/** The tip of a small flame, which rises from behind the die: `up` goes from 0 to 1. */
function drawFlame(context: CanvasRenderingContext2D, flame: Path2D, flying: Flying, at: Moment, up: number, leaving: number, scale: number): void {
  // It goes away before its die, which would leave it alone on the screen.
  const alpha = 0.85 * up * Math.max(0, 1 - (1 - leaving) * 2.5);
  if (alpha <= 0) return;
  const { x, y, size, die } = flying;
  context.save();
  if (die.dropped || leaving < 1) {
    // The die is see-through, and the flame would be a stain behind its number.
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.beginPath();
    context.rect(x - 3 * size, y - 3 * size, 6 * size, 6 * size);
    for (const { outline } of sidesOf(flying, at)) trace(context, outline);
    context.clip('evenodd');
  }
  // In the square of the icon, the flame goes from 2 to 22, and its middle is 12.
  const one = (scale * 1.15 * size * (0.4 + 0.6 * up)) / 20;
  context.setTransform(one, 0, 0, one, scale * x - 12 * one, scale * (y - 0.35 * size) - 22 * one);
  context.globalAlpha = alpha * (die.dropped ? 0.35 : 1);
  const fire = context.createLinearGradient(0, 2, 0, 22);
  fire.addColorStop(0, '#f0602a');
  fire.addColorStop(1, '#ffb52e');
  context.fillStyle = fire;
  context.fill(flame);
  context.restore();
}

/** Adds a closed line to the path. */
function trace(context: CanvasRenderingContext2D, [start, ...rest]: readonly Point[]): void {
  context.moveTo(...start);
  for (const point of rest) context.lineTo(...point);
  context.closePath();
}

/** How low the dice of a phone can be: over the bar that floats on the note, which a window covers, or over the one of the system. */
function floorOf(doc: Document, win: Window, height: number): number {
  const bar = doc.querySelector('.modal-container') ? null : doc.querySelector('.mobile-navbar')?.getBoundingClientRect();
  if (bar && bar.bottom > bar.top && bar.top > height / 2) return Math.min(height, bar.top);
  const safe = parseFloat(win.getComputedStyle(doc.body).getPropertyValue('--safe-area-inset-bottom'));
  return Math.min(height, win.innerHeight - (safe || 0));
}

/** The widest place for the dice next to a roll, in pixels. */
const NEAR = 480;

/**
 * Where the dice stop: below the roll that was clicked, or above it when there is no room; with no roll, in the lower
 * part of the window. `tall` is the height that they take in a width.
 */
export function boxOf(width: number, height: number, { roll, above, phone }: Pick<Place, 'roll' | 'above' | 'phone'>, tall: (width: number) => number): Box {
  const edge = phone ? 12 : 24;
  const there = above && above.bottom > above.top ? above : null;
  // Only what is at the bottom takes room from there: on a phone, the roller.
  const floor = there && there.top > height * 0.3 ? Math.min(height, there.top) : height;
  // An iPhone leaves a part of the note in sight beside the dice tray, and over the dice.
  const left = Math.max(edge, there?.left ?? 0);
  const right = Math.min(width - edge, there?.right ?? width);
  if (!roll || roll.bottom <= roll.top || roll.bottom < 0 || roll.top > floor) {
    const own = Math.min(phone ? 200 : 260, floor * 0.45);
    return { x: left, y: floor - own - edge, width: right - left, height: own };
  }
  const wide = Math.min(NEAR, right - left);
  const x = Math.max(left, Math.min((roll.left + roll.right - wide) / 2, right - wide));
  const needs = tall(wide);
  const from = roll.bottom + 8;
  const under = floor - edge - from;
  const over = roll.top - 8 - edge;
  if (needs <= under) return { x, y: from, width: wide, height: needs };
  if (needs <= over) return { x, y: roll.top - 8 - needs, width: wide, height: needs };
  // Smaller, where there is more room.
  return under >= over ? { x, y: from, width: wide, height: Math.max(40, under) } : { x, y: edge, width: wide, height: Math.max(40, over) };
}

/** From black (-1), by the color (0), to white (1). */
const shade = (color: Color, by: number): string => `rgb(${color.map((c) => Math.round(by < 0 ? c * (1 + by) : c + (255 - c) * by)).join(',')})`;

/** How much a die is seen. One that does not count is seen to be left out only when it stops. */
const alphaOf = ({ die: { dropped } }: Flying, { done }: Moment, leaving: number): number => leaving * (dropped ? 1 - 0.6 * Math.max(0, (done - 0.75) / 0.25) : 1);

function drawShadow(context: CanvasRenderingContext2D, die: Flying, at: Moment, leaving: number, scale: number): void {
  const { size } = die;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  const low = 1 / (1 + at.height / size);
  context.globalAlpha = alphaOf(die, at, leaving) * 0.35 * low;
  context.fillStyle = '#000';
  context.beginPath();
  // A d4 stops on a corner, with a face up, so it goes less far down than the others.
  const down = die.die.solid === 'd4' ? 0.3 : 0.62;
  context.ellipse(at.x, at.y + size * down, size * (0.75 + 0.3 * low), size * (0.35 + 0.15 * low), 0, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;
}

/** Whether white is read better than black on this color. */
const isDark = ([red, green, blue]: Color): boolean => red * 0.3 + green * 0.59 + blue * 0.11 < 150;

function drawDie(context: CanvasRenderingContext2D, die: Flying, at: Moment, color: Color, leaving: number, scale: number): void {
  const { size, sides } = die;
  const ink = isDark(color) ? '#fff' : '#111';
  const plain = () => context.setTransform(scale, 0, 0, scale, 0, 0);
  plain();
  context.globalAlpha = alphaOf(die, at, leaving);
  context.lineJoin = 'round';
  context.lineWidth = Math.max(1, size / 26);
  // The lines of an edge wait for all of its parts: each part would paint over the end of the line of the one before it.
  const lines: (() => void)[] = [];
  for (const { index, rim, outline, light, toMe, writing } of sidesOf(die, at)) {
    if (!rim) for (const line of lines.splice(0)) line();
    const line = shade(color, light * 0.4 + 0.05);
    context.fillStyle = shade(color, light * 0.55 - 0.4);
    context.beginPath();
    trace(context, outline);
    context.fill();
    if (rim) {
      lines.push(drawRim(context, outline, line));
      continue;
    }
    context.strokeStyle = line;
    context.stroke();

    // One that is almost on its edge has no room to read.
    if (toMe < 0.2 || sides[index] < 0) continue;
    const [rightX, rightY, downX, downY, x, y] = writing;
    context.setTransform(scale * rightX, scale * rightY, scale * downX, scale * downY, scale * x, scale * y);
    context.fillStyle = ink;
    write(context, die, at, index);
    plain();
  }
  // A coin that is seen from its side has nothing after its edge.
  for (const line of lines) line();
  context.globalAlpha = 1;
}

/** What the face says, with the middle of the face at 0, 0. */
function write(context: CanvasRenderingContext2D, { die, size, faces, sides, time }: Flying, { done }: Moment, index: number): void {
  const room = faces[index].room * size;
  if (die.pictures) {
    const side = (room * 1.25) / 24;
    context.scale(side, side);
    context.translate(-12, -12);
    context.fill(new Path2D(PICTURES[die.pictures][sides[index]]));
    return;
  }
  // What a spinner shows while it turns is smeared, and tells nothing of its result.
  const turning = die.solid === 'spinner' && done < 1;
  const passing = turning && done < SETTLED;
  const text = die.faces[passing ? 1 + (Math.floor((done * time) / PASS) % (die.faces.length - 1)) : sides[index]];
  if (typeof text !== 'string') return drawSigns(context, text, room);
  if (text === '') return;
  const inLetters = (tall: number) => (context.font = `700 ${tall}px sans-serif`);
  const isRound = die.solid === 'coin' || die.solid === 'spinner';
  let tall = room * (isRound ? 1.15 : text.length > 2 ? 0.75 : text.length > 1 ? 1.05 : 1.3);
  inLetters(tall);
  if (isRound) {
    // A word of a coin, or a number of any size, takes the width that there is.
    const fits = (room * 1.55) / context.measureText(text).width;
    if (fits < 1) inLetters((tall *= fits));
  }
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const line = tall * dropOf(text);
  if (turning) drawSmeared(context, text, line, 1 - done);
  else context.fillText(text, 0, line);
  // Upside down, each of these is the other one. A d6 and a d8 have no 9.
  const isTwin = !isRound && die.faces.length > 8 && ['6', '9'].includes(text);
  if (isTwin) context.fillRect(-tall / 4, tall * 0.46, tall / 2, Math.max(1, tall * 0.08));
}

/** The symbols of a face, side by side, with all of them inside the circle that the face has room for. */
function drawSigns(context: CanvasRenderingContext2D, symbols: readonly string[], room: number): void {
  const each = (room * (symbols.length > 1 ? 0.8 : 1.05)) / 24;
  context.scale(each, each);
  context.translate(-12 - 13 * (symbols.length - 1), -12);
  for (const symbol of symbols) {
    context.fill(new Path2D(SIGNS[symbol]), 'evenodd');
    context.translate(26, 0);
  }
}

/** The pictures of a coin, in a square of 24. */
const PORTRAIT = 'M12 2.5a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6zM3.5 21.5a8.5 8 0 0 1 17 0z';
const CROWN = 'M2.5 6.5l5 4.5L12 3.5l4.5 7.5l5-4.5l-2 10.5h-15zM4.5 18.5h15v2.5h-15z';
/** What a 1 and a 2 have. */
const PICTURES: Record<Pictures, readonly [string, string]> = {
  heads: [PORTRAIT, CROWN],
  tails: [CROWN, PORTRAIT],
};

/** A part of the edge of a coin. Gives what draws its lines, which only its two circles have. */
function drawRim(context: CanvasRenderingContext2D, corners: readonly Point[], line: string): () => void {
  const between = (from: number, to: number) => {
    context.beginPath();
    context.moveTo(...corners[from]);
    context.lineTo(...corners[to]);
    context.stroke();
  };
  const { lineWidth } = context;
  // The parts are painted side by side, and between two of them the page would be seen.
  context.strokeStyle = context.fillStyle;
  context.lineWidth = 0.6;
  between(1, 2);
  context.lineWidth = lineWidth;
  return () => {
    const { lineCap } = context;
    context.strokeStyle = line;
    context.lineCap = 'round';
    between(0, 1);
    between(2, 3);
    context.lineCap = lineCap;
  };
}

/** How long each number of a spinner shows, in milliseconds, and when the one of the result comes. */
const PASS = 70;
const SETTLED = 0.86;
const COPIES = 9;

/** A text that turns: many of it, each one a little farther. `left` goes from 1 to 0 as it slows down. */
function drawSmeared(context: CanvasRenderingContext2D, text: string, y: number, left: number): void {
  const { globalAlpha } = context;
  const far = Math.min(1.5, left * 4);
  context.globalAlpha = globalAlpha * 0.22;
  for (let i = 0; i < COPIES; i++) {
    const turn = (i / (COPIES - 1) - 0.5) * far;
    context.rotate(turn);
    context.fillText(text, 0, y);
    context.rotate(-turn);
  }
  context.globalAlpha = globalAlpha;
}
