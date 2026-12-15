# Flex Dice Roller

Roll dice right inside your notes. Write a formula in inline code that starts with `dice:` and it turns into its result. Click the result to roll again.

```markdown
The goblin attacks: `dice: 1d20+4` to hit, `dice: 1d6+2` slashing damage.
Ability scores: `dice: repeat(6, 4d6dl1)`
Advantage on a skill check: `dice: 2d20kh1+5`
Savage Worlds: `dice: wild(1d8!, 1d6!)+2`
```

It works in Live Preview and in Reading view, on desktop and on mobile. Hover over a result to see the formula and every die rolled. Put the cursor inside a roll to edit its formula. A roll keeps its result while you edit around it; it changes only when you click it.

A result is **green** when a die that counts shows its highest face, **red** when one shows its lowest face, and **blue** when both happen. For example, a natural 20 on a d20 is green.

> **Work in progress.** Flex Dice Roller is not in the Obsidian community plugin directory, and the new notation has been checked by hand only in Obsidian for Windows, not on a phone or tablet yet. Automated tests cover it too.

**Interface languages:** English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) and Русский, following Obsidian's language setting.

## Contents

- [Rolls in notes](#rolls-in-notes)
- [Flags](#flags)
- [Writing a result into the note](#writing-a-result-into-the-note)
- [Tables](#tables)
- [Names and saved formulas](#names-and-saved-formulas)
- [Roll dialog and history](#roll-dialog-and-history)
- [Commands](#commands)
- [Settings](#settings)
- [Dice notation](#dice-notation)
- [Savage Worlds](#savage-worlds)
- [Legacy mode and the two engine flags](#legacy-mode-and-the-two-engine-flags)
- [Coming from Dice Roller or Dice Rolls](#coming-from-dice-roller-or-dice-rolls)
- [Credits](#credits)

## Rolls in notes

A roll is inline code that starts with `dice:`. Copy any of these into a note:

| You write | You get |
| --- | --- |
| `dice: 1d20+5` | One twenty-sided die plus 5. |
| `dice: 4d6dl1` | Four six-sided dice, dropping the lowest. |
| `dice: 2d20kh1` | Two d20, keeping the highest (advantage). |
| `dice: 2d20kl1` | Two d20, keeping the lowest (disadvantage). |
| `dice: 5d10>7` | Five d10, counting the dice that show 7 or more. |
| `dice: 1d20+5 Initiative` | A roll with a comment after it. The comment does not change the result. |
| `dice: repeat(6, 4d6dl1)` | Six ability scores at once, such as `9, 15, 6, 11, 18, 9`. |
| `dice: each({1d20+5[Attack], 2d6+3[Damage]})` | An attack and its damage, such as `Attack: 13, Damage: 10`. |

The notation is explained in [Dice notation](#dice-notation).

A formula that cannot be rolled stays visible, underlined, with the reason in its tooltip.

## Flags

Add flags after the formula with `|`, such as `dice: 1d20+5|signed|nodice`.

| Flag | What it does |
| --- | --- |
| `\|nodice`, `\|dice` | Hides or shows the dice button. |
| `\|form`, `\|noform` | Shows the formula and the dice with the result, or the total alone. |
| `\|avg` | Starts at the average instead of a roll. |
| `\|none` | Shows nothing until clicked. |
| `\|text(Dexterity save)` | Shows this text instead of the result. The result is in the tooltip. |
| `\|signed` | Shows +3 instead of 3. |
| `\|round`, `\|ceil`, `\|floor`, `\|noround` | Rounding of results with decimals. |
| `\|paren` | Shows the formula in parentheses after the result. |
| `\|legacy`, `\|nolegacy` | Choose the dice engine for this roll. See [Legacy mode](#legacy-mode-and-the-two-engine-flags). |

In the average, each die counts as the average of its faces: `dice: 2d6+3|avg` gives 10. Explosions, rerolls and matches are ignored in the average, and a formula that counts successes has no average.

In a Markdown table, write `\|` for each pipe, such as `` `dice: 2d6+1\|form` ``. The plugin takes the backslash off.

## Writing a result into the note

`dice-mod: 3d100 + 12` shows the formula with a pencil button. Click it and the code is replaced by the result, as Dice Roller writes it:

```markdown
3d100 + 12 -> [75, 20, 75] + 12 -> 182
```

With `|noform`, or with the setting off, only the total is written. `dice+:` and `dice-:` roll like `dice:`.

If the roll has a note, it is written after the result. A failed Savage Worlds test is written as `3 - Critical failure`, so the note does not disappear when the roll is replaced.

## Tables

`dice: [[Note#^table-id]]`, `dice: [[Note#Heading]]` or `dice: [[Note]]` rolls on a Markdown table: the block id names the table, the heading takes the first table under it, and a note alone takes its first table. The picked row is shown as Markdown, so images (`![[sword.png]]`) and links in the cells appear. Click to roll again. Add `|2` to show only the second column.

If the first header is a die (`d6`, `d100`) and the first column holds numbers or ranges (`1`, `2-3`), that die is rolled and the matching row is picked, and the column is not shown. Otherwise every row is equally likely.

## Names and saved formulas

A name stands for a number or a saved formula.

- **A saved formula.** In **Settings → Flex Dice Roller → Saved formulas**, give a formula a name, such as `attack` for `1d20+5`. Use the name alone (`dice: attack`) or inside a formula (`dice: attack + 2`). The name must be one word that does not read as dice.
- **A number from the note.** A property in the note's front matter (`dex: 2`) or an inline field (`dex:: 2`) works as a name: `dice: 1d20+dex`.
- **A list.** A saved formula such as `repeat(6, 4d6dl1)` can be used alone and shows its list of results.

A name that does not exist is an error when the roll is made. A name after a space is a comment, not a name: `1d20 dex` rolls `1d20`. To add it, write `1d20+dex`.

## Roll dialog and history

- **Roll dice…** opens a dialog. Type a formula, or build one with the d4 to d100 buttons, and roll. In a note, insert the roll or its result at the cursor. A formula typed here can end with `|legacy` or `|nolegacy`.
- **Open roll history** shows every roll in the right sidebar, newest first, with its dice and the note it came from. Roll again, edit or copy any of them. A roll made by the legacy engine is marked "legacy", and rolling it again uses the same engine, even if you change Legacy mode later.

## Commands

| Command | What it does |
| --- | --- |
| Roll dice… | Opens the roll dialog. |
| Open roll history | Shows the history in the right sidebar. |
| Insert inline dice roll | Turns the selected formula into a `dice:` roll, or inserts `dice: 1d20` ready to edit. |
| Write the results of dice-mod rolls in this note | Rolls every `dice-mod:` code in the note and writes the results, in one undo step. |
| Reroll every dice roll in this note | Rolls everything in the note again. |
| Check dice rolls in this vault | Lists the rolls and saved formulas that read differently, or not at all, in the current notation. See [Coming from Dice Roller or Dice Rolls](#coming-from-dice-roller-or-dice-rolls). |

None has a hotkey by default. Assign them in **Settings → Hotkeys**.

## Settings

- **Show a dice button** next to each result.
- **Show the formula with the result**, such as `2d6+3 → [3, 4]+3 → 10`.
- **Rounding** of results with decimals: two decimals (the default), round, round up or round down.
- **Plus sign on positive results.**
- **Write the formula and the dice** with `dice-mod:`, and **Escape Markdown** in what it writes, so `[75, 20]` does not read as a link.
- **Add rolls from notes** to the history, and how many **rolls to keep**.
- **Legacy mode**, in the Compatibility group. See [Legacy mode](#legacy-mode-and-the-two-engine-flags).
- **Saved formulas**, and **Import from Dice Roller or Dice Rolls**.

## Dice notation

Flex Dice Roller reads the notation of the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). **Every formula the Roll20 reference documents works here and gives the same result.** The extras of this plugin use only writings that Roll20 does not understand, so they never change what a Roll20 formula means. The extras are marked **extension** below.

A formula can be followed by free text, as in Roll20: `1d20+5 Initiative`. The text is not part of the roll.

The full specification, in Portuguese, is in [docs/syntax.md](docs/syntax.md).

### Dice

| Writing | Meaning |
| --- | --- |
| `1d20`, `d20` | One twenty-sided die. |
| `3d6+2` | Three six-sided dice plus 2. |
| `4dF` | Fate dice: -1, 0 or +1 each. |
| `d%`, `2d%` | Percentile dice, the same as `d100`. Extension. |
| `(1d4)d6` | Roll 1d4 to decide how many d6 to roll. A number of dice or faces that is calculated is rounded. |
| `1d20+dex` | A name: a saved formula or a number of the note. Extension. |

With a quantity of 0 or less, no dice are rolled and the total is 0.

### Modifiers

Write modifiers right after the dice, with no space: `2d6kh1`. They work in a fixed order, whatever the order you write them.

| Writing | What it does |
| --- | --- |
| `1d6!` | Explodes: a die that shows its highest face rolls one more die, again and again. The extra dice are independent. |
| `1d6!>5` | Explodes on a 5 or a 6. `!3` explodes on a 3. |
| `1d6!!` | Explodes, adding everything into the same die. |
| `1d6!p` | Penetrating explosion: each extra die has 1 taken off. |
| `2d6r1` | Rerolls a 1, again and again, until the die is out of the target. Without a number, it rerolls the lowest face. |
| `2d6ro1` | Rerolls a 1 only once. |
| `4d6kh3`, `4d6k3` | Keeps the 3 highest dice. `kl` keeps the lowest. |
| `4d6dl1`, `4d6d1` | Drops the lowest die. `dh` drops the highest. |
| `5d10>7` | Counts the dice of 7 or more, instead of adding them. `<7` counts 7 or less and `=7` counts exactly 7. `>=` and `<=` mean the same as `>` and `<`. |
| `3d6>4f1` | Counts the dice of 4 or more, and takes one success away for each 1. |
| `1d20cs>19` | Marks a 19 or a 20 as a critical hit. This changes the color only, not the total. `cf<3` marks a failure. |
| `5d6m` | Marks the values that appear 2 or more times. `m3` needs 3. |
| `5d6mt` | The total is how many different values appear 2 or more times. |
| `4d6s` | Shows the dice in ascending order. `sd` is descending. |
| `4d6dh1dl1` | More than one keep or drop on the same dice. Extension. |

Notes:

- **`>` and `<` include the number.** `3d6>3` counts 3, 4, 5 and 6.
- **Without a target,** `!` explodes on the highest face and `r` rerolls the lowest face.
- **A rolled target** goes in parentheses: `5d6>(1d6)`. Extension.
- **A decimal target**, such as `3d6>2.5`, is an extension.
- **`f` needs a success target** before it, such as `3d6>4f1`.
- **Keep and drop** pick the first die on the left when two dice are tied. This changes only which one is marked, never the total.

### Math

| Writing | Meaning |
| --- | --- |
| `+ - * /` | The usual operations. `7/2` is 3.5: nothing is rounded for you. |
| `%` | The remainder. `(0-7)%3` is -1. |
| `**` | Power. `2**3` is 8, and `-2**2` is -4. Write `**`, not `^`. |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Rounding and absolute value. `floor(7/2)` is 3. |
| `max(x, ...)`, `min(x, ...)` | The highest or lowest result. Extension. |

Dividing by zero is an error.

### Groups

A group `{ }` joins rolls, to keep, drop or count them. Without a modifier, it adds them.

| Writing | Meaning |
| --- | --- |
| `{4d6+2d8, 3d20+3}kh1` | With commas, the total of each part is compared. This keeps the higher total. |
| `{1d8!, 1d6!}kh1` | The same idea with two kinds of dice. The Roll20 reference uses this form for Savage Worlds. |
| `{4d6+3d8}k4` | With no comma, the dice are compared, not the totals. This keeps the 4 highest dice of all. |
| `{3d20+5}>21` | Counts the dice that, with the +5, reach 21 or more. |

Counting needs one term with dice. `{3d6+2d4}>4` is an error. Separate the terms with commas, or count in each term.

Mixing a number and a dice roll in a group, such as `{1d6, 5}kh1`, is an extension.

### Labels and free text

- **A label** `[text]` is a comment shown in the breakdown: `1d20+5[Attack]`. A label cannot contain `]`.
- **A label at the end of an item** in `each` or in a group names that result: `each({1d20+5[Attack], 2d6+3[Damage]})` shows `Attack: 13, Damage: 10`.
- **Free text** after a space, a comma, a semicolon or a colon followed by a space, or a backslash: `1d20+5 Initiative`. It does not change the result.
- **Text that looks like notation is an error.** Roll20 quietly ignores the `kh3` of `4d6 kh3` and adds all four dice. Here you get an error that says what to do: join it to the formula (`4d6kh3`), or write a backslash before it if it is a comment (`4d6 \ kh3`).

### Lists of results

**Extension.** A formula can give several results. The list stays open to the end of the formula, and each operation applies to each result:

```
repeat(3, 1d6)      3 results
repeat(3, 1d6)+2    the same 3 results, each with +2
{repeat(3, 1d6)}kh1 the highest of them
```

| Function | What it does |
| --- | --- |
| `repeat(n, x)` | Rolls `x` again `n` times (1 to 100), one result each. |
| `each(x)` | Opens `x` into its parts. `each({1d20, 1d12, 1d8}kh2)` gives the two kept dice as two results. |
| `max(x, ...)`, `min(x, ...)` | One result: the highest or lowest. |
| `wild(trait, wild)` | A Savage Worlds test. See [Savage Worlds](#savage-worlds). |

Each written die is rolled once. In `repeat(3, 1d6)+1d4`, the same 1d4 is added to the three results. To roll one for each, write it inside: `repeat(3, 1d6+1d4)`.

A list with one result is a number. At most 100 results are allowed, and at most 10,000 dice in a formula.

### What is an extension, and what is an error here

Everything in the Roll20 reference works as documented. These are extensions: Roll20 refuses them, or reads only the start of the formula and drops the rest without saying so.

| Extension | Example |
| --- | --- |
| Functions `each`, `repeat`, `wild`, `max`, `min` | `max(1d8, 1d6)` |
| Names | `1d20+dex` |
| Percentile `d%` | `2d%` |
| `>=` and `<=` | `3d6>=3` |
| Rolled targets, quantities and faces | `5d6>(1d6)` |
| Decimal targets | `3d6>2.5` |
| A sign at the start | `-1d6` |
| `r` and `ro` on the same dice | `4d6r1ro2` |
| `f` apart from its success target | `3d6>2dh1f1` |
| Several keeps or drops on the same dice | `4d6dh1dl1` |
| Mixed groups | `{1d6, 5}kh1` |

These are some writings that Roll20 accepts without documenting them, and that are an **error** here, because Roll20 cuts the formula and the result is not what you wrote:

| Writing | Why |
| --- | --- |
| `4d6 kh3`, `1d20+5 > 10` | Text after a space that looks like notation. |
| `2d6+`, `2d6)`, `1.5d6` | A formula that does not end well. |
| `1d20 + fogo`, when `fogo` is not a name you have | An unknown name is an error. Roll20 rolls only `1d20`. |
| `4d6sd1` | An unknown modifier. |
| `1d20cs` | `cs` needs a number. |
| `1e3` | Not a number here. |
| `1d0` | A die needs at least one face. |
| `1/0` | A division by zero. |

Two bugs of Roll20 are not copied: `5--2` is 7 here (0 in Roll20), and `-2**2` is -4 here (0 in Roll20).

The Roll20 notation is only the dice. Things from the Roll20 tabletop, such as `[[...]]`, `?{...}`, `@{...}`, `#macro` and `/roll`, are not supported.

## Savage Worlds

`wild(trait, wild)` rolls a Savage Worlds test. The trait die and the wild die are separate dice, and the function keeps the higher of the two.

| You write | What it is |
| --- | --- |
| `dice: wild(1d8!, 1d6!)+2` | A d8 trait with a d6 wild die and a +2 bonus. Trait 5 and wild 3 give 7. |
| `dice: wild(3d8!, 1d6!)+2` | A Rate of Fire 3 attack: three trait dice and one wild die, with three results. Trait 5, 7 and 3 with wild 4 give `7, 9, 6`. |
| `dice: wild(1d8!, 1d6!)+1d6!+2` | The same test with a d6 Conviction die. Write the extra die after the function, not inside it. |

How it works:

- With N trait dice, you keep the N highest among the trait dice and the wild die. The lowest one is dropped.
- **Critical failure:** more than half of the trait dice show a natural 1, **and** the wild die shows a natural 1. Every result then shows red, and the text "Critical failure" is added: `3 - Critical failure`.
- Dice added after the function (Conviction, bonus dice) do not count for the critical failure.
- Extra dice from an explosion do not count either.
- A test with no critical failure has no color.

In Roll20 you can write the same test as `each({3d8!!+1d6!!}kh3)+2`. It gives the same results, without the critical failure rule. You must use `!!` there.

## Legacy mode and the two engine flags

Dice Roller and Dice Rolls read some formulas differently. The old notation is still here as the **legacy engine**, so your old notes can roll as before.

- **Legacy mode** (**Settings → Flex Dice Roller → Compatibility**) is off by default. When it is off, a formula without a flag is read with the new notation. When it is on, a formula without a flag is read the old way. Changing it changes how formulas roll in all notes.
- **`|legacy`** reads that roll with the legacy engine.
- **`|nolegacy`** reads that roll with the new notation.

The flag always wins over the setting. Write only one of them in a roll.

```markdown
Old and new side by side: `dice: 1d6!|legacy` explodes once, `dice: 1d6!` explodes without a limit.
```

In a Markdown table, write the pipe as `\|`: `` `dice: 1d6!\|legacy` ``.

The two flags also work at the end of a formula typed in the roll dialog, in the history and in saved formulas. Saved formulas without a flag follow Legacy mode.

Some things work in the legacy engine only, such as `1dS` (Fantasy AGE stunt dice), `4d6u` (unique dice) and `3d6=!1`. See the [migration guide](docs/migration.md).

If the new notation cannot read a formula but the legacy engine can, the error tells you to add `|legacy`. The plugin never switches engine by itself.

## Coming from Dice Roller or Dice Rolls

The plugin can import the saved formulas of both plugins, and your notes can keep working.

1. **Import your saved formulas.** In **Settings → Flex Dice Roller**, press **Import** in "Import from Dice Roller or Dice Rolls". Each formula is saved with `|legacy`, so it keeps rolling the same.
2. **Run the command "Check dice rolls in this vault".** It lists the rolls and saved formulas that need a look: the note (click it to open), the formula and the reason. These are formulas that the new notation cannot read, or reads with another meaning. For example, `3d6>3` is valid in both and rolls without an error, but it counts a 3 now and did not before. Only formulas without an engine flag are listed.
3. **Fix them.** Rewrite each one, or add `|legacy`. The [migration guide](docs/migration.md) has the list of what changed and how to rewrite it, with before and after.

Not included from Dice Roller: section, tag, line and Dataview rollers (`dice: #tag`), narrative dice and 3D dice. Those codes stay as plain code, so you can keep Dice Roller installed for them.

What is new compared to Dice Roller:

- **No surprise rewrites of your notes.** A `dice-mod:` roll writes its result into the note only when you click it, or when you run **Write the results of dice-mod rolls in this note**. Either way it is one change that one undo takes back, and it is refused if the note changed in the meantime.
- **A roll history** in the sidebar, with the note each roll came from, and a dialog to roll any formula without writing it into a note.
- **Clear errors**, with the position of the problem.

## Credits

Based on [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls) by Siulved54, under the same [MIT license](LICENSE). The notation follows the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), and the legacy engine keeps the notation of [Dice Roller](https://github.com/javalent/dice-roller).

## Original documentation

[README.old.md](README.old.md) is the README of Dice Rolls 0.3.0, kept for reference. It describes the original plugin: its name, its notation and its installation steps do not apply to this project.
