/** The windows of a template of a person: its name, its buttons, which can change places, and a tray to try them; and the one of a button. */
import { Menu, Modal, Setting } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { t } from './i18n.ts';
import { formulaProblem } from './notation.ts';
import { Roller, readyName, templateWords } from './roller.ts';
import { templateNames } from './settings.ts';
import { DEFAULT_TEMPLATE, GAME_IDS, MOST_BUTTONS, READY_IDS, definitionOf, isExplosion, withExplosion } from './templates.ts';
import type { Definition, OwnButton, OwnTemplate, TextButton } from './templates.ts';
import { guard, nameField } from './ui.ts';

/** What a button is called in the list. */
const buttonName = (button: OwnButton): string => ('ready' in button ? readyName(button.ready) : button.text || button.write);

/** A field for a formula: a phone does not correct what is typed in it. */
const PLAIN = { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' };

/** Where a window says what is wrong, until something is changed. */
function errorLine(el: HTMLElement): HTMLElement {
  const error = el.createDiv({ cls: 'flex-dice-roller-status is-error', attr: { role: 'status' } });
  el.addEventListener('input', () => error.empty());
  return error;
}

/** Enter saves, as in the other windows. */
function saveOnEnter(el: HTMLElement, save: () => void): void {
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.targetNode?.instanceOf(HTMLInputElement) || e.targetNode.hasClass('flex-dice-roller-input')) return;
    e.preventDefault();
    save();
  });
}

