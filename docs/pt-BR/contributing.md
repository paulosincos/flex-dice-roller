# Como contribuir

## Conte o que está errado

[Abra uma issue](https://github.com/paulosincos/flex-dice-roller/issues/new/choose), em português ou em inglês, com a fórmula, o aparelho e o que você esperava. Se você tem um celular, um tablet, um Mac ou Linux, as [verificações manuais](manual-checks.md) são o que mais ajuda.

## Corrija um texto ou uma tradução

Os textos da interface estão em [`src/locales`](https://github.com/paulosincos/flex-dice-roller/tree/main/src/locales), um arquivo para cada idioma. O inglês é a fonte, e `npm test` avisa quando falta um texto. Estas páginas estão em [`docs`](https://github.com/paulosincos/flex-dice-roller/tree/main/docs), e cada uma tem no fim um link para editá-la. O inglês é a fonte aqui também, e as pastas `pt-BR` e `es` têm as mesmas páginas.

## Mude o código

É preciso ter o [Node](https://nodejs.org) 22.18 ou mais recente.

```sh
npm ci
npm run lint
npm test
npm run build
```

- **`npm run build`** gera o `main.js`. Para testá-lo, copie-o com `manifest.json` e `styles.css` para `.obsidian/plugins/flex-dice-roller` de um cofre de testes, e nunca do cofre que você usa de verdade.
- **`npm run test:app`** abre o plugin em um Obsidian só dele, com uma cópia de `tests/vault`. Precisa do Obsidian instalado.
- **`npm run test:session`** joga uma sessão longa em uma janela desse Obsidian, com as notas de `tests/session/vault`: algumas noites da mesma aventura, com notas que abrem, fecham, se dividem e são fixadas, e rolagens em todo lugar. Ele procura problemas que só aparecem depois de muitos cliques, e informa se a memória ou o tempo de um clique cresceu. Leva alguns minutos, e é separado dos outros testes. `NIGHTS`, `SEED`, `CLICKS` e `SCENE` mudam o que é jogado, e o começo de `tests/session/salt-road.session.ts` explica como. Quando falha, ele informa a semente e os passos anteriores.
- **Uma mudança vem com um teste,** com uma linha na primeira seção do [changelog](https://github.com/paulosincos/flex-dice-roller/blob/main/CHANGELOG.md), e com a sua página aqui.
- **O que uma fórmula quer dizer** está no motor, o [diceglot](https://github.com/paulosincos/diceglot), e no pacote de cada notação: [diceglot-avrae](https://github.com/paulosincos/diceglot-avrae), [diceglot-fvtt](https://github.com/paulosincos/diceglot-fvtt), [diceglot-roll20](https://github.com/paulosincos/diceglot-roll20) e [diceglot-rollem](https://github.com/paulosincos/diceglot-rollem). Um resultado errado costuma ser corrigido lá.
- **O que foi decidido, e por quê,** está no [roadmap](https://github.com/paulosincos/flex-dice-roller/blob/main/ROADMAP.md).

## Estas páginas

Elas são Markdown puro, e o site é gerado a partir delas com o [VitePress](https://vitepress.dev), que fica em um pacote próprio:

```sh
cd docs
npm ci
npm run dev
```

Os testes também leem as páginas: toda fórmula tem que rolar, todo link tem que existir, e todo comando, marcador e configuração tem que estar em uma delas. Uma página que muda em inglês tem que mudar nos outros idiomas, e um teste compara os seus títulos, linhas e exemplos. Para mostrar uma fórmula que é um erro, não escreva `dice:` antes dela.
