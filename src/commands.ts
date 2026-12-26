/** The commands of the plugin. Their ids are with the keys that people chose for them, so they never change. */
import { MarkdownView } from 'obsidian';
import type { Command, Editor } from 'obsidian';
import type FlexDiceRollerPlugin from '../main.ts';
import { RollModal } from './dialog.ts';
import { t } from './i18n.ts';
import type { Notes } from './notes.ts';
import { ReviewModal } from './review-modal.ts';
import { guard, penIcon, say } from './ui.ts';

type Does = Omit<Command, 'id' | 'name' | 'icon'>;

export function commandsOf(plugin: FlexDiceRollerPlugin): Command[] {
  const { workspace } = plugin.app;
  const command = (id: string, name: string, icon: string, does: Does): Command => ({ id, name, icon, ...does });
  /** With a note open to be written: it gets its editor and its path. */
  const inNote = (run: (editor: Editor, path: string) => void): Does => ({ editorCallback: (editor, { file }) => run(editor, file?.path ?? '') });
  /** On the roll where the cursor is, when there is one. */
  const here = (what: Parameters<Notes['atCursor']>[2]): Does => ({
    editorCheckCallback: (asking, editor, { file }) => plugin.notes.atCursor(editor, file?.path ?? '', what, asking),
  });
  /** On what `find` gives, when it gives something. */
  const on = <Found>(find: () => Found | null, run: (found: Found) => Promise<void>): Does => ({
    checkCallback: (asking) => {
      const found = find();
      if (found !== null && !asking) guard(run(found));
      return found !== null;
    },
  });
  const insertLast = (editor: Editor, path: string) => {
    const last = plugin.lastEntry();
    if (last) plugin.insertResult(editor, last, path);
    else say(t('notice.noLast'));
  };
  const lastForScreen = () => {
    const last = plugin.screen.there ? plugin.lastEntry(true) : null;
    return last?.roll ? last : null;
  };

  return [
    command('roll', t('command.roll'), 'dices', { callback: () => new RollModal(plugin, workspace.getActiveViewOfType(MarkdownView)?.editor ?? null).open() }),
    command('roll-last', t('command.rollLast'), 'rotate-ccw', { callback: () => guard(plugin.rollLast()) }),
    command('insert-last', t('command.insertLast'), 'clipboard-paste', inNote(insertLast)),
    command('open-history', t('command.openHistory'), 'history', { callback: () => guard(plugin.openHistory()) }),
    command('insert-roll', t('command.insertRoll'), 'dice-5', inNote((editor) => plugin.insertRoll(editor))),
    command('write-dice-mod', t('command.writeMod'), penIcon(), inNote((editor, path) => plugin.writeMods(editor, path))),
    command('roll-here', t('command.rollHere'), 'dices', here('roll')),
    command('details-here', t('command.detailsHere'), 'info', here('details')),
    command('roll-here-screen', t('command.rollHereScreen'), 'monitor', here('screen')),
    command('show-last-screen', t('command.showLast'), 'monitor', on(lastForScreen, (last) => plugin.showEntry(last))),
    command('reroll-note', t('command.rerollNote'), 'refresh-cw', on(() => workspace.getActiveFile(), (file) => plugin.rerollNote(file))),
    command('review-rolls', t('command.reviewRolls'), 'list-checks', { callback: () => new ReviewModal(plugin.app, (list) => plugin.reviewRolls(list)).open() }),
  ];
}
