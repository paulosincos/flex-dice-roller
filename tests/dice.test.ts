import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine } from 'diceglot';
import type { RollPart } from 'diceglot';
import { notationChoice, partsOf } from '../src/engine.ts';
import type { NotationName } from '../src/engine.ts';
import { BURN, THROW, TILT, around, burnt, compose, faceUp, flameOf, heightOf, landing, linesOf, moment, plan, tipOf, turned } from '../src/dice/flight.ts';
import { middleOfInk } from '../src/dice/ink.ts';
import { hexColor, readColor } from '../src/dice/color.ts';
import type { Color } from '../src/dice/color.ts';
import { CHOICES, areDefault, isComplete, colorOf, defaultRules, freshColor, readRules, ruleColor, ruleOf } from '../src/dice/rules.ts';
import type { Chosen, Condition, Facts, Rule } from '../src/dice/rules.ts';
import { MODIFIERS, NOWHERE, modifiersOf } from '../src/dice/where.ts';
import { cross, dot, positions, solid } from '../src/dice/solids.ts';
import { symbolFaces } from '../src/dice/symbols.ts';
import { boxOf, drawDice } from '../src/dice/tray.ts';
import type { SolidName, Vec } from '../src/dice/solids.ts';
import { sidesOf } from '../src/dice/view.ts';
import { thrownOf } from '../src/dice/thrown.ts';
import type { Before, Thrown } from '../src/dice/thrown.ts';

const SOLIDS: [SolidName, corners: number][] = [['d4', 3], ['d6', 4], ['d8', 3], ['d10', 4], ['d12', 5], ['d20', 3]];

test('each solid has its faces, flat, and a place for each number', () => {
  for (const [name, corners] of SOLIDS) {
    const count = Number(name.slice(1));
    const faces = solid(name);
    assert.equal(faces.length, count, name);
    for (const face of faces) {
      assert.equal(face.corners.length, corners, name);
      const far = dot(face.normal, face.center);
      assert.ok(far > 0 && face.room > 0.15, name);
      for (const corner of face.corners) assert.ok(Math.abs(dot(face.normal, corner) - far) < 1e-3, name);
      assert.ok(Math.abs(dot(face.up, face.normal)) < 1e-6, name);
    }
    assert.deepEqual([...positions(name)].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i + 1));
  }
  // As in a real d20, the 20 is opposite the 1.
  const at = positions('d20');
  const faces = solid('d20');
  assert.ok(dot(faces[at.indexOf(20)].normal, faces[at.indexOf(1)].normal) < -0.99);
});

test('the solids are the ones of real dice', () => {
  // How many corners each one has, and the angle between two faces that share a side, from any table of solids. A d10 is not
  // a regular one: its sides are of two kinds, at a tip and around its middle.
  const known: Record<string, [corners: number, ...angles: number[]]> = { d4: [4, 70.53], d6: [8, 90], d8: [6, 109.47], d10: [12, 128.31, 89.72], d12: [20, 116.57], d20: [12, 138.19] };
  for (const [name] of SOLIDS) {
    const faces = solid(name);
    const [corners, ...angles] = known[name];
    const all = faces.flatMap((face) => face.corners);
    const apart = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    assert.equal(all.filter((corner, i) => all.findIndex((other) => apart(corner, other) < 1e-6) === i).length, corners, name);
    assert.ok(Math.abs(Math.max(...all.map((corner) => Math.hypot(...corner))) - 1) < 1e-9, name);
    const far = faces.map((face) => dot(face.normal, face.center));
    assert.ok(Math.max(...far) - Math.min(...far) < 1e-9, name);
    for (const face of faces) {
      assert.ok(Math.abs(Math.hypot(...face.normal) - 1) < 1e-9 && Math.abs(Math.hypot(...face.up) - 1) < 1e-9, name);
      face.corners.forEach((corner, i) => {
        const next = face.corners[(i + 1) % face.corners.length];
        // The corners go around the face against the clock, seen from out of the die.
        const [a, b] = [corner, next].map((at): Vec => [at[0] - face.center[0], at[1] - face.center[1], at[2] - face.center[2]]);
        assert.ok(dot(cross(a, b), face.normal) > 0, name);
        const beside = faces.filter((other) => other !== face && [corner, next].every((at) => other.corners.some((one) => apart(one, at) < 1e-6)));
        assert.equal(beside.length, 1, name);
        const between = 180 - (Math.acos(dot(face.normal, beside[0].normal)) * 180) / Math.PI;
        assert.ok(angles.some((angle) => Math.abs(between - angle) < 0.01), `${name}: ${between}°`);
      });
    }
  }
  // Two faces that are opposite add up to one more than the faces. A d4 has none.
  for (const name of ['d6', 'd8', 'd10', 'd12', 'd20'] as const) {
    const at = positions(name);
    solid(name).forEach((face, i, faces) => assert.equal(at[i] + at[faces.findIndex((other) => dot(other.normal, face.normal) < -0.999999)], faces.length + 1, name));
  }
});

const near = (a: readonly number[], b: readonly number[], what?: string) => assert.ok(a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) < 1e-9), `${what ?? ''} ${a.join()} is not ${b.join()}`);

test('a turn goes against the clock around its axis, and two turns are one', () => {
  const [x, y, z]: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const quarter = Math.PI / 2;
  near(turned(around(z, quarter), x), y);
  near(turned(around(x, quarter), y), z);
  near(turned(around(y, quarter), z), x);
  near(turned(around(z, Math.PI / 6), x), [Math.sqrt(3) / 2, 1 / 2, 0]);
  near(turned(around(z, 0), [1, 2, 3]), [1, 2, 3]);
  // First around z, and then around x: the other way around it is another turn.
  near(turned(compose(around(z, quarter), around(x, quarter)), x), z);
  near(turned(compose(around(x, quarter), around(z, quarter)), x), y);
  let whole = around(y, 0);
  for (let i = 0; i < 12; i++) whole = compose(whole, around(y, Math.PI / 6));
  near(turned(whole, [1, 2, 3]), [1, 2, 3]);
});

test('any face of any solid can be up, with its text to be read', () => {
  for (const name of [...SOLIDS.map(([one]) => one), 'coin', 'spinner'] as const)
    for (const face of solid(name).filter(({ room }) => room > 0)) {
      const turn = faceUp(face);
      near(turned(turn, face.normal), [0, 0, 1], name);
      near(turned(turn, face.up), [0, 1, 0], name);
    }
});

