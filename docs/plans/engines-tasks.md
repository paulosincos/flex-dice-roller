# Tarefas: aprimorar os motores

Execução do plano [engines.md](engines.md), que tem as decisões (M1 a M20), os detalhes (D1 a D13) e o desenho. Os scripts que conferem os motores estão em [engines-prototype.md](engines-prototype.md).

**O plano foi feito para ser executado sem perguntas até o fim da [tarefa 13a](#tarefa-13-validação-e-pr).** Só então o usuário entra, para validar no Obsidian e autorizar o push e o PR.

| # | Tarefa | Ponto | Commit |
| --- | --- | --- | --- |
| [1](#tarefa-1-registro-maior-do-dice-roller) | Registro maior do Dice Roller | 3 | `test: record more of the old engine` |
| [2](#tarefa-2-árvore-e-avaliador-únicos) | Árvore e avaliador únicos | 3 | `refactor: roll both notations with one evaluator` |
| [3](#tarefa-3-leitor-comum-e-avaliador-dividido) | Leitor comum e avaliador dividido | 3 | `refactor: share the reader and split the evaluator` |
| [4](#tarefa-4-registro-de-modificadores) | Registro de modificadores | 4 | `feat: read the dice modifiers from a registry` |
| [5](#tarefa-5-erros-tipados) | Erros tipados | 2 | `refactor: give typed messages from the engines` |
| [6](#tarefa-6-pacote-e-nomes) | Pacote e nomes | 1, 2 | `refactor: move the dice engines to their own package` |
| [7](#tarefa-7-marcadores-e-seletor) | Marcadores e seletor | 1 | `feat: choose the dice engine by name` |
| [8](#tarefa-8-dados-narrativos) | Dados narrativos | 5 | `feat: roll narrative dice` |
| [9](#tarefa-9-tabela-na-fórmula-no-pacote) | Tabela na fórmula, no pacote | 6 | `feat: read tables inside a formula` |
| [10](#tarefa-10-tabela-na-fórmula-no-plugin) | Tabela na fórmula, no plugin | 6 | `feat: roll tables of the vault inside a formula` |
| [11](#tarefa-11-botões-de-dado-do-histórico) | Botões de dado do histórico | 7 | `feat: build the formula with the die buttons of the history` |
| [12](#tarefa-12-documentação) | Documentação | todos | `docs: explain the engines, narrative dice and tables` |
| [13a](#tarefa-13-validação-e-pr) | Conferência final e roteiro de validação | todos | `docs: write the steps to validate in Obsidian` |
| [13b](#tarefa-13-validação-e-pr) | Validação do usuário, push e PR | todos | |

**Por que nesta ordem.** O avaliador único vem primeiro: enquanto mensagens e nomes não mudam, dá para comparar cada resultado com o motor atual, letra por letra. Depois dele, sobra um avaliador só para as tarefas seguintes. Os arquivos mudam de pasta uma vez só, na tarefa 6.

## Como começar, ou retomar

1. Leia [engines.md](engines.md) inteiro, depois este documento inteiro.
2. `git status` limpo, no branch `motor-roll20`. Compare `git log` com a coluna "Commit" da tabela acima: a primeira tarefa sem commit é a próxima. Se houver mudanças não commitadas, são de uma tarefa pela metade: confira-as com os passos dela e continue.
3. Leia o [registro da execução](#registro-da-execução), no fim deste documento: são as decisões já tomadas.
4. `npm ci`, e depois `npm run build`, `npm test` e `npm run lint`. Tudo tem de estar verde antes de começar.
5. Extraia os scripts para uma pasta temporária **fora do repositório** ([como](engines-prototype.md#como-rodar)) e rode `compare.ts` com 10 mil fórmulas. Tem de dar `0 different`.

## A integridade dos motores vem primeiro

O plano troca o avaliador dos dois motores e muda o código de lugar. O resultado de uma fórmula que já funciona não pode mudar em nenhum passo. São quatro conferências, e nenhuma depende do Obsidian:

| Conferência | Quando |
| --- | --- |
| Os testes dos motores, com os resultados registrados em `tests/fixtures/` | em toda tarefa |
| `compare.ts`, contra os motores do commit `e86146d` | 300 mil fórmulas nas tarefas 2, 3, 4, 5, 6 e 13a; 10 mil nas outras |
| O pacote copiado para uma pasta vazia: compila, gera `dist/` e passa nos testes dele | tarefas 6, 8, 9 e 13a |
| `mutate.mjs`, que mostra o que os testes não percebem | tarefas 1 e 13a |

Depois da tarefa 9, `compare.ts` continua em zero: ele pula as fórmulas com `[[`, que ganham um significado novo.

## Regras

1. **Uma tarefa por vez, na ordem.** Cada uma termina com tudo verde e vira um commit no branch `motor-roll20`.
2. **Verde** quer dizer `npm run build`, `npm test` e `npm run lint` sem erro nem aviso.
3. **Não faça push nem PR.** Isso é da tarefa 13b, com o OK do usuário.
4. **Nunca altere um resultado esperado** de `tests/fixtures/` para fazer um teste passar. As exceções estão escritas em cada tarefa. Fora delas, se um caso falhar, o erro está no código.
5. **Se faltar uma decisão, ou se o plano e o código se contradisserem, decida e siga.** Use a primeira destas fontes que responder:
   1. os resultados registrados em `tests/fixtures/` e o comportamento dos motores no commit `e86146d`, a não ser onde uma decisão M ou um detalhe D o muda de propósito;
   2. as decisões M e os detalhes D do plano;
   3. o desenho do plano e, na falta dele, o protótipo;
   4. a saída mais simples que **não** cria sintaxe, função, modificador nem configuração.

   Anote a decisão no [registro da execução](#registro-da-execução), no mesmo commit. Isto vale também onde `docs/syntax.md` e o `README.md` dos fixtures dizem "pergunte".
6. **Paridade com o Roll20 vem primeiro.** Nenhuma extensão muda o sentido de uma escrita que funciona lá.
7. **O motor Dice Roller não muda de comportamento** (M2).
8. **O avaliador não conhece motores** (M5). Uma diferença vira um dado na árvore ou uma regra, nunca um `if` pelo nome do motor.
9. Mensagens de commit em inglês, no estilo do histórico, com a regra do `CLAUDE.md`. Código e comentários em inglês. Nada de caminhos locais nem dados pessoais.
10. Não toque em nenhum vault do Obsidian.
11. **Pare só em três casos:** um resultado registrado teria de mudar e nenhuma exceção escrita cobre; o passo seguinte é para fora do repositório ou não tem volta (push, PR, vault, apagar algo que não está no Git); ou três tentativas diferentes falharam no mesmo ponto. No último caso, deixe o código verde (`git stash` ou desfaça), faça antes as tarefas que não dependem dele e só então relate o que tentou.
12. **Um teste que conta itens** de um arquivo de `tests/fixtures/` (`extensions.length`, `recorded.length`...) é atualizado quando a tarefa manda acrescentar casos. Só a contagem muda.

## Armadilhas

| Armadilha | O que fazer |
| --- | --- |
| Os testes rodam o TypeScript direto no Node, que só apaga os tipos | Nada de `enum`, `namespace` ou `constructor(private x)`. |
| Imports | Sempre com a extensão `.ts`, e `import type` para tipos. |
| A `lib` é ES2018 | Não existem `flatMap`, `flat`, `.at()`, `Object.fromEntries`, `matchAll`, `replaceAll` nem `trimEnd` em `src/`, `main.ts` e `packages/*/src/`. Nos testes pode. |
| Safari antigo no celular | Não use lookbehind em regex (`(?<!...)`). |
| `src/i18n.ts` e `tests/i18n.test.ts` | Não edite: são cópias de arquivos comuns a outros plugins. Só `src/locales/` muda. |
| Mensagens | Toda chave existe nos 9 arquivos de `src/locales/`, com os mesmos `{marcadores}`. O plano traz en e pt-BR. Traduza as outras sete. |
| Configurações | Toda opção nova entra nas duas telas: `getSettingDefinitions()` e `draw()`. |
| Windows | Um comando muito longo falha: grave um script num arquivo e rode-o. Os arquivos podem vir com CRLF: normalize antes de comparar textos. |
| Comandos demorados | `compare.ts` com 300 mil e `mutate.mjs` levam minutos: rode em segundo plano. |
| `git stash`, `git checkout` | Nunca desfaça um commit de uma tarefa pronta para "recomeçar": corrija com outro commit. |
| `\|` numa tabela Markdown | Vira `\\|`. Nos documentos, confira como fica na tela. |

---

## Tarefa 1: registro maior do Dice Roller

O registro atual tem 94 fórmulas. Antes de trocar o avaliador, grave mais, **com o motor de hoje**.

**Arquivos:** `tests/fixtures/engine-parity-legacy-more.json` (novo), `tests/parity-legacy.test.ts`, `tests/parser.test.ts`, `tests/engine.test.ts`, `tests/fixtures/README.md`.

1. Escreva um script temporário, fora do repositório, que rola com `src/dice/legacy/roll.ts` e grava no formato de `engine-parity-legacy.json`, sem o campo `newEngine`. Use as sementes 1, 2 e 3, e `average` com a semente 1.
2. Cubra, com pelo menos 150 fórmulas:
   - cada modificador (`k`, `kh`, `kl`, `dl`, `dh`, `!`, `!!`, `!i`, `!!i`, `!3`, `r`, `ri`, `r2`, `u`, `s`, `sa`, `sd`), sozinho e com condição;
   - **todos os pares** de modificadores de classes diferentes, nas duas ordens;
   - cada condição (`=`, `=!`, `<`, `>`, `<=`, `>=`, `=<`, `=>`, `-=`, `=-`), com número e com alvo rolado, e dentro de `!` e de `r`. Inclua `1d6r-=4` e `1d6!-=3`, em que a condição nunca é verdadeira;
   - cada tipo de dado: `d6`, `d%`, `d`, `dF`, `1dS`, `d66%`, `d[3-5]`, `d[-3-3]`, `d[1,3,5]`, `d[1,1,5]`, `d1`;
   - quantidade calculada, fracionária, zero, negativa e rolada, inclusive `(1d4)d6` com destaque;
   - empates em `k` e `d` depois de `s`;
   - nomes: `ataque`, `dano*2`, `(dano)d6`, `dex`, nome dentro de nome, nome sem dados;
   - `2^1024` e outros resultados infinitos.
3. Em `errors`, acrescente os limites: `10001d6`, `9999d6+2d6`, `9950d6!i`, `5001d66%`, e nome que se refere a si mesmo.
4. Faça o teste ler os dois arquivos com o mesmo código.
5. Feche as lacunas que uma medição com defeitos propositais encontrou (340 defeitos, 40 não percebidos, alguns sem efeito nenhum):
   - Dice Roller: alvo rolado sem quantidade (`3d6>d6`, `3d6>d%`, `3d6>dF`); `u` com tantos dados quantas faces (`6d6u`, `3d[3-5]u`, `7d6u`); a posição no erro de um caractere inesperado, depois de espaços; uma contagem em que todos os dados falham, com destaque; os limites exatos (`1000000000` e 10.000 dados).
   - Roll20, em `parser.test.ts` e `engine.test.ts`: `f` sem alvo (`3d6>3f`); alvo que começa com ponto (`3d6>.5`); `2* *3`; nome de função com ponto que não existe (`a.b(1)`); separador sem texto depois (`1d6, `); `5d6m|avg`; destaque `mixed` numa soma de duas funções; fórmula salva entre parênteses no detalhamento; `4d6k` e `4d6d` sem número; alvos rolados de `m` e de sucesso no mesmo dado, nas duas ordens (`5d6m2>(1d4)>(1d6)` e `5d6>(1d6)m2>(1d4)`); um dado com extras de `!` dentro de `each`.
6. Rode `mutate.mjs` em `src/dice` com 300 defeitos e cubra o que ele mostrar. Deixe de fora só as trocas que não mudam nenhum resultado, e liste-as no corpo do commit.

**Aceite:** nenhum arquivo de `src/` mudou. Os casos novos passam. Apagar uma linha qualquer de `modify` em `legacy/roll.ts` faz algum caso novo falhar (confira e desfaça).

---

## Tarefa 2: árvore e avaliador únicos

A maior tarefa. O desenho está no [ponto 3](engines.md#ponto-3-uma-árvore-e-um-avaliador), e o [protótipo](engines-prototype.md) já passa em todas as comparações. Use-o como guia de comportamento. Ele não serve como código: usa `any` e converte uma árvore em outra. Aqui, os parsers gravam a árvore comum direto.

Se ela ficar grande demais para um passo só, faça primeiro o Roll20 na árvore nova (com o motor do Dice Roller ainda separado) e depois o Dice Roller. Os dois passos entram no mesmo commit.

**Arquivos, ainda em `src/dice/`:** `ast.ts`, `parser.ts`, `evaluate.ts`, `highlight.ts`, `index.ts`, `review.ts`, `types.ts`, `legacy/notation.ts`. Sai `legacy/roll.ts`.

1. **`ast.ts`:** a árvore do plano: `Formula`, `Rules`, `Target`, `Faces`, `DiceNode`, `Step`. Deixe `custom` para a tarefa 4 e `symbols` e `table` para as 8 e 9. Exporte as duas regras prontas, cada uma no seu parser.
2. **`parser.ts`** grava a árvore nova. Os modificadores podem vir em qualquer ordem, e as etapas saem na ordem do Roll20. No dado Fate, `critical.faces` é falso e `targets` é `index`. Cada `Target` guarda a posição.
3. **`legacy/notation.ts`** grava a mesma árvore. Sai a opção `defaultFaces`, que ninguém mais usa: `3d` são dados de 100 faces. As mensagens de erro não mudam.
4. **`evaluate.ts`** rola a árvore, com [a ordem dentro de um dado](engines.md#a-ordem-dentro-de-um-dado) do plano. `highlight.ts` fica com as duas regras de destaque.
5. **Fórmulas salvas:** o avaliador recebe da fachada uma função `read(formula, engine): Formula`. `LegacyBridge`, `LegacyValue`, `Link`, `rollLegacyName` e o código de ligação em `index.ts` saem. Quem decide o quê está em [Fórmula salva de outro motor](engines.md#fórmula-salva-de-outro-motor).
6. **`index.ts`:** `check` e `roll` ficam iguais por fora. A sugestão do outro motor usa a árvore comum.
7. **`review.ts`** lê a árvore comum, com as mesmas regras de hoje.

**Testes**

- `roll.test.ts` e `notation.test.ts` conferem a API e a árvore que saem. Adapte **como** eles leem (o `Outcome` comum, os nós novos), e nunca o resultado. Cada teste de hoje continua existindo.
- `engine.test.ts`: só estes seis testes mudam de resultado, por M7 e D13. A lista saiu de rodar os testes de hoje no protótipo:

| Teste | Passa a ser |
| --- | --- |
| `velho+1 keeps the explosion mark and the sum` | o destaque é `max`: o 6 de `velho` conta, pela regra da fórmula principal |
| `the legacy value has no dice of its own, so wild cannot find the natural face` | `wild(velho, 1d6!)` rola, e o 1 natural de `velho` conta para a falha crítica |
| `a saved formula of the new engine comes back as a number` | o mesmo total, com o detalhamento `({[2d, 5]})+1` |
| `a list or a text is not a number, and the errors are readable` | `lista+1` dá a lista 3, 6. Os outros dois erros não mudam, e um texto numa conta continua sendo erro |
| `the same chain from the legacy engine counts each passage` | `n1` dá `selfRef` em `n11`, como no teste anterior a ele (D13), e `n2` dá 5. O laço continua sendo erro |
| `the limit of dice adds up the dice of the two engines` | no Dice Roller, `5000d6+novo` tem 10.000 dados e rola; `5001d6+novo` é o que dá `tooManyDice`. As outras linhas não mudam |

- Nenhum outro teste de `engine.test.ts` muda. Um que pareça exigir mudança é um defeito no código.

**Comparação com o motor antigo.** Rode `compare.ts` com 300 mil fórmulas e duas sementes diferentes. Escreva no corpo do commit quantas foram comparadas. Se aparecer uma diferença, o script mostra as três fórmulas mais curtas de cada tipo.

**Aceite:** zero diferenças na comparação. `git grep -iE "roll20|legacy|engine" src/dice/evaluate.ts` só encontra o tipo `Engine`, repassado a `read`.

---

## Tarefa 3: leitor comum e avaliador dividido

Nenhum comportamento muda.

1. **`src/dice/reader.ts`:** a classe que guarda o texto e a posição, com espaços, dígitos, número, nome e trecho. Os dois parsers a usam. O do Dice Roller continua tirando espaços e chaves antes, com o mapa de posições.
2. **`src/dice/evaluator/`**, no lugar de `evaluate.ts`: `index.ts` (entrada, contas e nomes), `dice.ts` (sorteio), `steps.ts` (uma função por etapa), `groups.ts`, `calls.ts`, `breakdown.ts` e `highlight.ts`. Cada arquivo com cerca de 350 linhas no máximo.

**Aceite:** nenhum teste muda, a não ser nos caminhos dos imports. A comparação da tarefa 2 continua em zero.

---

## Tarefa 4: registro de modificadores

Desenho no [ponto 4](engines.md#ponto-4-registro-de-modificadores).

**Arquivos:** `src/dice/modifiers/types.ts`, `modifiers/registry.ts`, `modifiers/roll20.ts` (os da notação), `parser.ts`, `evaluator/steps.ts`, `evaluator/groups.ts`, `types.ts`, `index.ts`, `tests/modifiers.test.ts` (novo).

1. Contrato, `createModifiers` e os modificadores da notação como entradas do registro, que preenchem as `DiceParts`. O `switch` de `modifiers()` no parser deixa de existir.
2. A etapa `custom` e o `ModifierDice` no avaliador, que rola o alvo na vez dela. `RollRequest.modifiers`, com o registro da notação como padrão. `createModifiers(externos)` sempre inclui os da notação.
3. `check` também usa o registro do pedido.
4. Mensagem nova `error.modifierGroup`: "{name} only works on dice, not on a group." / "{name} só funciona em dados, não em um grupo.". Se faltar o número ou o alvo, use `conditionNumber`.

**Testes**

- Um externo `top`, que faz o mesmo que `kh`, dá o mesmo total, detalhamento e destaque que ele em 1.000 rolagens, em dado e em grupo.
- Um externo com `score` (sozinho, com `>4` e dentro de `each`), um com `reroll` (conta no limite, e o crítico usa o valor novo), um com alvo rolado, um ignorado em `|avg` e um que age nela.
- `>4f1`, `f1>4`, `!!!`, `4d6r1r3`, `m3`, `m2>4` e `cs20` dão os mesmos resultados e os mesmos erros de hoje.
- Vários externos no mesmo dado, misturados com `kh`, `>` e `s`.
- `createModifiers` recusa `khd`, `sf`, `dd`, `kh`, `Top`, `a1` e um nome repetido. Aceita `top` e `khx`.
- Com `khx` e `top` registrados, `4d6khd1`, `4d6kh3` e `1d6kh` continuam iguais, e `4d6khx`, `4d6topkh1` e `4d6khtop` são lidos como no plano.
- `reroll` e `score` num grupo dão `modifierGroup`. `fail` chega ao usuário.
- `top` no motor Dice Roller continua desconhecido.

**Aceite:** todos os casos registrados do Roll20 passam sem mudança. A comparação da tarefa 2 continua em zero.

---

## Tarefa 5: erros tipados

Desenho em [Erros tipados](engines.md#erros-tipados). O usuário não vê diferença.

1. **`src/dice/messages.ts`:** `MessageVars`, `DiceMessage`, os textos em inglês e `message(code, vars)`. Copie os textos de `src/locales/en.ts`, menos o de `unknownName`.
2. Os motores, as funções e os modificadores usam `message()` no lugar de `t()`. `DiceSyntaxError` e `RollError` desaparecem, e só `DiceError` fica, com a mensagem tipada dentro.
3. `ctx.fail(text)`, o `fail` dos modificadores e o `{ error }` do `resolve` viram `{ code: 'text' }`. As funções internas precisam dar erros tipados, então `fail` aceita um texto ou uma `DiceMessage`. As notas de uma função também.
4. `check` e `roll` devolvem `Failure`. A sugestão do outro motor sai do texto e vira `otherEngine`, **nos dois sentidos** (M10): o motor do pedido não leu, o outro lê, e a árvore tem um dado ou uma função. `reviewFormula` devolve a `DiceMessage`.
5. **No plugin, `src/messages.ts`:** `messageText(message)`, com o mapa completo de códigos para chaves, e `failureText(failure)`, que junta a sugestão. Nesta tarefa, a sugestão do Dice Roller para o Roll20 **ainda não aparece**, porque o marcador novo só existe na tarefa 7. Os lugares estão em [Erros tipados](engines.md#erros-tipados): os erros são traduzidos logo depois da fachada, e as notas, ao desenhar.
6. `formatNumber` vai para `src/dice/format.ts`, e `validAlias` vira `isName` em `src/dice/names.ts`. A fachada exporta os dois, mais `createRegistry`, `createModifiers` e os tipos dos contratos.

**Testes**

- `engine-cases.json` e `engine-parity-roll20.json` guardam as chaves como `error.x` e `result.x`. Os arquivos não mudam: o teste compara com o código.
- **Exceção autorizada:** em `errors` dos registros do Dice Roller, o texto de nome desconhecido passa a ser o do pacote. Só ele.
- Um teste do plugin percorre todos os códigos, nos 9 idiomas, e confere que há tradução e que os `{marcadores}` batem com `vars`. Outro confere uma mensagem dentro de outra.
- Com `setLocale('pt-BR')`, o texto mostrado para 10 erros e para as duas notas é o mesmo de antes. Grave esses textos antes de mudar o código.
- Uma função externa que falha com texto, uma com nota em texto e duas notas iguais (aparecem uma vez).

**Aceite:** nada em `src/dice/` importa algo de fora dela. Confira também com `tsc`, só com a `lib` ES2018. `compare.ts` dá zero: ele já lê os dois formatos de erro.

---

## Tarefa 6: pacote e nomes

Desenho em [O pacote](engines.md#o-pacote). Nenhum comportamento muda.

1. `packages/dice-parsers/`, com a estrutura do plano. Use `git mv` para guardar o histórico dos arquivos. `legacy/notation.ts` vira `diceroller/parser.ts`, e `parser.ts` vira `roll20/parser.ts`.
2. `Engine` passa a ser `'roll20' | 'diceroller'`, e `legacy` some do pacote inteiro: código, testes, comentários e nomes de arquivo. Os registros viram `engine-parity-diceroller.json` e `engine-parity-diceroller-more.json`, e o campo `newEngine` vira `roll20`.
3. O plugin acompanha, **só nos nomes**: onde ele usa `'legacy'` como motor, passa a usar `'diceroller'`. A configuração, os marcadores e os textos mudam na tarefa 7: até lá, `|legacy` ainda escolhe o motor `diceroller`. `readHistory` deixa de aceitar `legacy`. Uma entrada gravada com ele fica sem motor e é lida como `diceroller`, que é o mesmo.
4. **`package.json` da raiz:** `"workspaces": ["packages/*"]`, `"dice-parsers": "*"` em `devDependencies`, e os scripts:
   - `build`: o do pacote, depois o de hoje;
   - `test`: `node --test "tests/*.test.ts" "packages/*/tests/*.test.ts"`.
5. **`package.json` do pacote:** `"type": "module"`, `"main"` e `"types"` em `src/index.ts`, `"private": true`, as dependências de desenvolvimento dele (`typescript`, `esbuild`, `@types/node`, nas versões da raiz) e os scripts `check` (`tsc` sem DOM), `build` e `test`.
6. **`build.mjs`** gera `dist/`: `index.js` com o esbuild (ESM, ES2018), os `.d.ts` com `tsc --declaration --emitDeclarationOnly`, e um `package.json` com `main: index.js` e `types: index.d.ts`. Copia também `LICENSE` e `README.md`. Para funcionar no Windows, rode o `tsc` com `process.execPath` e o caminho de `typescript/bin/tsc`, e não com `npx`. Nos `.d.ts`, os imports continuam com `.ts`: foi testado que o TypeScript os lê, então não os troque.
7. **Ajustes em volta:**
   - `npm install`, com o `package-lock.json` novo no commit: o CI usa `npm ci`. Confira com `npm ci` e tudo verde de novo.
   - `LICENSE` do pacote: cópia da raiz, que já tem os dois autores. `README.md` do pacote: um parágrafo e um exemplo. O texto completo é da tarefa 12.
   - `.gitignore`: `dist/`.
   - `tsconfig.json` da raiz: `exclude` com `packages/*/tests` e `packages/*/dist`.
   - `eslint.config.mjs`: ignorar `packages/*/dist/**` e `packages/*/build.mjs`; tratar `packages/*/tests/**` como os testes da raiz.
   - `.github/workflows/release.yml`: no linter do Obsidian, ignorar `**/tests/**` e `packages/*/dist/**`.
   - O CI já usa os scripts da raiz, e não muda.
8. **Testes:** vão para o pacote `engine-cases`, `functions`, `modifiers`, `notation`, `parity-*`, `parser`, `roll`, `tests/fixtures/` e as partes de `engine` e `review` que só usam a fachada. Ficam no plugin `boundary`, `format`, `history`, `i18n`, `inline`, `table` e o resto de `engine` e `review`. O número total de testes não diminui.
9. `boundary.test.ts` do plugin confere que `main.ts` e `src/` só chegam aos motores por `'dice-parsers'`. Um `boundary.test.ts` no pacote confere a tabela "Quem pode importar quem" e que nada sai da pasta.
10. `docs/syntax.md` vai para o pacote. Corrija os links para ela e para os fixtures. No `README.md` dos fixtures, troque "legado", "motor antigo" e "motor novo" pelos nomes dos motores.
11. Rode os testes do pacote também contra `dist/index.js`: um script temporário que rola todos os casos registrados pelos dois caminhos e compara.

**Aceite**

- Copie `packages/dice-parsers/` para uma pasta vazia, fora do repositório. `npm install`, `npm run check`, `npm run build` e `npm test` passam lá.
- Nessa mesma pasta, faça `npm pack` em `dist/` e instale o resultado num projeto vazio. Um `.mjs` que importa `dice-parsers` rola `2d6+3`, e um `.ts` que o usa passa no `tsc`.
- `git log --follow` mostra o histórico de `roll20/parser.ts`.
- `git grep -iE "legacy|legado" packages/` não encontra nada.
- `compare.ts` dá zero com 300 mil fórmulas, agora no pacote.

---

## Tarefa 7: marcadores e seletor

Desenho no [ponto 1](engines.md#ponto-1-nomes-dos-motores-e-seletor). `narrative` só entra na tarefa 8.

1. **Marcadores** em `parseInline`, `splitFormula`, `flagFor` e `importedFormulas`. `flagFor(engine, selected)` só escreve quando os dois são diferentes (M8). A importação grava sempre `|diceroller`, a menos que a fórmula já tenha um marcador (M11). Um marcador antigo numa fórmula importada conta como flag desconhecida, e a fórmula vem como está.
2. **Configuração `engine`**, com a validação na carga, e o dropdown nas duas telas.
3. **`setEngine`** faz o que está em [Seletor](engines.md#seletor), inclusive redesenhar o histórico.
4. **Histórico:** o nome do motor só quando é diferente do selecionado (M9).
5. **Sugestão nos dois sentidos**, com `{engine}` e `{marker}` (M10).
6. **Mensagens** nos 9 idiomas e **nomes no código**, das duas tabelas do ponto 1.

**Testes:** cada marcador com cada motor selecionado; os dois juntos; `|legacy` como flag desconhecida; `data.json` com `legacyMode: true` e com um `engine` inválido (pela função pura que valida); entrada com `engine: "legacy"`; a sugestão nos dois sentidos; `flagFor` e `historyFormula` com cada motor selecionado; importação com e sem marcador.

**Aceite:** `git grep -i legacy` só encontra `--legacy-peer-deps` em `release.yml`, os testes que conferem os termos antigos, `docs/plans/` e os documentos que a tarefa 12 reescreve.

---

## Tarefa 8: dados narrativos

Desenho no [ponto 5](engines.md#ponto-5-dados-narrativos).

**No pacote**

1. `narrative/parser.ts`, com as faces do plano, e o nó `symbols` no avaliador. `Engine` ganha `'narrative'`, e nasce `SelectableEngine`.
2. A fachada exporta `isNarrative(formula)`. O nome vencer (D1) é com o plugin.
3. `tally` com `symbol`, `RollRequest.symbolName` e o erro `averageSymbols`.
4. `docs/syntax.md` ganha a seção "Dados narrativos".

**No plugin**

5. A regra de [qual motor lê uma fórmula](engines.md#qual-motor-lê-uma-fórmula) numa função só, usada pela nota, pela janela, pelo histórico, pelas fórmulas salvas e pela validação. Ela recebe uma função que diz se um texto é um nome conhecido: fórmula salva, ou campo numérico da nota quando há nota. Só leia os campos da nota quando a fórmula inteira for uma palavra.
6. `NARRATIVE` sai de `inline.ts`. O histórico aceita e grava `narrative`, e nunca mostra esse nome.
7. O comando de verificação já pula as fórmulas narrativas, porque o parser do Dice Roller as recusa. Só acrescente o teste.
8. `itemText` mostra `2 Sucesso, 1 Ameaça`, ou `symbol.none`. Arredondamento e sinal não se aplicam. `label` vira `symbol` em `checked()`, no avaliador.
9. `rollInline` devolve também o motor que rolou. `log` e `dice-mod` usam esse, em vez de perguntar de novo a `inlineEngine`.
10. A importação deixa as fórmulas narrativas sem marcador (D11).

**Testes**

- Cada face de cada dado, com sorteio roteirizado, comparada com a tabela do plano. Confira também a soma de cada símbolo por dado.
- Dados lidos de `2g1y1p`, `GgPp`, `3pro boo`, `2g 1d`, `3p` (dificuldade), `1a2p` (proficiência), `1diff1p` (dificuldade e proficiência), `sb` (um de complicação), `1w`.
- Não são narrativas: `3d`, `w`, `1dS`, `4dF`, `d`, `2d1g`, `2g1y+1`, `Gg Boo`.
- Anulação total ("Nada"), triunfo com falhas, triunfo e desespero juntos, só força.
- Nome que vence: `cab` como fórmula salva e como campo da nota.
- Fórmula salva narrativa sozinha, em `repeat` e numa conta.
- `2g1y|roll20`, `2g1y|avg`, `dice-mod: 2g1y`, `0g1y`, `0g`, `10001g`. Importação de `2g1y`.
- Os dois testes de `inline.test.ts` que hoje esperam que `2g1y` fique como código passam a esperar uma rolagem. **Exceção autorizada.** Também nos testes que usam `tally` com `label` (`format.test.ts` e `functions.test.ts`): o campo passa a ser `symbol`.

---

## Tarefa 9: tabela na fórmula, no pacote

Desenho no [ponto 6](engines.md#ponto-6-tabela-dentro-da-fórmula).

1. Nó `{ type: 'table'; target: string; column: number | null }`, lido só pelo parser do Roll20, com a regra do `]]` fechado, antes de procurar um rótulo.
2. No avaliador: `RollRequest.table`, o que vale a célula, `averageTable`, `noTables` e `tableNotLoaded`. A fachada entrega a função que lê o texto da célula. Uma célula com fórmula passa pelo mesmo caminho de uma fórmula salva. Um erro dentro dela vem embrulhado em `tableCell`. `tableNotLoaded` nunca é embrulhado nem transformado em texto.
3. A sugestão do motor Roll20 também vale para uma fórmula com tabela.
4. `engine-parity-roll20.json`: em `extensions`, as fórmulas da tabela de testes do plano que o Roll20 recusa (`invalid`) ou corta (`cut`) e aqui rolam. Em `refused`, `1d6 [[Armas]]` e `1d6[[Armas]]`. Em `recorded`, `[[fogo] 1d6` com o dado 2 e o total 2, e `1d6 [[fogo]` com o dado 6 e o total 6. O teste de `extensions` passa uma `table` que devolve sempre `5`.
5. `docs/syntax.md`: a gramática, a seção "Tabelas", a tabela de extensões e a de recusas. Tire `[[...]]` de "Fora do escopo" e explique a diferença.

As escritas novas já foram testadas na página do Roll20 ([tabela](engines.md#gramática)). Não é preciso testar de novo.

**Testes:** cada tipo de célula; célula com `2g1y` (texto) e com `` `dice: 2g1y` ``; célula com `` `dice: ...` `` e com cada marcador; texto em `repeat`, sozinho, numa conta, num grupo e em `max`; `{[[A]], 1d6}kh1`; tabela em quantidade e em alvo; célula que leva a outra tabela e a si mesma (para no limite de profundidade); `|avg`; rótulo depois (`[[A]][Nome]`); coluna `0`, `x` e vazia; alvo vazio; `pick` usa um sorteio só e conta no limite; pedido sem `table`.

---

## Tarefa 10: tabela na fórmula, no plugin

Desenho em [No plugin](engines.md#no-plugin).

1. **`src/tables.ts`:** o gravador de sorteios, a repetição até 20 tabelas, o carregador e a regra do passo 5. Nada importa o Obsidian: ele recebe a função que lê a nota.
2. **Separar as flags** com uma função só, que respeita `[[...]]`, em `parseInline`, `splitFormula` e `importedFormulas`.
3. **`parseInline`** aceita `[[...]]` dentro de uma fórmula, com as exceções do plano, e `parseTableRoll` lê a coluna dentro do link (D10).
4. **`main.ts`:** `rollWith`, `rollTyped` e `rollInline` devolvem o resultado ou uma `Promise` dele, e recebem a nota de origem. Os lugares que chamam são `renderRoll` (primeira rolagem, clique e `dice-mod`), `writeAllMods`, a janela, o painel e "rolar de novo". Sem tabela, tudo continua síncrono.
5. **Corridas:** um resultado que chega depois de a nota ser redesenhada ou apagada, de a janela fechar ou de um clique mais novo é descartado. A primeira rolagem de uma mesma chave é compartilhada entre painéis.
6. **Texto como Markdown** na nota e na janela, com `MarkdownRenderer` e um componente dono que é descarregado junto. O widget do Live Preview já faz isso para a tabela sozinha.
7. `dice-mod:` escreve o texto da tabela sem escapar `*`, `[` e `]`.

**Testes, sem Obsidian:** o resultado mais novo vale, mesmo que o mais velho termine depois; duas leituras da mesma chave dividem a `Promise`; a repetição usa os mesmos sorteios; uma tabela em que metade das células leva a outra mantém a distribuição em 20.000 rolagens; o limite de 20; erro de nota, de seção e de coluna; `1d6+[[A|2]]|form` e `[[A]]+1\|roll20` separados certo; as escritas que continuam como código, inclusive `3d[[Nota]]`, `[[Nota]]|2`, `[[Nota]]|line`; `[[#Encontros]]+1`, que hoje seria recusada pelo `#`; `[[Nota|2]]` e `[[Nota|arma]]` sozinhas; texto com link em `dice-mod`.

**Aceite:** com uma fórmula sem tabela, `rollInline`, `rollTyped` e `rollWith` devolvem o resultado direto, e não uma `Promise`. Releia cada caminho assíncrono de `main.ts`, que não tem testes: o que ele faz se a nota, a janela ou o painel já fechou. O que só o Obsidian mostra vai para o roteiro da 13a.

---

## Tarefa 11: botões de dado do histórico

Desenho no [ponto 7](engines.md#ponto-7-botões-de-dado-do-histórico).

1. Os botões do painel usam `dieButton` no campo, com o motor selecionado, e dão foco a ele.
2. `dialog.rollDie` vira `dialog.addDie`, nos 9 idiomas: "Add 1d{faces}" / "Acrescentar 1d{faces}".

**Aceite:** `dieButton` já tem testes. Nenhum outro comportamento do painel muda.

---

## Tarefa 12: documentação

1. **`README.md`:** os dois motores pelo nome, o seletor, os marcadores, os dados narrativos (com a tabela de letras), a tabela dentro da fórmula (com a regra da célula) e os botões do histórico. Tire "narrative dice" da lista do que não vem do Dice Roller. Avise que, com o Dice Roller também ligado, os dois plugins desenham os mesmos códigos.
2. **`docs/migration.md`:** troque os termos antigos. Acrescente os dados narrativos, com a diferença do `diff`.
3. **`CHANGELOG.md`**, em `Unreleased`: descreva só o resultado final. Nada disto foi publicado, então não cite `|legacy` nem "Modo legado".
4. **`manifest.json` e `package.json`:** a descrição troca "a legacy engine for Dice Roller notes" por "a Dice Roller engine for older notes". A do `manifest.json` não pode ter as palavras "obsidian" nem "plugin".
5. **`README.md` do pacote:** o que é, um exemplo de `check` e `roll`, os erros tipados, o registro de funções, o de modificadores e as tabelas. Em inglês.
6. Role no código cada exemplo novo dos documentos, com um script temporário.

**Aceite:** `git grep -i legacy` só encontra `--legacy-peer-deps`, os testes dos termos antigos e `docs/plans/`. Todo link relativo funciona.

---

## Tarefa 13: validação e PR

### 13a, sem o usuário

1. **Integridade dos motores,** pela última vez:
   - `compare.ts` com 300 mil fórmulas e duas sementes: zero diferenças;
   - `mutate.mjs` no pacote, com 400 defeitos. Cubra com testes os que mudam um resultado, num commit à parte (`test: ...`);
   - o pacote numa pasta vazia, com `npm install`, `check`, `build` e `test`, e o projeto vazio que instala o `dist/`, como na tarefa 6.
2. `npm ci` e tudo verde. O linter do Obsidian, com o comando de `release.yml`, numa cópia do repositório.
3. Grave em `docs/plans/validation.md` um roteiro de validação no Obsidian, com a nota de teste dentro dele. Os itens:
   - o seletor, nas duas direções, com uma nota aberta;
   - os dois marcadores numa nota e numa tabela;
   - o histórico antigo, com o nome do motor;
   - uma importação do Dice Roller ou do Dice Rolls;
   - a sugestão de marcador nos dois sentidos;
   - uma fórmula salva de um motor dentro do outro;
   - dados narrativos: na nota, na janela, no histórico, em fórmula salva e em `dice-mod`;
   - tabela na fórmula: número, fórmula, texto, texto com imagem, coluna, outra nota, esta nota, tabela editada e tabela que não existe;
   - a mesma nota aberta em leitura e em edição, com o mesmo resultado;
   - os botões do histórico;
   - no celular ou no tablet, se o usuário puder.
4. **Pare e relate ao usuário:** o resultado das conferências, o [registro da execução](#registro-da-execução) e o roteiro. Não copie nada para o vault.

### 13b, com o usuário

1. Corrija o que ele encontrar, com um commit por correção. Uma correção nos motores passa de novo por `compare.ts`.
2. Com a validação aprovada, apague `docs/plans/`. Se algum item de [Fica para depois](engines.md#fica-para-depois) ainda interessar, o usuário decide onde guardá-lo. Confira que nenhum documento, comentário ou teste aponta para lá.
3. Com o OK do usuário, faça o push e abra o PR de `motor-roll20` para o `main`. Não faça o merge e não mude a versão.

---

## Registro da execução

Uma linha por decisão que o plano não trazia, no commit da tarefa. Vazio até a execução começar.

| Tarefa | Decisão | Por quê |
| --- | --- | --- |
| 1 | O arquivo novo (`engine-parity-legacy-more.json`) grava `Infinity` e `NaN` como texto (`"Infinity"`), e o teste converte de volta. Os casos ficam um por linha. Os casos enormes (`10000d1`, `2500d1111%`) só têm a semente 1. | O JSON não tem esses números (regra 5, item 1: o teste lê os dois arquivos com o mesmo código). Os dois casos de 10.000 dados ocupam muito espaço por semente. |
| 1 | Os testes novos do Roll20 ficam em `parser.test.ts`, `engine.test.ts` (só comportamento que não muda na tarefa 2: dois dados, nomes do Roll20, funções), `functions.test.ts` e `notation.test.ts`. O que depende da ligação entre os motores (`index.ts`, profundidade de nomes entre motores) ficou sem teste novo. | A tarefa 2 apaga essa ligação e muda a contagem (D13); um teste novo ali quebraria sem ser um defeito (regra 5, item 2). |
| 2 | A fachada ganha `readFormula` e um `rollFormula` que lança `DiceError` e não põe a dica do Dice Roller. `roll` continua devolvendo `{ error }` e põe a dica só na fórmula da rolagem, nunca numa fórmula salva. Os testes usam o `rollFormula` por `tests/helpers.ts`. | Os testes do Roll20 liam o erro cru do avaliador; a dica pertence à fachada. |
| 2 | O campo `extra` do dado virou `from`, que aponta para o dado de origem da explosão. `each` e `wild` agrupam os dados por `die.from ?? die`. | O `s` do Dice Roller reordena os dados, e agrupar pela posição quebraria a cadeia de uma explosão. |
| 2 | Em `roll.test.ts`, os testes leem o que o antigo `rollFormula` devolvia (`total`, `dice`, `allMax`) por um invólucro local sobre a fachada, e `dice` sai do detalhamento (`[6, 1d, 4*]`). Duas afirmações que usavam a opção `defaultFaces` (`roll('d', …, { defaultFaces: 8 })` e `p('d', 20)`) foram tiradas. | A opção deixou de existir: `3d` sem faces vale 100 em toda parte (passo 3 da tarefa). Nenhum outro teste sumiu. |
| 2 | No Dice Roller, `1d66%` informa mínimo 11 e máximo 66, e o `noFaces` do Roll20 é checado antes do `tooMany`, como no código antigo. | Mantém os resultados do motor antigo (a comparação deu 0 diferenças) e os erros na mesma ordem. |
| 2 | O `DiceSyntaxError` e o `RollError` deram lugar ao `DiceError` também no analisador do Dice Roller. `tryParse` saiu; o teste tem um invólucro próprio. | Um tipo de erro só para os dois motores, como o avaliador único precisa. |
| 3 | O avaliador ganhou dois arquivos além dos listados: `evaluator/types.ts` (os tipos internos e os limites `MAX_*`) e `evaluator/values.ts` (números, contas, condições dos alvos e `uniqueDice`, que todas as partes usam). `evaluator/index.ts` reexporta `functionsOf`, os limites e os tipos `EvalRequest` e `ReadFormula`: a fachada e os testes só importam dele. | Sem um lugar comum para esses trechos, `dice.ts`, `groups.ts` e `calls.ts` teriam de importar o `index.ts`, que importa os três (regra 5, item 4: a saída mais simples). |
| 3 | Para não haver importação circular, o avaliador de nós vai dentro do `Run` (`run.evaluate`), e as partes chamam por ali. `index.ts` o preenche em `evaluateFormula`. | A tarefa pede evitar importações circulares, e passar a função é o caminho sem comentário a explicar. Assim não há nenhuma importação circular em tempo de execução, conferida por um script. |
| 3 | `MAX_NUMBER` agora vive em `reader.ts`. Os dois parsers deixaram de exportá-lo, porque ninguém mais o importava. O `Reader.slice` pede os dois limites, para não cortar um trecho vazio por engano. | Uma só definição para os dois parsers (regra 5, item 4). |
| 4 | O lado do avaliador ficou em `evaluator/custom.ts` (novo), e `Unit` ganhou `die`. | `steps.ts` e `groups.ts` usam a mesma lógica (regra 5, item 4). |
| 4 | Externo com `groups: false` depois de um grupo dá `modifierGroup` na leitura, e o `check` já acusa. `reroll` e `score` num grupo dão o mesmo erro, na rolagem. | Mesma mensagem, mais cedo (regra 5, item 3). |
| 4 | O alvo de um externo é lido como o de `r`: `top>4` e `top4` valem. O número é só de dígitos. | Os símbolos e as letras passam pela mesma leitura. |
| 4 | `discard` de peça já descartada não faz nada. Peça que o modificador não recebeu e `reroll` de peça descartada dão `error.functionFailed`, com o nome do modificador. | Erro de quem programa, tratado como exceção comum; só `modifierGroup` é mensagem nova. |
| 4 | `kept` é uma lista nova a cada leitura, com as mesmas peças, e a peça mostra o valor de agora. Num grupo, `min` e `max` só existem para um dado do próprio termo; um resultado ou um grupo interno tem `null`. | O contrato manda `null` numa peça que é um grupo inteiro; um resultado também não tem faces. |
| 4 | `score` que dá `NaN`, `Infinity` ou não-número dá `functionResult`; se lançar, `functionFailed`. Exceção em `apply` dá `functionFailed`, e `Promise` dá `functionResult`, sem rejeição solta. | Como as funções externas (regra 5, item 3). |
| 4 | `reroll` não faz nada com `\|avg`, e o alvo de um externo que age na média vale a média. Grupo sem dados próprios (`{5}top`) não chama o modificador. | A média não sorteia, e sem dados não há peças. |
| 4 | Termo com `score` vale como uma contagem escrita: `each` devolve o valor dele e `wild` o aceita como uma parte só. O plano diz que `wild` não aceita, mas hoje aceita `3d6>4` (`docs/syntax.md`). | Regra 5, item 1. Para recusar, `parts` do termo com `score` passa a `null`. |
| 4 | O mesmo externo pode se repetir no dado e age de novo, na ordem escrita. Com dois `score`, vale o último. | Só quatro classes da notação limitam repetição. |
| 4 | Num grupo, o alvo de um externo é rolado antes dos da contagem, depois dos dados. | `keep` e `drop` não sorteiam: a ordem dos sorteios é a mesma de cada um na sua vez. |
| 4 | Nome de externo que começa com letras da notação (`sc`, `drp`) só é lido se for a sequência toda de letras: `4d6scone` lê `s` e dá erro. | O passo 2 vem antes do 3, como no plano. |
| 4 | `reroll` não trata `d66%` nem `dS`: só o Dice Roller os tem, e ele não usa o registro. | M2. |
| 5 | O `DiceError` aceita um texto no construtor, que vira uma mensagem de código `text`, e guarda a mensagem tipada em `detail`. | Quem escreve uma função ou um modificador pode lançar `DiceError('texto')`, e os testes que já faziam isso continuam iguais. |
| 5 | A fachada exporta também `DiceError`, `message`, `textMessage`, `isMessage`, `Failure`, `CheckResult` e `RollResult`, além do que o plano lista. | Uma função externa precisa de `message` para dar um erro tipado, e o plugin precisa dos tipos e de `isMessage` para traduzir uma mensagem dentro de outra. |
| 5 | A sugestão do outro motor vale quando a árvore do outro motor tem um dado ou uma chamada de função, inclusive nos argumentos de um grupo. | Plano: "um dado ou uma função". Hoje o Dice Roller só tem dados, então nada muda no sentido Roll20 para Dice Roller. |
| 5 | `roll` lê a fórmula uma vez só, e a sugestão só aparece quando a leitura da fórmula da rolagem falha, como antes. | Um erro de rolagem e uma fórmula salva nunca tiveram sugestão (regra 5, item 1). |
| 5 | Um código que o plugin não conhece (de uma função externa) mostra o texto em inglês da própria mensagem. | A fachada não impede que uma função monte uma mensagem sua; o mapa completo vale para os códigos do pacote. |
| 5 | Os testes de `tests/fixtures/engine-parity-legacy*.json` comparam o texto de nome desconhecido já trocado pelo do pacote, e os arquivos não mudam. | Os registros ficam como foram gravados. A exceção do plano (trocar o texto no arquivo) fica sem uso. |
| 5 | Os testes do motor usam `english()`, de `tests/helpers.ts` (o texto em inglês do pacote), no lugar de `t()`. `engine.test.ts` continua com `t()` só nas partes do plugin (`splitFormula`, `formulaProblem`). | Os testes do motor não dependem mais do `i18n` do plugin, o que a tarefa 6 vai precisar. |
| 5 | `validAlias` saiu de `src/inline.ts`, e os testes dele passaram a chamar `isName`. `formatNumber` saiu de `src/format.ts`, e o teste dele importa da fachada. | O plano manda mover as duas funções para o pacote. |
| 5 | O teste "the fixed legacy messages follow the language", de `notation.test.ts`, confere código e texto em inglês. A conferência em pt-BR foi para `tests/messages.test.ts`. | O pacote não traduz. O teste não sumiu e a tradução continua conferida. |
| 6 | Os testes se dividiram em duas pastas: `engine.test.ts` e `review.test.ts` ficaram partidos. A escolha do motor (`effectiveEngine`, `splitFormula`, `flagFor`, `formulaProblem`, `insertRollCode`, `escapeInTable`) e as listas de notas e de fórmulas salvas ficam no plugin. A fachada, a ligação entre os motores e a revisão dos registros vão para o pacote. O teste de `formatTotal`, que estava em `roll.test.ts`, foi para `format.test.ts` do plugin. | São os testes do que cada lado tem (passo 8). Nenhum teste sumiu. |
| 6 | No pacote, `engine.test.ts` escreve as fórmulas salvas como `fórmula\|motor` (`1d6!\|diceroller`, `{2d6}kh1\|roll20`) e as lê com uma função local, no lugar de `splitFormula`. O nome `legado` do teste de limites virou `dr`. | O pacote não conhece os marcadores do plugin, e a palavra `legado` não pode ficar nele. |
| 6 | `tests/helpers.ts` do plugin ficou só com `faces` e `script`. O do pacote tem `english`, `faces`, `ranged`, `script`, `rollFormula` e `resolver`. | Cada lado leva só os ajudantes que usa. |
| 6 | `tests/messages.test.ts` lê o `messages.ts` do pacote por `new URL('./messages.ts', import.meta.resolve('dice-parsers'))`. | O plugin não pode escrever o caminho da pasta do pacote (passo 9), e o teste precisa da lista de códigos. |
| 6 | O teste de fronteira do pacote tem uma tabela por grupo (porta, parser, avaliador, funções, modificadores e o vocabulário comum: `ast`, `errors`, `format`, `messages`, `names`, `reader`, `types`). Um parser pode importar `functions/` e `modifiers/` inteiros, porque lê o registro (`modifiers/registry.ts`). | O plano diz "contratos", mas o parser do Roll20 já usa o registro, e `errors.ts` serve a todos. A regra que importa é a de sempre: nenhum parser importa outro parser nem o avaliador, e o avaliador não importa parser. |
| 6 | O teste de fronteira do plugin recusa um caminho que entre em `packages/` e um nome com subcaminho (`dice-parsers/src/...`). Só vale `'dice-parsers'`. | Passo 9. |
| 6 | `readHistory` recusa `engine: "legacy"`: a entrada fica sem motor e `entryEngine` a lê como `diceroller`. O teste ganhou o caso. | Passo 3. |
| 6 | No registro `engine-parity-diceroller-more.json`, o campo `source` deixou de citar `src/dice/legacy/roll.ts`; diz "the Dice Roller engine at commit 9839e54". No `engine-parity-diceroller.json`, só o campo `newEngine` virou `roll20`. | `legacy` some do pacote, até do texto de um fixture. Nenhum valor mudou. |
| 6 | `build.mjs` copia o `private: true` para o `package.json` de `dist/`, e `tsconfig.json` do pacote tem `noEmit`, que o `build` desliga na linha de comando. O `check` só olha `src/`, e os testes ficam fora do `tsc`, como na raiz. | Evita publicar por engano (M4) e os testes usam recursos além da `lib` ES2018. |
| 6 | O `build` da raiz roda antes o `build` do pacote (gera `dist/`, que o Git ignora). O plugin continua usando `src/index.ts` do pacote, e o `main.js` leva o motor inteiro. | Passo 4 do plano; `dist/` é para quem usa o pacote de fora. |
| 6 | Comentários do pacote que falavam do plugin ou do "motor novo/antigo" passaram a dizer "quem chama" e os nomes dos motores. Os links para `docs/syntax.md` no `README.md` da raiz e em `engines.md` apontam para a pasta do pacote. | Passos 2 e 10. |
| 7 | `SelectableEngine` fica em `src/engine.ts`, com `DEFAULT_ENGINE` e `readEngine`, a função pura que valida o valor salvo. O pacote só ganha o tipo na tarefa 8. | O pacote não muda aqui, e a validação precisa de teste sem Obsidian. |
| 7 | `ENGINE_NAMES` (`Roll20`, `Dice Roller`) fica em `src/messages.ts`, sem tradução, e serve à sugestão do outro motor e ao nome no histórico. `engineLabel` (em `src/history.ts`) decide se o nome aparece. | São nomes próprios (plano). `engine.ts` já importa `messages.ts`, então a lista não pode ficar em `engine.ts`. |
| 7 | Uma fórmula importada com `\|legacy` ou `\|nolegacy` conta como sem marcador: recebe `\|diceroller` no fim, a palavra antiga não é convertida, e a fórmula fica marcada como inválida na tela de configurações. | O plano manda tratar o termo antigo como flag desconhecida. Só `\|roll20` e `\|diceroller` são marcadores. |
| 7 | `setEngine` não faz nada quando o motor escolhido é o que já está salvo. | Nada a limpar nem a redesenhar. |
| 7 | A sugestão do Dice Roller para o Roll20 passa a aparecer em todo erro que o Roll20 lê. No registro de textos de `messages.test.ts`, só `1d66%k1` mudou, e três linhas novas cobrem esse sentido. | O pacote já dava `otherEngine` nos dois sentidos (tarefa 5); o plugin só não mostrava o do Roll20 (a tarefa 5 deixou para esta). |
| 7 | Nos idiomas além de en e pt-BR, o texto novo usa a palavra que o texto vizinho já usava para `flag` (Flag, marca, indicateur, フラグ, 플래그, флаг, 标记), e não "marker". Em coreano, as frases com `\|roll20` e `\|diceroller` evitam partículas depois do marcador. | Tom dos textos vizinhos; a partícula coreana muda com a última letra do marcador. |
| 8 | `SelectableEngine` passou de `src/engine.ts` para o pacote, que o exporta; `src/engine.ts` o reexporta. `Failure.otherEngine` é `SelectableEngine`, e um erro do motor `narrative` nunca sugere outro motor. | O plano manda nascer no pacote. `narrative` não tem marcador, então não há o que sugerir. |
| 8 | A regra de qual motor lê é `readingEngine(formula, marker, selected, isKnownName)`, em `src/engine.ts`, e só ela decide. `effectiveEngine(marker, selected)` continua, mas só ela o chama. `formulaProblem` e `dieButton` ganharam um último argumento opcional `isKnownName` (sem ele, nenhum nome é conhecido). | Os testes existentes chamam `effectiveEngine`, `formulaProblem` e `dieButton` com os argumentos de antes e não mudam. |
| 8 | Quem sabe os nomes conhecidos: nas notas, no diálogo e no histórico, as fórmulas salvas e os campos da nota ativa (só lidos quando a fórmula inteira é uma palavra narrativa); nas configurações (fórmulas salvas e "Adicionar fórmula"), só as fórmulas salvas, porque não há nota. Uma fórmula salva é lida com os mesmos nomes da fórmula que a usa. | Passo 5 da tarefa: "fórmula salva, ou campo numérico da nota quando há nota". |
| 8 | `sb` sozinho não é narrativo: é um dado só, e sem número. A expressão do plano, escrita ao pé da letra, lê `sb` como dois dados (`s` e `b`); a de `isNarrative` usa `s(?!b(?!lk\|oo))` e só difere nesse texto. `sblk` e `sboo` são um `s` e a palavra que segue, pois depois de `sb` um `l` ou um `o` não começa dado. | A regra "a mais longa vence" do plano, e a regra D2. O teste exaustivo confere que `sb` é a única diferença. A forma sem retrocesso também evita que um texto longo de `sb` leve tempo exponencial para ser recusado. |
| 8 | O leitor narrativo recusa o que não é narrativo com `unexpected` (na posição do primeiro caractere que não é dado) ou `endsEarly`. Um dado só sem número (`w`) dá `unexpected` na posição 1. | O pacote não escolhe motor: quem chama escolhe com `isNarrative`. Sem texto novo, os códigos já existem. |
| 8 | O limite de 10.000 olha a soma de todos os dados da fórmula antes de sortear o primeiro. `|avg` dá `averageSymbols` antes de qualquer outra conferência, até em `0g`. | "Conferido antes de sortear" do plano. |
| 8 | O destaque olha os símbolos que saíram nos dados, antes de se anularem e de o triunfo valer um sucesso. Um símbolo que só conta como outro (`counts`) não destaca. | O plano diz que o destaque vem do triunfo e do desespero; o despair que só vale uma falha não existe nos dados. |
| 8 | `NARRATIVE_RULES` (no parser narrativo) repete os valores de `ROLL20_RULES`, e um teste confere que são iguais. | Um parser não pode importar outro (fronteira do pacote). |
| 8 | O resultado vazio vira "Nada" (`symbol.none`) em `itemText`, e os itens de uma lista em que algum resultado tem vários símbolos se separam por `; ` no texto e no desenho (`listSeparator`), e por `, ` nos outros casos. | Sem isso, `repeat(3, pericia)` daria `2 Sucesso, 1 Triunfo, Nada, 4 Sucesso`, que não se separa em três resultados. |
| 8 | Uma fórmula importada que é narrativa (`isNarrative` sobre a fórmula sem flags) fica sem marcador, inclusive uma palavra como `cab`. | D11. Com um marcador, uma fórmula narrativa deixaria de funcionar. |
| 8 | Em `tests/history.test.ts`, o teste de `readHistory` espera `narrative` onde esperava `undefined`; em `tests/messages.test.ts`, a tabela de amostras ganhou `averageSymbols`. Nenhum outro resultado registrado mudou. | O passo 6 manda o histórico aceitar `narrative`; a tabela confere que toda mensagem do pacote tem amostra. |
| 8 | Termos de Genesys e Star Wars (símbolos e "Nada"): de, es, fr com os das edições da Fantasy Flight em cada idioma, como os conheço (Erfolg, Fehlschlag, Vorteil, Bedrohung, Triumph, Verzweiflung; Éxito, Fracaso, Ventaja, Amenaza, Triunfo, Desesperación; Succès, Échec, Avantage, Menace, Triomphe, Désespoir). A Força (luz e escuridão) e ja, ko, ru e zh, sem tradução oficial conhecida, usam os termos mais comuns dos jogos. | O usuário pediu os termos do jogo quando houver tradução conhecida. Devem ser revistos por quem joga em cada idioma. |
| 9 | `evaluateFormula` ganhou um quinto parâmetro, `readCell`, opcional (sem ele, nenhuma célula é fórmula), e o `Run` ganhou `readCell` e `notLoaded`. O avaliador novo `tables.ts` e o `saved.ts` (o que `rollName` fazia depois de ler a fórmula, agora dividido com a célula) ficam em `evaluator/`. | O avaliador não importa parser: a função vem da fachada. Opcional para o teste que chama o avaliador direto não mudar. |
| 9 | A fachada lê a célula com o parser do Roll20, e ela só é fórmula se `end` for o tamanho do texto e a árvore tiver dado, tabela ou função. O avaliador confere os nomes com `resolve`, em argumentos, quantidade, faces e alvos. Sem `resolve`, nenhum nome é conhecido. | Plano: "todos os nomes dela são conhecidos". Conferir antes de rolar não gasta sorteio. |
| 9 | `tableNotLoaded` é guardado em `run.notLoaded`. Uma função externa que o captura, ou que o troca por outro erro, falha do mesmo jeito (`runFunction` o lança de novo), e `evaluateFormula` confere de novo no fim. Nunca é embrulhado. | Pedido da tarefa: nunca vira `functionFailed`, `tableCell` nem texto. |
| 9 | Um erro dentro da fórmula de uma célula (na leitura ou na rolagem) vem como `tableCell`, menos `tableNotLoaded`. Um erro que já é `tableCell` não é embrulhado de novo. O `{ error }` do `table` e do `pick` não é `tableCell`: vem como texto. | Sem a segunda regra, um ciclo daria dez `Tabela "A":` seguidos. O `{ error }` já diz a nota, a seção ou a coluna. |
| 9 | A profundidade dá `selfRef`, com o alvo da tabela, quando já há 10 nomes ou células de fórmula em andamento, antes de procurar a tabela. O contador é o dos nomes. | D13: o limite é um só. |
| 9 | Ordem na tabela: `averageTable`, `noTables`, profundidade, `table(target)`, o dado do limite de 10.000 e o `pick`. Uma tabela que não está carregada não gasta dado. | O plano não fixa a ordem. `averageTable` só depende da fórmula, como `averageSymbols`. |
| 9 | Um número de célula tem sinal opcional e até 9 dígitos inteiros; com mais, é texto. A célula é aparada antes de ser lida e mostrada. | É o limite de um número escrito (`tooLarge`); `1e21` apareceria como `1e+21`. |
| 9 | O `target` do nó é o texto antes do `\|`, sem os espaços ao redor. `tableShape` leva o texto de dentro dos colchetes, como foi escrito. Dá `tableShape` o alvo vazio, o `#` ou `#^` sem seção, e a coluna que não é só dígitos, de 1 a 1.000.000.000. | Plano: coluna de 1 em diante, e nota ou seção obrigatória. |
| 9 | `engine-parity-roll20.json`: 2 entradas em `recorded` (sem `highlight`, porque a cor não foi observada), 6 em `extensions` e 2 em `refused`. O teste passa a esperar 1619, 59 e 37, e a `table` dele dá `5`. | Regra 12 e passo 4 da tarefa. |
| 9 | Plugin, só o que o `tsc` e o teste de cobertura exigem: `error.tableShape`, `noTables`, `tableNotLoaded`, `tableCell` e `averageTable` em `src/messages.ts` e nos 9 idiomas, e as amostras de `tests/messages.test.ts`. O `tooManyTables` fica para a tarefa 10, que o usa. | Pedido da tarefa 9: a ligação com as notas é da 10. A conferência do texto em inglês agora troca qualquer mensagem interna pelo texto dela, não só `savedFormula`. |
| 10 | `tooManyTables` é a chave `error.tooManyTables` do plugin (com `{max}`), usada em `src/tables.ts`; fica fora do mapa de códigos do pacote. `rollWithTables` ganhou um terceiro parâmetro, a fonte dos números, só para os testes. | O erro não é do pacote (plano); sem a fonte, os testes de repetição não seriam determinísticos. |
| 10 | `[[Nota\|2]]` e a coluna depois do link (`\|3`) juntas: vale a de fora. Um apelido que não é só dígitos de 1 em diante é ignorado, e `0` também. | D10 só fala de uma delas; a de fora já existia (regra 5, item 1). |
| 10 | `parseInline` devolve `null` para um `[[...]]` sozinho (`[[]]` também) e para `3d[[...]]`, e aceita o resto, como `[[A]][Nome]` e `[[fogo] 1d6`. Um `#` dentro de um `[[...]]` de tabela não conta como etiqueta. | Plano, ponto 6, e regra 5, item 1 (`[[]]` continua código). |
| 10 | Uma célula só com `` `dice: [[Outra]]` `` (tabela sozinha dentro do código) é texto. Um código `dice-mod:` na célula conta como fórmula. Com os dois marcadores, a célula dá `bothEngines`. | O plano só fala de "código inline de rolagem"; a saída mais simples (regra 5, item 4). Escrever `[[Outra]]` na célula já leva a outra tabela. |
| 10 | Sem nota (`source` vazio), `[[#Seção]]` dá `noTables` (tanto na fórmula quanto na tabela sozinha); com nota que sumiu, `table.noNote` com o caminho. | Não há onde procurar; mensagem que já existe. |
| 10 | Cada lugar guarda o resultado em `shown` só se nada foi esquecido depois da rolagem começar (`generation`, que sobe ao renomear, apagar, rolar a nota de novo e trocar o motor). Um resultado que chega depois ainda é desenhado no lugar vivo, mas não é lembrado. | Evita ressuscitar o resultado de um motor ou de um caminho antigo. |
| 10 | O clique que dá erro depois de `…` volta ao resultado de antes; na janela, editar o campo descarta a rolagem que espera; o painel registra cada rolagem no histórico mesmo se for fechado antes de ela acabar, e nada é registrado depois de o plugin descarregar. | O painel não mostra um resultado só; o histórico é do plugin. |
| 10 | `renderRoll` agora devolve um dono (`MarkdownRenderChild`), como `renderTable`; cada desenho tem um componente próprio, descartado no desenho seguinte (`MarkdownSlot`). Todo `void promessa` de `main.ts` virou `guard`, que registra o erro no console. | Plano: "cada um tem um dono"; "nenhuma Promise sem tratamento". |
| 10 | Revisão: a primeira rolagem não substitui na memória o resultado de um clique que terminou antes, e o dono de um widget do Live Preview é guardado pelo elemento, e não pelo widget. | O CodeMirror entrega o elemento a um widget novo e igual; o dono do antigo nunca era descarregado. |
| 12 | O `README.md` do pacote diz que o registro de funções de um pedido **substitui** o que vem com o pacote (`floor`, `max`, `wild` deixam de existir), e que `createModifiers` não: ele sempre traz os modificadores da notação. O `docs/migration.md` ganhou a seção "Narrative dice" e o README, as seções "Narrative dice" e "The two engines" (no lugar de "Legacy mode..."). | É o que o código faz (`BUILT_IN` não sai pela fachada); as seções novas seguem os passos 1 e 2 da tarefa. |
| 13a | Dos 400 defeitos, 20 não foram percebidos: 12 não mudam nada (código equivalente) e 8 ganharam teste em `tests/edge-cases.test.ts`. O limite do teste de tempo das tabelas passou de 500 ms para 10 s. | Passo 1 da tarefa. O teste falhava com o computador ocupado, e uma busca lenta levaria minutos. |
| 13a | O linter do Obsidian não deu erro. Deu dois avisos, no `2d6+3` de exemplo dos campos, que já existiam. | Ele quer "2D6+3", que não é como se escreve um dado. |
