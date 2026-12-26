/** Small pieces that the parts of the plugin that draw have in common. */
import { Component, Notice, Platform, getIcon } from 'obsidian';
import type { App, Setting } from 'obsidian';
import { isPromise } from './tables.ts';
import type { Maybe } from './tables.ts';

/** Something failed in a task nobody waits for: the console says so, and it does not vanish. */
export function report(error: unknown): void {
  console.error('Flex Dice Roller:', error);
}

/** The last notice of the plugin. */
let said: Notice | null = null;

/** Shows a notice. A phone piles them with the oldest in front, where it would cover the button of the new one. */
export function say(message: string | DocumentFragment, time?: number): Notice {
  if (Platform.isPhone) said?.hide();
  said = new Notice(message, time);
  return said;
}

/** Lets work that may be on its way run to its end, and reports it if it fails: nothing is left without a handler. */
export function guard(work: Maybe<unknown>): void {
  if (isPromise(work)) void work.catch(report);
}

/**
 * Where Markdown is drawn again and again (a roll that is clicked). Each drawing has a component of
 * its own, which the next drawing unloads, so nothing piles up while `owner` lives.
 */
export class MarkdownSlot {
  private owner: Component;
  private drawing: Component | null = null;

  constructor(owner: Component) {
    this.owner = owner;
  }

  /** The component for the next drawing. The one of the drawing before is unloaded. */
  begin(): Component {
    this.end();
    this.drawing = this.owner.addChild(new Component());
    return this.drawing;
  }

  /** Unloads the component of the last drawing. */
  end(): void {
    if (this.drawing) this.owner.removeChild(this.drawing);
    this.drawing = null;
  }
}

/** The link an event happened on, or null. */
export function linkOf(e: UIEvent): HTMLElement | null {
  const node = e.targetNode;
  return node?.instanceOf(HTMLElement) ? node.closest<HTMLElement>('a') : null;
}

/** Obsidian 1.7 has a newer icon set, where some icons have another name. */
const eitherIcon = (now: string, before: string): string => (getIcon(now) ? now : before);

/** For what writes in the note. */
export const penIcon = (): string => eitherIcon('pen-line', 'edit-3');

/** For a roll that was changed. */
export const changedIcon = (): string => eitherIcon('square-pen', 'edit');

/** For something that the person has to look at. */
export const warningIcon = (): string => eitherIcon('triangle-alert', 'alert-triangle');

/** The shape of an icon of Obsidian, to be drawn on a canvas; null when it does not have it. */
export function iconPath(name: string): Path2D | null {
  const lines = Array.from(getIcon(name)?.querySelectorAll('path') ?? []).map((path) => path.getAttribute('d') ?? '');
  return lines.length > 0 ? new Path2D(lines.join(' ')) : null;
}

let named = 0;

/** The name of a setting is the name of its field for a screen reader too. Obsidian only puts them side by side. */
export function nameField(setting: Setting, field: HTMLElement): void {
  if (!setting.nameEl.id) setting.nameEl.id = `flex-dice-roller-name-${++named}`;
  field.setAttr('aria-labelledby', setting.nameEl.id);
}

/** Does the system ask for less motion? A computer that is used from another one often does. */
export const asksLess = (win: Window): boolean => win.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What the vault remembers on this device alone. Obsidian names these two functions since 1.8.7, and older versions may not have them. */
interface DeviceStorage {
  loadLocalStorage?: (key: string) => unknown;
  saveLocalStorage?: (key: string, value: unknown) => void;
}

/** An answer that this device remembers, or null. */
export function readFlag(app: App, key: string): boolean | null {
  const value = (app as DeviceStorage).loadLocalStorage?.(key);
  // Before 1.8.7 it is kept as text.
  return value === true || value === 'true' ? true : value === false || value === 'false' ? false : null;
}

export function writeFlag(app: App, key: string, value: boolean): void {
  (app as DeviceStorage).saveLocalStorage?.(key, String(value));
}

/** Only who listens gets it: not what is around, and not what the app does by itself. */
export function keepEvent(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

/** Is it a key that presses a button? */
export const isPress = ({ key }: KeyboardEvent): boolean => key === 'Enter' || key === ' ';

/** A link to something in the app. */
export function appLink(parent: HTMLElement, text: string, open: () => void, cls = 'flex-dice-roller-source'): HTMLElement {
  const link = parent.createEl('a', { cls, href: '#', text });
  link.onclick = (event) => {
    event.preventDefault();
    open();
  };
  return link;
}

/** The name of a note, from its path. */
export const noteName = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/, '');
