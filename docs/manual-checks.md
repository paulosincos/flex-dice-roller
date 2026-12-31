# Manual checks

What a program cannot check, for a person to check on a real device. `npm run test:app` does the rest: it opens the plugin in an Obsidian of its own, with a copy of `tests/vault`, also with the emulation of a phone.

To prepare: install the plugin in a new vault, and copy the notes of `tests/vault` into it. Each list says which note it uses.

When something is not as written, open an issue with the device, the version of Obsidian, the version of the plugin and the formula.

## On each system

Mark what you checked, with the device:

| | Windows | macOS | Linux | iPhone | iPad | Android phone | Android tablet |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Checked | | | | | | | |

- [ ] The plugin turns on, and the console shows no error (Ctrl+Shift+I, or Cmd+Option+I, on a computer).
- [ ] The notes `rolls` and `tables`: every roll shows its formula, in Reading view and in Live Preview, and a click rolls it.
- [ ] "Open dice tray", "Roll dice…", "Edit this roll" and the settings open, and can be used from the start to the end.
- [ ] With a light and with a dark theme, the text of the rolls and of the cards is easy to read.
- [ ] After the plugin is updated, the settings, the saved formulas and the history are all there.
- [ ] On a Mac: Cmd+click on a roll that comes from a table opens the table, and Option+click on a roll shows its average.
- [ ] With VoiceOver, TalkBack or NVDA: a roll is read as a button with its result, a new result is read out once, and the panel, the dialog and the editor can be used without looking.
- [ ] On a phone and on a tablet: all of the lists below, but for the ones of a computer.

## Rolls in a note

With the notes `rolls` and `results`, in Reading view and in Live Preview:

- [ ] A tap on a roll makes a new one, and the icon turns.
- [ ] No roll goes out of the page, and a roll of several lines is easy to read.
- [ ] A drag that starts on a roll scrolls the note, and does not roll.
- [ ] Two quick taps on a roll in Reading view do not open the note to write.
- [ ] In Live Preview, a tap at the end of a line with a long roll puts the cursor there, and the keyboard can write after the roll.
- [ ] In Live Preview, a tap on a roll in a table rolls it, and does not open the cell to write.
- [ ] A tap on the row with a warning sign says what is wrong with the table.
- [ ] `dice: 1d8+2|label(⚔️ Fighting)` shows the emoji and the text, and a touch rolls it.
- [ ] After Obsidian is closed and opened, a note shows its formulas and no result, but for the averages and the `dice+:`.

## Details and menu

With the note `details`, in Reading view and in Live Preview:

- [ ] Touch and hold a roll: the details open, the roll does not change, no text is selected, the menu of the system does not open and the keyboard stays closed. **If text is selected in Live Preview, say so in the issue:** the default of "When a roll is clicked" then has to change.
- [ ] The details stay when the finger goes up, "Roll again" rolls without closing them, and the back button of the phone closes them.
- [ ] The first roll with a tap shows, once, "Touch and hold a roll to see its dice and more actions."
- [ ] A roll made with advantage from the menu has a small pencil in a square after the result, and the next click takes it away.

## Results written in the note

- [ ] A tap on the `dice+:` of the note `details` writes the result with a pin, and "Undo" takes it back. Close Obsidian and open it: the result is the same.
- [ ] A tap on `2d1` in the note `results` writes `2d1 → [1, 1] → 2`, and "Undo" in the notice puts the roll back. In both views.
- [ ] Three equal `dice-mod: 1d6`, each in its own paragraph, in both views: click the first, wait, and click the second. Each result is in the place of its own code.
- [ ] The same, with the second click while the dice of the first are in the air.

## Texts and blocks

With the note `picks`, in Reading view and in Live Preview:

- [ ] A text of several lines is in a box as wide as the note, and can be read without moving the page to the side. A touch on its link opens the note it came from, and does not roll.
- [ ] In the block, a touch anywhere in a line rolls it, and touching and holding it opens its details. "Roll all" throws all the dice together.
- [ ] In Live Preview, the button of Obsidian that edits the block is not over "Roll all".

## Dice tray

With the note `roller`:

- [ ] "Open dice tray": on a phone the roller is at the bottom, nothing is behind the bar of the system, and at least half of the panel is for the cards. On a tablet the roller is on top.
- [ ] The buttons of the dice write in the field and the keyboard stays closed. With the text of the system at its largest size, no button is cut.
- [ ] The dice, the buttons of the game and the saved formulas sink for a moment under the finger.
- [ ] A touch on the field opens the keyboard, and only the field, what is wrong with the formula and "Roll" show above it. "Roll" rolls at the first touch and closes the keyboard, and the new card is on top.
- [ ] The saved formulas start folded. A touch on their title opens them, and they are still open after Obsidian is closed and opened.
- [ ] Touch and hold a saved formula: the menu opens and the formula does not roll.
- [ ] "Roll dice…" opens with the keyboard closed, and its star saves the formula, which shows there at once.
- [ ] With the note open to write, a formula of the dice tray goes to the note with "Insert this formula in the note", in the "…" on top, and is a roll at once.
- [ ] The list scrolls with a finger, and a swipe to the side still closes the sidebar.

## Templates

