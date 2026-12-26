/**
 * Where the ink of a text is in its line. It changes with the font, which is another one in each system, and what a
 * browser says of it is not always so: on an iPhone, a sign that is over its line, such as `−`, is measured down to the line.
 * So the text is drawn apart from the screen, and its pixels say it.
 */

/** How tall the letters are drawn to be measured, in pixels. */
const TALL = 64;
/** With this much room over and below the middle of the line, no letter is cut. */
const HALF = 80;

/** The middle between the first and the last row with ink, from the top of a picture that is `width` pixels wide; null with no ink. */
export function middleOfInk(pixels: ArrayLike<number>, width: number): number | null {
  const row = 4 * width;
  // The edge of a letter is in part of its pixels, and counts from half of one.
  const inked = (y: number) => {
    for (let at = y * row + 3; at < (y + 1) * row; at += 4) if (pixels[at] > 127) return true;
    return false;
  };
  const rows = Math.floor(pixels.length / row);
  let first = 0;
  while (first < rows && !inked(first)) first++;
  if (first === rows) return null;
  let last = rows - 1;
  while (!inked(last)) last--;
  return (first + last + 1) / 2;
}

const known = new Map<string, number>();

/** How far below the middle of its line a text is drawn for its ink to be in the middle of a face, for a letter 1 pixel tall. */
export function dropOf(doc: Document, text: string): number {
  let drop = known.get(text);
  if (drop === undefined) {
    const canvas = doc.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const font = `700 ${TALL}px sans-serif`;
    if (!context) return 0;
    context.font = font;
    canvas.width = Math.ceil(context.measureText(text).width) + TALL;
    canvas.height = 2 * HALF;
    // A new size clears what was set.
    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, HALF);
    const middle = middleOfInk(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width);
    drop = middle === null ? 0 : (HALF - middle) / TALL;
    known.set(text, drop);
  }
  return drop;
}
