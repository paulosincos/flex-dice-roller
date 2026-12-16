# Pontos em aberto

Escolhas feitas durante a execução de [dice-parity.md](dice-parity.md), para o dono do projeto confirmar no final.

## T7: detalhamento de `1d00%`

- **Fórmula:** `1d00%` (só zeros).
- **O que acontece:** vale 0, não sorteia nada, e o detalhamento é `[0]`.
- **Escolha:** os zeros à esquerda saem, mas o último dígito fica, então `1d00%` e `1d0%` são um dígito 0.
- **Por quê:** o plano só diz que vale 0. Não conferi o detalhamento do Dice Roller.

## T8: o que mais um parêntese de dados aceita

- **Fórmula:** `(4d6)!`, `(4d6)r<2`, `(4d6)s`, `(4d6)u` e `(1d4)dl1`.
- **O que acontecia:** erro (`Unexpected` ou `Unknown modifier`).
- **O que acontece agora:** valem como `4d6!`, `4d6r<2`, `4d6s`, `4d6u` e `1d4dl1`, porque o parêntese tem só um termo de dados e o plano manda aceitar modificadores depois dele, sem listar quais. `(1d4)d6` continua sendo quantidade calculada, e `d` seguido de `l` ou `h` depois do parêntese é descarte (antes era erro).
- **Por quê:** a leitura mais simples do plano. Uma condição logo depois do parêntese (`(2d6)>3`) continua erro. Se o dono do projeto quiser só `k`, `kh`, `kl`, `dl` e `dh`, basta restringir `startsModifier` (`src/diceroller/parser.ts`).
