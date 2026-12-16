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
