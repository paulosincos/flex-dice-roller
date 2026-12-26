/** The button of the settings that brings what Dice Roller and Dice Rolls have saved. */
import type FlexDiceRollerPlugin from '../main.ts';
import { importedDefaults, withImportedDefaults } from './defaults.ts';
import { t } from './i18n.ts';
import { formulasOf } from './other-plugins.ts';
import { say } from './ui.ts';

/** The folders of those plugins. A formula that both have comes from the last one. */
const FOLDERS = ['obsidian-dice-roller', 'dice-rolls'];

/** What a plugin has saved, or null when it is not there or cannot be read. */
async function savedBy(folder: string, { app: { vault } }: FlexDiceRollerPlugin): Promise<unknown> {
  try {
    return JSON.parse(await vault.adapter.read(`${vault.configDir}/plugins/${folder}/data.json`));
  } catch {
    return null;
  }
}

/** Brings the saved formulas and the count and faces of an omitted die, and tells what came. Was there anything? */
export async function bringSettings(plugin: FlexDiceRollerPlugin): Promise<boolean> {
  const files = await Promise.all(FOLDERS.map((folder) => savedBy(folder, plugin)));
  const formulas = formulasOf(files);
  const count = Object.keys(formulas).length;
  // A default that the person changed here stays.
  const { changed, defaultCount, defaultFaces } = withImportedDefaults(plugin.settings, importedDefaults(files));
  if (count > 0) {
    Object.assign(plugin.settings.formulas, formulas);
    await plugin.saveSettings();
    say(t('notice.imported', { count }));
  }
  if (changed) {
    await plugin.setDefaults(defaultCount, defaultFaces);
    say(t('notice.importedDefaults', { count: defaultCount, faces: defaultFaces }));
  }
  if (count === 0 && !changed) say(t('notice.noImport'));
  return count > 0 || changed;
}
