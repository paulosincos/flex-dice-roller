/** The symbols in each face of the narrative dice, asked of the engine, so they are never written twice. */
import { createEngine } from 'diceglot';
import type { SymbolId } from 'diceglot';
import { notationChoice } from '../engine.ts';

/** One die of each kind. */
const ALL: readonly (readonly [kind: string, text: string])[] = [['ability', '1g'], ['proficiency', '1y'], ['difficulty', '1p'], ['challenge', '1r'], ['boost', '1b'], ['setback', '1k'], ['force', '1w']];

let known: ReadonlyMap<string, readonly (readonly SymbolId[])[]> | null = null;

function read(): ReadonlyMap<string, readonly (readonly SymbolId[])[]> {
  const faces = new Map<string, readonly (readonly SymbolId[])[]>();
  for (const [kind, text] of ALL)
    createEngine({ notation: notationChoice('narrative') }).roll(text, {
      rollDice: ([die]) => {
        faces.set(kind, (die.faces ?? []) as readonly (readonly SymbolId[])[]);
        return [1];
      },
    });
  return faces;
}

export function symbolFaces(kind: string): readonly (readonly SymbolId[])[] {
  known ??= read();
  return known.get(kind) ?? [];
}
