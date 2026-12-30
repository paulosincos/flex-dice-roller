/** The window of a rule of the colors of the 3D dice: its name, its color and its conditions, which are chosen and not written. */
import { Modal, Setting } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { hexText } from './dice/color.ts';
import { themeColors } from './dice/paint.ts';
import { CHOICES, MOST, defaultRules, freshColor, isAutomatic, isComplete, ruleColor } from './dice/rules.ts';
import type { Condition, DieEvent, FACES, PLACES, Rule } from './dice/rules.ts';
import type { Modifier } from './dice/where.ts';
import { t } from './i18n.ts';
import { nameField } from './ui.ts';

type Face = (typeof FACES)[number];
type Place = (typeof PLACES)[number];

/** What a list calls a choice. */
function choiceText(what: Condition['what'], value: string): string {
  switch (what) {
    case 'face':
      return t(`rule.face.${value as Face}`);
    case 'place':
      return t(`rule.place.${value as Place}`);
    case 'modifier':
      return t(`rule.modifier.${value as Modifier}`);
    case 'event':
      return t(`rule.event.${value as DieEvent}`);
    case 'function':
      return `${value}()`;
    case 'die':
      return value === 'other' ? t('rule.die.other') : value;
    default:
      return value;
  }
}

/** How the part of a function is said: which one, or from where it is counted. */
const FROM = ['any', 'first', 'last', 'start', 'end'] as const;
type From = (typeof FROM)[number];

/** The number of the condition when one of these is chosen. An infinite one still has to be written. */
const STARTS: Readonly<Record<From, number | undefined>> = { any: undefined, first: 1, last: -1, start: Infinity, end: -Infinity };

function fromOf(number: number | undefined): From {
  if (number === undefined) return 'any';
  if (number === 1) return 'first';
  if (number === -1) return 'last';
  return number > 0 ? 'start' : 'end';
}

function partWords(name: string, number: number): string {
  const from = fromOf(number);
  if (from === 'first' || from === 'last') return t(`rule.say.${from}`, { name });
  return t(from === 'end' ? 'rule.say.fromEnd' : 'rule.say.part', { name, number: Math.abs(number) });
}

/** A condition in words. */
function words({ what, value, number }: Condition): string {
  if (what === 'face' && number !== undefined && (value === 'is' || value === 'atLeast' || value === 'atMost')) return t(`rule.say.${value}`, { number });
  if (what === 'function' && number !== undefined) return partWords(value, number);
  if (what === 'formula') return t('rule.say.formula', { name: value });
  return what === 'label' ? `[${value}]` : choiceText(what, value);
}

export const ruleWords = ({ when }: Pick<Rule, 'when'>): string => when.map(words).join(' + ');

/** The names of the rules that come with the plugin. */
const OWN_NAMES = { d2: 'setting.colors.coin', hunger: 'setting.colors.hunger', exploding: 'setting.colors.exploding', wild: 'setting.colors.wild' } as Readonly<Record<string, 'setting.colors.coin' | 'setting.colors.hunger' | 'setting.colors.exploding' | 'setting.colors.wild'>>;

/** What a rule is called: its name, the one it comes with, or its conditions. */
export function ruleName(rule: Rule): string {
  if (rule.name) return rule.name;
  const own = defaultRules().find(({ id }) => id === rule.id);
  if (own && ruleWords(own) === ruleWords(rule)) return t(OWN_NAMES[rule.id]);
  return ruleWords(rule);
}

/** Does this condition have a number? */
const hasNumber = ({ what, value }: Condition): boolean => what === 'function' || (what === 'face' && value !== 'highest' && value !== 'lowest');

