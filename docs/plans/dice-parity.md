# Plano: paridade do `dice-parsers` com o Dice Roller e o Roll20

Auditoria de 16/12/2026, sobre o commit `1d6672d`. Nada foi implementado. Este documento é para ser executado por um subagente, uma tarefa por vez, na ordem.

## Conclusão

- **Roll20: a sintaxe de dados está completa.** Todos os exemplos de dados da [Dice Reference](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference) rolam, com teste (82 documentados e 1.619 rolagens reais). Falta uma coisa documentada: **rolagem embutida** `[[2d6]]d5`.
- **Dice Roller: os exemplos documentados estão certos, mas a paridade nunca foi conferida com o Dice Roller.** As fixtures de hoje foram geradas pelo motor do **Dice Rolls 0.3.0** e pelo nosso próprio motor. Elas provam que nada mudou desde a herança, e não que somos iguais ao original. Comparando com o código do Dice Roller 11.4.2 apareceram 9 lacunas (T2 a T10) e 1 configuração perdida (T11 e T12).
- **Dados narrativos:** faces, letras, `p` contextual e cancelamento conferem. Sem lacunas.

### Como foi conferido

- Suíte atual: 3.385 testes, todos passam.
- Dice Roller: leitura de `lexer.ts`, `dice.ts`, `stack.ts`, `percentage.ts`, `stunt.ts`, `fudge.ts`, `narrative.ts` e `api.ts` no commit `58b3857` (versão 11.4.2), do README e do site de documentação. Um porte descartável dessas regras foi comparado com a nossa notação: 209 combinações de modificador e condição com 30.000 rolagens cada, e 60.000 fórmulas aleatórias para comparar o que cada um aceita.
- O porte foi escrito a partir do código lido, e não é o plugin rodando no Obsidian. Ele reproduz 14 casos do teste original do lexer.
- Roll20: cada fórmula da página foi rolada aqui. Nada novo foi testado no site do Roll20.

## Regra de paridade do Dice Roller

1. **O que a documentação dele diz** vence.
2. **Onde ela se cala, vale o que o código 11.4.2 faz.**
3. **Defeito claro não é copiado** (contraria a documentação, zera o total, ignora em silêncio o que foi escrito). Cada um está em `differences`, com o motivo.
4. **O que ele recusa ou quebra** pode ser extensão nossa: `-1d6`, `2^-1`, `1.5`, `dF`, `dS`, `(1d4)dF`, `4d6sdl1`, `>d6`.

O Dice Rolls deixa de ser a referência: onde ele e o Dice Roller divergem, vale esta regra. **Se aparecer uma divergência que não está aqui, não pare:** mantenha o comportamento atual e anote o caso em `docs/plans/open-points.md` (fórmula, o que acontece, o que foi escolhido e por quê). O dono do projeto decide no final.

### Diferenças que ficam

Estão em `differences`, e cada uma ganha teste em T1:

| Escrita | Dice Roller 11.4.2 | Aqui |
| --- | --- | --- |
| `5d6>=5-=1` | `-=` nunca casa | vale -1, como documentado |
| `1d[3,5]` | só 3 ou 5 | de 3 a 5, como documentado |
| `1d[3-5]` | 3 ou 4 | de 3 a 5 |
| `2d6!!N` | até N+1 extras | até N, como documentado |
| `4d6kh3>=4`, `4d6s>3`, `4d6u>3` | ignora a condição e soma | conta |
| `4d6kh3dl1`, `3d6dh1kh1` | o último `k`/`kh`/`dl` substitui o anterior, o mesmo entre `kl` e `dh`, e um grupo não vê o que o outro tirou | valem na ordem escrita |
| `2d6kl2`, `2d6dh0` | 0 | mantém todos |
| `2d6dl3` | sobra um dado | descarta todos |
| `2d4!dl1` | descarta dados a mais | descarta 1 |
| `(3-3)d6`, `0d6` | rola 1 dado | não rola nenhum |
| `(1d4)d6` | quebrado: rola `1d6` | quantidade calculada |
| `3d6=>4`, `=<` | nunca casam | `>=` e `<=` |
| `1d[5,1,3]!` | explode na última face escrita | explode na maior |

