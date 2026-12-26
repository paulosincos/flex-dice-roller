/** Chosen faces for the dice of a test, as the numbers that the engine asks a random source for. */

/** The numbers that make dice of `sides` sides show these faces, one after the other. */
export function showing(sides: number, ...faces: number[]): number[] {
  return faces.map((face) => {
    if (!Number.isInteger(face) || face < 1 || face > sides) throw new RangeError(`A d${sides} has no face ${face}.`);
    // The middle of the slice of the face, far from both of its edges.
    return (face - 0.5) / sides;
  });
}

/** A random source that gives the numbers of all the lists, in order, and fails when a roll asks for more. */
export function inOrder(...lists: (readonly number[])[]): () => number {
  const numbers = lists.flat();
  let used = 0;
  return () => {
    if (used === numbers.length) throw new Error(`The roll asked for one die more than the ${numbers.length} this test has.`);
    return numbers[used++];
  };
}
