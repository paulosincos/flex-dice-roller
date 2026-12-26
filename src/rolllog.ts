/** The note where the rolls are also written: its name and its lines. Pure, so it runs under plain Node. */

const two = (n: number): string => String(n).padStart(2, '0');

/** The path of the note for a session that started at `start`. What a file name cannot have, or a link cannot name, is left out. */
export function logPath(folder: string, name: string, start: number): string {
  const d = new Date(start);
  const date = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const clean = (text: string) => text.replace(/[\\/:*?"<>|#^[\]]/g, '').trim();
  const file = clean(name.replace(/\.md$/i, '').replace(/\{date\}/g, date)) || `Rolls ${date}`;
  const folders = folder.split(/[\\/]/).map(clean).filter((part) => part !== '' && !/^\.+$/.test(part));
  return [...folders, `${file}.md`].join('/');
}

/** One roll: `- 21:04 · [[Session 12]] · 1d20+5 → [17]+5 → 22`. */
export function logLine(at: number, link: string | null, text: string): string {
  const d = new Date(at);
  return `- ${[`${two(d.getHours())}:${two(d.getMinutes())}`, ...(link ? [`[[${link}]]`] : []), text.replace(/\s*\n\s*/g, ' ')].join(' · ')}`;
}

/** What is added at the end of a note for a new line. */
export function appended(note: string, line: string): string {
  return `${note === '' || note.endsWith('\n') ? '' : '\n'}${line}\n`;
}