Sem teste próprio, e também ficam: `1d0` e `1d-5` (faces sem sentido), `1d20 1d8` e `2(3)` (lá vale só o último), modificador ou condição em `1d66%`, `1dS`, número ou parêntese com conta (lá são ignorados), explosão com alvo rolado conferida duas vezes, `u` depois de `!` com mais dados que faces, `4d6kh3|avg` (lá a média ignora o `kh3`), `1dS|avg` e `1d66%|avg` (lá rolam), o destaque por máximo e mínimo da fórmula, e `diff` como proficiência.

## Regras de execução

- Uma tarefa, um commit. Ao fim de cada uma: `npm run lint`, `npm run build` e `npm test` na raiz, todos verdes.
- Mensagem no estilo do repositório (`feat:`, `fix:`, `test:`, `docs:`). **Nenhum link de claude.ai** em commit ou PR (`CLAUDE.md`). Não faça push.
- Código e comentários em inglês; `docs/syntax.md` e o README das fixtures em português; README e `docs/migration.md` em inglês.
- O avaliador **não pergunta qual é a notação**. O que muda entre elas vai na árvore (`ast.ts`) ou em `Rules`.
- **A notação Roll20 não muda de T1 a T13.** `parity-roll20.test.ts` e `notation-cases.test.ts` ficam verdes sem tocar em resultado esperado.
- Escreva o comportamento com código próprio. Não copie trechos do Dice Roller.

### Fixtures gravadas que podem mudar

O README das fixtures proíbe alterar resultados. A exceção são **só** as fórmulas desta tabela, cada uma na sua tarefa:

| Tarefa | O que muda |
| --- | --- |
| T2 | `3dFu` e `4dFu` saem de `errors` |
| T3 | `3d6>1d6` no primeiro arquivo. Em "more", 37: `5d6`, `4d6!` e `4d6r` seguidos de cada operador (`=`, `=!`, `<`, `>`, `<=`, `>=`, `=<`, `=>`, `-=`, `=-`) e `1d6`, mais `5d6>d6`, `5d6>2d4`, `5d6>d%`, `3d6>d6`, `3d6>d%`, `3d6>dF` e `4d6!>1d6>1d4` |
| T6 | `4d6r<2r>5`, `4d6!>5!<2`, `4d6rr`, `4d6ss`, `4d6sasd` e `1d6uu`; `1d1!i!i` sai de `errors` nos dois arquivos |
| T7 | `d06%` e `d60%` saem de `errors` |
| T9 | `2^1024`, `-2^1024`, `2^1024-2^1024`, `2^1024*0`, `10^400`, `0^-1`, `(-8)^(1/3)`, `2^1024+1d6`, `1d6*2^1024` e `2^1024/2^1024` vão de `cases` para `errors` |
| T10 | só o `breakdown`, e só onde há empate entre um dado mantido e um descartado por `k`, `kh` ou `dl` (96 fórmulas, conferidas) |

Uma fórmula que passou a ser válida sai de `errors` e não precisa entrar em `cases`: o teste dela está no arquivo novo. Regrave com um script temporário, que não entra no commit: rola de novo com a função `seeded` e reescreve só as fórmulas da tarefa. Confira no `git diff` que nenhuma outra linha mudou. Em T10, confira também que `value` e `highlight` são idênticos.

## Tarefas

Todos os caminhos partem de `packages/dice-parsers/`, salvo quando dito. Os dados de cada tarefa (fórmula, dados sorteados, total e detalhamento) estão em [parity-diceroller-source.json](../../packages/dice-parsers/tests/fixtures/parity-diceroller-source.json), no campo `task`.

### T1. Referência verdadeira do Dice Roller

