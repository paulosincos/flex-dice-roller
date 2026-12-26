/**
 * Where a roll is in the note, when Obsidian does not say. In Live Preview it draws each cell of a table and each
 * callout by itself, and the cell that is being edited has an editor of its own.
 */
import { EditorView } from '@codemirror/view';
import { cellAt } from './cell.ts';
import { placesOf } from './keep.ts';
import type { Place } from './keep.ts';

/** A part of a note that is open in an editor. */
export interface Part {
  /** The editor of the whole note. */
  view: EditorView;
  from: number;
  to: number;
  /** A cell of a table, and not a callout. */
  cell: boolean;
}

/** The part of the note that `el` was drawn from; null when it is not a cell or a callout of an editor. */
export function partOf(el: HTMLElement): Part | null {
  const widget = el.closest<HTMLElement>('.cm-table-widget, .cm-callout');
  const editor = widget?.parentElement?.closest<HTMLElement>('.cm-editor');
  const view = editor ? EditorView.findFromDOM(editor) : null;
  if (!widget || !view) return null;
  const { doc } = view.state;
  const first = doc.lineAt(view.posAtDOM(widget));
  if (widget.hasClass('cm-callout')) {
    let last = first;
    while (last.number < doc.lines && /^\s*>/.test(doc.line(last.number + 1).text)) last = doc.line(last.number + 1);
    return { view, from: first.from, to: last.to, cell: false };
  }
  const cell = el.closest<HTMLTableCellElement>('td, th');
  const row = cell?.closest('tr')?.rowIndex;
  if (!cell || row === undefined) return null;
  // Below the header there is the line with the dashes, which is not a row.
  const number = first.number + (row === 0 ? 0 : row + 1);
  if (number > doc.lines) return null;
  const line = doc.line(number);
  const at = cellAt(line.text, cell.cellIndex);
  return at && { view, from: line.from + at.from, to: line.from + at.to, cell: true };
}

/** The place in the note of the code `code`, when `k` equal ones come before it in the part. */
export function findPlace({ view, from, to }: Part, code: string, k: number): Place | null {
  return placesOf(view.state.doc.toString()).filter((place) => place.code === code && place.from >= from && place.from < to)[k] ?? null;
}
