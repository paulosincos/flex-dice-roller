# Para otros plugins y scripts

Un plugin, una plantilla de [Templater](https://github.com/SilentVoid13/Templater) o un bloque DataviewJS puede tirar con `window.FlexDiceRoller`. Está en la [promesa](promise.md) de la 1.0. Para TypeScript, copia el archivo de tipos: [flex-dice-roller.d.ts](https://github.com/paulosincos/flex-dice-roller/blob/main/docs/flex-dice-roller.d.ts).

## Tirar

```js
const roll = await FlexDiceRoller.roll('2d20kh1+5', { label: 'Ataque' });
if (roll.ok) console.log(roll.total, roll.breakdown);
else console.log(roll.error);
```

`roll` nunca lanza una excepción. Una fórmula que no se puede tirar devuelve `{ ok: false, error }`, con el texto que vería una persona. Cuando funciona:

| | Qué es |
| --- | --- |
| `total` | El número de una tirada con un resultado; `null` para varios resultados, un texto o símbolos. |
| `results` | Una lista con cada resultado: su `label`, su `value` (un número, o `null`) y su `text`. Una [moneda](dice-3d.md#la-moneda) tiene su palabra en `text`, y 1 o 2 en `value`. |
| `text` | Los resultados tal como los escribe el plugin: `22`. |
| `breakdown` | Los resultados con sus dados: `[17]+5 → 22`. Un dado que no cuenta va entre `~~`. |
| `highlight` | `'max'`, `'min'` o `'mixed'` cuando un dado muestra su cara más alta, la más baja, o están las dos; `null` en los demás casos, y con varios resultados. |

Las opciones, todas opcionales:

| Opción | Qué hace | Sin ella |
| --- | --- | --- |
| `source` | La ruta de la nota donde se buscan los nombres y los enlaces de la fórmula. | La nota abierta. |
| `notation` | `'avrae'`, `'basic'`, `'diceroller'`, `'fvtt'`, `'roll20'`, `'rollem'` o `'rpgdiceroller'`, para una fórmula sin marca. | La de los ajustes. |
| `label` | La etiqueta de la tarjeta en el historial. | Ninguna. |
| `history` | Añade la tirada al historial. | No se añade. |
| `dice3d` | Lanza los dados 3D, si los ajustes los tienen activados. La respuesta llega cuando se paran. | No se lanzan. |

Una fórmula también puede ser una [tabla, una lista o una etiqueta](tables.md), como en `roll('[[Rumores]]')`.

## Comprobar una fórmula

`FlexDiceRoller.check('1d20+')` devuelve `{ ok: false, error }`, o `{ ok: true }`, sin tirar. No lee otras notas, así que un enlace a una tabla que no existe solo lo descubre `roll`.

## Dibujar una tirada en la que se puede hacer clic

```js
await FlexDiceRoller.render(el, 'dice: 1d20+des|label(Esquiva)', { component, source: 'Personajes/Ana.md' });
```

Pone la tirada dentro del elemento `el`, como en una nota. `component` es un `Component` de Obsidian, y la tirada deja de funcionar cuando este se descarga. Si el código no empieza por `dice:`, se le añade. Un código que escribe en la nota, como `dice-mod:`, no se dibuja, y `dice+:` tira sin guardar el resultado.

## Eventos

Son eventos del workspace:

```js
this.registerEvent(this.app.workspace.on('flex-dice-roller:rolled', (roll) => {
  console.log(roll.formula, roll.text);
}));
```

- **`flex-dice-roller:loaded`** cuando la API está lista. Tu plugin puede cargarse antes, así que comprueba `window.FlexDiceRoller` y, si no está, espera a este evento.
- **`flex-dice-roller:rolled`** por cada tirada que va al historial, también las de una persona. Tiene lo que devuelve `roll`, y también `formula`, `label` y `source` (la ruta de la nota, o `null`).

## Ejemplos

Puntos de golpe de un monstruo nuevo, con Templater:

```md
<%*
const pg = await FlexDiceRoller.roll('4d8+8');
tR += pg.ok ? `Puntos de golpe: ${pg.total}` : pg.error;
%>
```

Un ataque para cada criatura de una carpeta, en un bloque `dataviewjs`:

```js
for (const page of dv.pages('"Monstruos"').where((p) => p.ataque)) {
  const line = dv.el('p', `${page.file.name}: `);
  await FlexDiceRoller.render(line, page.ataque, { component: this.component, source: page.file.path });
}
```

## Initiative Tracker y Fantasy Statblocks

Estos dos plugins tiran a través de la API de Dice Roller. Cuando uno de ellos está activado y Dice Roller no, este plugin responde en su lugar, así que tiran como antes: iniciativas, puntos de golpe, cantidades de criaturas, y los dados dentro de un bloque de estadísticas. Sus fórmulas se leen en la [notación Dice Roller](notation.md#las-notaciones).

Solo está disponible lo que usan esos dos, y puede cambiar con ellos, así que no está en la promesa de la 1.0. Para un plugin tuyo, usa `FlexDiceRoller`. El ajuste es **En lugar de Dice Roller**, en [Integraciones](settings.md#integraciones).
