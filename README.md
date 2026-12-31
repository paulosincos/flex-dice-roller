# Flex Dice Roller

**English** · [Português (Brasil)](README.pt-BR.md) · [Español](README.es.md)

Dice for your Obsidian notes, made for the game you play. Put `dice:` and a formula in inline code, and a click rolls it.

```markdown
The ogre swings its club: `dice: 1d20+6` against your armor, and then `dice: 2d8+4`.
Ability scores: `dice: repeat(6, 4d6dl1)`
Savage Worlds: `dice: wild(1d8!, 1d6!)+2`
```

<img src="docs/images/roll.gif" width="732" alt="Two rolls in a note are clicked, one after the other. 3D dice cross the window, stop near each one, and its result shows.">

**[Read the docs](https://paulosincos.github.io/flex-dice-roller/)**, or the same pages [here in the repository](docs/getting-started.md). They are in English, Portuguese and Spanish.

- **[It knows your game.](#it-knows-your-game)** Advantage, the wild die, Hunger dice, Hope and Fear, bonus dice, narrative dice and dice pools have their own buttons.
- **[A roll can be fixed.](#a-roll-can-be-fixed)** Forgot a bonus, or one die too many? Fix only that, and the other dice stay as they are.
- **[3D dice with your colors](#3d-dice-with-your-colors)** cross the note, and can go to a second screen for your players.
- **[Your notes are the random tables.](#your-notes-are-the-random-tables)** Rows, items of a list, paragraphs, or notes with a tag, with no other plugin.
- **[It works where you play:](#it-works-where-you-play)** on a computer, a phone or a tablet, with no internet, in nine languages.
- **[You come from Dice Roller?](#coming-from-dice-roller)** Its notation is here too, and your saved formulas can be imported.

## What it does

### It knows your game

<img src="docs/images/panel.png" width="300" alt="The dice tray with the buttons of D&D: saved formulas, the field, advantage and disadvantage, the dice, and the cards of the history.">

The [dice tray](docs/tray.md) has the buttons of D&D, Savage Worlds, Call of Cthulhu, Vampire, Daggerheart, Fate, Genesys, Star Wars, games of 2d6 and games that count successes. You can also [make your own](docs/tray.md#a-template-of-your-own).

The rules are in the formulas as well: [exploding dice, rerolls, successes and groups](docs/notation.md#modifiers), [narrative dice](docs/notation.md#narrative-dice), `wild` for the wild die, `hunger` for the Hunger dice of Vampire, and `bonus` and `penalty` for the tens of a d100.

### A roll can be fixed

<img src="docs/images/edit.png" width="560" alt="The editor of 4d6+5: a line for each part, with its dice. One die was taken out and has a new one in its place, and the bonus is +6.">

[Edit a roll that was already made](docs/history.md#editing-a-roll): change the bonus, add a die, or roll only one of them again. The other dice stay as they fell, and the first roll stays in the history, marked as edited.

[The history](docs/history.md) keeps your rolls with their notes, in sessions, and can also be written to a note.

### 3D dice with your colors

<img src="docs/images/dice.png" width="732" alt="A note after a click on 4d6dl1+1d20. Five 3D dice are just below the roll, showing the faces of the result, and the lowest d6 is dimmed.">

[The dice](docs/dice-3d.md) stop on the result, near the roll. [Rules that you make](docs/dice-3d.md#colors-of-the-3d-dice) give them colors: the wild die, the fire damage, a natural 20. A die that exploded has a flame, and a `1d2` is [a coin](docs/dice-3d.md#the-coin) that can answer yes or no.

On a computer, you can send a roll to [the screen of your players](docs/second-screen.md), with big dice and never the formula. This needs the plugin TTRPG Tools - Player Screen.

### Your notes are the random tables

- `dice: [[Rumors]]` picks a row of a table or an item of a list, and `dice: 3d[[Loot]]` picks three.
- `dice: #npc|-` picks from one of the notes with a tag.
- `dice: 1d6+[[Weapons#Bonus|2]]` uses a table inside a formula.

A table can have a die with ranges, such as `1-3` and `4-6`. [Tables, lists and tags](docs/tables.md) explains it all.

### All the rolls of a character together

<img src="docs/images/block.png" width="464" alt="A block with the title Wolf and the button Roll all, and four rolls with their names, formulas and results: initiative, bite, bite damage and perception.">

[A `dice` block](docs/block.md) has one roll on each line, and a button that rolls them all.

### It works where you play

- **Phones and tablets:** tested on an iPhone, and on a phone and a tablet with Android. The dice tray can write the roll in the note, so you do not need to find the backtick on the keyboard.
- **No internet:** the plugin [sends nothing out of your vault](docs/help.md#does-it-send-anything-out-of-my-vault).
- **Accessible:** it works with the keyboard and with screen readers, and reduces motion when your system is set to do so.
- **Nine languages:** English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) and Русский.
- **Plain Markdown:** a note changes only when you ask, such as to [keep a result in it](docs/rolls.md#keeping-a-result-in-the-note).

### And also

- [Details of every die, undo, and advantage from the menu](docs/rolls.md#details-and-menu)
- [Saved formulas, and numbers from the properties of the note](docs/rolls.md#names-and-saved-formulas)
- [Labels, averages, rounding and other flags](docs/flags.md)
- [Many notations: Roll20, Foundry VTT, Dice Roller, RPG Dice Roller, and the bots Avrae and Rollem](docs/notation.md#the-notations)
- [Initiative Tracker and Fantasy Statblocks](docs/api.md#initiative-tracker-and-fantasy-statblocks), and [an API](docs/api.md) for Templater, DataviewJS and other plugins
- [Commands and settings](docs/settings.md), and [CSS variables for themes](docs/look.md)

## Install

In Obsidian, open **Settings → Community plugins → Browse**, look for [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller), install it and enable it. [First steps](docs/getting-started.md#install) has the other ways, such as a manual installation.

What you write in your notes [keeps working](docs/promise.md) in every 1.x.

## Your first roll

1. Type `` `dice: 1d20+5` `` in a note, with the backticks.
2. Click it. Another click rolls again.
3. Hover over the result, or touch and hold it, to see the dice and more actions.

For the buttons and the history, run the command **Open dice tray**.

## What to write in your game

| Game | For example |
| --- | --- |
| D&D, Pathfinder | `dice: 2d20kh1+5` is an advantage, and `dice: 4d6dl1` an ability score. |
| Savage Worlds | `dice: wild(1d8!, 1d6!)+2` is a test with the wild die. |
| Fate | `dice: 4dF+2` |
| Call of Cthulhu | `dice: 1d100`, or `dice: bonus(1)` with a bonus die. |
| Vampire (V5) | `dice: hunger(4d10>=6, 2d10>=6)` is a pool of six dice, two of them of Hunger. |
| Powered by the Apocalypse, Traveller | `dice: 2d6+1` |
| Daggerheart | `dice: 1d12[Hope]+1d12[Fear]+2` |
| Genesys, Star Wars | `dice: 2g1y2p` |
| Shadowrun, Year Zero and others that count successes | `dice: 12d6>=5` |

There is [more for each game](docs/games.md). Their names belong to their owners, and this plugin is not made or approved by them.

## Coming from Dice Roller

The plugin imports your saved formulas, and a command lists the rolls of the vault that give different results here. Add `|diceroller` to a roll, or choose that notation in the settings, and it rolls as before. The [migration guide](docs/migration.md) explains it step by step.

## What could come later

These are ideas for after 1.0, and not promises. There are [notes](IDEAS.md) on each one.

- **A session of rolls in the local network:** people at the same table share their rolls from their own devices, with everyone or in private.
- **Formulas in plain text,** with no backticks.
- **Ready looks for the 3D dice.**
- **Templates of the dice tray shared as text,** and functions of dice made by other plugins.

## Help

- **[Problems and questions](docs/help.md)** answers the most common ones.
- **Something is wrong?** [Tell me](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), in English or in Portuguese, with the formula and the device.
- **To help,** see [how to contribute](docs/contributing.md). The [roadmap](ROADMAP.md) says what was decided and what could come next, and the [changelog](CHANGELOG.md) what changed.

## Credits

Inspired by [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls), by Siulved54. The plugin is under the [MIT license](LICENSE). The notation follows the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), the Foundry VTT one follows its [public documentation](https://foundryvtt.com/article/dice/), the Avrae and Rollem ones follow the public documentation of [d20](https://d20.readthedocs.io/en/latest/start.html) and of [Rollem](https://rollem.rocks/docs/v1-syntax), and the Dice Roller notation is the one of [Dice Roller](https://github.com/javalent/dice-roller). The idea of the 3D dice came from [Dice Tray](https://github.com/WickedCreativeSystems/dice-tray), by Bananafest Destiny. The engine is [diceglot](https://github.com/paulosincos/diceglot), also MIT. The license of each engine is in the first lines of `main.js`.

This plugin is not made, endorsed or sponsored by Roll20, Foundry Gaming LLC, Dice Roller, RPG Dice Roller, Avrae, D&D Beyond, Wizards of the Coast or Rollem. Their names only tell which notation is accepted.
