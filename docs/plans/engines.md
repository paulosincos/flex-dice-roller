# Plano: aprimorar os motores

Status: **decidido, à espera de execução**. Nenhum código foi alterado.

| Documento | Conteúdo |
| --- | --- |
| Este | as decisões e o desenho |
| [engines-tasks.md](engines-tasks.md) | as tarefas, na ordem, com arquivos, passos e aceite |
| [engines-prototype.md](engines-prototype.md) | o protótipo do avaliador único e os scripts que conferem os motores |

## Resumo

O plugin tem dois motores de dados. Este plano dá nome aos dois, junta o avaliador deles, isola o código num pacote e acrescenta três recursos.

| Motor | Marcador | Id no código | Notação |
| --- | --- | --- | --- |
| **Roll20** (padrão, recomendado) | `\|roll20` | `roll20` | a do Roll20, mais as extensões deste plugin ([syntax.md](../../packages/dice-parsers/docs/syntax.md)) |
| **Dice Roller** | `\|diceroller` | `diceroller` | a dos plugins Dice Roller e Dice Rolls |

| Ponto | O que muda |
| --- | --- |
| [1](#ponto-1-nomes-dos-motores-e-seletor) | Nomes dos motores, marcadores e seletor nas configurações |
| [2](#ponto-2-isolar-os-motores) | Motores num pacote próprio, com erros tipados |
| [3](#ponto-3-uma-árvore-e-um-avaliador) | Uma árvore e um avaliador para todas as notações |
| [4](#ponto-4-registro-de-modificadores) | `kh`, `dl`, `s` e os outros num registro, como as funções |
| [5](#ponto-5-dados-narrativos) | Dados narrativos: `dice: 2g1y1p` |
| [6](#ponto-6-tabela-dentro-da-fórmula) | Tabela dentro da fórmula: `1d6+[[Armas#Dano]]` |
| [7](#ponto-7-botões-de-dado-do-histórico) | Botões de dado do histórico montam a fórmula |

## Decisões

Todas são do usuário, de 15/12/2026.

| # | Decisão |
| --- | --- |
| M1 | Os motores se chamam **Roll20** e **Dice Roller**, com os marcadores `\|roll20` e `\|diceroller` e um seletor nas configurações. O Roll20 é o padrão e o recomendado. |
| M2 | **O motor Dice Roller não evolui.** A notação e os resultados dele ficam como estão. |
| M3 | **Os motores ficam isolados do plugin**, porque em breve vão para um repositório só deles. |
| M4 | O pacote se chama **`dice-parsers`**, nome provisório. O definitivo é escolhido na mudança de repositório. |
| M5 | **Só os parsers são de cada notação.** Todos produzem a mesma árvore, e um avaliador único a rola. |
| M6 | **Não há lexer separado**: um leitor de caracteres comum e um parser por notação. |
| M7 | **Os dados de uma fórmula salva de outro motor entram na fórmula que a usa**, como os de uma do mesmo motor. |
| M8 | O plugin só escreve um marcador quando o motor da fórmula é diferente do selecionado. |
| M9 | O histórico só mostra o nome do motor nas entradas de um motor diferente do selecionado. |
| M10 | Quando um motor não lê uma fórmula e o outro lê, o erro sugere o marcador, **nos dois sentidos**. |
| M11 | As fórmulas importadas do Dice Roller e do Dice Rolls são gravadas sempre com `\|diceroller`. |
| M12 | **O pacote devolve erros tipados, com o texto em inglês. O plugin traduz.** |
| M13 | Depois da mudança de repositório, o plugin recebe os motores por um pacote do npm. |
| M14 | **Nenhuma função nem modificador novo entra agora.** Mas os modificadores passam a ter um registro, que o pacote oferece para fora. |
| M15 | Os dados narrativos são escritos direto (`2g1y1p`), como no Dice Roller, e valem com qualquer motor selecionado. O resultado aparece em palavras. |
| M16 | Uma tabela entra na fórmula com `[[Nota#Seção]]`, e a coluna vai dentro do link: `[[Nota#Seção\|2]]`. |
| M17 | A célula sorteada vale como número, fórmula ou texto. Uma célula mista, como `2d6 goblins`, é texto. |
| M18 | Os botões de dado do painel do histórico montam a fórmula, como os da janela "Rolar dados". |
| M19 | O plano termina num **PR para o `main`**. A versão nova e o repositório dos motores ficam para depois. |
| M20 | **O que mais importa é a integridade dos motores isolados.** O plugin não é testado num Obsidian simulado nesta etapa: a tela é conferida pelo usuário no fim. |

### Detalhes que seguem das decisões

Escolhidos no desenho, sem pergunta ao usuário. Estão listados para ele poder mudar:

| # | Detalhe |
| --- | --- |
| D1 | Com a mesma escrita para um nome e para dados narrativos (`cab`), o **nome vence**: fórmula salva ou campo numérico da nota. |
| D2 | Um dado narrativo sozinho precisa do número: `1w` rola, `w` não. O Dice Roller não aceita um dado só, e o de Força costuma ser rolado sozinho. |
| D3 | Triunfo dá destaque verde, Desespero dá vermelho, e os dois juntos, azul. |
| D4 | Se todos os símbolos se anulam, o resultado é "Nada". |
| D5 | Tabela sem número de coluna usa a **primeira** coluna, sem contar a do dado. |
| D6 | Uma tabela só entra em fórmulas do motor Roll20 (por M2). No Dice Roller, o erro sugere `\|roll20`. |
| D7 | Um texto vindo de tabela é desenhado como Markdown na nota e na janela "Rolar dados". No histórico, é texto puro. |
| D8 | `\|avg` com tabela ou com dados narrativos é erro. |
| D9 | Um modificador externo age depois de manter e descartar, e antes de contar sucessos. |
| D10 | Uma tabela sozinha na nota também aceita a coluna dentro do link: `[[Armas#Dano\|2]]` mostra a segunda. Hoje o `\|2` ali é ignorado e aparece a linha inteira. |
| D11 | Uma fórmula narrativa importada fica **sem marcador** (exceção à M11): com `\|diceroller`, ela deixaria de funcionar. |
| D12 | Numa mesma parcela, uma contagem escrita (`>4`, `mt`) vence a pontuação de um modificador externo. |
| D13 | O limite de 10 nomes dentro de nomes é um só, some a fórmula de um motor ou dos dois. |

---

## Ponto 1: nomes dos motores e seletor

| Hoje | Depois |
| --- | --- |
| `\|legacy` | `\|diceroller` |
| `\|nolegacy` | `\|roll20` |
| Configurações → Compatibilidade → "Modo legado" | Configurações → "Motor de dados": **Roll20 (recomendado)** ou **Dice Roller** |
| "legado" no histórico | o nome do motor |
| "Ela funciona no motor legado: acrescente \|legacy." | "Ela funciona no motor Dice Roller: acrescente \|diceroller." |

O que **não** muda:

- O marcador da fórmula vence a configuração.
- Uma fórmula nunca troca de motor sozinha. O erro só sugere o marcador.
- Os dois marcadores na mesma fórmula são erro.

### Os termos antigos saem sem substituto

`|legacy`, `|nolegacy` e "Modo legado" nunca saíram numa versão: a única publicada é a 0.3.0, anterior a eles. Não ficam como sinônimos nem há conversão.

| Onde um termo antigo pode ter ficado | O que acontece |
| --- | --- |
| `` `dice: 1d6!\|legacy` `` numa nota | Deixa de ser uma rolagem e aparece como código comum, como qualquer flag desconhecida. |
| Fórmula salva com `\|legacy` | Fica marcada como inválida na tela de configurações. |
| `legacyMode` no `data.json` | É ignorado na carga e não volta a ser gravado. |
| `engine: "legacy"` numa entrada do histórico | O valor desconhecido é descartado, e uma entrada sem motor é lida como do Dice Roller. |

### Seletor

- Configuração `engine: 'roll20' | 'diceroller'`, com padrão `'roll20'`. Qualquer outro valor salvo vira o padrão.
- É um dropdown, o **primeiro item** da tela, sem grupo. O grupo "Compatibilidade" deixa de existir.
- É desenhado nas duas versões da tela: `getSettingDefinitions()` (Obsidian 1.13+) e `draw()`.
- Ao trocar, limpa os resultados mostrados, redesenha as notas abertas, remarca as fórmulas salvas que não funcionam e redesenha o painel do histórico (M9).

### Qual motor lê uma fórmula

Uma função pura só, em `src/engine.ts`, decide, e todo o plugin a usa:

1. Se a fórmula tem marcador, vale o marcador.
2. Se não, e a fórmula é de [dados narrativos](#ponto-5-dados-narrativos), vale `narrative`.
3. Se não, vale o motor selecionado.

`Engine` passa a ser `'roll20' | 'diceroller' | 'narrative'`. O usuário só seleciona e só marca os dois primeiros (`SelectableEngine`). Para `narrative`, o marcador a escrever é sempre vazio.

### Mensagens

| Chave | en | pt-BR |
| --- | --- | --- |
| `setting.engine.name` | Dice engine | Motor de dados |
| `setting.engine.desc` | Reads every formula without a marker. Changing it changes how they roll in all notes. Override one roll with \|roll20 or \|diceroller. | Lê toda fórmula sem marcador. Trocar o motor muda como elas rolam em todas as notas. Para uma rolagem só, use \|roll20 ou \|diceroller. |
| `setting.engine.roll20` | Roll20 (recommended) | Roll20 (recomendado) |
| `setting.engine.diceroller` | Dice Roller | Dice Roller |
| `error.tryEngine` (era `error.tryLegacy`) | It works in the {engine} engine: add {marker}. | Ela funciona no motor {engine}: acrescente {marker}. |
| `error.bothEngines` | Use \|roll20 or \|diceroller, not both. | Use \|roll20 ou \|diceroller, não os dois. |
| `error.flagsHere` | Only \|roll20 and \|diceroller work here, not \|{flag}. | Aqui só funcionam \|roll20 e \|diceroller, não \|{flag}. |
| `review.changed` | Rolls differently in the Roll20 and Dice Roller engines. | Rola diferente nos motores Roll20 e Dice Roller. |
| `setting.import.desc` (era `setting.legacy.desc`) | o texto atual, com `\|diceroller` no lugar de `\|legacy` | idem |

- "Roll20" e "Dice Roller" são nomes próprios e não são traduzidos.
- Saem `view.legacy`, `setting.compat` e `setting.legacyMode.*`.
- `setting.legacy.name` vira `setting.import.name`, `notice.noLegacy` vira `notice.noImport`, e `setting.import` (o texto do botão) vira `setting.import.button`.

### Nomes no código

O termo `legacy` sai também do código.

| Hoje | Depois |
| --- | --- |
| `legacyMode: boolean`, passado a `effectiveEngine`, `flagFor`, `formulaProblem`, `insertRollCode`, `historyFormula`, `recentFormulas`, `dieButton` | `selected: SelectableEngine` |
| `setLegacyMode`, `importLegacy`, `readLegacyFormulas` | `setEngine`, `importFormulas`, `readOtherFormulas` |
| `private legacy` na aba de configurações (a tela de antes do 1.13, outro assunto) | `private drawn` |
| `engine-parity-legacy.json`, com o campo `newEngine` | `engine-parity-diceroller.json`, com o campo `roll20`. Só os nomes mudam, nunca os valores. |
| "new engine", "old engine" e "legacy engine" nos comentários | "Roll20 engine" e "Dice Roller engine" |

---

## Ponto 2: isolar os motores

Meta: a pasta dos motores pode ser copiada para um repositório vazio e, ali, compilar e passar nos testes.

### O que prende os motores ao plugin hoje

| Ligação | Solução |
| --- | --- |
| **Mensagens:** 8 arquivos usam `t()` de `src/i18n.ts`, que traz um idioma global e `window`. | [Erros tipados](#erros-tipados) |
| **`formatNumber`**, em `src/format.ts` | Vai para os motores. `formatTotal`, `itemText` e `valueText` ficam no plugin. |
| **`validAlias`**, em `src/inline.ts`, sabe o que cada motor lê como dado | Vai para os motores, como `isName`. |
| **O registro de funções** não sai pela fachada | A fachada exporta `createRegistry` e os tipos do contrato. |
| **Testes misturados**, e `tests/fixtures/` | Cada teste vai para o lado que ele testa. |
| **`docs/syntax.md`** | Vai junto. O `README.md` aponta para ela. |

### Erros tipados

O pacote não traduz nada. Cada mensagem tem um código, os valores e o texto em inglês:

```ts
/** Um código por mensagem, com os valores dela. */
export interface MessageVars {
  unexpected: { char: string; pos: number };
  divZero: Record<string, never>;
  savedFormula: { name: string; message: DiceMessage };   // uma mensagem dentro de outra
  text: { text: string };                                 // texto livre, de ctx.fail ou do resolve
  criticalFailure: Record<string, never>;                 // as notas dos motores também são mensagens
  // ... uma entrada para cada chave error.* e result.* que os motores usam hoje
}
export type MessageCode = keyof MessageVars;
export type DiceMessage = {
  [C in MessageCode]: { code: C; vars: MessageVars[C]; text: string };   // text: completo, em inglês
}[MessageCode];

export type Failure = { error: DiceMessage; otherEngine?: SelectableEngine };

check(formula, request): { ok: true; end: number } | Failure
roll(formula, request): { outcome: Outcome } | Failure     // Outcome.notes: DiceMessage[]
```

- **O tipo garante a tradução.** `code` é uma união fechada, e `vars` depende dele. No plugin, `messageText(message)` (novo, em `src/messages.ts`) usa a chave `error.<code>`, ou `result.<code>` para as notas. Um mapa `Record<MessageCode, chave>` faz o TypeScript recusar um código sem tradução.
- **Os textos do plugin não mudam.** As chaves `error.*` e `result.*` continuam nos 9 arquivos de `src/locales/`. O pacote tem os seus textos em inglês, em `messages.ts`.
- **O pacote não fala do plugin.** Só `unknownName` muda: no pacote, `"{name}" is not a known name.`; no plugin, o texto atual, que fala da fórmula salva e do campo da nota.
- **O pacote não conhece marcadores.** Ele só diz `otherEngine`, e o plugin acrescenta a frase de `error.tryEngine`.
- **Onde o plugin traduz:** logo depois da fachada. `formulaProblem`, `checkInline`, `rollInline`, `rollWith` e `rollTyped` continuam devolvendo `{ error: string }`, já no idioma do usuário, e quem desenha não muda. As notas são traduzidas ao desenhar, em `resultText`, `tooltipText`, `modReplacement`, `log` e na janela "Rolar dados".
- **Os erros do próprio plugin** (`bothEngines`, `flagsHere`, `empty`, `tooManyTables`, `table.*`) não são do pacote. Quando um deles vem de uma fórmula salva, chega ao pacote pelo `resolve`, como `{ code: 'text' }`.
- **Uma função externa** dá erros e notas em texto livre ou como `DiceMessage`: `fail(message: string | DiceMessage)` e `FunctionResult.notes?: (string | DiceMessage)[]`. Uma nota em texto vira `{ code: 'text' }`. Notas de função repetidas aparecem uma vez só, comparadas pelo `text`; as de `1dS`, uma por dado, como hoje.
- **Erros de quem programa** (um registro com nome repetido, uma função que devolve algo inválido) não são mensagens: `createRegistry` e `createModifiers` lançam `Error`, como hoje.
- **O histórico** continua gravando o texto pronto e traduzido.

### O pacote

```
packages/dice-parsers/
  package.json         "private": true; nenhuma dependência de execução
  tsconfig.json        lib ES2018, sem DOM
  build.mjs            gera dist/: index.js, os .d.ts, package.json, LICENSE e README.md
  LICENSE              com os dois autores: o motor Dice Roller veio do Dice Rolls
  README.md
  docs/syntax.md
  src/
    index.ts           fachada: a única porta de entrada
    types.ts, messages.ts, format.ts, names.ts, review.ts
    ast.ts             a árvore comum e as regras
    reader.ts          leitura básica de caracteres
    evaluator/         rola a árvore; não importa nenhum parser
    functions/         contrato, registro e funções
    modifiers/         contrato, registro e modificadores
    roll20/parser.ts
    diceroller/parser.ts
    narrative/parser.ts
  tests/
    fixtures/
```

Quem pode importar quem, conferido por um teste:

| Módulo | Importa |
| --- | --- |
| `index.ts`, `review.ts` | tudo |
| `*/parser.ts` | `ast`, `reader`, `messages`, `types` e os contratos de `functions/` e `modifiers/`. Nunca outro parser nem o avaliador. |
| `evaluator/` | `ast`, `messages`, `types`, `format`, `functions/`, `modifiers/`. Nunca um parser: a fachada lhe entrega uma função que lê uma fórmula salva. |
| `functions/`, `modifiers/` | `messages`, `types`. `modifiers/` importa também `ast`. |

- O plugin importa pelo **nome do pacote**, com `workspaces` do npm, e nunca por caminho.
- Neste repositório, o pacote é usado direto do TypeScript, sem passo de compilação. Foi testado com as versões de Node, TypeScript e esbuild daqui.
- **Fora daqui ele precisa sair compilado**: o Node se recusa a rodar TypeScript que esteja dentro de `node_modules`. O formato de `dist/` também foi testado: JavaScript do esbuild, `.d.ts` do `tsc` e um `package.json` próprio.

### A mudança de repositório

Fica para depois deste plano (M19), mas define o que precisa estar pronto:

- O histórico vai junto com `git subtree split --prefix=packages/dice-parsers`. Por isso a pasta não muda de nome antes disso, mesmo que o pacote mude.
- `"private": true` evita publicar por engano com o nome provisório.

---

## Ponto 3: uma árvore e um avaliador

Cada motor passa a ser só um **leitor da sua notação**. Todos produzem a mesma árvore, e o avaliador a rola sem saber de onde ela veio.

```
roll20/parser.ts ─────┐
diceroller/parser.ts ─┼─> árvore + regras ──> evaluator ──> Outcome
narrative/parser.ts ──┘      (ast.ts)
```

### O princípio: a diferença fica na árvore

O mesmo `1d6!` explode sem limite no Roll20 e uma vez só no Dice Roller. **Quem resolve isso é o parser**, que grava na árvore o significado completo. O avaliador nunca pergunta qual é o motor.

```ts
export interface Formula { node: Node; end: number; rules: Rules }

/** `never` existe por uma particularidade do Dice Roller (ver abaixo). */
export type Op = '=' | '!=' | '>' | '>=' | '<' | '<=' | 'never';
export type Target = Span & { op: Op; value: Node };

export type Faces =
  | { kind: 'range'; min: number; max: number }   // d6, d%, dF, d[3-5]
  | { kind: 'expr'; expr: Node }                  // d(2+4): de 1 ao valor, arredondado
  | { kind: 'list'; values: number[] }            // d[1,3,5]
  | { kind: 'digits'; digits: number[] }          // d66%: um dado por dígito
  | { kind: 'stunt' };                            // dS

export type DiceNode = Span & {
  type: 'dice';
  count: Node | null;
  /** round: arredonda, e 0 ou menos não rola nada. truncate: corta a fração, e negativo subtrai. */
  quantity: 'round' | 'truncate';
  faces: Faces;
  /** Quando o dado é crítico. Só muda o destaque, nunca o total. */
  critical: {
    /** Sem alvo, a maior face é sucesso e a menor é falha. Falso no Fate, em d66% e em dS. */
    faces: boolean;
    success: Target[];
    failure: Target[];
  };
  /** Um alvo de `draw` é o valor do dado, ou a posição da face (1 a 3 no Fate do Roll20). */
  targets: 'value' | 'index';
  /** O que acontece enquanto cada dado é sorteado: só o Roll20 usa. */
  draw: {
    explode: { mode: 'add' | 'merge' | 'penetrate'; target: Target | null } | null;
    rerolls: { once: boolean; target: Target | null }[];
  };
  /** O que acontece com os dados já rolados, nesta ordem. */
  steps: Step[];
};

export type Step =
  | { type: 'explode'; merge: boolean; times: number; targets: Target[] }   // sem alvos: maior face
  | { type: 'reroll'; times: number; targets: Target[] }                    // sem alvos: menor face
  | { type: 'unique' }
  | { type: 'keep' | 'drop'; which: 'high' | 'low'; count: number; ties: 'first' | 'last' }
  | { type: 'custom'; name: string; modifier: DiceModifier; number: number | null; target: Target | null }   // ponto 4
  | { type: 'count'; hits: Target[]; misses: Target[]; exclusive: boolean } // exclusive: a falha vence o sucesso
  | { type: 'match'; distinct: boolean; count: number; target: Target | null }
  | { type: 'sort'; order: 'asc' | 'desc'; shownOnly: boolean };
```

Os outros nós (`number`, `paren`, `negate`, `binary`, `name`, `call`, `group`) ficam como em `src/dice/ast.ts`, com três ajustes:

- O `group` troca `modifiers` por `steps`, só com `keep`, `drop`, `custom` e `count`, e ganha `modifiersAt: number | null`, a posição do primeiro modificador. O detalhamento apaga o texto dali em diante.
- O `^` do Dice Roller vira `**`, as chaves dele somem e os parênteses viram `paren`. Um `+` antes de um valor não deixa nó no Dice Roller. No Roll20, continua deixando.
- O parser do Dice Roller nunca grava `call` nem `group`.

| Diferença | Roll20 | Dice Roller |
| --- | --- | --- |
| `>4` | `>=` | `>` |
| `!`, `!!`, `!p`, `r`, `ro` | em `draw`, sem limite | em `steps`, na ordem escrita, com `times` |
| `k` e `d` | todos os `keep`, depois todos os `drop`; `ties: 'first'` | na ordem escrita, depois dos outros; `ties: 'last'` |
| `s` | `shownOnly: true`, no fim | `shownOnly: false`, no lugar em que foi escrito |
| Sucessos | `exclusive: false` | `exclusive: true` |
| `cs`, `cf` | em `critical` | não tem |
| Ordem final das etapas | `keep`, `drop`, `custom`, `count`, `match`, `sort` | as escritas, depois `keep`/`drop`, depois `count` |

#### A ordem dentro de um dado

A ordem dos sorteios faz parte do comportamento: com os mesmos números, o resultado tem de ser o mesmo de hoje.

1. A quantidade.
2. As faces, se forem calculadas. Faces menores que 1 dão `noFaces` só aqui (`kind: 'expr'`) e só com quantidade maior que 0. O `d[-5--1]` do Dice Roller é válido.
3. Os alvos de `draw` e de `critical`, todos juntos, **na ordem em que foram escritos** (`Target` tem a posição).
4. Os dados.
5. As etapas, uma a uma. Cada uma rola os seus alvos na vez dela, com uma exceção: os de `count` e de `match` são rolados juntos, na primeira das duas, **na ordem em que foram escritos**. Em `5d6m2>(1d4)>(1d6)`, o `1d4` vem antes.
6. As marcas de crítico, **no fim**, com o valor final de cada dado. Um modificador externo pode ter mudado esse valor.

Com `|avg`, só valem os passos 1 e 2, a média de cada dado, `keep`, `drop` e os modificadores externos com `average`. Nenhum alvo é rolado. Uma contagem ou um `mt` dá `noAverage`, a não ser com `averageCounts`.

Cinco regras valem para a fórmula inteira, e não para um dado:

```ts
export interface Rules {
  /** any: basta um dado crítico. all: todos os dados mantidos no máximo, ou no mínimo (ver abaixo). */
  highlight: 'any' | 'all';
  /** |avg numa contagem de sucessos: ignora a contagem, em vez de dar erro. */
  averageCounts: boolean;
  /** Um resultado infinito é erro. */
  finite: boolean;
  /** Uma fórmula salva, e um dado da média, contam no limite de 10.000. */
  countsNames: boolean;
  /** Como um nome aparece no detalhamento (ver abaixo). */
  constantNames: boolean;
}
```

| Regra | Roll20 | Dice Roller |
| --- | --- | --- |
| `highlight` | `any` | `all` |
| `averageCounts` | não | sim |
| `finite` | sim | não |
| `countsNames` | sim | não |
| `constantNames` | não | sim |

**`constantNames`**, no detalhamento de uma fórmula salva usada por nome:

| | Roll20 | Dice Roller |
| --- | --- | --- |
| sem nada rolado dentro dela | o texto dela: `2+3` | só o total: `5` |
| entre parênteses | se for uma conta ou um sinal, e não estiver sozinha | se não for um dado só, e o nome não for a fórmula inteira |

Particularidades do Dice Roller que precisam ser preservadas:

- **Dentro de `!` e `r`, a condição `-=` nunca é verdadeira:** `1d6r-=4` não rerrola nada. É o operador `never`, e o alvo é rolado mesmo assim.
- **O destaque `all`** só olha os dados escritos na própria fórmula, inclusive os da quantidade (`(1d4)d6`). Não olha os de fórmulas salvas, os dos alvos, os de `critical.faces` falso, nem os de um termo que conta sucessos. Se o resultado for uma lista, vinda de um nome do Roll20, todos os itens recebem esse mesmo destaque.
- **O limite de 10.000** é conferido de dois jeitos. No Dice Roller, a quantidade de cada termo e, à parte, os sorteios da rolagem inteira. No Roll20, antes de sortear, o que já foi contado mais a quantidade do termo. Com `|avg` não há sorteio, então `6000d6+6000d6|avg` rola no Dice Roller e dá erro no Roll20.
- **`d66%`** vai de 1 a 66: cada dígito é um sorteio.

### Foi testado

Um [protótipo](engines-prototype.md) rolou os dois motores com um avaliador só, e [um script](engines-prototype.md#comparets) o comparou com os motores de hoje, só pela fachada. Foram comparados o total, o detalhamento, o destaque, as notas, os erros e o número de sorteios:

| Comparação com os motores de hoje | Diferenças |
| --- | --- |
| 600 mil fórmulas aleatórias, metade por motor, com nomes, alvos rolados, grupos, funções e `\|avg` | 0 |
| 300 mil fórmulas estragadas de propósito, lidas pelos dois motores: o texto e a posição de cada erro | 0 |
| tudo o que os testes registram, com várias sementes | 0 |
| os limites de dados, de resultados e de nomes | 0 |
| 200 mil fórmulas com fórmula salva do **outro** motor: o total e os sorteios | 0 |

O mesmo script serve para o código definitivo, em todas as tarefas.

### Fórmula salva de outro motor

Hoje ela entra como um número pronto. Pela M7, os dados dela passam a fazer parte da fórmula:

- O total é o mesmo, a não ser num grupo de um elemento só: `{velho}kh1` passa a escolher entre os dados de `velho`, como já faz com uma fórmula do Roll20.
- `wild(velho, 1d6!)`, com `velho` salva no Dice Roller, funciona em vez de dar erro. Uma lista do Roll20 também passa a funcionar dentro do Dice Roller.
- `each(velho)` abre os dados de `velho`. Um dado do Dice Roller com `!` e os seus extras continuam sendo uma parte só, mesmo depois de um `s`: cada extra guarda de qual dado veio. Uma quantidade negativa não se abre em partes (`notParts`).
- As notas não se perdem.
- **Quem decide o quê:** a fórmula salva é lida e rolada com a notação e as regras dela. O destaque, o limite e o detalhamento do nome seguem as regras da fórmula que a usa. Em `velho+1`, um 6 em `velho` passa a destacar no Roll20. Os dados de `d66%` e de `dS` nunca destacam (`critical.faces`).
- **O limite de nomes** é um contador só (D13). A passagem de um motor para o outro deixa de contar à parte, e o nome só conta como um dado quando a fórmula que o usa tem `countsNames`.

### Por que não há lexer

O significado de um caractere depende de onde ele está. `d` é um dado em `d20`, descarta em `4d6d1` e começa um nome em `destreza`. No Roll20, o que vem depois da fórmula é texto livre, e só o parser sabe onde ela acaba. Um lexer precisaria do contexto do parser a cada passo. O que os parsers repetem é a leitura básica (posição, espaços, números, nomes e trechos), e ela vai para o `reader.ts`.

---

## Ponto 4: registro de modificadores

As funções já vivem num registro, e os modificadores ainda são um `switch` no parser e outro trecho no avaliador. Eles passam a ter o próprio registro, com a mesma ideia: `createModifiers` monta, e o pedido da rolagem diz qual usar (`RollRequest.modifiers`).

**Nenhum modificador novo entra** (M14), e o usuário do plugin não cria os dele. O registro é para quem usa o pacote em código.

### Duas formas

```ts
export type Modifier = BuiltInModifier | DiceModifier;

/** Os da notação: preenchem as partes da árvore. Só o pacote cria. */
interface BuiltInModifier {
  takes: 'nothing' | 'number' | 'target' | 'numberAndTarget';
  /** Erro se faltar o número ou o alvo. */
  required: boolean;
  /** O alvo pode vir sem operador: `r1`, `cs20`, `f1`. Em `m3`, o 3 é o número. */
  bare: boolean;
  /** Também vale depois de um grupo. */
  groups: boolean;
  /** Só um modificador de cada classe por dado: explosão, sucesso, ordenação, m/mt. */
  once?: 'explode' | 'success' | 'sort' | 'match';
  /** `f` só vale depois de um sucesso. */
  after?: 'success';
  /** Dois modificadores podem preencher a mesma parte: `>4` e `f1` formam um `count` só. */
  build(parts: DiceParts, arg: { number: number | null; target: Target | null }): void;
}
/** O que os modificadores de um dado somam. No fim, o parser monta `draw`, `critical` e `steps`, na ordem fixa. */
interface DiceParts {
  draw: DiceNode['draw'];
  critical: DiceNode['critical'];
  keep: Step[];
  drop: Step[];
  custom: Step[];
  hits: Target[];
  misses: Target[];
  match: Step | null;
  sort: Step | null;
}

/** Os externos: agem nos dados já rolados. */
export interface DiceModifier {
  takes: 'nothing' | 'number' | 'target';
  required: boolean;
  groups: boolean;
  /** Também age com |avg. Sem isso, é ignorado na média. */
  average: boolean;
  apply(dice: ModifierDice, arg: ModifierArg): void;
}

/** O número escrito, ou um teste pronto para o alvo, já rolado. Null quando não foi escrito. */
export interface ModifierArg { number: number | null; test: ((value: number) => boolean) | null }

export interface Piece {
  readonly value: number;
  /** Null numa peça que é um grupo inteiro. */
  readonly min: number | null;
  readonly max: number | null;
}

export interface ModifierDice {
  /** Os dados (ou peças do grupo) ainda mantidos, na ordem em que foram rolados. */
  readonly kept: readonly Piece[];
  discard(piece: Piece): void;
  /** Sorteia o dado de novo; conta no limite. */
  reroll(piece: Piece): void;
  /** O total passa a somar `points` de cada dado mantido, em vez do valor. */
  score(points: (value: number) => number): void;
  fail(message: string | DiceMessage): never;   // só texto até a tarefa 5
}
```

- **O contrato de fora** (`DiceModifier`, `ModifierArg`, `Piece`, `ModifierDice`) é este. O de dentro (`BuiltInModifier`, `DiceParts`) pode mudar na execução, desde que o `switch` desapareça.
- **O avaliador** rola o alvo de um externo e monta o `ModifierArg`. O parser só grava o número e o alvo na árvore.
- Os da notação passam pelo **mesmo registro e pela mesma leitura** que os externos. O `switch` do parser deixa de existir. Os símbolos (`!`, `!!`, `!p`, `>`, `<`, `=`...) são lidos do mesmo jeito, mas um externo só pode ter letras.
- **Só o parser do Roll20 usa o registro.** O do Dice Roller está congelado (M2) e cria as etapas direto.
- **Ordem:** um externo age depois de manter e descartar, e antes de contar. Vários, na ordem escrita.
- **Num grupo,** `reroll` e `score` dão erro (`modifierGroup`).
- **As marcas do detalhamento** são postas pelo avaliador: `d` ao descartar e `r` ao rerrolar.
- **`reroll`** sorteia uma face do mesmo dado e troca o valor inteiro, inclusive o de um dado somado com `!!`. O crítico usa o valor novo.
- **`score`** muda só o total. O termo passa a valer como uma contagem: `each` não o abre em dados, e `wild` o trata como trata `3d6>4`. Se houver também uma contagem escrita, vale ela (D12). Com dois `score`, vale o último.

### Nomes que o registro recusa

Um nome novo não pode mudar o sentido de uma fórmula que já funciona. Hoje `4d6khd1` é `kh` seguido de `d1`. Um modificador chamado `khd` quebraria essa leitura. Por isso, `createModifiers` recusa:

- nome fora de `^[a-z]+$`;
- nome repetido;
- **nome que seja uma sequência de modificadores da notação:** `^(?:kh|kl|k|dh|dl|d|ro|r|cs|cf|sa|sd|s|mt|m|f)+$`. Isso barra `khd`, `sf` e `dd`, e deixa passar `top` e `khx`.

Para ler cada modificador, o parser olha a sequência de letras que começa ali, sem diferenciar maiúsculas, e tenta nesta ordem:

1. a sequência inteira é o nome de um externo: `4d6khx`;
2. ela começa com um modificador da notação, o mais longo primeiro, como hoje: `4d6khtop` é `kh` e depois `top`;
3. ela começa com o nome de um externo, o mais longo primeiro: `4d6topkh1` é `top` e depois `kh1`.

O passo 3 só captura escritas que hoje são erro.

---

## Ponto 5: dados narrativos

Os dados de Genesys e Star Wars, com a escrita do Dice Roller: `dice: 2g1y1p`. Hoje o plugin reconhece essa escrita e a deixa como código.

### Escrita

| Dado | Faces | Letras (maiúsculas ou minúsculas) | Palavras |
| --- | --- | --- | --- |
| Habilidade | 8 | `g`, `a` | |
| Proficiência | 12 | `y`, `p` (ver abaixo) | `pro` |
| Dificuldade | 8 | `p`, `d` | `diff` |
| Desafio | 12 | `r`, `c` | |
| Vantagem (boost) | 6 | `b` | `boo` |
| Complicação (setback) | 6 | `s`, `k` | `sb`, `blk` |
| Força | 12 | `w`, `f` | |

```
narrativo := dado (' '? dado)*
dado      := dígitos? (palavra | letra)
```

- Sem número, vale um dado: `ggp` são dois de habilidade e um de dificuldade. Palavras só em minúsculas, e a mais longa vence: `sb` é um dado, não dois.
- **`p`** é proficiência quando a fórmula tem `a`, `c` ou `d` em qualquer lugar (inclusive em `diff`), e dificuldade nos outros casos. É a regra do Dice Roller.
- **É narrativa** a fórmula inteira que casa com esta expressão: dois dados ou mais, ou um só com número (`1w`, `3pro`).

  ```
  letra   = [GgAaYyPpRrCcBbSsKkWwFf]        sem o d
  palavra = pro|diff|boo|blk|sb
  ^(?:\d*(?:palavra|letra)(?: ?\d*(?:palavra|letra|[Dd]))+|\d+(?:palavra|letra))$
  ```

- **Não pode começar pela letra `d`**, como no Dice Roller: `1dS`, `4dF` e `3d` são dados comuns. Com essa regra, nenhuma fórmula que os dois motores leem hoje vira narrativa (conferido com todos os textos de até 4 caracteres dessas letras).
- **O nome vence** (D1): se a fórmula inteira é uma fórmula salva ou um campo numérico da nota, ela é um nome.
- **Um marcador vence:** `2g1y|roll20` é lida pelo Roll20, e dá erro.
- **Não se mistura com contas.** `2g1y+1` não é narrativa.
- **Uma fórmula salva pode ser narrativa** e ser usada por nome. `repeat(3, pericia)` dá três resultados. Numa conta, dá `notNumber`.

Uma diferença proposital do Dice Roller: lá, um defeito transforma `diff` em proficiência. Aqui, `diff` é dificuldade, como diz a documentação dele.

### Faces

Da face 1 à última. S sucesso, F falha, V vantagem, A ameaça, T triunfo, D desespero, L luz, E escuridão, – vazia.

| Dado | Faces |
| --- | --- |
| Vantagem (boost) | –, –, VV, V, SV, S |
| Complicação | –, –, F, F, A, A |
| Habilidade | –, S, S, SS, V, V, SV, VV |
| Dificuldade | –, F, FF, A, A, A, AA, FA |
| Proficiência | –, S, S, SS, SS, V, SV, SV, SV, VV, VV, T |
| Desafio | –, F, F, FF, FF, A, A, FA, FA, AA, AA, D |
| Força | E, E, E, E, E, E, EE, L, L, LL, LL, LL |

### Resultado

- Sucesso e falha se anulam, e vantagem e ameaça também. Os outros não se anulam.
- **O triunfo também vale um sucesso**, e o desespero, uma falha.
- Aparecem só os símbolos que sobraram, nesta ordem: sucesso ou falha, vantagem ou ameaça, triunfo, desespero, luz, escuridão. `2 Sucesso, 1 Ameaça, 1 Triunfo`. Sem nenhum, ou com quantidade zero (`0g`), "Nada".
- **Destaque:** triunfo é `max`, desespero é `min`, e os dois, `mixed`. Sucesso comum não destaca.
- **Detalhamento:** cada dado escrito é trocado pelas faces que saíram: `[Sucesso, Sucesso + Vantagem][–][2 Ameaça]`. `0g` mostra `[]`.
- **Limite:** cada dado conta no de 10.000, conferido antes de sortear, como no Roll20.
- `|avg` dá o erro `averageSymbols`.
- **Regras** da árvore: as do Roll20. O destaque vem do próprio nó, e não dos dados.

### Na árvore

O avaliador não conhece Genesys. O parser entrega as faces e os pares que se anulam:

```ts
| { type: 'symbols';
    dice: (Span & { count: number; faces: readonly SymbolId[][] })[];
    /** Cada par se anula. */
    cancels: readonly [SymbolId, SymbolId][];
    /** Um símbolo que também conta como outro: triunfo conta como sucesso. */
    counts: readonly [SymbolId, SymbolId][];
    highlight: { max: SymbolId; min: SymbolId };
    order: readonly SymbolId[] }
```

- `SymbolId` é `'success' | 'failure' | 'advantage' | 'threat' | 'triumph' | 'despair' | 'light' | 'dark'`.
- Em `ItemValue`, `tally` passa a ser `{ kind: 'tally'; items: { symbol: string; count: number }[] }`, e o plugin traduz o símbolo com a chave `symbol.<id>`. Um símbolo desconhecido, de uma função externa, aparece como veio. O campo se chama `label` hoje, e nenhuma função do pacote usa `tally`.
- O detalhamento é montado dentro do avaliador. Para ele sair traduzido, o pedido leva `symbolName?: (symbol: string) => string`. Sem isso, usa o inglês.

| Chave | en | pt-BR |
| --- | --- | --- |
| `symbol.success`, `symbol.failure` | Success, Failure | Sucesso, Falha |
| `symbol.advantage`, `symbol.threat` | Advantage, Threat | Vantagem, Ameaça |
| `symbol.triumph`, `symbol.despair` | Triumph, Despair | Triunfo, Desespero |
| `symbol.light`, `symbol.dark` | Light, Dark | Luz, Escuridão |
| `symbol.none` | Nothing | Nada |
| `error.averageSymbols` | The average is not available for narrative dice. | A média não está disponível para dados narrativos. |

---

## Ponto 6: tabela dentro da fórmula

`dice: [[Armas#Dano]]` já sorteia uma linha de uma tabela. A mesma escrita passa a valer dentro de uma fórmula do motor Roll20:

| Fórmula | Resultado |
| --- | --- |
| `1d6+[[Armas#Dano]]` | soma o valor sorteado |
| `[[Armas#Dano\|2]]*2` | usa a segunda coluna |
| `repeat(3, [[Tesouros]])` | três linhas sorteadas, cada uma um resultado |
| `[[#Encontros]]+1` | a tabela está nesta nota |

**Sozinha numa nota,** `dice: [[Armas#Dano]]` continua mostrando a linha inteira, e `dice: [[Armas#Dano]]|2`, só a segunda coluna. `dice: [[Armas#Dano|2]]` passa a fazer o mesmo (D10). Um apelido que não é um número inteiro de 1 em diante (`[[Armas|arma]]`) continua ignorado. Na janela, no histórico e numa fórmula salva, onde hoje isso é erro, um `[[...]]` sozinho é uma fórmula como as outras e vale uma célula (D5).

### Gramática

```
primário := ... | tabela
tabela   := '[[' alvo ['|' inteiro] ']]'
alvo     := [nota] ['#' ['^'] seção]           sem '[', ']', nem '|'; nota ou seção é obrigatória
```

- **Só é tabela com `]]` fechado.** O Roll20 lê `[[fogo] 1d6` como um rótulo, e isso continua. A regra é a expressão regular `\[\[[^\[\]]+\]\]` no lugar de um valor.
- **Antes de ler um rótulo**, o parser confere se ali há uma tabela, tanto antes de um valor quanto depois dele. Um rótulo pode vir antes ou depois da tabela: `[[A]][Nome]`.
- **Depois de um valor** (`1d6 [[Armas]]`), é o erro `unexpected`, na posição do `[`: falta o operador. O Roll20 ignora a tabela em silêncio.
- Uma coluna que não é um inteiro de 1 em diante dá `tableShape`.

Testado na caixa da referência do Roll20, em 15/12/2026:

| Escrita | Roll20 |
| --- | --- |
| `[[Armas]]`, `[[Armas#Dano\|2]]+1d6`, `repeat(3, [[Tesouro]])`, `{[[Armas]], 1d6}kh1` | recusa |
| `1d6+[[Armas#Dano]]`, `2d6*[[Armas]]` | corta: rola só os dados do começo |
| `1d6 [[Armas]]`, `1d6[[Armas]]` | corta: rola `1d6` |
| `[[fogo] 1d6`, `1d6 [[fogo]` | aceita: é um rótulo |
| `2g1y`, `2g`, `1w`, `3pro boo` | corta: vale o primeiro número |

Na mesa do Roll20, `[[...]]` é uma rolagem inline, que já está fora do nosso escopo.

### O que vale a célula

1. **Um número** (`5`, `-2`, `1.5`): o número.
2. **Um código inline inteiro** (`` `dice: 2d6` ``, com ou sem marcador): a fórmula dele.
3. **Uma fórmula do Roll20:** a célula inteira é lida sem sobrar texto, tem pelo menos um dado, uma tabela ou uma função, e todos os nomes dela são conhecidos. `2d6+3` é fórmula. `Espada`, `ataque` e `2d6 goblins` não são.
4. **Qualquer outra coisa é texto.** Vale sozinha, em `repeat` e em fórmula salva usada sozinha. Numa conta, num grupo, em `max` ou em `min`, dá `notNumber`.

- **Uma fórmula narrativa** só vale no código inline inteiro (`` `dice: 2g1y` ``). Solta na célula, `2g1y` é texto.
- **O avaliador não importa um parser.** A fachada lhe entrega uma função que lê o texto da célula como fórmula do Roll20, ou devolve `null`.
- **Links e nomes dentro da célula** partem da nota da rolagem, e não da nota da tabela. `[[#Seção]]` numa célula procura na nota da rolagem.
- Para usar uma fórmula salva na célula, escreva `` `dice: ataque` ``.
- **Uma fórmula na célula** se comporta como uma fórmula salva: os dados dela entram na fórmula, ela conta no limite de profundidade, e aparece entre parênteses se for uma conta.
- **Detalhamento:** o `[[...]]` é trocado pelo número, pelo detalhamento da fórmula ou pelo texto.
- **O sorteio da linha** usa a mesma regra de hoje (dado no primeiro título, ou todas as linhas com a mesma chance) e conta como um dado.
- **`|avg`** dá o erro `averageTable`.

### A nota precisa ser lida antes

O avaliador é síncrono, e ler uma nota não é. O pacote não sabe o que é uma nota. Ele recebe tabelas prontas:

```ts
interface RollRequest {
  // ...
  /** A tabela de um `[[...]]`. undefined: ainda não foi carregada. Ausente: não há tabelas aqui. */
  table?: (target: string) => TableSource | { error: string } | undefined;
}
interface TableSource {
  /** Sorteia uma linha, com um único uso de `random`, e devolve a célula. `column` é null sem número. */
  pick(random: () => number, column: number | null): TableCell | { error: string };
}
/** `formula` quando a célula inteira é um código inline de rolagem. */
interface TableCell { text: string; formula?: { formula: string; engine: Engine } }
```

Quando `table` devolve `undefined`, `roll` falha com `tableNotLoaded { target }`. O plugin carrega a tabela e **repete a rolagem com os mesmos sorteios**:

1. Um gravador embrulha o `random`: guarda cada número sorteado e, na repetição, devolve os mesmos desde o começo.
2. Assim, uma célula que leva a outra tabela não vicia o resultado. Se cada tentativa sorteasse de novo, as linhas que precisam de outra tabela sairiam menos.
3. Depois de 20 tabelas diferentes numa rolagem, `tooManyTables`. A contagem é do plugin, e a mensagem também.

**Uma fórmula sem tabela continua síncrona.** Só quando aparece `tableNotLoaded` a rolagem vira uma `Promise`.

### No plugin

- **`src/tables.ts`** (novo): o gravador, a repetição, o carregador e a regra de qual resultado vale quando vários estão a caminho, com as funções puras de `src/table.ts`. Nada disso importa o Obsidian, e por isso tem testes. `main.ts` só desenha. Não há cache entre rolagens: `cachedRead` já é rápido, e assim uma tabela editada vale na hora.
- **De onde parte o link:** da nota da rolagem. Na janela e no painel do histórico, da nota ativa. Ao rolar de novo uma entrada, da nota dela.
- **O `|` dentro de `[[...]]`** não separa flags. `parseInline`, `splitFormula` e `importedFormulas` passam a usar uma função só para separar.
- **`parseInline`** deixa de recusar todo `[[`. Continua devolvendo `null`, porque são do Dice Roller ou da tabela sozinha: só um `[[...]]` e mais nada, com ou sem flags e também em `dice-mod:`; `3d[[Nota]]` (`^\d*d\[\[[^\]]*\]\]$`); e qualquer flag desconhecida. A regra que recusa `#palavra`, `](` e `dv(` passa a ignorar o que está dentro de `[[...]]`: sem isso, `[[#Encontros]]+1` seria recusada.
- **Enquanto a nota carrega,** o resultado mostra `…`. A mesma rolagem aberta em dois painéis usa a mesma `Promise`, para não dar dois resultados.
- **O texto** é desenhado com `MarkdownRenderer`, como a tabela sozinha (D7). Vale para todo resultado de texto. A fórmula e o detalhamento de `|form` continuam como texto puro.
- **Em `dice-mod:`**, só o resultado em texto é escrito sem escapar `*`, `[` e `]`, para os links continuarem funcionando. A fórmula e o detalhamento continuam escapados, e o `|`, sempre.
- **O componente dono** do Markdown é descarregado junto com o que o desenhou: no modo de leitura, um `MarkdownRenderChild` passado a `ctx.addChild`; no Live Preview, o do widget; na janela, um `Component` descarregado ao fechar e a cada rolagem nova.
- **Na janela,** "Rolar", Enter, as fórmulas recentes e "Inserir resultado" esperam a rolagem terminar. Enquanto ela não termina, uma rolagem nova substitui a anterior.
- **`dice-mod` para a nota inteira:** se a nota mudou enquanto as tabelas carregavam, nada é escrito, e aparece o aviso que já existe.

| Chave | en | pt-BR |
| --- | --- | --- |
| `error.tableShape` | "[[{target}]]" is not a table: write [[Note#Heading]] or [[Note#Heading\|2]], with the number of the column. | "[[{target}]]" não é uma tabela: escreva [[Nota#Seção]] ou [[Nota#Seção\|2]], com o número da coluna. |
| `error.noTables` | Tables cannot be used here. | Não é possível usar tabelas aqui. |
| `error.tableNotLoaded` | The table "{target}" is not loaded. | A tabela "{target}" não foi carregada. |
| `error.tooManyTables` | That is more than {max} tables in one roll. | São mais de {max} tabelas numa rolagem. |
| `error.tableCell` | Table "{target}": {message} | Tabela "{target}": {message} |
| `error.averageTable` | The average is not available with a table. | A média não está disponível com uma tabela. |

Os erros de nota, seção, linha e coluna que não existem continuam sendo as mensagens `table.*` do plugin, e chegam ao pacote como texto.

---

## Ponto 7: botões de dado do histórico

Os botões d4 a d100 do painel do histórico rolam na hora. Passam a fazer o mesmo que os da janela "Rolar dados": acrescentam o dado à fórmula do campo, com `dieButton`, e o campo recebe o foco. Para rolar, Enter ou o botão "Rolar". O botão da lixeira continua limpando o histórico.

A dica do botão muda de "Rolar 1d6" para "Acrescentar 1d6". A chave `dialog.rollDie` vira `dialog.addDie`.

---

## Fica para depois

- **A versão nova do plugin**, o **repositório dos motores**, o nome definitivo e a publicação no npm (M4, M13, M19).
- **Funções e modificadores do usuário em JavaScript**, dentro do plugin. Os registros já existem. Faltam a origem, a segurança, o travamento e a carga no celular. A análise está em `git show e86146d:docs/plans/engine.md`, na seção "Extensibilidade por funções".
- **Funções no motor Dice Roller** (M2, M14). Com o avaliador único, basta o parser dele aceitar `nome(...)`. Nenhuma fórmula atual muda: um nome seguido de `(` é sempre erro nele.
- **Média real na contagem de sucessos:** hoje `5d10>7|avg` é erro.
- **Comparar o total e mostrar um texto**, como "sucesso" ou "falha".
- **Textos entre aspas** nos argumentos, já reservados na gramática.
- **Dado dentro de um texto de tabela** (`2d6 goblins` mostrar `7 goblins`).
- **Símbolos narrativos com fonte própria**, em vez de palavras.
- **O comando de verificação** continua listando as fórmulas já escritas para o Roll20, como `1d6!`. Para tirá-las da lista, use o marcador.
