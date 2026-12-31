# Qué escribir en cada juego

Ejemplos para copiar en una nota. La [bandeja de dados](tray.md#plantillas) tiene una plantilla con los botones de cada uno de estos juegos. Los nombres de los juegos pertenecen a sus dueños, y este plugin no está hecho ni aprobado por ellos.

## D&D, Pathfinder y otros juegos de d20

| Para | Escribes |
| --- | --- |
| Una prueba | `dice: 1d20+5` |
| Ventaja, desventaja | `dice: 2d20kh1+5`, `dice: 2d20kl1+5` |
| Un ataque con su daño | `dice: each({1d20+5[Ataque], 2d6+3[Daño]})` |
| Un arma grande, que repite un 1 o un 2 una vez | `dice: 2d6ro<2+3` |
| Puntuaciones de característica | `dice: repeat(6, 4d6dl1)` |
| Una bola de fuego | `dice: 8d6` |
| Un crítico con un 19 o un 20 | `dice: 1d20cs>19+5` |

Con `des: 3` en las propiedades de la nota del personaje, `dice: 1d20+des` lo usa.

## Savage Worlds

| Para | Escribes |
| --- | --- |
| Un chequeo, con un d8 y el dado salvaje | `dice: wild(1d8!, 1d6!)+2` |
| Un chequeo de un extra | `dice: 1d8!` |
| Tres disparos con un dado salvaje | `dice: wild(3d8!, 1d6!)+2` |
| Daño | `dice: 2d6!+1` |
| Un chequeo con un d6 de Convicción | `dice: wild(1d8!, 1d6!)+1d6!+2` |

Un fallo crítico aparece en rojo, con un aviso. La [notación](notation.md#savage-worlds) explica cuándo ocurre.

## Fate

| Para | Escribes |
| --- | --- |
| Una tirada con una habilidad de +2 | `dice: 4dF+2` |
| Solo los dados | `dice: 4dF\|rolls` |

## Powered by the Apocalypse, Traveller y otros juegos de 2d6

| Para | Escribes |
| --- | --- |
| Un movimiento | `dice: 2d6+1` |
| Ventaja, desventaja | `dice: 3d6kh2+1`, `dice: 3d6kl2+1` |

## Daggerheart

| Para | Escribes |
| --- | --- |
| Los dados de la dualidad | `dice: 1d12[Esperanza]+1d12[Miedo]+2\|rolls` |
| Ventaja, desventaja | `dice: 1d12[Esperanza]+1d12[Miedo]+1d6`, `dice: 1d12[Esperanza]+1d12[Miedo]-1d6` |

## Call of Cthulhu

| Para | Escribes |
| --- | --- |
| Una prueba | `dice: 1d100` |
| Un dado de bonificación, dos de penalización | `dice: bonus(1)`, `dice: penalty(2)` |
| Daño | `dice: 1d10+1d4` |

El resultado no se compara con la habilidad. La [notación](notation.md#call-of-cthulhu) explica cómo se tiran los dados.

## Vampiro

La quinta edición, con sus dados de Ansia.

| Para | Escribes |
| --- | --- |
| Una reserva de seis dados, dos de ellos de Ansia | `dice: hunger(4d10>=6, 2d10>=6)` |
| La misma, contra una dificultad de 3 | `dice: hunger(4d10>=6, 2d10>=6, 3)` |

El resultado dice si es un éxito crítico, un crítico conflictivo o un fallo bestial, como explica la [notación](notation.md#vampiro). Para repetir dados con Fuerza de Voluntad, [edita la tirada](history.md#editar-una-tirada) y selecciona hasta tres dados normales: se tiran otros nuevos en su lugar.

## Genesys y Star Wars

| Para | Escribes |
| --- | --- |
| Dos dados de habilidad, uno de pericia y dos de dificultad | `dice: 2g1y2p` |
| El dado de la Fuerza | `dice: 1w` |

Las letras están en [dados narrativos](notation.md#dados-narrativos).

## Juegos que cuentan éxitos

| Para | Escribes |
| --- | --- |
| Shadowrun: d6, 5 o más | `dice: 12d6>=5` |
| Year Zero: d6, solo el 6 | `dice: 5d6>=6` |
| Vampiro: d10, 6 o más | `dice: 6d10>=6` |
| Chronicles of Darkness: d10, 8 o más, y el 10 explota | `dice: 6d10>=8!` |

## En cualquier juego

| Para | Escribes |
| --- | --- |
| Una fila de una tabla aleatoria, o un elemento de una lista | `dice: [[Tesoro]]` |
| Alguien de las notas con una etiqueta | `dice: #npc\|link` |
| Un nombre en lugar de la fórmula | `dice: 1d8+2\|label(⚔️ Espada)` |
| Un resultado que se queda en la nota | `dice+: 1d100` |
| Un resultado que sustituye al código | `dice-mod: 3d6*10` |
