/** The tab of the settings: one list says what is in it, and both screens of Obsidian are made from it. */
import { Platform, PluginSettingTab, Setting } from 'obsidian';
import type { SettingDefinitionItem } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { AskModal } from './ask-modal.ts';
import { ColorsModal } from './colors.ts';
import { wholeNumber } from './defaults.ts';
import { hexText } from './dice/color.ts';
import { colorIn } from './dice/paint.ts';
import { drawIcon } from './draw.ts';
import { FormulaModal } from './formulas.ts';
import type { SavedFormula } from './formulas.ts';
import { isPinned } from './history.ts';
import { docsUrl, t } from './i18n.ts';
import { bringSettings } from './import.ts';
import { formulaProblem, readNotation } from './notation.ts';
import { CLICK_OPTIONS, DEFAULT_SETTINGS, DICE_OPTIONS, LOOK_OPTIONS, NOTATION_OPTIONS, ROUNDING_OPTIONS, SCREEN_TIME, readScreenTime, templateNames } from './settings.ts';
import type { FlexDiceRollerSettings } from './settings.ts';
import { TemplateModal } from './template-modal.ts';
import type { OwnTemplate } from './templates.ts';
import { asksLess, guard, nameField } from './ui.ts';

/** The settings whose value has this type. */
type KeyOf<Value> = { [Key in keyof FlexDiceRollerSettings]: FlexDiceRollerSettings[Key] extends Value ? Key : never }[keyof FlexDiceRollerSettings];
type SwitchKey = Exclude<KeyOf<boolean>, 'showButton'>;
type ChoiceKey = 'notation' | 'template' | 'click' | 'look' | 'rounding';

/** The settings that are typed, where nobody remembers the original value. */
type NumberKey = 'historySize' | 'screenTime' | 'defaultCount' | 'defaultFaces';
type TypedKey = NumberKey | 'logFolder' | 'logName';

/** The rows that draw what is in them, by the name that they have in the texts. */
type OwnKey = 'docs' | 'templates' | 'showButton' | 'dice3d' | 'colors';

/** A row of the tab, with its name and its description from the texts. */
type Row = { key: SwitchKey } | { key: ChoiceKey; options: Record<string, string> } | { key: OwnKey | TypedKey; draw: (row: Setting) => void; words?: string[] };
type Part = { title: string | null; rows: Row[] };

const nameOf = (key: Row['key'] | 'import'): string => t(`setting.${key}.name`);
const aboutOf = (key: Row['key'] | 'import'): string => t(`setting.${key}.desc`, { date: '{date}' });

/** Which numbers each one takes, and what to say about any other. */
const NUMBERS: Record<NumberKey, { min: number; max?: number; ok: (n: number) => boolean; refused: string }> = {
  historySize: { min: 0, ok: (n) => Number.isInteger(n) && n >= 0, refused: t('setting.historySize.invalid') },
  screenTime: { min: SCREEN_TIME.least, max: SCREEN_TIME.most, ok: (n) => readScreenTime(n) !== null, refused: t('setting.screenTime.invalid') },
  defaultCount: { min: 1, ok: (n) => wholeNumber(n) !== null, refused: t('setting.default.invalid') },
  defaultFaces: { min: 1, ok: (n) => wholeNumber(n) !== null, refused: t('setting.default.invalid') },
};
const isNumber = (key: TypedKey): key is NumberKey => key in NUMBERS;

export class FlexDiceRollerSettingTab extends PluginSettingTab {
  private readonly plugin: FlexDiceRollerPlugin;
  /** Draws the tab again. Obsidian 1.13 makes the rows itself, and has an `update` that older versions do not know. */
  private again = (): void => (this as { update?: () => void }).update?.();

