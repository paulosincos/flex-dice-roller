/** How a die looks from where the person is: which of its faces show, where their corners are, and how the light falls on them. Pure. */
import { TILT, around, compose, turned } from './flight.ts';
import type { Flying, Moment } from './flight.ts';
import { cross, dot } from './solids.ts';
import type { Face, Vec } from './solids.ts';

const LEAN = around([1, 0, 0], -TILT);
/** Where the light comes from: right, up, and out of the screen. */
const LIGHT: Vec = [-0.35, 0.55, 0.76];

/** A place on the screen, in pixels. */
export type Point = readonly [x: number, y: number];

/** A face that shows. */
export interface Seen {
  /** Its place in the faces of the die. */
  index: number;
  rim: boolean;
  outline: Point[];
  /** How much it looks to the person: 1 is all of it, and 0 is its edge. */
  toMe: number;
  /** From -1, in the dark, to 1. */
  light: number;
  /** What draws a text in it, lying on the face, from the middle of the face: the first four numbers have no size. */
  writing: readonly [number, number, number, number, number, number];
}

/** How much a face has to look to the person to be drawn: less is only a line. */
const EDGE = 0.01;

/** The faces that show, in the order of the solid. No face of a die is in front of another one. */
export function sidesOf({ faces, size }: Pick<Flying, 'faces' | 'size'>, { x, y, height, turn }: Moment): Seen[] {
  const view = compose(turn, LEAN);
  const see = (v: Vec): Vec => turned(view, v);
  const floor = y - height * Math.sin(TILT);
  const place = (v: Vec): Point => {
    const [right, up] = see(v);
    return [x + right * size, floor - up * size];
  };
  return faces.flatMap(({ normal, up, center, corners, rim }: Face, index) => {
    const look = see(normal);
    if (look[2] <= EDGE) return [];
    // On the screen y goes down. A text goes to its right, and down from its top.
    const [rightX, rightY] = see(cross(up, normal));
    const [upX, upY] = see(up);
    return [{ index, rim: rim === true, outline: corners.map(place), toMe: look[2], light: dot(look, LIGHT), writing: [rightX, -rightY, -upX, upY, ...place(center)] as const }];
  });
}
