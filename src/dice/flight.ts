/**
 * Where each die is at each moment. The end is known from the start: the die rolls to it, and nothing here decides a face. Pure.
 */
import { ORIGIN, cross, dot, go, positions, solid, upright } from './solids.ts';
import type { Face, Vec } from './solids.ts';
import type { Thrown } from './thrown.ts';

/** The time of a throw, of the ones that explosions add after it, and of the dice at rest and leaving, in milliseconds. */
export const THROW = 900;
export const SECOND = 700;
export const REST = 1100;
export const FADE = 400;
/** The table is seen from the front and from above, so a die shows its top and some of its sides: how much from above, as an angle. */
export const TILT = 0.5;
/** How long the flame of a die that exploded takes to rise from behind it, in milliseconds. */
export const BURN = 450;

/** A turn in space, as a quaternion: the axis, as long as the sine of half the angle, and the cosine of that half. */
export interface Turn {
  axis: Vec;
  cos: number;
}

/** A turn of `angle` around `axis`, which has length 1. */
export const around = (axis: Vec, angle: number): Turn => ({ axis: go(ORIGIN, axis, Math.sin(angle / 2)), cos: Math.cos(angle / 2) });

export function turned({ axis, cos }: Turn, v: Vec): Vec {
  const aside = cross(axis, v);
  return go(go(v, aside, 2 * cos), cross(axis, aside), 2);
}

/** Both turns as one: `first`, and then `next`. */
export const compose = (first: Turn, next: Turn): Turn => ({
  axis: go(go(cross(next.axis, first.axis), first.axis, next.cos), next.axis, first.cos),
  cos: next.cos * first.cos - dot(next.axis, first.axis),
});

/** The shortest turn that takes one direction to another. Between two that are opposite any axis is as short, and it is `spare`. */
function toward(from: Vec, to: Vec, spare: Vec): Turn {
  const cos = Math.sqrt(Math.max(0, (1 + dot(from, to)) / 2));
  return cos < 1e-6 ? { axis: spare, cos: 0 } : { axis: go(ORIGIN, cross(from, to), 1 / (2 * cos)), cos };
}

const UP: Vec = [0, 1, 0];
const FRONT: Vec = [0, 0, 1];

