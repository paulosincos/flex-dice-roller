# Pontos em aberto

O que o dono do projeto precisa decidir ou conferir depois de executar [dice-parity.md](dice-parity.md). O resto está nos documentos e nos testes.

## Nunca visto rodando no Obsidian

Tudo passa nos testes, mas nada disto foi aberto no Obsidian:

- Os dois campos novos (**Default number of dice** e **Default number of faces**) nas duas telas de configurações: a de `getSettingDefinitions` e a de `draw`. Mudar um valor deve redesenhar as notas.
- A importação dos padrões: `defaultRoll` e `defaultFace` do `data.json` do Dice Roller, sem sobrescrever um valor já mudado aqui, e o aviso "Defaults imported".
- Uma rolagem inline numa nota, no Live Preview e no Reading view: `` `dice: [[2d6]]` ``, `` `dice: [[2d6]]d5` `` e `` `dice: [[2d6]]|2` `` (tabela, coluna 2 da nota `2d6`), com o `|` dentro do `[[...]]` sem cortar as flags.

## Muda de sentido

Uma nota cujo nome já é uma fórmula com dado, ou uma conta de `+ * % **`, agora rola em vez de ser lida como tabela: `[[d20]]`, `[[1d6]]`, `[[2d6+3]]`, `[[5+3]]`, `[[2*3]]`, `[[3%2]]`, `[[max(1,2)]]`. Para ler a nota, escreva a coluna: `[[1d6|1]]`. Nenhuma fixture ou teste usava um desses textos. O dono decide se aceita; o CHANGELOG e o README já dizem isso.
