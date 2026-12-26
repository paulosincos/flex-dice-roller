# Ideas

What could come after 1.0, with the notes made so far. The [roadmap](ROADMAP.md) has what is made and decided. **Nothing here is a promise,** and there are no dates: an idea can change, or never be made.

- [A session of rolls in the local network](#a-session-of-rolls-in-the-local-network)
- [The tables of Dice Roller that are not read yet](#the-tables-of-dice-roller-that-are-not-read-yet)
- [The Hunger dice of Vampire V5](#the-hunger-dice-of-vampire-v5)
- [Formulas in plain text](#formulas-in-plain-text)
- [Ready looks for the 3D dice](#ready-looks-for-the-3d-dice)
- [Smaller ideas](#smaller-ideas)
- [Not recommended](#not-recommended)

The [roadmap](ROADMAP.md#after-10) has the order that is suggested.

## A session of rolls in the local network

*On hold. There is a survey of December 2026 and a small trial, and nothing of it is in the plugin.*

People at the same table, each one with their own device and vault, share the rolls that they choose, with no account and no server on the internet.

### What it has to do

- **Only in the local network.** Nothing goes out of it.
- **One device hosts the session, and gives a random code to enter it.** The others find it by themselves with the code. Who hosts controls the session, and does not have to be the game master. The host can be an Obsidian open on a computer with no player, or a simple host in Node, for who is at ease with programming.
- **The vaults can be different.** What the devices share is a roll, and not a note.
- **Everyone goes on using the plugin as usual,** and sends a roll when they want to: to everyone, to one person, or to the second screen.
- **A roll can be made for the others, or sent after it was made.**
- **A roll that comes from another person goes to the history of who receives it,** with the name of the player.
- **A session can be closed and opened again by another host,** with a new code, and everyone goes on as before.
- **Who hosts does not see what is not for them.** The host passes a private roll on, and does not show it or keep it in the history. This is not strict secrecy, and the plugin says so when a person enters: who hosts could see it with some work. It is a game between friends.

### Proposals

These are not decided.

- **A code of about 10 characters in the place of a broadcast.** A page, which is what Obsidian is on a phone, cannot send one. With a fixed port, the code has room for the private address of the host and a secret. A QR code with an `obsidian://` link would open the session on a phone.
- **The host only passes messages on,** and nothing that matters is only there. Each device keeps its own history, and each roll has an id, so one that comes twice is shown once. The same code can run in the plugin and in Node.
- **What a person missed while away** stays in the memory of the host until the session closes, and never in a file.
- **A sign of life** between the host and the others, and a device that connects again by itself. A phone stops Obsidian when another app is open.
- **A private roll goes to a chosen person.** The game master is a role that anyone can have, and the second screen is of who has it. Neither depends on who hosts.
- **A shared roll does not show its formula,** as on the [second screen](docs/second-screen.md), with an option to include it.
- **What comes from another person is data, and is not trusted.** Its shape is checked, and it is always drawn as plain text: a text of a table could be Markdown that runs something in the vault. The path of the note where a roll was made is never sent.
- **The host is a part of the plugin, loaded only on a computer.** This would be an exception to the [rule](ROADMAP.md#phone-tablet-and-computer) of no Node API. The other way is a plugin of its own for the host.

### What is known

- **iPhone:** Obsidian 1.15.1 reaches a plain `http://` address of the local network, [as others measured](https://github.com/aidenlx/zotlit-repo/pull/1011) on an iPhone SE with iOS 18.6. In 2024 [it was blocked](https://forum.obsidian.md/t/bug-ios-17-and-obsidian-1-5-7-cannot-send-http-request-now/77508). No measure of a WebSocket was found. iOS asks for the [permission of the local network](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy), and can refuse the first try before the person answers.
- **Android:** the same measures have a Pixel 7a with Android 17 that reached the local network in November 2026 and did not in December, with no known cause. Android 17 has a [permission](https://developer.android.com/privacy-and-security/local-network-permission) for it, for the apps made for that version.
- **The directory of Obsidian:** its [rules](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins) allow the Node API only in plugins for computers, but some that are listed use it only on a computer and also run on phones. There is an [open question](https://github.com/obsidianmd/obsidian-developer-docs/issues/301) about it. A plugin that uses the network has to say so in its README.
- **A trial with a small host, inside one computer:** a wrong code was refused, a private roll went only to its person, and a host in Node took the place of one in Obsidian. A message went and came back in less than 1 ms in the middle of the measures, also with the window of the host minimized. A roll has from 0.5 to 6 kB. A device does not notice by itself that the host left.
- **Not tried:** a real Wi-Fi, a phone, a guest network that keeps the devices apart, and the firewall of Windows, which may ask before the first session.

### Steps

1. Test the connection on real phones, with a small plugin only for it and a host in Node. Everything else depends on this.
2. The messages, with the host in Node, the plugin as a guest, and the name of the player in the history.
3. The host inside Obsidian, with the code and the QR code.
4. Private rolls, the second screen, and the change of host.

### Open questions

- Does a shared roll show its formula?
- Does the host keep what a person missed, and for how long?
- Is the host in this plugin, or in one of its own?

## The tables of Dice Roller that are not read yet

*Small, with a low risk.* Today these codes stay as plain code, as the [migration guide](docs/migration.md) says.

- **`|xy`:** any cell of the table, but not of its first column. A column with the name `xy` comes first.
- **A formula as the number of rows,** such as `1d4+1[[Loot^id]]`: good for a treasure. The limit of 100 rows stays.
- **`|lookup=`:** another formula in the place of the die of the first header.

All of it is in how a table is read and picked, and in the one place where a code of Dice Roller is refused.

## The Hunger dice of Vampire V5

*Medium, with a low risk.* It is worth a lot for who plays it, and nothing for the others.

- **Today** `4d10>=6 + 2d10>=6[Hunger]` rolls, and counts one success for each die of 6 or more.
- **What lacks:** a pair of tens is worth 4 successes and not 2, a critical with a ten of Hunger is a messy one, and a failure with a 1 of Hunger can be a bestial one.
- **Where:** a function of the engine, [diceglot](https://github.com/paulosincos/diceglot), as `wild` is, a template of the dice tray, and a color for the dice of Hunger.
- **To see first:** if a reroll with Willpower is only the [edit of a roll](docs/history.md#editing-a-roll) that there is today.

## Formulas in plain text

*Large, with a high risk.* A `2d6+3` of a stat block that was pasted would be a roll with no backticks. Other plugins have it.

- **Finding them is the easy part.** A pattern found every die of the samples, in English and in Portuguese. It also found "D10 road", "Model 3D6" and "D4 street".
- **So it is off at first,** and there has to be a way to leave out a word, a part of a note, and a note.
- **The hard part is Live Preview:** the place of each roll, the text that is being edited, and other plugins that draw dice in the same text.
- **In two steps:** only Reading view, which is medium, and then Live Preview, if the first one is used.

## Ready looks for the 3D dice

*Medium, with a medium risk.* Some fonts and finishes to choose from, besides the [colors](docs/dice-3d.md#colors-of-the-3d-dice). The faces already take a drawing in the place of a number, as the narrative dice do. Every look has to be read well in each color, and be as fast as today on a phone.

## Smaller ideas

- **Templates of the dice tray shared as text,** to copy one from a vault and paste it in another.
- **Functions of dice made by other plugins,** besides the ones that a formula has today.
- **A short way to write the weight of a row or of an item,** if someone asks for it. A [die column with ranges](docs/tables.md) already gives a row more chances, but a list has no way. A `^2` at the end of an item cannot be the way: for Obsidian it is the id of a block.

## Not recommended

These were looked at, and cost more than they give.

- **Queries of Dataview,** as `dv(...)` in Dice Roller. Tags and the numbers of a note work with no other plugin, and only a free query would need it.
- **Packs of pictures for the dice, made by people.** They need a format, checks and help for who makes them.
