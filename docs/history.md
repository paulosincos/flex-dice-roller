# The history

Each roll shows in a card, with the note it came from. Click it to see each result with its dice, to copy it, to [edit it](#editing-a-roll), to use its formula, and, in its **…**, to pin it, to save its formula, to show it to your [players](second-screen.md) or to delete it.

- **A new roll** shows on top, and is highlighted for a moment. If the dice tray was hidden, this waits for you to open it, for up to a minute.
- **Sessions:** a new one starts after 4 hours with no roll. The older ones are folded. The title of each one has the times of its first and last rolls, such as `20:13–23:50`.
- **Only this note** shows the rolls of the note that is open.
- **Pinned** rolls stay on top, are never deleted automatically, and stay when you clear the history.
- **Size of the history** in the settings is 500 at first.
- **Write the rolls to a note,** in the **…** above the cards, adds a line for each new roll to a note such as `Dice rolls/Rolls 2026-12-23`. It is only for the device where you turn it on. The folder and the name are in the settings, as **Folder for the roll logs** and **Name of each roll log**, and nothing already in the note is changed.

```markdown
- 21:04 · [[Session 12]] · 1d20+5 → [17]+5 → 22
```

The history is in a file of its own, `history.json`, in the folder of the plugin. If your vault is synced between devices, plugin files included, the history brings together the rolls of all of them. A roll that was taken back stays in the history, marked. Very large rolls keep only the first 20 dice of each result.

## Editing a roll

The bonus was +7 and not +5, or one die was missing? **Edit this roll**, in the menu of a roll and in the cards of the history, changes it and rolls only what is missing.

<img src="./images/edit.png" width="560" alt="The editor of 4d6+5: a line for each part, with its dice. One die was taken out and has a new one in its place, and the bonus is +6.">

- **Each part of the formula has a line.** Write in it, or use − and + in it for the bonus or the number of dice. The trash takes the part out, the **+** between two lines inserts one there, and the **…** moves it. A minus at the start (`-1d8`) subtracts.
- **Select a die to take it out.** With the same text, a new die is rolled in its place. With fewer dice in the text, it is the one that leaves.
- **A die left without a place** can be discarded, or used in another place that needs a die of the same kind.
- **Before you apply it,** each die shows if it stays, moves, is new (`?`) or is discarded.

The result is a new card, "edited from 17", and the first one stays, marked as edited. In a note, the new result shows, with a small pencil in a square after it, and the formula does not change. A `dice+:` writes the new result.

Averages and the rows of a table cannot be edited. The dice are kept for the newest 100 rolls and for the pinned ones, unless the roll is very large.
