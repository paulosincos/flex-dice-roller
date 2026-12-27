# El historial

Cada tirada aparece en una tarjeta, con la nota de la que vino. Haz clic en ella para ver cada resultado con sus dados, para copiarla, para [editarla](#editar-una-tirada), para usar su fórmula y, en su **…**, para fijarla, para guardar su fórmula, para mostrarla a tus [jugadores](second-screen.md) o para eliminarla.

- **Una tirada nueva** aparece arriba, y se resalta un momento. Si la bandeja de dados estaba oculta, el resaltado espera a que la abras, hasta un minuto.
- **Sesiones:** empieza una nueva tras 4 horas sin tiradas. Las más antiguas están plegadas. El título de cada una tiene la hora de la primera y de la última tirada, como `20:13–23:50`.
- **Solo esta nota** muestra las tiradas de la nota que está abierta.
- **Las fijadas** se quedan arriba, nunca se eliminan automáticamente, y siguen ahí cuando vacías el historial.
- **Tamaño del historial,** en los ajustes, empieza en 500.
- **Escribir las tiradas en una nota,** en el **…** sobre las tarjetas, añade una línea por cada tirada nueva a una nota como `Dice rolls/Rolls 2026-12-23`. Vale solo para el dispositivo en el que lo actives. La carpeta y el nombre están en los ajustes, como **Carpeta del registro de tiradas** y **Nombre de cada nota del registro**, y no cambia nada de lo que ya hay en la nota.

```markdown
- 21:04 · [[Sesión 12]] · 1d20+5 → [17]+5 → 22
```

El historial está en un archivo propio, `history.json`, en la carpeta del plugin. Si tu bóveda se sincroniza entre dispositivos, con los archivos de los plugins, el historial reúne las tiradas de todos ellos. Una tirada que se deshizo sigue en el historial, marcada. Las tiradas muy grandes guardan solo los primeros 20 dados de cada resultado.

## Editar una tirada

¿La bonificación era +7 y no +5, o faltaba un dado? **Editar esta tirada**, en el menú de una tirada y en las tarjetas del historial, la cambia y tira solo lo que falta.

<img src="../images/edit.png" width="560" alt="El editor de 4d6+5: una línea para cada parte, con sus dados. Se quitó un dado y hay uno nuevo en su lugar, y la bonificación es +6.">

- **Cada parte de la fórmula tiene una línea.** Escribe en ella, o usa − y + para la bonificación o la cantidad de dados. La papelera quita la parte, el **+** entre dos líneas inserta una ahí, y el **…** la mueve. Un signo menos al principio (`-1d8`) resta.
- **Elige un dado para quitarlo.** Con el mismo texto, se tira un dado nuevo en su lugar. Con menos dados en el texto, es el que se va.
- **Un dado que se quedó sin lugar** se puede descartar, o usar en otro lugar que necesite un dado del mismo tipo.
- **Antes de que lo apliques,** cada dado muestra si se queda, se mueve, es nuevo (`?`) o se descarta.

El resultado es una tarjeta nueva, "editada a partir de 17", y la primera se queda, marcada como editada. En una nota, se muestra el resultado nuevo, con un pequeño lápiz en un cuadrado detrás, y la fórmula no cambia. Un `dice+:` escribe el resultado nuevo.

Las medias y las filas de una tabla no se pueden editar. Los dados se guardan en las 100 tiradas más recientes y en las fijadas, a no ser que la tirada sea muy grande.
