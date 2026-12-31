/** The window with the colors of the 3D dice: the default one, the rules, which can change places, and a formula to try them. */
import { Modal, Setting } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { hexText } from './dice/color.ts';
import { themeColors } from './dice/paint.ts';
import { DICE, areDefault, baseColor, defaultRules, ruleColor, ruleOf } from './dice/rules.ts';
import type { Rule } from './dice/rules.ts';
import { symbolFaces } from './dice/symbols.ts';
import { thrownOf } from './dice/thrown.ts';
import type { Thrown } from './dice/thrown.ts';
import { drawStill } from './dice/tray.ts';
import { partsOf } from './engine.ts';
import { t } from './i18n.ts';
import { RuleModal, ruleName, ruleWords } from './rule-modal.ts';
import { after } from './tables.ts';
import { guard, nameField } from './ui.ts';

/** It has the dice that the rules of the plugin paint. */
const TRY = 'wild(1d8!, 1d6!)+hunger(1d10, 1d10)+2d6+1d2';
/** How long the field waits for more typing before it rolls, in milliseconds. */
const PAUSE = 300;

interface Row {
  name: string;
  desc: string;
  shown: string;
  save: (color: string) => void;
  /** Puts the buttons that come before the color. */
  buttons: (row: Setting) => void;
}

