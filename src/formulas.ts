/** The dialog of a saved formula: a new one, one to change, or the one of the field or of a card. */
import { Modal, Setting } from 'obsidian';
import { isName } from 'diceglot';
import type FlexDiceRollerPlugin from '../main.ts';
import { t } from './i18n.ts';
import { suggestName } from './names.ts';
import { formulaProblem } from './notation.ts';
import { nameField } from './ui.ts';

/** A saved formula: `name` is the word used in other formulas, and `label` what its button says. */
export interface SavedFormula {
  name: string;
  label: string;
  formula: string;
}

export class FormulaModal extends Modal {
  private readonly plugin: FlexDiceRollerPlugin;
  private readonly start: Partial<SavedFormula>;
  private readonly done: () => void;

  /** With a `name` in `start`, it changes that formula. */
  constructor(plugin: FlexDiceRollerPlugin, start: Partial<SavedFormula>, done: () => void = () => undefined) {
    super(plugin.app);
    this.plugin = plugin;
    this.start = start;
    this.done = done;
  }

  onOpen() {
    const { contentEl, plugin, start } = this;
    const old = start.name;
    this.titleEl.setText(t(old === undefined ? 'setting.addFormula' : 'formula.editTitle'));
    const taken = (word: string) => word !== old && Object.keys(plugin.settings.formulas).includes(word);
    let label = start.label ?? '';
    let name = old ?? '';
    let formula = start.formula ?? '';
    /** The name follows the label until the person writes one. */
    let own = old !== undefined;
    const error = contentEl.createDiv({ cls: 'flex-dice-roller-status is-error', attr: { role: 'status' } });
    const save = () => {
      // A name that was saved when it could be one still works, and can stay: `F` was one.
      const problem = !isName(name) && name !== old ? t('formula.badName') : taken(name) ? t('formula.taken', { name }) : formulaProblem(formula, plugin.settings.notation, plugin.names(plugin.activeText()).known, plugin.defaults());
      if (problem !== null) {
        error.setText(problem);
        return;
      }
      plugin.saveFormula({ name, label: label === '' ? name : label, formula }, old);
      this.done();
      this.close();
    };
    contentEl.addEventListener('keydown', (e) => {
      // The Enter that accepts a word of Japanese, Korean or Chinese is of the keyboard.
      if (e.key !== 'Enter' || e.isComposing || (e.targetNode?.instanceOf(HTMLElement) && e.targetNode.tagName === 'BUTTON')) return;
      e.preventDefault();
      save();
    });

    let nameInput: HTMLInputElement | null = null;
    const labelRow = new Setting(contentEl)
      .setName(t('formula.label'))
      .setDesc(t('formula.labelDesc'))
      .addText((text) =>
        text.setValue(label).onChange((value) => {
          label = value.trim();
          if (own) return;
          name = label === '' ? '' : suggestName(label, taken);
          if (nameInput) nameInput.value = name;
        }),
      );
    const formulaRow = new Setting(contentEl)
      .setName(t('dialog.formula'))
      .setDesc(t('formula.formulaDesc'))
      .addText((text) => text.setValue(formula).onChange((value) => (formula = value.trim())));
    const nameRow = new Setting(contentEl)
      .setName(t('formula.name'))
      .setDesc(t('formula.nameDesc'))
      .addText((text) => {
        nameInput = text.inputEl;
        text.setValue(name).onChange((value) => {
          name = value.trim();
          own = name !== '';
        });
      });
    for (const row of [labelRow, formulaRow, nameRow]) nameField(row, row.controlEl.querySelector('input') ?? row.controlEl);
    new Setting(contentEl).addButton((button) => button.setButtonText(t('formula.save')).setCta().onClick(save));
  }

  onClose() {
    this.contentEl.empty();
  }
}
