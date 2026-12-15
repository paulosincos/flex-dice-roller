# Tarefas de implementação do motor

Guia de execução do [plano](engine.md). Siga as tarefas na ordem. Cada uma termina com tudo verde e vira um commit.

## Antes de começar

**Leia, nesta ordem:** este guia, [../syntax.md](../syntax.md) e, no [plano](engine.md), a seção da tarefa em que você está.

**Regras de trabalho:**

- As decisões já foram tomadas. Se algo estiver faltando ou dois documentos se contradisserem, **pare e pergunte ao usuário**. Não invente sintaxe nem comportamento.
- Nunca altere um resultado esperado em [engine-cases.json](engine-cases.json), [engine-parity-roll20.json](engine-parity-roll20.json) ou [engine-parity-legacy.json](engine-parity-legacy.json) para fazer um teste passar. Os dois últimos são o registro do que o Roll20 e o motor antigo fazem de verdade.
- **Paridade com o Roll20 vem primeiro** (D24). Se a implementação mais simples mudar o resultado de uma fórmula do Roll20, ela está errada.
- Não faça push nem abra PR sem o usuário pedir. Trabalhe num branch `motor-roll20`.
- O repositório é público: siga a regra do `CLAUDE.md` sobre commits.
- O motor legado é **congelado**. Fora das tarefas 1.1 e 1.4, não mexa em `src/dice/legacy/`.

**Critério de aceite de toda tarefa,** além do que ela pede:

```powershell
npm run build
```

```powershell
npm test
```

```powershell
npm run lint
```

**Armadilhas deste projeto:**

| Armadilha | O que fazer |
| --- | --- |
| Os testes rodam o TypeScript direto no Node, que só apaga os tipos | Nada de `enum`, `namespace` ou `constructor(private x)`. Declare o campo e atribua no construtor. |
| Imports | Sempre com a extensão `.ts`, e `import type` para tipos |
| A `lib` é ES2018 | Não existem `flatMap`, `flat`, `.at()`, `Object.fromEntries`, `matchAll` nem `replaceAll` em `src/` e `main.ts`. O build acusa. Nos testes pode. |
| Safari antigo no celular | Não use lookbehind em regex (`(?<!...)`) |
| Textos | Toda mensagem passa por `t()`. Uma chave nova precisa existir nos **9 arquivos** de `src/locales/`, com os mesmos `{marcadores}`, senão o build e o teste falham. |
| Configurações | A tela é desenhada em **dois lugares**: `getSettingDefinitions()` (Obsidian 1.13+) e `draw()` (versões antigas). Toda opção nova entra nos dois. |
| Comentários e nomes no código | Em inglês, como no código atual |

---

## Etapa 0: escape do Markdown

### 0.1 Remover `\|` do código inline

