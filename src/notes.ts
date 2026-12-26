/** The rolls in notes: where they are, how they are drawn, and the gestures on them. */
import { Keymap, MarkdownRenderChild, MarkdownView, Platform, debounce, setIcon } from 'obsidian';
import type { Component, Editor, MarkdownPostProcessorContext } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import type FlexDiceRollerPlugin from '../main.ts';
import { blockPlaceAt, blockPlaces, numbersOf, readBlock, readLine } from './block.ts';
import type { BlockLine } from './block.ts';
import { Details, openMenu } from './details.ts';
import type { Anchor } from './details.ts';
import { drawFormula, drawIcon, drawLines, markHighlight } from './draw.ts';
import { findPlace, partOf } from './found.ts';
import { SHOWN_RESULTS } from './history.ts';
import { lowerDice, takeTexts } from './text-flags.ts';
import { placeKey, readablePipes } from './note-codes.ts';
import { readRollCode } from './roll-code.ts';
import type { RollCode } from './roll-code.ts';
import { followPlace, placesOf, splitKept } from './keep.ts';
import type { Place } from './keep.ts';
import { inTable } from './notation.ts';
import { t } from './i18n.ts';
import { onLongPress } from './press.ts';
import { Spot, lineCode } from './spot.ts';
import type { Make, NoteAt, RollPlace, Shown, Write } from './spot.ts';
import { readTableCode, wrongTableFlag } from './table-code.ts';
import { inBoxes } from './text.ts';
import { reason } from './tables.ts';
import type { Maybe } from './tables.ts';
import { MAX_THROWN } from './dice/thrown.ts';
import type { Thrown } from './dice/thrown.ts';
import type { TableCode } from './table-code.ts';
import { changedIcon, guard, isPress, keepEvent, linkOf, MarkdownSlot, penIcon, warningIcon } from './ui.ts';
import { editsOf } from './undo.ts';

/** The states a roll in a note can be in. */
const STATES = ['is-max', 'is-min', 'is-mixed', 'is-error', 'is-empty', 'is-pending', 'is-flying', 'is-blank', 'is-dots', 'is-boxed'];
/** How long the mouse stays on a roll before its details open, and out of it before they close, in milliseconds. */
const HOVER = 300;
const LEAVE = 250;

/** What a code is: a formula, or the row of a table. */
export interface Code {
  inline: RollCode;
  table: TableCode | null;
}

/** The place of a code, and the text of the note where it was found. */
interface Held {
  place: Pick<Place, 'code' | 'nth'>;
  then: string;
}

/** Where the text of the change goes, and what is there. */
function change(text: string, { place: held, then }: Held, make: Make) {
  const place = followPlace(then, text, held);
  if (!place) return null;
  const [lines, line] = [text.split('\n'), text.slice(0, place.from).split('\n').length - 1];
  const before = text.slice(text.lastIndexOf('\n', place.from - 1) + 1, place.from);
  const after = lines[line].slice(before.length + place.to - place.from);
  return { from: place.from, to: place.to, text: make(text.slice(place.from, place.to), inTable(lines, line), { before, after }) };
}

/** A roll that Obsidian drew as a code. */
interface FoundRoll extends Pick<Place, 'code' | 'kept'> {
  old: HTMLElement;
  read: Code;
  /** How many equal ones come before it, in the same part of the note. */
  k: number;
}

export class Notes {
  readonly details: Details;
  /** Bumped to make every roll in the editor redraw. */
  epoch = 0;
  /** The roll that is drawn in each element. */
  private readonly spots = new WeakMap<Element, Spot>();
  /** The rolls in the cells and the callouts of Live Preview: each function looks for its place again. */
  private readonly found = new Set<() => void>();
  private readonly plugin: FlexDiceRollerPlugin;

  constructor(plugin: FlexDiceRollerPlugin) {
    this.plugin = plugin;
    this.details = new Details(plugin);
  }

  /** The key of the roll that is drawn in an element. */
  keyOf(el: Element): string | undefined {
    return this.spots.get(el)?.key;
  }

  /** The note with this path. What is drawn holds it, and not the path: a note that gets another name is not drawn again, or a click made meanwhile would be lost. */
  private noteAt(path: string): NoteAt {
    return this.plugin.app.vault.getAbstractFileByPath(path) ?? { path };
  }

