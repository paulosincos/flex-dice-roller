# Tiradas en las notas

Una tirada es un texto entre acentos graves que empieza por `dice:`. Muestra su fórmula, y un clic la tira. Nada se tira antes de que hagas clic.

Funciona en el modo de edición (Live Preview) y en el modo de lectura. Pasa el ratón por encima de un resultado, o mantenlo pulsado, para ver [cada dado tirado y más acciones](#detalles-y-menú). Pon el cursor dentro de una tirada para editar su fórmula. Una tirada conserva su resultado mientras editas a su alrededor, y también cuando cierras la nota y la abres de nuevo, hasta que se cierra Obsidian. Para guardar un resultado de forma definitiva, usa [`dice+:`](#conservar-un-resultado-en-la-nota).

Un resultado es **verde** cuando un dado que cuenta muestra su cara más alta, **rojo** cuando uno muestra la más baja, y **azul** cuando pasan las dos cosas. Donde se ven los dados, cada uno de ellos tiene también un signo: ▲ para la cara más alta y ▼ para la más baja. Un dado descartado aparece ~~tachado~~.

| Escribes | Obtienes |
| --- | --- |
| `dice: 1d20+5` | Un dado de veinte caras más 5. |
| `dice: 4d6dl1` | Cuatro dados de seis caras, descartando el más bajo. |
| `dice: 2d20kh1` | Dos d20, conservando el más alto (ventaja). `kl1` conserva el más bajo (desventaja). |
| `dice: 5d10>7` | Cinco d10, contando los dados que muestran 7 o más. |
| `dice: 1d20+5 Iniciativa` | Una tirada con un comentario detrás. |
| `dice: repeat(6, 4d6dl1)` | Seis puntuaciones de característica a la vez, como `9, 15, 6, 11, 18, 9`. |
| `dice: each({1d20+5[Ataque], 2d6+3[Daño]})` | Un ataque y su daño, como `Ataque: 13, Daño: 10`. |
| `dice: 2g1y1p` | [Dados narrativos](notation.md#dados-narrativos), como en Genesys y Star Wars. |
| `dice: [[Rumores]]` | Una [fila de una tabla, un elemento de una lista o un bloque](tables.md) elegido de una nota. `dice: #npc` elige de las notas con una etiqueta. |
| `dice: 1d6+[[Armas#Daño\|2]]` | Un dado más un valor elegido de una [tabla](tables.md) de tu bóveda. |

Para tener varias tiradas juntas, como las de un personaje, escríbelas en un [bloque](block.md).

Una fórmula que no se puede tirar sigue visible, subrayada, con el motivo en sus detalles.

## Detalles y menú

| | Tirar | Detalles | Menú |
| --- | --- | --- | --- |
| **Ratón** | clic | pasar por encima | botón derecho |
| **Táctil** | toque | mantener pulsado | con los detalles |
| **Teclado** | Intro o Espacio | Mayús+Intro | tecla de menú, o **…** en los detalles |

<img src="../images/details.png" width="204" alt="Los detalles de seis puntuaciones de característica: cada resultado con sus cuatro dados, y el más bajo tachado.">

Los detalles muestran cada resultado con sus dados. El menú tiene solo las acciones que sirven para esa tirada:

- **Tirar con ventaja** o **con desventaja**, para una tirada con un `1d20`, y **Modificar y tirar…**, que abre la fórmula para editarla. Valen una vez: la nota no cambia, y el siguiente clic tira la fórmula que hay en ella. Hasta entonces, un pequeño lápiz en un cuadrado después del resultado indica que no salió de la fórmula de la nota.
- **Tirar en la segunda pantalla** muestra la tirada también a tus [jugadores](second-screen.md), cuando eso está configurado.
- **Deshacer** vuelve al resultado anterior, hasta 10 veces, hasta que se cierra Obsidian.
- **Editar esta tirada** cambia la tirada y conserva sus dados: mira [Editar una tirada](history.md#editar-una-tirada).
- **Copiar**, **Sustituir por el resultado**, **Editar la fórmula en la nota**, **Abrir en el historial** y **Abrir la tabla**, o la nota de la que vino un texto. Ctrl+clic (Cmd+clic en un Mac) también la abre.

Si tiras sin querer, configura **Al hacer clic en una tirada** para que abra los detalles, en todas partes o solo en móviles y tabletas. Los detalles tienen entonces un botón para tirar, y Mayús+Intro tira.

En Live Preview, la tecla Tab pertenece al editor. Dos [comandos](settings.md#comandos) tiran, o muestran los detalles de, la tirada donde está el cursor.

## Conservar un resultado en la nota

`dice+:` tira como `dice:`, y un clic también escribe el resultado en el código, después de una flecha:

```markdown
`dice+: 1d20+5|signed → [17]+5 → +22`
```

La nota muestra la fórmula y +22 con una pequeña chincheta, y lo sigue haciendo después de cerrar Obsidian, en cualquier dispositivo. Un nuevo clic cambia el resultado, y **Deshacer** trae de vuelta el último. Las marcas van antes de la flecha. Para empezar de nuevo sin resultado, borra la flecha y lo que hay después.

## Cambiar una tirada por su resultado

`dice-mod: 3d8 + 12` muestra la fórmula con un lápiz. Haz clic, y el código se cambia por el resultado:

```markdown
3d8 + 12 → [5, 2, 7] + 12 → 26
```

Un aviso con **Deshacer** aparece durante 10 segundos, y devuelve el código si el texto sigue ahí. Con `|noform`, solo se escribe el resultado; `|rolls` y `|norolls` hacen lo mismo con los dados. Los ajustes **Escribir la fórmula** y **Escribir los dados tirados** eligen qué se escribe cuando no hay marca. `dice-:` tira como `dice:`.

## Nombres y fórmulas guardadas

Un nombre representa un número o una fórmula guardada, solo (`dice: ataque`) o dentro de una fórmula (`dice: ataque + 2`).

- **Una fórmula guardada:** añádela con la estrella del [panel de tirar](tray.md#el-panel-de-tirar), o en **Opciones → Flex Dice Roller → Fórmulas guardadas**. Su botón puede tener cualquier texto, como `Ataque furtivo`. El nombre que se usa en una nota es una sola palabra que no se lee como dados, como `Ataque_furtivo`.
- **Un número de la nota:** una propiedad al principio de la nota (`des: 2`) o un campo en el texto (`des:: 2`), como en `dice: 1d20+des`.

Un nombre después de un espacio es un comentario: `1d20 des` tira `1d20`. En la [notación Foundry VTT](notation.md#foundry-vtt), un nombre lleva un `@` delante: `1d20 + @des`.
