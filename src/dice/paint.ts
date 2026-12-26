/** The colors of the 3D dice in a window, with its theme. */
import { readColor } from './color.ts';
import type { Color } from './color.ts';
import type { ReadColor } from './rules.ts';

/** A computed color. One in another space, such as `oklch(0.7 0.15 30)`, is painted, and read from what the screen gets. */
export function colorIn(doc: Document, text: string): Color {
  if (/^(?:rgba?\(|color\(srgb )/.test(text)) return readColor(text);
  const canvas = createEl('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d');
  if (!context) return readColor('');
  context.fillStyle = text;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
}

/** Reads the CSS variables of a window, each one once. */
export function themeColors(doc: Document): ReadColor {
  const known = new Map<string, ReturnType<ReadColor>>();
  return (variable) => {
    const old = known.get(variable);
    if (old !== undefined) return old;
    // A variable is only text until something has it as its color.
    const probe = doc.body.createSpan();
    probe.setCssStyles({ color: `var(${variable}, transparent)` });
    const text = doc.defaultView?.getComputedStyle(probe).color ?? '';
    probe.remove();
    const color = text === '' || text === 'rgba(0, 0, 0, 0)' ? null : colorIn(doc, text);
    known.set(variable, color);
    return color;
  };
}
