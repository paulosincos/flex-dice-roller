/** Did this vault have another plugin that rolls the same codes with another notation? */
import type { Vault } from 'obsidian';

/** The folder of each one, and its name. */
const OTHERS = [
  ['obsidian-dice-roller', 'Dice Roller'],
  ['dice-rolls', 'Dice Rolls'],
] as const;

/** The name of the first one that has a folder in the vault, turned on or not; null when there is none. */
export async function cameFrom({ adapter, configDir }: Pick<Vault, 'adapter' | 'configDir'>): Promise<string | null> {
  for (const [id, name] of OTHERS) if (await adapter.exists(`${configDir}/plugins/${id}`)) return name;
  return null;
}