- [ ] In the "…" of the dice tray, choose each template: the buttons of the game are over the dice, all of them fit, and no text is cut. What does not fit is in the "…" beside the field.
- [ ] Genesys, Star Wars, Successes and Call of Cthulhu: the colors and the shapes of the dice are easy to tell apart, and each button writes its die.
- [ ] With Vampire (V5) and `6` in the field, two touches on "Hunger die" give `hunger(4d10>=6, 2d10>=6)`, the two buttons show 4 and 2, three touches on "Difficulty" put a 3 in the formula and in the button, and the Hunger dice are red when they are thrown.
- [ ] The button with the flame changes the last die at each touch, and shows `∞`, or `1×` with the Dice Roller notation. With the Avrae one it writes `1d6e6`.
- [ ] With Savage Worlds and the field empty, "Wild die" opens the list of trait dice in sight, and the keyboard stays closed.
- [ ] Touches on **Coin** go round yes or no, + or −, heads or tails, and no coin, and the formula that was there comes back in the end.
- [ ] "New template", in the same menu: make one with a button of your own and a ready one, change their order with a touch, and save it. The keyboard does not cover the field that is being typed.

## History

- [ ] A new roll opens the place of its card on top, the ones below go down with no jump, and it is lit for a moment.
- [ ] A tap opens and closes a card, "Copy" and "Use formula" work, and the keyboard does not open.
- [ ] Turn on "Write the rolls to a note" and roll: the line is in the note. In another device with the same vault, it is off.
- [ ] With the vault synced to another device, plugin files included: roll on both, and see the rolls of both in the history of each one.

## Edit a roll

With the note `edit`:

- [ ] Touch and hold `3d6+5`, then "Edit this roll": the window opens with the keyboard closed, and all of it can be reached by scrolling.
- [ ] "+" on the bonus and "Apply": the result goes up by 1 and the dice are the same.
- [ ] A touch on a die strikes it through, with a `?` in its place. "Apply" changes only that one.
- [ ] The trash and the + between the parts are easy to touch and cannot be confused with − and +.
- [ ] With a light and with a dark theme, the line above "A die that lost its place" is not taken for one that inserts a part.
- [ ] With the keyboard open, the field being written and its dice are in sight, and "Apply" can be reached.
- [ ] A roll made before Obsidian was closed can be edited from its card.

## 3D dice

With the note `dice`:

- [ ] A touch on `2d6+1d20` throws three dice, with no change in the settings. They look like dice that roll on a table, move smoothly, stop near the roll, go with it when the note scrolls, and show the faces of the result.
- [ ] At the first roll of a note, the formula stays while the dice are in the air.
- [ ] The dice never cover the roll that was touched, and are not over the bar of Obsidian, also when the roll is at the bottom of the screen.
- [ ] A second touch while they move shows the result at once. Scrolling and touching work while they are on the screen.
- [ ] In the dice tray, the arrow of a card throws the dice over the formula field, with one line of dice and with two (`1d8+1d20+1d6+1d4+1d100`), and no button covers them. In the dialog, with the keyboard open, they are in sight.
- [ ] `1d2|coin(yn)`, `1d2|coin(ht)` and `1d7`: the coin and the spinner move smoothly, and the word or the number of the result can be read in them.
- [ ] `1d2!|coin(yn)` until it says Yes: another coin comes after the first, and the result has every face, such as `Yes, No`.
- [ ] `1d2|coin(+-)` and `4dF`: the + and the − stop in the middle of the coin and of the die. In the narrative dice, each symbol is in the middle of its face.
- [ ] `4d6!dl1` until a die shows a 6: the tip of a small flame rises from behind that die, does not cover the result, and is fainter on a dropped die. The movement is smooth.
- [ ] On a slow device, the second roll says that it stops throwing the dice.

With "reduce motion" on in the system, or the battery saver of a phone that has the same effect:

- [ ] No dice are thrown, a new card is only lit, and **Throw 3D dice** in the settings says why. **Throw them anyway** throws them, and another device of the same vault does not change.
- [ ] A tap on a roll of a note: the old result goes away, and the new one shows a moment later.

## Settings

- [ ] "Show the dice icon" has its color beside the switch, both easy to touch, and the color of the system can be chosen. The small arrow goes back to the first color.
- [ ] A number that is changed has the small arrow beside it, and the name of the setting can still be read.
- [ ] **Dice colors** opens a window where each rule is one line. A new rule can be made, moved and deleted, with the lists and the colors of the system, and the keyboard does not cover the field being written.
- [ ] "From the end" in a rule has its number beside it, and both can be used with the keyboard open.
- [ ] With a rule for the highest face, the die changes color only when it stops.
- [ ] In a vault that has Dice Roller, the first opening asks if the notes are to be checked. Its two buttons are easy to touch, and "Not now" is for good.
- [ ] "Check dice rolls in this vault", in a vault with many notes: the window opens at once, the bar moves, and "Cancel" answers to the first touch.

## Second screen

On a computer with a second monitor, with TTRPG Tools - Player Screen on and the note `rolls`:

- [ ] "Roll on the second screen", in the menu of a roll, with the window of the players closed: it opens, the dice fall on it, and what you type still goes to your note.
- [ ] "Change and roll", in the menu of a roll, has the button of the second screen too, and the changed roll goes there.
- [ ] Put that window on the second monitor, full screen, and send another roll: the dice and the total can be read from the other side of the table.
- [ ] Send `wild(2d6!, 1d6!)`: each result is as large as a single one.
- [ ] "Show on the second screen", in a card of the history: the dice stop on the faces of the card.

## Other plugins

With Initiative Tracker or Fantasy Statblocks on, and Dice Roller off:

- [ ] A combat rolls its initiatives, and the dice of a stat block roll at a click.