export class RuleModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly old: Rule | null;
  /** Called with the rule to save, or with null to delete the old one. */
  private readonly done: (rule: Rule | null) => void;
  private when: Condition[];

  constructor(plugin: FlexDiceRollerPlugin, old: Rule | null, done: (rule: Rule | null) => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.old = old;
    this.done = done;
    this.when = old ? old.when.map((one) => ({ ...one })) : [{ what: 'die', value: 'd20' }];
  }

  onOpen(): void {
    const { contentEl, old, plugin } = this;
    const { settings } = plugin;
    this.titleEl.setText(t(old ? 'rule.edit' : 'rule.new'));
    contentEl.addClass('flex-dice-roller-colors');
    const theme = themeColors(contentEl.doc);
    let name = old?.name ?? '';
    let color = old ? old.color : hexText(freshColor(settings, theme));

    const nameRow = new Setting(contentEl).setName(t('rule.name')).setDesc(t('rule.nameDesc'));
    nameRow.addText((text) => {
      text.setValue(name).onChange((value) => (name = value.trim()));
      nameField(nameRow, text.inputEl);
    });

    const colorRow = new Setting(contentEl).setName(t('rule.color')).setClass('mod-toggle');
    const drawColor = () => {
      colorRow.controlEl.empty();
      if (old && isAutomatic(old)) {
        colorRow.setDesc(color === '' ? t('setting.colors.automatic') : '');
        colorRow.addExtraButton((button) => {
          button.setIcon('rotate-ccw').setTooltip(t('setting.colors.useAutomatic')).onClick(() => {
            color = '';
            drawColor();
            colorRow.controlEl.querySelector('input')?.focus();
          });
          button.setDisabled(color === '');
        });
      }
      const shown = color || hexText((old && ruleColor({ ...old, color: '' }, settings, theme)) ?? freshColor(settings, theme));
      colorRow.addColorPicker((picker) => picker.setValue(shown).onChange((value) => (color = value)));
      const field = colorRow.controlEl.querySelector('input');
      if (!field) return;
      nameField(colorRow, field);
      field.addEventListener('change', drawColor);
    };
    drawColor();

    new Setting(contentEl).setName(t('rule.when')).setDesc(t('rule.whenDesc')).setHeading();
    const list = contentEl.createDiv();
    const error = contentEl.createDiv({ cls: 'flex-dice-roller-status is-error', attr: { role: 'status' } });
    this.conditions(list, error);

    const save = () => {
      if (!this.when.every(isComplete)) {
        error.setText(t('rule.incomplete'));
        return;
      }
      this.done({ id: old?.id ?? `rule-${Date.now().toString(36)}`, name, color, when: this.when.map((one) => ({ ...one, value: one.value.trim() })) });
      this.close();
    };
    contentEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !e.targetNode?.instanceOf(HTMLInputElement) || e.targetNode.type === 'color') return;
      e.preventDefault();
      save();
    });
    const buttons = new Setting(contentEl);
    if (old)
      buttons.addButton((button) =>
        button.setButtonText(t('rule.delete')).onClick(() => {
          this.done(null);
          this.close();
        }),
      );
    buttons.addButton((button) => button.setButtonText(t('formula.save')).setCta().onClick(save));
  }

  /** Draws the conditions. `focus` is the condition that has the keyboard, `on` its first list or another field. */
  private conditions(list: HTMLElement, error: HTMLElement, focus = -1, on: 'what' | 'from' | 'number' = 'what'): void {
    const { when } = this;
    const draw = (at: number, field?: 'from' | 'number') => {
      error.setText('');
      this.conditions(list, error, at, field);
    };
    list.empty();
    when.forEach((condition, at) => {
      const { what, value } = condition;
      const row = new Setting(list).setName(t('rule.condition', { number: at + 1 })).setClass('flex-dice-roller-rule');
      const change = (next: Condition) => {
        when[at] = next;
        error.setText('');
      };
      row.addDropdown((field) => {
        for (const key of Object.keys(CHOICES) as Condition['what'][]) field.addOption(key, t(`rule.what.${key}`));
        field.setValue(what).onChange((next) => {
          const kind = next as Condition['what'];
          change({ what: kind, value: this.choices(kind)?.[0] ?? '' });
          draw(at);
        });
        nameField(row, field.selectEl);
        if (at === focus && on === 'what') field.selectEl.focus();
      });
      const choices = this.choices(what, value);
      if (choices)
        row.addDropdown((field) => {
          for (const one of choices) field.addOption(one, choiceText(what, one));
          field.setValue(value).onChange((next) => {
            const { number } = when[at];
            const changed: Condition = { what, value: next };
            const asks = hasNumber(changed);
            change(asks && number !== undefined ? { ...changed, number } : changed);
            // The number comes and goes with the choice.
            if (asks !== hasNumber(condition)) draw(at);
          });
          if (what === 'function') field.selectEl.addClass('flex-dice-roller-rule__function');
          field.selectEl.setAttr('aria-label', t('rule.value'));
        });
      else
        row.addText((field) => {
          field.setValue(value).onChange((next) => change({ what, value: next }));
          field.inputEl.setAttr('aria-label', t('rule.value'));
        });
      const from = what === 'function' ? fromOf(condition.number) : null;
      if (from)
        row.addDropdown((field) => {
          for (const one of FROM) field.addOption(one, t(`rule.from.${one}`));
          field.setValue(from).onChange((next) => {
            const number = STARTS[next as From];
            change({ what, value: when[at].value, ...(number === undefined ? {} : { number }) });
            draw(at, next === 'start' || next === 'end' ? 'number' : 'from');
          });
          field.selectEl.addClass('flex-dice-roller-rule__from');
          field.selectEl.setAttr('aria-label', t('rule.from'));
          if (at === focus && on === 'from') field.selectEl.focus();
        });
      if (from ? from === 'start' || from === 'end' : hasNumber(condition))
        row.addText((field) => {
          const { number } = condition;
          field.setValue(number !== undefined && Number.isInteger(number) ? String(from ? Math.abs(number) : number) : '').onChange((next) => {
            const { what: kind, value: now } = when[at];
            const written = next.trim() === '' ? NaN : Number(next);
            if (!from) change({ what: kind, value: now, ...(Number.isInteger(written) ? { number: written } : {}) });
            else change({ what: kind, value: now, number: (from === 'end' ? -1 : 1) * (Number.isInteger(written) && written > 0 ? written : Infinity) });
          });
          const label = t(from ? 'rule.part' : 'rule.number');
          field.inputEl.setAttrs({ type: 'number', step: '1', placeholder: '#', 'aria-label': label, title: label, ...(from ? { min: '1' } : {}) });
          if (at === focus && on === 'number') field.inputEl.focus();
        });
      row.addExtraButton((button) => {
        button.setIcon('trash-2').setTooltip(`${t('rule.remove')}: ${at + 1}`).onClick(() => {
          when.splice(at, 1);
          draw(Math.max(0, at - 1));
        });
        button.setDisabled(when.length === 1);
      });
    });
    new Setting(list).addButton((button) => {
      button.setButtonText(t('rule.add')).onClick(() => {
        when.push({ what: 'event', value: 'born' });
        draw(when.length - 1);
      });
      button.setDisabled(when.length >= MOST);
    });
  }

  /** The choices of a list, with the one that is there; null for what is written. */
  private choices(what: Condition['what'], now = ''): readonly string[] | null {
    if (what !== 'formula') return CHOICES[what];
    const names = this.plugin.savedFormulas().map(({ name }) => name);
    if (now !== '' && !names.includes(now)) names.push(now);
    return names.length > 0 ? names : null;
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
