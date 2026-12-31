# Flex Dice Roller

[English](README.md) · [Português (Brasil)](README.pt-BR.md) · **Español**

Tira dados dentro de tus notas de Obsidian, para el juego al que juegas. Escribe `dice:` y una fórmula entre acentos graves, y haz clic en ella.

```markdown
El ogro blande su garrote: `dice: 1d20+6` contra tu armadura, y luego `dice: 2d8+4`.
Puntuaciones de característica: `dice: repeat(6, 4d6dl1)`
Savage Worlds: `dice: wild(1d8!, 1d6!)+2`
```

<img src="docs/images/roll.gif" width="732" alt="Se hace clic en dos tiradas de una nota, una tras otra. Unos dados 3D cruzan la ventana, se detienen cerca de cada una, y aparece el resultado.">

**[Lee la documentación](https://paulosincos.github.io/flex-dice-roller/es/)**, o las mismas páginas [aquí en el repositorio](docs/es/getting-started.md). Están en inglés, portugués y español.

- **[Conoce tu juego.](#conoce-tu-juego)** La ventaja, el dado salvaje, los dados de Ansia, la Esperanza y el Miedo, los dados de bonificación, los dados narrativos y las reservas de dados tienen sus propios botones.
- **[Una tirada se puede corregir.](#una-tirada-se-puede-corregir)** ¿Olvidaste una bonificación, o tiraste un dado de más? Corrige solo eso, y los demás dados se quedan como están.
- **[Dados 3D con tus colores](#dados-3d-con-tus-colores)** cruzan la nota, y pueden ir a una segunda pantalla para tus jugadores.
- **[Tus notas son las tablas aleatorias.](#tus-notas-son-las-tablas-aleatorias)** Filas, elementos de una lista, párrafos o notas con una etiqueta, sin ningún otro plugin.
- **[Funciona donde juegas:](#funciona-donde-juegas)** en un ordenador, un móvil o una tableta, sin internet, en nueve idiomas.
- **[¿Vienes de Dice Roller?](#si-vienes-de-dice-roller)** Su notación también está aquí, y tus fórmulas guardadas se pueden importar.

## Qué hace

### Conoce tu juego

<img src="docs/images/panel.png" width="300" alt="La bandeja de dados con los botones de D&D: fórmulas guardadas, el campo, ventaja y desventaja, los dados y las tarjetas del historial.">

La [bandeja de dados](docs/es/tray.md) tiene los botones de D&D, Savage Worlds, Call of Cthulhu, Vampiro, Daggerheart, Fate, Genesys, Star Wars, los juegos de 2d6 y los juegos que cuentan éxitos. También puedes [hacer los tuyos](docs/es/tray.md#una-plantilla-propia).

Las reglas también están en las fórmulas: [dados que explotan, repeticiones, éxitos y grupos](docs/es/notation.md#modificadores), [dados narrativos](docs/es/notation.md#dados-narrativos), `wild` para el dado salvaje, `hunger` para los dados de Ansia de Vampiro, y `bonus` y `penalty` para las decenas de un d100.

### Una tirada se puede corregir

<img src="docs/images/edit.png" width="560" alt="El editor de 4d6+5: una línea para cada parte, con sus dados. Se quitó un dado y hay uno nuevo en su lugar, y la bonificación es +6.">

[Edita una tirada que ya se hizo](docs/es/history.md#editar-una-tirada): cambia la bonificación, añade un dado, o vuelve a tirar solo uno de ellos. Los demás dados se quedan como cayeron, y la primera tirada sigue en el historial, marcada como editada.

[El historial](docs/es/history.md) guarda tus tiradas con las notas de las que vienen, en sesiones, y también se puede escribir en una nota.

### Dados 3D con tus colores

<img src="docs/images/dice.png" width="732" alt="Una nota después de un clic en 4d6dl1+1d20. Cinco dados 3D están justo debajo de la tirada, con las caras del resultado, y el d6 más bajo está atenuado.">

[Los dados](docs/es/dice-3d.md) se detienen en el resultado, cerca de la tirada. [Reglas que tú creas](docs/es/dice-3d.md#colores-de-los-dados-3d) les dan colores: el dado salvaje, el daño de fuego, un 20 natural. Un dado que explotó tiene una llama, y un `1d2` es [una moneda](docs/es/dice-3d.md#la-moneda) que puede responder sí o no.

En un ordenador, puedes enviar una tirada a [la pantalla de tus jugadores](docs/es/second-screen.md), con dados grandes y nunca con la fórmula. Para eso hace falta el plugin TTRPG Tools - Player Screen.

### Tus notas son las tablas aleatorias

- `dice: [[Rumores]]` elige una fila de una tabla o un elemento de una lista, y `dice: 3d[[Tesoro]]` elige tres.
- `dice: #npc|-` elige de una de las notas con una etiqueta.
- `dice: 1d6+[[Armas#Bono|2]]` usa una tabla dentro de una fórmula.

Una tabla puede tener un dado con rangos, como `1-3` y `4-6`. [Tablas, listas y etiquetas](docs/es/tables.md) lo explica todo.

### Todas las tiradas de un personaje juntas

<img src="docs/images/block.png" width="464" alt="Un bloque con el título Wolf y el botón de tirar todo, y cuatro tiradas con sus nombres, fórmulas y resultados: iniciativa, mordisco, daño del mordisco y percepción.">

[Un bloque `dice`](docs/es/block.md) tiene una tirada en cada línea, y un botón que las tira todas.

### Funciona donde juegas

- **Móviles y tabletas:** probado en un iPhone, y en un móvil y una tableta con Android. La bandeja de dados puede escribir la tirada en la nota, así que no tienes que buscar el acento grave en el teclado.
- **Sin internet:** el plugin [no envía nada fuera de tu bóveda](docs/es/help.md#envía-algo-fuera-de-mi-bóveda).
- **Accesible:** funciona con el teclado y con lectores de pantalla, y reduce el movimiento cuando tu sistema está configurado para ello.
- **Nueve idiomas:** English, 简体中文, 日本語, 한국어, Español, Deutsch, Français, Português (Brasil) y Русский.
- **Markdown puro:** una nota solo cambia cuando tú lo pides, como para [conservar un resultado en ella](docs/es/rolls.md#conservar-un-resultado-en-la-nota).

### Y además

- [Detalles de cada dado, deshacer, y ventaja desde el menú](docs/es/rolls.md#detalles-y-menú)
- [Fórmulas guardadas, y números de las propiedades de la nota](docs/es/rolls.md#nombres-y-fórmulas-guardadas)
- [Etiquetas, medias, redondeo y otras marcas](docs/es/flags.md)
- [Varias notaciones: Roll20, Foundry VTT, Dice Roller, RPG Dice Roller, y los bots Avrae y Rollem](docs/es/notation.md#las-notaciones)
- [Initiative Tracker y Fantasy Statblocks](docs/es/api.md#initiative-tracker-y-fantasy-statblocks), y [una API](docs/es/api.md) para Templater, DataviewJS y otros plugins
- [Comandos y ajustes](docs/es/settings.md), y [variables CSS para temas](docs/es/look.md)

## Instalar

En Obsidian, abre **Opciones → Complementos comunitarios → Buscar**, busca [Flex Dice Roller](https://community.obsidian.md/plugins/flex-dice-roller), instálalo y actívalo. [Primeros pasos](docs/es/getting-started.md#instalar) tiene las otras formas, como la instalación manual.

Lo que escribes en tus notas [sigue funcionando](docs/es/promise.md) en todas las versiones 1.x.

## Tu primera tirada

1. Escribe `` `dice: 1d20+5` `` en una nota, con los acentos graves.
2. Haz clic. Otro clic vuelve a tirar.
3. Pasa el ratón por encima del resultado, o mantenlo pulsado, para ver los dados y más acciones.

Para los botones y el historial, usa el comando **Abrir la bandeja de dados**.

## Qué escribir en tu juego

| Juego | Por ejemplo |
| --- | --- |
| D&D, Pathfinder | `dice: 2d20kh1+5` es una ventaja, y `dice: 4d6dl1` una puntuación de característica. |
| Savage Worlds | `dice: wild(1d8!, 1d6!)+2` es un chequeo con el dado salvaje. |
| Fate | `dice: 4dF+2` |
| Call of Cthulhu | `dice: 1d100`, o `dice: bonus(1)` con un dado de bonificación. |
| Vampiro (V5) | `dice: hunger(4d10>=6, 2d10>=6)` es una reserva de seis dados, dos de ellos de Ansia. |
| Powered by the Apocalypse, Traveller | `dice: 2d6+1` |
| Daggerheart | `dice: 1d12[Esperanza]+1d12[Miedo]+2` |
| Genesys, Star Wars | `dice: 2g1y2p` |
| Shadowrun, Year Zero y otros que cuentan éxitos | `dice: 12d6>=5` |

Hay [más para cada juego](docs/es/games.md). Sus nombres pertenecen a sus dueños, y este plugin no está hecho ni aprobado por ellos.

## Si vienes de Dice Roller

El plugin importa tus fórmulas guardadas, y un comando lista las tiradas de la bóveda que aquí dan resultados distintos. Añade `|diceroller` a una tirada, o elige esa notación en los ajustes, y se tira como antes. La [guía de migración](docs/es/migration.md) lo explica paso a paso.

## Lo que podría venir después

Son ideas para después de la 1.0, y no promesas. Las [notas](IDEAS.md) de cada una están en inglés.

- **Una sesión de tiradas en la red local:** las personas de una misma mesa comparten las tiradas desde sus propios dispositivos, con todos o en privado.
- **Fórmulas en el texto normal,** sin acentos graves.
- **Aspectos listos para los dados 3D.**
- **Plantillas de la bandeja de dados compartidas como texto,** y funciones de dados hechas por otros plugins.

## Ayuda

- **[Problemas y preguntas](docs/es/help.md)** tiene los habituales.
- **¿Algo va mal?** [Cuéntamelo](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), en inglés o en portugués, con la fórmula y el dispositivo.
- **Para ayudar,** mira [cómo contribuir](docs/es/contributing.md). La [hoja de ruta](ROADMAP.md) dice qué se decidió y qué podría venir, y el [registro de cambios](CHANGELOG.md) qué cambió, los dos en inglés.

## Créditos

Inspirado en [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls), de Siulved54. El plugin tiene la [licencia MIT](LICENSE). La notación sigue la [referencia de dados de Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference), la de Foundry VTT sigue su [documentación pública](https://foundryvtt.com/article/dice/), las de Avrae y Rollem siguen la documentación pública de [d20](https://d20.readthedocs.io/en/latest/start.html) y de [Rollem](https://rollem.rocks/docs/v1-syntax), y la notación Dice Roller es la de [Dice Roller](https://github.com/javalent/dice-roller). La idea de los dados 3D viene de [Dice Tray](https://github.com/WickedCreativeSystems/dice-tray), de Bananafest Destiny. El motor es [diceglot](https://github.com/paulosincos/diceglot), también MIT. La licencia de cada motor está en las primeras líneas de `main.js`.

Este plugin no está hecho, avalado ni patrocinado por Roll20, Foundry Gaming LLC, Dice Roller, RPG Dice Roller, Avrae, D&D Beyond, Wizards of the Coast o Rollem. Sus nombres solo indican qué notación se admite.
