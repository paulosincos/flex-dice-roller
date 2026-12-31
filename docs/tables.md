# Tables, lists and tags

A roll can pick a text from your notes: a row of a table, an item of a list, a paragraph, or something of the notes with a tag. It shows as Markdown, with its images and links. No note is changed.

## A row of a table

`dice: [[Note#Heading]]` picks a row of a Markdown table. The link can be:

- `[[Note#^table-id]]` or `[[Note^table-id]]`: the table with that block id.
- `[[Note#Heading]]`: the first table under the heading. `[[#Heading]]` looks in the same note.
- `[[Note]]`: the first table of the note.

Write `[[Note#Heading|2]]` to use only the second column.

A table can have dice of its own: a first header such as `d6`, `d100` or `2d6+1`, over a column of numbers. The total of the dice picks the row, and their column is neither shown nor counted. With no such header, all the rows have the same chance. The details of the roll, and its card in the history when you open it, say which of the two it was: **Picked with dice: 2d6+1** or **Picked by row**. For a table [inside a formula](#a-table-inside-a-formula), they also say the total of the dice and which table it was. The first column can have:

- a number or a range: `5`, `2-3`;
- an open range: `19+` or `≥19`, and `≤5`;
- a list of them: `1, 3-5`;
- `00`, which is 100 when the die goes to 100;
- with a formula that can go below zero, such as `1d6-3`, numbers with a sign: `-2`.

**The column of the dice has no number.** In a table that is picked with dice, `|1` is the first column after it:

| 2d6 | Weapon | Damage |
| --- | --- | --- |
| 2-7 | Knife | 1d4 |
| 8-12 | Sword | 1d8 |

Here `|1` is `Weapon` and `|2` is `Damage`, so `1d6+[[Note^table-id|2]]` adds the damage, and `|3` is an error. In a table that is picked by row, every column counts: with `Roll` in the place of `2d6`, `Damage` would be `|3`.

A number that is in no row shows `17 → no row`. When a cell cannot be read, or two rows include the same number, a warning sign shows next to the result, and the first click shows what is wrong.

The header of a table belongs to no notation, so it takes only what is the same in all of them:

| In the header | |
| --- | --- |
| Dice, with a capital or a small D | `2d6`, `D20`, `d%` |
| Whole numbers, `+`, `-`, `*` and parentheses | `2d6+1`, `1d4+1d8`, `(1d6-1)*10+1d10` |
| **Not accepted:** modifiers, divisions, functions, Fate dice and any text | `4d6kh3`, `2d6!`, `1d6/2`, `floor(1d6)`, `4dF`, `2d6 damage` |

With a header that is not accepted, the first column is like any other, and the table is picked by row.

A link with a block id also accepts the syntax of Dice Roller:

| You write | What it picks |
| --- | --- |
| `[[Note^table-id]]\|Damage` | Only the column with the header `Damage`. Rows where it is empty are skipped, unless a die picks the row. |
| `3d[[Note^table-id]]`, `3[[Note^table-id]]` | Three rows, each picked on its own, so one can repeat. At most 100. |
| `1d4+1[[Note^table-id]]` | As many rows as the dice say. The dice take only what the header of a table does. With 0 or less, no row is picked. |
| `[[Note^table-id]]\|xy` | Any cell that is not empty, but not of the first column. If the table has a column named `xy`, it picks from that column. |
| `[[Note^table-id]]\|lookup=2d6` | The row of the total of `2d6`, by the numbers of the first column, whatever its header is. It can go with a column: `[[Note^table-id]]\|Damage\|lookup=2d6`. |

The formula of `lookup=` is rolled with the Dice Roller notation. There is no `+` before the link in `1d4+1[[Note^table-id]]`: with one, as in `1d4+[[Note^table-id]]`, the table is a [number of the formula](#a-table-inside-a-formula).

If the first header starts with `dice:`, such as `dice: 4d6kh3`, the table is a lookup table of Dice Roller: the formula is rolled with the Dice Roller notation, with its modifiers, and the total picks the row, with the same ranges. `|xy` changes nothing in it, as in Dice Roller.

## An item, a line or a block

When there is no table where the link points, the roll picks an item of the first list, and with no list a block, such as a paragraph or a callout.

| You write | What it picks |
| --- | --- |
| `dice: [[Rumors]]` | A row of the first table of the note, or else an item of its first list, or else a block. |
| `dice: [[Rumors#Tavern]]` | The same, but under that heading. |
| `dice: [[Rumors^harbor]]` | A row or an item of the table or of the list with that block id. A paragraph, a callout or an item with an id is picked whole. |
| `dice: [[Rumors]]\|list` | An item of the first list, also when the note has a table. `\|table` is only a row. |
| `dice: [[Rumors]]\|line` | One line of text. |
| `dice: [[Rumors]]\|block` | One block that is not a heading. |
| `dice: [[Rumors]]\|paragraph,callout` | A block of one of these types: `paragraph`, `list`, `callout`, `blockquote`, `code`, `table`, `heading`, and `heading-1` to `heading-6`. |
| `dice: 3d[[Rumors]]` | Three, each picked on its own, so one can repeat. At most 100. |

- **An item brings the ones below it,** and only the items of the first level are picked.
- **What is never picked:** the properties, comments, and the block where the roll itself is.
- **A text of several lines** shows in a box under the roll, with a link to where it came from. The card in the history keeps it, or its start when it is very long.
- **After a block id, a word is first the name of a column:** `dice: [[Shop^items]]|list` picks from the column `list`, if the table has one.
- **`dice-mod:`** writes the whole text in the note, but not in the cell of a table. **`dice+:`** keeps only a text of one line.

## Notes with a tag

| You write | What it picks |
| --- | --- |
| `dice: #npc` | A block of each note with the tag `#npc`. |
| `dice: #npc\|-` | A block of one random note. |
| `dice: #npc\|link` | Only the link to one random note. |
| `dice: #npc\|-\|list` | An item of the first list of one random note. Any word of the section above works. |

The tag can be in the text or in the properties of the note, and `#npc` also finds `#npc/elf`. The note with the roll is left out. With more than 100 notes, use `|-` or `|link`.

## A table inside a formula

In the Roll20 notation, a table can take the place of a number, and the picked cell is used in its place. Without a column number, the first one is used. A list is a table with one column.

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

## Table or inline roll

In the Roll20 notation, `[[...]]` is also an inline roll, as in Roll20: `dice: [[2d6]]` rolls 2d6. The text inside decides which one it is. In the Dice Roller notation, `[[...]]` alone is always a table, as in Dice Roller.

- **It is a roll** when it has another `[[` inside, or when the whole text is a Roll20 formula with a die or a function (`[[2d6]]`, `[[d20]]`), or is a calculation of numbers with `+`, `*`, `%` or `**` (`[[5+3]]`).
- **It is a table** in every other case: `[[Weapons]]`, `[[5]]`, `[[2026-12-16]]`, `[[10/12]]`. So is anything with a `|` or a `#` inside, such as `[[Weapons#Damage|2]]`, and so is a link followed by a column, such as `dice: [[2d6]]|2`.
- **A note named like a roll:** to read a note called `1d6`, write a column: `[[1d6|1]]`. Without it, `[[1d6]]` rolls a d6. Notes with a name such as `d20` or `5+3` change meaning the same way.

An inline roll is worth its total, as a number: `{[[1d6]], 5}kh1` compares two numbers. It shows in parentheses with its dice, such as `([3, 4])`. Its dice color the result, as in Roll20: see the [inline rolls](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md#inline-rolls).