1. Mova `docs/plans/parity-diceroller-source.json` para `tests/fixtures/`. Conteúdo: 57 `documented` e 17 `differences`, que **já passam** hoje, e 45 `observed`.
2. Crie `tests/parity-diceroller-source.test.ts`, no molde de `parity-roll20.test.ts`: monta o `random` a partir de `dice`, falha se faltar ou sobrar sorteio, e confere `value`, `breakdown` e, quando houver, `notes`. `[[3,5], 4]` em `dice` é um dado com faces de 3 a 5 que mostra 4. `names` alimenta o `resolve`.
3. Cada `observed` ainda não implementado é um teste com a opção `todo`. A tarefa que o implementa remove o `todo` **e o campo `task`** das suas linhas. Cinco já passam hoje e ficam sem `todo`, como proteção contra regressão: `3d6>1d4kh1`, `1d6!>1d4`, `2d6sasd`, `2d20kl1` e `2d20dh1`.
4. Um teste por linha de `differences`, com o `reason` no nome. `diceRoller` é só informativo.
5. Atualize `tests/fixtures/README.md`: descreva o arquivo novo, a regra de paridade e a origem verdadeira dos dois arquivos antigos (regressão desde o Dice Rolls, não paridade). Tire de `parity-diceroller.test.ts` e de `src/types.ts` a afirmação de que a notação está congelada.

**Pronto quando:** a suíte passa, com os `todo` visíveis no relatório.

### T2. Modificadores com letra depois de `dF`

- **Hoje:** `4dFkh2`, `4dFr`, `4dFs`, `4dFu`, `4dFdl1` dão `unknownModifier`, porque `faces()` exige que depois do `F` não venha letra. `4dF!` e `4dF>0` funcionam.
- **Fazer** em `src/diceroller/parser.ts`: com quantidade escrita (`4dF...`, `(1d4)dF...`) o `F` é sempre face Fudge, e o que sobra é lido como modificador. Sem quantidade, `dF` continua exigindo que não venha letra, para nomes como `dFoo` continuarem nomes. A mesma regra no alvo: `3d6>1dF`.
- `4dFx` continua `unknownModifier`, agora com `name: "x"` e a posição do `x`. `1dSk` não muda.

### T3. Alvo rolado é sorteado de novo para cada dado

- **Hoje:** em `5d6>1d6` o alvo é sorteado uma vez para todos. No Dice Roller, uma vez **por dado conferido**. A média é a mesma; a distribuição, não.
- **Fazer:**
  - Na árvore, o passo `count` ganha `fresh: boolean`. O parser do Dice Roller escreve `true`; o do Roll20, `false`.
  - Em `evaluator/steps.ts`, com `fresh`, `countStep` sorteia os alvos para cada dado **mantido**, da esquerda para a direita, todas as condições na ordem escrita. O mesmo sorteio decide a marca e o ponto do dado: hoje `state.score` recalcula pelo valor, e isso não serve mais. Guarde o ponto de cada dado.
  - `explodeStep` e `rerollStep` só vêm do Dice Roller: sorteiam os alvos a cada conferência, um dado por vez. `k < times` é testado antes, para não sortear alvo à toa.
  - Um alvo que é número não sorteia nada. Cada sorteio conta no limite de 10.000.
- **Cuidado:** o total é refeito em `dice.ts` a partir de `state.score`; `terms`, `pool.total` e `-=` (`exclusive`) precisam continuar certos.
- **Testes extras:** `10000d6>1d6` dá `tooManyDice`, e uma fórmula salva do Dice Roller com alvo rolado, usada dentro do Roll20, dá o mesmo total.

### T4. Alvo com faces omitidas ou escolhidas

- **Hoje:** `3d6>1d` e `3d6>1d[1,3]` dão `unknownModifier`.
- **Fazer** em `condition()`: com quantidade escrita, aceitar depois do `d` qualquer face simples: número, `%`, `F`, `[...]` ou nada (100). Reaproveite `faces()` e recuse `stunt`. `3d6>1d66%` e `3d6>d66%` já rolavam aqui e continuam rolando: o Dice Roller os recusa, então são extensão nossa (regra 4).
- `4d6>3dl1` e `4d6>3dh1` continuam sendo condição e depois descarte: `d` seguido de `l` ou `h` não é face omitida.
- `3d6>d`, `5d6>(1d4)` e `5d6>dex` continuam erro, como lá.

### T5. Manter ou descartar num dado só não tem efeito

