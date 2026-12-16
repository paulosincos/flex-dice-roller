# Pontos em aberto

Escolhas feitas durante a execução de [dice-parity.md](dice-parity.md), para o dono do projeto confirmar no final.

## T9: `(2^1024)d6` muda de mensagem de erro

- **Fórmula:** `(2^1024)d6`, na notação Dice Roller.
- **O que acontecia:** o parêntese dava `Infinity`, e a quantidade de dados estourava o limite: `tooManyDice`. Está em `errors` de `parity-diceroller-more.json`.
- **O que acontece agora:** a conta `2^1024` já dá `notFinite`, antes de a quantidade ser lida. Continua sendo erro.
- **O que foi escolhido:** regravar só a mensagem esperada dessa linha. A tabela do plano não a lista, mas a regra de T9 ("o resultado de qualquer operação que não seja finita é erro, também no meio da fórmula") obriga a nova mensagem.

## T10: 96 fórmulas regravadas, e não no máximo 58

- **O que acontece:** o plano estimava no máximo 58 fórmulas com empate. Regravadas: 12 em `parity-diceroller.json` e 84 em `parity-diceroller-more.json`, 96 no total, todas com `kh`, `k` ou `dl`.
- **O que foi conferido:** por script, em todas as rodadas (sementes e média) `value`, `highlight` e `notes` são idênticos, e o detalhamento só muda a marca `d` (e `*`/`-`) entre dados de mesmo valor. Nenhuma fórmula só com `kl` ou `dh` mudou, como o plano diz.
- **O que foi escolhido:** manter. A estimativa do plano parece ter contado menos fórmulas do que as fixtures têm; a regra implementada é a do plano.

## T11: contagem padrão num alvo rolado, e limites dos padrões

- **Fórmula:** `2d6>d6` com `defaults.count` = 2.
- **O que acontece:** o alvo `d6` sem quantidade escrita rola 2 dados (a contagem padrão), como o dado de fora. `3d6>1d` com `defaults.faces` = 20 rola um d20 por dado.
- **O que foi escolhido:** a contagem padrão vale para todo dado sem quantidade, o alvo incluído, como o Dice Roller faz com a configuração dele. Com o padrão 1, nada muda.
- **Também escolhido:** o dado de proeza (`dS`) não recebe a contagem padrão, porque ele são sempre três dados. Um padrão acima de 1.000.000.000 (o maior número escrevível) vale como não informado, e `reviewFormula` marca como `changed` uma fórmula que lê a contagem ou as faces padrão, porque no Roll20 elas são 1 e outras.
