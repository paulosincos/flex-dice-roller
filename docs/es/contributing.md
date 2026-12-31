# Cómo contribuir

## Cuenta qué va mal

[Abre una incidencia](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), en inglés o en portugués, con la fórmula, el dispositivo y lo que esperabas. Si tienes un móvil, una tableta, un Mac o Linux, las [comprobaciones manuales](manual-checks.md) son lo que más ayuda.

## Corrige un texto o una traducción

Los textos de la interfaz están en [`src/locales`](https://github.com/paulosincos/flex-dice-roller/tree/main/src/locales), un archivo para cada idioma. El inglés es la fuente, y `npm test` avisa cuando falta un texto. Estas páginas están en [`docs`](https://github.com/paulosincos/flex-dice-roller/tree/main/docs), y cada una tiene al final un enlace para editarla. El inglés es la fuente aquí también, y las carpetas `pt-BR` y `es` tienen las mismas páginas.

## Cambia el código

Hace falta [Node](https://nodejs.org) 22.18 o posterior.

```sh
npm ci
npm run lint
npm test
npm run build
```

- **`npm run build`** crea `main.js`. Para probarlo, cópialo con `manifest.json` y `styles.css` en `.obsidian/plugins/flex-dice-roller` de una bóveda de pruebas, y nunca de la que usas de verdad.
- **`npm run test:app`** abre el plugin en un Obsidian propio, con una copia de `tests/vault`. Necesita Obsidian instalado.
- **`npm run test:session`** juega una sesión larga en una ventana de ese Obsidian, con las notas de `tests/session/vault`: algunas noches de la misma aventura, con notas que se abren, se cierran, se dividen y se fijan, y tiradas por todas partes. Busca problemas que solo aparecen después de muchos clics, e informa si creció la memoria o el tiempo de un clic. Tarda unos minutos, y está aparte de las demás pruebas. `NIGHTS`, `SEED`, `CLICKS` y `SCENE` cambian lo que se juega, y el comienzo de `tests/session/salt-road.session.ts` explica cómo. Cuando falla, informa de la semilla y de los pasos anteriores.
- **Un cambio viene con una prueba,** con una línea en la primera sección del [registro de cambios](https://github.com/paulosincos/flex-dice-roller/blob/main/CHANGELOG.md), y con su página aquí.
- **Lo que significa una fórmula** está en el motor, [diceglot](https://github.com/paulosincos/diceglot), y en el paquete de cada notación: [diceglot-avrae](https://github.com/paulosincos/diceglot-avrae), [diceglot-fvtt](https://github.com/paulosincos/diceglot-fvtt), [diceglot-roll20](https://github.com/paulosincos/diceglot-roll20) y [diceglot-rollem](https://github.com/paulosincos/diceglot-rollem). Un resultado equivocado se suele corregir ahí.
- **Lo que se decidió, y por qué,** está en la [hoja de ruta](https://github.com/paulosincos/flex-dice-roller/blob/main/ROADMAP.md).

## Estas páginas

Son Markdown puro, y el sitio se genera a partir de ellas con [VitePress](https://vitepress.dev), que está en un paquete propio:

```sh
cd docs
npm ci
npm run dev
```

Las pruebas también leen las páginas: toda fórmula se tiene que poder tirar, todo enlace tiene que existir, y todo comando, marca y ajuste tiene que estar en una de ellas. Una página que cambia en inglés tiene que cambiar en los otros idiomas, y una prueba compara sus títulos, filas y ejemplos. Para mostrar una fórmula que es un error, no escribas `dice:` delante.
