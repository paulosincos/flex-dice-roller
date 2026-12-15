# Plano: evolução do motor de rolagem

Status: **pronto para implementar**. Nenhum código foi alterado ainda.

| Documento | Para quê |
| --- | --- |
| este | direção, desenho e decisões: o porquê |
| [engine-tasks.md](engine-tasks.md) | as tarefas, em ordem, com arquivos e critério de aceite. **Quem implementa começa por aqui.** |
| [../syntax.md](../syntax.md) | a sintaxe e o comportamento do motor novo |
| [engine-cases.json](engine-cases.json) | casos de teste: fórmula, dados sorteados e resultado esperado |
| [engine-parity-roll20.json](engine-parity-roll20.json) | paridade com o Roll20: exemplos da referência, rolagens reais, extensões e recusas |
| [engine-parity-legacy.json](engine-parity-legacy.json) | paridade do legado: o que o motor atual devolve, para conferir que ele não mudou |

## Direção

- **Motores internos, nossos.** Não há dependência de motores de terceiros nem registro de motores.
- **O motor atual será melhorado para cobrir as lacunas** de notação e de tipos de resultado. Isso pode significar **trocar o parser inteiro** e adotar uma sintaxe nova.
- **A nova sintaxe é a do Roll20** (D5), a notação estendida mais difundida, com **100% de paridade** (D24). O que é nosso só estende: nunca muda o sentido de uma fórmula que funciona lá.
- **O motor novo é extensível por funções** (ver [Extensibilidade por funções](#extensibilidade-por-funções)). As internas entram já; as externas, escritas pelo usuário em JavaScript, ficam só preparadas.
- **Dois motores, escolhidos de forma explícita** (D10, D12):
  - o **novo motor**, baseado no Roll20;
  - o **motor legado**, que é o antigo, congelado.

  O usuário não escolhe um motor nas configurações. Existe só a opção **"Modo legado"** (retrocompatibilidade com o Dice Roller), **desligada** por padrão. Com ela desligada, as fórmulas vão para o novo motor; com ela ligada, vão para o legado. Uma fórmula pode forçar o motor com uma flag: `|legacy` usa o legado e `|nolegacy` usa o novo (D13). Não há decisão automática: nada de fallback quando o parse falha.
- **Compatibilidade não é obrigatória.** Expressões das notas e fórmulas salvas podem precisar de ajuste quando a sintaxe mudar. Recursos removidos geram erro claro. As poucas fórmulas que continuam válidas e mudam de significado são listadas por um comando (D9). Não há versão publicada deste plugin, então não há dados dele para migrar, só notas e fórmulas do Dice Roller e do Dice Rolls.

Histórico: versões anteriores deste plano previam um motor substituível pelo usuário e avaliavam o `@3d-dice/dice-roller-parser`. Essa abordagem foi abandonada em 14/12/2026. A avaliação da biblioteca está no [Anexo](#anexo-referências-de-notação), como referência de notação.

## Princípios

1. **Fronteira interna estável.** O plugin (UI, notas, histórico, configurações) fala com o motor por uma fachada pequena: validar e rolar. Assim o parser pode ser trocado inteiro sem mexer em `main.ts`, e os testes de comportamento continuam valendo.
2. **O plugin cuida do Markdown e da exibição; o motor cuida da notação.** O plugin lê o código inline (`dice:`, `dice-mod:` e as flags depois de `|`), limpa os escapes do Markdown, exibe o resultado e guarda o histórico. O motor valida e rola a expressão.
3. **`|` pertence ao plugin.** Ele separa a fórmula das flags, então a notação do motor nunca pode usá-lo.
4. **Resultados não são só números.** O motor pode devolver número, texto, contagem de símbolos ou coleção de resultados (ver [Modelo de resultado](#modelo-de-resultado)).
5. **Erros claros e traduzidos.** Uma expressão inválida ou um recurso que deixou de existir sempre gera uma mensagem legível, nos 9 idiomas, apontando a posição quando possível. Há uma exceção, que já existe hoje: um código com flag desconhecida (`dice: 1d6|legcy`) continua aparecendo como código comum, porque pode ser de outro plugin.
6. **Paridade com o Roll20.** Uma fórmula documentada pelo Roll20 dá o mesmo resultado aqui. Uma escrita que o Roll20 entende nunca dá um valor diferente: ou dá o mesmo, ou dá erro claro, e os poucos erros estão listados. Extensões só usam escritas que o Roll20 não entende. A regra completa está em [Paridade com o Roll20](../syntax.md#paridade-com-o-roll20).

## Etapas

| Etapa | Conteúdo | Muda a sintaxe? |
| --- | --- | --- |
| 0 | Corrigir o escape do Markdown (`\|` em tabelas) | Não |
| 1 | Fachada do motor e modelo de resultado não numérico | Não |
| 2 | Levantar as lacunas e especificar a nova sintaxe ([../syntax.md](../syntax.md)). **Concluída.** | Só no papel |
| 3 | Novo parser e avaliador, conforme a especificação, com registro de funções | **Sim** |
| 4 | Documentação, migração das notas e validação no vault | — |

Cada etapa termina com `npm run build`, `npm test` e `npm run lint` verdes e vira um ou mais commits.

---

## Etapa 0: corrigir o escape do Markdown

### O bug

Numa tabela Markdown, o `|` separa colunas. Para usar `|` dentro de uma célula, inclusive dentro de um código inline, o GFM exige escrever `\|`. O editor de tabelas do Obsidian insere `\|` automaticamente. O plugin não remove essa barra, então ela chega ao motor como parte da expressão.

Reproduzido em 14/12/2026:

```markdown
| Arma | Dano |
| --- | --- |
| Colt | `dice: 2d6+1\|form` |
```

- `findInlineCode` devolve o conteúdo `dice: 2d6+1\|form`.
- `parseInline` separa as flags em `|` e fica com a fórmula `2d6+1\` e a flag `form`.
- O motor recebe `2d6+1\` e falha com `Unexpected "\" at position 6`.

Isso acontece nos dois modos: o usuário confirmou que, no modo leitura, o Obsidian também **não** remove a barra. Hoje não há forma de usar uma flag numa rolagem dentro de uma tabela.

### Correção

O problema está na fronteira entre o Markdown e o plugin (princípio 2), então a correção fica em `src/inline.ts`, antes de separar as flags e antes de qualquer coisa chegar ao motor.

- Nova função pura `unescapeCode(content: string): string`, que troca `\|` por `|`.
- Ela é aplicada **uma vez, no ponto em que o conteúdo do código é lido**, nos dois caminhos:
  - **editor:** em `findInlineCode`, no campo `content` do `CodeSpan`. `from`/`to` continuam no texto bruto, então o `dice-mod:` substitui o trecho certo da nota;
  - **modo leitura:** no `code.textContent` (`main.ts`, `processReading`).
- Aplicar nos dois caminhos mantém iguais, entre o editor e o modo leitura:
  - as chaves do cache (`rollKey`);
  - a contagem de rolagens idênticas (`occurrence`);
  - a busca do `dice-mod:` na hora de escrever (`main.ts`, linhas 539 e 659).
- `parseTableRoll` recebe o mesmo conteúdo limpo. Com isso, `[[Monstros\|apelido]]\|2` passa a funcionar dentro de células, coerente com `splitRow` em `src/table.ts`, que já trata `\|` dessa forma.

**Escopo:** dentro de um código inline o Markdown não processa escapes: `\*` e `\\` continuam literais. Só o `\|` de tabela é especial (regra do GFM), então só ele é removido. Isso vale em qualquer código inline, dentro ou fora de tabela (decisão D1).

### Saída do `dice-mod:`

Um `dice-mod:` numa célula substitui o código pelo resultado, e um `|` no texto escrito quebra a tabela. Isso já acontece hoje: o detalhamento dos dados percentuais usa `|` (`2d66%` vira `[1,3 | 6,2]`), e "Escapar Markdown" só escapa `*`, `[` e `]`.

Correção: `modReplacement` passa a escapar `|` como `\|` **sempre**, mesmo com `escapeMod` desligado. Fora de tabela, `\|` aparece como `|`, então o escape nunca atrapalha.

### Efeitos verificados

Não há conflitos:

- códigos com `\|` hoje sempre falham, então não há resultado salvo nem comportamento a preservar;
- o código exibido na nota não muda;
- códigos que não são rolagem continuam sendo ignorados.

Fora do escopo: um código inline que atravessa linhas dentro de um blockquote ou callout recebe o `> ` da linha seguinte no conteúdo. O problema já existe e não tem relação com escapes.

### Testes

Em `tests/inline.test.ts`:

- o caso da tabela: fórmula `2d6+1`, flag `form`;
- `\|` dentro de `|text(...)`;
- `\|` fora de tabela;
- `\\` e `\*` preservados;
- `findInlineCode`: `from`/`to` continuam no texto bruto, e só o `content` vem limpo;
- `parseTableRoll` com `[[Nota\|apelido]]\|2`;
- `modReplacement` escapa `|` com `escape` ligado e desligado.

Validação manual: a mesma tabela em Live Preview e no modo leitura, com e sem flag, e um `dice-mod:` numa célula, incluindo `2d66%`.

---

## Etapa 1: fachada do motor e modelo de resultado

Objetivo: preparar o terreno para a troca do parser **sem mudar o comportamento**.

### Fachada

```
src/format.ts             formatTotal, formatNumber, valueText, Rounding   (exibição; fora do motor)
src/dice/index.ts         a fachada: check, roll e os tipos públicos (Outcome, ResultValue, RollRequest)
src/dice/legacy/notation.ts   ← src/notation.ts (git mv; vira o motor legado)
src/dice/legacy/roll.ts       ← src/roll.ts     (git mv; vira o motor legado)
```

Até a etapa 3, o motor antigo é o único e atende todas as fórmulas. Depois dela, a fachada recebe o motor já escolhido pelo plugin (D10, D12): a flag da fórmula ou, sem flag, o que o "Modo legado" indicar. Não existe fallback.

```ts
export interface RollRequest {
  average?: boolean;                                         // |avg
  resolve?: (name: string) => number | string | undefined;   // fórmulas salvas e campos da nota
  random?: () => number;                                     // testes
  defaultFaces?: number;                                     // configuração atual (sai na etapa 3, D7)
}

/**
 * Valida sem rolar. O erro já vem traduzido.
 * `end` é onde a fórmula acaba e o texto livre começa; no legado, o tamanho do texto.
 */
export function check(formula: string, request?: RollRequest): { ok: true; end: number } | { error: string };
export function roll(formula: string, request?: RollRequest): { outcome: Outcome } | { error: string };
```

- `main.ts`, `src/inline.ts` e os testes de exibição importam só de `src/dice/index.ts` e `src/format.ts`.
- Um **teste de fronteira** falha se algum arquivo fora de `src/dice/` importar os módulos internos do motor.
- O motor não recebe o texto das flags. A única flag que ele conhece é `|avg`, como campo do `RollRequest`.

### Modelo de resultado

```ts
/** Destaque visual: is-max, is-min ou os dois ao mesmo tempo (is-mixed, só a partir da etapa 3, D20). */
export type Highlight = 'max' | 'min' | 'mixed' | null;

/** O valor de um resultado isolado. */
export type ItemValue =
  /** Total numérico: "2d6+3" → 10. */
  | { kind: 'number'; value: number }
  /** Texto pronto, de templates ou oráculos: "Sim, mas...". */
  | { kind: 'text'; text: string }
  /** Contagem de símbolos, de dados narrativos: 2 Sucessos, 1 Ameaça (rótulos traduzidos). */
  | { kind: 'tally'; items: { label: string; count: number }[] };

export type ResultValue =
  | ItemValue
  /** Vários resultados independentes: seis atributos, vários ataques. Sempre dois ou mais. */
  | { kind: 'list'; items: ResultItem[] };

export interface ResultItem {
  label?: string;
  value: ItemValue;        // sem listas aninhadas (D4)
  highlight: Highlight;
}

export interface Outcome {
  value: ResultValue;
  breakdown: string;      // "[3, 5d] + 2"; pode ser '' quando não há detalhamento
  highlight: Highlight;   // substitui allMax/allMin
  notes: string[];        // ex.: pontos de façanha
  average: boolean;
}
```

Nesta etapa o motor atual só devolve `number`, mas a exibição inteira já passa a tratar os quatro tipos.

### Exibição

Uma função pura, `valueText(outcome, { rounding, signed })` em `src/format.ts`, monta o texto. `totalText`, em `src/inline.ts`, continua existindo: resolve as flags da rolagem e chama `valueText`. Ela recebe o `Outcome` porque a média é arredondada para baixo, como hoje. O texto é usado no resultado inline, no tooltip, no diálogo, em "Inserir resultado", no `dice-mod:` e no histórico.

| `kind` | Texto exibido | Destaque | Exemplo |
| --- | --- | --- | --- |
| `number` | `formatTotal` com arredondamento e sinal | `Outcome.highlight` | `10`, `+3`, `2.5` |
| `text` | o texto como veio, sem Markdown (D3) | `Outcome.highlight` | `Sim, mas a um custo` |
| `tally` | `<count> <label>`, separados por vírgula | `Outcome.highlight` | `2 Sucessos, 1 Ameaça` |
| `list` | `<label>: <valor>` (ou só `<valor>`), separados por vírgula | por item e no resultado inteiro | `FOR: 14, DES: 9, CON: 17` |

- **Inline:** numa `list`, cada item vira um `span` próprio (`flex-dice-roller-item` em `styles.css`), com o seu `is-max`/`is-min`. As notas (` - Falha crítica`) vêm depois do último item, como em `resultText`.
- **`breakdown` vazio:** o tooltip e o `|form` mostram só a fórmula e o valor.
- **Histórico e `dice-mod:`:** gravam o texto de `valueText`. `HistoryEntry.total` já é uma string, então o formato salvo não muda.

### Flags do código inline

As flags são lidas pelo plugin (`parseInline`). O motor só recebe o pedido de média.

| Flag | Quem executa |
| --- | --- |
| `\|form` / `\|noform`, `\|dice` / `\|nodice`, `\|none`, `\|text(...)`, `\|paren` / `\|noparen` | Plugin (exibição) |
| `\|round` / `\|ceil` / `\|floor` / `\|noround`, `\|signed` / `\|nosigned` | Plugin, só nos valores `number` (inclusive dentro de `list`). Nos outros tipos são ignoradas (D2). |
| `\|render` / `\|norender` | Plugin (ignoradas, por compatibilidade) |
| `\|avg` | Plugin lê, motor calcula (`RollRequest.average`). Vale para números e listas; com contagem de sucessos, o motor novo dá erro (D21). |
| `\|legacy` / `\|nolegacy` | Plugin lê e escolhe o motor (`RollRequest.engine`). Sem flag, vale o "Modo legado" das configurações. Existem a partir da etapa 3 (D12). |

Uma flag nova é sempre lida pelo plugin. Se depender da notação, chega ao motor como um campo do `RollRequest`.

### Testes

- `tests/notation.test.ts` e `tests/roll.test.ts`: só mudam os caminhos de import. `formatTotal` e `formatNumber` passam a vir de `src/format.ts`.
- `tests/inline.test.ts` monta os resultados com `rollFormula`, do motor antigo. Passa a usar `roll`, da fachada.
- **Novo `tests/format.test.ts`:**
  - `valueText` nos quatro tipos, com e sem arredondamento e sinal;
  - `list` com e sem rótulos;
  - `breakdown` vazio.

  Os tipos não numéricos são testados com `Outcome` construído à mão.
- **Teste de fronteira**, descrito na seção [Fachada](#fachada).

Aproveitar a etapa para traduzir os textos que hoje estão fixos em inglês: três mensagens de erro em `src/notation.ts`, o prefixo `average:` do histórico e a validação de `defaultFaces` em `main.ts` (esta última só se a configuração ainda existir).

---

## Etapa 2: lacunas e especificação da nova sintaxe

**Concluída.** A especificação está em [../syntax.md](../syntax.md), e os exemplos com resultado esperado, em [engine-cases.json](engine-cases.json). Esta seção guarda o levantamento que levou a ela.

### O que o motor faz hoje

Notação herdada do Dice Roller, em `src/notation.ts` e `src/roll.ts`:

- **Dados:** `XdY`, `d%`, `dF`, `dS` (stunt do Fantasy AGE), `XdNN%` (d66), faces customizadas `d[1,3,5]` e `d[3-5]`, quantidade calculada `(1d4)d6`.
- **Modificadores:**
  - `kh`/`kl`/`dh`/`dl`;
  - explosão `!` e composta `!!`, que explodem **uma vez** e só repetem com `!i` (até 100) ou `!N`;
  - rerrolagem `r`, `rN` e `ri`;
  - ordenação `s`, `sa` e `sd`;
  - únicos `u`.
- **Condições:** `= != < > <= >=` e `-=` (sucesso negativo), com alvo fixo ou rolado (`>1d6`). Elas contam sucessos por dado.
- **Aritmética:** `+ - * / ^` e parênteses.
- **Nomes:** fórmulas salvas e campos numéricos da nota.
- **Resultado:** sempre um número, com breakdown, destaque `allMax`/`allMin` e notas (pontos de façanha).

### Lacunas e cobertura pelo Roll20

Verificado em 14/12/2026 na [referência de dados do Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference) (página de 13/08/2026).

As lacunas são o que o **motor atual não tem**. A maioria vem pronta ao seguir o Roll20:

| # | Lacuna | Motor atual | Roll20 |
| --- | --- | --- | --- |
| L1 | Grupos com keep/drop entre termos diferentes | Não | **Sim**: `{1d8!, 1d6!}kh1`. A referência cita o Savage Worlds como exemplo. Com vírgula, keep/drop atua sobre o total de cada subexpressão; sem vírgula (`{4d6+3d8}k4`), atua sobre os dados. |
| L2 | Explosão sem limite | Só com `!i` (até 100) | **Sim**: `!` explode sem limite, com alvo opcional (`!>5`) |
| L3 | Explosão penetrante | Não | **Sim**: `!p` |
| L4 | Críticos configuráveis | Não (só máximo/mínimo automáticos) | **Sim**: `cs>19`, `cf<3`, `cs20cs10`. Só afetam a exibição. |
| L5 | Falha crítica de Savage Worlds (mais da metade dos dados de traço em 1 e o Wild Die em 1; o dado de Convicção não conta) | Não | Não. Vira a função `wild`. |
| L6 | Falhas junto com sucessos | Parcial (`-=`, sucesso negativo por face) | **Sim**: `3d6>3f1`. Cada falha subtrai um sucesso. |
| L7 | Funções matemáticas | Não | **Parcial**: `floor`, `ceil`, `round`, `abs`. Não tem `min`/`max`. |
| L8 | Módulo | Não | **Sim**: `%` |
| L9 | Vários resultados numa rolagem (atributos, Cadência de Tiro) | Não | Não. Vira as [listas](../syntax.md#listas-de-resultados), com `each` e `repeat`. |
| L10 | Rótulos | Não | **Sim**: `2d20+5[Fogo] + 3d6+5[Gelo]` |
| L11 | Comparação no total | Não | Parcial: `{1d20+5}>15` conta 1 ou 0 sucessos, sem mostrar texto. O texto pode virar função depois. |
| L12 | Dados narrativos | Não | Não. Pode virar função, mas depende dos argumentos entre aspas, porque `2g1y` não cabe na gramática. |
| L13 | Templates/oráculos | **Coberta pelo plugin**: `dice: [[Nota#Oráculo]]` sorteia uma linha de tabela, com faixas por dado | Não (os "roll templates" do Roll20 são formatação de chat, outra coisa) |
| L14 | Erros com posição | Parcial (posição só para caractere inesperado) | Não se aplica (é qualidade de implementação) |

Seguindo o Roll20, o motor novo ganha L1–L4, L6, L8, L10 e a maior parte de L7. As **extensões nossas** são funções, sem mexer na gramática: L5, L9 e `min`/`max` entram agora; L11 (com resultado em texto) e L12 ficam para depois. L13 já é atendida pelas rolagens de tabela. Só falta usá-la dentro de uma expressão, o que fica para depois. Também entram do Roll20, mesmo sem estarem na lista: rerrolar até sair do alvo `r`, rerrolar uma vez `ro`, explosão composta `!!`, contagem de iguais `m`/`mt`, ordenação `s`/`sa`/`sd`, potência `**` e quantidade ou faces calculadas `(N+Y)dX`/`Nd(X+Y)`.

Fora do escopo, porque são recursos da mesa virtual do Roll20, não da notação: rolagem secreta (`/gmroll`), rolagens inline aninhadas `[[...]]`, consultas `?{...}`, atributos `@{...}`, macros `#...`, opções `&{...}` e roll templates.

### O que o motor atual tem e o Roll20 não

| Recurso atual | Exemplo | No motor novo |
| --- | --- | --- |
| Nomes: fórmulas salvas e campos da nota | `ataque + dex` | **Manter.** É um recurso do plugin (D6, D14). |
| `d%` | `1d%` | **Manter** como sinônimo de `1d100`. Depois do `d`, o `%` não se confunde com o módulo. |
| `>=` e `<=` | `3d6>=3` | **Manter** como sinônimos de `>` e `<`, que no Roll20 já são inclusivos. O resultado é o mesmo nos dois motores. |
| Sucesso negativo | `5d10>7-=1` | Coberto pelas falhas do Roll20: `5d10>7f1` |
| Alvo rolado | `5d6>1d6` | Entre parênteses: `5d6>(1d6)`. Sem eles, o Roll20 lê "1 ou mais, descarte 6". |
| Dados de dígitos (d66) | `1d66%` | Coberto pela aritmética: `10*1d6+1d6` |
| Faixa customizada | `1d[3-5]` | Coberta pela aritmética: `1d3+2` |
| Potência com `^` | `2^3` | Coberta por `**`. O erro sugere a troca. |
| Faces em lista | `1d[1,3,5]` | Só no legado. Pode virar função. |
| Dados únicos | `4d6u` | Só no legado. Pode virar função. |
| Stunt do Fantasy AGE | `1dS` | Só no legado. Pode virar função: o contrato aceita notas. |
| Contagem de explosões e rerrolagens | `1d6!3`, `2d8r2` | Só no legado. `ro` cobre a rerrolagem única. |
| Condição "diferente de" | `3d6=!1` | Só no legado |
| Dado sem faces | `3d` | Só no legado (D7) |

Tudo isso continua disponível pelo motor legado (`|legacy` ou "Modo legado", D10). A última coluna é o que foi adotado (D6).

### Mesma escrita, significado diferente

Estes são os casos mais perigosos: a expressão é válida nos dois motores, rola sem erro e dá um resultado diferente.

| Expressão | Motor atual | Roll20 |
| --- | --- | --- |
| `1d6!` | explode **uma vez** | explode **sem limite** |
| `1d6!3` | explode **até 3 vezes** no máximo | explode **quando tirar 3** |
| `2d6!!` | composta, uma vez | composta, sem limite |
| `2d6!!3` | composta, até 3 vezes | composta, quando tirar 3 |
| `2d8r` | rerrola **uma vez** | rerrola **até sair do alvo** (`ro` rerrola uma vez) |
| `2d8r2` | rerrola até 2 vezes | rerrola **quando tirar 2** |
| `3d6>3` | sucesso com **mais que** 3 | sucesso com **3 ou mais** (`>` é ≥, `<` é ≤) |
| `1d6!>5` | explode só no 6 | explode no **5 e no 6** |
| `1d20r<2` | rerrola só o 1, uma vez | rerrola o **1 e o 2**, até sair do alvo |
| `(5/2)d6` | corta a quantidade: 2 dados | arredonda: 3 dados |
| `(1-3)d6` | rola 2 dados e subtrai | nenhum dado, soma 0 |
| `3d6>1d6` | alvo rolado | sucesso com **1 ou mais**, e **descarta 6** dados |
| `4d6dl1kh2` | aplica na ordem escrita | mantém antes de descartar |
| `2d6 r`, `3d6 u` | modificador depois de um espaço | texto livre, sem efeito |

O caso inverso também existe: uma fórmula **nova** lida pelo legado. O motor antigo ignora as chaves, então em `{4d6+3d8}k4` o `k4` vale só para os d8, e `{5d6!!}>8` vira uma condição de explosão, sem erro nenhum. Quem liga o "Modo legado" precisa marcar com `|nolegacy` as fórmulas novas.

Consequências:

- Isso confirma a decisão de **não ter fallback automático** (D10). Uma nota antiga com `3d6>3` rolaria sem erro no motor novo, mas com outro resultado.
- O **guia de migração** traz esta tabela.
- O comando de revisão do vault (D9) aponta não só as expressões inválidas no motor novo, mas também as que usam estes padrões, para revisão manual. A detecção usa a árvore do parser legado (explosões, rerrolagens, condições `>`/`<`, alvo rolado, quantidade fracionária ou negativa) e o texto livre que o motor novo encontra, e não uma busca por texto. Só entram as fórmulas sem flag.

### Base: notação do Roll20 (D5, decidida)

A nova sintaxe é a da referência do Roll20, com a mesma grafia e o mesmo resultado (D24). O que a referência não explica foi observado na caixa de testes da própria página, em 15/12/2026, e registrado em [engine-parity-roll20.json](engine-parity-roll20.json).

As extensões, as recusas e o motivo de cada uma estão em [Paridade com o Roll20](../syntax.md#paridade-com-o-roll20).

Um problema que já existe e entra na etapa 3: o filtro de dados narrativos (`NARRATIVE`, em `src/inline.ts`) trata nomes como `cab` como código comum, e a rolagem nunca acontece. Um nome de fórmula salva passa a vencer o filtro.

---

## Etapa 3: novo parser e avaliador

Objetivo: implementar a especificação da etapa 2 por trás da fachada da etapa 1.

O novo motor é construído ao lado do antigo. Até a tarefa que liga o "Modo legado", todas as fórmulas continuam no motor antigo, então cada commit deixa o plugin funcionando. A ordem está em [engine-tasks.md](engine-tasks.md).

### Estratégia do parser (D8)

| Opção | Prós | Contras |
| --- | --- | --- |
| (a) Evoluir o parser atual (descida recursiva, 400 linhas) | Mudança incremental; mantém spans e erros traduzidos | A gramática atual mistura modificadores e condições num laço só. Grupos, funções, rótulos e repetição aumentam a complexidade. |
| (b) **Reescrever à mão**, com precedência por operador (Pratt ou descida recursiva, tanto faz), lendo direto os caracteres | Gramática nova e limpa; spans e erros traduzidos sob controle; nenhuma dependência; código simples de estender | Reescrita completa |
| (c) Gerador de parser (`peggy`, só como dependência de desenvolvimento) | A gramática fica declarativa num arquivo `.peggy`; spans via `location()` | Mensagens de erro em inglês, que precisam de tradução; código gerado no bundle; mais uma ferramenta no build |

Recomendação: **(b)**. A sintaxe vai mudar o suficiente para justificar uma reescrita, e um parser escrito à mão mantém a qualidade das mensagens de erro e as posições usadas no detalhamento. Não há lexer separado: em `4d6kh3` ou `1d20cs20cf1`, o que cada letra significa depende de onde ela está, então o parser lê os caracteres com um cursor, como o atual.

### Modo legado

Não há escolha de motor nas configurações. O novo motor é o motor do plugin, e o legado existe só para compatibilidade com o Dice Roller (D10, D12, D13).

- **Configuração "Modo legado"** (toggle, num grupo próprio, "Compatibilidade", porque vale também fora das notas), **desligada** por padrão:
  - desligada: as fórmulas sem flag vão para o novo motor;
  - ligada: as fórmulas sem flag vão para o motor legado.
- **Flags por fórmula**, que vencem a configuração:
  - `|legacy` força o motor legado;
  - `|nolegacy` força o novo motor.

Como toda flag, essas duas são lidas pelo plugin, e o motor nunca recebe o texto delas. A fachada recebe a escolha já resolvida, num campo do pedido: `RollRequest.engine: 'roll20' | 'legacy'`. Esses ids são internos e não aparecem para o usuário.

**Regras:**

- Ordem de escolha do motor:
  1. a flag da fórmula;
  2. a configuração "Modo legado".

  Não existe uma terceira fonte: nada de fallback.
- `|legacy` e `|nolegacy` juntas na mesma fórmula geram erro.
- Uma fórmula que o motor escolhido não consegue ler dá o erro desse motor. A mensagem pode sugerir a flag do outro motor quando o outro conseguir ler a fórmula. Isso só ajuda a corrigir: a fórmula nunca é rolada pelo outro motor sem a flag. Só o motor novo dá essa sugestão, e só quando a fórmula tem dados no legado.

**Ao ligar ou desligar o "Modo legado":**

- A descrição da opção avisa que ela muda como as fórmulas **sem flag** são lidas em todas as notas.
- O cache de resultados das notas é limpo e as notas são redesenhadas. As rolagens visíveis são refeitas com o motor efetivo. Por isso a chave do cache (`rollKey`) não precisa mudar: ela já inclui o código inteiro, com a flag.
- As fórmulas salvas sem flag são revalidadas e marcadas na lista se ficarem inválidas.
- A opção é desenhada nas duas versões da tela (a declarativa, do 1.13+, e a `display()` antiga), com as chaves de i18n novas nos 9 idiomas.

**Onde as flags valem:**

| Lugar | Como |
| --- | --- |
| Código inline (`dice:`, `dice-mod:`) | `parseInline` lê as flags como as outras e grava `InlineRoll.engine` (`null` quando não há flag). |
| Diálogo e campo do histórico | O texto digitado pode terminar em `\|legacy` ou `\|nolegacy`. Qualquer outra flag gera um erro claro, porque as flags de exibição não fazem sentido ali. Os botões de dados (`addDie`) acrescentam o dado **antes** da flag. |
| Fórmulas salvas | Ficam gravadas como foram escritas, com ou sem flag. Sem flag, seguem o "Modo legado" na hora de rolar. A validação na tela de configuração usa o motor efetivo. |
| Importar fórmulas (D11) | Grava cada fórmula importada com `\|legacy`, para que continuem rolando igual mesmo com o "Modo legado" desligado. |
| Histórico | Guarda a fórmula sem flag, como hoje, e o motor num campo novo, `HistoryEntry.engine`. Rerrolar usa esse motor, mesmo depois de mudar o "Modo legado". Uma entrada antiga, sem o campo, é do legado. Entradas do legado aparecem identificadas na lista. Ao copiar a fórmula para o campo de edição ou abrir o diálogo com a última rolagem, a flag aparece só quando for necessária, pela mesma regra de D15. |
| "Inserir rolagem" (diálogo e comando) | Escreve a flag só quando for necessária (D15). Dentro de uma tabela, escreve `\\|`, porque um `\|` puro quebraria a célula (etapa 0). |

**Nomes entre motores (D14):**

- Quem separa a flag de uma fórmula salva é o plugin, como em todo lugar. A partir desta etapa, o `resolve` do `RollRequest` devolve um número, `{ formula, engine }` com o motor efetivo já decidido, ou `{ error }` quando a fórmula salva tem flags inválidas.
- A fachada rola o nome pelo motor dele e entrega o resultado à expressão de fora, que continua no motor dela.
- Um nome do legado chega ao motor novo como um valor sem dados próprios: `wild(nome, 1d6!)` dá `error.needsDice`, porque não há como saber a face natural. O destaque dele entra como o de uma função; sem destaque, valem os outros dados da fórmula.
- No motor novo, o nome vale o que a fórmula salva devolver, de qualquer tipo. Assim, `dice: atributos` pode mostrar a lista de uma fórmula salva com `repeat(...)`. Só há erro quando um resultado não numérico entra numa conta, a mesma regra das funções.
- Dentro de uma fórmula do legado, um nome do motor novo entra só como número, e o detalhamento mostra apenas esse valor. Mostrar mais exigiria mudar o motor congelado.
- As rolagens de uma fórmula, nos dois motores, dividem o mesmo contador de dados e a mesma profundidade de nomes. Sem isso, duas fórmulas que se chamam entre motores nunca parariam. O desenho está em [Ligação entre os motores](#ligação-entre-os-motores).
- `check` não confere se um nome existe, como hoje, porque os campos dependem da nota. O erro aparece na rolagem.

#### Ligação entre os motores

O legado está congelado e não mostra a própria profundidade de nomes. Por isso:

- cada nome do motor novo soma 1 à profundidade, e cada passagem de um motor para o outro também. Quando ela já é 10, usar mais um nome dá `error.selfRef`;
- dentro do legado, os nomes do próprio legado seguem o limite dele, também de 10;
- os dados do legado são contados no `random` que ele recebe, e passar do limite lança `RollError`. `outcome.dice` não serve para isso: deixa de fora as rerrolagens e as explosões compostas.

```ts
/** Criado pela fachada a cada rolagem e passado adiante em toda troca de motor. */
interface Shared {
  rolled: number;
}

/** O que o avaliador novo recebe da fachada. evaluate.ts não importa nada de legacy/. */
interface LegacyBridge {
  /** Rola uma fórmula salva do legado. `depth` já conta este nome. Lança DiceError. */
  roll(name: string, formula: string, depth: number): LegacyValue;
}

interface LegacyValue {
  value: number;
  text: string;                    // o detalhamento dela
  compound: boolean;               // vai entre parênteses, se não estiver sozinha
  highlight: 'max' | 'min' | null;
  notes: string[];
}
```

| Passagem | Como |
| --- | --- |
| novo → legado | A fachada lê com `parseFormula` e rola com `rollNode`. `compound` é verdadeiro quando a raiz da árvore é `binary` ou `negate`. Um `DiceSyntaxError` vira `error.savedFormula`, como numa fórmula salva do motor novo; um `RollError` passa com a mesma mensagem. O item não tem dados e só leva `highlight` quando é `max` ou `min`. As notas se juntam às da rolagem. |
| legado → novo | O `resolve` entregue ao legado devolve o **texto** de uma fórmula do legado, que ele mesmo rola, e o **número** de uma fórmula do motor novo, que a fachada rola ali mesmo. Um erro sai como `RollError`, o único que o legado sabe tratar: `error.savedFormula` se a fórmula não se lê, e a mesma mensagem se ela falha ao rolar. As notas do motor novo se perdem, porque o legado não tem onde guardá-las. |
| `{ error }` do `resolve` | `error.savedFormula` com esse texto, nos dois motores. |

Exemplos, com estas fórmulas salvas: `velho` = `1d6!|legacy`, `soma` = `1d6+1|legacy`, `novo` = `{2d6}kh1|nolegacy`, `lista` = `repeat(2, 1d6)|nolegacy`, `a` = `b|legacy` e `b` = `a|nolegacy`.

| Motor de fora | Fórmula | Dados (d6) | Resultado |
| --- | --- | --- | --- |
| novo | `velho+1` | 6, 4 | 11, `[6!, 4]+1`, sem destaque |
| novo | `soma*2` | 3 | 8, `([3]+1)*2` |
| novo | `soma` | 3 | 4, `[3]+1` |
| novo | `wild(velho, 1d6!)` | 5, 2 | `error.needsDice` |
| legado | `novo+1` | 2, 5 | 6, `5+1` |
| legado | `lista+1` | 2, 5 | `error.notNumber` |
| novo | `a` | nenhum | `error.selfRef` |

### Listas

Regra definida pelo usuário (D22): quando uma função devolve uma lista, ela **segue aberta até o fim da fórmula**, e cada conta vale para cada resultado. Só um agregador posterior reduz ou filtra os resultados.

O Roll20 já tem o agregador, que é o grupo: `{...}kh1`, `{...}>4` e `{...}` sem modificador. Por isso não há `sum`, `highest`, `count` nem `list`. Falta ao Roll20 só o inverso, abrir um grupo em vários resultados, e é isso que `each` faz. As regras completas estão em [Listas de resultados](../syntax.md#listas-de-resultados).

Cadência de Tiro, com o que o Roll20 tem mais uma função:

```
wild(3d8!, 1d6!)+2              três resultados, cada um com +2, e a falha crítica
each({3d8!!+1d6!!}kh3)+2        os mesmos resultados, sem a regra da falha crítica
{wild(3d8!, 1d6!)+2}>4          quantos tiros acertaram
```

### Desenho do avaliador

Tipos internos (`src/dice/evaluate.ts`). Eles não saem do motor.

```ts
interface Die extends RolledDie {
  value: number;         // o contrato só lê; o motor altera
  kept: boolean;
  extra: boolean;        // veio de uma explosão do dado anterior
  marks: string;         // 'r', '!', 'd', '*', '-', 'm', na ordem em que acontecem
  good: boolean;         // sucesso crítico, por cs ou pela maior face
  bad: boolean;          // falha crítica, por cf ou pela menor face
}

interface Evaluated {
  items: RolledItem[];                          // 1 = número comum; 2 ou mais = lista
  /** Como refazer a conta depois que um grupo mexe nos dados. null numa lista. */
  pool: Pool | null;
  /** Elementos mantidos de um grupo, para each(). */
  elements?: RolledItem[];
}
```

```ts
/** O que um grupo compara, mantém e descarta: um dado, ou um grupo interno inteiro. */
interface Unit {
  value: number;         // o valor do dado, ou o total do grupo interno
  kept: boolean;
  dice: Die[];           // um dado, ou todos os do grupo interno
}

interface Pool {
  /** Uma lista por dado escrito ou grupo interno, na ordem em que foram rolados. */
  terms: Unit[][];
  /** Refaz a conta com as peças mantidas. Com `one`, todo termo vale só o valor dessa peça. */
  total(one?: Unit): number;
  /** Para each(): só dados somados, um valor sem dados próprios, ou nenhum dos dois. */
  parts: 'dice' | 'value' | null;
}
```

Como cada nó monta o `pool`:

| Nó | `terms` | `total(one)` | `parts` |
| --- | --- | --- | --- |
| número, campo da nota, fórmula salva do legado, resultado único de função com `evaluate` | nenhum | o valor | `value` |
| grupo | um termo, com **uma peça só**: o grupo inteiro | o valor de `one`; sem `one`, o total do grupo, ou 0 se a peça foi descartada | o do conteúdo, se for uma expressão que só mantém ou descarta; senão `value` |
| dado | um termo, com uma peça por dado | o valor de `one`; sem `one`, a soma, a contagem ou o `mt` dos mantidos | `dice`; `value` numa contagem |
| `a + b` | os de `a` e os de `b` | a conta com os dois totais | `value` se os dois forem; `dice` se os dois forem; senão `null` |
| outra conta | os de `a` e os de `b` | a conta com os dois totais | `value` se os dois forem; senão `null` |
| sinal `-`, função com `map` | os do conteúdo | a função sobre o total do conteúdo | `value` se o conteúdo for; senão `null` |
| parênteses, fórmula salva do motor novo | os do conteúdo | o do conteúdo | o do conteúdo |
| lista | `pool` é `null` | | |

Num grupo de uma expressão com `terms`, manter e descartar atuam nas peças de todos os `terms` juntos, e o valor é `total()`. Descartar uma peça marca todos os dados dela como descartados. Contar exige um só termo, e cada peça mantida `p` é comparada por `total(p)`. **Sem `terms`**, manter e descartar não têm efeito (`{5}d1` é 5), e contar compara o total.

O grupo usa o `pool` do conteúdo para fazer a própria conta e entrega para fora um `pool` novo, com uma peça só. É por isso que `{{1d6+1d8}}kh1` não descarta nada. Há exemplos em [Grupos](../syntax.md#grupos).

Os alvos são rolados uma vez, quando o dado é avaliado. `total` só refaz a conta: não sorteia e não põe marcas.

`parts`, que as funções recebem, sai daí, nesta ordem:

1. com dois ou mais itens, os próprios itens, com o rótulo do argumento, se houver;
2. com `elements`, os elementos;
3. com `pool.parts` igual a `value`, o próprio item, também com o rótulo do argumento;
4. com `pool.parts` igual a `dice`, um item por dado original, junto com os seus extras, que vale a soma dos mantidos. Só fica de fora o que não tem nenhum mantido. Os dados são os `dice` do item, e as partes não levam rótulo;
5. senão, `null`.

**Detalhamento.** Cada avaliação anota trechos `{ start, end, text: () => string }` numa lista, e o texto só é montado no fim, porque um dado pode ser descartado depois por um grupo ou função. Cada `roll()` de um argumento usa a sua própria lista de trechos, e o argumento mostra as rolagens separadas por `; `.

### Extensibilidade por funções

O motor novo é extensível por **funções** chamadas na fórmula, como `max(1d8, 1d6) + 2`. Há dois tipos:

- **internas**, escritas por nós e distribuídas com o plugin;
- **externas**, escritas pelo usuário em JavaScript. **Não serão implementadas agora**, mas o código fica pronto para recebê-las.

As duas usam o mesmo contrato e o mesmo registro. As internas não têm atalho: se uma delas precisar de algo fora do contrato, o contrato é que deve crescer. É isso que garante que ele servirá para as externas.

#### Contrato

```ts
export type RollFunction = ValueFunction | RollingFunction;

/** Uma conta sobre um número, como floor. Vale para cada resultado e continua valendo dentro de um grupo. */
export interface ValueFunction {
  args: { min: 1; max: 1 };
  map(value: number): number;
}

export interface RollingFunction {
  /** Quantidade de argumentos; max null = sem limite. Conferida ao ler a fórmula, sem executar a função. */
  args: { min: number; max: number | null };
  evaluate(args: FunctionArg[], ctx: FunctionContext): number | FunctionResult;
}

/** Um argumento ainda não rolado. */
export interface FunctionArg {
  text: string;                     // o trecho como foi escrito
  label?: string;                   // 2d6[Dano]
  roll(): Rolled;                   // cada chamada é uma rolagem nova
  /** Rola e exige um inteiro na faixa, como o n de repeat(n, x). Os dados dele não entram no resultado. */
  integer(min: number, max: number): number;
}

export interface Rolled {
  items: RolledItem[];              // um ou mais resultados
  /** O argumento aberto em partes, como em each(); null quando não dá para abrir. */
  parts: RolledItem[] | null;
}

export interface RolledItem {
  value: ItemValue;
  dice: readonly RolledDie[];       // os dados que formam este resultado
  label?: string;
  highlight?: Highlight;            // ausente: regra automática; null: sem destaque
}

export interface RolledDie {
  readonly min: number;             // -1 a 1 num dado Fate
  readonly max: number;
  readonly value: number;           // o que conta no total
  readonly natural: number;         // a face depois das rerrolagens e antes de somar explosões
  readonly kept: boolean;
}

export interface FunctionContext {
  readonly average: boolean;        // |avg
  rollDie(faces: number): number;   // RNG injetado; conta no limite
  fail(message: string): never;     // erro legível para o usuário
}

export interface FunctionResult {
  items: RolledItem[];
  notes?: string[];
}
```

Pontos do desenho:

- **Dois formatos.** `map` existe porque o Roll20 aceita `{floor(3d6/2)}>2`, que refaz a conta para cada dado. Com `evaluate`, o motor só vê o resultado pronto.
- **Argumentos sem rolar.** A função decide quando e quantas vezes rolar cada um. Sem isso, `repeat` repetiria o mesmo resultado em vez de rolar de novo.
- **Nada do AST vaza.** A função só vê os tipos acima, então o parser pode mudar sem quebrar funções.
- **`dice` diz o que conta.** A função repassa os objetos que recebeu. Um dado rolado por `roll()` que não voltar em nenhum item é marcado como descartado. Numa parte, `dice[0]` é o dado original, e os outros são os extras da explosão.
- **Devolver só um número** equivale a um item com todos os dados rolados e destaque automático.
- **O detalhamento é do motor.** A função não formata nada.
- **O motor não confia no retorno.** Ele confere se há de 1 a 100 itens, o `kind`, se os números são finitos e se `dice` só tem dados recebidos. Um retorno inválido ou uma Promise dá `error.functionResult`. Uma exceção comum dá `error.functionFailed`, e a nota continua funcionando. `ctx.fail`, os erros dos argumentos e os limites são `DiceError` e passam sem esse prefixo.
- **`integer` com `|avg`** arredonda a média, como `round`.
- **Resultado não numérico em conta, grupo, `max` ou `min`** dá `error.notNumber`.

#### Registro

`createRegistry([[nome, função], ...])` devolve um registro, que a fachada recebe em `RollRequest.functions`. O padrão é o registro das funções internas. Não há estado global, então os testes montam o seu próprio registro.

- `check` acusa função desconhecida e quantidade errada de argumentos, com a posição, **sem executar a função**.
- Duas funções com o mesmo nome geram erro ao montar o registro. Uma função nunca substitui outra sem aviso.
- Nesta etapa o registro não muda depois de criado. Mesmo assim, limpar o cache de resultados e redesenhar as notas fica num ponto único do plugin, usado já pelo "Modo legado" e, no futuro, quando as funções mudarem.

#### Gramática

- Um identificador seguido de `(` é função; sem `(`, é um nome (fórmula salva ou campo da nota). Uma fórmula salva chamada `max` não conflita com `max(...)`.
- `d(2+4)` e `(1d4)d6` continuam sendo dados com faces ou quantidade calculadas. Nomes que o motor lê como dado, como `d`, `dF` e qualquer um que comece com `d` e um dígito (`d6fogo`), não podem ser nomes de função nem de fórmula salva nova.
- Nomes com prefixo (`user.ataque(...)`) já são aceitos pelo parser e reservados para as externas (D17). Por enquanto, dão "função desconhecida".
- Textos entre aspas (`"..."`) ficam reservados para argumentos de texto no futuro. Por enquanto, geram erro claro. Eles não poderão conter `|`, que é do plugin.

#### Funções internas

| Função | Origem |
| --- | --- |
| `floor`, `ceil`, `round`, `abs` | Roll20 (L7) |
| `min`, `max` | extensão nossa (L7) |
| `each`, `repeat` | extensão nossa (L9) |
| `wild` | extensão nossa, Savage Worlds (L5) |

O comportamento de cada uma está em [Funções](../syntax.md#funções). Antes de propor uma função nova, vale conferir se um grupo ou modificador do Roll20 já resolve.

L11 e L12 também cabem como funções no futuro, e os recursos que ficaram só no legado (`u`, `dS`, faces em lista) também. Com isso, a gramática fica restrita à do Roll20 mais nomes e a chamada de função.

Modificadores (`kh`, `!`, `cs`...) e tipos de dado não entram nesse contrato. Eles ficam em tabelas internas, para facilitar a manutenção, mas não são ponto de extensão para o usuário (D19).

#### Preparado agora, implementado depois

| Agora (etapa 3) | Depois (funções externas) |
| --- | --- |
| Contrato, registro injetável, validação do retorno e captura de exceções | Carregar o JavaScript do usuário |
| Prefixo `user.` reservado na gramática | Configuração, com consentimento, e lista de erros de carga |
| Ponto único para limpar o cache e redesenhar as notas | Recarregar quando um arquivo mudar |
| Função de teste que usa só o contrato | Documentação e versão do contrato |

O contrato fica **interno e sem promessa de estabilidade** até as externas existirem. Nenhuma API é exposta nesta etapa.

#### Riscos das funções externas

A implementação futura precisa resolver estes pontos:

- **Segurança.** O JavaScript do usuário roda com o mesmo acesso do plugin, inclusive ao vault inteiro e à rede. Não há isolamento real. Por isso, o recurso vem desligado e pede consentimento **por dispositivo**, guardado fora do `data.json`. Se a permissão sincronizasse com o vault, um vault compartilhado poderia executar código na máquina de outra pessoa.
- **Travamento.** O limite de rolagens só conta o que passa pelo contrato. Um laço infinito no código do usuário trava o Obsidian, e não há como interrompê-lo na mesma thread.
- **Aleatoriedade.** Nada impede o uso direto de `Math.random`. Nesse caso os dados não aparecem no detalhamento nem contam no limite.
- **Celular.** O plugin não é só para desktop (`isDesktopOnly: false`), então o carregamento não pode depender do Node.
- **Ordem de carga.** As notas podem ser desenhadas antes de as funções carregarem. A rolagem mostraria "função desconhecida" e seria refeita depois da carga.
- **Diretório da comunidade.** As regras do Obsidian sobre execução de código precisam ser conferidas antes de publicar.

### Estrutura

```
src/dice/index.ts        fachada: check e roll; escolhe o motor pedido, converte o resultado do legado e liga os dois motores
src/dice/types.ts        tipos públicos: Outcome, ResultValue, RollRequest, Engine...
src/dice/errors.ts       DiceError
src/dice/ast.ts          tipos do AST
src/dice/parser.ts       texto → AST, erros traduzidos com posição
src/dice/evaluate.ts     AST → Outcome; RNG injetado; limite global de dados
src/dice/highlight.ts    regra do destaque
src/dice/review.ts       quais fórmulas revisar (D9); usa as árvores dos dois motores
src/dice/functions/types.ts      contrato: RollFunction, FunctionArg, FunctionContext...
src/dice/functions/registry.ts   createRegistry e o registro padrão
src/dice/functions/math.ts       floor, ceil, round, abs, min, max
src/dice/functions/lists.ts      each, repeat
src/dice/functions/savage.ts     wild
src/dice/legacy/notation.ts, roll.ts   motor antigo, congelado
src/engine.ts            lado do plugin: flags de motor, motor efetivo, separar a flag da fórmula
```

### Garantias

- **Limite global** de dados rolados (`MAX_DICE`) cobrindo quantidade, explosões, rerrolagens e cada `roll()` e `rollDie()` das funções. Nenhuma expressão pode travar a nota. A única exceção futura é o código do usuário (ver [riscos](#riscos-das-funções-externas)).
- **RNG injetado** em todo sorteio, com distribuição verificada por teste (`Math.floor(r * faces) + 1`).
- **Toda entrada inválida gera erro.** O texto livre do Roll20 depois da fórmula é aceito e aparece no detalhamento, mas um texto com cara de notação (`4d6 kh3`) é erro.

### Testes

#### Paridade

Três testes, com os dados já prontos. Nenhum deles acessa a rede.

| Teste | Compara | Dados | Desde |
| --- | --- | --- | --- |
| `tests/parity-legacy.test.ts` | motor legado × motor de antes da mudança de pasta | `engine-parity-legacy.json`: 94 fórmulas, com 3 sementes cada, mais 15 erros | tarefa 1.1, para sempre |
| `tests/parity-roll20.test.ts` | motor novo × Roll20 | `engine-parity-roll20.json`: 82 exemplos da referência e 1.617 rolagens reais, boa parte de fórmulas geradas ao acaso | tarefa 3.2, completo na 3.4 |
| `tests/parity-engines.test.ts` | motor novo × motor legado, com o mesmo sorteio | as fórmulas `same` do arquivo do legado, com 200 sementes | tarefa 3.4 |

- **Roll20.** As rolagens reais foram feitas na caixa de testes da referência, em 15/12/2026. Cada uma tem os dados que o Roll20 sorteou e o total que ele mostrou. O motor novo recebe os mesmos dados e precisa chegar ao mesmo total. O destaque esperado sai das marcas de crítico de cada dado.
- **Extensões sem conflito.** Todos os casos do Roll20 rodam com o registro completo de funções e com fórmulas salvas chamadas `d`, `kh1`, `floor` e `Roll`. Se uma extensão mudar o sentido de algo do Roll20, eles falham. A lista `extensions` guarda o que o Roll20 respondeu a cada escrita nova, e `refused`, o que ele aceita e aqui é erro.
- **Legado.** O arquivo foi gerado pelo motor atual, no commit `9f1cc26`, e é a definição de "congelado". Ele só muda junto com uma correção de bug do legado, aprovada pelo usuário.
- **Entre os motores.** Só o total é comparado. O destaque segue outra regra (D20) e, num empate, muda qual dos dados iguais recebe a marca. O campo `newEngine` de cada fórmula diz o que o comando de revisão (D9) precisa responder: `same`, `changed` ou `invalid`.

O Roll20 pode mudar. A versão da referência e a data das gravações estão no arquivo; uma mudança lá vira uma decisão nossa, não uma quebra de teste.

#### Demais testes

- Testes de especificação a partir de [engine-cases.json](engine-cases.json): cada caso tem fórmula, dados sorteados e resultado esperado. Os valores foram conferidos com um protótipo descartável, que não faz parte do repositório.
- O motor antigo vai para `src/dice/legacy/` (`notation.ts`, `roll.ts`) e fica **congelado**: só recebe correções de bugs, nenhum recurso novo (D10). Os testes dele (`notation.test.ts`, `roll.test.ts`) continuam valendo para o legado. Os casos cuja sintaxe é igual no Roll20 também viram testes do novo motor. As mudanças de sintaxe entram no CHANGELOG.
- Testes da escolha de motor (função pura `effectiveEngine(flag, legacyMode)`):
  - a flag vence o "Modo legado";
  - sem flag, vale o "Modo legado";
  - as duas flags juntas geram erro;
  - uma fórmula que só o outro motor lê dá o erro do motor escolhido (não existe fallback);
  - o histórico grava o motor, e uma entrada antiga sem o campo vale como legado;
  - `addDie` põe o dado antes da flag;
  - a inserção escreve `\|` dentro de tabela e só inclui a flag quando necessário.
- Testes de nomes: lista vinda de fórmula salva, resultado não numérico em conta e os exemplos de [Ligação entre os motores](#ligação-entre-os-motores).
- Destaque e listas: cobertos pelos casos, inclusive a falha crítica com `+2` e com o dado de Convicção.
- Teste de distribuição para `1d6` e `1dF`, com 60.000 rolagens e uma faixa folgada por face.
- Testes de funções, com um registro próprio e uma função de teste que importa só `functions/types.ts`, como faria uma externa:
  - um argumento rolado mais de uma vez dá rolagens independentes;
  - função desconhecida, quantidade errada de argumentos e nome duplicado geram erro;
  - `check` não executa a função;
  - exceção, Promise e retorno inválido viram erro legível;
  - dados de `rollDie` entram no detalhamento e no limite;
  - uma fórmula salva e uma função com o mesmo nome convivem.
- Testes de limite: explosão infinita com RNG viciado, rerrolagem infinita e quantidade enorme.

---

## Etapa 4: documentação, migração e validação

- **README:** seção de sintaxe reescrita a partir de `docs/syntax.md`, com exemplos de Savage Worlds.
- **CHANGELOG:** lista das mudanças de sintaxe, no formato "antes → depois", mais a nota no `dice-mod:` (D26).
- **Guia de migração** (`docs/migration.md`): o que mudou e como reescrever, com a tabela [Mesma escrita, significado diferente](#mesma-escrita-significado-diferente).
- **Comando "Verificar rolagens do vault"** (D9): lista as fórmulas sem flag que são inválidas no motor novo ou que mudam de significado.
- **Validação manual** numa cópia do vault de Deadlands, com o Obsidian fechado durante a instalação. O plugin Dice Rolls, instalado lá hoje, precisa estar **desativado**, porque os dois leem os códigos `dice:`:
  - rolagens inline em parágrafos e tabelas;
  - `dice-mod:`, diálogo, histórico e fórmulas salvas;
  - a nota de teste "Teste - Rolagens Savage Worlds.md", reescrita na sintaxe nova. A atual usa a sintaxe do branch experimental.

---

## Decisões

- **Decididas pelo usuário:** D5, D10, D12, D13, D22 e D24.
- **Adiada:** D18. Nada do que será implementado depende dela.
- **As demais** foram adotadas conforme a recomendação, e as tarefas contam com elas.

| # | Decisão | Opções | Recomendação |
| --- | --- | --- | --- |
| D1 | Onde remover `\|` (etapa 0) | (a) em qualquer código inline; (b) só em linhas de tabela | **(a)**: simples e igual nos dois modos. Fora de tabela, `\|` não tem uso numa rolagem. |
| D2 | Flags numéricas num resultado não numérico | (a) ignorar; (b) erro | **(a)**: são flags de exibição |
| D3 | Texto de templates | (a) texto puro; (b) Markdown | **(a) agora**. (b) pode entrar depois como um novo `kind`. |
| D4 | Listas aninhadas | (a) proibir; (b) permitir | **(a)**: uma lista dentro de outra vira uma lista só. É coerente com D22 e mantém a exibição inline legível. |
| D5 | Base da notação | (a) Dice Roller estendido; (b) estilo Roll20 | **Decidido em 14/12/2026: (b), estilo Roll20.** É a notação estendida mais reconhecida. |
| D6 | O que entra na primeira versão além do Roll20 | extensões L5, L9, L11, L12 e `min`/`max`; recursos que hoje só o motor atual tem | **nomes**, **listas** com `each` e `repeat` (L9), **`wild`** (L5), **`min`/`max`**, **L14**, `d%`, `>=` e `<=`. O que é do Roll20 entra por definição. O restante fica só no legado. |
| D7 | `defaultFaces` / `3d` | (a) manter a configuração, que passa a valer só para o legado; (b) remover a configuração e fixar 100 no legado (o padrão do Dice Roller) | **(b)**: o Roll20 não tem `3d`, e uma configuração que só afeta o legado não compensa. Um valor salvo é ignorado na carga. |
| D8 | Estratégia do parser | (a) evoluir; (b) reescrever à mão; (c) `peggy` | **(b)** |
| D9 | Ajudar a migrar notas | (a) só documentação; (b) também um comando que lista as fórmulas a revisar | **(b)**: as fórmulas que mudam de significado rolam sem erro, então ninguém as encontraria sozinho. Para migrar, dá para acrescentar `\|legacy`, ou ligar o "Modo legado" enquanto as notas são revisadas, marcando com `\|nolegacy` as que já estiverem na sintaxe nova. |
| D10 | Retrocompatibilidade com a notação do Dice Roller | (a) fallback automático, com uma opção liga/desliga; (b) abandonar o motor antigo; (c) manter o motor antigo como legado, escolhido de forma explícita | **Decidido em 14/12/2026: (c).** Não há escolha de motor: só a opção "Modo legado" (desligada por padrão), que decide para onde vão as fórmulas sem flag, mais as flags `\|legacy`/`\|nolegacy` por fórmula. Sem decisão automática, as expressões válidas nos dois motores com significados diferentes (`1d6!`, `2d6!!`) nunca mudam de motor sem aviso. O legado fica congelado. |
| D11 | Importar fórmulas salvas, e a descrição "Reads Dice Roller notes" | (a) remover os dois; (b) manter a importação, gravando as fórmulas já com `\|legacy` | **(b)**, e importar também do plugin **Dice Rolls** (`plugins/dice-rolls/data.json`), que usa a mesma notação e o mesmo formato e é o que está no vault de Deadlands. As fórmulas continuam rolando igual. A descrição muda para algo como "notação do Roll20; notas do Dice Roller pelo motor legado". |
| D12 | Sintaxe da escolha do motor | (a) uma flag do código inline (por exemplo `dice: 1d6!\|legacy`), lida pelo plugin; (b) um prefixo próprio (por exemplo `` `dice-legacy: ...` ``); (c) uma marcação dentro da fórmula | **Decidido em 14/12/2026: (a), flags.** `\|legacy` e `\|nolegacy`, mais o "Modo legado" nas configurações. Valem também no diálogo, nas fórmulas salvas e no histórico (ver [Modo legado](#modo-legado)). |
| D13 | Nomes das flags | `\|legacy` e `\|nolegacy` | **Decidido em 14/12/2026.** Seguem o padrão das flags existentes (`\|form`/`\|noform`, `\|dice`/`\|nodice`) e não citam o nome de outro produto. |
| D14 | Fórmula salva de um motor usada por nome dentro de uma expressão do outro motor | (a) permitir: o nome é rolado pelo seu próprio motor; (b) proibir, com erro | **(a)**. Sem isso, uma fórmula importada (legado) não poderia ser usada numa expressão nova. Um resultado não numérico só gera erro dentro de uma conta ou de uma fórmula do legado. |
| D15 | Quando escrever a flag do motor ao inserir uma rolagem | (a) só se o usuário digitou; (b) sempre; (c) só quando necessário | **(c)**: `\|legacy` em toda fórmula do legado, e `\|nolegacy` só com o "Modo legado" ligado. Com (b), quem nunca usou o Dice Roller teria `\|nolegacy` em todas as rolagens. |
| D16 | Funções síncronas ou assíncronas | (a) só síncronas; (b) também assíncronas | **(a)**: a rolagem inteira é síncrona hoje. Uma função que devolver uma Promise gera erro. Carregar as externas pode ser assíncrono, porque acontece antes da rolagem. |
| D17 | Nome das funções externas na fórmula | (a) prefixo `user.`; (b) sem prefixo | **(a)**: uma função interna nova nunca conflita com uma do usuário nem muda o resultado de notas antigas. |
| D18 | De onde vêm as funções externas | (a) arquivos `.js` numa pasta do vault; (b) API pública para outros plugins e scripts registrarem funções; (c) as duas | **Adiada.** O registro serve para as três, então nada desta etapa depende da resposta. |
| D19 | O que é extensível pelo usuário | (a) só funções; (b) também modificadores e tipos de dado | **(a)**: modificadores do usuário mudariam a gramática e poderiam dar outro sentido a fórmulas existentes. |
| D20 | Destaque com vários dados | (a) só quando todos os dados estão no máximo ou no mínimo, como o motor atual; (b) como no Roll20, basta um dado crítico | **(b), por causa de D24.** `2d6` com um único 6 fica verde, e com 6 e 1, azul. Muda a aparência em relação ao Dice Roller; o legado mantém a regra antiga. |
| D21 | `\|avg` com contagem de sucessos | (a) erro; (b) média da soma, como hoje; (c) calcular a média real | **(a)**: (b) mostra um número enganoso. (c) pode vir depois, sem quebrar nada. |
| D22 | O que acontece com uma lista no meio da fórmula | (a) erro em qualquer conta; (b) segue aberta, e cada conta vale para cada resultado | **Decidido em 15/12/2026: (b).** Só um agregador posterior reduz ou filtra. Os agregadores são os grupos do Roll20, `max` e `min`. |
| D23 | Dado rolado fora da lista, `repeat(3, 1d6)+1d4` | (a) rolado uma vez e somado a todos; (b) rolado de novo para cada resultado | **(a)**: cada dado escrito é rolado uma vez, como no resto da fórmula. Para (b), o dado vai dentro: `repeat(3, 1d6+1d4)`. |
| D24 | Quanto seguir o Roll20 | (a) seguir no geral, com divergências registradas; (b) 100% de paridade, e as extensões só onde ele não entende a escrita | **Decidido em 15/12/2026: (b).** Os testes de paridade usam rolagens reais. As poucas escritas não documentadas que ele aceita e aqui são erro estão em [Paridade com o Roll20](../syntax.md#paridade-com-o-roll20). |
| D25 | Texto livre depois da fórmula | (a) aceitar tudo, como o Roll20; (b) aceitar, com erro quando o texto tem cara de notação; (c) recusar | **(b)**: o recurso documentado funciona, e `4d6 kh3` não vira a soma dos quatro dados sem aviso. Nunca há um valor diferente do Roll20. |
| D26 | Notas ("Falha crítica", pontos de façanha) na saída do `dice-mod:` | (a) deixar de fora, como hoje; (b) escrever no fim, como no resultado inline | **(b)**: o `dice-mod:` apaga a rolagem da nota, então uma falha crítica sumiria sem deixar rastro. Exemplo: `3 - Falha crítica`. |

---

## Anexo: referências de notação

Notações consultadas, não como dependências:

- **Roll20 Dice Reference:** **a base escolhida (D5)**; é a notação mais difundida em mesas online. Conteúdo resumido e verificado em [Lacunas e cobertura pelo Roll20](#lacunas-e-cobertura-pelo-roll20).
- **`@3d-dice/dice-roller-parser`** (avaliado em 13/12/2026): segue a base do Roll20 em gramática PEG. Ela tem grupos `{a, b}kh1`, funções `floor/ceil/round/abs`, `%` e `**`. O resultado é uma árvore com `critical` por dado. Problemas que **não devemos repetir**:
  - a distribuição errada por arredondamento (`1d6` produz 7);
  - texto inválido aceito sem erro como rótulo (aqui, D25 recusa o que parece notação);
  - nenhum limite global de rolagens;
  - nenhuma posição no AST.
- **Dice Roller (Obsidian):** a base atual, que vira o motor legado, escolhido por `|legacy` ou pelo "Modo legado" (D10). Notação de `!`/`!!` com contagem, `u`, `dS`, `XdNN%` e condições `=`/`-=`.
- **Branch `savage-worlds-groups`** do clone do Dice Rolls: uma implementação experimental de grupos `(a, b)kh` e de `cf`/`cfw` sobre o motor atual. Ela serve de referência para L1 e L5, mas não deve ser portada diretamente.
