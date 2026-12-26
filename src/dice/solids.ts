/**
 * The solids of the dice: their faces, and what is written in each one. Pure, so it runs under plain Node.
 *
 * A die is given by where its faces look to, and not by its corners. All of its faces are as far from its center, so each
 * one is what is left of a big square after every other face takes away what is beyond it.
 */

export type Vec = readonly [number, number, number];

export interface Face {
  /** The corners, around the face. */
  corners: Vec[];
  center: Vec;
  /** Points out of the solid, and has length 1. */
  normal: Vec;
  /** The top of what is written in the face. */
  up: Vec;
  /** From the center to the nearest side: the room for the text. */
  room: number;
  /** A part of the edge of a coin: the first two corners are in one circle, and the others in the other one. */
  rim?: true;
}

/** `coin` is a `d2`, and `spinner` is for a die with no solid of its own: a top, which shows one number. */
export type SolidName = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'coin' | 'spinner';

export const ORIGIN: Vec = [0, 0, 0];
export const dot = ([a, b, c]: Vec, [x, y, z]: Vec): number => a * x + b * y + c * z;
/** A direction square to both. */
export const cross = ([a, b, c]: Vec, [x, y, z]: Vec): Vec => [b * z - c * y, c * x - a * z, a * y - b * x];
/** `from`, and then `many` times `way`. */
export const go = (from: Vec, way: Vec, many = 1): Vec => [from[0] + many * way[0], from[1] + many * way[1], from[2] + many * way[2]];
const long = ([x, y, z]: Vec): number => Math.hypot(x, y, z);
const unit = (way: Vec): Vec => go(ORIGIN, way, 1 / long(way));
const middle = (points: readonly Vec[]): Vec => points.reduce((sum, point) => go(sum, point, 1 / points.length), ORIGIN);

/** Faces around the die at one height, as a parallel of a globe: how many, and how much they look up for each step out. */
type Ring = readonly [faces: number, climb: number];

/** The ring and the one that is opposite, face by face. */
const twice = ([faces, climb]: Ring): Ring[] => [[faces, climb], [faces, -climb]];
const TOP: Ring = [1, Infinity];

const RINGS: Record<Exclude<SolidName, 'coin' | 'spinner'>, readonly Ring[]> = {
  d4: [TOP, [3, -Math.SQRT1_2 / 2]],
  d6: [...twice(TOP), [4, 0]],
  d8: twice([4, Math.SQRT1_2]),
  // With this climb, its two tips are as far from the center as the other corners are from the line between the tips.
  d10: twice([5, (1 + Math.cos(Math.PI / 5)) / 2]),
  d12: [...twice(TOP), ...twice([5, 1 / 2])],
  d20: [...twice([5, (3 + Math.sqrt(5)) / 4]), ...twice([5, (3 - Math.sqrt(5)) / 4])],
};

/** Where each face of a ring looks to. One that looks down starts half a turn later, to be opposite the one that looks up. */
function looks([faces, climb]: Ring): Vec[] {
  if (!Number.isFinite(climb)) return [[0, 0, Math.sign(climb)]];
  const start = climb < 0 ? Math.PI : 0;
  return Array.from({ length: faces }, (_, i) => {
    const angle = start + (i / faces) * 2 * Math.PI;
    return unit([Math.cos(angle), Math.sin(angle), climb]);
  });
}

const FEW = 1e-9;

/** What is left of a flat shape when the face that looks to `look`, at 1 from the center, takes away what is beyond it. */
function trimmed(shape: Vec[], look: Vec): Vec[] {
  return shape.flatMap((corner, i) => {
    const next = shape[(i + 1) % shape.length];
    const beyond = dot(corner, look) - 1;
    const after = dot(next, look) - 1;
    const kept = beyond > FEW ? [] : [corner];
    // The side to the next corner goes through the face, and ends or starts there.
    if (Math.abs(beyond) > FEW && Math.abs(after) > FEW && beyond > 0 !== after > 0) kept.push(go(corner, go(next, corner, -1), beyond / (beyond - after)));
    return kept;
  });
}

