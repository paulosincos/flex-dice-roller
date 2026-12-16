# Pontos em aberto

Escolhas feitas durante a execução de [dice-parity.md](dice-parity.md), para o dono do projeto confirmar no final.

## T4: `3d6>d66%` e `3d6>1d66%` deixaram de ser aceitas

- **Fórmula:** `3d6>1d66%` e `3d6>d66%` (alvo rolado com dado de dígitos).
- **O que acontecia:** o alvo era um dado `d66%` e a fórmula rolava.
- **O que acontece agora:** `3d6>1d66%` dá `unknownModifier` (`d66`) e `3d6>d66%` dá `conditionNumber`, como já era com `dS`.
- **Escolha:** o plano manda recusar `digits` e `stunt` como faces de alvo, então a leitura de `d66%` como alvo saiu. Nenhuma fixture gravada tinha essa escrita.
- **Por quê:** seguir o plano à letra. Se o dono do projeto preferir manter a escrita antiga, basta aceitar `digits` em `isTargetDie` (`src/diceroller/parser.ts`).
