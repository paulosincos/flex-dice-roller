# Commands and settings

## Commands

| Command | What it does |
| --- | --- |
| Roll dice… | Opens the [roller](tray.md#the-roller) in a dialog, which can also write the roll in the note, or only what it gave. |
| Open dice tray | Opens the dice tray, with the [roller](tray.md#the-roller) and the [history](history.md), in the right sidebar. |
| Roll the last formula again | Shows the result in a notice, so the dice tray can be closed. |
| Insert the last result | Writes the last roll where the cursor is, as `dice-mod:` does: `1d20+5 → [17]+5 → 22`. |
| Insert a roll in the note | Makes a `dice:` roll of the formula that is selected. With nothing selected, it writes `dice: 1d20` for you to change. With several lines selected, it goes after them. |
| Roll every dice-mod of this note and write the results | At once, each `dice-mod:` code of the note is rolled and gives its place to its result. One undo takes all of them back. |
| Roll the dice where the cursor is | Rolls that code, and shows its details. |
| Show the details of the roll where the cursor is | Shows them without rolling. |
| Roll the dice where the cursor is and show them on the second screen | Rolls that code, and your [players](second-screen.md) see it too. |
| Show the last roll on the second screen | Shows the last roll to your [players](second-screen.md), with nothing new rolled. |
| Roll all the dice of this note again | Rolls everything in the note, clicked before or not, except the results kept by `dice+:`. One undo takes all of it back. |
| Check dice rolls in this vault | Lists the rolls that need a look when you [come from Dice Roller or Dice Rolls](migration.md). It shows how many notes were read, and can be cancelled. |

A command can have a hotkey, in **Settings → Hotkeys**.

## Settings

They are in **Settings → Flex Dice Roller**. A [flag](flags.md) in a roll takes priority over the setting. Beside a number, a text or a color that you changed, a small arrow restores the default one.

| Setting | What it does |
| --- | --- |
| Documentation | Opens these pages in the browser. They are also in the **…** of the dice tray. |
| Dice notation | How formulas without a flag are read: see [the notations](notation.md#the-notations). Changing it changes how these formulas roll in every note. |
| Dice template | The buttons of the dice tray and of the roll dialog: see [templates](tray.md#templates). |
| Your templates | Make a template with the buttons you choose, or edit the one in use: see [a template of your own](tray.md#a-template-of-your-own). |

### Rolls in notes

| Setting | What it does | Flags |
| --- | --- | --- |
| When a roll is clicked | Rolls, or opens the details, everywhere or only on phones and tablets. The details have a button to roll. | |
| Look of the rolls | Filled, outline or text only: see [the look](look.md). | |
| Show the dice icon | The icon before each result. Beside the switch you choose its color, which starts as the one of the [3D dice](dice-3d.md#colors-of-the-3d-dice). | `\|dice`, `\|nodice` |
| Show the formula | The formula before the result, such as `2d6+3 → 10`. | `\|form`, `\|noform` |
| Show the dice rolled | The dice before the result, such as `[3, 4]+3 → 10`. | `\|rolls`, `\|norolls` |
| Rounding | Up to two decimals, the nearest whole number, always up or always down, for results that are not whole, such as `7/3`. | `\|round`, `\|ceil`, `\|floor`, `\|noround` |
| Show the plus sign | Shows +3 instead of 3. | `\|signed`, `\|nosigned` |

### 3D dice

| Setting | What it does |
| --- | --- |
| Throw 3D dice | On, off, or only on a computer: see [3D dice](dice-3d.md). On a device where they were too slow, or whose system is set to reduce motion, it says so, and a button throws them again. |
| Mark the dice that exploded | The tip of a [flame](dice-3d.md) rises from behind a die that exploded. |
| Dice colors | Opens the window of the [colors](dice-3d.md#colors-of-the-3d-dice). |

### Rolls that write the result in the note

These settings are for [`dice-mod:`](rolls.md#replacing-a-roll-with-its-result).

| Setting | What it does | Flags |
| --- | --- | --- |
| Write the formula | Writes `2d6+3 → 10` instead of `10`. | `\|form`, `\|noform` |
| Write the dice rolled | Writes `[3, 4]+3 → 10` instead of `10`. | `\|rolls`, `\|norolls` |
| Keep the brackets as text | The dice are written as `\[3, 4\]`, because Obsidian can mistake `[3, 4]` for a link. | |

### Dice Roller notation

| Setting | What it does |
| --- | --- |
| Default number of dice | How many dice to roll when the formula does not say it. With 2, `d6` rolls as `2d6`. |
| Default number of faces | How many faces a die has when the formula does not say it. With 20, `2d` rolls as `2d20`. |

### History

| Setting | What it does |
| --- | --- |
| Keep the rolls of the notes | A roll of a note goes to the [history](history.md) too. The ones of the dialog and of the dice tray always do. |
| Size of the history | Older rolls are deleted. Pinned ones are kept, and do not count toward the limit. If you choose a smaller number, the plugin asks before it deletes any roll. |
| Folder for the roll logs | While [**Write the rolls to a note**](history.md) is on, each session has a note in this folder, with its rolls. |
| Name of each roll log | The name of that note. `{date}` becomes the day the session started. |

### Integrations

Without the other plugin, these do nothing. One that fails three times in a row is turned off, and a notice tells you.

| Setting | What it does |
| --- | --- |
| Second screen (Player Screen) | Lets you send a roll to the window of your [players](second-screen.md). |
| Seconds on the second screen | How long a roll stays there after its dice stop, from 3 to 30. |
| In place of Dice Roller | [Initiative Tracker and Fantasy Statblocks](api.md#initiative-tracker-and-fantasy-statblocks) roll with this plugin when Dice Roller is not on. |

### Saved formulas

Here you add, change and delete the [saved formulas](rolls.md#names-and-saved-formulas), and **Import from Dice Roller or Dice Rolls** copies the ones of those plugins: see the [migration guide](migration.md).
