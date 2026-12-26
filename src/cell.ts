/** The cells of a line of a Markdown table. Pure. */

/** Where the cell `index` of a row of a table starts and ends. */
export function cellAt(line: string, index: number): { from: number; to: number } | null {
  let from = /^\s*\|?/.exec(line)?.[0].length ?? 0;
  let left = index;
  for (let i = from; i <= line.length; i++) {
    if (line[i] === '\\') i++;
    else if (i === line.length || line[i] === '|') {
      if (left === 0) return { from, to: i };
      left--;
      from = i + 1;
    }
  }
  return left === 0 ? { from: Math.min(from, line.length), to: line.length } : null;
}