Detalhes em [Etapa 0](engine.md#etapa-0-corrigir-o-escape-do-markdown).

1. Em `src/inline.ts`, crie e exporte `unescapeCode(content: string): string`, que troca todo `\|` por `|`.
2. Em `scanParagraph`, aplique ao `content` antes do `out.push`. `from` e `to` não mudam.
3. Em `processReading` (`main.ts`), aplique ao ler `code.textContent`.
4. Em `modReplacement`, depois do escape atual, troque **sempre** `|` por `\|`, mesmo com `escape` desligado.

**Aceite:** os testes listados em [Testes](engine.md#testes) da etapa 0, em `tests/inline.test.ts`.

---

## Etapa 1: fachada e modelo de resultado

O comportamento visível **não muda** nesta etapa.

### 1.1 Mover o motor antigo e criar a fachada

1. **Antes de mover qualquer arquivo,** crie `tests/parity-legacy.test.ts`, que lê [engine-parity-legacy.json](engine-parity-legacy.json) e confere o motor atual. Ele precisa passar já aqui. O formato está em [Paridade com o legado](#paridade-com-o-legado).
2. `git mv src/notation.ts src/dice/legacy/notation.ts` e `git mv src/roll.ts src/dice/legacy/roll.ts`. Ajuste o import de `i18n.ts`.
3. Mova `formatTotal`, `formatNumber` e `Rounding` para `src/format.ts`. O legado importa `formatNumber` de lá.
4. Crie `src/dice/types.ts` com os tipos de [Modelo de resultado](engine.md#modelo-de-resultado) e o `RollRequest` de [Fachada](engine.md#fachada).
5. Crie `src/dice/index.ts` com `check` e `roll`, que chamam `tryParse` e `tryRoll` do legado. Converta o resultado:
   - `value`: `{ kind: 'number', value: total }`;
   - `highlight`: `allMax` → `'max'`, `allMin` → `'min'`, senão `null`;
   - `breakdown`, `notes` e `average` iguais.
6. `src/dice/index.ts` reexporta os tipos públicos. `main.ts` e `src/inline.ts` passam a importar só dele e de `src/format.ts`.

**Aceite:**

- `tests/notation.test.ts`, `tests/roll.test.ts` e `tests/parity-legacy.test.ts` só mudam os caminhos de import. O de paridade continua verde em **todas** as tarefas seguintes.
- Novo `tests/boundary.test.ts`: lê `main.ts` e os `.ts` de `src/` fora de `src/dice/` e falha se algum importar de `dice/` algo que não seja `dice/index.ts`.

### 1.2 Exibir os quatro tipos de resultado

1. Em `src/format.ts`, crie:
   - `itemText(value: ItemValue, average: boolean, options: { rounding: Rounding; signed: boolean }): string`;
   - `valueText(outcome, options): string`, que numa lista junta `rótulo: valor` ou `valor` com `, `.

   Regras na tabela de [Exibição](engine.md#exibição). Na média, o número é arredondado para baixo antes de formatar, como `totalText` faz hoje.
2. `totalText` passa a chamar `valueText`. `resultText`, `tooltipText` e `modReplacement` continuam usando `totalText`. Com `breakdown` vazio, o trecho `→ detalhamento` não aparece.
3. Em `main.ts`, crie uma função que desenha o resultado num elemento e use-a em `renderRoll` e no diálogo:
   - numa lista, sem `|text` e sem a fórmula à mostra, cada item vira um `span.flex-dice-roller-item` com `is-max`, `is-min` ou `is-mixed`, separados por `, `;
   - nos outros casos, o texto inteiro, como hoje;
   - o elemento inteiro recebe a classe do `outcome.highlight`.
4. Em `styles.css`, acrescente `is-mixed` (`var(--color-blue)`) ao lado de `is-max` e `is-min`, e as três cores para `.flex-dice-roller-item`. Lembre de remover `is-mixed` no `removeClass`.

**Aceite:** novo `tests/format.test.ts` com os casos de [Testes](engine.md#testes-1) da etapa 1.

### 1.3 Traduzir os textos fixos

1. No legado, troque as três mensagens em inglês por `t()`: dígito 0 (`error.zeroDigit`), dado sem faces (`error.noFaces`) e face grande demais (`error.faceTooLarge`).
2. Em `log` (`main.ts`), troque `'average: '` por `t('tip.average', { breakdown })`.

**Aceite:** nenhuma mensagem fixa em `src/` ou `main.ts`, exceto a validação de `defaultFaces`, que sai na tarefa 3.6.

---

## Etapa 3: motor novo

Até a tarefa 3.5, nada no plugin usa o motor novo. Ele só é chamado pelos testes.

### 3.1 Parser

1. `src/dice/errors.ts`: `export class DiceError extends Error {}`. Toda falha do motor novo é um `DiceError` com a mensagem já traduzida.
2. `src/dice/ast.ts`: os nós `number`, `paren`, `negate`, `binary`, `name`, `dice`, `group` e `call`, todos com `start` e `end` (posições no texto original). Um `arg` de grupo ou função guarda `expr`, `start`, `end` e `label`.
3. `src/dice/parser.ts`: `parse(formula: string, functions: ReadonlyMap<string, { args: RollFunction['args'] }>): { node: Node; end: number }`. `end` é onde a fórmula acaba e o texto livre começa. Siga a [gramática](../syntax.md#gramática) e as regras de leitura.
4. Acrescente as mensagens da [tabela de mensagens](#mensagens-novas).

Dicas:

- Um cursor sobre o texto original. Pule os espaços antes de cada elemento, **menos antes de um modificador**, que fica colado no dado ou no grupo. O `end` de um nó não inclui espaços.
- [Texto livre](../syntax.md#texto-livre): só depois da expressão inteira, nunca dentro de parênteses, grupo ou função. Sem um separador, o que sobrou é `error.unexpected`, como `1,5+2`.
- `pos` é a posição a partir de 1. Em `unknownFunction` e `missingFaces`, é a do início do elemento. Em `textLooksLikeDice`, é a do começo do texto, e `text` é a primeira palavra dele. Nas outras mensagens, é a do caractere onde a leitura parou.
- Rótulo de um argumento: guarde o último rótulo não vazio lido e a posição onde ele terminou. Se ela for o fim do argumento, o rótulo é dele.
- Ao ler `*`, confira antes se não é `**`.
- `1d0` é erro do parser, e `0d0` não. Faces calculadas, como `1d(0)`, só são conferidas ao rolar, e só se houver dados a rolar.
- Confira o tamanho (1.000) antes de tudo, e conte a profundidade em `expr` e no sinal unário.

**Aceite:** passam o grupo `erros de sintaxe` e os casos com `error` do grupo `texto livre`; as fórmulas de todos os outros casos são lidas sem erro, e também as de `documented`, `recorded` e `extensions` de [engine-parity-roll20.json](engine-parity-roll20.json). Até a tarefa 3.4, o teste monta o mapa de funções só com a quantidade de argumentos:

| Função | `args` |
| --- | --- |
| `floor`, `ceil`, `round`, `abs`, `each` | 1 a 1 |
| `max`, `min` | 1 ou mais (`max: null`) |
| `repeat`, `wild` | 2 a 2 |

### 3.2 Dados, contas e destaque

1. `src/dice/functions/types.ts`: o [contrato](engine.md#contrato). Só os tipos; as funções vêm na 3.4.
2. `src/dice/evaluate.ts`: `rollFormula(formula, request): Outcome`, com os tipos de [Desenho do avaliador](engine.md#desenho-do-avaliador). Nesta tarefa, implemente números, contas, parênteses, dados com todos os [modificadores](../syntax.md#modificadores-de-dado), rótulos, limites e detalhamento. Grupos, nomes e funções ficam para depois.
3. `src/dice/highlight.ts`: a regra de [Destaque](../syntax.md#destaque).

Dicas:

- Sorteio: `min + Math.floor(random() * (max - min + 1))`. Cada sorteio soma 1 ao contador, **antes** de sortear, e passa do limite com `tooManyDice`.
- Faça as contas já sobre `items`, com 1 ou mais itens, para não refazer isso na 3.3.
- O `pool` de cada nó já nasce aqui, conforme [Desenho do avaliador](engine.md#desenho-do-avaliador), mesmo que só os grupos o usem. Guarde funções que refazem a conta, não valores prontos.
- Os alvos são rolados uma vez por dado escrito. `total()` nunca sorteia.
- Um total `-0` vira `0`.
- O contador, as notas e a profundidade de nomes ficam num objeto compartilhado por toda a rolagem.

**Aceite:** novo `tests/engine-cases.test.ts`, que carrega [engine-cases.json](engine-cases.json) e roda os grupos `aritmética`, `dados`, `explosão`, `rerrolagem`, `manter e descartar`, `sucessos e falhas`, `críticos de exibição`, `iguais e ordem`, `rótulos` e `texto livre`. Novo `tests/parity-roll20.test.ts`, com os casos de `documented` e `recorded` que não têm `{` nem chamam função (ver [Paridade com o Roll20](#paridade-com-o-roll20)). Mais um teste de distribuição: 60.000 rolagens de `1d6` com `Math.random`, cada face entre 9.500 e 10.500, e nada fora de 1 a 6.

### 3.3 Grupos, listas e nomes

1. Grupos, conforme [Grupos](../syntax.md#grupos).
2. Listas nas contas, conforme [Listas de resultados](../syntax.md#listas-de-resultados).
3. Nomes, com `request.resolve`. Por enquanto, um texto é uma fórmula do motor novo.

Dicas:

- Ao descartar um elemento de grupo, só marque como descartado o dado que **nenhum** elemento mantido usa. Em `{repeat(2, 1d6)+1d4}kh1`, o `1d4` pertence aos dois resultados.
- Uma lista nunca tem um item só: com um item, o valor é um número.
- Numa fórmula salva, o detalhamento vai só até o `end` do parser: o texto livre dela é descartado.

**Aceite:** os casos de `documented` e `recorded` com `{` e sem função passam. O grupo `grupos` passa, menos o caso com `floor`, e o `nomes` também, menos os dois casos com funções (`atributos`) e o `wild(lutar, ...)`, que ficam para a 3.4.

### 3.4 Funções

1. `src/dice/functions/registry.ts`: `createRegistry(entries)`, que falha com nome repetido ou nome que se lê como dado (`d`, `dF`, `df`, `d20`), e `BUILT_IN`, o registro padrão.
2. `math.ts`, `lists.ts` e `savage.ts`, conforme [Funções](../syntax.md#funções). `floor`, `ceil`, `round` e `abs` usam `map`; as outras, `evaluate`.
3. A chamada no avaliador: argumentos sem rolar, `parts`, `integer`, `rollDie`, marcação dos dados não usados e conferência do retorno. Ver [Contrato](engine.md#contrato).

Dicas:

- As funções só importam de `functions/types.ts`, `i18n.ts` e funções auxiliares de `functions/`. Se uma precisar de mais, o contrato é que está errado: pare e pergunte.
- `wild` devolve `highlight: null` em cada item quando não há falha crítica, e `'min'` quando há.
- Com `average`, `wild` nunca é falha crítica.

**Aceite:**

- **todos** os casos passam;
- `tests/parity-roll20.test.ts` roda **todos** os casos de `documented` e `recorded`, e confere `extensions` e `refused`;
- novo `tests/parity-engines.test.ts`: cada fórmula `same` de [engine-parity-legacy.json](engine-parity-legacy.json), com as sementes de 1 a 200, dá o mesmo total nos dois motores, também com `average`. A exceção é a média de `(1d4)d6`: o legado corta 2,5 dados para 2, e o novo arredonda para 3;
- novo `tests/functions.test.ts` com os testes de funções de [Testes](engine.md#testes-2) da etapa 3.

### 3.5 Escolha do motor

Deste ponto em diante, as fórmulas sem flag usam o motor novo. Detalhes em [Modo legado](engine.md#modo-legado).

1. `src/dice/types.ts`: `export type Engine = 'roll20' | 'legacy'`. No `RollRequest`:
   - entram `engine: Engine` (obrigatório) e `functions?`;
   - `resolve` passa a devolver `number | { formula: string; engine: Engine } | { error: string } | undefined`.
2. `src/dice/index.ts`:
   - escolhe o motor por `request.engine`;
   - **nome do outro motor:** rola pelo motor dele, com o limite de 10 nomes valendo para a cadeia inteira. Uma fórmula do legado chamada pelo motor novo soma os dados que rolou (`outcome.dice`) ao contador. Um resultado não numérico dentro do legado dá `error.notNumber`. Dentro do `resolve` do legado, lance `RollError`, que o `tryRoll` já captura;
   - **sugestão:** quando o motor novo falha **ao ler** a fórmula, e o legado a lê e ela tem algum dado, acrescente `t('error.tryLegacy')` à mensagem, depois de um espaço.
3. `src/engine.ts`, com funções puras:

   | Função | Faz |
   | --- | --- |
   | `effectiveEngine(flag, legacyMode)` | a flag, ou o motor do "Modo legado" |
   | `splitFormula(text)` | separa a flag do fim: `{ formula, flag }`. Outra flag dá `{ error: error.flagsHere }`; as duas juntas, `{ error: error.bothEngines }`. |
   | `flagFor(engine, legacyMode)` | `'\|legacy'` para o legado; `'\|nolegacy'` para o novo com o "Modo legado" ligado; senão `''` |
   | `escapeInTable(code, lines, line)` | põe uma barra invertida antes de cada barra vertical quando a linha está numa tabela, sem dobrar a que já existe |

   Uma linha está numa tabela quando pertence a um bloco de linhas seguidas com `|` cuja segunda linha é o separador (`SEPARATOR`, em `src/table.ts`).
4. `parseInline(code, isFormula?)`:
   - lê `|legacy` e `|nolegacy` em `InlineRoll.engine` (`Engine | 'both' | null`);
   - com `isFormula`, uma fórmula que é exatamente um nome salvo não passa pelo filtro `NARRATIVE`.
5. `main.ts`: um método único lê o código inline, já com `isFormula`, e substitui as quatro chamadas de `parseInline`. `rollOptions` recebe o motor e devolve o `RollRequest`; o `resolve` usa `splitFormula` nas fórmulas salvas. Com `'both'`, a rolagem mostra `error.bothEngines`.
6. `validAlias` (`src/inline.ts`) passa a recusar também `df`, que o motor novo lê como dado Fate.
7. Configuração `legacyMode: boolean`, `false` por padrão, num grupo novo "Compatibilidade" (`setting.compat`), depois do histórico. Ao mudar, limpe `shown` e `tableShown` e redesenhe as notas, num método único do plugin.

**Aceite:** os testes de escolha de motor e de nomes entre motores de [Testes](engine.md#testes-2), mais `escapeInTable` dentro e fora de tabela e com `\|` já escrito.

### 3.6 Diálogo, histórico, fórmulas salvas e importação

1. **Histórico** (`src/history.ts`): `HistoryEntry.engine?: Engine`. `readHistory` aceita os dois valores e ignora outros; sem o campo, a entrada é do legado. `log` recebe o motor.
   - Rerrolar usa o motor da entrada.
   - Editar põe no campo a fórmula mais `flagFor`.
   - `recentFormulas` e a fórmula inicial do diálogo também usam `flagFor`, e fórmulas iguais de motores diferentes são duas.
   - Uma entrada do legado mostra o texto de `view.legacy` ao lado da hora.
2. **Diálogo e campo do histórico:** o texto passa por `splitFormula` antes de validar e de rolar. O histórico guarda a fórmula sem a flag.
3. **`addDie`:** põe o dado antes da flag (`2d6|legacy` vira `2d6+1d8|legacy`).
4. **Inserir rolagem:**
   - no diálogo, escreve a fórmula mais `flagFor`, com `escapeInTable`;
   - no comando `insert-roll`, mantém o texto selecionado, com `escapeInTable`.
5. **Fórmulas salvas:** a linha da tela e o `FormulaModal` validam com `splitFormula` e o motor efetivo. Ao mudar o "Modo legado", redesenhe a tela para marcar as que ficaram inválidas.
6. **Importar** (D11): leia `plugins/obsidian-dice-roller/data.json` e depois `plugins/dice-rolls/data.json`, que têm o mesmo campo `formulas`. Num nome repetido, vale o segundo. Grave cada fórmula com `|legacy`, se ela ainda não tiver a flag. Atualize os textos `setting.legacy.*` e `notice.noLegacy` para citar os dois plugins.
7. **`defaultFaces`** (D7): remova a configuração, os textos e a validação. O legado usa o próprio padrão, 100. Ignore um valor salvo.
8. Atualize `dialog.hintEmpty`, se algum exemplo não valer no motor novo.

**Aceite:** testes em `tests/history.test.ts` para o campo `engine`, `recentFormulas` e `addDie`; e teste da importação com os dois arquivos.

---

## Etapa 4: documentação, migração e validação

### 4.1 Comando "Verificar rolagens do vault"

1. `src/review.ts`: `reviewFormula(formula): { reason: 'invalid'; error: string } | { reason: 'changed' } | null`.
   - `null` se o legado não lê a fórmula: ela já não funcionava.
   - `invalid` se o motor novo não a lê.
   - `changed` se a fórmula tem `{`, se o motor novo encontra texto livre nela (`2d6 r`), ou se a árvore do **legado** tem, em qualquer nível:
     - explosão ou rerrolagem;
     - condição `>` ou `<` (as `>=`, `<=` e `=` não mudam);
     - condição com alvo rolado, como `>1d6` ou `=1d6`;
     - manter e descartar no mesmo dado;
     - dado `XdNN%`, porque `1d66%+1` é lido como módulo no motor novo;
     - quantidade calculada com `/` ou `-`, inclusive o sinal.
   - A fachada exporta o que for preciso, para respeitar o teste de fronteira.
2. Comando `review-rolls`: percorre as notas Markdown (`cachedRead`), usa `findInlineCode` e o leitor de código inline, e junta as fórmulas salvas. Só entram as fórmulas **sem flag**. Mostra um modal com nota (clicável), fórmula e motivo. Sem resultados, uma `Notice`.

**Aceite:** `tests/review.test.ts` confere cada fórmula de [engine-parity-legacy.json](engine-parity-legacy.json) contra o seu `newEngine` (`same` é `null`), e as de `errors` dão `null`. E também cada linha de [Mesma escrita, significado diferente](engine.md#mesma-escrita-significado-diferente), mais fórmulas que não mudam (`2d6+3`, `4d6kh3`, `3d6>=3`).

### 4.2 Documentação

1. `README.md`: a sintaxe, em inglês, a partir de [../syntax.md](../syntax.md), com exemplos de Savage Worlds, o "Modo legado" e as flags. Diga que a notação do Roll20 funciona igual, o que é extensão e o que aqui é erro.
2. `docs/migration.md`: a tabela de significados diferentes e como reescrever cada recurso removido.
3. `CHANGELOG.md`, em `Unreleased`: as mudanças, no formato "antes → depois".
4. `manifest.json` e `package.json`: a descrição deixa de prometer "Reads Dice Roller notes" e passa a citar a notação do Roll20 e o motor legado.

### 4.3 Validação manual

Só com o usuário. Siga a lista em [Etapa 4](engine.md#etapa-4-documentação-migração-e-validação), numa **cópia** do vault. Peça para ele fechar o Obsidian antes de instalar qualquer arquivo.

---

## Formato dos casos de teste

`engine-cases.json` tem `names` (fórmulas salvas e campos usados no grupo `nomes`) e `cases`:

| Campo | Significado |
| --- | --- |
| `group` | o grupo, para ligar os casos aos poucos |
| `formula` | a fórmula |
| `dice` | os dados sorteados, em ordem: `[faces, valor, valor, ...]`. `"F"` é o dado Fate. Cada valor é a face natural. |
| `value` ou `list` | o total, ou os valores da lista |
| `breakdown` | o detalhamento |
| `highlight` | o destaque do resultado |
| `itemHighlights` | o destaque de cada item. Sem o campo, todos têm o mesmo `highlight`. |
| `labels` | os rótulos dos itens. Sem o campo, nenhum tem rótulo. |
| `notes` | chaves das notas. Sem o campo, nenhuma. |
| `average` | rolar com `average: true` |
| `names` | usar `names` no `resolve` |
| `ones` | todo sorteio devolve 0, ou seja, a menor face |
| `error`, `vars` | a chave da mensagem e os seus valores. Um `vars.message` que começa com `error.` também é uma chave. |

O teste monta o `random` a partir de `dice` e falha se faltar ou **sobrar** sorteio. Para a face `v` de um dado de `n` faces, o número é `(v - 0.5) / n`; no Fate, `(v + 1.5) / 3`.

## Formato dos casos de paridade

### Paridade com o Roll20

[engine-parity-roll20.json](engine-parity-roll20.json) tem quatro listas. `dice`, `value` e `highlight` são como em `engine-cases.json`.

| Lista | Conteúdo | O teste confere |
| --- | --- | --- |
| `documented` | os exemplos da referência, com dados escolhidos por nós. `section` é a seção da página. | o total, o uso de todos os dados e o `highlight`, quando há |
| `recorded` | rolagens reais do Roll20: os dados que saíram e o total que ele mostrou | o mesmo |
| `extensions` | escritas só nossas. `roll20` diz o que ele faz: `invalid` (recusa) ou `cut` (rola só o começo). | que rolam sem erro, com `ataque` = `1d20+5` e `dex` = 3 |
| `refused` | escritas que o Roll20 aceita sem documentar, e aqui são erro | a chave em `error` |

Detalhes do teste:

- Rode `documented` e `recorded` com o registro padrão de funções e com um `resolve` que devolve `99` para `d`, `kh1`, `floor` e `Roll`. Assim, uma extensão que capture algo do Roll20 aparece como falha.
- Sem `highlight`, não confira o destaque: o Roll20 não mostra quais elementos de um grupo saíram.
- Compare o total com tolerância de `1e-9`.

### Paridade com o legado

[engine-parity-legacy.json](engine-parity-legacy.json) foi gerado pelo motor atual, no commit `9f1cc26`.

| Campo | Significado |
| --- | --- |
| `names` | o que `resolve` devolve |
| `cases[].runs` | uma rolagem por semente: `value`, `breakdown`, `highlight` (`allMax` é `max`, `allMin` é `min`) e `notes`, quando há |
| `cases[].average` | o resultado com `average: true`, quando há, com a semente 1 |
| `cases[].newEngine` | no motor novo: `same` (mesmo total), `changed` (pode mudar) ou `invalid` (erro) |
| `errors` | fórmulas que o legado recusa, com a mensagem em inglês. Use a semente 1. |

O sorteio de cada semente:

```ts
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
```

## Mensagens novas

Os outros sete idiomas seguem os termos que cada arquivo já usa em mensagens parecidas. As três marcadas com * entram na tarefa 1.3.

| Chave | en | pt-BR |
| --- | --- | --- |
| `error.zeroDigit` * | A custom percent die cannot have a 0 digit. | Um dado de porcentagem personalizado não pode ter o dígito 0. |
| `error.noFaces` * | A die needs at least one face. | Um dado precisa de pelo menos uma face. |
| `error.faceTooLarge` * | A face is too large. | Uma face é grande demais. |
| `error.missing` | Missing "{close}". | Falta "{close}". |
| `error.missingFaces` | The die at position {pos} needs its faces, such as d6. | O dado na posição {pos} precisa das faces, como d6. |
| `error.usePower` | Write ** for powers, not ^ (position {pos}). | Para potência, escreva ** em vez de ^ (posição {pos}). |
| `error.repeatedModifier` | "{name}" at position {pos} repeats or conflicts with another modifier. | "{name}" na posição {pos} repete ou conflita com outro modificador. |
| `error.failureAlone` | "f" at position {pos} only works with a success target, such as 3d6>4f1. | "f" na posição {pos} só funciona com um alvo de sucesso, como 3d6>4f1. |
| `error.textLooksLikeDice` | "{text}" at position {pos} is after a space, so it does not count in the roll. Join it to the formula, or write \ before it if it is a comment. | "{text}" na posição {pos} está depois de um espaço e não entra na rolagem. Junte à fórmula, ou escreva \ antes se for um comentário. |
| `error.unknownFunction` | Unknown function "{name}" at position {pos}. | Função desconhecida "{name}" na posição {pos}. |
| `error.functionArgs` | Wrong number of arguments for {name}. | Quantidade errada de argumentos para {name}. |
| `error.tooDeep` | The formula has too many levels of parentheses. | A fórmula tem níveis demais de parênteses. |
| `error.tooLong` | The formula is longer than {max} characters. | A fórmula passa de {max} caracteres. |
| `error.notFinite` | The result is not a valid number. | O resultado não é um número válido. |
| `error.notNumber` | This result is not a number and cannot be used here. | Este resultado não é um número e não pode ser usado aqui. |
| `error.listHere` | Several results cannot be used here; only one number fits. | Não cabem vários resultados aqui, só um número. |
| `error.listSizes` | Lists of different sizes cannot be combined: {a} and {b} results. | Não dá para combinar listas de tamanhos diferentes: {a} e {b} resultados. |
| `error.tooManyResults` | That is more than {max} results. | São mais de {max} resultados. |
| `error.groupShape` | A group can only count successes for one set of dice. Separate the others with commas. | Um grupo só conta sucessos de um conjunto de dados. Separe os outros por vírgula. |
| `error.noAverage` | The average is not available when counting successes or matches. | A média não está disponível ao contar sucessos ou iguais. |
| `error.argInteger` | Argument {index} of {name} must be a whole number from {min} to {max}. | O argumento {index} de {name} deve ser um número inteiro de {min} a {max}. |
| `error.notParts` | {name} needs dice without a bonus: write the bonus after the function. | {name} precisa de dados sem bônus: escreva o bônus depois da função. |
| `error.oneWildDie` | {name} takes exactly one wild die. | {name} recebe exatamente um dado selvagem. |
| `error.needsDice` | {name} needs dice rolled in the formula. | {name} precisa de dados rolados na fórmula. |
| `error.functionFailed` | {name}: {message} | {name}: {message} |
| `error.functionResult` | The function {name} returned an invalid result. | A função {name} devolveu um resultado inválido. |
| `error.tryLegacy` | It works in the legacy engine: add \|legacy. | Ela funciona no motor legado: acrescente \|legacy. |
| `error.bothEngines` | Use \|legacy or \|nolegacy, not both. | Use \|legacy ou \|nolegacy, não os dois. |
| `error.flagsHere` | Only \|legacy and \|nolegacy work here, not \|{flag}. | Aqui só funcionam \|legacy e \|nolegacy, não \|{flag}. |
| `result.criticalFailure` | Critical failure | Falha crítica |
| `view.legacy` | legacy | legado |
| `setting.compat` | Compatibility | Compatibilidade |
| `setting.legacyMode.name` | Legacy mode | Modo legado |
| `setting.legacyMode.desc` | Reads every formula without a flag as Dice Roller does. This changes how they roll in all notes. Override one roll with \|legacy or \|nolegacy. | Lê toda fórmula sem flag como o Dice Roller. Isso muda como elas rolam em todas as notas. Para uma rolagem só, use \|legacy ou \|nolegacy. |
| `command.reviewRolls` | Check dice rolls in this vault | Verificar rolagens deste cofre |
| `review.title` | Rolls to review | Rolagens para revisar |
| `review.none` | No rolls to review. | Nenhuma rolagem para revisar. |
| `review.changed` | Reads differently in the current notation. | Tem outro significado na notação atual. |
| `review.saved` | Saved formula: {name} | Fórmula salva: {name} |

Nas tabelas acima, `\|` é só o escape do Markdown. No código, escreva só `|`. A barra invertida de `error.textLooksLikeDice` é uma só no texto final: no código, `'\\'`.
