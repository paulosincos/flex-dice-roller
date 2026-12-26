# Rolls in notes

A roll is `dice:` and a formula, in inline code. It shows its formula, and a click rolls it. Nothing is rolled before you click.

Live Preview and Reading view both have it. Hover over a result, or touch and hold it, to see [every die rolled and more actions](#details-and-menu). To change a formula, take the cursor to its code. What you write in the rest of the note does not touch the result, which is still there when you close the note and open it again, until Obsidian closes. To keep one for good, use [`dice+:`](#keeping-a-result-in-the-note).

A result is **green** when a die that counts shows its highest face, **red** when one shows its lowest face, and **blue** when both happen. Where the dice show, each of them has a sign too: ▲ for the highest face and ▼ for the lowest. A dropped die is ~~struck through~~.

| You write | You get |
| --- | --- |
| `dice: 1d20+5` | One twenty-sided die plus 5. |
| `dice: 4d6dl1` | Four six-sided dice, dropping the lowest. |
| `dice: 2d20kh1` | Two d20, keeping the highest (advantage). `kl1` keeps the lowest (disadvantage). |
| `dice: 5d10>7` | Five d10, counting the dice that show 7 or more. |
| `dice: 1d20+5 Initiative` | A roll with a comment after it. |
| `dice: repeat(6, 4d6dl1)` | Six ability scores at once, such as `9, 15, 6, 11, 18, 9`. |
| `dice: each({1d20+5[Attack], 2d6+3[Damage]})` | An attack and its damage, such as `Attack: 13, Damage: 10`. |
| `dice: 2g1y1p` | [Narrative dice](notation.md#narrative-dice), as in Genesys and Star Wars. |
| `dice: [[Rumors]]` | A [row of a table, an item of a list or a block](tables.md) picked from a note. `dice: #npc` picks from the notes with a tag. |
| `dice: 1d6+[[Weapons#Damage\|2]]` | A die plus a value picked from a [table](tables.md) in your vault. |

To have several rolls together, such as the ones of a character, write them in a [block](block.md).

A formula with an error is still seen in the note, with a line under it, and its details say what is wrong.

## Details and menu

| | Roll | Details | Menu |
| --- | --- | --- | --- |
| **Mouse** | click | hover | right button |
| **Touch** | tap | touch and hold | with the details |
| **Keyboard** | Enter or Space | Shift+Enter | menu key, or **…** in the details |

<img src="./images/details.png" width="204" alt="The details of six ability scores: each result with its four dice, and the lowest one struck through.">

The details show each result with its dice. The menu has only the actions that fit that roll:

- **Roll with advantage** or **with disadvantage**, for a roll with a `1d20`, and **Change and roll…**, which opens the formula to edit it. They count once: the note does not change, and the next click rolls the formula in it. Until then, a small pencil in a square after the result shows that it did not come from the formula in the note.
- **Roll on the second screen** shows the roll to your [players](second-screen.md) too, when that is set up.
- **Undo** goes back to the result before, up to 10 times, until Obsidian closes.
- **Edit this roll** changes the roll and keeps its dice: see [Editing a roll](history.md#editing-a-roll).
- **Copy**, **Replace with the result**, **Edit the formula in the note**, **Open in the history** and **Open the table**, or the note that a text came from. Ctrl+click (Cmd+click on a Mac) opens it too.

If you roll by accident, set **When a roll is clicked** to open the details, everywhere or only on phones and tablets. The details then have a button to roll, and Shift+Enter rolls.

In Live Preview the Tab key belongs to the editor. Two [commands](settings.md#commands) roll, or show the details of, the roll where the cursor is.

## Keeping a result in the note

`dice+:` rolls like `dice:`, and a click also writes the result into the code, after an arrow:

```markdown
`dice+: 1d20+5|signed → [17]+5 → +22`
```

The note shows the formula and +22 with a small pin, and still does after Obsidian is closed, on any device. A new click replaces the result, and **Undo** brings the last one back. Flags go before the arrow. To start again with no result, delete the arrow and what is after it.

## Replacing a roll with its result

A code such as `dice-mod: 3d8 + 12` has a pencil beside its formula. At a click, the result takes the place of the code:

```markdown
3d8 + 12 → [5, 2, 7] + 12 → 26
```

A notice with **Undo** shows for 10 seconds, and puts the code back if the text is still there. With `|noform`, only the result is written; `|rolls` and `|norolls` do the same for the dice. The settings **Write the formula** and **Write the dice rolled** choose what is written without a flag. `dice-:` rolls like `dice:`.

## Names and saved formulas

A formula that you saved, or a number of the note, has a name. The name can be the whole roll (`dice: attack`) or a part of it (`dice: attack + 2`).

- **A saved formula:** add it with the star of the [roller](tray.md#the-roller), or in **Settings → Flex Dice Roller → Saved formulas**. Its button can have any text, such as `Sneak attack`. The name used in a note is one word that does not read as dice, such as `Sneak_attack`.
- **A number from the note:** `dice: 1d20+dex` reads it from the front matter, where it is a property (`dex: 2`), or from the text, where it is `dex:: 2`.

A name after a space is a comment: `1d20 dex` rolls `1d20`. In the [Foundry VTT notation](notation.md#foundry-vtt), a name has an `@` before it: `1d20 + @dex`.
