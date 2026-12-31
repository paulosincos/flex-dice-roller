/** What other plugins and scripts can use: `window.FlexDiceRoller`, and the events of the workspace. `docs/api.md` says how, and it is in the promise of 1.0. */
import type { Component } from 'obsidian';
import type { Highlight } from 'diceglot';
import type FlexDiceRollerPlugin from '../main.ts';
import { markedNotation } from './engine.ts';
import type { ValueOptions } from './format.ts';
import type { HistoryEntry } from './entry.ts';
import { t } from './i18n.ts';
import { formulaProblem, splitFormula } from './notation.ts';
import { readTableCode } from './table-code.ts';
import { pickAlone, reason } from './tables.ts';
import { lineValue, resultText, rollData, tableData, writtenText } from './text.ts';
import type { RollData } from './text.ts';

export interface RollRequest {
  /** The path of the note where the names and the links of the formula are read from; the open note, when left out. */
  source?: string;
  /** The notation of a formula with no marker; the one of the settings, when left out. */
  notation?: 'avrae' | 'basic' | 'diceroller' | 'fvtt' | 'roll20' | 'rollem' | 'rpgdiceroller';
  label?: string;
  /** Does it go to the history? */
  history?: boolean;
  /** Are the 3D dice thrown, when the settings have them? Then the answer waits for them. */
  dice3d?: boolean;
}

export interface RollResult {
  label: string | null;
  /** The number; null for a text or for symbols. */
  value: number | null;
  text: string;
}

export interface RollAnswer {
  ok: true;
  /** The number of a roll with one result; null for any other. */
  total: number | null;
  results: RollResult[];
  /** The results, without the dice. */
  text: string;
  /** The results with their dice, as in `[17]+5 → 22`. */
  breakdown: string;
  /** Is the result the highest (`max`) or the lowest (`min`) of a die, or both (`mixed`)? */
  highlight: Highlight;
}

export interface Refused {
  ok: false;
  error: string;
}

/** What the event `flex-dice-roller:rolled` gives. */
export interface RolledEvent extends RollAnswer {
  formula: string;
  label: string | null;
  source: string | null;
}

export interface FlexDiceRollerApi {
  roll(formula: string, options?: RollRequest): Promise<RollAnswer | Refused>;
  check(formula: string): { ok: true } | Refused;
  render(el: HTMLElement, code: string, options: { component: Component; source?: string }): Promise<void>;
}

export function answerOf(roll: Omit<RollData, 'formula'>, options: ValueOptions): RollAnswer {
  const results = roll.lines.map((line): RollResult => ({ label: line.label ?? null, value: line.value.kind === 'number' ? line.value.value : null, text: lineValue(roll, line, options) }));
  const [first] = roll.lines;
  const one = roll.lines.length === 1;
  return {
    ok: true,
    total: one ? results[0].value : null,
    results,
    text: resultText(roll, options),
    breakdown: writtenText({ formula: '', ...roll }, { ...options, formula: false, dice: true, escape: false }),
    highlight: one ? first.highlight : null,
  };
}

/** What the event of an entry gives. */
export function eventOf(entry: HistoryEntry, options: ValueOptions): RolledEvent | null {
  return entry.roll ? { ...answerOf(entry.roll, options), formula: entry.formula, label: entry.label ?? null, source: entry.source ?? null } : null;
}

export function makeApi(plugin: FlexDiceRollerPlugin): FlexDiceRollerApi {
  const refuse = (error: string): Refused => ({ ok: false, error });
  const options = () => plugin.drawOptions(null);

  async function make(typed: unknown, { source, notation, label, history = false, dice3d = false }: RollRequest): Promise<RollAnswer | Refused> {
    if (typeof typed !== 'string' || typed.trim() === '') return refuse(t('api.noFormula'));
    const wanted = notation === undefined ? null : markedNotation(notation);
    if (notation !== undefined && wanted === null) return refuse(t('api.noNotation', { name: String(notation) }));
    const path = source ?? plugin.activeSource();
    let text = plugin.activeText();
    if (source !== undefined) {
      const note = (await plugin.readNote('', source)) ?? '';
      text = () => note;
    }
    const table = readTableCode(`dice: ${typed.trim()}`, plugin.settings.notation);
    if (table) {
      const rows = await pickAlone(table, path, plugin.vaultHost(), Math.random, plugin.defaults(), typed.trim());
      if ('error' in rows) return refuse(rows.error);
      const data = tableData(typed.trim(), rows);
      if (history) plugin.logRows(data, path, label);
      return answerOf(data, options());
    }
    const split = splitFormula(typed.trim());
    if ('error' in split) return refuse(split.error);
    const reads = plugin.readsAs(split.formula, split.flag ?? wanted, text);
    const rolled = await plugin.rollWith(split.formula, reads, path, text);
    if ('error' in rolled) return refuse(rolled.error);
    const { outcome } = rolled;
    const coin = plugin.facesOf(split.formula, split.coin);
    const data = rollData(split.formula, outcome, plugin.coin(coin));
    await plugin.fly(dice3d ? plugin.thrownOf(outcome, reads, null, false, coin) : null, {}, () => {
      if (history) plugin.log(split.formula, outcome, reads, { label, source: path || undefined, coin: coin ?? undefined });
    });
    return answerOf(data, options());
  }

  return Object.freeze({
    roll: async (formula: string, request?: RollRequest) => {
      try {
        return await make(formula, request ?? {});
      } catch (e) {
        return refuse(reason(e));
      }
    },
    check: (formula: string) => {
      if (typeof formula !== 'string') return refuse(t('api.noFormula'));
      if (readTableCode(`dice: ${formula.trim()}`, plugin.settings.notation)) return { ok: true as const };
      const problem = formulaProblem(formula, plugin.settings.notation, plugin.names(plugin.activeText()).known, plugin.defaults());
      return problem === null ? { ok: true as const } : refuse(problem);
    },
    render: async (el: HTMLElement, code: string, { component, source = plugin.activeSource() }: { component: Component; source?: string }) => {
      const note = source === '' ? '' : ((await plugin.readNote('', source)) ?? '');
      plugin.notes.renderAlone(el, /^[dD]ice(?:[+-]|-mod)?:/.test(code) ? code : `dice: ${code}`, source, note, component);
    },
  });
}
