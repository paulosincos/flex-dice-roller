# Notación de dados

El plugin admite cuatro notaciones. Esta página trata de la notación predeterminada, y [las otras](#las-notaciones) están al final.

Es la notación de la [referencia de dados de Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). **Toda fórmula que documenta funciona aquí y da el mismo resultado**, excepto algunos `[[...]]` que se leen como tablas (mira [Tabla o tirada incrustada](tables.md#tabla-o-tirada-incrustada)). Lo que añade este plugin está marcado abajo como **extensión**, y nunca cambia lo que significa una fórmula de Roll20. Las funciones de la mesa virtual de Roll20, como `?{...}`, `@{...}`, `#macro` y `/roll`, no se admiten. Las tiradas incrustadas en `[[...]]` sí: mira [Tabla o tirada incrustada](tables.md#tabla-o-tirada-incrustada).

La [página de la notación Roll20](https://github.com/paulosincos/diceglot-roll20/blob/main/docs/notation.md), en inglés, tiene todas las reglas, extensiones y diferencias.

## Dados y cálculos

| Escribes | Qué significa |
| --- | --- |
| `1d20`, `d20` | Un dado de veinte caras. |
| `4dF` | Dados Fate: -1, 0 o +1 cada uno. |
| `2d%` | Dados de porcentaje, lo mismo que `2d100`. Extensión. |
| `(1d4)d6` | Tira 1d4 para decidir cuántos d6 tirar. |
| `[[2d6]]d5` | Una tirada incrustada: tira 2d6 para decidir cuántos d5 tirar. También puede ser las caras (`1d[[2d4]]`) o el objetivo (`3d6>[[1+3]]`). |
| `+ - * /` | Las operaciones de siempre. `7/2` es 3.5: nada se redondea automáticamente. |
| `%`, `**` | Resto y potencia. `2**3` es 8. |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Redondeo y valor absoluto. `floor(7/2)` es 3. |
| `max(x, ...)`, `min(x, ...)` | El resultado más alto o el más bajo. Extensión. |

## Modificadores

Escribe los modificadores justo después de los dados, sin espacio: `2d6kh1`. Actúan en un orden fijo, sea cual sea el orden en que los escribas.

| Escribes | Qué hace |
| --- | --- |
| `1d6!` | Explota: un dado que muestra su cara más alta tira un dado más, una y otra vez. `!3` explota con un 3, y `!>5` con un 5 o un 6. |
| `1d6!!` | Explota, sumándolo todo en el mismo dado. |
| `1d6!p` | Explosión penetrante: a cada dado extra se le resta 1. |
| `2d6r1` | Repite un 1 hasta que sale otro número. Sin un número, repite la cara más baja. |
| `2d6ro1` | Repite un 1 solo una vez. |
| `4d6kh3`, `4d6k3` | Conserva los 3 dados más altos. `kl` conserva los más bajos. |
| `4d6dl1`, `4d6d1` | Descarta el dado más bajo. `dh` descarta el más alto. |
| `5d10>7` | Cuenta los dados de 7 o más, en vez de sumarlos. `<7` cuenta 7 o menos y `=7` cuenta exactamente 7. |
| `3d6>4f1` | Cuenta los dados de 4 o más, y quita un éxito por cada 1. |
| `1d20cs>19` | Colorea un 19 o un 20 como un acierto crítico. `cf<3` colorea un fallo. El total no cambia. |
| `5d6m` | Marca los valores que aparecen 2 o más veces. `m3` necesita 3. |
| `5d6mt` | El total es cuántos valores distintos aparecen 2 o más veces. |
| `4d6s` | Muestra los dados en orden ascendente. `sd` es descendente. |

**`>` y `<` incluyen el número:** `3d6>3` cuenta 3, 4, 5 y 6. Un objetivo que se tira va entre paréntesis: `5d6>(1d6)`. Extensión.

## Grupos

Un grupo `{ }` junta tiradas, para conservarlas, descartarlas o contarlas. Sin un modificador, las suma.

| Escribes | Qué significa |
| --- | --- |
| `{4d6+2d8, 3d20+3}kh1` | Con comas, se comparan los totales de las partes. Este ejemplo conserva el total más alto. |
| `{4d6+3d8}k4` | Sin coma, se comparan los dados. Este ejemplo conserva los 4 dados más altos de todos. |
| `{3d20+5}>21` | Cuenta los dados que, con el +5, llegan a 21 o más. |

## Etiquetas y texto libre

- **Una etiqueta** `[texto]` es un comentario que se muestra con los dados: `1d20+5[Ataque]`. Al final de un elemento de `each` o de un grupo, da nombre a ese resultado.
- **Un texto libre** después de un espacio no cambia el resultado: `1d20+5 Iniciativa`. Cuando una parte parece una tirada, como el `+ 2d6` de `1d8 cortante + 2d6`, un aviso después del resultado dice que no se ha tirado. Con una barra invertida delante del texto (`1d8 \ cortante + 2d6`), no hay aviso.
- **Un texto que parece notación es un error.** Roll20 ignora en silencio el `kh3` de `4d6 kh3` y suma los cuatro dados. Aquí, júntalo a la fórmula (`4d6kh3`), o escribe una barra invertida delante si es un comentario (`4d6 \ kh3`).
- **Algunos textos no funcionan en una nota:** un `|` empieza una marca, y un código con `](`, `#palabra` o `dv(` fuera de un `[[...]]` sigue siendo código normal.

## Listas de resultados

**Extensión.** Una fórmula puede dar varios resultados, y cada operación se aplica a cada uno:

```
repeat(3, 1d6)       3 resultados
repeat(3, 1d6)+2     3 resultados, cada uno con +2
{repeat(3, 1d6)}kh1  el más alto de ellos
```

| Función | Qué hace |
| --- | --- |
| `repeat(n, x)` | Vuelve a tirar `x` `n` veces (de 1 a 100), un resultado cada una. |
| `each(x)` | Abre `x` en sus partes. `each({1d20, 1d12, 1d8}kh2)` da los dos dados conservados como dos resultados. |
| `wild(trait, wild)` | Un chequeo de [Savage Worlds](#savage-worlds). |
| `hunger(normal, hunger)` | La reserva de d10 de [Vampiro](#vampiro), con sus dados de Ansia. Un tercer argumento es la dificultad. |
| `bonus(n)`, `penalty(n)` | Un d100 con `n` dados de bonificación o de penalización, de 1 a 10, como en [Call of Cthulhu](#call-of-cthulhu). |

Cada dado escrito se tira una vez. En `repeat(3, 1d6)+1d4`, el mismo 1d4 se suma a los tres resultados. Para tirar uno para cada uno, escríbelo dentro: `repeat(3, 1d6+1d4)`.

## Savage Worlds

| Escribes | Qué es |
| --- | --- |
| `dice: wild(1d8!, 1d6!)+2` | Un rasgo d8 con un dado salvaje d6 y una bonificación de +2. Se conserva el dado más alto. |
| `dice: wild(3d8!, 1d6!)+2` | Un ataque con Cadencia de Fuego 3: tres dados del rasgo y un dado salvaje, conservando los tres más altos como tres resultados. |
| `dice: wild(1d8!, 1d6!)+1d6!+2` | El primer chequeo con un d6 de Convicción. Los dados extra van después de la función, y no dentro de ella. |

Es un **fallo crítico** cuando el dado salvaje muestra un 1 natural **y** más de la mitad de todos los dados, contando el salvaje, también lo muestra:

| Dados del rasgo | Dónde tiene que salir un 1 |
| --- | --- |
| 1 | en el dado salvaje y en el del rasgo |
| 2 | en el dado salvaje y en 1 del rasgo |
| 3 o 4 | en el dado salvaje y en 2 del rasgo |

Los dados extra de una explosión no cuentan. El resultado aparece en rojo, con un aviso: `3 - Fallo crítico`. Si no, un chequeo no tiene color.

## Vampiro

La quinta edición de Vampiro: La Mascarada, donde los dados de Ansia ocupan el lugar de algunos dados de la reserva.

| Escribes | Qué es |
| --- | --- |
| `dice: hunger(4d10>=6, 2d10>=6)` | Una reserva de seis dados, dos de ellos de Ansia. El resultado es el número de éxitos. |
| `dice: hunger(4d10>=6, 2d10>=6, 3)` | La misma reserva contra una dificultad de 3. |
| `dice: hunger(6d10>=6, 0d10)` | Una reserva sin Ansia. |

Cada dado con 6 o más es un éxito, y cada par de 10 vale cuatro éxitos en vez de dos. El `>=6` marca los éxitos en los detalles, y `hunger(4d10, 2d10)` da el mismo resultado. Los dados tienen que ser d10.

| Aviso | Cuándo | Color |
| --- | --- | --- |
| **Éxito crítico** | La prueba sale con un par de 10, y ningún 10 está en un dado de Ansia. | Verde |
| **Crítico conflictivo** | La prueba sale con un par de 10, y algún 10 está en un dado de Ansia. | Azul |
| **Fallo bestial** | La prueba falla con un 1 en un dado de Ansia. | Rojo |

Sin dificultad, basta con un éxito. Por eso un `2` con un 1 en un dado de Ansia no tiene aviso, y es un fallo bestial si la dificultad era mayor: escribe la dificultad para que el aviso la tenga en cuenta. No se puede usar el promedio, porque los éxitos se cuentan dado a dado.

## Call of Cthulhu

`bonus(1)` tira dos dados para las decenas y uno para las unidades, y usa la decena más baja. `penalty(1)` usa la más alta. El dado que no se usó aparece como descartado: `bonus(1)[~~70~~, 40, 3] → 43`. Unas decenas de 00 con un 0 son 100, el peor resultado.

`1d20+bonus`, sin paréntesis, sigue siendo el número `bonus` de tu nota.

## Dados narrativos

Los dados de Genesys y Star Wars, escritos como en Dice Roller: `dice: 2g1y1p` son dos dados de habilidad, uno de pericia y uno de dificultad.

| Dado | Caras | Letras (mayúsculas o minúsculas) | Palabras (minúsculas) |
| --- | --- | --- | --- |
| Habilidad | 8 | `g`, `a` | |
| Pericia | 12 | `y`, `p` (mira abajo) | `pro` |
| Dificultad | 8 | `p`, `d` | `diff` |
| Desafío | 12 | `r`, `c` | |
| Beneficio | 6 | `b` | `boo` |
| Complicación | 6 | `s`, `k` | `sb`, `blk` |
| Fuerza | 12 | `w`, `f` | |

- **`p` es pericia** cuando la fórmula tiene una `a`, una `c` o una `d` en cualquier lugar, como en `1a2p`, y dificultad en los demás casos, como en `2g1y1p`.
- **Sin un número, es un solo dado:** `ggp` son dos dados de habilidad y uno de dificultad. Un dado solo necesita su número: `1w`.
- **Toda la fórmula tiene que ser de dados narrativos,** sin cálculos: `2g1y+1` es un error. Una fórmula guardada o un número de la nota con el mismo nombre, como `cab`, tiene prioridad sobre los dados.

El resultado lista lo que queda después de que los símbolos se anulen, como `2 Éxito, 1 Amenaza, 1 Triunfo`, o "Nada". El triunfo también cuenta como un éxito, y la desesperación como un fracaso. Un resultado con un triunfo es verde, uno con una desesperación es rojo, y uno con los dos es azul.

## Las notaciones

La notación define cómo se lee una fórmula. Elígela en **Opciones → Flex Dice Roller → Notación de dados**, o termina la fórmula de una única tirada con una marca, como en `2d6|fvtt`.

| Notación | Marca | Qué es |
| --- | --- | --- |
| **Avrae** | `\|avrae` | La notación de [Avrae](#avrae), el bot de Discord, sin nombres, tablas ni tiradas incrustadas dentro de una fórmula. |
| **Básica**, que no está en los ajustes | `\|basic` | [Solo dados y cálculos](#básica), como en `(1d6+2)*2`. |
| **Dice Roller** | `\|diceroller` | La notación del plugin Dice Roller, sin grupos, funciones ni tablas en las fórmulas. Sigue a Dice Roller 11.4.2, con [algunas diferencias](migration.md#distinto-de-dice-roller). |
| **Foundry VTT** | `\|fvtt` | La notación de [Foundry VTT](#foundry-vtt), en la que un nombre necesita un `@`, y sin tablas ni tiradas incrustadas dentro de una fórmula. |
| **Roll20** (la predeterminada) | `\|roll20` | La [notación de arriba](#notación-de-dados). |
| **Rollem** | `\|rollem` | La notación de [Rollem](#rollem), el bot de Discord, sin nombres, tablas ni tiradas incrustadas dentro de una fórmula. |
| **RPG Dice Roller** | `\|rpgdiceroller` | La notación de la biblioteca de JavaScript [RPG Dice Roller](https://github.com/paulosincos/diceglot/blob/main/docs/notations/rpgdiceroller.md), sin fórmulas guardadas, tablas ni tiradas incrustadas dentro de una fórmula. |

```markdown
`dice: 1d6!|diceroller` explota una vez, y `dice: 1d6!|roll20` explota sin límite.
```

- Una marca tiene prioridad sobre el ajuste. También funciona en las fórmulas guardadas, en la ventana de tiradas y en el historial.
- Los dados narrativos funcionan con cualquier notación y no necesitan marca.
- `|obsidiandiceroller` es el nombre completo de `|diceroller`, y los dos funcionan.
- **Cantidad predeterminada de dados** y **Cantidad predeterminada de caras**, en **Notación Dice Roller** de los mismos ajustes, son los valores que se usan cuando la fórmula no los indica: `d6` tira un dado, y `3d` tiene 100 caras. Cada una es un número entero de 1 o más. La notación Roll20 no usa estos ajustes, y `3d` es un error en ella.
- Si una fórmula no es válida en una notación pero sí en otra, el error te dice qué marca añadir.

### Avrae

Para quien juega en Discord con Avrae, o copia fórmulas de ahí:

| Escribes | Qué hace |
| --- | --- |
| `2d20kh1`, `4d6pl1` | Conserva el dado más alto, o descarta el más bajo. |
| `4d6k>3`, `4d6p1` | Conserva los dados por encima de 3, o descarta los que son 1. |
| `4d6ro<3`, `4d6rr1` | Vuelve a tirar una vez los dados por debajo de 3, o vuelve a tirar cada 1 hasta que no quede ninguno. |
| `2d8ra8`, `2d8e8` | Un dado más si sale un 8, o uno más por cada 8, también los de los dados nuevos. |
| `4d6mi2`, `4d6ma5` | Un valor más bajo pasa a ser 2, o uno más alto pasa a ser 5. |
| `(2d8, 1d12 + 1)kh1` | Compara el total de cada parte, y conserva el más alto. |
| `1d20 + 4 >= 13` | Vale 1 cuando es verdad, y 0 cuando no lo es. |
| `7 // 2`, `7 % 2` | Divide y redondea hacia abajo, o da el resto de la división. |
| `2d6 [frío]`, `1d20 sigilo` | Una etiqueta, y un comentario, que es cualquier texto después de un espacio. |

```markdown
`dice: 4d6mi2kh3 + 2d6 [frío]|avrae` y `dice: (2d8, 1d12 + 1)kh1|avrae`
```

- **`k3` conserva los dados que son 3.** Para los tres más altos, escribe `kh3`.
- **El total no tiene decimales:** `7 / 2` es 3.
- **`adv` y `dis` los lee el bot,** y aquí son solo un comentario, como dice un aviso después del resultado. Escribe `2d20kh1` o `2d20kl1`.
- **Un modificador después de un espacio es un error,** como en `4d6 kh3`. Júntalo a los dados, o escribe una barra invertida delante si es un comentario.

Sigue la documentación pública de los dados de Avrae, y no se comparó con tiradas hechas por el bot. La [página de la notación Avrae](https://github.com/paulosincos/diceglot-avrae/blob/main/docs/notation.md), en inglés, tiene todas las reglas y diferencias.

### Básica

Para quien solo quiere dados, números enteros, `+`, `-`, `*`, `/` y paréntesis. Lo demás es un error: modificadores, etiquetas, comentarios, nombres y funciones.

```markdown
`dice: (1d6+2)*2|basic`
```

Solo funciona con su marca, en una tirada cada vez, y no está en los ajustes. La [página de la notación básica](https://github.com/paulosincos/diceglot/blob/main/docs/notations/basic.md), en inglés, tiene todo lo que lee.

### Foundry VTT

Para quien juega en Foundry VTT, o copia fórmulas de ahí:

| Escribes | Qué hace |
| --- | --- |
| `1d6x`, `1d6xo` | Explota sin límite, o solo una vez. `x>=5` explota con un 5 o un 6. |
| `5d10cs>=8` | Cuenta los dados de 8 o más. `cf` cuenta los fallos. |
| `4d6kh3`, `4d6dl1` | Conserva los 3 dados más altos, o descarta el más bajo. |
| `2d6r<3`, `2d6rr<3` | Vuelve a tirar un dado una vez, o hasta que no cumpla la condición. |
| `4d6min2`, `4d6max5` | Un valor más bajo pasa a ser 2, o uno más alto pasa a ser 5. |
| `{1d20, 10}kh` | Compara el total de cada parte, y conserva el más alto. |
| `4df`, `3dc` | Dados Fate, en minúsculas, y monedas, que cuentan las caras. |
| `1d20 + @des` | Un número de la nota, o una fórmula guardada: su nombre va después de un `@`. |
| `2d6[fuego]`, `1d20 # Sigilo` | Una etiqueta, y un comentario, que necesita el `#`. |

```markdown
`dice: 5d10x10cs>=8|fvtt` y `dice: {1d20, 10}kh + 3 # Sigilo|fvtt`
```

**`>` y `<` dejan fuera el número,** y en la notación Roll20 lo incluyen: `5d10cs>8` cuenta solo 9 y 10. Escribe `>=` para estar seguro en las dos.

**Lo que ningún dado puede mostrar no hace nada,** como el `x10` de `3d6x10`, y un aviso después del resultado lo dice. Un `min` o un `max` sin número es un error.

Sigue la documentación pública de Foundry VTT, y no se comparó con tiradas hechas en él. Lo que hace cuando esa documentación no es clara está en la [página de la notación Foundry VTT](https://github.com/paulosincos/diceglot-fvtt/blob/main/docs/notation.md), en inglés, con todas las reglas y diferencias. Los valores de una hoja de personaje de Foundry VTT, como `@abilities.dex.mod`, no están en tu bóveda, así que usa los nombres de tu nota.

### Rollem

Para quien juega en Discord con Rollem, o copia fórmulas de ahí:

| Escribes | Qué hace |
| --- | --- |
| `4d6k3`, `4d6d1` | Conserva los 3 dados más altos, o descarta el más bajo. `kl` conserva los más bajos, y `dh` descarta los más altos. |
| `5d6!`, `5d10!9` | Explota sin límite con la cara más alta, o con un 9 o más. |
| `7d10>>8`, `7d10<<2` | Cuenta los dados de 8 o más, o de 2 o menos. |
| `5d6++1`, `3d10--2` | Suma 1 a cada dado, o le quita 2 a cada uno. |
| `4#1d20+2` | Tira cuatro veces, con un resultado para cada una. |
| `B4`, `G3`, `W6!` | Burning Wheel: cuenta los dados de 4 o más, de 3 o más, o de 2 o más. Con `!`, explotan. |
| `5d8aro` | Vuelve a tirar todos los dados, y los suma, mientras todos muestren el mismo número. |
| `1d20+3 >= 12` | Vale 1 cuando es verdad, y 0 cuando no lo es. Va al final de la fórmula. |
| `4dF`, `1d20 sigilo` | Dados Fate, y un comentario, que es cualquier texto después de un espacio. |

```markdown
`dice: 4#1d20+2|rollem` y `dice: (5d6++1)>>6|rollem`
```

**Una fórmula que podría tener dos resultados es un error,** porque la documentación de Rollem no dice cuál es el correcto. Los paréntesis lo resuelven: `(7d10>>8)+2`, y no `7d10>>8+2`.

**Un modificador después de un espacio también es un error,** como en `5d6 k3`. Júntalo a los dados, o escribe una barra invertida delante si es un comentario.

Sigue la documentación pública de Rollem, y no se comparó con tiradas hechas por el bot. La [página de la notación Rollem](https://github.com/paulosincos/diceglot-rollem/blob/main/docs/notation.md), en inglés, tiene todas las reglas y diferencias.
