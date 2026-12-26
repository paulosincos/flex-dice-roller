# A block of rolls

A `dice` code block has one roll on each line, such as the rolls of a character or of a monster:

````markdown
```dice
# Goblin
Attack: 1d20+4
Damage: 1d6+2
---
Loot: [[Bags^goblin]]
```
````

<img src="./images/block.png" width="464" alt="A block with the title Wolf and the button Roll all, and four rolls with their names, formulas and results: initiative, bite, bite damage and perception.">

Each line is a roll like any other: a click or a tap anywhere in it rolls it, and it has the same [details and menu](rolls.md#details-and-menu) and its own card in the [history](history.md). The name of the line is the title of the card.

**Roll all** rolls every line. The [3D dice](dice-3d.md) are thrown together, up to 20 of them, and each line still has its own card and its own **Undo**.

## What a line can be

| You write | What it is |
| --- | --- |
| `Attack: 1d20+4` | A roll with a name. The name is what comes before the first colon with a space after it, and it can have spaces and emojis. |
| `1d20+4` | A roll with no name, so it shows its formula. |
| `# Goblin` | A title. The one in the first line is beside **Roll all**. |
| `---` | A dividing line. |
| `#goblin` | With no space after the `#`, a roll on [the notes with a tag](tables.md#notes-with-a-tag). |

A line accepts everything that `dice:` accepts: [flags](flags.md), [tables, lists and tags](tables.md), and [names and saved formulas](rolls.md#names-and-saved-formulas). A pipe is written `|`, with no `\`. The name in a `|label(...)` takes priority over the one before the colon.

You can paste a roll that you already have: a `dice:` at its start and the backticks around it are ignored.

## Good to know

- **A line with an error** shows what is wrong, and the others work.
- **A block never writes in your note.** `dice+:` and `dice-mod:` are an error in it: use them in the text of the note.
- **The commands** **Roll the dice where the cursor is** and **Show the details of the roll where the cursor is** work on the line with the cursor, and **Roll all the dice of this note again** rolls the blocks too.
- **If another plugin already uses the `dice` block,** the block stays with it, and a notice says so once.