  constructor(plugin: FlexDiceRollerPlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  /** What is in the tab, in order. The saved formulas and the import come after it. */
  private parts(): Part[] {
    const typed = (key: TypedKey): Row => ({ key, draw: (row) => this.typedRow(row, key) });
    return [
      {
        title: null,
        rows: [
          { key: 'docs', draw: (row) => this.docsRow(row) },
          { key: 'notation', options: NOTATION_OPTIONS },
          { key: 'template', options: templateNames(this.plugin.settings) },
          { key: 'templates', draw: (row) => this.templatesRow(row) },
        ],
      },
      {
        title: t('setting.notes'),
        rows: [
          { key: 'click', options: CLICK_OPTIONS },
          { key: 'look', options: LOOK_OPTIONS },
          { key: 'showButton', draw: (row) => this.iconRow(row), words: [t('setting.iconColor')] },
          { key: 'showFormula' },
          { key: 'showRolls' },
          { key: 'rounding', options: ROUNDING_OPTIONS },
          { key: 'signed' },
        ],
      },
      { title: t('setting.dice'), rows: [{ key: 'dice3d', draw: (row) => this.diceRow(row) }, { key: 'markExploded' }, { key: 'colors', draw: (row) => this.colorsRow(row) }] },
      { title: t('setting.mod'), rows: [{ key: 'modFormula' }, { key: 'modRolls' }, { key: 'escapeMod' }] },
      { title: t('setting.diceroller'), rows: [typed('defaultCount'), typed('defaultFaces')] },
      { title: t('setting.history'), rows: [{ key: 'logNoteRolls' }, typed('historySize'), typed('logFolder'), typed('logName')] },
      { title: t('setting.integrations'), rows: [{ key: 'playerScreen' }, typed('screenTime'), { key: 'standIn' }] },
    ];
  }

  // ── Obsidian 1.13 and later ────────────────────────────────────────────

  /** The list as those versions read it: they draw it, and find each row in the search of the settings. */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const describe = (row: Row) => {
      const about = { name: nameOf(row.key), desc: aboutOf(row.key) };
      if ('draw' in row) return { ...about, aliases: row.words, render: row.draw };
      const kind = 'options' in row ? { type: 'dropdown' as const, options: row.options } : { type: 'toggle' as const };
      return { ...about, control: { ...kind, key: row.key, defaultValue: DEFAULT_SETTINGS[row.key] } } as SettingDefinitionItem;
    };
    const list = this.parts().flatMap(({ title, rows }): SettingDefinitionItem[] => {
      const items = rows.map(describe) as never[];
      return title === null ? items : [{ type: 'group', heading: title, items }];
    });
    const { plugin } = this;
    const saved = plugin.savedFormulas();
    return [
      ...list,
      {
        type: 'list',
        heading: t('setting.formulas'),
        emptyState: t('setting.formulasDesc'),
        items: saved.map((formula) => ({ name: formula.label, aliases: [formula.name, formula.formula], render: (row: Setting) => this.formulaRow(row, formula) })),
        addItem: { name: t('setting.addFormula'), action: () => this.editFormula({}) },
        onReorder: (from, to) => plugin.moveFormula(from, to),
        onDelete: (at) => this.deleteFormula(plugin.savedFormulas()[at]?.name),
      },
      { name: nameOf('import'), desc: aboutOf('import'), action: () => this.bring() },
    ];
  }

  getControlValue(key: string): unknown {
    return new Map<string, unknown>(Object.entries(this.plugin.settings)).get(key);
  }

  /** Saves a value, and does what it changes elsewhere. */
  async setControlValue(key: string, value: unknown): Promise<void> {
    const { plugin } = this;
    const { settings } = plugin;
    switch (key) {
      case 'notation':
        await plugin.setNotation(readNotation(value));
        // It reads the saved formulas too, and marks the ones that no longer work.
        this.again();
        return;
      case 'defaultCount':
      case 'defaultFaces': {
        const n = wholeNumber(value);
        if (n !== null) await plugin.setDefaults(key === 'defaultCount' ? n : settings.defaultCount, key === 'defaultFaces' ? n : settings.defaultFaces);
        return;
      }
      case 'screenTime':
        if (readScreenTime(value) === null) return;
    }
    Object.assign(settings, { [key]: value });
    if (key === 'playerScreen' || key === 'standIn') plugin.lookAround();
    // The button that edits it comes and goes.
    else if (key === 'template') this.again();
    // A shorter history loses its oldest rolls now.
    else if (key === 'historySize') await plugin.changeHistory((history) => history);
    await plugin.saveSettings();
  }

