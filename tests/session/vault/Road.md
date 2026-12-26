---
danger: 3
---
# The salt road

Four wagons of salt go to the lighthouse of Greyholm, across the marsh.

The oxen smell something: `dice: 1d8!|label(Riding)` and the axle sinks: `dice: wild(1d8!, 1d6!)|label(Strength)|form`

Who sees the lantern? `dice: 1d20+danger|label(Notice)` or `dice: 1d20+5|label(Listen)|signed`

Hours on the road: `dice: 2d6+3|avg|label(Hours)` and miles: `dice: 4d6kh3|label(Miles)|rolls`

Does the rope hold? `dice: 1d2|coin(yn)|label(Rope)` How many times is it pulled? `dice: 1d2!|coin(Pull, Slip)|label(Pulls)`

The sky: `dice: [[Tables#Weather]]|label(Weather)` and the toll: `dice: 1d6+[[Tables#Toll|2]]|label(Toll)`

The same die twice: `dice: 1d6` and `dice: 1d6`

- Pool: `dice: 5d10>=8|label(Pool)`
- Three carts: `dice: repeat(3, 2d6+1)|label(Carts)`
- Old way: `dice: 2d6 + 1d4|diceroller|label(Old)`