/** The turn that puts a face up, with its text to be read. */
export function faceUp({ normal, up }: Face): Turn {
  const front = toward(normal, FRONT, up);
  return compose(front, toward(turned(front, up), UP, FRONT));
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Flying {
  die: Thrown;
  faces: Face[];
  /** What each face shows: a place in `die.faces`. */
  sides: number[];
  /** Where it stops, in pixels, and its size. */
  x: number;
  y: number;
  size: number;
  /** Where it comes from, seen from where it stops. */
  from: { x: number; y: number };
  start: number;
  time: number;
  end: Turn;
}

/** How far the dice are from each other, in sizes. */
export const GAP = 2.35;

/** How many dice go in each line, of at most `wide`. Two dice that are one number are never in different lines. */
export function linesOf(dice: readonly Thrown[], wide: number): number[] {
  const lines: number[] = [];
  for (let i = 0; i < dice.length; i++) {
    const last = lines.length - 1;
    const room = dice[i + 1]?.joined ? 2 : 1;
    if (last >= 0 && (dice[i].joined || lines[last] + room <= wide)) lines[last]++;
    else lines.push(1);
  }
  return lines;
}

/** How many dice of this size fit side by side. */
const across = (width: number, size: number): number => Math.max(1, Math.floor(width / (GAP * size)));

/** The height that the dice take in this width. */
export const heightOf = (dice: readonly Thrown[], width: number, size: number): number => linesOf(dice, across(width, size)).length * GAP * size;

/** Gives each die a place in the box, and the way to it. */
export function plan(dice: readonly Thrown[], box: Box, size: number, random: () => number = Math.random): Flying[] {
  while (size > 8 && heightOf(dice, box.width, size) > box.height) size -= 1;
  const step = GAP * size;
  const lines = linesOf(dice, across(box.width, size));
  const places = lines.flatMap((own, line) => Array.from({ length: own }, (_, at) => ({ own, line, at })));
  // They all come from the same side, as from one hand.
  const side = random() < 0.5 ? -1 : 1;
  return dice.map((die, i) => {
    const { own, line, at } = places[i];
    const shake = () => (random() - 0.5) * 0.3 * size;
    // Each die is in the middle of its own square, and the squares are in the middle of the box.
    const x = box.x + (box.width - own * step) / 2 + (at + 0.5) * step + shake();
    const y = box.y + (box.height - lines.length * step) / 2 + (line + 0.5) * step + shake();
    const faces = solid(die.solid);
    const sides = positions(die.solid).map((position) => position - 1);
    const face = faces[sides.indexOf(die.lands)];
    const time = die.wave === 1 ? SECOND * (0.8 + random() * 0.2) : THROW * (0.75 + random() * 0.25);
    const away = Math.min(box.width, 700) * (0.6 + random() * 0.3);
    return {
      die,
      faces: upright(faces, face, go(go(ORIGIN, face.up, Math.cos(TILT)), face.normal, Math.sin(TILT))),
      sides,
      x,
      y,
      size,
      from: { x: side * away, y: away * (0.1 + random() * 0.25) },
      start: die.wave === 1 ? THROW : 0,
      time,
      // Not all straight, so they look thrown and not placed.
      end: compose(faceUp(face), around(FRONT, (random() - 0.5) * 0.5)),
    };
  });
}

/** When the last die lands. */
export function landing(dice: readonly Flying[]): number {
  return Math.max(...dice.map(({ start, time }) => start + time));
}

const explodes = ({ die }: Pick<Flying, 'die'>): boolean => die.facts.events.includes('exploded');

/** The room that the tip of a flame takes over the dice, in sizes of a die; none when no die exploded. */
export const tipOf = (dice: readonly Thrown[]): number => (dice.some((die) => explodes({ die })) ? 0.6 : 0);

/** When the last flame is up, or when the last die lands. */
export function burnt(dice: readonly Flying[]): number {
  return Math.max(landing(dice), ...dice.filter(explodes).map(({ start, time }) => start + time + BURN));
}

/** How much of the flame of a die is up, from 0 to 1: fast at first, and then slower. None before the die stops, or when it did not explode. */
export function flameOf(die: Flying, now: number): number {
  const since = now - die.start - die.time;
  if (since <= 0 || !explodes(die)) return 0;
  return 1 - (1 - Math.min(1, since / BURN)) ** 2;
}

export interface Moment {
  x: number;
  y: number;
  /** How high it is above the table, in pixels. */
  height: number;
  turn: Turn;
  /** From 0 to 1; 1 once it landed. */
  done: number;
}

/** How much a spinner turns until it stops. */
const SPIN = 10 * Math.PI;

/** Where the die is `now` milliseconds after the throw; null before it is thrown. */
export function moment(die: Flying, now: number): Moment | null {
  if (now < die.start) return null;
  const done = Math.min(1, (now - die.start) / die.time);
  const left = (1 - done) ** 2;
  const { from, size } = die;
  const far = Math.hypot(from.x, from.y);
  // It rolls on the table: the side that faces the person goes the way the die goes. In `from` y goes down, and here it goes up.
  const axis: Vec = [from.y / far, from.x / far, 0];
  // A spinner stands on its point, and slides.
  if (die.die.solid === 'spinner') return { x: die.x + from.x * left, y: die.y + from.y * left, height: 0, turn: compose(die.end, around(FRONT, left * SPIN)), done };
  return {
    x: die.x + from.x * left,
    y: die.y + from.y * left,
    height: Math.abs(Math.cos(done * Math.PI * 2.5)) * (1 - done) ** 2 * size * 3,
    turn: compose(die.end, around(axis, (left * far) / (size * 0.9))),
    done,
  };
}