  // ── Before Obsidian 1.13 ───────────────────────────────────────────────

  /** Those versions ask the tab to draw itself. */
  display(): void {
    this.again = () => this.draw();
    this.draw();
  }

  private draw(): void {
    const { containerEl: el, plugin } = this;
    el.empty();
    const add = (name = '', about = '') => new Setting(el).setName(name).setDesc(about);
    // Whole, and not from `add`: up to 0.4.2, the linter of the directory breaks on a heading that starts with a call.
    const head = (name: string, about = '') => new Setting(el).setName(name).setDesc(about).setHeading();
    for (const { title, rows } of this.parts()) {
      if (title !== null) head(title);
      for (const row of rows) this.drawRow(add(nameOf(row.key), aboutOf(row.key)), row);
    }

    head(t('setting.formulas'), t('setting.formulasDesc'));
    const saved = plugin.savedFormulas();
    saved.forEach((formula, at) => {
      const row = add();
      this.formulaRow(row, formula);
      for (const [icon, tip, to] of [['arrow-up', t('setting.moveUp'), at - 1], ['arrow-down', t('setting.moveDown'), at + 1]] as const) {
        const move = () => {
          plugin.moveFormula(at, to);
          this.again();
        };
        row.addExtraButton((button) => button.setIcon(icon).setTooltip(tip).setDisabled(saved[to] === undefined).onClick(move));
      }
      row.addExtraButton((button) => button.setIcon('trash-2').setTooltip(t('saved.delete')).onClick(() => this.deleteFormula(formula.name)));
    });
    add().addButton((button) => button.setCta().setButtonText(t('setting.addFormula')).onClick(() => this.editFormula({})));
    add(nameOf('import'), aboutOf('import')).addButton((button) => button.setButtonText(t('setting.import.button')).onClick(() => this.bring()));
  }

  private drawRow(setting: Setting, row: Row): void {
    if ('draw' in row) {
      row.draw(setting);
      return;
    }
    const { settings } = this.plugin;
    const change = (value: unknown) => guard(this.setControlValue(row.key, value));
    if ('options' in row) setting.addDropdown((list) => list.addOptions(row.options).setValue(settings[row.key]).onChange(change));
    else setting.addToggle((toggle) => toggle.setValue(settings[row.key]).onChange(change));
  }

  // ── The rows that draw themselves ──────────────────────────────────────

  private docsRow(row: Setting): void {
    row.addButton((b) => b.setButtonText(t('setting.docs.button')).onClick(() => window.open(docsUrl())));
  }

  /** The way to the window of a template: the one in use, when it is of the person, or a new one. */
  private templatesRow(row: Setting): void {
    const { plugin } = this;
    const open = (old: OwnTemplate | null) => new TemplateModal(plugin, old, () => this.again()).open();
    const inUse = plugin.settings.templates.find(({ id }) => id === plugin.settings.template);
    if (inUse) row.addButton((b) => b.setButtonText(t('template.edit')).onClick(() => open(inUse)));
    row.addButton((b) => b.setButtonText(t('template.new')).onClick(() => open(null)));
  }

  /** The button that goes back to the original value. It is there only when the value is another one. */
  private resetButton(row: Setting, label: string, reset: () => void): (isOriginal: boolean) => void {
    let el: HTMLElement | null = null;
    row.addExtraButton((button) => {
      el = button.setIcon('rotate-ccw').setTooltip(label).onClick(reset).extraSettingsEl;
      el.addClass('flex-dice-roller-reset');
    });
    return (isOriginal) => el?.toggleClass('flex-dice-roller-hidden', isOriginal);
  }

