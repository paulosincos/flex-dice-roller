# O histórico

Cada rolagem aparece em um cartão, com a nota de onde ela veio. Clique nele para ver cada resultado com os seus dados, para copiar, para [editar](#editar-uma-rolagem), para usar a fórmula e, no **…** dele, para fixar, para salvar a fórmula, para mostrar aos seus [jogadores](second-screen.md) ou para excluir.

- **Uma rolagem nova** aparece no topo, e fica destacada por um momento. Se a bandeja de dados estava escondida, o destaque espera você abrir a bandeja, por até um minuto.
- **Sessões:** uma nova começa depois de 4 horas sem rolagens. As mais antigas ficam recolhidas. O título de cada uma tem o horário da primeira e o da última rolagem, como `20:13–23:50`.
- **Só esta nota** mostra as rolagens da nota que está aberta.
- **As fixadas** ficam no topo, nunca são excluídas automaticamente, e continuam lá quando você limpa o histórico.
- **Tamanho do histórico,** nas configurações, começa em 500.
- **Escrever as rolagens em uma nota,** no **…** acima dos cartões, acrescenta uma linha para cada rolagem nova em uma nota como `Dice rolls/Rolls 2026-12-23`. Vale só para o aparelho em que você ativar. A pasta e o nome estão nas configurações, como **Pasta do registro de rolagens** e **Nome de cada nota do registro**, e nada que já está na nota é mudado.

```markdown
- 21:04 · [[Sessão 12]] · 1d20+5 → [17]+5 → 22
```

O histórico fica em um arquivo próprio, `history.json`, na pasta do plugin. Se o seu cofre é sincronizado entre aparelhos, com os arquivos dos plugins, o histórico reúne as rolagens de todos eles. Uma rolagem que foi desfeita continua no histórico, marcada. Rolagens muito grandes guardam só os primeiros 20 dados de cada resultado.

## Editar uma rolagem

O bônus era +7 e não +5, ou faltou um dado? **Editar esta rolagem**, no menu de uma rolagem e nos cartões do histórico, muda a rolagem e rola só o que falta.

<img src="../images/edit.png" width="560" alt="O editor de 4d6+5: uma linha para cada parte, com os seus dados. Um dado foi tirado e tem um novo no lugar, e o bônus é +6.">

- **Cada parte da fórmula tem uma linha.** Escreva nela, ou use − e + para o bônus ou para a quantidade de dados. A lixeira tira a parte, o **+** entre duas linhas insere uma ali, e o **…** a move. Um sinal de menos no começo (`-1d8`) subtrai.
- **Escolha um dado para tirá-lo.** Com o mesmo texto, um dado novo é rolado no lugar. Com menos dados no texto, é ele que sai.
- **Um dado que ficou sem lugar** pode ser descartado, ou usado em outro lugar que precise de um dado do mesmo tipo.
- **Antes de você aplicar,** cada dado mostra se fica, se muda de lugar, se é novo (`?`) ou se é descartado.

O resultado é um cartão novo, "editada a partir de 17", e o primeiro continua, marcado como editado. Em uma nota, o novo resultado aparece com um pequeno lápis em um quadrado depois dele, e a fórmula não muda. Um `dice+:` escreve o novo resultado.

Médias e as linhas de uma tabela não podem ser editadas. Os dados são guardados nas 100 rolagens mais recentes e nas fixadas, a não ser que a rolagem seja muito grande.
