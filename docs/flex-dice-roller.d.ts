/**
 * The API of Flex Dice Roller, for other plugins and scripts. Copy this file into your project.
 * How to use it: https://paulosincos.github.io/flex-dice-roller/api.html
 */
import type { Component } from 'obsidian';

export interface RollRequest {
  /** The path of the note where the names and the links of the formula are looked for; the open note, when left out. */
  source?: string;
  /** The notation of a formula with no marker; the one of the settings, when left out. */
  notation?: 'avrae' | 'basic' | 'diceroller' | 'fvtt' | 'roll20' | 'rollem' | 'rpgdiceroller';
  /** The label of the card in the history. */
  label?: string;
  /** Adds the roll to the history. */
  history?: boolean;
  /** Throws the 3D dice, if the settings have them on. The answer comes when they stop. */
  dice3d?: boolean;
}

export interface RollResult {
  label: string | null;
  /** Null for a text or for symbols. */
  value: number | null;
  text: string;
}

export interface RollAnswer {
  ok: true;
  /** The number of a roll with one result; null for any other. */
  total: number | null;
  results: RollResult[];
  /** The results, such as `22`. */
  text: string;
  /** The results with their dice, such as `[17]+5 → 22`. */
  breakdown: string;
  highlight: 'max' | 'min' | 'mixed' | null;
}

export interface Refused {
  ok: false;
  error: string;
}

/** What the event `flex-dice-roller:rolled` of the workspace gives. */
export interface RolledEvent extends RollAnswer {
  formula: string;
  label: string | null;
  /** The path of the note. */
  source: string | null;
}

export interface FlexDiceRollerApi {
  /** Never throws. */
  roll(formula: string, options?: RollRequest): Promise<RollAnswer | Refused>;
  check(formula: string): { ok: true } | Refused;
  render(el: HTMLElement, code: string, options: { component: Component; source?: string }): Promise<void>;
}

declare global {
  interface Window {
    /** Not there while the plugin is off. */
    FlexDiceRoller?: FlexDiceRollerApi;
  }
}