export class ColorsModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private list!: HTMLElement;
  private status!: HTMLElement;
  private canvas!: HTMLCanvasElement;
  /** The dice of the formula that is being tried. */
  private dice: Thrown[] | null = null;
  /** The number of the last try: the answer of one before it is late. */
  private tries = 0;
  private timer = 0;
  /** A color was chosen and not saved yet. */
  private unsaved = false;

  constructor(plugin: FlexDiceRollerPlugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText(t('setting.colors.name'));
    contentEl.addClass('flex-dice-roller-colors');
    contentEl.createEl('p', { cls: 'setting-item-description', text: t('setting.colors.hint') });
    this.list = contentEl.createDiv();
    this.trier(contentEl.createDiv({ cls: 'flex-dice-roller-colors__try' }));
    this.draw();
  }

  /** The list is drawn again after a change: a color that nobody chose follows the others. The keyboard stays in the first of `focus`, a button or the field of a row, that can be used now. */
  private draw(...focus: string[]): void {
    const { contentEl, list, plugin } = this;
    const { settings } = plugin;
    const { scrollTop } = contentEl;
    list.empty();
    const theme = themeColors(contentEl.doc);
    const common = t('setting.colors.common');
    const base = hexText(baseColor(settings, theme));
    this.row({
      name: common,
      desc: '',
      shown: base,
      save: (color) => (plugin.settings.diceColor = color),
      buttons: (row) => {
        row.addExtraButton((button) => {
          button.setIcon('rotate-ccw').setTooltip(t('setting.diceColor.reset')).onClick(() => {
            plugin.settings.diceColor = '';
            this.changed(common);
          });
          button.setDisabled(settings.diceColor === '');
        });
      },
    });
    settings.diceRules.forEach((rule, at) => {
      const { id } = rule;
      const name = ruleName(rule);
      const now = ruleColor(rule, settings, theme);
      const up = `${t('setting.moveUp')}: ${name}`;
      const down = `${t('setting.moveDown')}: ${name}`;
      this.row({
        name,
        desc: [rule.name === '' ? '' : ruleWords(rule), rule.color === '' ? t('setting.colors.automatic') : ''].filter(Boolean).join(' · '),
        shown: now ? hexText(now) : base,
        // Read again: a sync may have brought other settings since this was drawn.
        save: (color) => (plugin.settings.diceRules = plugin.settings.diceRules.map((one) => (one.id === id ? { ...one, color } : one))),
        buttons: (row) => {
          row.addExtraButton((button) => button.setIcon('arrow-up').setTooltip(up).setDisabled(at === 0).onClick(() => this.move(id, -1, up, down)));
          row.addExtraButton((button) => button.setIcon('arrow-down').setTooltip(down).setDisabled(at === settings.diceRules.length - 1).onClick(() => this.move(id, 1, down, up)));
          row.addExtraButton((button) => button.setIcon('pencil').setTooltip(`${t('rule.edit')}: ${name}`).onClick(() => this.edit(rule)));
        },
      });
    });
    const [add, resetAll] = [t('rule.new'), t('setting.colors.resetAll')];
    new Setting(list)
      .addButton((button) => {
        button.setButtonText(add).onClick(() => this.edit(null));
        button.buttonEl.setAttr('data-row', add);
      })
      .addButton((button) => {
        button.setButtonText(resetAll).onClick(() => this.reset());
        button.buttonEl.setAttr('data-row', resetAll);
        button.setDisabled(settings.diceColor === '' && areDefault(settings.diceRules));
      });
    contentEl.scrollTop = scrollTop;
    const all = Array.from(list.querySelectorAll<HTMLElement>('[data-row], [aria-label]')).filter((el) => !el.hasClass('is-disabled'));
    const field = focus.map((name) => all.find((el) => (el.getAttribute('data-row') ?? el.getAttribute('aria-label')) === name)).find(Boolean);
    field?.focus({ preventScroll: true });
    this.paint();
  }

  private row({ name, desc, shown, save, buttons }: Row): void {
    // With this class of Obsidian, a phone keeps the name and the buttons in one line.
    const row = new Setting(this.list).setName(name).setClass('mod-toggle');
    if (desc) row.setDesc(desc);
    buttons(row);
    row.addColorPicker((picker) =>
      picker.setValue(shown).onChange((value) => {
        save(value);
        this.unsaved = true;
        this.paint();
      }),
    );
    const field = row.controlEl.querySelector('input');
    if (!field) return;
    nameField(row, field);
    field.setAttr('data-row', name);
    // The picker of the system is closed by then.
    field.addEventListener('change', () => {
      this.save();
      this.draw(name);
    });
  }

  /** Once the picker is closed: while a color is dragged in it, there is one at every move. */
  private save(): void {
    if (!this.unsaved) return;
    this.unsaved = false;
    guard(this.plugin.saveSettings());
  }

  private move(id: string, by: number, ...focus: string[]): void {
    const { settings } = this.plugin;
    const rules = [...settings.diceRules];
    const at = rules.findIndex((one) => one.id === id);
    if (at >= 0) rules.splice(Math.max(0, at + by), 0, ...rules.splice(at, 1));
    settings.diceRules = rules;
    this.changed(...focus);
  }

  /** Opens a rule, or a new one, which goes to the end of the list: it wins over the others. */
  private edit(old: Rule | null): void {
    const { plugin } = this;
    new RuleModal(plugin, old, (rule) => {
      const { settings } = plugin;
      const rules = settings.diceRules;
      if (rule) {
        settings.diceRules = rules.some(({ id }) => id === rule.id) ? rules.map((one) => (one.id === rule.id ? rule : one)) : [...rules, rule];
        this.changed(`${t('rule.edit')}: ${ruleName(rule)}`);
        return;
      }
      if (!old) return;
      const at = rules.findIndex(({ id }) => id === old.id);
      settings.diceRules = rules.filter(({ id }) => id !== old.id);
      this.changed(t('rule.new'));
      plugin.takeBack(t('notice.ruleDeleted', { name: ruleName(old) }), () => {
        const { diceColor, diceRules } = plugin.settings;
        if (at < 0 || diceRules.some(({ id }) => id === old.id)) return false;
        this.put(diceColor, [...diceRules.slice(0, at), old, ...diceRules.slice(at)]);
        return true;
      });
    }).open();
  }

  /** The default color and the rules go back to the start, and a notice brings them back. */
  private reset(): void {
    const { plugin } = this;
    const { diceColor, diceRules } = plugin.settings;
    this.put('', defaultRules());
    plugin.takeBack(t('notice.colorsReset'), () => {
      this.put(diceColor, diceRules);
      return true;
    });
  }

  private put(color: string, rules: Rule[]): void {
    const { plugin } = this;
    plugin.settings.diceColor = color;
    plugin.settings.diceRules = rules;
    guard(plugin.saveSettings());
    // The notice stays after the window is closed.
    if (this.list.isConnected) this.draw(t('setting.colors.common'));
  }

  private changed(...focus: string[]): void {
    guard(this.plugin.saveSettings());
    this.draw(...focus);
  }

  // ── A formula to try ───────────────────────────────────────────────────

  private trier(el: HTMLElement): void {
    let formula = TRY;
    const roll = () => {
      window.clearTimeout(this.timer);
      this.roll(formula);
    };
    const row = new Setting(el).setName(t('rule.try')).setDesc(t('rule.tryDesc'));
    row.addText((text) => {
      text.setValue(formula).onChange((value) => {
        formula = value;
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(roll, PAUSE);
      });
      nameField(row, text.inputEl);
      text.inputEl.setAttrs({ autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
      text.inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) roll();
      });
    });
    row.addExtraButton((button) => button.setIcon('dices').setTooltip(t('view.again')).onClick(roll));
    this.status = el.createDiv({ cls: 'flex-dice-roller-status', attr: { role: 'status' } });
    this.canvas = el.createEl('canvas', { cls: 'flex-dice-roller-colors__dice', attr: { role: 'img' } });
    roll();
  }

  /** Rolls the formula only to see its dice. */
  private roll(formula: string): void {
    const { plugin, status } = this;
    const own = ++this.tries;
    const show = (dice: Thrown[] | null, message = '', isError = false) => {
      if (own !== this.tries) return;
      this.dice = dice;
      status.setText(message);
      status.toggleClass('is-error', isError);
      this.paint();
    };
    if (formula.trim() === '') {
      show(null);
      return;
    }
    guard(
      after(plugin.rollTyped(formula, plugin.activeSource()), (rolled) => {
        if ('error' in rolled) {
          show(null, rolled.error, true);
          return;
        }
        const dice = thrownOf(rolled.outcome, partsOf(rolled.outcome, rolled.notation, plugin.defaults()), symbolFaces, null, plugin.coin(rolled.coin));
        show(dice, dice ? '' : t('rule.noDice'));
      }),
    );
  }

  private paint(): void {
    const { canvas, dice, plugin } = this;
    canvas.toggleClass('is-empty', !dice);
    if (!dice) return;
    drawStill(canvas, dice, plugin.diceLook(), canvas.parentElement?.clientWidth || 300);
    const said = dice.flatMap(({ facts, joined }) => {
      // The second die of a d100 is the same number.
      if (joined && facts.die === 'd100') return [];
      const rule = ruleOf(facts, plugin.settings);
      const isNumber = (DICE as readonly string[]).includes(facts.die);
      return [`${facts.die === 'other' ? t('rule.die.other') : facts.die}${isNumber ? ` ${facts.face}` : ''}${rule ? ` (${ruleName(rule)})` : ''}`];
    });
    canvas.setAttr('aria-label', said.join(', '));
  }

  onClose(): void {
    this.save();
    window.clearTimeout(this.timer);
    this.tries++;
    this.contentEl.empty();
  }
}
