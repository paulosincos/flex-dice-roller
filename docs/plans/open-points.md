# Pontos em aberto

Escolhas feitas durante a execução de [dice-parity.md](dice-parity.md), para o dono do projeto confirmar no final.

## T9: `(2^1024)d6` muda de mensagem de erro

- **Fórmula:** `(2^1024)d6`, na notação Dice Roller.
- **O que acontecia:** o parêntese dava `Infinity`, e a quantidade de dados estourava o limite: `tooManyDice`. Está em `errors` de `parity-diceroller-more.json`.
- **O que acontece agora:** a conta `2^1024` já dá `notFinite`, antes de a quantidade ser lida. Continua sendo erro.
- **O que foi escolhido:** regravar só a mensagem esperada dessa linha. A tabela do plano não a lista, mas a regra de T9 ("o resultado de qualquer operação que não seja finita é erro, também no meio da fórmula") obriga a nova mensagem.
