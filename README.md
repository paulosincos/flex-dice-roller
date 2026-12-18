# Flex Dice Roller

Roll dice right inside your Obsidian notes. Write a formula in inline code that starts with `dice:` and it turns into its result. Click the result to roll again.

```markdown
The goblin attacks: `dice: 1d20+4` to hit, `dice: 1d6+2` slashing damage.
Ability scores: `dice: repeat(6, 4d6dl1)`
Advantage on a skill check: `dice: 2d20kh1+5`
Savage Worlds: `dice: wild(1d8!, 1d6!)+2`
```

It works in Live Preview and in Reading view. Hover over a result to see the formula and every die rolled. Put the cursor inside a roll to edit its formula. A roll keeps its result while you edit around it; it changes only when you click it.

A result is **green** when a die that counts shows its highest face, **red** when one shows its lowest face, and **blue** when both happen.

The interface follows Obsidian's language setting: English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) and Русский.

> **Work in progress.** Flex Dice Roller is not in the Obsidian community plugin directory, and it has been checked by hand only in Obsidian for Windows, not on a phone or tablet yet.

## Rolls in notes

| You write | You get |
| --- | --- |
| `dice: 1d20+5` | One twenty-sided die plus 5. |
| `dice: 4d6dl1` | Four six-sided dice, dropping the lowest. |
| `dice: 2d20kh1` | Two d20, keeping the highest (advantage). `kl1` keeps the lowest (disadvantage). |
| `dice: 5d10>7` | Five d10, counting the dice that show 7 or more. |
| `dice: 1d20+5 Initiative` | A roll with a comment after it. |
| `dice: repeat(6, 4d6dl1)` | Six ability scores at once, such as `9, 15, 6, 11, 18, 9`. |
| `dice: each({1d20+5[Attack], 2d6+3[Damage]})` | An attack and its damage, such as `Attack: 13, Damage: 10`. |
| `dice: 2g1y1p` | [Narrative dice](#narrative-dice), as in Genesys and Star Wars. |
| `dice: 1d6+[[Weapons#Damage\|2]]` | A die plus a value picked from a [table](#tables) in your vault. |

A formula that cannot be rolled stays visible, underlined, with the reason in its tooltip.

### Flags

Add flags after the formula with `|`, such as `dice: 1d20+5|signed|nodice`. A flag overrides the plugin settings for that roll.

| Flag | What it does |
| --- | --- |
| `\|nodice`, `\|dice` | Hides or shows the dice button. |
| `\|form`, `\|noform` | Shows the formula and the dice with the result, or the total alone. |
| `\|avg` | Starts at the average instead of a roll. A click rolls the dice. |
| `\|none` | Shows nothing until clicked. |
| `\|text(Dexterity save)` | Shows this text instead of the result. The result is in the tooltip. |
| `\|signed` | Shows +3 instead of 3. |
| `\|round`, `\|ceil`, `\|floor`, `\|noround` | Rounding of results with decimals. |
| `\|paren` | Shows the formula in parentheses after the result. |
| `\|roll20`, `\|diceroller` | Chooses the [dice notation](#the-two-notations) for this roll. |

To see the average of a roll, with or without `|avg`, click it with Alt held. A `dice-mod:` code and a table roll still roll. The average does not go to the history.

In the average, each die counts as the average of its faces, and explosions, rerolls and matches are ignored: `dice: 2d6+3|avg` gives 10. A formula that counts successes, narrative dice and tables have no average, so `|avg` is an error there.

In a Markdown table, write `\|` for each pipe, such as `` `dice: 2d6+1\|form` ``.

### Writing a result into the note

`dice-mod: 3d100 + 12` shows the formula with a pencil button. Click it and the code is replaced by the result, in one step that one undo takes back:

```markdown
3d100 + 12 -> [75, 20, 75] + 12 -> 182
```

With `|noform`, only the total is written. `dice+:` and `dice-:` roll like `dice:`.

### Names and saved formulas

A name stands for a number or a saved formula, alone (`dice: attack`) or inside a formula (`dice: attack + 2`).

- **A saved formula:** add it in **Settings → Flex Dice Roller → Saved formulas**. The name must be one word that does not read as dice.
- **A number from the note:** a property in the front matter (`dex: 2`) or an inline field (`dex:: 2`), as in `dice: 1d20+dex`.

A name after a space is a comment: `1d20 dex` rolls `1d20`.

## Tables

`dice: [[Note#Heading]]` picks a row of a Markdown table and shows it as Markdown, with its images and links. The link can be:

- `[[Note#^table-id]]` or `[[Note^table-id]]`: the table with that block id.
- `[[Note#Heading]]`: the first table under the heading. `[[#Heading]]` looks in the same note.
- `[[Note]]`: the first table of the note.

Write `[[Note#Heading|2]]` to use only the second column.

If the first header is a die (`d6`, `d100`) and the first column holds numbers or ranges (`1`, `2-3`), that die picks the row, and its column is neither shown nor counted. Otherwise every row is equally likely.

A link with a block id also reads the writing of Dice Roller:

| Writing | What it gives |
| --- | --- |
| `[[Note^table-id]]\|Damage` | Only the column with the header `Damage`. Rows where it is empty are skipped, unless a die picks the row. |
| `3d[[Note^table-id]]`, `3[[Note^table-id]]` | Three rows, each picked on its own, so one can repeat. At most 100. |

If the first header is a formula, such as `dice: 2d6`, the table is a lookup table: the formula is rolled with the Dice Roller notation, and the total picks the row.

### A table inside a formula

In the Roll20 notation, a table can go where a number goes, and the picked cell is used in its place. Without a column number, it is the first column.

```markdown
`dice: 1d6+[[Weapons#Damage|2]]`    a die plus the cell of the second column
`dice: repeat(3, [[Treasure]])`      three rows, each one a result
```

| The cell | What it is worth |
| --- | --- |
| `5`, `-2`, `1.5` | The number. |
| `2d6+3` | The formula, rolled. The whole cell must be a formula with a die, a table or a function, and every name in it must be known. |
| `` `dice: attack` `` | The formula of the code, rolled. Use this for a saved formula or for narrative dice. |
| Anything else, such as `Sword` or `2d6 goblins` | Text. It can be a result, alone or in `repeat`, but it is an error in a calculation. |

The links and names inside a cell start from the note of the roll, not from the note of the table. One roll reads at most 20 different tables.

### Table or inline roll

In the Roll20 notation, `[[...]]` is also an inline roll, as in Roll20: `dice: [[2d6]]` rolls 2d6. The text inside decides which one it is. In the Dice Roller notation, `[[...]]` alone is always a table, as in Dice Roller.

- **It is a roll** when it has another `[[` inside, or when all of it reads as a Roll20 formula that has a die or a function (`[[2d6]]`, `[[d20]]`), or is a calculation of numbers with `+`, `*`, `%` or `**` (`[[5+3]]`).
- **It is a table** in every other case: `[[Weapons]]`, `[[5]]`, `[[2026-12-16]]`, `[[10/12]]`. So is anything with a `|` or a `#` inside, such as `[[Weapons#Damage|2]]`, and so is a link followed by a column, such as `dice: [[2d6]]|2`.
- **A note named like a roll:** to read a note called `1d6`, write a column: `[[1d6|1]]`. Without it, `[[1d6]]` rolls a d6. Notes with a name such as `d20` or `5+3` change meaning the same way.

An inline roll is worth its total, as a number: `{[[1d6]], 5}kh1` compares two numbers. It shows in parentheses with its dice, such as `([3, 4])`. Its dice color the result, as in Roll20: see the [specification](https://github.com/paulosincos/diceglot/blob/main/docs/syntax.md#rolagem-inline).

## Commands

| Command | What it does |
| --- | --- |
| Roll dice… | Opens a dialog to type a formula, or build one with the d4 to d100 buttons. It can insert the roll or its result in the note. |
| Open roll history | Shows every roll in the right sidebar, with its dice and the note it came from, to roll again, edit or copy. |
| Insert inline dice roll | Turns the selected formula into a `dice:` roll, or inserts `dice: 1d20` ready to edit. |
| Write the results of dice-mod rolls in this note | Rolls every `dice-mod:` code in the note and writes the results, in one undo step. |
| Reroll every dice roll in this note | Rolls everything in the note again. |
| Check dice rolls in this vault | Lists the rolls that need a look when you [come from Dice Roller or Dice Rolls](#coming-from-dice-roller-or-dice-rolls). |

## Dice notation

The plugin reads the notation of the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). **Every formula it documents works here and gives the same result**, except a few `[[...]]` that are read as tables (see [Table or inline roll](#table-or-inline-roll)). The extras of this plugin are marked **extension** below, and they never change what a Roll20 formula means. Features of the Roll20 tabletop, such as `?{...}`, `@{...}`, `#macro` and `/roll`, are not supported. Inline rolls in `[[...]]` are: see [Table or inline roll](#table-or-inline-roll).

The [full specification](https://github.com/paulosincos/diceglot/blob/main/docs/syntax.md), in Portuguese, has every rule, extension and difference.

### Dice and math

| Writing | Meaning |
| --- | --- |
| `1d20`, `d20` | One twenty-sided die. |
| `4dF` | Fate dice: -1, 0 or +1 each. |
| `2d%` | Percentile dice, the same as `2d100`. Extension. |
| `(1d4)d6` | Roll 1d4 to decide how many d6 to roll. |
| `[[2d6]]d5` | An inline roll: roll 2d6 to decide how many d5 to roll. It can also be the faces (`1d[[2d4]]`) or the target (`3d6>[[1+3]]`). |
| `+ - * /` | The usual operations. `7/2` is 3.5: nothing is rounded for you. |
| `%`, `**` | Remainder and power. `2**3` is 8. |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Rounding and absolute value. `floor(7/2)` is 3. |
| `max(x, ...)`, `min(x, ...)` | The highest or lowest result. Extension. |

### Modifiers

Write modifiers right after the dice, with no space: `2d6kh1`. They work in a fixed order, whatever the order you write them.

| Writing | What it does |
| --- | --- |
| `1d6!` | Explodes: a die that shows its highest face rolls one more die, again and again. `!3` explodes on a 3, and `!>5` on a 5 or a 6. |
| `1d6!!` | Explodes, adding everything into the same die. |
| `1d6!p` | Penetrating explosion: each extra die has 1 taken off. |
| `2d6r1` | Rerolls a 1 until the die is out of the target. Without a number, it rerolls the lowest face. |
| `2d6ro1` | Rerolls a 1 only once. |
| `4d6kh3`, `4d6k3` | Keeps the 3 highest dice. `kl` keeps the lowest. |
| `4d6dl1`, `4d6d1` | Drops the lowest die. `dh` drops the highest. |
| `5d10>7` | Counts the dice of 7 or more, instead of adding them. `<7` counts 7 or less and `=7` counts exactly 7. |
| `3d6>4f1` | Counts the dice of 4 or more, and takes one success away for each 1. |
| `1d20cs>19` | Colors a 19 or a 20 as a critical hit. `cf<3` colors a failure. The total does not change. |
| `5d6m` | Marks the values that appear 2 or more times. `m3` needs 3. |
| `5d6mt` | The total is how many different values appear 2 or more times. |
| `4d6s` | Shows the dice in ascending order. `sd` is descending. |

**`>` and `<` include the number:** `3d6>3` counts 3, 4, 5 and 6. A rolled target goes in parentheses: `5d6>(1d6)`. Extension.

### Groups

A group `{ }` joins rolls, to keep, drop or count them. Without a modifier, it adds them.

| Writing | Meaning |
| --- | --- |
| `{4d6+2d8, 3d20+3}kh1` | With commas, the total of each part is compared. This keeps the higher total. |
| `{4d6+3d8}k4` | With no comma, the dice are compared. This keeps the 4 highest dice of all. |
| `{3d20+5}>21` | Counts the dice that, with the +5, reach 21 or more. |

### Labels and free text

- **A label** `[text]` is a comment shown with the dice: `1d20+5[Attack]`. At the end of an item in `each` or in a group, it names that result.
- **Free text** after a space does not change the result: `1d20+5 Initiative`.
- **Text that looks like notation is an error.** Roll20 quietly ignores the `kh3` of `4d6 kh3` and adds all four dice. Here, join it to the formula (`4d6kh3`), or write a backslash before it if it is a comment (`4d6 \ kh3`).
- **Some texts do not fit in a note:** a `|` starts a flag, and a code with `](`, `#word` or `dv(` outside a `[[...]]` stays plain code.

### Lists of results

**Extension.** A formula can give several results, and each operation applies to each result:

```
repeat(3, 1d6)       3 results
repeat(3, 1d6)+2     3 results, each with +2
{repeat(3, 1d6)}kh1  the highest of them
```

| Function | What it does |
| --- | --- |
| `repeat(n, x)` | Rolls `x` again `n` times (1 to 100), one result each. |
| `each(x)` | Opens `x` into its parts. `each({1d20, 1d12, 1d8}kh2)` gives the two kept dice as two results. |
| `wild(trait, wild)` | A [Savage Worlds](#savage-worlds) test. |

Each written die is rolled once. In `repeat(3, 1d6)+1d4`, the same 1d4 is added to the three results. To roll one for each, write it inside: `repeat(3, 1d6+1d4)`.

### Savage Worlds

| You write | What it is |
| --- | --- |
| `dice: wild(1d8!, 1d6!)+2` | A d8 trait with a d6 wild die and a +2 bonus. The higher die is kept. |
| `dice: wild(3d8!, 1d6!)+2` | A Rate of Fire 3 attack: three trait dice and one wild die, keeping the three highest as three results. |
| `dice: wild(1d8!, 1d6!)+1d6!+2` | The first test with a d6 Conviction die. Extra dice go after the function, not inside it. |

It is a **critical failure** when more than half of the trait dice **and** the wild die show a natural 1. The result is red and says so: `3 - Critical failure`. Otherwise a test has no color.

### Narrative dice

The dice of Genesys and Star Wars, written as in Dice Roller: `dice: 2g1y1p` is two ability dice, one proficiency die and one difficulty die.

| Die | Faces | Letters (upper or lower case) | Words (lower case) |
| --- | --- | --- | --- |
| Ability | 8 | `g`, `a` | |
| Proficiency | 12 | `y`, `p` (see below) | `pro` |
| Difficulty | 8 | `p`, `d` | `diff` |
| Challenge | 12 | `r`, `c` | |
| Boost | 6 | `b` | `boo` |
| Setback | 6 | `s`, `k` | `sb`, `blk` |
| Force | 12 | `w`, `f` | |

- **`p` is proficiency** when the formula has an `a`, a `c` or a `d` anywhere, as in `1a2p`, and difficulty otherwise, as in `2g1y1p`.
- **Without a number, you get one die:** `ggp` is two ability dice and one difficulty die. One die alone needs its number: `1w`.
- **The whole formula must be narrative dice,** with no math: `2g1y+1` is an error. A saved formula or a number of the note with the same name, such as `cab`, wins over the dice.

The result lists what is left after the symbols cancel out, such as `2 Success, 1 Threat, 1 Triumph`, or "Nothing". Triumph also counts as a success, and despair as a failure. A result with a triumph is green, one with a despair is red, and one with both is blue.

## The two notations

The notation decides what a formula means. Choose it in **Settings → Flex Dice Roller → Dice notation**, or mark a single roll.

| Notation | Marker | What it is |
| --- | --- | --- |
| **Roll20** (the default) | `\|roll20` | The [notation above](#dice-notation). |
| **Dice Roller** | `\|diceroller` | The notation of the Dice Roller plugin, with no groups, functions or tables in formulas. It follows Dice Roller 11.4.2, with [a few differences](docs/migration.md#different-from-dice-roller). |

```markdown
`dice: 1d6!|diceroller` explodes once, and `dice: 1d6!|roll20` explodes without a limit.
```

- A marker wins over the setting. It also works in saved formulas, in the roll dialog and in the history.
- Narrative dice work with either notation and need no marker.
- **Default number of dice** and **Default number of faces**, under **Dice Roller notation** in the same settings, are what a die of that notation has when it omits them: `d6` rolls one die, and `3d` has 100 faces. Each one is a whole number of 1 or more. The Roll20 notation never reads them, and `3d` is an error there.
- If a formula is not valid in one notation but is in the other, the error tells you which marker to add.

## Coming from Dice Roller or Dice Rolls

The plugin imports the saved formulas of both plugins, and from Dice Roller the default number of dice and of faces, unless you changed them here. A command lists the rolls that read differently now. Follow the [migration guide](docs/migration.md).

Section, tag, line, list and Dataview rollers (`dice: #tag`), the `|xy` and `|lookup=` options of a table, and 3D dice are not included. Those codes stay as plain code, so you can keep Dice Roller installed for them. If you do, both plugins draw the codes they both read.

## Credits

Based on [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls) [0.3.0](https://github.com/perezamadorluisenrique-gif/dice-rolls/releases/tag/0.3.0) by Siulved54, under the same [MIT license](LICENSE). The notation follows the [Roll20 Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), and the Dice Roller notation is the one of [Dice Roller](https://github.com/javalent/dice-roller).