export class TemplateModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly old: OwnTemplate | null;
  private readonly done: () => void;
  private name: string;
  private set = true;
  /** The button of the explosion, which has a place of its own in the tray. */
  private explosion = false;
  /** The ones that can change places. */
  private buttons: OwnButton[] = [];
  private preview: Roller | null = null;
  private list!: HTMLElement;

  /** With no `old`, a new one. `done` is called when the templates changed. */
  constructor(plugin: FlexDiceRollerPlugin, old: OwnTemplate | null, done: () => void = () => undefined) {
    super(plugin.app);
    this.plugin = plugin;
    this.old = old;
    this.done = done;
    this.name = old?.name ?? '';
    this.take(old ?? this.startOf(plugin.settings.template));
  }

  /** The buttons of a template that is there. */
  private startOf(id: string): Definition {
    const { templates, notation } = this.plugin.settings;
    return templates.find((one) => one.id === id) ?? definitionOf(GAME_IDS.find((one) => one === id) ?? DEFAULT_TEMPLATE, templateWords(), notation);
  }

  private take({ set, buttons }: Definition): void {
    this.set = set;
    this.explosion = buttons.some(isExplosion);
    this.buttons = buttons.filter((button) => !isExplosion(button));
  }

  /** What the window has now. */
  private made(): Definition {
    return { set: this.set, buttons: withExplosion(this.buttons, this.explosion) };
  }

  onOpen(): void {
    const { contentEl, old, plugin } = this;
    this.titleEl.setText(t(old ? 'template.edit' : 'template.new'));
    contentEl.addClass('flex-dice-roller-colors', 'flex-dice-roller-template');
    const tray = contentEl.createDiv({ cls: 'flex-dice-roller-template__try', attr: { role: 'group', 'aria-label': t('template.preview') } });
    this.preview = new Roller(plugin, tray, { formula: '', roll: () => undefined, preview: () => this.made() });

    const nameRow = new Setting(contentEl).setName(t('rule.name'));
    nameRow.addText((text) => {
      text.setValue(this.name).onChange((value) => (this.name = value.trim()));
      nameField(nameRow, text.inputEl);
    });
    const setRow = new Setting(contentEl).setName(t('template.set')).setDesc(t('template.setDesc')).setClass('mod-toggle');
    const explosionRow = new Setting(contentEl).setName(t('template.explosion')).setDesc(t('template.explosionDesc')).setClass('mod-toggle');
    const drawSwitches = () => {
      for (const [row, what] of [[setRow, 'set'], [explosionRow, 'explosion']] as const) {
        row.controlEl.empty();
        row.addToggle((toggle) => {
          toggle.setValue(this[what]).onChange((value) => {
            this[what] = value;
            this.preview?.refresh();
          });
          nameField(row, toggle.toggleEl);
        });
      }
    };
    if (!old) {
      const startRow = new Setting(contentEl).setName(t('template.start')).setDesc(t('template.startDesc'));
      startRow.addDropdown((field) => {
        field.addOptions(templateNames(plugin.settings)).setValue(plugin.settings.template).onChange((id) => {
          this.take(this.startOf(id));
          drawSwitches();
          this.draw();
        });
        nameField(startRow, field.selectEl);
      });
      contentEl.insertBefore(startRow.settingEl, setRow.settingEl);
    }
    drawSwitches();
    new Setting(contentEl).setName(t('template.buttons')).setHeading();
    this.list = contentEl.createDiv();
    this.draw();

    const error = errorLine(contentEl);
    const save = () => {
      if (this.name === '') {
        error.setText(t('template.noName'));
        nameRow.controlEl.querySelector('input')?.focus();
        return;
      }
      this.save();
      this.close();
    };
    saveOnEnter(contentEl, save);
    const last = new Setting(contentEl);
    if (old)
      last.addButton((button) =>
        button.setButtonText(t('template.delete')).onClick(() => {
          this.remove(old);
          this.close();
        }),
      );
    last.addButton((button) => button.setButtonText(t('formula.save')).setCta().onClick(save));
  }

  /** Draws the list again, and the tray. The keyboard goes to the first of `focus` that can be used. */
  private draw(...focus: string[]): void {
    const { buttons, contentEl, list, plugin } = this;
    const { scrollTop } = contentEl;
    const { known } = plugin.names(() => '');
    list.empty();
    buttons.forEach((button, at) => {
      const name = buttonName(button);
      const row = new Setting(list).setName(name).setClass('mod-toggle');
      if (!('ready' in button)) row.setDesc([button.write, button.first ? t('template.toggle') : ''].filter(Boolean).join(' · '));
      if (!('ready' in button) && problemOf(button.write, plugin, known) !== null) row.descEl.addClass('flex-dice-roller-invalid');
      // Two buttons may have the same name.
      const label = (text: string, place = at) => `${text}: ${name}, ${place + 1}`;
      const move = (icon: string, text: string, by: 1 | -1) =>
        row.addExtraButton((extra) =>
          extra.setIcon(icon).setTooltip(label(text)).setDisabled(at + by < 0 || at + by >= buttons.length).onClick(() => {
            buttons.splice(at + by, 0, ...buttons.splice(at, 1));
            this.draw(label(text, at + by), label(t('setting.moveUp'), at + by), label(t('setting.moveDown'), at + by));
          }),
        );
      move('arrow-up', t('setting.moveUp'), -1);
      move('arrow-down', t('setting.moveDown'), 1);
      if (!('ready' in button))
        row.addExtraButton((extra) =>
          extra.setIcon('pencil').setTooltip(label(t('template.editButton'))).onClick(() =>
            new ButtonModal(plugin, button, (made) => {
              buttons[at] = made;
              this.draw(`${t('template.editButton')}: ${buttonName(made)}, ${at + 1}`);
            }).open(),
          ),
        );
      row.addExtraButton((extra) =>
        extra.setIcon('trash-2').setTooltip(label(t('template.remove'))).onClick(() => {
          buttons.splice(at, 1);
          this.draw(t('template.add'));
        }),
      );
    });
    const add = (button: OwnButton, ...next: string[]) => {
      buttons.push(button);
      this.draw(...next);
    };
    const [addText, addReady] = [t('template.add'), t('template.addReady')];
    const left = READY_IDS.filter((id) => id !== 'explosion' && !buttons.some((button) => 'ready' in button && button.ready === id));
    new Setting(list)
      .addButton((button) => {
        button.setButtonText(addText).setDisabled(buttons.length >= MOST_BUTTONS).onClick(() => new ButtonModal(plugin, null, (made) => add(made, addText)).open());
        button.buttonEl.setAttr('aria-label', addText);
      })
      .addButton((button) => {
        button.setButtonText(addReady).setDisabled(left.length === 0 || buttons.length >= MOST_BUTTONS).onClick(() => {
          const menu = new Menu();
          for (const id of left) menu.addItem((item) => item.setTitle(readyName(id)).onClick(() => add({ ready: id }, addReady)));
          const box = button.buttonEl.getBoundingClientRect();
          menu.showAtPosition({ x: box.left, y: box.bottom }, button.buttonEl.doc);
        });
        button.buttonEl.setAttr('aria-label', addReady);
      });
    contentEl.scrollTop = scrollTop;
    const all = Array.from(list.querySelectorAll<HTMLElement>('[aria-label]')).filter((el) => !el.hasClass('is-disabled'));
    focus.map((name) => all.find((el) => el.getAttribute('aria-label') === name)).find(Boolean)?.focus({ preventScroll: true });
    this.preview?.refresh();
  }

  /** The template goes to the settings, and is the one in use. */
  private save(): void {
    const { settings } = this.plugin;
    const { name, old } = this;
    const made: OwnTemplate = { id: old?.id ?? `own-${Date.now().toString(36)}`, name, ...this.made() };
    // Read again: a sync may have brought other settings since this was opened.
    settings.templates = settings.templates.some(({ id }) => id === made.id) ? settings.templates.map((one) => (one.id === made.id ? made : one)) : [...settings.templates, made];
    settings.template = made.id;
    guard(this.plugin.saveSettings());
    this.done();
  }

  private remove(old: OwnTemplate): void {
    const { plugin, done } = this;
    const { settings } = plugin;
    const at = settings.templates.findIndex(({ id }) => id === old.id);
    if (at < 0) return;
    const inUse = settings.template === old.id;
    settings.templates = settings.templates.filter(({ id }) => id !== old.id);
    if (inUse) settings.template = DEFAULT_TEMPLATE;
    guard(plugin.saveSettings());
    done();
    plugin.takeBack(t('notice.templateDeleted', { name: old.name }), () => {
      const now = plugin.settings;
      if (now.templates.some(({ id }) => id === old.id)) return false;
      now.templates = [...now.templates.slice(0, at), old, ...now.templates.slice(at)];
      // Another one may have been chosen meanwhile.
      if (inUse && now.template === DEFAULT_TEMPLATE) now.template = old.id;
      guard(plugin.saveSettings());
      done();
      return true;
    });
  }

  onClose(): void {
    this.preview?.close();
    this.contentEl.empty();
  }
}

