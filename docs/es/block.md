# Un bloque de tiradas

Un bloque de código `dice` tiene una tirada en cada línea, como las tiradas de un personaje o de un monstruo:

````markdown
```dice
# Goblin
Ataque: 1d20+4
Daño: 1d6+2
---
Botín: [[Bolsas^goblin]]
```
````

<img src="../images/block.png" width="464" alt="Un bloque con el título Wolf y el botón de tirar todo, y cuatro tiradas con sus nombres, fórmulas y resultados: iniciativa, mordisco, daño del mordisco y percepción.">

Cada línea es una tirada como cualquier otra: un clic o un toque en cualquier punto de ella la tira, y tiene los mismos [detalles y menú](rolls.md#detalles-y-menú) y su propia tarjeta en el [historial](history.md). El nombre de la línea es el título de la tarjeta.

**Tirar todo** tira todas las líneas. Los [dados 3D](dice-3d.md) se lanzan juntos, hasta 20 de ellos, y cada línea sigue teniendo su tarjeta y su **Deshacer**.

## Qué puede ser una línea

| Escribes | Qué es |
| --- | --- |
| `Ataque: 1d20+4` | Una tirada con nombre. El nombre es lo que hay antes de los primeros dos puntos seguidos de un espacio, y puede tener espacios y emojis. |
| `1d20+4` | Una tirada sin nombre, así que muestra su fórmula. |
| `# Goblin` | Un título. El de la primera línea está al lado de **Tirar todo**. |
| `---` | Una línea divisoria. |
| `#goblin` | Sin espacio después del `#`, una tirada sobre [las notas con una etiqueta](tables.md#notas-con-una-etiqueta). |

Una línea admite todo lo que admite `dice:`: [marcas](flags.md), [tablas, listas y etiquetas](tables.md), y [nombres y fórmulas guardadas](rolls.md#nombres-y-fórmulas-guardadas). Una barra vertical se escribe `|`, sin `\`. El nombre de un `|label(...)` tiene prioridad sobre el que hay antes de los dos puntos.

Puedes pegar una tirada que ya tienes: se ignoran un `dice:` al principio y los acentos graves de alrededor.

## Conviene saber

- **Una línea con un error** muestra qué está mal, y las demás funcionan.
- **Un bloque nunca escribe en tu nota.** `dice+:` y `dice-mod:` son un error en él: úsalos en el texto de la nota.
- **Los comandos** **Tirar los dados donde está el cursor** y **Mostrar los detalles de la tirada donde está el cursor** funcionan en la línea del cursor, y **Tirar de nuevo todo lo que hay en esta nota** tira también los bloques.
- **Si otro plugin ya usa el bloque `dice`,** el bloque sigue siendo suyo, y un aviso lo indica una vez.