/** The corners of the face that looks to `look`, in a die whose faces look to `all`. From out of the die, they go against the clock. */
function cornersOf(look: Vec, all: readonly Vec[]): Vec[] {
  const right = unit(cross(Math.abs(look[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], look));
  const up = cross(look, right);
  // The farthest corner of a face is the one of a d4, at less than 3 from its middle.
  const square = [[3, 3], [-3, 3], [-3, -3], [3, -3]].map(([x, y]) => go(go(look, right, x), up, y));
  return all.reduce(trimmed, square);
}

/** A flat face, with where its text goes. */
function faceOf(corners: Vec[], normal: Vec): Face {
  const center = middle(corners);
  const spokes = corners.map((corner) => go(corner, center, -1));
  const most = Math.max(...spokes.map(long));
  // The top is the farthest corner: the tip of a triangle and of the face of a d10. A square is written along its side.
  const far = spokes.filter((spoke) => long(spoke) > most - FEW);
  const up = unit(far.length === 4 ? go(far[0], far[1]) : far[0]);
  const sides = spokes.map((spoke, i) => {
    const next = spokes[(i + 1) % spokes.length];
    return long(cross(spoke, next)) / long(go(next, spoke, -1));
  });
  return { corners, center, normal, up, room: Math.min(...sides) };
}

/** Corners in a circle around the axis that goes up. */
const circle = (sides: number, radius: number, height: number): Vec[] => Array.from({ length: sides }, (_, i): Vec => [radius * Math.cos(((i + 0.5) * 2 * Math.PI) / sides), radius * Math.sin(((i + 0.5) * 2 * Math.PI) / sides), height]);

/** A solid made of circles, from the top to the bottom. Its last two faces are the top and the bottom. */
function turnedSolid(circles: Vec[][], rim: boolean): Face[] {
  const flat = (corners: Vec[], normal: Vec): Face => ({ corners, center: [0, 0, corners[0][2]], normal, up: [0, 1, 0], room: Math.hypot(corners[0][0], corners[0][1]) });
  const sides = circles.slice(1).flatMap((low, n) =>
    low.map((a, i): Face => {
      const j = (i + 1) % low.length;
      const corners = [a, low[j], circles[n][j], circles[n][i]];
      const normal = unit(cross(go(low[j], a, -1), go(circles[n][j], a, -1)));
      return { corners, center: middle(corners), normal, up: [0, 0, 1], room: 0, ...(rim ? { rim } : {}) };
    }),
  );
  return [...sides, flat(circles[0], [0, 0, 1]), flat(circles[circles.length - 1], [0, 0, -1])];
}

const TURNED: Record<'coin' | 'spinner', () => Face[]> = {
  coin: () => turnedSolid([circle(40, 0.95, 0.1), circle(40, 0.95, -0.1)], true),
  spinner: () => turnedSolid([circle(8, 0.8, 0.32), circle(8, 0.95, 0.08), circle(8, 0.12, -0.72)], false),
};

const made = new Map<SolidName, Face[]>();

/** The faces of a solid whose corners are at most 1 from its center. */
export function solid(name: SolidName): Face[] {
  const known = made.get(name);
  if (known) return known;
  const faces = name === 'coin' || name === 'spinner' ? TURNED[name]() : flatSided(RINGS[name]);
  made.set(name, faces);
  return faces;
}

/** The faces of the die with these rings, made as large as they can be. */
function flatSided(rings: readonly Ring[]): Face[] {
  const all = rings.flatMap(looks);
  const shapes = all.map((look) => cornersOf(look, all));
  const size = Math.max(...shapes.flat().map(long));
  return shapes.map((corners, i) => faceOf(corners.map((corner) => go(ORIGIN, corner, 1 / size)), all[i]));
}

/**
 * The same faces, with what is written in each one as upright as its shape lets it be when `top` is the face that is read
 * and `sky` is up for who looks. The tip of the face of a d10 is always its top.
 */
export function upright(faces: readonly Face[], top: Face, sky: Vec): Face[] {
  return faces.map((face) => {
    const { corners, center, normal } = face;
    if (face === top || dot(normal, top.normal) < FEW - 1) return face;
    const spokes = corners.map((corner) => go(corner, center, -1));
    if (spokes.some((spoke) => Math.abs(long(spoke) - long(spokes[0])) > FEW)) return face;
    const sides = spokes.map((spoke, i) => go(spoke, spokes[(i + 1) % spokes.length]));
    // A square is written along its side.
    const ways = (corners.length === 4 ? sides : [...spokes, ...sides]).map(unit);
    return { ...face, up: ways.reduce((best, way) => (dot(way, sky) > dot(best, sky) + FEW ? way : best)) };
  });
}

/** Which position, from 1, is in each face, and 0 in one with nothing. Two faces that are opposite add up to one more than the faces, as in real dice. */
export function positions(name: SolidName): number[] {
  const faces = solid(name);
  const out = faces.map(() => 0);
  if (name === 'coin' || name === 'spinner') {
    out[faces.length - 2] = 1;
    if (name === 'coin') out[faces.length - 1] = 2;
    return out;
  }
  let low = 1;
  faces.forEach((face, i) => {
    if (out[i] !== 0) return;
    const other = faces.findIndex((f) => dot(f.normal, face.normal) < -1 + FEW);
    out[i] = low;
    if (other >= 0) out[other] = faces.length + 1 - low;
    low++;
  });
  return out;
}
