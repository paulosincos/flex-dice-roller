# Problemas y preguntas

## El código se ve como texto normal

- **Tiene que empezar por `dice:`,** con los dos puntos, dentro de un par de acentos graves y en una sola línea. `Dice:` también funciona. Un acento agudo (`´`) o un apóstrofo no es un acento grave: en el móvil, hay [formas de no necesitarlo](getting-started.md#en-el-móvil).
- **No puede estar en un comentario** (`%%`), y un bloque de código con tres acentos graves no es una tirada.
- **¿Está activado el plugin?** Mira en **Opciones → Complementos comunitarios**.
- **Una consulta de Dataview** de Dice Roller no se lee: mira [lo que no está incluido](migration.md#lo-que-no-está-incluido).

## La tirada está subrayada

La fórmula no se puede tirar. Pasa el ratón por encima, o mantenla pulsada, para leer por qué. Los motivos habituales:

- **Un espacio antes de un modificador:** `4d6 kh3` es un error, y `4d6kh3` no.
- **Otra notación:** el mensaje dice qué marca añadir, como `|diceroller`, `|fvtt` o `|avrae`.
- **Un nombre que no existe:** una fórmula guardada, o una propiedad de la nota, cambió de nombre o se eliminó.
- **Una barra vertical en una tabla Markdown:** escribe `\|` por cada una, como en `` `dice: 2d6+1\|form` ``.

## Un texto después del resultado dice que algo no se ha tirado

La fórmula funciona, pero no todo lo que está escrito en ella cuenta:

- **"… es parte del comentario":** el texto después de un espacio es un comentario, y este tiene un trozo de tirada, como en `1d8 cortante + 2d6`. Para tirarlo, escríbelo antes del texto: `1d8 + 2d6 cortante`. Para dejarlo en el comentario, escribe una barra invertida delante del texto: `1d8 \ cortante + 2d6`.
- **"… no hace nada":** ninguno de esos dados tiene la cara que pide el modificador, como en `3d6x10` en la [notación Foundry VTT](notation.md#foundry-vtt).

## El resultado desapareció

Un resultado dura hasta que se cierra Obsidian. Para conservarlo en la nota, usa [`dice+:`](rolls.md#conservar-un-resultado-en-la-nota). Todas las tiradas están también en el [historial](history.md), y **Deshacer**, en el menú de una tirada, vuelve al resultado anterior.

## Un clic tira sin querer

Configura **Al hacer clic en una tirada** para que abra los detalles. Mira los [ajustes](settings.md#tiradas-en-las-notas).

## Los dados 3D no aparecen

- Mira **Lanzar dados 3D** en los ajustes. Cuando los dados no se lanzan en este dispositivo, porque iban lentos o porque el sistema está configurado para reducir el movimiento, lo indica, con un botón para volver a lanzarlos.
- El sistema puede reducir el movimiento solo por un tiempo: el Escritorio remoto a menudo apaga las animaciones de Windows.
- Con más de 20 dados, el resultado simplemente aparece.

## ¿Son los dados 3D los que deciden el resultado?

No. Los números se sortean al hacer clic, y los dados son una animación que se detiene en ellos.

## Una fórmula da otro resultado que en Dice Roller

El plugin empieza con la notación Roll20, en la que algunas fórmulas tienen otro significado: `1d6!` explota una y otra vez. Añade `|diceroller` a la tirada, o elige esa notación en los ajustes. La [guía de migración](migration.md) tiene todas las diferencias.

## ¿Puedo usar mis fórmulas de Foundry VTT?

Sí. Añade `|fvtt` a la tirada, como en `` `dice: 5d10x10cs>=8|fvtt` ``, o elige **Foundry VTT** en **Opciones → Flex Dice Roller → Notación de dados**. En esa notación, un número de la nota lleva un `@` antes de su nombre: `1d20 + @des`. La [página de la notación](notation.md#foundry-vtt) muestra lo que se puede escribir, y lo que es distinto.

## ¿Puedo usar mis fórmulas de un bot de Discord?

Sí, las de Avrae y las de Rollem. Añade `|avrae` o `|rollem` a la tirada, como en `` `dice: 4#1d20+2|rollem` ``, o elige la notación en **Opciones → Flex Dice Roller → Notación de dados**. La [página de la notación](notation.md#las-notaciones) muestra lo que lee cada una. Los comandos de los bots, como `!roll`, quedan fuera de la fórmula.

## ¿Puedo usarlo con Dice Roller instalado?

Sí, pero los dos actúan en los códigos que ambos admiten. Para cambiarte, sigue la [guía de migración](migration.md).

## Mis jugadores no ven los dados

[Dados para los jugadores](second-screen.md) necesita el plugin TTRPG Tools - Player Screen activado, y un ordenador. Si un aviso dijo que la integración se desactivó, actívala en **Opciones → Flex Dice Roller → Integraciones**.

## ¿Envía algo fuera de mi bóveda?

No. No usa la red, y solo escribe en la carpeta del plugin, y en las notas cuando tú lo pides.

## Otro problema

[Cuenta qué va mal](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), en inglés o en portugués, con la fórmula y el dispositivo.
