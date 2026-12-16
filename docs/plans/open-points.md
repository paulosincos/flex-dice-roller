# Pontos em aberto

O que o dono do projeto precisa decidir ou conferir depois de executar [dice-parity.md](dice-parity.md). O resto está nos documentos e nos testes.

## Conferir no Roll20

- **Destaque de um crítico dentro da rolagem embutida.** A referência não diz se um `1d20` que tira 20 dentro de `[[...]]` colore o total de fora. Escolhi o padrão do plano: não colore, porque a rolagem embutida vale como um número pronto. `[[1d1]]+1d20` só é colorida pelo d20 de fora, e `[[1d20]]` sozinha é colorida como `1d20`, porque não há "fora". Para conferir, no Roll20: `/roll [[1d1]]+1d20` com um 20 no d20, e `/roll [[1d20]]+1` com um 20 no d20 de dentro. Se o Roll20 colorir, é trocar a função `coloringDice`, em `packages/dice-parsers/src/evaluator/highlight.ts`, e o teste "the dice of an inline roll do not color the formula around it", em `tests/inline.test.ts` do pacote.

## Nunca visto rodando no Obsidian

Tudo passa nos testes, mas nada disto foi aberto no Obsidian:

- Os dois campos novos (**Default number of dice** e **Default number of faces**) nas duas telas de configurações: a de `getSettingDefinitions` e a de `draw`. Mudar um valor deve redesenhar as notas.
- A importação dos padrões: `defaultRoll` e `defaultFace` do `data.json` do Dice Roller, sem sobrescrever um valor já mudado aqui, e o aviso "Defaults imported".
- Uma rolagem inline numa nota, no Live Preview e no Reading view: `` `dice: [[2d6]]` ``, `` `dice: [[2d6]]d5` `` e `` `dice: [[2d6]]|2` `` (tabela, coluna 2 da nota `2d6`), com o `|` dentro do `[[...]]` sem cortar as flags.

## Muda de sentido

Uma nota cujo nome já é uma fórmula com dado, ou uma conta de `+ * % **`, agora rola em vez de ser lida como tabela: `[[d20]]`, `[[1d6]]`, `[[2d6+3]]`, `[[5+3]]`, `[[2*3]]`, `[[3%2]]`, `[[max(1,2)]]`. Para ler a nota, escreva a coluna: `[[1d6|1]]`. Nenhuma fixture ou teste usava um desses textos. O dono decide se aceita; o CHANGELOG e o README já dizem isso.