test('the faces that show are the ones that look to the person, and the text of the one that is up is straight', () => {
  for (const [name] of SOLIDS) {
    const count = Number(name.slice(1));
    for (let lands = 0; lands < count; lands++) {
      const die: Thrown = { ...rolled('1d6', [1]).thrown![0], solid: name, faces: Array.from({ length: count }, (_, i) => String(i + 1)), lands };
      const [flying] = plan([die], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
      const end = moment(flying, Infinity)!;
      const seen = sidesOf(flying, end);
      assert.ok(seen.length >= 1 && seen.length <= count / 2 + 2, name);
      const best = seen.reduce((a, b) => (b.toMe > a.toMe ? b : a));
      const up = seen.find(({ index }) => flying.sides[index] === lands)!;
      // A d20 has faces that are almost as near, and the one that is up is seen from a little above.
      assert.ok(up.toMe > 0.87 && best.toMe - up.toMe < 0.13, name);
      const [rightX, rightY, downX, downY, x, y] = up.writing;
      near([rightX, rightY, downX], [1, 0, 0], name);
      assert.ok(downY > 0.87 && Math.abs(x - end.x) < 1e-9 && y < end.y, name);
      for (const { light, outline, index } of seen) {
        assert.ok(light >= -1 && light <= 1, name);
        assert.equal(outline.length, flying.faces[index].corners.length);
        for (const [cx, cy] of outline) assert.ok(Math.hypot(cx - end.x, cy - end.y) <= flying.size + 1e-9, name);
      }
    }
  }
});

/**
 * Gives the page a font where each text has its ink from `top` to `bottom`, counted down from the middle of its line in a
 * letter 100 pixels tall. As in an iPhone, what the font says of a text goes down to its line at least.
 */
function useFont(inks: Record<string, [top: number, bottom: number]>): void {
  const LINE = 27;
  const createEl = () => {
    const canvas = { width: 0, height: 0, getContext: () => context };
    let drawn = { text: '', y: 0 };
    const inkOf = (text: string) => inks[text] ?? [-42, 30];
    const context = {
      font: '',
      measureText: (text: string) => ({ width: text.length * 40, actualBoundingBoxAscent: -inkOf(text)[0], actualBoundingBoxDescent: Math.max(LINE, inkOf(text)[1]) }),
      fillText: (text: string, _x: number, y: number) => (drawn = { text, y }),
      getImageData: (_x: number, _y: number, width: number, height: number) => {
        const tall = parseFloat(context.font.split(' ')[1]) / 100;
        const [top, bottom] = inkOf(drawn.text).map((at) => Math.round(drawn.y + at * tall));
        const data = new Uint8ClampedArray(4 * width * height);
        for (let y = top; y < bottom; y++) data[4 * (y * width + (width >> 1)) + 3] = 255;
        return { data };
      },
    };
    return canvas;
  };
  Object.assign(globalThis, { createEl });
}

/** What is painted for one die at rest, with `turn` in place of its own. */
function paint(name: SolidName, count: number, turn?: ReturnType<typeof around>) {
  const calls: { what: string; args: unknown[] }[] = [];
  useFont({});
  const known: Record<string, unknown> = { measureText: (text: string) => ({ width: text.length }) };
  const context = new Proxy(known, { get: (all, key) => all[key as string] ?? ((...args: unknown[]) => void calls.push({ what: String(key), args })), set: (all, key, value) => ((all[key as string] = value), true) });
  const die: Thrown = { ...rolled('1d6', [1]).thrown![0], solid: name, faces: Array.from({ length: count }, (_, i) => String(i + 1)), lands: count > 5 ? 5 : 0 };
  const [flying] = plan([die], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
  const color: Color = [200, 200, 200];
  drawDice(context as unknown as CanvasRenderingContext2D, [{ die: turn ? { ...flying, end: turn } : flying, air: color, stopped: color }], Infinity, { leaving: 1, scale: 1 });
  return (what: string) => calls.filter((call) => call.what === what);
}

test('a 6 has a line under it only in a die that also has a 9', () => {
  for (const [name, count] of [['d6', 6], ['d8', 8]] as const) assert.equal(paint(name, count)('fillRect').length, 0, name);
  for (const [name, count] of [['d10', 10], ['d12', 12], ['d20', 20]] as const) {
    const drawn = paint(name, count);
    const twins = drawn('fillText').filter(({ args }) => args[0] === '6' || args[0] === '9').length;
    assert.ok(twins >= 1, name);
    assert.equal(drawn('fillRect').length, twins, name);
  }
});

test('a coin that is seen exactly from its side has the lines of its edge', () => {
  // The table is seen from above, so the coin that has only its edge to show leans as much.
  const drawn = paint('coin', 2, around([1, 0, 0], Math.PI / 2 + 0.5));
  assert.equal(drawn('fillText').length, 0);
  // Each part of the edge is one line between it and the next part, and one in each circle.
  assert.ok(drawn('fill').length > 15);
  assert.equal(drawn('stroke').length, 3 * (drawn('fill').length - 1));
});

test('what is written in a face has its top at a corner, or at a side of a square', () => {
  for (const [name] of SOLIDS) {
    const at = positions(name);
    solid(name).forEach((face, i) => {
      const { corners, center, up } = face;
      const tops = corners.map((corner, n) => {
        const next = corners[(n + 1) % corners.length];
        return [0, 1, 2].map((k) => (name === 'd6' ? (corner[k] + next[k]) / 2 : corner[k]) - center[k]);
      });
      // Only the tip of a d10 is on its axis, and the others are its sides.
      const right = name === 'd10' ? tops.filter((_, n) => Math.hypot(corners[n][0], corners[n][1]) < 1e-6) : tops;
      assert.ok(right.length > 0, name);
      const best = Math.max(...right.map((top) => (top[0] * up[0] + top[1] * up[1] + top[2] * up[2]) / Math.hypot(...top)));
      assert.ok(best > 0.9999, `the ${at[i]} of the ${name} is turned by ${Math.round((Math.acos(best) * 180) / Math.PI)}°`);
    });
  }
});

test('the middle of the ink is between its first and its last row, and half of a pixel does not count', () => {
  const picture = (...rows: number[][]) => rows.flatMap((row) => row.flatMap((alpha) => [0, 0, 0, alpha]));
  assert.equal(middleOfInk(picture([0, 0], [0, 255], [255, 0], [0, 0]), 2), 2);
  assert.equal(middleOfInk(picture([255, 0], [0, 0], [0, 0], [0, 0]), 2), 0.5);
  assert.equal(middleOfInk(picture([0, 100], [0, 0], [0, 0], [0, 200]), 2), 3.5);
  assert.equal(middleOfInk(picture([0, 0], [0, 127]), 2), null);
  assert.equal(middleOfInk([], 2), null);
});

test('any text is in the middle of its face in any font, also where the font does not tell the truth about it', () => {
  // The ink of each one, from the middle of its line. A `−` is over the line of the letters, and a word can go below it.
  const inks: Record<string, [top: number, bottom: number]> = { '+': [-20, 28], '−': [-6, 6], '▲': [-45, 25], Não: [-50, 28], gyp: [-25, 47] };
  useFont(inks);
  for (const [text, [top, bottom]] of Object.entries(inks)) {
    const drawn: { text: string; y: number; tall: number }[] = [];
    const known: Record<string, unknown> = {
      font: '',
      measureText: () => ({ width: 1 }),
      fillText: (what: string, _x: number, y: number) => drawn.push({ text: what, y, tall: parseFloat(String(known.font).split(' ')[1]) }),
    };
    const context = new Proxy(known, { get: (all, key) => all[key as string] ?? (() => undefined), set: (all, key, value) => ((all[key as string] = value), true) });
    const { thrown } = rolled('1d6', [1]);
    const die: Thrown = { ...thrown![0], solid: 'd6', faces: [text, text, text, text, text, text], lands: 0 };
    const color: Color = [200, 200, 200];
    const [flying] = plan([die], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
    drawDice(context as unknown as CanvasRenderingContext2D, [{ die: flying, air: color, stopped: color }], Infinity, { leaving: 1, scale: 1 });
    assert.ok(drawn.length > 0, text);
    // Less than one pixel of the picture where it is measured.
    for (const { y, tall } of drawn) assert.ok(Math.abs(y / tall + (top + bottom) / 200) < 1 / 64, `${text} is ${y / tall + (top + bottom) / 200} from the middle`);
  }
});

test('every symbol of the narrative dice is a shape of its own, inside its face, and no other face can be an emoji', () => {
  const { thrown } = rolled('1d6+4dF', [1, 1, 2, 3, 1]);
  const symbols = ['ability', 'proficiency', 'boost', 'difficulty', 'challenge', 'setback', 'force'].flatMap(symbolFaces);
  assert.equal(new Set(symbols.flat()).size, 8);
  assert.equal(/(?![0-9])\p{Emoji}/u.exec(thrown!.flatMap((die) => die.faces.map(String)).join('')), null);

  const shapes = new Map<string, string>();
  const room = solid('d8')[0].room * 40;
  const real = Object.getOwnPropertyDescriptor(globalThis, 'Path2D');
  Object.defineProperty(globalThis, 'Path2D', { configurable: true, value: class { shape: string; constructor(shape: string) { this.shape = shape; } } });
  try {
    for (const face of symbols) {
      // What each number of a shape is on the screen: only the turn of the face is left out.
      let [each, x, y] = [1, 0, 0];
      const drawn: string[] = [];
      const known: Record<string, unknown> = {
        setTransform: () => ([each, x, y] = [1, 0, 0]),
        scale: (by: number) => (each *= by),
        translate: (right: number, down: number) => ((x += right * each), (y += down * each)),
        fill: (path?: { shape: string }) => {
          if (!path) return;
          drawn.push(path.shape);
          // The corners, which are absolute. The rounds are 11 wide at most from the middle, less than a corner.
          for (const [, right, down] of path.shape.matchAll(/[ML]([\d.]+)[ ]([\d.]+)/g)) {
            assert.ok(Math.hypot(x + Number(right) * each, y + Number(down) * each) < 0.9 * room, `${face.join('+')} goes out of its face`);
          }
        },
      };
      const context = new Proxy(known, { get: (all, key) => all[key as string] ?? (() => undefined), set: (all, key, value) => ((all[key as string] = value), true) });
      const die: Thrown = { ...thrown![0], solid: 'd8', faces: Array.from({ length: 8 }, () => face), lands: 0 };
      const [flying] = plan([die], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
      const color: Color = [200, 200, 200];
      drawDice(context as unknown as CanvasRenderingContext2D, [{ die: flying, air: color, stopped: color }], Infinity, { leaving: 1, scale: 1 });
      assert.ok(drawn.length >= face.length);
      face.forEach((symbol, i) => {
        assert.equal(typeof drawn[i], 'string', symbol);
        shapes.set(symbol, drawn[i]);
      });
    }
  } finally {
    if (real) Object.defineProperty(globalThis, 'Path2D', real);
    else Reflect.deleteProperty(globalThis, 'Path2D');
  }
  assert.equal(new Set(shapes.values()).size, 8);
});

test('with any result up, what is in the faces around it is as upright as their shape lets it be', () => {
  for (const [name, count, most] of [['d4', 4, 31], ['d6', 6, 46], ['d8', 8, 31], ['d12', 12, 19], ['d20', 20, 31]] as const) {
    for (let lands = 0; lands < count; lands++) {
      const die: Thrown = { ...rolled('1d6', [1]).thrown![0], solid: name, faces: Array.from({ length: count }, (_, i) => String(i + 1)), lands };
      const [flying] = plan([die], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
      const top = flying.sides.indexOf(lands);
      assert.equal(flying.faces[top], solid(name)[top], 'the result is as it was');
      const seen = sidesOf(flying, moment(flying, Infinity)!);
      const views = compose(flying.end, around([1, 0, 0], -TILT));
      for (const { index } of seen) {
        const { up, normal } = flying.faces[index];
        assert.ok(Math.abs(dot(up, normal)) < 1e-6 && Math.abs(Math.hypot(...up) - 1) < 1e-9);
        // Straight up on the screen, laid on the face.
        const look = turned(views, normal);
        const straight = [-look[0] * look[1], 1 - look[1] * look[1], -look[2] * look[1]] as const;
        const is = turned(views, up);
        const off = (Math.acos(Math.min(1, dot(is, straight) / Math.hypot(...straight))) * 180) / Math.PI;
        assert.ok(off < most, `a face of the ${name} is ${Math.round(off)}° from upright with ${lands + 1} up`);
      }
    }
  }
  // The face of a d10 has one top, whatever is up.
  const [ten] = plan([{ ...rolled('1d10', [4]).thrown![0] }], { x: 0, y: 0, width: 200, height: 200 }, 40, () => 0.5);
  assert.deepEqual(ten.faces.map(({ up }) => up), solid('d10').map(({ up }) => up));
});

/** Rolls with these faces, and gives the dice to throw. */
function rolled(formula: string | RollPart[], faces: number[], notation: NotationName = 'roll20', before: Before | null = null) {
  const engine = createEngine({ notation: notationChoice(notation), detail: 'full', resolve: (name) => (name === 'attack' ? { formula: '1d20+1d4[bless]', notation: 'roll20' } : undefined) });
  const outcome = engine.roll(formula, { rollDice: (dice) => dice.map(() => faces.shift() ?? null) });
  const parts = partsOf(outcome, notation);
  return { outcome, parts: parts!, thrown: thrownOf(outcome, parts, () => [['success'], []], before) };
}
const shown = (dice: Thrown[] | null) => dice?.map((die) => `${die.wave > 0 ? '+' : ''}${die.dropped ? '~' : ''}${die.solid}:${String(die.faces[die.lands])}`) ?? null;

test('the dice of the result are thrown, with the face they had', () => {
  assert.deepEqual(shown(rolled('4d6dl1+1d20', [3, 1, 6, 5, 20]).thrown), ['d6:3', '~d6:1', 'd6:6', 'd6:5', 'd20:20']);
  assert.deepEqual(shown(rolled('2d100', [61, 100]).thrown), ['d10:60', 'd10:1', 'd10:00', 'd10:0']);
  assert.deepEqual(shown(rolled('3dF', [1, 2, 3]).thrown), ['d6:−', 'd6:', 'd6:+']);
  // Rolled again, it is one die that stops at its last face.
  assert.deepEqual(shown(rolled('1d6r1', [1, 4]).thrown), ['d6:4']);
  // Explosions come after, each one or all in one die.
  assert.deepEqual(shown(rolled('1d6!', [6, 2]).thrown), ['d6:6', '+d6:2']);
  assert.deepEqual(shown(rolled('1d6!!', [6, 2]).thrown), ['d6:6', '+d6:2']);
  assert.deepEqual(shown(rolled('1g', [1], 'narrative').thrown), ['d8:success']);
});

test('the tens of bonus and penalty dice are beside the units, and the ones not used are dropped', () => {
  // The answers are places in the die: 1 is 00 for the tens, and 0 for the units.
  const { thrown } = rolled('bonus(1)', [8, 5, 4]);
  assert.deepEqual(shown(thrown)!.map((die) => die.replace('~', '')).sort(), ['d10:3', 'd10:40', 'd10:70']);
  assert.equal(shown(thrown)!.filter((die) => die.startsWith('~')).join(), '~d10:70');
  const kept = shown(thrown)!.indexOf('d10:40');
  assert.equal(shown(thrown)![kept + 1], 'd10:3');
  assert.equal(shown(rolled('penalty(2)', [8, 5, 1, 4]).thrown)!.filter((die) => die.startsWith('~')).length, 2);
});

test('a d66% is two d6, the tens and then the units, always side by side', () => {
  const { thrown } = rolled('3d66%+1', [6, 1, 2, 3, 4, 5], 'obsidiandiceroller');
  assert.deepEqual(shown(thrown), ['d6:6', 'd6:1', 'd6:2', 'd6:3', 'd6:4', 'd6:5']);
  assert.deepEqual(shown(rolled('1d46%', [3, 5], 'obsidiandiceroller').thrown), ['d4:3', 'd6:5']);
  // One die of 66 faces is not two dice of 6.
  assert.deepEqual(shown(rolled('1d66', [40]).thrown), ['spinner:40']);
  assert.deepEqual(rolled('1d666%', [], 'obsidiandiceroller').thrown?.map(({ solid }) => solid), ['spinner']);
  assert.deepEqual(linesOf(thrown!, 3), [2, 2, 2]);
  assert.deepEqual(linesOf(thrown!, 5), [4, 2]);
  assert.deepEqual(linesOf(rolled('1d6+2d100', [1, 61, 100]).thrown!, 2), [1, 2, 2]);
  assert.deepEqual(linesOf(rolled('5d6', []).thrown!, 2), [2, 2, 1]);
  const flying = plan(thrown!, { x: 0, y: 0, width: 250, height: 300 }, 34, () => 0.5);
  for (const i of [0, 2, 4]) assert.equal(flying[i].y, flying[i + 1].y);
});

/** The dice that a rule with these conditions paints, as `d6:3`. */
function hits(when: Condition[], formula: string, faces: number[], notation: NotationName = 'roll20', stopped = true): string[] {
  const rule: Rule = { id: 'x', name: '', color: '#010203', when };
  return (rolled(formula, faces, notation).thrown ?? []).filter(({ facts }) => ruleOf(facts, { diceRules: [rule] }, stopped) !== null).map(({ facts }) => `${facts.die}:${facts.face}`);
}

test('a rule finds its dice by their type and face', () => {
  const type = (value: string) => ({ what: 'die', value }) as const;
  assert.deepEqual(hits([type('d6')], '1d6+1d8+1d6', [1, 2, 3]), ['d6:1', 'd6:3']);
  assert.deepEqual(hits([type('dF')], '1d6+1dF', [1, 3]), ['dF:1']);
  // A d100 is one die in two solids, and a d66% is two d6.
  assert.deepEqual(hits([type('d100')], '1d100', [61]), ['d100:61', 'd100:61']);
  assert.deepEqual(hits([type('d6')], '1d66%', [6, 1], 'obsidiandiceroller'), ['d6:6', 'd6:1']);
  const face = (value: string, number?: number): Condition => ({ what: 'face', value, ...(number === undefined ? {} : { number }) });
  const of = (condition: Condition) => hits([condition], '4d6+1d8', [1, 3, 5, 6, 6]);
  assert.deepEqual(of(face('highest')), ['d6:6']);
  assert.deepEqual(of(face('lowest')), ['d6:1']);
  assert.deepEqual(of(face('is', 3)), ['d6:3']);
  assert.deepEqual(of(face('atLeast', 5)), ['d6:5', 'd6:6', 'd8:6']);
  assert.deepEqual(of(face('atMost', 3)), ['d6:1', 'd6:3']);
  // All the conditions have to be true.
  assert.deepEqual(hits([type('d6'), face('atLeast', 5)], '4d6+1d8', [1, 3, 5, 6, 6]), ['d6:5', 'd6:6']);
});

test('a rule finds its dice by where they are in the formula', () => {
  const inside = (value: string, number?: number): Condition => ({ what: 'function', value, ...(number === undefined ? {} : { number }) });
  assert.deepEqual(hits([inside('wild', 2)], '1d6+wild(3d6, 1d6)+1d6', [1, 2, 3, 4, 5, 6]), ['d6:6']);
  assert.deepEqual(hits([inside('wild')], '1d6+wild(3d6, 1d6)+1d6', [1, 2, 3, 4, 5, 6]), ['d6:3', 'd6:4', 'd6:5', 'd6:6']);
  assert.deepEqual(hits([inside('wild', 2)], 'repeat(2, wild(1d8, 1d6))', [1, 2, 3, 4]), ['d6:2', 'd6:4']);
  // From the end, the last one is the last however many there are.
  assert.deepEqual(hits([inside('wild', -1)], '1d6+wild(3d6, 1d6)+1d6', [1, 2, 3, 4, 5, 6]), ['d6:6']);
  assert.deepEqual([-1, -2, -3, -4, 1, 3, 4].map((at) => hits([inside('max', at)], 'max(1d4, 1d6, 1d8)', [1, 2, 3])), [['d8:3'], ['d6:2'], ['d4:1'], [], ['d4:1'], ['d8:3'], []]);
  assert.deepEqual(hits([inside('repeat')], 'repeat(2, 1d8)+1d6', [1, 2, 3]), ['d8:2', 'd8:3']);
  const label = (value: string): Condition => ({ what: 'label', value });
  assert.deepEqual(hits([label('Fire ')], '2d6[fire]+1d8[cold]', [1, 2, 3]), ['d6:1', 'd6:2']);
  assert.deepEqual(hits([label('cold')], '2d6 [fire] + (1d8+1d4)[cold]', [1, 2, 3, 4]), ['d8:3', 'd4:4']);
  assert.deepEqual(hits([label('Damage')], '{1d20+5[Attack], 2d6+3[Damage]}', [9, 1, 2]), ['d6:1', 'd6:2']);
  const saved: Condition = { what: 'formula', value: 'attack' };
  assert.deepEqual(hits([saved], 'attack+1d6', [1, 20, 4]), ['d20:20', 'd4:4']);
  assert.deepEqual(hits([saved, label('bless')], 'attack+1d6', [1, 20, 4]), ['d4:4']);
  const place = (value: string): Condition => ({ what: 'place', value });
  assert.deepEqual(hits([place('group')], '{1d8,1d6}kh1+1d4', [1, 2, 3]), ['d8:1', 'd6:2']);
  assert.deepEqual(hits([place('inline')], '[[1d4]]+1d6', [1, 2]), ['d4:1']);
  assert.deepEqual(hits([place('minus')], '1d6-(1d4-1d8)', [1, 2, 3]), ['d4:2']);
  const used = (value: string): Condition => ({ what: 'modifier', value });
  assert.deepEqual(hits([used('keep')], '2d20kh1+1d6', [1, 2, 3]), ['d20:1', 'd20:2']);
  assert.deepEqual(hits([used('count')], '3d6cs>=5+1d8', [1, 5, 6, 2], 'fvtt'), ['d6:1', 'd6:5', 'd6:6']);
  assert.deepEqual(hits([used('count')], '3d6cs>5+1d8', [1, 5, 6, 2]), []);
  // An edit keeps them.
  const first = rolled('3d6![fire]+5', [3, 1, 2]).parts;
  first[0].text = '4d6![fire]';
  assert.deepEqual(rolled(first, [4]).thrown?.map(({ facts }) => facts.where.labels), [['fire'], ['fire'], ['fire'], ['fire']]);
});

test('the modifiers of a term', () => {
  const of = (term: string) => modifiersOf(term).sort().join(' ');
  assert.deepEqual(['4d6', '4d6!>5kh3', '1d6r<2', '5d10>7', '2d6!!', '4d6dl1', '3d6m', '(1d4)d6!', '4dFk3', 'd%'].map(of), ['', 'explode keep', 'reroll', 'count', 'explode', 'keep', 'match', 'explode', 'keep', '']);
  // Other words are not taken for one of these.
  assert.deepEqual(['4d6min2', '4d6max5', '4d6cs>5', '4d6sd', '4d6sa', '1d[1,3,6]'].map(of), ['', '', '', '', '', '']);
  // In Foundry VTT, `x` explodes, and `cs` counts.
  assert.deepEqual(['5d10x10cs>=8', '1d6xo', '4d6max5', '4d6r<3kh3'].map((term) => modifiersOf(term, 'fvtt').sort().join(' ')), ['count explode', 'explode', '', 'keep reroll']);
  assert.deepEqual(['4d6e6mi2kh3', '2d8ra8', '4d6p1', '4d6rr1', '2d6 [keep]'].map((term) => modifiersOf(term, 'avrae').sort().join(' ')), ['explode keep', 'explode', 'keep', 'reroll', '']);
  assert.deepEqual(['7d10!>>8', '4d6d1', '5d8aro', 'W6!', '5d6++1'].map((term) => modifiersOf(term, 'rollem').sort().join(' ')), ['count explode', 'keep', 'reroll', 'count explode', '']);
  assert.ok(MODIFIERS.length === CHOICES.modifier?.length);
});

test('the coins of Foundry VTT are coins, with 0 and 1', () => {
  assert.deepEqual(rolled('2dc', [], 'fvtt').thrown?.map(({ solid, faces, facts }) => [solid, faces, facts.die]), [['coin', ['0', '1'], 'd2'], ['coin', ['0', '1'], 'd2']]);
  assert.deepEqual(rolled('4df', [], 'fvtt').thrown?.map(({ facts }) => facts.die), ['dF', 'dF', 'dF', 'dF']);
});

test('a rule finds its dice by what happened, and waits for them to stop', () => {
  const event = (value: string): Condition => ({ what: 'event', value });
  assert.deepEqual(hits([event('born')], '2d6!', [6, 2, 3]), ['d6:3']);
  assert.deepEqual(hits([event('exploded')], '2d6!', [6, 2, 3]), ['d6:6']);
  assert.deepEqual([hits([event('born')], '1d6!!', [6, 6, 2]), hits([event('exploded')], '1d6!!', [6, 6, 2])], [['d6:6', 'd6:2'], ['d6:6', 'd6:6']]);
  assert.deepEqual(hits([event('rerolled')], '2d6r1', [1, 4, 5]).length, 1);
  assert.deepEqual(hits([event('dropped')], '4d6dl1', [3, 1, 6, 5]), ['d6:1']);
  assert.deepEqual(hits([event('success')], '3d10>7', [7, 2, 9]), ['d10:7', 'd10:9']);
  assert.deepEqual(hits([event('critical')], '2d20', [20, 1]), ['d20:20']);
  assert.deepEqual(hits([event('criticalFailure')], '2d20', [20, 1]), ['d20:1']);
  // The explosions that `!!` joins in one die are where it is, and dropped with it.
  assert.deepEqual(hits([{ what: 'function', value: 'wild', number: 2 }], 'wild(1d8, 1d6!!)', [3, 6, 2]), ['d6:6', 'd6:2']);
  assert.deepEqual(hits([event('dropped')], '{1d6!!, 1d20}kh1', [6, 20, 2]), ['d6:6', 'd6:2']);
  // In the air nothing tells the result, and an explosion is only what it is.
  for (const what of ['exploded', 'dropped', 'success', 'critical']) assert.deepEqual(hits([event(what)], '4d6!dl1>3', [6, 1, 6, 5, 2, 3], 'roll20', false), [], what);
  assert.deepEqual(hits([{ what: 'face', value: 'highest' }], '1d6', [6], 'roll20', false), []);
  assert.deepEqual(hits([event('born')], '2d6!', [6, 2, 3], 'roll20', false), ['d6:3']);
  assert.deepEqual(hits([{ what: 'die', value: 'd6' }, event('dropped')], '2d6kh1', [6, 2], 'roll20', false), []);
});

const none = () => null;
const facts = (die: Facts['die'], more: Partial<Facts> = {}): Facts => ({ die, face: 2, low: 1, high: 6, events: [], where: NOWHERE, ...more });
const typeRule = (die: string, color: string): Rule => ({ id: die, name: '', color, when: [{ what: 'die', value: die }] });
const chosen = (diceColor: string, ...more: Rule[]): Chosen => ({ diceColor, diceRules: [...defaultRules(), ...more] });
const WILD = { ...NOWHERE, functions: [{ name: 'wild', argument: 2, arguments: 2 }] };

test('the last rule that fits a die gives its color, and with none it has the default one', () => {
  const start = chosen('#7852ee');
  assert.deepEqual(colorOf(facts('d8'), start, none), [120, 82, 238]);
  const own = chosen('#7852ee', typeRule('d6', '#010203'));
  own.diceRules[2].color = '#040506';
  const wild = facts('d6', { where: WILD, events: ['born'] });
  assert.deepEqual([colorOf(facts('d6'), own, none), colorOf(facts('d8'), own, none), colorOf(wild, own, none)], [[1, 2, 3], [120, 82, 238], [1, 2, 3]]);
  const moved = { ...own, diceRules: [own.diceRules[3], own.diceRules[0], own.diceRules[2]] };
  assert.deepEqual(colorOf(wild, moved, none), [4, 5, 6]);
  // The rules of the plugin can be taken out, and one with no color paints nothing.
  assert.deepEqual(colorOf(wild, { ...start, diceRules: [] }, none), [120, 82, 238]);
  assert.deepEqual(colorOf(wild, { ...start, diceRules: [typeRule('d6', '')] }, none), [120, 82, 238]);
  // The dice of symbols are not painted.
  assert.deepEqual(colorOf(facts('force'), own, none), [236, 236, 236]);
  const theme = (name: string) => ({ '--flex-dice-roller-dice-d8': readColor('rgb(1, 1, 1)'), '--flex-dice-roller-dice-force': readColor('rgb(2, 2, 2)'), '--interactive-accent': readColor('rgb(9, 9, 9)') })[name] ?? null;
  assert.deepEqual([colorOf(facts('d8'), chosen(''), theme), colorOf(facts('force'), chosen(''), theme), colorOf(facts('d4'), chosen(''), theme), colorOf(facts('d8'), chosen('', typeRule('d8', '#030303')), theme)], [[1, 1, 1], [2, 2, 2], [9, 9, 9], [3, 3, 3]]);
});

test('the Hunger dice of Vampire are the second part, and have a color of their own', () => {
  const [, hunger] = defaultRules();
  for (const formula of ['hunger(2d10, 1d10)', 'hunger(2d10>=6, 1d10>=6, 3)']) {
    const dice = rolled(formula, [9, 2, 7]).thrown!;
    assert.deepEqual(dice.map(({ facts }) => ruleOf(facts, chosen(''))?.id), [undefined, undefined, 'hunger'], formula);
  }
  const color = (common: string) => ruleColor(hunger, chosen(common), none)!;
  assert.ok(color('#7852ee')[0] > 150 && color('#7852ee')[2] < 100);
  assert.ok(color('#c81e1e')[2] > 200);
});

test('an automatic color is far from the others', () => {
  const of = (id: string, common: string): Color => ruleColor(defaultRules().find((rule) => rule.id === id)!, chosen(common), none)!;
  const orange = of('exploding', '#7852ee');
  assert.ok(orange[0] > orange[2]);
  for (const color of ['#3c3c3c', '#2878e1', '#28a046']) assert.deepEqual(of('exploding', color), orange, color);
  for (const color of ['#c81e1e', '#f08214', '#e6c828', '#dc1e3c']) assert.ok(of('exploding', color)[2] > 200, color);
  for (const common of ['#7852ee', '#3c3c3c', '#2878e1', '#28a046', '#c81e1e', '#f08214', '#e6c828', '#d7328c', '#ffffff']) {
    // The coin is only near the others, which are never on it together.
    assert.ok(Math.hypot(...of('d2', common).map((part, i) => part - hexColor(common)[i])) > 60, common);
    assert.ok(Math.hypot(...of('hunger', common).map((part, i) => part - hexColor(common)[i])) > 60, common);
    const all = [hexColor(common), of('exploding', common), of('wild', common), freshColor(chosen(common), none)];
    for (const [i, one] of all.entries()) for (const other of all.slice(i + 1)) assert.ok(Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]) > 60, `${common}: ${one} ${other}`);
  }
});

test('a color is read from the text of a style', () => {
  assert.deepEqual(readColor('rgba(10, 20, 30, 0.5)'), [10, 20, 30]);
  assert.deepEqual(readColor('color(srgb 1 0.2 0)'), [255, 51, 0]);
  assert.ok(readColor('color(srgb 1e-05 0.2 1)')[0] < 1);
});

test('the saved rules are read, and the ones of 1.0.0-beta.2 become rules', () => {
  assert.equal(readRules([null, { role: 'common', color: '' }]).some((rule) => rule === null), false);
  for (const saved of [undefined, null, 'x']) assert.ok(areDefault(readRules(saved)));
  // A person can take all of them out.
  assert.deepEqual(readRules([]), []);
  // The one of the coin came with the version 5 of the settings, before the others. One of the person for the d2 is enough.
  const [coin, hunger, ...rest] = defaultRules();
  assert.deepEqual([coin.id, hunger.id], ['d2', 'hunger']);
  assert.ok(areDefault(readRules(rest, 4)));
  assert.deepEqual(readRules([], 4), [coin, hunger]);
  // The one of Hunger came with the version 6, and any rule of the person wins over it.
  assert.ok(areDefault(readRules([coin, ...rest], 5)));
  assert.deepEqual(readRules(rest, 5), [hunger, ...rest]);
  assert.deepEqual(readRules([rest[0], coin], 5), [hunger, rest[0], coin]);
  assert.deepEqual(readRules([], 6), []);
  assert.deepEqual(readRules([{ ...hunger, color: '#010203' }], 5), [{ ...hunger, color: '#010203' }]);
  const mine: Rule = { id: 'm', name: '', color: '#010203', when: [{ what: 'die', value: 'd2' }] };
  assert.deepEqual(readRules([mine], 4), [hunger, mine]);
  const own: Rule = { id: 'a', name: 'Fire', color: '#AABBCC', when: [{ what: 'label', value: 'fire' }, { what: 'face', value: 'atLeast', number: 5 }] };
  assert.deepEqual(readRules([own, own, null, { ...own, id: 'b', color: 'red' }]), [own, { ...own, id: 'b', color: '' }]);
  // A condition that cannot be read takes its rule out, which would paint too much without it.
  for (const when of [[], [{ what: 'moon', value: 'full' }], [own.when[0], { what: 'die', value: 'd7' }], [{ what: 'face', value: 'is' }], [{ what: 'label', value: ' ' }], [own.when[0], own.when[0], own.when[0], own.when[0]]]) assert.deepEqual(readRules([{ ...own, when }]), []);
  // The part of a function is any, or one counted from a side; there is no part 0.
  const part = (number?: number) => ({ ...own, when: [{ what: 'function' as const, value: 'max', ...(number === undefined ? {} : { number }) }] });
  for (const number of [undefined, 1, -2]) assert.deepEqual(readRules([part(number)]), [part(number)]);
  assert.deepEqual(readRules([part(0)]), []);
  assert.ok(!isComplete({ what: 'function', value: 'max', number: Infinity }));
  // Up to 1.0.0-beta.3 the wild die was the second part. What a person changed stays, as a 2 chosen after that.
  const second = (id: string) => ({ id, name: 'Mine', color: '#010203', when: [{ what: 'function' as const, value: 'wild', number: 2 }] });
  assert.deepEqual(readRules([second('wild'), second('b')], 3), [coin, hunger, { ...second('wild'), when: defaultRules()[3].when }, second('b')]);
  assert.deepEqual(readRules([second('wild')], 4), [coin, hunger, second('wild')]);
  assert.deepEqual(readRules([{ ...second('wild'), when: [...second('wild').when, { what: 'die', value: 'd6' }] }], 3)[2].when.length, 2);
  assert.ok(areDefault(readRules([defaultRules()[2], { ...second('wild'), name: '', color: '' }], 3)));
  const old = [{ role: 'd4', color: '' }, { role: 'd8', color: '#123456' }, { role: 'wild', color: '#654321' }, { role: 'exploding', color: '' }];
  assert.deepEqual(readRules(old, 1), [coin, hunger, { id: 'd8', name: '', color: '#123456', when: [{ what: 'die', value: 'd8' }] }, { ...defaultRules()[3], color: '#654321' }, defaultRules()[2]]);
  const untouched = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'exploding', 'wild'].map((role) => ({ role, color: '' }));
  assert.ok(areDefault(readRules(untouched, 1)));
});

test('all or nothing', () => {
  assert.equal(rolled('1d6+1d1', []).thrown, null);
  assert.equal(rolled('21d6', []).thrown, null);
  assert.equal(rolled('20d6', []).thrown?.length, 20);
  assert.equal(rolled('5+3', []).thrown, null);
});

test('a d2 is a coin, whose faces can say anything', () => {
  const one = rolled('2d2', [1, 2]);
  assert.deepEqual(shown(one.thrown), ['coin:1', 'coin:2']);
  assert.deepEqual(one.thrown!.map(({ facts }) => [facts.die, facts.face, facts.high]), [['d2', 1, 2], ['d2', 2, 2]]);
  assert.deepEqual(shown(thrownOf(one.outcome, one.parts, symbolFaces, null, ['Yes', 'No'])), ['coin:Yes', 'coin:No']);
  assert.deepEqual(hits([{ what: 'die', value: 'd2' }], '1d2+1d6', [2, 3]), ['d2:2']);
  // Its two faces are the last ones, one on each side, and the edge has nothing.
  const faces = positions('coin');
  assert.deepEqual([faces.slice(-2), faces.slice(0, -2).every((at) => at === 0)], [[1, 2], true]);
  assert.ok(solid('coin').every((face, i, all) => (i < all.length - 2) === (face.rim === true)));
});

test('a die with no solid of its own is a spinner, which shows its result alone', () => {
  assert.deepEqual(shown(rolled('1d6+1d7', [3, 5]).thrown), ['d6:3', 'spinner:5']);
  for (const [formula, notation, low, high] of [['1d7', 'roll20', 1, 7], ['1d1000', 'roll20', 1, 1000], ['1d[1,3,6]', 'obsidiandiceroller', 1, 6], ['1d[4,9]', 'obsidiandiceroller', 4, 9], ['1d345%', 'obsidiandiceroller', 111, 345]] as const) {
    const { thrown, outcome } = rolled(formula, [], notation);
    assert.equal(thrown?.length, 1, formula);
    const [{ solid: name, faces, lands, facts }] = thrown!;
    assert.deepEqual([name, lands, facts.die, facts.low, facts.high], ['spinner', 0, 'other', low, high], formula);
    assert.equal(faces[0], String(outcome.value.kind === 'number' ? outcome.value.value : ''), formula);
    // What passes while it turns are numbers of the die.
    for (const face of faces) assert.ok(Number(face) >= low && Number(face) <= high, `${formula}: ${face}`);
  }
  assert.equal(positions('spinner').filter((at) => at > 0).length, 1);
  // It stands on its point all the time, and does not jump.
  const [die] = plan(rolled('1d7', [5]).thrown!, { x: 0, y: 0, width: 600, height: 400 }, 40);
  for (const part of [0.1, 0.4, 0.8, 1]) {
    const at = moment(die, die.start + die.time * part)!;
    assert.equal(at.height, 0);
    assert.ok(turned(at.turn, [0, 0, 1])[2] > 0.9999);
  }
});

test('an edit throws only what is new', () => {
  const first = rolled('3d6+5', [2, 3, 4]).parts;
  const edit = (change: (parts: RollPart[]) => void, faces: number[] = []) => {
    const parts = JSON.parse(JSON.stringify(first)) as RollPart[];
    change(parts);
    return shown(rolled(parts, faces, 'roll20', { parts: first, fresh: null }).thrown);
  };
  assert.equal(edit((parts) => (parts[1].text = '7')), null);
  assert.deepEqual(edit((parts) => (parts[0].text = '4d6'), [6]), ['d6:6']);
  // An old die that a new `r2` rolls again is thrown again.
  assert.deepEqual(edit((parts) => (parts[0].text = '3d6r2'), [5]), ['d6:5']);
  const symbols = rolled('2g', [1, 1], 'narrative').parts;
  symbols[0].text = '3g';
  assert.equal(rolled(symbols, [1], 'narrative', { parts: symbols, fresh: [false, false, true] }).thrown?.length, 1);
});

test('a die lands on its face, in its place, and the explosions after the others', () => {
  const { thrown } = rolled('10d20!', [20, 3, 7]);
  const box = { x: 50, y: 400, width: 500, height: 300 };
  const flying = plan(thrown!, box, 34);
  for (const die of flying) {
    assert.ok(die.x > box.x && die.x < box.x + box.width && die.y > box.y && die.y < box.y + box.height);
    const end = moment(die, 5000)!;
    assert.deepEqual([end.x, end.y, end.done], [die.x, die.y, 1]);
    assert.ok(end.height < 1e-9);
    const up = die.faces.map((face) => turned(end.turn, face.normal)[2]);
    const best = up.indexOf(Math.max(...up));
    assert.ok(up[best] > 0.9999);
    assert.equal(die.sides[best], die.die.lands);
    if (die.die.wave === 1) assert.equal(moment(die, THROW - 1), null);
  }
  assert.ok(landing(flying) <= 2000);
  // They never share a place.
  for (const a of flying) for (const b of flying) assert.ok(a === b || Math.hypot(a.x - b.x, a.y - b.y) > a.size * 1.8);
});

test('the flame of a die that exploded rises once it stops', () => {
  const box = { x: 0, y: 0, width: 600, height: 400 };
  // A 6 that explodes in a 6, which explodes in a 2.
  const flying = plan(rolled('1d6!', [6, 6, 2]).thrown!, box, 40);
  const stop = ({ start, time }: (typeof flying)[number]) => start + time;
  assert.deepEqual(flying.map((die) => flameOf(die, Infinity)), [1, 1, 0]);
  const [first] = flying;
  // Nothing tells the result before the die stops.
  assert.deepEqual([flameOf(first, stop(first) - 1), flameOf(first, stop(first))], [0, 0]);
  // The times are drawn, so the numbers are only near.
  const near = (part: number, up: number) => assert.ok(Math.abs(flameOf(first, stop(first) + BURN * part) - up) < 1e-9, String(part));
  near(0.5, 0.75);
  near(1, 1);
  assert.equal(burnt(flying), Math.max(landing(flying), stop(flying[1]) + BURN));
  const plain = plan(rolled('2d6', [6, 6]).thrown!, box, 40);
  assert.equal(burnt(plain), landing(plain));
  assert.ok(tipOf(flying.map(({ die }) => die)) > 0 && tipOf(plain.map(({ die }) => die)) === 0);
});

test('the faces of the dice of symbols are the ones of the engine', () => {
  const kinds: [string, number][] = [['ability', 8], ['proficiency', 12], ['difficulty', 8], ['challenge', 12], ['boost', 6], ['setback', 6], ['force', 12]];
  for (const [kind, count] of kinds) assert.equal(symbolFaces(kind).length, count, kind);
  assert.deepEqual(symbolFaces('boost').filter((face) => face.length === 0).length, 2);
  assert.ok(symbolFaces('proficiency').some((face) => face.includes('triumph')) && symbolFaces('challenge').some((face) => face.includes('despair')));
  assert.ok(symbolFaces('force').every((face) => face.length > 0));
});

test('the dice stop next to the roll that was clicked, and never over it', () => {
  const rect = (top: number, bottom: number, left = 300, right = 400) => ({ top, bottom, left, right });
  const { thrown } = rolled('8d6', []);
  const tall = (width: number) => heightOf(thrown!, width, 34);
  const box = (roll?: ReturnType<typeof rect>, above?: ReturnType<typeof rect>) => boxOf(1000, 800, { roll, above, phone: false }, tall);
  // With no roll, in the lower part.
  assert.ok(box().y > 400);
  for (const top of [30, 100, 420, 560, 700, 770]) {
    const { x, y, width, height } = box(rect(top, top + 24));
    assert.ok(y >= 0 && y + height <= 800 && x >= 0 && x + width <= 1000, String(top));
    // Just below it, or just above it.
    assert.ok(Math.abs(y - (top + 24)) < 10 || Math.abs(top - (y + height)) < 10, `${top}: ${y} ${height}`);
    assert.ok(x < 350 && x + width > 350);
  }
  // At the side of the window they stay inside.
  assert.ok(box(rect(100, 124, 0, 20)).x > 0 && box(rect(100, 124, 960, 990)).x + 480 <= 1000);
  // With little room at both sides, they are smaller where there is more.
  const tight = boxOf(400, 260, { roll: rect(100, 124, 20, 60), phone: true }, () => 500);
  assert.ok(tight.y >= 124 && tight.y + tight.height <= 260);
  // Above what is at the bottom, and a roll that is out of sight has no place.
  assert.ok(box(undefined, rect(500, 800)).y + box(undefined, rect(500, 800)).height <= 500);
  const over = box(rect(470, 494), rect(500, 800));
  assert.ok(over.y + over.height <= 470);
  assert.deepEqual(box(rect(-60, -30)), box());
  // Beside the dice tray of a phone there can be a part of the note, over the dice: they stay between the sides of the roller.
  for (const roll of [undefined, rect(200, 224, 90, 380)]) {
    const { x, width } = boxOf(393, 800, { roll, above: rect(520, 800, 75, 381), phone: true }, tall);
    assert.ok(x >= 75 && x + width <= 381, `${x} ${width}`);
  }
});

test('a die rolls on the table, not on the screen: its near side goes the way the die goes', () => {
  const [die] = plan(rolled('1d6', [4]).thrown!, { x: 0, y: 0, width: 600, height: 400 }, 40);
  for (const part of [0.1, 0.3, 0.6, 0.9]) {
    const [now, next] = [part, part + 0.0005].map((at) => moment(die, die.time * at)!);
    // The point of the die that is nearest to the person: what the turn takes to the front.
    const near = turned({ ...now.turn, cos: -now.turn.cos }, [0, 0, 1]);
    const moved = turned(next.turn, near).map((n, i) => n - turned(now.turn, near)[i]);
    // On the screen y goes down.
    const [x, y] = [moved[0], -moved[1]];
    const [toX, toY] = [next.x - now.x, next.y - now.y];
    const same = (x * toX + y * toY) / (Math.hypot(x, y) * Math.hypot(toX, toY));
    assert.ok(same > 0.999, `${part}: ${same}`);
  }
});
