/** Which lines of a note are in a fenced code block. Pure. */

/** Three marks or more. After the ones of a backtick there is no other backtick, or it is a code that ends in the line. */
const OPENS = /^\s*(?:(`{3,})[^`]*|(~{3,})[^]*)$/;

/** Gives a function to call with each line, in order: true for a line of a code block, with the ones that open and close it. */
export function fenceReader(): (line: string) => boolean {
  /** The line that ends the block that is open. */
  let closes: RegExp | null = null;
  return (line) => {
    if (closes) {
      if (closes.test(line)) closes = null;
      return true;
    }
    const open = OPENS.exec(line);
    if (!open) return false;
    const marks = open[1] ?? open[2];
    closes = new RegExp(`^\\s*${marks[0]}{${marks.length},}\\s*$`);
    return true;
  };
}
