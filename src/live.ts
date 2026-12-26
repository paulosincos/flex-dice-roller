/** The rolls in Live Preview: a widget is in the place of each code, but not where the person is writing. */
import { editorInfoField, editorLivePreviewField } from 'obsidian';
import type { MarkdownRenderChild } from 'obsidian';
import { syntaxTree } from '@codemirror/language';
import { Prec, StateEffect } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { Decoration, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, EditorView, PluginValue, ViewUpdate } from '@codemirror/view';
import { partOf } from './found.ts';
import { placesOf } from './keep.ts';
import type { Place } from './keep.ts';
import type { Code, Notes } from './notes.ts';
import type { NoteAt } from './spot.ts';

/** The note of an editor that has no file. */
const NO_NOTE: NoteAt = { path: '' };

/** The editor of a cell is in its place in the note now, so its rolls can be found. */
const placed = StateEffect.define<null>();

/** False in source mode, and in an editor that is not the one of a note. */
const isLive = (state: EditorState): boolean => state.field(editorLivePreviewField, false) ?? false;

/** For Obsidian, is there a code at this place? One in a comment or in mathematics is only text. */
function isCode(state: EditorState, at: number): boolean {
  const { name } = syntaxTree(state).resolveInner(at, 1).type;
  return name.includes('inline-code') && !name.includes('comment') && !name.includes('math');
}

const touches = (ranges: readonly { from: number; to: number }[], { from, to }: Place): boolean => ranges.some((range) => range.from <= to && from <= range.to);

/**
 * What is drawn in each element. The editor keeps an element when the note changes around it, and gives it to a new
 * widget that is equal, so this goes with the element and not with the widget that drew it.
 */
const drawn = new WeakMap<HTMLElement, MarkdownRenderChild>();

class RollWidget extends WidgetType {
  /** Two widgets of a note with the same one show the same roll, also after the note gets another name. */
  private readonly id: string;
  private readonly note: NoteAt;
  private readonly draw: (el: HTMLElement, view: EditorView) => MarkdownRenderChild;

  constructor(id: string, note: NoteAt, draw: RollWidget['draw']) {
    super();
    this.id = id;
    this.note = note;
    this.draw = draw;
  }

  eq({ id, note }: RollWidget): boolean {
    return id === this.id && note === this.note;
  }

  toDOM(view: EditorView): HTMLElement {
    const el = createSpan();
    const child = this.draw(el, view);
    drawn.set(el, child);
    child.load();
    return el;
  }

  destroy(el: HTMLElement): void {
    drawn.get(el)?.unload();
    drawn.delete(el);
  }

  /** The gestures are of the roll, and not of the editor. */
  ignoreEvent(): boolean {
    return true;
  }
}

class LiveRolls implements PluginValue {
  decorations: DecorationSet;
  private readonly notes: Notes;
  /** Of when it was made: the rolls of another one are drawn again. */
  private readonly epoch: number;

  constructor(view: EditorView, notes: Notes) {
    this.notes = notes;
    this.epoch = notes.epoch;
    this.decorations = this.draw(view);
    // The editor of a cell is made before it is in its place.
    if (view.dom.isConnected) return;
    queueMicrotask(() => {
      if (partOf(view.dom)) view.dispatch({ effects: placed.of(null) });
    });
  }

  update(now: ViewUpdate): void {
    if (now.docChanged) this.notes.findSoon();
    const moved = now.docChanged || now.viewportChanged || now.selectionSet;
    const read = isLive(now.startState) !== isLive(now.state) || syntaxTree(now.startState) !== syntaxTree(now.state);
    if (moved || read || now.transactions.some(({ effects }) => effects.some((effect) => effect.is(placed)))) this.decorations = this.draw(now.view);
  }

  /** The rolls that are on the screen, and that the cursor or a selection does not touch. */
  private rolls({ state, visibleRanges }: EditorView): { place: Place; code: Code }[] {
    const { doc, selection } = state;
    return placesOf(doc.toString()).flatMap((place) => {
      // The editor stops with an error at a widget in the place of a line break, so a code of two lines stays as text.
      const free = touches(visibleRanges, place) && !touches(selection.ranges, place) && place.to <= doc.lineAt(place.from).to;
      const code = free ? this.notes.read(place.code) : null;
      return code && isCode(state, place.from + 1) ? [{ place, code }] : [];
    });
  }

  private draw(view: EditorView): DecorationSet {
    if (!isLive(view.state)) return Decoration.none;
    const note = view.state.field(editorInfoField, false)?.file ?? NO_NOTE;
    // The editor of a cell has only the text of the cell, and equal codes are counted from the start of the note.
    const cell = partOf(view.dom);
    const above = cell ? placesOf(cell.view.state.doc.toString()).filter(({ from }) => from < cell.from) : [];
    return Decoration.set(
      this.rolls(view).map(({ place, code }) => {
        const here = { ...place, nth: place.nth + above.filter((other) => other.code === place.code).length };
        const id = JSON.stringify([here.written, here.nth, this.epoch, cell !== null]);
        const widget = new RollWidget(id, note, (el, editor) => this.notes.renderIn(editor, el, code, here, note));
        return Decoration.replace({ widget }).range(place.from, place.to);
      }),
    );
  }
}

/** What Live Preview needs for the rolls of `notes`. */
export const liveRolls = (notes: Notes): Extension =>
  // Obsidian hides the backticks of a code with a decoration of its own, and only the first of two shows.
  Prec.highest(ViewPlugin.define((view) => new LiveRolls(view, notes), { decorations: (live) => live.decorations }));