- **Hoje:** `1d20dl1` dá 0. No Dice Roller dá o valor do dado, de propósito ([issue 311](https://github.com/javalent/dice-roller/issues/311)).
- **Fazer:** os passos `keep` e `drop` ganham um campo que diz que não agem quando o termo tem um dado só **naquele momento**, contando extras de explosão e dados já descartados (`state.dice.length === 1`). O Roll20 escreve o comportamento atual. Vale também com `average`.
- `1d6!dl1` com 6 e 2 tem dois dados, e descarta o 2.
- `reviewFormula` passa a marcar `1d6dl1` como `changed`, porque o Roll20 dá 0. Com quantidade calculada, marque também.

### T6. Modificador repetido: vale o último

- **Hoje:** `1d6!3!1` explode duas vezes em sequência. No Dice Roller, `!`, `!!`, `r`, `u` e `s` existem uma vez por dado: o último substitui o anterior e **fica no lugar do primeiro** na ordem.
- **Fazer** no laço de modificadores de `dice()`: ao encontrar um tipo já lido, troque o passo na mesma posição, com as condições do novo. `!` e `!!` são tipos diferentes, e `4d6!!!` continua sendo `!!` e depois `!`.
- **Não** vale para `k`, `kh`, `kl`, `dl` e `dh` (ver "Diferenças que ficam"), nem para condições.

### T7. Dígito 0 em `dX%`

- **Hoje:** `1d20%` e `1d100%` dão `zeroDigit`. No Dice Roller, um dígito 0 vale sempre 0: `1d20%` dá 10 ou 20, e `1d100%` dá 100.
- **Fazer:** o dígito 0 vale 0, não sorteia nada e não conta no limite. Zeros à esquerda são ignorados: `1d06%` é um dado de 6 com detalhamento `[3]`. Só zeros (`1d00%`) vale 0. Na média, o 0 vale 0.
- Remova a mensagem `zeroDigit` de `src/messages.ts`, e na raiz de `src/messages.ts` e dos 9 arquivos de `src/locales/`.

### T8. Escritas menores

- **`(4d6)kh3`:** um parêntese com **um termo de dados sem modificadores** e nada mais aceita modificadores depois dele, como `4d6kh3`. O termo vai do `(` ao último modificador, e o detalhamento é `[1d, 4, 5, 6]`. `(4d6+1)kh3` e uma condição logo depois do parêntese (`(2d6)>3`) continuam erro.
- **`F` sozinho** é `1dF`, só na notação Dice Roller e só sem letra, dígito ou `_` depois. Faça `reviewFormula` marcar como `changed`, porque no Roll20 `F` é um nome. Uma fórmula salva chamada `F` deixa de ser lida nessa notação; registre no CHANGELOG.

### T8b. `i` seguido de outro modificador

- **Hoje:** `4d6rikh3` e `4d6!idl1` dão `unknownModifier` (`ikh3`), porque `times()` só aceita o `i` quando não vem letra depois. No Dice Roller funcionam.
- **Fazer:** aceitar o `i` também quando o que vem depois começa um modificador (`k`, `dl`, `dh`, `!`, `r`, `s`, `u`). `4d6rix`, `4d6ri3` e `4d6rid6` continuam erro.
- **Acrescente a `observed`** (sem `task`): `4d6rikh3` com 4, 1, 3, 5 e 6 dá 15, `[4, 6r, 3d, 5]`; `4d6!idl1` com 4, 6, 2, 3, 6 e 5 dá 24, `[4, 6!, 6!, 5, 2d, 3]`.

### T8c. Parêntese com um termo que já tem modificadores

- **Hoje:** `(4d6!)kh3` e `(4d6r)kh3` dão `unexpected`. No Dice Roller valem como `4d6!kh3` e `4d6rkh3`.
- **Fazer:** o termo dentro do parêntese pode ter modificadores, e os de fora continuam a lista dele, com as mesmas regras de T6. `(4d6!)!` é o `!` repetido, e não `!!`. Se o termo de dentro tem condição (`(4d6>3)kh2`), continua erro.

### T9. Resultado infinito é erro

- **Hoje:** `2^1024` dá `Infinity` e `(-8)^(1/3)` dá `NaN`. O Dice Roller falha.
- **Fazer:** a notação passa a dar `notFinite`. Com as duas notações iguais, remova `finite` de `Rules` e das chamadas de `arith`.

### T10. Marca de descarte no empate

- **Hoje:** em `2d20kh1` com 7 e 7 mostramos `[7d, 7]`; o Dice Roller, `[7, 7d]`. O total é igual.
- **Fazer:** no Dice Roller, entre iguais, **fica sempre o primeiro escrito**, em `kh`, `kl`, `dl` e `dh`. Hoje `kl` e `dh` já são assim.
- No Roll20 não muda nada: o primeiro é o escolhido, para ficar ou para sair. Ajuste o valor e o comentário de `ties` em `ast.ts` para dizer exatamente isso.

### T11. Quantidade e faces omitidas configuráveis

- **Hoje:** `3d` é sempre `3d100`. A documentação do Dice Roller diz que os dois padrões (1 dado, 100 faces) mudam nas configurações dele.
- **Fazer:** `RollRequest` ganha `defaults?: { count?: number; faces?: number }`, lido só pela notação Dice Roller, em `check` e `roll`, na sugestão de `otherNotation` e nas fórmulas salvas. Ausente, 1 e 100. `F` sozinho usa `count`. Valor que não é inteiro de 1 em diante vira o padrão.
- `reviewFormula` recebe o mesmo `defaults`.
- **Testes** em `facade.test.ts`: `3d` com 20 faces, `d6` com 2 dados, `1d6` inalterado, fórmula salva, alvo `>1d`, e Roll20 inalterado.

### T12. Plugin: importar e mostrar esses padrões

Na raiz do repositório.

- `importFormulas` (`main.ts`) lê `defaultRoll` e `defaultFace` do `data.json` do Dice Roller e guarda nas configurações. Não sobrescreve um valor que o usuário já mudou aqui.
- Dois campos numéricos na aba de configurações, nas duas formas de desenhar (`getSettingDefinitions` e `draw`), com textos nos 9 idiomas.
- `rollOptions` e `checkOptions` passam `defaults`. Mudar o valor redesenha as notas, como `setNotation`.
- A leitura dos dois valores fica numa função pura em `src/`, com teste.
- Retire de `docs/migration.md` a frase "The setting for the default faces is gone."

### T13. Testes que faltam no Roll20

Só testes, em `parity-roll20.json` e `parity-roll20.test.ts`. Atualize as contagens do teste.

- `documented`: `1d20+3` com 12 dá 15; `1d20 + 5 &{tracker}` com 12 dá 17 (o resto é texto); `(2+1)dF` com -1, 0 e 1 dá 0.
- Lista nova `tabletop`, com o erro que cada uma dá hoje: `?{Dados}d20`, `?{Dados|1}d20`, `@{forca}`, `2d20kh1 + @{Bob|str}`, `%{Bob|ataque}`, `#macro`, `/roll 1d20+5` e `1t[tabela]` (`unexpected`). São recursos da mesa virtual, que dependem de personagens, janelas ou tabelas de lá, e ficam fora do motor.

### T14. Rolagem embutida do Roll20 `[[...]]`

Aprovada pelo dono do projeto em 16/12/2026.

- **Conflito:** `[[...]]` já é tabela do vault. Hoje `[[2d6]]d5` dá `unexpected`, e `[[1d6]]` procura uma nota chamada `1d6`.
- **Quando é rolagem:** o conteúdo até o `]]` que fecha tem outro `[[`; ou não tem `|` nem `#`, é lido inteiro como fórmula do Roll20, sem sobrar texto, e tem um dado ou uma função, ou é conta só de números com `+`, `*`, `%` ou `**`. Todo o resto continua tabela: `[[Armas]]`, `[[2026-12-16]]`, `[[5]]`, `[[dex]]`, `[[Armas + Escudos]]`. Para ler uma nota chamada `1d6`, escreva a coluna: `[[1d6|1]]`.
- **O que vale:** o total, como um número já pronto. Os dados dela são sorteados na ordem em que aparecem e não são peças do grupo de fora: `{[[1d6]], 5}kh1` compara dois números.
- **Onde:** no lugar de um valor, da quantidade (`[[2d6]]d5`), das faces (`1d[[2d4]]`) e de um alvo (`3d6>[[1+3]]`), uma dentro da outra. Uma lista dá `listHere`. No N de `k` e `d` e dentro de rótulos, não.
- **Detalhamento:** entre parênteses, `([3, 4])`.
- **Destaque:** a referência não diz se um crítico dentro da rolagem embutida colore o total de fora. Escolha padrão: **não colore**, porque ela vale como um número pronto. Deixe isso num só lugar do código, com um teste próprio, e anote em `open-points.md` que falta conferir no Roll20 com `/roll [[1d1]]+1d20`.
- **Arquivos:** nó `inline` em `ast.ts`, `roll20/parser.ts`, o avaliador, `hasDiceOrCall` e, na raiz, `src/table.ts` e `src/inline.ts`: `dice: [[2d6]]` sozinho hoje vira tabela antes de chegar ao motor, e `splitFlags` e `TABLE_LINK` não entendem um `[[` dentro do outro. Exporte do pacote a função que decide entre tabela e rolagem, para haver uma regra só.
- **Testes:** `[[3d6]]`, `[[5+3]]`, `[[2d6]]d5`, `[[ 3d6>[[1+3]] ]]`, `{[[1d6]], 5}kh1`, cada linha de "continua tabela", e as fixtures de tabela inalteradas.

### T15. Documentação

- `docs/syntax.md`: título e introdução dizem que cobre só o Roll20. Acrescente uma seção curta da notação Dice Roller: gramática, a regra de paridade e a tabela "Diferenças que ficam". Com T14, a regra de `[[...]]` e a linha na tabela de extensões.
- `docs/migration.md`: `3d6>1d6` e `5d6>=1d6` dizem "a d6 rolled once" e sugerem uma troca; agora é um d6 por dado, sem equivalente no Roll20, e o conselho é `|diceroller`. Acrescente a linha `1d6dl1`. Acrescente "Different from Dice Roller", com as diferenças que alguém pode ter nas notas: `-=`, `[3,5]`, `!!`, condição depois de `kh`, `kl2` e `kh3dl1`.
- `README.md` da raiz e do pacote: troque "as it was" e "It does not change" por um link para essas diferenças.
- `CHANGELOG.md`, em "Unreleased": o que mudou na notação Dice Roller, em frases de antes e depois.
- Não apague `docs/plans/`: o dono do projeto ainda vai ler `open-points.md`.

## Decisões

| # | Questão | Recomendação, e o que o plano assume |
| --- | --- | --- |
| 1 | Quando o código do Dice Roller contradiz a documentação dele | Seguir a documentação e não copiar defeitos. A alternativa, copiar tudo, faria `2d6kl2` dar 0 e `-=` não funcionar. |
| 2 | Rolagem embutida `[[...]]` (T14) | Fazer, com a regra acima. Aprovada. |
| 3 | Rolagens de nota do Dice Roller | Plano à parte. Não são do motor de dados. |

### Fora do motor: rolagens de nota

O README já diz que não há rolagem de seção, tag, linha e Dataview. A auditoria achou uma falha menos visível: a **escrita documentada de tabela** do Dice Roller, `[[Nota^bloco]]`, sem `#`, não é reconhecida e fica como código. O plugin só lê `[[Nota#^bloco]]`.

| Escrita do Dice Roller | Hoje |
| --- | --- |
| `[[Nota^bloco]]` | fica como código |
| `[[Nota^bloco]]\|Cabeçalho 2` | fica como código (só aceitamos o número da coluna) |
| `3d[[Nota^bloco]]` | fica como código |
| `1d4+1[[Nota^bloco]]` | vira fórmula, e dá erro |
| `[[Nota^bloco]]\|xy`, `\|lookup=2d20`, lista com bloco | fica como código |
| `[[Nota]]\|line`, `[[Nota]]\|heading-2`, `#tag`, `3dv(...)` | fica como código |

Para quem vem do Dice Roller, as três primeiras são as mais úteis, porque a leitura de tabelas já existe em `src/table.ts`.

## Critério final

- Nenhum teste `todo`; `documented`, `observed` e `differences` verdes.
- Roll20: nenhum resultado esperado alterado.
- `npm run lint`, `npm run build` e `npm test` verdes na raiz.
- `git diff` das fixtures antigas só com as fórmulas da tabela "Fixtures gravadas que podem mudar".
