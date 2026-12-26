/** Asks before something is deleted for good. */
import { Modal, Setting } from 'obsidian';
import type { App } from 'obsidian';
import { t } from './i18n.ts';

interface Question {
  title: string;
  text: string;
  /** Runs when the person says yes. */
  yes: () => void;
  /** Runs when the person cancels, or closes the window. */
  no?: () => void;
}

export class AskModal extends Modal {
  private readonly question: Question;
  private said = false;

  constructor(app: App, question: Question) {
    super(app);
    this.question = question;
  }

  onOpen(): void {
    const { title, text, yes } = this.question;
    this.titleEl.setText(title);
    this.contentEl.createEl('p', { text });
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText(t('view.cancel')).onClick(() => this.close()))
      .addButton((button) =>
        button
          .setButtonText(t('view.delete'))
          .setClass('mod-warning')
          .onClick(() => {
            this.said = true;
            yes();
            this.close();
          }),
      );
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.said) this.question.no?.();
  }
}