  /** A setting that is typed, with the button for its original value. */
  private typedRow(row: Setting, key: TypedKey): void {
    const { plugin } = this;
    const original = DEFAULT_SETTINGS[key];
    const rule = isNumber(key) ? NUMBERS[key] : null;
    const showReset = this.resetButton(row, t('setting.reset', { value: original }), () => {
      save(original);
      // The button is gone, and the keyboard would go with it.
      field?.focus();
    });
    let field: HTMLInputElement | null = null;
    /** Shows what is saved. */
    const show = () => {
      if (field) field.value = String(plugin.settings[key]);
      refuse(null);
      showReset(plugin.settings[key] === original);
    };
    const refuse = (message: string | null) => {
      field?.toggleClass('flex-dice-roller-invalid', message !== null);
      field?.setAttr('aria-invalid', String(message !== null));
      // Obsidian 1.13 has a place for it.
      (row as { setErrorMessage?: (text: string | null) => void }).setErrorMessage?.(message);
    };
    const save = (value: string | number) => {
      const lost = key === 'historySize' ? plugin.history.filter((entry) => !isPinned(entry)).length - Number(value) : 0;
      const put = () => guard(this.setControlValue(key, value).then(show));
      if (lost > 0) new AskModal(this.app, { title: nameOf('historySize'), text: t('setting.historySize.ask', { count: lost }), yes: put, no: show }).open();
      else put();
    };
    row.addText((text) => {
      field = text.inputEl;
      nameField(row, field);
      if (!rule) {
        text.onChange((value) => {
          showReset(value === original);
          guard(this.setControlValue(key, value));
        });
        return;
      }
      field.type = 'number';
      field.min = String(rule.min);
      if (rule.max !== undefined) field.max = String(rule.max);
      const typed = (): number | null => (text.getValue().trim() !== '' && rule.ok(Number(text.getValue())) ? Number(text.getValue()) : null);
      field.addEventListener('input', () => refuse(typed() === null ? rule.refused : null));
      // Applied when the field is left or Enter is pressed: a number that is half typed would drop rolls, or forget the results of the notes.
      field.addEventListener('change', () => {
        const value = typed();
        if (value !== null && value !== plugin.settings[key]) save(value);
        else if (value !== null) show();
      });
    });
    show();
  }

  /** The icon of the rolls: is it there, and in which color? */
  private iconRow(row: Setting): void {
    const { plugin } = this;
    // The same for a phone, where the name and what is beside it stay in one line.
    row.setClass('mod-toggle');
    let picker: HTMLInputElement | null = null;
    const showReset = this.resetButton(row, t('setting.colors.useAutomatic'), () => {
      plugin.settings.iconColor = '';
      guard(plugin.saveSettings());
      show();
      picker?.focus();
    });
    const show = () => {
      const { showButton, iconColor } = plugin.settings;
      picker?.toggleClass('flex-dice-roller-hidden', !showButton);
      showReset(!showButton || iconColor === '');
      if (picker) picker.value = iconColor || this.automaticIcon(row.settingEl.doc);
    };
    row.addColorPicker((color) => {
      picker = row.controlEl.querySelector<HTMLInputElement>('input[type="color"]');
      // While it is dragged there is a color at every move, and it is saved once the picker is closed.
      color.onChange((value) => {
        plugin.settings.iconColor = value;
        showReset(false);
      });
    });
    const field = picker as HTMLInputElement | null;
    field?.setAttr('aria-label', t('setting.iconColor'));
    field?.addEventListener('change', () => guard(plugin.saveSettings()));
    row.addToggle((toggle) => {
      toggle.setValue(plugin.settings.showButton).onChange((value) => {
        guard(this.setControlValue('showButton', value));
        show();
      });
      const box = toggle.toggleEl.querySelector('input');
      if (box) nameField(row, box);
    });
    show();
  }

  /** The color that the icon has when nobody chose one, as the page shows it. */
  private automaticIcon(doc: Document): string {
    const probe = drawIcon(doc.body, 'dices', { iconColor: '', diceColor: this.plugin.settings.diceColor });
    const color = doc.defaultView?.getComputedStyle(probe).color ?? '';
    probe.remove();
    return hexText(colorIn(doc, color));
  }

