# Pontos em aberto

O que o dono do projeto precisa decidir ou conferir depois de executar [dice-parity.md](dice-parity.md). O resto está nos documentos e nos testes.

## Falta conferir no Obsidian

O dono do projeto já conferiu os padrões novos, a importação e as rolagens inline. Falta:

- Alt+clique numa rolagem, que mostra a média.
- As tabelas na escrita do Dice Roller: `[[Nota^bloco]]`, `[[Nota^bloco]]|Cabeçalho`, `3d[[Nota^bloco]]` e a tabela de consulta com cabeçalho `dice: 2d6`.

## Muda de sentido

Uma nota cujo nome já é uma fórmula com dado, ou uma conta de `+ * % **`, agora rola em vez de ser lida como tabela: `[[d20]]`, `[[1d6]]`, `[[2d6+3]]`, `[[5+3]]`, `[[2*3]]`, `[[3%2]]`, `[[max(1,2)]]`. Para ler a nota, escreva a coluna: `[[1d6|1]]`. Nenhuma fixture ou teste usava um desses textos. O dono decide se aceita; o CHANGELOG e o README já dizem isso.
