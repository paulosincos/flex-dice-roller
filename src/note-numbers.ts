/** The numbers that a note gives a name to, which its rolls can use. Pure. */
import { frontMatterEnd } from './note-codes.ts';

const NAME = '([A-Za-z_][\\w-]*)';
const NUMBER = '(-?\\d+(?:\\.\\d+)?)';
const FIELD = `\\s*${NAME}::\\s*${NUMBER}\\s*`;

const PROPERTY = new RegExp(`^${NAME}\\s*:\\s+${NUMBER}\\s*$`);
const LONE_FIELD = new RegExp(`^${FIELD}$`);

export function numbersOf(note: string): Map<string, number> {
  const numbers = new Map<string, number>();
  const keep = (name: string, digits: string) => {
    const n = Number(digits);
    // Hundreds of digits are not a number that dice can use.
    if (Number.isFinite(n)) numbers.set(name, n);
  };
  const text = frontMatterEnd(note);
  for (const line of note.slice(0, text).split('\n')) {
    const property = PROPERTY.exec(line);
    if (property) keep(property[1], property[2]);
  }
  const fieldInText = new RegExp(`\\[${FIELD}\\]|\\(${FIELD}\\)`, 'g');
  for (const line of note.slice(text).split('\n')) {
    if (!line.includes('::')) continue;
    const lone = LONE_FIELD.exec(line);
    if (lone) keep(lone[1], lone[2]);
    for (let field = fieldInText.exec(line); field; field = fieldInText.exec(line)) keep(field[1] ?? field[3], field[2] ?? field[4]);
  }
  return numbers;
}