  /** Reads an inline code, without the result it keeps; null when it is not a roll. */
  read(written: string): Code | null {
    const code = lowerDice(written);
    const selected = this.plugin.settings.notation;
    const inline = readRollCode(code, selected);
    if (inline) return { inline, table: null };
    const { rest, text, label } = takeTexts(code.replace(/^dice(?:\+|-|-mod):/, 'dice:'));
    const table = text === null ? readTableCode(rest, selected) : null;
    const unknown = table ? null : wrongTableFlag(text === null ? rest : `${rest}|text(${text})`);
    const base = table || unknown !== null ? readRollCode('dice: 0') : null;
    // The link is not shown with a result, which says enough.
    return base && { inline: { ...base, unknown, kind: code.startsWith('dice-mod:') ? 'write' : base.kind, formula: rest.replace(/^dice:\s*/, '').trim(), showFormula: false, label }, table };
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /**
   * Draws a roll into `el`: its formula or its label, a dice icon, and its result once it was rolled. A `dice-mod:`
   * roll has no result, and writes it into the note on click.
   * The result belongs to the place and not to `el`: every panel that shows the same note
   * shows the same one (see `Board`). A roll that reads a table waits for the note, and shows
   * `…` until then. The returned owner is the component of what the roll draws as Markdown, and
   * closes the panel when it unloads.
   */
  render(el: HTMLElement, code: Code, place: RollPlace): MarkdownRenderChild {
    const { plugin } = this;
    const { inline, table } = code;
    const spot = new Spot(plugin, place, inline, table);
    this.spots.set(el, spot);
    const owner = new MarkdownRenderChild(el);
    const slot = new MarkdownSlot(owner);
    el.setAttrs({ role: 'button', tabindex: '0' });
    el.addClass('flex-dice-roller-roll', `is-${plugin.settings.look}`);
    el.toggleClass('is-table', table !== null);
    owner.register(() => spot.stop());
    /** The name of a line of a block, or its formula when it has none. */
    const name = () => {
      if (place.line) el.createSpan({ cls: 'flex-dice-roller-block__name', text: place.line.name ?? spot.formulaOf() });
    };
    /** What is in the place of the formula. A line of a block already has its name. */
    const label = place.line ? null : inline.label;
    const fail = (error?: string) => {
      slot.end();
      el.removeClass(...STATES);
      el.addClass('is-error');
      if (place.line) {
        el.empty();
        name();
        if (place.line.name !== null) drawFormula(el, inline.formula);
        if (error !== undefined) el.createSpan({ cls: 'flex-dice-roller-block__error', text: error });
        return;
      }
      el.setText(place.kept === null ? place.code : `${place.code} → ${place.kept}`);
    };
    if (inline.kind === 'write') {
      el.addClass('is-mod');
      drawFormula(el, inline.label ?? spot.formulaOf());
      if (inline.icon !== false) drawIcon(el, penIcon(), plugin.settings);
      if (!table && 'error' in plugin.checkInline(inline, place.text)) fail();
      this.listen(el, spot, owner);
      return owner;
    }

    const icon = inline.icon ?? plugin.settings.showButton;
    /** `[formula] (icon) result`, with `fill` for the result; an arrow is in the place of the icon that is not there. A label is always in the place of the formula. */
    const frame = (fill: (result: HTMLElement) => void, shown: string | null) => {
      const formula = label ?? (place.line?.name === null ? null : shown);
      el.empty();
      name();
      if (formula !== null) drawFormula(el, formula);
      if (icon) drawIcon(el, 'dices', plugin.settings);
      else if (formula !== null) el.createSpan({ cls: 'flex-dice-roller-arrow', text: '→' });
      fill(el.createSpan({ cls: 'flex-dice-roller-result' }));
    };
    let drawn: Shown | null = null;
    const show = (state: Shown) => {
      drawn = state;
      el.removeClass(...STATES);
      slot.end();
      const options = spot.options();
      const { data } = state;
      if (inline.text !== null && (data || inline.text !== '')) {
        frame((result) => result.createSpan({ cls: 'flex-dice-roller-value', text: inline.text ?? '' }), null);
        if (!data) el.addClass('is-empty');
      } else if (data) {
        const drawing = slot.begin();
        const markdown = (holder: HTMLElement, text: string) => plugin.renderMarkdown(holder, text, place.path, drawing);
        const boxed = inBoxes(data);
        el.toggleClass('is-boxed', boxed);
        // The link shows over a text of several lines, which has room for it.
        const formula = boxed ? plugin.settings.showFormula : options.formula && !inline.paren;
        frame((result) => drawLines(result, data, { ...options, maxResults: SHOWN_RESULTS, markdown }), formula ? spot.formulaOf(data) : null);
        if (inline.paren) el.createSpan({ cls: 'flex-dice-roller-formula', text: ` (${spot.formulaOf(data)})` });
      } else if (state.raw !== undefined) {
        const { raw } = state;
        frame((result) => result.createSpan({ cls: 'flex-dice-roller-value', text: raw }), null);
      } else {
        el.empty();
        name();
        // Something has to be there to click. A line of a block has its name, or its formula.
        if (label !== null) drawFormula(el, label);
        else if (place.line?.name === null) el.addClass('is-empty');
        else if (table || options.formula || !icon) drawFormula(el, spot.formulaOf());
        // An icon alone says nothing to a screen reader.
        else el.createSpan({ cls: 'flex-dice-roller-speaker', text: spot.formulaOf() });
        if (icon) drawIcon(el, 'dices', plugin.settings);
        el.addClass('is-empty');
      }
      markHighlight(el, state.highlight);
      if (data?.warning) setIcon(el.createSpan({ cls: 'flex-dice-roller-warning' }), warningIcon());
      const kept = spot.keeps && state.kept !== null && !data?.average && inline.icon !== false;
      // With a text in the place of the result, there is no result to explain.
      const why = inline.text === null ? spot.why : null;
      if (!kept && why === null) return;
      const two = kept && why !== null;
      const result = el.lastElementChild;
      const marks = el.createSpan({ cls: 'flex-dice-roller-marks' });
      marks.toggleClass('is-two', two);
      // The room of the marks is in the result, when it is just before them.
      if (result?.hasClass('flex-dice-roller-result')) {
        result.addClass('has-marks');
        result.toggleClass('is-two', two);
      }
      if (why !== null) setIcon(marks.createSpan({ cls: 'flex-dice-roller-changed', attr: { role: 'img', 'aria-label': why } }), changedIcon());
      if (kept) setIcon(marks.createSpan({ cls: 'flex-dice-roller-pin' }), 'pin');
    };
    owner.register(
      spot.open({
        show: (state, fresh) => {
          show(state);
          // The note draws the code again when a result is written into it, right after the click.
          if (!state.flown && (fresh || plugin.isFresh(state))) this.animate(el);
        },
        pending: (flying) => {
          // While the dice are in the air the old result is not seen, and its room stays, so the text around does not move.
          if (flying && drawn && (drawn.data || drawn.raw !== undefined)) {
            // The mark of a roll with no 3D dice would keep the icon from turning at this click.
            el.removeClass('is-rolled');
            void el.offsetWidth;
            el.addClass('is-pending', 'is-flying');
            if (inline.text === null) el.addClass('is-blank');
            // With no icon to turn, something else says that it is rolling.
            if (!icon && inline.text === null) el.addClass('is-dots');
            return;
          }
          // The row stays while the next one is picked: a table is always read first, and it would blink.
          if (table && drawn?.data) {
            el.addClass('is-pending');
            return;
          }
          el.removeClass(...STATES);
          el.addClass('is-pending');
          el.toggleClass('is-flying', flying);
          slot.end();
          // As it is before the roll and after it, so only the result is waited for.
          const formula = inline.text === null && spot.options().formula;
          frame((result) => result.setText('…'), formula && !inline.paren ? spot.formulaOf() : null);
          if (formula && inline.paren) el.createSpan({ cls: 'flex-dice-roller-formula', text: ` (${spot.formulaOf()})` });
        },
        fail: (error) => (drawn ? show(drawn) : fail(error)),
        roll: () => spot.renewed(),
      }),
    );
    this.listen(el, spot, owner);
    return owner;
  }

  /** Runs the animation of a new result, from its start. */
  private animate(el: HTMLElement): void {
    el.toggleClass('is-rolled', false);
    // Without it, the browser sees no change in the class, and nothing starts again.
    el.getBoundingClientRect();
    el.toggleClass('is-rolled', true);
  }

  // ── Gestures ───────────────────────────────────────────────────────────

  /** Does a click open the details, and not roll? A `dice-mod:` has no result to protect. */
  private clickOpens(spot: Spot): boolean {
    const { click } = this.plugin.settings;
    return !spot.mod && (click === 'details' || (click === 'detailsTouch' && Platform.isMobile));
  }

  /** The gestures of a roll: the same ones for every kind, in both views. */
  private listen(el: HTMLElement, spot: Spot, owner: MarkdownRenderChild): void {
    const { plugin, details } = this;
    const again = () => this.clickOpens(spot);
    // A roll that goes on in the next line has a box for each one; the details open by the last.
    const anchor: Anchor = () => {
      if (!el.isConnected) return null;
      const boxes = el.getClientRects();
      return boxes[boxes.length - 1] ?? null;
    };
    const show = (focus: boolean) => details.show(spot, el.doc, anchor, { focus, full: Platform.isMobile, again: again() });

    // Mouse: hovering opens the details, and they stay while the mouse is on them.
    let timer: number | null = null;
    const wait = (ms: number, then: () => void) => {
      if (timer !== null) el.win.clearTimeout(timer);
      timer = el.win.setTimeout(() => {
        timer = null;
        then();
      }, ms);
    };
    const stop = () => {
      if (timer !== null) el.win.clearTimeout(timer);
      timer = null;
    };
    /** Was the mouse on this roll? */
    let hovered = false;
    const leave = () => {
      wait(LEAVE, () => {
        if (!details.isOpen(spot.key)) return;
        // The mouse may be on the details, or on a menu they opened, or the keyboard in them.
        if (el.doc.querySelector('.flex-dice-roller-popover:hover, .menu') || details.holds(el.doc.activeElement) || el.doc.querySelector('.flex-dice-roller-roll:hover')) {
          leave();
          return;
        }
        details.close();
      });
    };
    owner.register(() => {
      stop();
      // No dice stop beside a roll that is gone.
      if (plugin.near?.el === el) plugin.near = null;
      // The note changed under the mouse, or just after it left: nothing else would close the details.
      if (hovered) leave();
    });
    el.addEventListener('pointerenter', (e) => {
      // On a phone the details cover the page, and with them the mouse would leave the roll.
      if (e.pointerType !== 'mouse' || Platform.isPhone) return;
      hovered = true;
      if (e.buttons !== 0) return;
      if (details.isOpen(spot.key)) stop();
      else
        wait(HOVER, () => {
          if (!el.doc.querySelector('.menu')) show(false);
        });
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !Platform.isPhone) leave();
    });

    onLongPress(el, () => show(false));

    // A link in a text that came from a table opens, and does not roll.
    el.addEventListener('auxclick', (e) => void plugin.followLink(e, spot.place.path));
    // The editor must not move the cursor into the code.
    el.addEventListener('mousedown', keepEvent);
    // Nor must a table open the cell to write in it, which would hide the result behind the code.
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    const activate = (alt: boolean, other: boolean) => {
      if (this.clickOpens(spot) && !alt && !other) {
        if (details.isOpen(spot.key)) details.close();
        else show(false);
      } else if (other && !this.clickOpens(spot)) show(true);
      else {
        plugin.near = { el, key: spot.key };
        spot.click(alt);
      }
    };
    el.addEventListener('click', (e) => {
      if (plugin.followLink(e, spot.place.path)) return;
      keepEvent(e);
      const [table] = spot.tables();
      if (table !== undefined && Keymap.isModifier(e, 'Mod')) {
        stop();
        spot.openTable(table, Keymap.isModEvent(e));
        return;
      }
      activate(e.altKey, false);
    });
    // On a phone, two taps on a note open it to write, unless something used them. Two taps on a roll are two rolls.
    el.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') e.preventDefault();
    });
    el.addEventListener('contextmenu', (e) => {
      if (linkOf(e)) return;
      keepEvent(e);
      stop();
      details.close();
      plugin.near = { el, key: spot.key };
      const box = anchor();
      // The menu key of a keyboard has no place of its own.
      const keyboard = e.button !== 2 || (e.clientX === 0 && e.clientY === 0);
      openMenu(spot.actions(again()), keyboard && box ? { x: box.left, y: box.bottom } : { x: e.clientX, y: e.clientY }, el.doc);
    });
    el.addEventListener('keydown', (e) => {
      // Enter on a link is a click on it.
      if (linkOf(e) || !isPress(e)) return;
      e.preventDefault();
      activate(e.altKey, e.shiftKey);
    });
  }

  /** How to roll each place of the note, by its key, but not the ones that keep their result or write it. */
  rollsOf(path: string, text: string): Map<string, () => Maybe<Shown | { error: string }>> {
    const note = this.noteAt(path);
    const rolls = new Map<string, () => Maybe<Shown | { error: string }>>();
    for (const place of placesOf(text)) {
      const code = place.kept === null ? this.read(place.code) : null;
      if (!code || code.inline.kind === 'write') continue;
      const spot = new Spot(this.plugin, this.placeIn(note, place, () => text, undefined), code.inline, code.table);
      rolls.set(spot.key, () => spot.renewed());
    }
    for (const place of blockPlaces(text)) {
      const spot = this.lineSpot(note, place.text, place.nth, () => text);
      if (spot) rolls.set(spot.key, () => spot.renewed());
    }
    return rolls;
  }

  // ── The roll where the cursor is ───────────────────────────────────────

  /** Rolls the code where the cursor is, also on the second screen, or shows its details. False when there is none. */
  atCursor(editor: Editor, path: string, what: 'roll' | 'details' | 'screen', checking: boolean): boolean {
    const note = this.noteAt(path);
    const text = editor.getValue();
    const at = editor.posToOffset(editor.getCursor());
    const found = placesOf(text).find((p) => p.from <= at && at <= p.to);
    const code = found && this.read(found.code);
    const line = found ? null : blockPlaceAt(text, at);
    const spot = found && code ? new Spot(this.plugin, this.placeIn(note, found, () => editor.getValue(), () => this.holdInNote(note, { place: found, then: editor.getValue() })), code.inline, code.table) : line && this.lineSpot(note, line.text, line.nth, () => editor.getValue());
    if (!spot || (what === 'screen' && !spot.forScreen)) return false;
    if (checking) return true;
    const cm = (editor as Editor & { cm?: EditorView }).cm;
    if (spot.mod && what === 'roll') {
      spot.click();
      return true;
    }
    const anchor: Anchor = () => {
      const box = cm?.coordsAtPos(at);
      return box ? new DOMRect(box.left, box.top, 0, box.bottom - box.top) : null;
    };
    // The code is open where the cursor is, so its result shows only in the details.
    this.details.show(spot, cm?.dom.doc ?? activeDocument, anchor, { focus: what === 'details', full: Platform.isMobile, again: true });
    if (what === 'roll') spot.click();
    if (what === 'screen') spot.roll({ screen: true });
    return true;
  }

  private placeIn(note: NoteAt, { code, nth, kept }: Pick<Place, 'code' | 'nth' | 'kept'>, text: () => string, hold: RollPlace['hold'], edit?: () => void): RollPlace {
    return { get path() { return note.path; }, code, nth, kept, text, hold, edit };
  }

  /** Changes a code of the note, refusing if it is no longer there. */
  private holdInNote(note: NoteAt, held: Held): Write {
    return (make) =>
      this.plugin.editNote(note.path, (text) => {
        const one = change(text, held, make);
        return one && [one];
      });
  }

  // ── Blocks ─────────────────────────────────────────────────────────────

  /** What a line of a block is; null when it is not a roll. Its name is also the label of the card. */
  private readRoll(line: BlockLine & { kind: 'roll' }): Code | null {
    const code = this.read(line.code);
    return code && { ...code, inline: { ...code.inline, label: code.inline.label ?? line.name } };
  }

  /** Where a line of a block is. A block never writes in the note. */
  private linePlace(note: NoteAt, line: BlockLine & { kind: 'roll' }, code: Code, nth: number, text: () => string, edit?: () => void): RollPlace {
    return { get path() { return note.path; }, code: line.text, nth, kept: null, text, edit, line: { name: code.inline.label } };
  }

  private lineSpot(note: NoteAt, written: string, nth: number, text: () => string): Spot | null {
    const line = readLine(written);
    const code = line?.kind === 'roll' ? this.readRoll(line) : null;
    return line?.kind === 'roll' && code ? new Spot(this.plugin, this.linePlace(note, line, code, nth, text), code.inline, code.table) : null;
  }

  /** Draws a `dice` block: its title, a button that rolls everything, and each roll in a row. */
  block(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    const lines = readBlock(source);
    const texts = lines.flatMap((line) => (line.kind === 'roll' ? [line.text] : []));
    const note = this.noteAt(ctx.sourcePath);
    const owner = new MarkdownRenderChild(el);
    ctx.addChild(owner);
    /** The note, and the numbers of the lines in it. In a callout of Live Preview, Obsidian does not say where the block is. */
    const find = () => {
      const part = partOf(el);
      const info = part ? null : ctx.getSectionInfo(el);
      const text = part?.view.state.doc.toString() ?? info?.text ?? '';
      const from = part?.from ?? text.split('\n').slice(0, info?.lineStart ?? 0).reduce((sum, line) => sum + line.length + 1, 0);
      return { text, numbers: numbersOf(text, texts, from, part?.to) };
    };
    let shown = '';
    let drawing: MarkdownRenderChild | null = null;
    let at = this.epoch;
    const draw = () => {
      const { numbers } = find();
      // When it is not found, it stays as it is.
      if (drawing && at === this.epoch && (!numbers || String(numbers) === shown)) return;
      at = this.epoch;
      shown = String(numbers);
      if (drawing) owner.removeChild(drawing);
      drawing = owner.addChild(new MarkdownRenderChild(el));
      this.drawBlock(el, lines, note, drawing, (i) => numbers?.[i] ?? this.free(note.path, lineCode(texts[i])), () => find().text);
    };
    this.found.add(draw);
    owner.register(() => this.found.delete(draw));
    if (ctx.getSectionInfo(el)) draw();
    // A callout is put in the editor only after this.
    else queueMicrotask(() => {
      if (this.found.has(draw)) draw();
    });
  }

  private drawBlock(el: HTMLElement, lines: readonly BlockLine[], note: NoteAt, owner: MarkdownRenderChild, numberOf: (i: number) => number, text: () => string): void {
    const { plugin } = this;
    el.empty();
    const box = el.createDiv({ cls: 'flex-dice-roller-block' });
    const head = box.createDiv({ cls: 'flex-dice-roller-block__head' });
    const titled = lines[0]?.kind === 'title';
    if (lines[0]?.kind === 'title') head.createDiv({ cls: 'flex-dice-roller-block__title', text: lines[0].text });
    const spots: Spot[] = [];
    let rolls = 0;
    for (const line of titled ? lines.slice(1) : lines) {
      if (line.kind === 'title') box.createDiv({ cls: 'flex-dice-roller-block__title', text: line.text });
      else if (line.kind === 'rule') box.createEl('hr', { cls: 'flex-dice-roller-block__rule' });
      else {
        const nth = line.kind === 'roll' ? numberOf(rolls++) : 0;
        const code = line.kind === 'roll' ? this.readRoll(line) : null;
        const row = box.createDiv({ cls: 'flex-dice-roller-block__row' });
        if (line.kind === 'writes' || !code) {
          row.addClass('is-error');
          row.createSpan({ cls: 'flex-dice-roller-block__name', text: line.text });
          row.createSpan({ cls: 'flex-dice-roller-block__error', text: t(line.kind === 'writes' ? 'block.writes' : 'block.notRoll') });
          continue;
        }
        const place = this.linePlace(note, line, code, nth, text);
        // In Reading view there is nothing to edit. The block may not be in the page yet.
        Object.defineProperty(place, 'edit', { get: () => (el.closest('.markdown-source-view') ? () => this.editLine(el, note.path, line.text, nth) : undefined) });
        owner.addChild(this.render(row, code, place));
        if (code.table || !('error' in plugin.checkInline(code.inline, text))) spots.push(new Spot(plugin, place, code.inline, code.table));
      }
    }
    if (spots.length > 1) {
      const button = head.createEl('button', { cls: 'flex-dice-roller-block__all', attr: { type: 'button' } });
      setIcon(button.createSpan({ cls: 'flex-dice-roller-card__icon' }), 'dices');
      button.createSpan({ text: t('block.all') });
      button.addEventListener('mousedown', (e) => e.stopPropagation());
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        guard(this.rollAll(spots, box));
      });
    }
    if (!head.hasChildNodes()) head.remove();
  }

  /** Rolls all the lines of a block, with their dice thrown together. Each one has its own card, and its own undo. */
  private async rollAll(spots: readonly Spot[], box: HTMLElement): Promise<void> {
    const { plugin } = this;
    // A click while they are in the air only shows the results.
    if (plugin.tray.skip(box)) return;
    plugin.tray.land();
    const results = await Promise.all(spots.map(async (spot) => {
      try {
        return await spot.renewed();
      } catch (e) {
        return { error: reason(e) };
      }
    }));
    if (!box.isConnected) return;
    const dice: Thrown[] = [];
    const waiting: (() => void)[] = [];
    results.forEach((rolled, i) =>
      spots[i].showWith(rolled, (shown, then) => {
        const own = shown.thrown?.() ?? null;
        // Only whole rolls are thrown, up to the most dice of any roll.
        if (own && dice.length + own.length <= MAX_THROWN) {
          dice.push(...own);
          shown.flown = true;
        }
        waiting.push(then);
      }),
    );
    if (waiting.length === 0) return;
    plugin.near = { el: box, key: box };
    plugin.throwDice(dice.length > 0 ? dice : null, box, () => {
      for (const then of waiting) then();
      plugin.announceAll(results.flatMap((rolled, i) => ('error' in rolled || !rolled.data ? [] : [{ data: rolled.data, label: spots[i].inline.label }])));
    });
  }

  /** Puts the cursor in a line of a block, which then shows its text. */
  private editLine(el: HTMLElement, path: string, text: string, nth: number): void {
    for (const { view } of this.plugin.app.workspace.getLeavesOfType('markdown')) {
      if (!(view instanceof MarkdownView) || view.file?.path !== path || !view.containerEl.contains(el)) continue;
      const { editor } = view;
      const place = blockPlaces(editor.getValue()).find((one) => one.text === text && one.nth === nth);
      if (!place) return;
      editor.focus();
      editor.setSelection(editor.offsetToPos(place.from), editor.offsetToPos(place.to));
    }
  }

  // ── Reading view ───────────────────────────────────────────────────────

  /** The rolls of a part of a note, as Obsidian drew it, and how many equal ones come before each of them there. */
  private rollsIn(el: HTMLElement): FoundRoll[] {
    const before: string[] = [];
    return el.findAll('code').flatMap((old) => {
      // A line break of the note is only a space in a code.
      const { code, kept } = splitKept(readablePipes(old.getText().replace(/\n/g, ' ')));
      const read = old.closest('pre') ? null : this.read(code);
      if (!read) return [];
      const k = before.filter((other) => other === code).length;
      before.push(code);
      return [{ old, read, code, kept, k }];
    });
  }

  process(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    const rolls = this.rollsIn(el);
    if (rolls.length === 0) return;
    const note = this.noteAt(ctx.sourcePath);
    const section = ctx.getSectionInfo(el);
    if (!section) {
      const owner = new MarkdownRenderChild(el);
      let gone = false;
      owner.register(() => (gone = true));
      ctx.addChild(owner);
      // Obsidian puts a cell or a callout in the editor only after this, and before that it cannot be found.
      queueMicrotask(() => {
        if (!gone) for (const roll of rolls) this.drawFound(owner, roll, note);
      });
      return;
    }
    /** The number of the code that has `k` equal ones before it in `el`, in the note as Obsidian has it. */
    const nthIn = ({ text: now, lineStart }: { text: string; lineStart: number }, code: string, k: number) => {
      const start = now.split('\n', lineStart).reduce((sum, line) => sum + line.length + 1, 0);
      return placesOf(now).filter((p) => p.code === code && p.from < start).length + k;
    };
    for (const { old, read, code, kept, k } of rolls) {
      const place = { code, kept, nth: nthIn(section, code, k) };
      // Only the sections that changed are drawn again, so the number of this one may be another by now.
      const hold = () => {
        const now = ctx.getSectionInfo(el) ?? section;
        return this.holdInNote(note, { place: { code, nth: nthIn(now, code, k) }, then: now.text });
      };
      const el = createSpan();
      old.replaceWith(el);
      ctx.addChild(this.render(el, read, this.placeIn(note, place, () => section.text, hold)));
    }
  }

  /**
   * Draws a roll that Obsidian does not say where it is, in the place of `old`. One of a cell or of a callout is found in
   * the note, and again when the note changes. Any other one, such as in a list that another plugin makes, has a result
   * of its own and writes nothing.
   */
  private drawFound(owner: MarkdownRenderChild, { old, read, code, kept, k }: FoundRoll, note: NoteAt): void {
    let chip = old;
    let drawn: { nth: number; child: MarkdownRenderChild } | null = null;
    const find = () => {
      const part = partOf(chip);
      const place = part && findPlace(part, code, k);
      return place && { part, place };
    };
    const draw = () => {
      const now = find();
      if (drawn && (!now || now.place.nth === drawn.nth)) return;
      if (drawn) owner.removeChild(drawn.child);
      const nth = now ? now.place.nth : this.free(note.path, code);
      const next = createSpan();
      chip.replaceWith(next);
      chip = next;
      // The note may have changed since it was drawn, so its place is looked for again.
      const hold: RollPlace['hold'] = () => {
        const here = find();
        return here ? this.holdIn(here.part.view, note, here.place) : () => Promise.resolve(null);
      };
      const edit = () => {
        const here = find();
        if (here) this.editIn(here.part.view, here.place, read);
      };
      const { view, cell } = now?.part ?? {};
      const child = this.render(next, read, this.placeIn(note, { code, kept, nth }, () => view?.state.doc.toString() ?? '', view && hold, view && !cell ? edit : undefined));
      drawn = { nth, child: owner.addChild(child) };
    };
    draw();
    if (!find()) return;
    this.found.add(draw);
    owner.register(() => this.found.delete(draw));
  }

  /** Draws a roll that a script asks for, which has a result of its own and writes nothing in a note. `text` is the note its names are read from. */
  renderAlone(el: HTMLElement, code: string, path: string, text: string, owner: Component): void {
    const read = this.read(splitKept(code).code);
    // What writes in the note has no note to write in.
    if (!read || read.inline.kind === 'write') {
      el.setText(code);
      return;
    }
    owner.addChild(this.render(el.createSpan(), read, this.placeIn(this.noteAt(path), { code, kept: null, nth: this.free(path, code) }, () => text, undefined)));
  }

  /** A number for a roll that has no place in a note, which no other one on the screen has. */
  private free(path: string, code: string): number {
    let nth = -1;
    while (this.plugin.rolls.isOpen(placeKey(path, code, nth))) nth--;
    return nth;
  }

  /** The note changed: the rolls of the cells and callouts, which Obsidian does not draw again, may have another place. */
  readonly findSoon = debounce(() => this.redrawFound(), 200, true);

  // ── Live Preview ───────────────────────────────────────────────────────

  /** Live Preview does not draw the blocks again when a setting changes. */
  redrawFound(): void {
    for (const draw of [...this.found]) draw();
  }

  /** Draws a roll of the editor. */
  renderIn(view: EditorView, el: HTMLElement, code: Code, place: Place, note: NoteAt): MarkdownRenderChild {
    // The place is the one in the whole note, also in the editor of a cell.
    const whole = () => partOf(view.dom)?.view ?? view;
    const edit = partOf(view.dom) ? undefined : () => this.editIn(view, place, code);
    return this.render(el, code, this.placeIn(note, place, () => whole().state.doc.toString(), () => this.holdIn(whole(), note, place), edit));
  }

  /** Changes a code in an editor. It is found again in the text as it is then, so a change made since the click cannot send the result to the wrong place. */
  private holdIn(view: EditorView, note: NoteAt, place: Held['place']): Write {
    const held = { place, then: view.state.doc.toString() };
    return (make) => {
      // The note was closed, or is in Reading view now.
      if (!view.dom.isConnected) return this.holdInNote(note, held)(make);
      const doc = view.state.doc.toString();
      const one = change(doc, held, make);
      if (!one) return Promise.resolve(null);
      const edits = editsOf(doc, [one]);
      view.dispatch({ changes: { from: one.from, to: one.to, insert: one.text }, userEvent: 'input' });
      return Promise.resolve(edits);
    };
  }

  /** Puts the cursor in the formula of a code. */
  private editIn(view: EditorView, { code, nth }: Pick<Place, 'code' | 'nth'>, { inline: { formula } }: Code): void {
    const doc = view.state.doc.toString();
    const now = placesOf(doc).find((p) => p.code === code && p.nth === nth);
    if (!now) return;
    const at = doc.indexOf(formula, now.from);
    const from = at >= 0 && at < now.to ? at : now.from + 1;
    view.focus();
    view.dispatch({ selection: { anchor: from, head: at === from ? from + formula.length : from }, scrollIntoView: true });
  }
}