  /** Where the 3D dice are thrown. When this device does not throw them, it says why, with a button that changes it. */
  private diceRow(row: Setting): void {
    const { plugin } = this;
    let field: HTMLSelectElement | null = null;
    let added: HTMLElement[] = [];
    const draw = () => {
      for (const el of added) el.remove();
      added = [];
      const tell = (text: string, act: string, run: () => void) => {
        added.push(row.descEl.createDiv({ cls: 'flex-dice-roller-stopped', text }));
        row.addButton((button) => {
          button.setButtonText(act).onClick(() => {
            run();
            draw();
            field?.focus();
          });
          // The choice stays at the end of the row.
          if (field) row.controlEl.insertBefore(button.buttonEl, field);
          added.push(button.buttonEl);
        });
      };
      // The settings can be in a window of their own, and the dice are thrown in the other one.
      if (asksLess(window) && this.throwsHere()) {
        if (plugin.throwsAnyway()) tell(t('setting.dice3d.moving'), t('setting.dice3d.quiet'), () => plugin.throwAnyway(false));
        else
          tell(t('setting.dice3d.still'), t('setting.dice3d.anyway'), () => {
            plugin.throwAnyway(true);
            if (plugin.diceStopped()) plugin.stopDice(false);
          });
      } else if (plugin.diceStopped()) tell(t('setting.dice3d.stopped'), t('setting.dice3d.again'), () => plugin.stopDice(false));
    };
    draw();
    row.addDropdown((d) => {
      field = d.selectEl;
      nameField(row, field);
      d.addOptions(DICE_OPTIONS).setValue(plugin.settings.dice3d).onChange((v) => {
        // Who turns them on here wants them here.
        if (v === 'on' && plugin.diceStopped()) plugin.stopDice(false);
        guard(this.setControlValue('dice3d', v));
        draw();
      });
    });
  }

  /** Does the choice of the settings throw the 3D dice on this device? */
  private throwsHere(): boolean {
    const { dice3d } = this.plugin.settings;
    return dice3d === 'on' || (dice3d === 'computer' && !Platform.isMobile);
  }

  /** The way to the window of the colors. */
  private colorsRow(row: Setting): void {
    row.addButton((b) => b.setButtonText(t('setting.colors.button')).onClick(() => new ColorsModal(this.plugin).open()));
  }

  /** A saved formula, to change it here or in its window. */
  private formulaRow(row: Setting, { name, label }: SavedFormula): void {
    const { plugin } = this;
    // A sync can bring other formulas after the tab was drawn.
    const now = () => plugin.savedFormulas().find((formula) => formula.name === name)?.formula ?? '';
    // Outside a note, only a saved formula has a name.
    const { known } = plugin.names(() => '');
    row.setName(label).setDesc(label === name ? '' : name);
    row.addText((field) => {
      const { inputEl } = field;
      nameField(row, inputEl);
      const works = (text: string): boolean => {
        const good = formulaProblem(text, plugin.settings.notation, known, plugin.defaults()) === null;
        inputEl.toggleClass('flex-dice-roller-invalid', !good);
        return good;
      };
      field.setValue(now()).onChange((text) => {
        if (works(text)) plugin.saveFormula({ name, label, formula: text.trim() }, name);
      });
      // One that was saved for another notation is marked from the start.
      works(now());
    });
    row.addExtraButton((button) => button.setIcon('pencil').setTooltip(t('saved.edit')).onClick(() => this.editFormula({ name, label, formula: now() })));
  }

  private editFormula(start: Partial<SavedFormula>): void {
    new FormulaModal(this.plugin, start, () => this.again()).open();
  }

  private deleteFormula(name: string | undefined): void {
    if (name !== undefined) this.plugin.deleteFormula(name, () => this.again());
  }

  private bring(): void {
    guard(bringSettings(this.plugin).then((found) => found && this.again()));
  }
}
