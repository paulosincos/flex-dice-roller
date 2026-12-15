# Sintaxe do novo motor

Especificação do motor novo, baseada na [Dice Reference do Roll20](https://help.roll20.net/hc/en-us/articles/360037773133-Dice-Reference). Onde o Roll20 define um recurso, a grafia e o significado são os dele. O que é nosso está marcado como **extensão**, e o que foi decidido porque o Roll20 não documenta está em [Diferenças e lacunas do Roll20](#diferenças-e-lacunas-do-roll20).

Os casos de [plans/engine-cases.json](plans/engine-cases.json) são a versão executável deste documento. Se os dois divergirem, pare e pergunte; não escolha um lado.

## Gramática

```
fórmula     := expr FIM
expr        := termo (('+' | '-') termo)*
termo       := unário (('*' | '/' | '%') unário)*
unário      := ('+' | '-') unário | potência
potência    := rotulado ('**' unário)?                  associa à direita; -2**2 = -4
rotulado    := primário rótulo*
rótulo      := '[' texto ']'
primário    := dado | grupo | chamada | nome | número | '(' expr ')'
chamada     := função '(' [arg (',' arg)*] ')'
grupo       := '{' arg (',' arg)* '}' modGrupo*
arg         := expr
dado        := [quantidade] 'd' faces modDado*
quantidade  := inteiro | '(' expr ')'
faces       := inteiro | '%' | 'F' | '(' expr ')'
nome        := [A-Za-z_][A-Za-z0-9_]*
função      := nome ('.' nome)*
número      := dígitos ['.' dígitos] | '.' dígitos

modDado     := '!' [cp] | '!!' [cp] | '!p' [cp]
             | 'r' [cp] | 'ro' [cp]
             | 'cs' cp | 'cf' cp
             | 's' | 'sa' | 'sd'
             | 'm' [inteiro] [cpOp] | 'mt' [inteiro] [cpOp]
             | modGrupo
modGrupo    := ('k' | 'kh' | 'kl' | 'd' | 'dh' | 'dl') [inteiro]
             | cpOp                                     sucesso
             | 'f' cp                                   falha, só junto com sucesso
cp          := [op] alvo
cpOp        := op alvo
op          := '=' | '>' | '<' | '>=' | '<='
alvo        := número | '(' expr ')'
```

Regras de leitura:

- **Espaços** são livres entre os elementos, inclusive antes de um modificador (`2d6 kh1`). Não são aceitos dentro de um dado (`2 d6`), de um número ou de um modificador com o seu argumento.
- **`d` maiúsculo** é aceito no dado (`2D6`). Modificadores, `F` e nomes diferenciam maiúsculas.
- **`d` no início** é dado quando vem seguido de dígito, `%`, `(`, de `F` sem letra, dígito ou `_` depois, ou de nada que forme uma palavra. Caso contrário é nome: `dex` é nome e `d20` é dado. Um `d` sozinho dá `error.missingFaces`.
- **Nome seguido de `(`** é função. Uma fórmula salva chamada `max` convive com `max(...)`.
- **Modificadores** são lidos pelo mais longo primeiro: `!!` e `!p` antes de `!`, `ro` antes de `r`, `mt` antes de `m`, `kh` antes de `k`, `sa`/`sd` antes de `s`.
- **`>` e `<` são inclusivos**, como no Roll20. `>=` e `<=` são sinônimos (**extensão**).
- **Sem operador, o alvo é "igual a":** `!3`, `r1`, `cs20`. Em `m`/`mt`, o número sem operador é a quantidade de iguais.
- **Um alvo não pode ser seguido de `d` mais dígito, `%`, `(` ou `F`** (`5d6>1d6`, `1d6!3d1`): erro `error.rolledTarget`. Escreva o alvo rolado entre parênteses (`5d6>(1d6)`), ou o descarte com letra (`1d6!3dl1`). Sem essa regra, `5d6>1d6` seria lido como "sucesso em 1, descarte 6".
- **Texto livre depois da fórmula** é erro. Use um rótulo.

## Dados

| Escrita | Significado |
| --- | --- |
| `NdX`, `dX` | N dados de X faces; sem N, um dado |
| `Nd%` | o mesmo que `Nd100` (**extensão**) |
| `NdF` | dados Fate: -1, 0 ou 1 |
| `(N+Y)dX`, `Nd(X+Y)` | quantidade e faces calculadas, arredondadas como `round` |

- A quantidade pode ser 0 (soma 0). Negativa é erro. Escrita direto, precisa ser inteira: `1.5d6` é erro.
- As faces precisam ser 1 ou mais.

## Modificadores de dado

A ordem de aplicação é fixa, **não importa a ordem em que foram escritos**:

1. **Cada face sorteada** passa pelas rerrolagens, inclusive as que vêm de explosão.
2. **Explosão**, decidida pela face natural (depois das rerrolagens).
3. **`cs`/`cf`**, pelo valor final do dado.
4. **Manter e descartar**, na ordem em que foram escritos entre si.
5. **Sucessos, falhas ou `m`/`mt`**, só nos dados mantidos.
6. **Ordenação**, só na exibição.

| Modificador | Efeito | Padrão sem alvo |
| --- | --- | --- |
| `!` | rola um dado a mais, independente, enquanto o alvo se repetir | maior face |
| `!!` | igual, mas soma tudo no mesmo dado | maior face |
| `!p` | igual a `!`, com -1 em cada dado extra | maior face |
| `r` | rerrola até sair do alvo; pode repetir (`r1r3`) | menor face |
| `ro` | rerrola no máximo uma vez por dado | menor face |
| `k`/`kh`, `kl` | mantém os N maiores ou menores | N = 1 |
| `d`/`dl`, `dh` | descarta os N menores ou maiores | N = 1 |
| `>N`, `<N`, `=N` | conta sucessos no lugar da soma | — |
| `fN` | cada falha subtrai um sucesso | alvo obrigatório |
| `cs`, `cf` | crítico de exibição; não muda o total; pode repetir | alvo obrigatório |
| `s`/`sa`, `sd` | ordem crescente ou decrescente | — |
| `m` | marca os valores que se repetem; não muda o total | 2 iguais |
| `mt` | o total vira a quantidade de **valores** que se repetem | 2 iguais |

- **Explosão, sucesso, ordenação e `m`/`mt`** só podem aparecer uma vez por dado (`error.repeatedModifier`). A explosão conta como uma só entre `!`, `!!` e `!p`.
- **Sucesso com `mt`** é erro (`error.mixedCounts`).
- **Um dado que é sucesso e falha** conta nos dois: o efeito é zero.
- **Com `!`, cada dado extra é independente** para manter, descartar e contar. Com `!!`, há um dado só.
- **Empate ao manter ou descartar:** sai o primeiro da esquerda quando se descartam os menores, e o último quando se descartam os maiores. Só muda a marca, nunca o total.
- **Alvo rolado** é rolado uma vez por dado escrito, e não para cada face. Os alvos de explosão, rerrolagem, `cs` e `cf` são rolados antes dos dados; os de sucesso, falha e `m`/`mt`, depois.

## Grupos

Um grupo junta rolagens para manter, descartar ou contar. Sem modificador, ele soma.

| Conteúdo | Sobre o que os modificadores atuam |
| --- | --- |
| várias expressões, `{4d6+2d8, 3d20+3}` | o total de cada expressão |
| uma expressão que produz uma lista | cada resultado da lista |
| uma expressão com dados, `{4d6+3d8}k4` | cada dado |
| uma expressão sem dados próprios, `{max(1d8, 1d6)+2}` | o total dela |

- Na expressão única com dados, o bônus é somado a cada dado antes de comparar com o alvo: `{3d20+5}>21` conta os dados com 16 ou mais. Para manter e descartar, o bônus entra uma vez no total: `{2d6+3}kh1`.
- Essa expressão só pode somar dados e valores fixos (`+`, ou `-` com um valor sem dados). Com outra conta sobre os dados, qualquer modificador de grupo dá `error.groupShape`.
- Ao contrário do Roll20, `{1d6, 5}kh1` é aceito.

## Nomes e rótulos

- **Nome** (**extensão**): fórmula salva ou campo numérico da nota. Vale o que a fórmula devolver, inclusive uma lista.
- **Nome desconhecido** só dá erro ao rolar. `check` não confere nomes, porque os campos dependem da nota.
- **Rótulo** `[texto]`: comentário que aparece no detalhamento. Ele não pode ser vazio nem conter `]`.
- **Rótulo no fim de um argumento** de função ou de grupo dá nome aos resultados desse argumento: `each({1d20+5[Ataque], 2d6+3[Dano]})` mostra `Ataque: 25, Dano: 10`.

## Listas de resultados

**Extensão.** Uma expressão pode produzir vários resultados. A lista segue aberta pelo resto da fórmula, e cada operação vale para cada resultado. No fim, a rolagem tem N resultados, a menos que um agregador os reduza.

```
wild(3d4!, 1d6!)          →  3, 2, 5
wild(3d4!, 1d6!)+2        →  5, 4, 7       o +2 vale para cada um
{wild(3d4!, 1d6!)+2}kh1   →  7             o grupo reduz a um
{wild(3d4!, 1d6!)+2}>4    →  3             quantos passaram de 4 ou mais
```

1. **Lista com número:** a conta vale para cada resultado, nos dois sentidos.
2. **Cada dado escrito é rolado uma vez.** Em `repeat(3, 1d6)+1d4`, o mesmo `1d4` é somado aos três. Para rolar um por resultado, escreva `repeat(3, 1d6+1d4)`.
3. **Lista com lista:** do mesmo tamanho, combina par a par; de tamanhos diferentes, `error.listSizes`.
4. **`floor`, `ceil`, `round`, `abs` e o sinal `-`** valem para cada resultado.
5. **Agregadores:** qualquer grupo `{...}`, `max` e `min`. Um grupo com vários elementos abre as listas que recebe e trata cada resultado como um elemento.
6. **Não há lista dentro de lista.** `repeat(2, each(2d6))` dá quatro resultados.
7. **Uma lista de um só resultado é um número.** Assim, a mesma fórmula serve para um ataque ou vários.
8. **Onde só cabe um número** (quantidade, faces, alvo), uma lista dá `error.listHere`.
9. **Limite:** 100 resultados.

## Funções

| Função | Origem | Efeito |
| --- | --- | --- |
| `floor(x)`, `ceil(x)`, `round(x)`, `abs(x)` | Roll20 | para cada resultado. `round(2.5)` é 3 e `round(-2.5)` é -2. |
| `max(x, ...)`, `min(x, ...)` | extensão | o maior ou menor resultado entre todos os argumentos; no empate, o primeiro |
| `each(x)` | extensão | abre `x` em vários resultados |
| `repeat(n, x)` | extensão | rola `x` de novo `n` vezes (1 a 100), um resultado por vez |
| `wild(traço, selvagem)` | extensão | teste de Savage Worlds |

### `each(x)`: abrir em vários resultados

É o inverso do grupo. O que conta como parte de `x`:

| `x` | Partes |
| --- | --- |
| uma lista | os próprios resultados |
| um grupo com vários elementos, sem contagem de sucessos | cada elemento **mantido**: `each({1d20, 1d12, 1d8}kh2)` |
| dados, com ou sem grupo, sem bônus | cada dado mantido; um dado com `!` ou `!p` vem junto com os seus extras |
| um valor sem dados próprios (número, função, contagem) | o próprio valor |
| dados com bônus ou em outra conta, `each(3d6+2)` | erro `error.notParts`: o bônus vai fora, `each(3d6)+2` |

### `wild(traço, selvagem)`: Savage Worlds

`wild(3d8!, 1d6!)+2` é um ataque com Cadência de Tiro 3 e bônus 2, com três resultados. `wild(1d8!, 1d6!)+2` é um teste comum, com um resultado.

- **Partes:** cada argumento é dividido como em `each`. Cada dado de traço é um ataque, e o selvagem precisa ser um dado só (`error.oneWildDie`).
- **Resultado:** com N dados de traço, ficam os N maiores entre os de traço e o selvagem. Sai o menor; no empate, o primeiro. A ordem é a dos dados, com o selvagem no fim.
- **Falha crítica:** mais da metade dos dados de traço com 1 natural **e** o selvagem com 1 natural. Todos os resultados ficam com destaque de falha, e o texto ganha a nota "Falha crítica" (`result.criticalFailure`). Dados extras de explosão não contam.
- **Convicção e bônus vão fora da função:** `wild(1d8!, 1d6!)+1d6!+2`. Assim, o dado de Convicção não conta para a falha crítica.
- **Sem falha crítica,** o teste não tem destaque automático.

Só com o Roll20, `each({3d8!!+1d6!!}kh3)+2` dá os mesmos resultados, sem a regra da falha crítica. Nessa forma é preciso usar `!!`, porque com `!` cada dado extra disputaria uma vaga.

## Destaque

Cada resultado tem o seu: `max` (verde), `min` (vermelho), `mixed` (azul) ou nenhum. Só contam os dados mantidos que entram naquele resultado.

1. **Marcas explícitas primeiro:** dados que atendem ao próprio `cs` ou `cf` e resultados marcados por uma função. Só sucessos dão `max`; só falhas dão `min`; os dois dão `mixed`. Uma função também pode marcar "sem destaque", o que desliga a regra 2.
2. **Sem marca explícita:** `max` se todos os dados deram a maior face, `min` se todos deram a menor.
   - Ficam de fora os dados Fate, os de uma face só e os de contagens (`>`, `f`, `mt`).
   - Um dado com `cs` não conta como máximo pela face, porque `cs` substitui o crítico padrão. O mesmo vale para `cf` e o mínimo.
   - Um dado que explodiu não está no máximo.

Numa lista, o resultado inteiro só tem destaque quando todos os itens têm o mesmo.

## Média (`|avg`)

Cada dado vale a média das suas faces. Explosão, rerrolagem, `cs`/`cf` e `m` são ignorados; manter, descartar e as funções funcionam. Sucessos e `mt` dão `error.noAverage`. Não há destaque nem falha crítica.

## Detalhamento

O texto da fórmula, com cada parte rolada trocada pelo que saiu. Espaços, sinais e rótulos ficam como foram escritos.

| Parte | Como aparece |
| --- | --- |
| dado, com os modificadores | `[5, 2d, 6, 3]` |
| modificadores de grupo | somem: `{[3d], [6!, 2]}` |
| campo da nota | o valor |
| fórmula salva | o detalhamento dela; entre parênteses se for uma conta (`+ - * / % **` ou sinal) e não estiver sozinha |
| argumento rolado várias vezes | uma rolagem por vez, separadas por `; ` |
| dados que a função rola por conta própria | `[...]` depois do `)` |

Marcas depois do valor, na ordem em que acontecem: `r` rerrolado, `!` explodiu, `d` descartado, `*` sucesso, `-` falha, `m` igual a outro. Um dado que uma função não usou no resultado também recebe `d`. Um dado usado por vários resultados só recebe `d` se nenhum dos mantidos o usar.

Num grupo que compara **totais**, a marca `*` ou `-` só aparece quando o elemento tem um único dado mantido.

## Limites

| Limite | Valor | Erro |
| --- | --- | --- |
| dados por fórmula, com explosões, rerrolagens e fórmulas salvas. Cada argumento rolado e cada fórmula salva usada também contam 1. | 10.000 | `error.tooManyDice` |
| resultados numa lista | 100 | `error.tooManyResults` |
| tamanho da fórmula | 1.000 caracteres | `error.tooLong` |
| expressões dentro de expressões | 100 | `error.tooDeep` |
| nomes dentro de nomes | 10 | `error.selfRef` |
| número escrito | 1.000.000.000 | `error.tooLarge` |

Um resultado que não é um número finito dá `error.notFinite`.

## Diferenças e lacunas do Roll20

| Ponto | Roll20 | Aqui |
| --- | --- | --- |
| Texto livre depois da fórmula | aceita | erro, para não esconder um erro de digitação |
| `{1d6, 5}kh1` | recusa | aceita |
| Destaque de `2d6` com um único 6 | basta um dado | todos os dados (D20) |
| N de `kh`, `dl` etc. | obrigatório nos exemplos | opcional, vale 1 |
| Alvo seguido de `dN` | não documentado | erro |
| Rerrolagem de dados extras e limites | não documentado | ver acima |
| `[[...]]`, `?{...}`, `@{...}`, `#macro`, `&{...}`, `/gmroll` | recursos da mesa virtual | fora do escopo |
| `each`, `repeat`, `wild`, `min`, `max`, nomes, `d%`, `>=`, `<=` | não tem | extensões |