/** What is wrong with what a button writes. It can start with a sign, which says how it goes in the formula. */
const problemOf = (write: string, plugin: FlexDiceRollerPlugin, known: (name: string) => boolean): string | null => formulaProblem(write.trim().replace(/^[+-]\s*/, ''), plugin.settings.notation, known, plugin.defaults());

class ButtonModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly old: TextButton | null;
  private readonly done: (button: TextButton) => void;

  constructor(plugin: FlexDiceRollerPlugin, old: TextButton | null, done: (button: TextButton) => void) {
    super(plugin.app);
    this.plugin = plugin;
    this.old = old;
    this.done = done;
  }

  onOpen(): void {
    const { contentEl, old, plugin } = this;
    this.titleEl.setText(t(old ? 'template.editButton' : 'template.add'));
    contentEl.addClass('flex-dice-roller-colors');
    const { known } = plugin.names(plugin.activeText());
    let write = old?.write ?? '';
    let text = old?.text ?? '';
    let first = old?.first === true;
    const writeRow = new Setting(contentEl).setName(t('template.write')).setDesc(t('template.writeDesc'));
    writeRow.addText((field) => {
      field.setValue(write).setPlaceholder('1d8+2').onChange((value) => (write = value.trim()));
      field.inputEl.setAttrs(PLAIN);
      nameField(writeRow, field.inputEl);
    });
    const textRow = new Setting(contentEl).setName(t('template.text')).setDesc(t('template.textDesc'));
    textRow.addText((field) => {
      field.setValue(text).onChange((value) => (text = value.trim()));
      nameField(textRow, field.inputEl);
    });
    const choice = contentEl.createEl('fieldset', { cls: 'flex-dice-roller-choice' });
    choice.createEl('legend', { text: t('template.click') });
    for (const [value, name, desc] of [[false, 'template.always', 'template.alwaysDesc'], [true, 'template.toggle', 'template.toggleDesc']] as const) {
      const label = choice.createEl('label');
      const radio = label.createEl('input', { type: 'radio', attr: { name: 'flex-dice-roller-click' } });
      radio.checked = first === value;
      radio.addEventListener('change', () => (first = value));
      const text = label.createDiv();
      text.createDiv({ text: t(name), cls: 'setting-item-name' });
      text.createDiv({ text: t(desc), cls: 'setting-item-description' });
    }
    const error = errorLine(contentEl);
    const save = () => {
      const problem = problemOf(write, plugin, known);
      if (problem !== null) {
        error.setText(problem);
        return;
      }
      this.done({ text, write, ...(first ? { first } : {}) });
      this.close();
    };
    saveOnEnter(contentEl, save);
    new Setting(contentEl).addButton((button) => button.setButtonText(t('formula.save')).setCta().onClick(save));
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
