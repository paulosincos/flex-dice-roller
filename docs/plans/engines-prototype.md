# Protótipo e scripts dos motores

Material de apoio das [tarefas](engines-tasks.md). Nada daqui entra no código do plugin nem do pacote.

| Arquivo | Para quê | Quando |
| --- | --- | --- |
| [`compare.ts`](#comparets) | compara os motores com os do commit `e86146d`, só pela fachada | tarefas 2 a 13 |
| [`mutate.mjs`](#mutatemjs) | põe defeitos de propósito e mostra quais os testes não percebem | tarefas 1 e 13 |
| [`lower.ts`](#lowerts), [`dice.ts`](#dicets), [`build.cjs`](#buildcjs) | o protótipo do avaliador único | consulta, na tarefa 2 |

## Como rodar

Numa pasta vazia, **fora do repositório**, salve este script como `extract.cjs` e rode-o. Ele tira deste documento os cinco arquivos:

```js
const fs = require('fs');
const text = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
for (const [, name, code] of text.matchAll(/^## `([^`]+)`\n[\s\S]*?```\w+\n([\s\S]*?)\n```$/gm)) fs.writeFileSync(name, code + '\n');
```

```
node extract.cjs <repositório>/docs/plans/engines-prototype.md
node --no-warnings compare.ts <repositório> 300000 1
node mutate.mjs <repositório> src/dice 300
```

- **`compare.ts`** recebe a quantidade de fórmulas por motor e a semente. Com 300 mil, leva uns 5 minutos: rode em segundo plano. Para uma conferência rápida, use 10 mil. Ele tira o código antigo do Git na primeira vez e o guarda em `ref/`. Funciona sem mudança antes e depois do pacote e dos erros tipados, desde que a fachada exporte `check`, `roll` e `reviewFormula`. Tudo tem de dar `0 different`, do começo ao fim do plano.
- **`mutate.mjs`** recebe a pasta com `src/` e `tests/`, a pasta dos motores dentro dela e a quantidade de defeitos. No pacote: `node mutate.mjs <repositório>/packages/dice-parsers src 300`. Leva uns 2 segundos por defeito. Um defeito não percebido nem sempre é uma falha nos testes: às vezes a troca não muda nada, como `>` por `>=` onde o valor nunca é igual.

## Como usar o protótipo

Ele mostra que um avaliador só reproduz os dois motores, e serve de guia para cada regra. `node build.cjs <repositório>` monta em `uni/` uma cópia do código com o avaliador único, e `node --no-warnings compare.ts uni` a compara com os motores de hoje: zero diferenças em 1,77 milhão de comparações.

**Não é código para copiar.** Ele usa `any`, converte as árvores atuais numa terceira e não segue os nomes do plano. Onde ele e o [plano](engines.md#ponto-3-uma-árvore-e-um-avaliador) divergem, vale o plano.

| No protótipo | No plano |
| --- | --- |
| `Profile` | `Rules` |
| `nameCounts`, `constantName` | `countsNames`, `constantNames` |
| `chain` | `draw` e `critical` |
| `explodeAll`, `rerollAll` | etapas `explode` e `reroll` |
| `gt`, `lt` | `>`, `<` |
| `fate` | `targets: 'index'` e `critical.faces: false` |
| `d66%` de 1 a 100, e `dS` crítico no 6 | sem crítico pelas faces (só aparece num nome de outro motor) |

## `compare.ts`

Compara, só pela fachada: casos registrados, limites, fórmulas aleatórias, fórmulas estragadas e fórmulas salvas do outro motor.

```ts
/**
 * The engines of commit e86146d against the ones in a folder, only through
 * their facades. The same formulas, the same random numbers: the value, the
 * breakdown, the highlight, the notes, the errors and the number of draws
 * must be the same.
 *
 *   node --no-warnings compare.ts <repository> [formulas per engine] [seed]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const repo = resolve(process.argv[2]);
const N = Number(process.argv[3] ?? 300_000);
const SEED = Number(process.argv[4] ?? 1);

const ref = join(here, 'ref');
if (!existsSync(ref)) {
  mkdirSync(ref);
  execFileSync('git', ['-C', repo, 'archive', '-o', join(here, 'ref.tar'), 'e86146d', 'src', 'docs/plans']);
  execFileSync('tar', ['-xf', 'ref.tar', '-C', 'ref'], { cwd: here });
  writeFileSync(join(ref, 'package.json'), '{"type":"module"}');
}
const packaged = join(repo, 'packages/dice-parsers/src/index.ts');
const OLD: any = await import(pathToFileURL(join(ref, 'src/dice/index.ts')).href);
const NEW: any = await import(pathToFileURL(existsSync(packaged) ? packaged : join(repo, 'src/dice/index.ts')).href);
/** The id of the Dice Roller engine: `legacy` until the package exists. */
const DR = existsSync(packaged) ? 'diceroller' : 'legacy';

function seeded(seed: number): any {
  const f: any = () => {
    f.draws++;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.draws = 0;
  return f;
}

// ── Reading the two facades the same way ─────────────────────────────────

type Names = Record<string, number | [formula: string, engine: 'R20' | 'DR']>;
const HINT = ' It works in the legacy engine: add |legacy.';

/** A message as plain English text, whichever way the facade gives it. */
const text = (m: any): string =>
  (typeof m === 'string' ? m : m.text).replace(HINT, '').replace(/ is not a saved formula or a number field of this note\./g, ' is not a known name.');

/** The same text for the same value: sorted keys, and infinity spelled out. */
const canonical = (v: any): string =>
  JSON.stringify(v, (_, x) =>
    typeof x === 'number' && !Number.isFinite(x) ? String(x) : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x,
  );

const request = (side: any, engine: 'R20' | 'DR', names: Names, random: any, average: boolean) => {
  const id = (e: 'R20' | 'DR') => (e === 'R20' ? 'roll20' : side === OLD ? 'legacy' : DR);
  return {
    engine: id(engine),
    random,
    average,
    resolve: (name: string) => {
      const found = Object.hasOwn(names, name) ? names[name] : undefined;
      return Array.isArray(found) ? { formula: found[0], engine: id(found[1]) } : found;
    },
  };
};

const error = (r: any, engine: 'R20' | 'DR') => ({
  error: text(r.error),
  // Only the Roll20 engine had a hint.
  hint: engine === 'R20' && (typeof r.error === 'string' ? r.error.endsWith(HINT) : r.otherEngine !== undefined),
});

function rolled(side: any, formula: string, engine: 'R20' | 'DR', names: Names, seed: number, average: boolean): any {
  const random = seeded(seed);
  let r: any;
  try {
    r = side.roll(formula, request(side, engine, names, random, average));
  } catch (e) {
    return { error: `crash: ${String(e)}` };
  }
  if ('error' in r) return error(r, engine);
  const { value, breakdown, highlight, notes } = r.outcome;
  return { value, breakdown, highlight, notes: notes.map(text), average: r.outcome.average, draws: random.draws };
}

function checked(side: any, formula: string, engine: 'R20' | 'DR'): any {
  const r = side.check(formula, request(side, engine, {}, seeded(1), false));
  const review = side.reviewFormula(formula);
  return { check: 'error' in r ? error(r, engine) : r, review: review?.error === undefined ? review : { ...review, error: text(review.error) } };
}

// ── Counting the differences ─────────────────────────────────────────────

const totals = { rolls: 0, errors: 0, different: 0 };
const groups = new Map<string, { times: number; examples: string[] }>();

function compare(kind: string, label: string, a: any, b: any): void {
  if (a.error ?? a.check?.error) totals.errors++;
  else totals.rolls++;
  const [x, y] = [canonical(a), canonical(b)];
  if (x === y) return;
  totals.different++;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => canonical(a[k]) !== canonical(b[k]));
  const name = `${kind}: ${keys.join(', ')}`;
  const group = groups.get(name) ?? { times: 0, examples: [] };
  group.times++;
  group.examples = [...group.examples, `${label}\n      before ${x.slice(0, 300)}\n      now    ${y.slice(0, 300)}`].sort((p, q) => p.length - q.length).slice(0, 3);
  groups.set(name, group);
}

const roll = (kind: string, formula: string, engine: 'R20' | 'DR', names: Names, seed: number, average = false) =>
  compare(kind, `${engine} ${formula}${average ? ' |avg' : ''} (seed ${seed})`, rolled(OLD, formula, engine, names, seed, average), rolled(NEW, formula, engine, names, seed, average));

// ── Random formulas ──────────────────────────────────────────────────────

const rnd = seeded(SEED);
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const chance = (p: number) => rnd() < p;
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const many = (counts: number[], f: () => string) => Array.from({ length: pick(counts) }, f).join('');

/** Dice Roller. `words` are the names a formula may use. */
function diceRoller(depth: number, words: string[]): string {
  const cond = () => pick(['>', '<', '=', '>=', '<=', '=!', '-=', '=-', '=<', '=>']) + pick([int(0, 6), int(0, 6), int(0, 6), '1d6', 'd%', 'd6', '2d4']);
  const mod = () =>
    pick([
      () => pick(['k', 'kh', 'kl', 'dl', 'dh']) + (chance(0.8) ? int(0, 4) : ''),
      () => pick(['!', '!!', '!i', '!!i', '!3', '!!2', 'r', 'ri', 'r2']) + (chance(0.4) ? cond() : ''),
      () => pick(['u', 's', 'sa', 'sd']),
      cond,
    ])();
  const count = () => pick<any>(['', '', '', int(0, 6), int(1, 5), '(1+2)', '(1d3)', '(5/2)', '(3-1)', '(-2)', '(1-4)', '(1d4+1d4)', `(${pick(words)})`]);
  const die = () => `${count()}d${pick(['4', '6', '6', '8', '20', 'F', '%', '1', '[1,6]', '[2,4,6]', '[-3-3]', '[1,1,5]', '66%', ''])}${many([0, 0, 1, 1, 2, 3], mod)}`;
  const primary = (): string => {
    if (depth > 0 && chance(0.2)) return `(${diceRoller(depth - 1, words)})`;
    if (chance(0.68)) return chance(0.04) ? '1dS' : die();
    return String(pick<any>([int(0, 9), '2.5', 10, ...words]));
  };
  const space = () => (chance(0.15) ? ' ' : '');
  let s = (chance(0.08) ? pick(['-', '+']) : '') + primary();
  for (let i = pick([0, 0, 0, 1, 1, 2]); i > 0; i--) s += space() + pick(['+', '+', '-', '*', '/', '^']) + space() + primary();
  return chance(0.03) ? `{${s}}` : s;
}

/** Roll20. `calls` lets it use functions and groups too. */
function roll20(depth: number, words: string[], calls: boolean): string {
  const target = () => pick<any>([int(1, 6), int(1, 6), int(1, 6), 2.5, '(1d4)', '(1d6)']);
  const cond = () => pick(['>', '<', '=', '>=', '<=', '']) + target();
  const test = () => pick(['>', '<', '=', '>=', '<=']) + target();
  const mod = () =>
    pick([
      () => pick(['k', 'kh', 'kl', 'd', 'dl', 'dh']) + (chance(0.8) ? int(0, 4) : ''),
      () => pick(['!', '!!', '!p', 'r', 'ro']) + (chance(0.5) ? test() : ''),
      () => pick(['s', 'sa', 'sd', 'm', 'mt', 'mt3', 'm2']) + (chance(0.2) ? test() : ''),
      () => pick(['cs', 'cf']) + cond(),
      () => test() + (chance(0.5) ? `f${cond()}` : ''),
    ])();
  const die = () => `${pick<any>(['', '', 2, 3, 5, '(1d4)', '(5/2)', 0])}d${pick([4, 6, 6, 8, 20, 'F', '%', 1, '(2+4)', '(1d6)'])}${many([0, 0, 1, 1, 2, 3], mod)}`;
  const inner = () => roll20(depth - 1, words, calls);
  const primary = (): string => {
    if (depth > 0 && chance(0.15)) return `(${inner()})`;
    if (calls && depth > 0 && chance(0.2)) return `{${inner()}${chance(0.6) ? `, ${inner()}` : ''}}${pick(['', 'kh1', 'kl1', 'd1', '>4', '>3f1', '>(1d6)f(1d2)', 'kh2dl1'])}`;
    if (calls && depth > 0 && chance(0.15)) return pick([() => `${pick(['wild', 'max', 'min'])}(${inner()}, ${inner()})`, () => `${pick(['floor', 'round', 'abs', 'each'])}(${inner()})`, () => `repeat(${pick([2, 3, '1d3'])}, ${inner()})`])();
    return chance(0.75) ? die() + (chance(0.05) ? '[x]' : '') : String(pick<any>([int(0, 9), 2.5, ...words]));
  };
  let s = (chance(0.06) ? pick(['-', '+']) : '') + primary();
  for (let i = pick([0, 0, 1, 1, 2]); i > 0; i--) s += pick(['+', '+', '-', '*', '/', '%', '**', ' + ']) + primary();
  return s;
}

/** The same formula with one to three characters taken out, put in or swapped. */
function broken(formula: string): string {
  let s = formula;
  for (let i = int(1, 3); i > 0; i--) {
    const at = int(0, s.length);
    s = s.slice(0, at) + (chance(0.6) ? pick([...'0123456789dkhlrosmtfcpFSu!<>=+-*/%^()[]{},.;: \\xé']) : '') + s.slice(at + int(0, 1));
  }
  return s;
}

// ── The comparison ───────────────────────────────────────────────────────

const sameEngine = (engine: 'R20' | 'DR'): Names => ({
  atq: ['1d20+5', engine], soma: ['1d6+1', engine], dado: ['2d6!', engine], fixo: ['2+3', engine], dentro: ['soma*2', engine], tres: ['3', engine], so: ['dado', engine],
  laco: ['laco+1', engine], quebrada: ['2d6+', engine], conta: ['3d6>3', engine], stunt: ['1dS', engine], vale: ['d%', engine], lista: ['repeat(2, 1d6)', engine],
  forca: 3, frac: 2.5,
});
const WORDS = ['atq', 'soma', 'dado', 'fixo', 'dentro', 'tres', 'so', 'forca', 'frac', 'conta'];
const RARE = [...WORDS, ...WORDS, ...WORDS, 'laco', 'quebrada', 'nada', 'stunt', 'vale', 'lista'];

// 1. Everything the tests record, with many seeds.
const read = (name: string) => JSON.parse(readFileSync(join(ref, 'docs/plans', name), 'utf8'));
const old = read('engine-parity-legacy.json');
const named = (names: any, engine: 'R20' | 'DR'): Names => Object.fromEntries(Object.entries(names).map(([k, v]) => [k, typeof v === 'string' ? [v, engine] : v])) as Names;
for (const c of [...old.cases, ...old.errors]) for (let s = 1; s <= 300; s++) for (const avg of [false, true]) roll('recorded', c.formula, 'DR', named(old.names, 'DR'), s, avg);
const spec = read('engine-cases.json');
for (const c of spec.cases) for (let s = 1; s <= 50; s++) for (const avg of [false, true]) roll('recorded', c.formula, 'R20', named(spec.names, 'R20'), s, avg);
const parity = read('engine-parity-roll20.json');
for (const c of [...parity.documented, ...parity.recorded, ...parity.extensions, ...parity.refused]) for (let s = 1; s <= 10; s++) roll('recorded', c.formula, 'R20', named(spec.names, 'R20'), s, s === 10);

// 2. The limits.
const big: Names = { grande: ['9000d6', 'DR'], grandeR: ['9000d6', 'R20'], um: ['1', 'DR'], umR: ['1', 'R20'] };
for (const avg of [false, true]) {
  for (const f of ['10000d6', '10001d6', '9999d6+2d6', '6000d6+6000d6', 'grande+1000d6', 'grande+1001d6', 'grande+grande', '10000d6+um', '(-10000)d6', '9950d6!i', '3000d666%', '5000d66%', '5001d66%', '9998d6+1dS', '9990d6ri'])
    roll('limits', f, 'DR', big, 5, avg);
  for (const f of ['10000d6', '10001d6', '9999d6+2d6', '6000d6+6000d6', 'grandeR+999d6', 'grandeR+1000d6', '9999d6+umR', '10000d6+umR', '(0-5)d6', '9950d6!', '1d1!', '1d6r<6', 'repeat(100, 99d6)', 'repeat(100, 100d6)', 'repeat(101, 1d6)'])
    roll('limits', f, 'R20', big, 5, avg);
}
for (const engine of ['R20', 'DR'] as const)
  for (const last of [9, 10, 11]) {
    const chain: Names = {};
    for (let i = 1; i <= last; i++) chain[`n${i}`] = [i === last ? '1d6' : `n${i + 1}+1`, engine];
    roll('limits', 'n1', engine, chain, 5);
  }

// 3. Random formulas, and the same ones broken: the text and the place of each error.
const skip = (f: string) => f.includes('[['); // task 9 gives it a meaning
for (let k = 0; k < N; k++) {
  for (const engine of ['R20', 'DR'] as const) {
    const formula = engine === 'R20' ? roll20(2, RARE, true) : diceRoller(2, RARE);
    roll('random', formula, engine, sameEngine(engine), k * 7919, chance(0.15));
    if (k % 2 === 0) continue;
    const bad = broken(formula);
    if (skip(bad)) continue;
    for (const e of ['R20', 'DR'] as const) compare('reading', `${e} ${JSON.stringify(bad)}`, checked(OLD, bad, e), checked(NEW, bad, e));
    roll('reading', bad, engine, sameEngine(engine), k);
  }
}

// 4. Saved formulas of the other engine: what they give may be shown in another way, but the total is the same.
const other = { R20: sameEngine('DR'), DR: sameEngine('R20') };
for (let k = 0; k < N / 3; k++) {
  for (const engine of ['R20', 'DR'] as const) {
    const formula = engine === 'R20' ? roll20(1, WORDS, false) : diceRoller(1, WORDS);
    const average = chance(0.15);
    const a = rolled(OLD, formula, engine, other[engine], k, average);
    const b = rolled(NEW, formula, engine, other[engine], k, average);
    if (!('error' in a)) compare('other engine', `${engine} ${formula}${average ? ' |avg' : ''} (seed ${k})`, { value: a.value, draws: a.draws }, b.error ? b : { value: b.value, draws: b.draws });
  }
}

console.log(`${totals.rolls} results, ${totals.errors} errors, ${totals.different} different`);
for (const [name, g] of [...groups].sort((p, q) => q[1].times - p[1].times)) console.log(`\n${g.times}x ${name}\n   ${g.examples.join('\n   ')}`);
process.exitCode = totals.different > 0 ? 1 : 0;
```

## `mutate.mjs`

Troca um operador ou valor por vez e roda os testes.

```js
/**
 * Puts one small defect at a time in the engines and runs the tests. A defect
 * that no test notices is a gap in the tests, or code that makes no difference.
 *
 *   node mutate.mjs <folder with src/ and tests/> <folder of the engines in it> [defects] [seed]
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2]);
const engines = process.argv[3];
const count = Number(process.argv[4] ?? 300);
let seed = Number(process.argv[5] ?? 7);
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const work = join(import.meta.dirname, 'mutants');

const swaps = [
  [' === ', ' !== '], [' !== ', ' === '], [' < ', ' <= '], [' <= ', ' < '], [' > ', ' >= '], [' >= ', ' > '], [' && ', ' || '], [' || ', ' && '],
  [' + ', ' - '], [' - ', ' + '], ['true', 'false'], ['false', 'true'], ["'asc'", "'desc'"], ["'high'", "'low'"], ["'first'", "'last'"], ['?? 1', '?? 2'],
];

const defects = [];
for (const name of readdirSync(join(root, engines), { recursive: true })) {
  if (!name.endsWith('.ts')) continue;
  const file = join(engines, name);
  const source = readFileSync(join(root, file), 'utf8');
  let at = 0;
  for (const line of source.split('\n')) {
    const code = /^\s*(\/?\*|\/\/|import|export type|type |interface |\| )/.test(line) ? '' : line.split('// ')[0];
    for (const [from, to] of swaps)
      for (let i = code.indexOf(from); i >= 0; i = code.indexOf(from, i + 1)) defects.push({ file, source, at: at + i, from, to });
    at += line.length + 1;
  }
}
for (let i = defects.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [defects[i], defects[j]] = [defects[j], defects[i]];
}
defects.length = Math.min(defects.length, count);

const runTests = (cwd) =>
  new Promise((done) => {
    const child = spawn(process.execPath, ['--no-warnings', '--test', 'tests/*.test.ts'], { cwd, stdio: 'ignore' });
    // A defect can make a loop endless: that counts as noticed.
    const timer = setTimeout(() => child.kill(), 60_000);
    child.on('exit', (code) => (clearTimeout(timer), done(code === 0)));
  });

rmSync(work, { recursive: true, force: true });
const workers = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
const folders = Array.from({ length: workers }, (_, i) => join(work, String(i)));
for (const folder of folders) {
  mkdirSync(folder, { recursive: true });
  for (const name of ['src', 'tests', 'main.ts', 'package.json']) if (existsSync(join(root, name))) cpSync(join(root, name), join(folder, name), { recursive: true });
  if (existsSync(join(root, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(folder, 'node_modules'), 'junction');
}
if (!(await runTests(folders[0]))) throw new Error('the tests fail before any defect');

const missed = [];
let next = 0;
await Promise.all(
  folders.map(async (folder) => {
    while (next < defects.length) {
      const { file, source, at, from, to } = defects[next++];
      writeFileSync(join(folder, file), source.slice(0, at) + to + source.slice(at + from.length));
      if (await runTests(folder)) {
        const line = source.slice(0, at).split('\n').length;
        missed.push(`${file}:${line}  ${from.trim()} -> ${to.trim()}  ${source.split('\n')[line - 1].trim().slice(0, 120)}`);
      }
      writeFileSync(join(folder, file), source);
    }
  }),
);
rmSync(work, { recursive: true, force: true });
console.log(`${defects.length} defects, ${missed.length} not noticed\n${missed.sort().join('\n')}`);
```

## `lower.ts`

As duas notações viram a mesma árvore.

```ts
// Prototipo: as duas notacoes viram a mesma arvore, com o significado explicito.
import { parseFormula } from './legacy/notation.ts';

/** O que muda por notacao fora da arvore. */
export interface Profile {
  highlight: 'any' | 'all'; // um dado critico basta, ou todos precisam ser
  averageCounts: boolean; // |avg ignora a contagem, em vez de dar erro
  finite: boolean; // resultado infinito e erro
  nameCounts: boolean; // formula salva e dado da media contam no limite
  constantName: boolean; // formula salva sem dados aparece como numero, e so a raiz dispensa parenteses
}
export const ROLL20: Profile = { highlight: 'any', averageCounts: false, finite: true, nameCounts: true, constantName: false };
export const DICEROLLER: Profile = { highlight: 'all', averageCounts: true, finite: false, nameCounts: false, constantName: true };

const r20 = (t: any) => t && { op: t.op === '>' ? '>=' : t.op === '<' ? '<=' : t.op, value: t.value };

/** Um dado do Roll20: explode e rerrola durante o sorteio; o resto tem ordem fixa. */
export function lowerRoll20(node: any): any {
  const m = node.modifiers;
  const steps: any[] = [];
  for (const x of m) if (x.type === 'keep') steps.push({ type: 'keep', which: x.which, n: x.count ?? 1, ties: 'first' });
  for (const x of m) if (x.type === 'drop') steps.push({ type: 'drop', which: x.which, n: x.count ?? 1, ties: 'first' });
  const hit = m.filter((x: any) => x.type === 'success').map((x: any) => r20(x.target));
  const miss = m.filter((x: any) => x.type === 'failure').map((x: any) => r20(x.target));
  if (hit.length > 0) steps.push({ type: 'count', hit, miss, exclusive: false });
  for (const x of m) if (x.type === 'match') steps.push({ type: 'match', distinct: x.distinct, n: x.count ?? 2, cond: r20(x.target) });
  const sort = m.find((x: any) => x.type === 'sort');
  if (sort) steps.push({ type: 'sort', order: sort.order, shownOnly: true });
  const chain = m
    .filter((x: any) => x.type === 'explode' || x.type === 'reroll' || x.type === 'critical')
    .map((x: any) => ({ ...x, cond: r20(x.target) }));
  return { start: node.start, end: node.end, count: node.count, quantity: 'round', die: node.faces, chain, steps };
}

const OPS: Record<string, string> = { '>': 'gt', '<': 'lt', neg: '=' };
const dr = (c: any) => ({ op: OPS[c.op] ?? c.op, value: lowerDR(c.value) });

// Dentro de ! e r, o -= do Dice Roller nunca e verdadeiro.
const drNever = (c: any) => (c.op === 'neg' ? { op: 'never', value: lowerDR(c.value) } : dr(c));

/** A arvore do Dice Roller: cada modificador age em todos os dados, na ordem escrita; manter e descartar vem depois. */
export function lowerDR(node: any): any {
  const at = { start: node.start, end: node.end };
  switch (node.type) {
    case 'number':
    case 'name':
      return node;
    case 'group':
      return { type: 'paren', expr: lowerDR(node.expr), ...at };
    case 'negate':
      return { type: 'negate', sign: '-', expr: lowerDR(node.expr), ...at };
    case 'binary':
      return { type: 'binary', op: node.op === '^' ? '**' : node.op, left: lowerDR(node.left), right: lowerDR(node.right), ...at };
  }
  const steps: any[] = [];
  const late: any[] = [];
  for (const x of node.modifiers) {
    if (x.type === 'keep' || x.type === 'drop') late.push({ type: x.type, which: x.which, n: x.n, ties: 'last' });
    else if (x.type === 'explode') steps.push({ type: 'explodeAll', add: x.combine, times: x.times, cond: x.conditions.map(drNever) });
    else if (x.type === 'reroll') steps.push({ type: 'rerollAll', times: x.times, cond: x.conditions.map(drNever) });
    else steps.push(x);
  }
  steps.push(...late);
  if (node.conditions.length > 0) {
    const neg = node.conditions.filter((c: any) => c.op === 'neg');
    steps.push({ type: 'count', hit: node.conditions.filter((c: any) => c.op !== 'neg').map(dr), miss: neg.map(dr), exclusive: true });
  }
  return { type: 'dice', lowered: { ...at, count: node.count && lowerDR(node.count), quantity: 'truncate', die: node.die, chain: [], steps }, ...at };
}

export const parseDR = (formula: string): any => lowerDR(parseFormula(formula));
```

## `dice.ts`

O `rollDice` único, que entra no lugar do atual em `evaluate.ts`.

```ts
function rollDice(node: any, scope: Scope): Evaluated {
  const { run, profile } = scope as any;
  const plan = node.lowered ?? lowerRoll20(node);
  const average = run.average;
  const steps: any[] = plan.steps;
  const counting = steps.some((s) => s.type === 'count');
  const distinct = steps.some((s) => s.type === 'match' && s.distinct);
  if (average && !profile.averageCounts && (counting || distinct)) throw new DiceError(t('error.noAverage'));
  const tooMany = () => new DiceError(t('error.tooManyDice', { max: MAX_DICE }));
  const roundUp = plan.quantity === 'round';

  // Quantidade, faces e alvos sorteados antes dos dados.
  const asked = plan.count === null ? 1 : numberOf(plan.count, scope, !roundUp);
  const quantity = roundUp ? Math.round(asked) : Math.abs(Math.trunc(asked));
  const negative = !roundUp && Math.trunc(asked) < 0;
  const die = plan.die;
  let min = 1;
  let max = 100;
  const fate = die.kind === 'fate';
  if (die.kind === 'number') max = die.value;
  else if (die.kind === 'expr') max = Math.round(numberOf(die.expr, scope));
  else if (die.kind === 'fate' || die.kind === 'fudge') [min, max] = [-1, 1];
  else if (die.kind === 'range') ({ min, max } = die);
  else if (die.kind === 'list') [min, max] = [Math.min(...die.values), Math.max(...die.values)];
  else if (die.kind === 'stunt') max = 6;
  const face = (natural: number): number => (fate ? natural + 2 : natural);
  const one = (c: any): any => ({ op: c.op, value: numberOf(c.value, scope) });
  const all = (cs: any[], standard: number): any[] => (cs.length > 0 ? cs.map(one) : [{ op: '=', value: standard }]);
  const some = (cs: any[], value: number): boolean => cs.some((c) => matches(c, value));
  let explode: any = null;
  const again: any[] = [];
  const cs: any[] = [];
  const cf: any[] = [];
  if (!average) {
    for (const m of plan.chain) {
      if (m.type === 'explode') explode = { mode: m.mode, cond: m.cond ? one(m.cond) : { op: '=', value: fate ? 3 : max } };
      else if (m.type === 'reroll') again.push({ once: m.once, cond: m.cond ? one(m.cond) : { op: '=', value: fate ? 1 : min } });
      else (m.kind === 'success' ? cs : cf).push(one(m.cond));
    }
  }

  // Os dados.
  let dice: any[] = [];
  let shownText: string | null = null;
  const newDie = (extra: boolean, value = 0): any => ({ min, max, value, natural: value, kept: true, extra, marks: '', good: false, bad: false });
  const spend = () => {
    if (++run.shared.rolled > MAX_DICE) throw tooMany();
  };
  const draw = (): number => {
    spend();
    const r = run.random();
    return die.kind === 'list' ? die.values[Math.floor(r * die.values.length)] : min + Math.floor(r * (max - min + 1));
  };
  if (roundUp ? run.shared.rolled + quantity > MAX_DICE : quantity > MAX_DICE) throw tooMany();
  if (quantity > 0 && roundUp && max < 1) throw new DiceError(t('error.noFaces'));
  if (die.kind === 'percent' && die.digits) {
    const parts: string[] = [];
    for (let k = 0; k < quantity; k++) {
      if (average) {
        const v = die.digits.map((d: number) => (d + 1) / 2).reduce((a: number, b: number) => a * 10 + b, 0);
        dice.push(newDie(false, v));
        parts.push(formatNumber(v));
        continue;
      }
      const digits = die.digits.map((d: number) => {
        spend();
        return 1 + Math.floor(run.random() * d);
      });
      dice.push(newDie(false, Number(digits.join(''))));
      parts.push(digits.join(','));
    }
    shownText = `[${parts.join(' | ')}]`;
  } else if (die.kind === 'stunt') {
    const v = average ? [3.5, 3.5, 3.5] : [draw(), draw(), draw()];
    dice = v.map((x) => newDie(false, x));
    const doubles = !average && new Set(v).size < 3;
    if (doubles) run.notes.push(t('result.stuntPoints', { points: v[2] }));
    shownText = `[${v[0]}, ${v[1]}], ${v[2]}${doubles ? 'S' : ''}`;
  } else {
    if (die.kind === 'percent') max = 100;
    for (let i = 0; i < quantity; i++) {
      if (average) {
        if (profile.nameCounts) run.shared.rolled++;
        dice.push(newDie(false, die.kind === 'list' ? die.values.reduce((a: number, b: number) => a + b, 0) / die.values.length : (min + max) / 2));
        continue;
      }
      let onceUsed = false;
      const rerolls = (value: number): boolean => {
        if (again.some((r) => !r.once && matches(r.cond, value))) return true;
        if (onceUsed || !again.some((r) => r.once && matches(r.cond, value))) return false;
        return (onceUsed = true);
      };
      if (explode?.mode === '!!') {
        const d = newDie(false);
        for (;;) {
          let sum = 0;
          let first: number | null = null;
          let last: number;
          let exploded = false;
          for (;;) {
            last = draw();
            if (first === null) first = last;
            sum += last;
            if (!matches(explode.cond, face(last))) break;
            exploded = true;
          }
          if (rerolls(face(last))) {
            markRerolled(d);
            continue;
          }
          d.value = sum;
          d.natural = first;
          if (exploded) d.marks += '!';
          break;
        }
        dice.push(d);
        continue;
      }
      let d = newDie(false);
      for (let k = 0; ; k++) {
        const natural = draw();
        const value = explode?.mode === '!p' && k > 0 ? natural - 1 : natural;
        if (explode && matches(explode.cond, face(natural))) {
          Object.assign(d, { natural, value });
          d.marks += '!';
          dice.push(d);
          d = newDie(true);
        } else if (rerolls(face(natural))) {
          markRerolled(d);
        } else {
          Object.assign(d, { natural, value });
          dice.push(d);
          break;
        }
      }
    }
  }

  // As etapas, na ordem que a notacao definiu.
  let score: ((value: number) => number) | null = null;
  let match: any = null;
  let shown: any[] | null = null;
  // Os alvos de contagem e de m/mt sao rolados juntos, na ordem em que foram escritos.
  let late: Map<any, any> | null = null;
  const lateTarget = (c: any): any => {
    if (!late) {
      const conds = steps.reduce((out: any[], x) => out.concat(x.type === 'count' ? [...x.hit, ...x.miss] : x.type === 'match' && x.cond ? [x.cond] : []), []);
      late = new Map(conds.sort((a: any, b: any) => a.value.start - b.value.start).map((x: any) => [x, one(x)]));
    }
    return late.get(c);
  };
  for (const s of steps) {
    const alive = dice.filter((d) => d.kept);
    if (s.type === 'keep' || s.type === 'drop') {
      const rank = [...(s.which === 'high' && s.ties === 'last' ? [...alive].reverse() : alive)];
      const order = ranked(rank, s.which === 'high' ? 'desc' : 'asc');
      discard(s.type === 'keep' ? order.slice(s.n) : order.slice(0, s.n));
    } else if (s.type === 'sort' && s.shownOnly) {
      shown = ranked(dice, s.order);
    } else if (s.type === 'match') {
      if (average) continue;
      match = { distinct: s.distinct, count: s.n, cond: s.cond ? lateTarget(s.cond) : null };
      const same = repeated(alive.map((d) => d.value), match.count, match.cond);
      for (const d of alive) if (same.has(d.value)) d.marks += 'm';
    } else if (average) {
      continue; // o resto nao muda a media
    } else if (s.type === 'sort') {
      dice = ranked(dice, s.order);
    } else if (s.type === 'explodeAll') {
      const conds = all(s.cond, max);
      const out: any[] = [];
      for (const d of dice) {
        out.push(d);
        let last = d.value;
        let current = d;
        for (let k = 0; k < s.times && some(conds, last); k++) {
          last = draw();
          if (!current.marks.includes('!')) current.marks += '!';
          if (s.add) d.value += last;
          else out.push((current = newDie(true, last)));
        }
      }
      dice = out;
    } else if (s.type === 'rerollAll') {
      const conds = all(s.cond, min);
      for (const d of dice) {
        for (let k = 0; k < s.times && some(conds, d.value); k++) {
          d.value = d.natural = draw();
          markRerolled(d);
        }
      }
    } else if (s.type === 'unique') {
      const faces = die.kind === 'list' ? new Set(die.values).size : max - min + 1;
      for (let attempt = 0; faces >= dice.length && attempt < 100; attempt++) {
        const seen = new Set<number>();
        let clash = false;
        for (const d of dice) {
          if (seen.has(d.value)) {
            clash = true;
            d.value = d.natural = draw();
            if (!d.marks.includes('u')) d.marks += 'u';
          }
          seen.add(d.value);
        }
        if (!clash) break;
      }
    } else if (s.type === 'count') {
      const hit = s.hit.map(lateTarget);
      const miss = s.miss.map(lateTarget);
      score = (value) => (s.exclusive ? (some(miss, value) ? -1 : some(hit, value) ? 1 : 0) : (some(hit, value) ? 1 : 0) - (some(miss, value) ? 1 : 0));
      for (const d of alive) {
        const bad = some(miss, d.value);
        if (some(hit, d.value) && !(s.exclusive && bad)) d.marks += '*';
        if (bad) d.marks += '-';
      }
    }
  }
  if (!average) {
    const tests = (conds: any[]): ValueTest[] => conds.map((cond) => (value) => matches(cond, value));
    for (const d of dice) Object.assign(d, criticalOf(d, fate, tests(cs), tests(cf)));
  }
  (scope as any).terms.push({ dice, plain: !counting && (die.kind === 'range' || die.kind === 'list') });

  const units: Unit[] = dice.map((d) => ({ value: d.value, kept: d.kept, dice: [d] }));
  const total = (): number => {
    const values = units.filter((unit) => unit.kept).map((unit) => unit.value);
    const raw = match?.distinct ? repeated(values, match.count, match.cond).size : values.reduce((sum, value) => sum + (score ? score(value) : value), 0);
    return negative ? -raw : raw;
  };
  const list = shown ?? dice;
  scope.snippets.push({
    start: node.start,
    end: node.end,
    text: () => (negative ? '-' : '') + (shownText ?? `[${list.map((d) => `${formatNumber(d.value)}${d.marks}`).join(', ')}]`),
  });
  return {
    items: [{ value: numberValue(total()), dice }],
    pool: { terms: [units], total: (u) => (u ? u.value : total()), parts: counting || distinct ? 'value' : 'dice' },
  };
}
```

## `build.cjs`

Monta as pastas e aplica as outras mudanças em `evaluate.ts`: condições, regras, nomes, destaque e fachada.

```js
// Uso: node build.cjs <pasta do repositorio>
// Cria ref/ (o codigo do commit e86146d) e uni/ (o mesmo, com um avaliador so).
const fs = require('fs'), { execFileSync } = require('child_process');
const repo = process.argv[2], S = __dirname, U = S + '/uni', REF = S + '/ref';
for (const dir of [U, REF]) fs.rmSync(dir, { recursive: true, force: true }), fs.mkdirSync(dir);
execFileSync('git', ['-C', repo, 'archive', '-o', S + '/ref.tar', 'e86146d', 'src', 'tests', 'docs/plans']);
execFileSync('tar', ['-xf', 'ref.tar', '-C', 'ref'], { cwd: S });
fs.writeFileSync(REF + '/package.json', '{"type":"module"}');
fs.cpSync(REF, U, { recursive: true });
fs.copyFileSync(S + '/lower.ts', U + '/src/dice/lower.ts');
const f = U + '/src/dice/evaluate.ts';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const r = (a, b) => {
  if (s.split(a).length !== 2) throw new Error(s.split(a).length - 1 + 'x: ' + a);
  s = s.replace(a, () => b);
};
r("import { parse } from './parser.ts';", "import { parse } from './parser.ts';\nimport { DICEROLLER, ROLL20, lowerRoll20, parseDR } from './lower.ts';\nimport { DiceSyntaxError } from './legacy/notation.ts';");
// rollDice inteiro
const i = s.indexOf('function rollDice('), j = s.indexOf('\n}\n', i) + 3;
s = s.slice(0, i) + fs.readFileSync(S + '/dice.ts', 'utf8').replace(/\r\n/g, '\n') + s.slice(j);
// condicoes
r("  return cond.op === '<' || cond.op === '<=' ?", "  const op = cond.op as string;\n  if (op === 'never') return false;\n  if (op === '!=') return value !== cond.value;\n  if (op === 'gt') return value > cond.value;\n  if (op === 'lt') return value < cond.value;\n  return cond.op === '<' || cond.op === '<=' ?");
// escopo
r('function numberOf(node: Node, scope: Scope): number {\n  const { items } = evaluate(node, { run: scope.run, text: scope.text, snippets: [] });',
  'function numberOf(node: Node, scope: any, record = false): number {\n  const { items } = evaluate(node, { run: scope.run, text: scope.text, snippets: [], profile: scope.profile, terms: record ? scope.terms : [] } as any);');
r('evaluate(node.args[index].expr, { run, text: scope.text, snippets }, true)', 'evaluate(node.args[index].expr, { ...scope, run, text: scope.text, snippets } as any, true)');
// conta
r('function arith(op: BinaryOp, a: number, b: number): number {', 'function arith(op: BinaryOp, a: number, b: number, finite = true): number {');
r("  if (!Number.isFinite(result)) throw new DiceError(t('error.notFinite'));\n  return result;\n}\n\n/** A value for", "  if (finite && !Number.isFinite(result)) throw new DiceError(t('error.notFinite'));\n  return result;\n}\n\n/** A value for");
r('numberValue(arith(op, numeric(x), numeric(y)))', 'numberValue(arith(op, numeric(x), numeric(y), (scope as any).profile.finite))');
r('arith(op, l.total(one), r.total(one))', 'arith(op, l.total(one), r.total(one), (scope as any).profile.finite)');
// nomes
r("  if (++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));\n  if (found.engine === 'legacy') return rollLegacyName(node, scope, found.formula, alone);",
  "  const profile = (scope as any).profile;\n  if (profile.nameCounts && ++run.shared.rolled > MAX_DICE) throw new DiceError(t('error.tooManyDice', { max: MAX_DICE }));");
r('    parsed = parse(resolved, functionsOf(run.request));\n  } catch (e) {\n    if (e instanceof DiceError)', "    parsed = found.engine === 'legacy' ? { node: parseDR(resolved), end: resolved.length } : parse(resolved, functionsOf(run.request));\n  } catch (e) {\n    if (e instanceof DiceError || e instanceof DiceSyntaxError)");
r('const inner: Scope = { run, text, snippets: [] };', "const inner: any = { run, text, snippets: [], terms: [], profile: found.engine === 'legacy' ? DICEROLLER : ROLL20 };");
r('  const compound = evaluated.compound === true;\n', `  if (profile.constantName) {
    if (inner.snippets.length === 0) {
      const value = numeric(evaluated.items[0]);
      scope.snippets.push({ start: node.start, end: node.end, text: () => formatNumber(value) });
      return evaluated;
    }
    const whole = scope.text.trim();
    const first = scope.text.indexOf(whole);
    const root = node.start <= first && node.end >= first + whole.length;
    const several = (parsed.node as any).type !== 'dice';
    scope.snippets.push({ start: node.start, end: node.end, text: () => (several && !root ? \`(\${render(text, inner.snippets).trim()})\` : render(text, inner.snippets).trim()) });
    return evaluated;
  }
  const compound = evaluated.compound === true;
`);
// entrada
r('export function rollFormula(formula: string, request: EvalRequest = {}, link: Link = { shared: { rolled: 0 }, depth: 0 }): Outcome {\n  const { node } = parse(formula, functionsOf(request));',
  "export function rollFormula(formula: string, request: EvalRequest = {}, link: Link = { shared: { rolled: 0 }, depth: 0 }, dr = false): Outcome {\n  const node: any = dr ? parseDR(formula) : parse(formula, functionsOf(request)).node;\n  const profile = dr ? DICEROLLER : ROLL20;");
r('const scope: Scope = { run, text: formula, snippets: [] };', 'const scope: any = { run, text: formula, snippets: [], profile, terms: [] };');
r('      value: cleanValue(item.value),\n', '      value: profile.finite ? cleanValue(item.value) : numberValue(numeric(item) + 0),\n');
r("  const highlight: Highlight = items.length === 1", `  if (profile.highlight === 'all') {
    const plain = scope.terms.filter((x: any) => x.plain && x.dice.some((d: any) => d.kept));
    const every = (k: 'max' | 'min') => !run.average && plain.length > 0 && plain.every((x: any) => x.dice.every((d: any) => !d.kept || d.value === d[k]));
    const hi = every('max');
    const lo = every('min');
    items[0].highlight = hi && !lo ? 'max' : lo && !hi ? 'min' : null;
  }
  const highlight: Highlight = items.length === 1`);
fs.writeFileSync(f, s);
// A fachada, com o avaliador unico nos dois motores
fs.renameSync(U + '/src/dice/index.ts', U + '/src/dice/facade.ts');
fs.writeFileSync(U + '/src/dice/index.ts', `export { check, reviewFormula } from './facade.ts';
import { check } from './facade.ts';
import { DiceError } from './errors.ts';
import { rollFormula } from './evaluate.ts';
export function roll(formula: string, request: any): any {
  const checked = check(formula, request);
  if ('error' in checked) return checked;
  try {
    return { outcome: (rollFormula as any)(formula, request, undefined, request.engine === 'legacy') };
  } catch (e) {
    if (e instanceof DiceError) return { error: e.message };
    throw e;
  }
}
`);
console.log('ok');
```
