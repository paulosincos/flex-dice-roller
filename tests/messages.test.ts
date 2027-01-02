/**
 * The messages of the dice engine in the language of the user. The engine
 * gives a code, its values and the English text, and `src/messages.ts` chooses the
 * words. The table below has what the user reads.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after } from 'node:test';

import { check, message, textMessage, tryRoll } from 'diceglot';
import { reviewFormula } from '../src/review-formula.ts';
import { notationChoice } from '../src/engine.ts';
import type { NotationName, SelectableNotation } from '../src/engine.ts';
import type { DiceMessage, Failure, FunctionResult, FunctionsConfig, RollOptions } from 'diceglot';
import { LOCALES, catalogOf, setLocale, t } from '../src/i18n.ts';
import { MESSAGE_KEYS, checkText, failureText, messageText, noteTexts, rollText } from '../src/messages.ts';

after(() => setLocale('en'));

/** A message of any code, from the values that a test writes down. */
const make = (code: string, vars: Record<string, unknown> = {}): DiceMessage => (message as (code: string, vars: Record<string, unknown>) => DiceMessage)(code, vars);

// What the user sees, in Brazilian Portuguese.

type Names = Record<string, number | [string, NotationName] | { error: string }>;

interface Row {
  name: string;
  kind: 'check' | 'roll' | 'review';
  formula: string;
  notation?: NotationName;
  names?: Names;
  average?: boolean;
  random?: 'zero' | 'half' | 'top';
  expect: { error: string } | { ok: number } | { notes: string[] } | { changed: true } | { invalid: string } | null;
}

const ROWS: Row[] = [
  { name: 'empty', kind: 'check', formula: '', expect: { error: 'Não há fórmula para rolar.' } },
  { name: 'empty, Dice Roller', kind: 'check', formula: '', notation: 'obsidiandiceroller', expect: { error: 'Não há fórmula para rolar.' } },
  { name: 'ends early', kind: 'check', formula: '2d6+', expect: { error: 'Falta algo no fim da fórmula.' } },
  { name: 'ends early, Dice Roller', kind: 'check', formula: '2d6+', notation: 'obsidiandiceroller', expect: { error: 'Falta algo no fim da fórmula.' } },
  { name: 'unmatched close', kind: 'check', formula: '2d6)', expect: { error: 'Há um ")" sem um "(" antes dele.' } },
  { name: 'unmatched close, Dice Roller', kind: 'check', formula: '2d6)', notation: 'obsidiandiceroller', expect: { error: 'Há um ")" sem um "(" antes dele.' } },
  { name: 'unexpected', kind: 'check', formula: '2d6$', expect: { error: '"$" não é válido na posição 4.' } },
  { name: 'unexpected, Dice Roller', kind: 'check', formula: '2d6$', notation: 'obsidiandiceroller', expect: { error: '"$" não é válido na posição 4.' } },
  { name: 'another character in its place', kind: 'check', formula: '2d6×2', expect: { error: '"×" não é válido na posição 4. Escreva "*" no lugar.' } },
  { name: 'text looks like dice', kind: 'check', formula: '1d6 5d6', expect: { error: '"5d6" na posição 5 está depois de um espaço e não entra na rolagem. Junte à fórmula, ou escreva \\ antes se for um comentário.' } },
  { name: 'unknown modifier', kind: 'check', formula: '4d6zz', expect: { error: 'O modificador "zz", na posição 4, não existe.' } },
  { name: 'unknown modifier, Dice Roller', kind: 'check', formula: '4d6zz', notation: 'obsidiandiceroller', expect: { error: 'O modificador "zz", na posição 4, não existe.' } },
  { name: 'condition needs a number', kind: 'check', formula: '3d6>', expect: { error: 'Escreva um número depois de ">".' } },
  { name: 'condition needs a number, Dice Roller', kind: 'check', formula: '3d6>', notation: 'obsidiandiceroller', expect: { error: 'Escreva um número depois de ">".' } },
  { name: 'division by zero', kind: 'roll', formula: '1d6/0', expect: { error: 'Um número não pode ser dividido por zero.' } },
  { name: 'division by zero, Dice Roller', kind: 'roll', formula: '1d6/0', notation: 'obsidiandiceroller', expect: { error: 'Um número não pode ser dividido por zero.' } },
  { name: 'unknown name', kind: 'roll', formula: 'foo+1', expect: { error: 'Nenhuma fórmula salva e nenhum campo numérico desta nota se chama "foo".' } },
  { name: 'unknown name, Dice Roller', kind: 'roll', formula: 'foo+1', notation: 'obsidiandiceroller', expect: { error: 'Nenhuma fórmula salva e nenhum campo numérico desta nota se chama "foo".' } },
  { name: 'saved formula with a text error', kind: 'roll', formula: 'ruim+1', names: { ruim: { error: 'Fórmula salva inválida.' } }, expect: { error: 'Na fórmula salva "ruim": Fórmula salva inválida.' } },
  { name: 'saved formula that does not read', kind: 'roll', formula: 'quebrada*2', names: { quebrada: ['2d6+', 'roll20'] }, expect: { error: 'Na fórmula salva "quebrada": Falta algo no fim da fórmula.' } },
  { name: 'saved formula inside a saved formula', kind: 'roll', formula: 'a', names: { a: ['b+1', 'roll20'], b: ['2d6+', 'obsidiandiceroller'] }, expect: { error: 'Na fórmula salva "b": Falta algo no fim da fórmula.' } },
  { name: 'saved formula of the other notation that does not roll', kind: 'roll', formula: 'a+1', names: { a: ['1d6/0', 'obsidiandiceroller'] }, expect: { error: 'Um número não pode ser dividido por zero.' } },
  { name: 'saved formula that refers to itself', kind: 'roll', formula: 'laco', names: { laco: ['laco+1', 'roll20'] }, expect: { error: '"laco" é usada dentro dela mesma.' } },
  { name: 'too many saved formulas, one inside the other', kind: 'roll', formula: 'a0', names: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`a${i}`, [`a${i + 1}+1`, 'roll20']])), expect: { error: '"a10" está dentro de nomes demais: um pode estar dentro do outro no máximo 10 vezes.' } },
  { name: 'the other notation reads it (roll)', kind: 'roll', formula: '1d6u', expect: { error: 'O modificador "u", na posição 4, não existe. A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'the other notation reads it (check)', kind: 'check', formula: '1d6u', expect: { error: 'O modificador "u", na posição 4, não existe. A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'the other notation reads it (power)', kind: 'check', formula: '2d6^2', expect: { error: 'Para potência, escreva ** em vez de ^ (posição 4). A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'the other notation reads it, no dice', kind: 'check', formula: '2^2', expect: { error: 'Para potência, escreva ** em vez de ^ (posição 2).' } },
  { name: 'the Roll20 notation reads it (check)', kind: 'check', formula: 'floor(2d6/2)', notation: 'obsidiandiceroller', expect: { error: '"(" não é válido na posição 6. A fórmula funciona na notação Roll20: acrescente |roll20.' } },
  { name: 'the Roll20 notation reads it (roll)', kind: 'roll', formula: 'floor(2d6/2)', notation: 'obsidiandiceroller', expect: { error: '"(" não é válido na posição 6. A fórmula funciona na notação Roll20: acrescente |roll20.' } },
  { name: 'the Roll20 notation reads it (group)', kind: 'check', formula: '{1d6, 1d8}kh1', notation: 'obsidiandiceroller', expect: { error: '"," não é válido na posição 5. A fórmula funciona na notação Roll20: acrescente |roll20.' } },
  { name: 'neither notation reads it', kind: 'check', formula: '2d6+', notation: 'obsidiandiceroller', expect: { error: 'Falta algo no fim da fórmula.' } },
  { name: 'Dice Roller does not read it', kind: 'check', formula: '1d6!!!', notation: 'obsidiandiceroller', expect: { ok: 6 } },
  { name: 'unknown function', kind: 'check', formula: 'foo(1)', expect: { error: 'Função desconhecida "foo" na posição 1.' } },
  { name: 'wrong number of arguments', kind: 'check', formula: 'floor()', expect: { error: 'Quantidade errada de argumentos para floor.' } },
  { name: 'not parts', kind: 'roll', formula: 'each(1d6+1)', expect: { error: 'each precisa de dados sem bônus: escreva o bônus depois da função.' } },
  { name: 'one wild die', kind: 'roll', formula: 'wild(1d6, 2d6)', expect: { error: 'wild aceita exatamente um dado selvagem.' } },
  { name: 'only d10', kind: 'roll', formula: 'hunger(2d6, 1d10)', expect: { error: 'hunger só aceita d10.' } },
  { name: 'needs dice', kind: 'roll', formula: 'each(0d6)', expect: { error: 'each precisa de dados rolados na fórmula.' } },
  { name: 'argument must be an integer', kind: 'roll', formula: 'repeat(0, 1d6)', expect: { error: 'O argumento 1 de repeat deve ser um número inteiro de 1 a 100.' } },
  { name: 'too many results', kind: 'roll', formula: 'each(150d6)', expect: { error: 'São mais de 100 resultados.' } },
  { name: 'list sizes', kind: 'roll', formula: 'repeat(2, 1d6)+repeat(3, 1d6)', expect: { error: 'Não dá para combinar listas de tamanhos diferentes: 2 e 3 resultados.' } },
  { name: 'list where one number fits', kind: 'roll', formula: 'repeat(repeat(2, 1d6), 1d6)', expect: { error: 'Aqui só pode haver um número, e não vários resultados.' } },
  { name: 'too many dice', kind: 'roll', formula: '10001d6', expect: { error: 'Uma rolagem tem no máximo 10000 dados.' } },
  { name: 'too many dice, Dice Roller', kind: 'roll', formula: '10001d6', notation: 'obsidiandiceroller', expect: { error: 'Uma rolagem tem no máximo 10000 dados.' } },
  { name: 'too long', kind: 'check', formula: `1${'+1'.repeat(600)}`, expect: { error: 'A fórmula passa de 1000 caracteres.' } },
  { name: 'too deep', kind: 'check', formula: `${'('.repeat(101)}1${')'.repeat(101)}`, expect: { error: 'A fórmula tem parênteses demais, um dentro do outro.' } },
  { name: 'too large', kind: 'check', formula: '9999999999+1', expect: { error: '9999999999 é maior que o máximo permitido.' } },
  { name: 'group shape', kind: 'roll', formula: '{2d6+1d8}>2', expect: { error: 'Um grupo só conta sucessos de um conjunto de dados. Separe os outros por vírgula.' } },
  { name: 'no average', kind: 'roll', formula: '5d6>4', average: true, expect: { error: 'A média não está disponível ao contar sucessos ou valores repetidos.' } },
  { name: 'no faces', kind: 'check', formula: '1d0', expect: { error: 'Não existe dado sem faces.' } },
  { name: 'no faces, calculated', kind: 'roll', formula: '1d(1-1)', expect: { error: 'Não existe dado sem faces.' } },
  { name: 'whole dice', kind: 'check', formula: '1.5d6', expect: { error: 'A quantidade de dados precisa ser um número inteiro.' } },
  { name: 'missing bracket', kind: 'check', formula: '2d6[x', expect: { error: 'Um "[" ficou sem fechar.' } },
  { name: 'missing close, group', kind: 'check', formula: '{1d6', expect: { error: 'Falta "}". A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'missing close, parenthesis', kind: 'check', formula: '(1d6', expect: { error: 'Falta ")".' } },
  { name: 'missing close, Dice Roller', kind: 'check', formula: '(1d6', notation: 'obsidiandiceroller', expect: { error: 'Um "(" ficou sem fechar.' } },
  { name: 'use ** for powers', kind: 'check', formula: '2^3', expect: { error: 'Para potência, escreva ** em vez de ^ (posição 2).' } },
  { name: 'missing faces', kind: 'check', formula: '1d', expect: { error: 'Faltam as faces do dado na posição 1, como em d6. A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'f without a success target', kind: 'check', formula: '3d6f1', expect: { error: '"f" na posição 4 só funciona com um alvo de sucesso, como 3d6>4f1.' } },
  { name: 'repeated modifier', kind: 'check', formula: '4d6!!!', expect: { error: '"!" na posição 6 repete outro modificador ou conflita com ele. A fórmula funciona na notação Dice Roller: acrescente |diceroller.' } },
  { name: 'modifiers only on regular dice', kind: 'check', formula: '1d66%k1', notation: 'obsidiandiceroller', expect: { error: 'Dados de porcentagem e de façanha não aceitam modificadores. A fórmula funciona na notação Roll20: acrescente |roll20.' } },
  { name: 'conditions only on regular dice', kind: 'check', formula: '1d66%>3', notation: 'obsidiandiceroller', expect: { error: 'Dados de porcentagem e de façanha não aceitam condições.' } },
  { name: 'stunt dice one at a time', kind: 'check', formula: '2dS', notation: 'obsidiandiceroller', expect: { error: 'Escreva um dado de façanha por vez: 1dS.' } },
  { name: 'faces shape', kind: 'check', formula: '1d[3,]', notation: 'obsidiandiceroller', expect: { error: '"[3,]" não define as faces de um dado. Escreva como [3,5], [3-5] ou [1,3,5].' } },
  { name: 'face too large', kind: 'check', formula: '1d[1,99999999999]', notation: 'obsidiandiceroller', expect: { error: 'Uma face é maior que o máximo permitido.' } },
  { name: 'unknown condition', kind: 'check', formula: '1d6r<>', notation: 'obsidiandiceroller', expect: { error: 'Escreva um número depois de "<".' } },
  { name: 'after a calculation', kind: 'check', formula: '(1d6+2)kh1', notation: 'avrae', expect: { error: '"kh1" na posição 8 está depois de uma conta. Ele só funciona em dados e em conjuntos: para um conjunto de um item só, escreva uma vírgula antes do ")".' } },
  { name: 'only a number', kind: 'check', formula: '2d6mih1', notation: 'avrae', expect: { error: '"mih1" na posição 4: "mi" só aceita um número, como mi2.' } },
  { name: 'never ends', kind: 'check', formula: '2d6rrh1', notation: 'avrae', expect: { error: '"rrh1" na posição 4 nunca terminaria: sempre há um dado com o maior valor e um com o menor. Use "ro" para rolar de novo uma vez só.' } },
  { name: 'a written number', kind: 'check', formula: '4d6kh(2)', notation: 'fvtt', expect: { error: '"kh" precisa de um número fixo, como kh2: aqui não dá para usar uma conta nem um nome.' } },
  { name: 'a modifier for other dice', kind: 'check', formula: '4dfx', notation: 'fvtt', expect: { error: '"x" na posição 4 não funciona com 4df.' } },
  { name: 'a modifier that needs its number', kind: 'check', formula: '4d6min', notation: 'fvtt', expect: { error: 'Escreva um número depois de "min".' } },
  { name: 'a modifier after a space, Avrae', kind: 'check', formula: '4d6 KH3', notation: 'avrae', expect: { error: '"KH3" na posição 5 está depois de um espaço e não entra na rolagem. Junte à fórmula, ou escreva \\ antes se for um comentário.' } },
  { name: 'a modifier after a space, Rollem', kind: 'check', formula: '5d6 K3', notation: 'rollem', expect: { error: '"K3" na posição 5 está depois de um espaço e não entra na rolagem. Junte à fórmula, ou escreva \\ antes se for um comentário.' } },
  { name: 'too many times', kind: 'check', formula: '101#1d6', notation: 'rollem', expect: { error: 'O número antes de "#" vai de 1 a 100, e aqui é 101.' } },
  { name: 'one comparison', kind: 'check', formula: '1 < 2 < 3', notation: 'rollem', expect: { error: '"<" na posição 7: a fórmula só pode ter uma comparação, no final e fora dos parênteses. A fórmula funciona na notação Avrae: acrescente |avrae.' } },
  { name: 'two results', kind: 'check', formula: '4d6>>5+1', notation: 'rollem', expect: { error: '">>" ao lado de outro operador pode dar dois resultados. Use parênteses para dizer o que vem primeiro, como em (4d6>>5) + 2.' } },
  { name: 'only dice before', kind: 'check', formula: '5++2', notation: 'rollem', expect: { error: '"++" age em cada dado, então antes dele só pode haver dados, como em 4d6++2 ou (2d6 + 1d8)++2.' } },
  { name: 'two dice or more', kind: 'check', formula: '1d6aro', notation: 'rollem', expect: { error: '"aro" na posição 4 precisa de 2 dados ou mais, como em 4d6aro.' } },
  { name: 'an exact number of dice', kind: 'check', formula: '2d6taro', notation: 'rollem', expect: { error: '"taro" na posição 4 precisa de exatamente 3 dados, como em 3d6taro.' } },
  { name: 'the result is not a number', kind: 'roll', formula: '2**10000', expect: { error: 'O resultado não é um número válido.' } },
  { name: 'note: stunt points', kind: 'roll', formula: '1dS', notation: 'obsidiandiceroller', random: 'half', expect: { notes: ['4 pontos de façanha'] } },
  { name: 'notes: two stunt dice', kind: 'roll', formula: '1dS+1dS', notation: 'obsidiandiceroller', random: 'half', expect: { notes: ['4 pontos de façanha', '4 pontos de façanha'] } },
  { name: 'note: critical failure', kind: 'roll', formula: 'wild(1d6, 1d6)', random: 'zero', expect: { notes: ['Falha crítica'] } },
  { name: 'note: critical failure twice', kind: 'roll', formula: 'wild(1d6, 1d6)+wild(1d6, 1d6)', random: 'zero', expect: { notes: ['Falha crítica'] } },
  { name: 'note: critical success', kind: 'roll', formula: 'hunger(2d10, 0d10)', random: 'top', expect: { notes: ['Sucesso crítico'] } },
  { name: 'note: messy critical', kind: 'roll', formula: 'hunger(1d10, 1d10)', random: 'top', expect: { notes: ['Crítico bestial'] } },
  { name: 'note: bestial failure', kind: 'roll', formula: 'hunger(1d10, 1d10)', random: 'zero', expect: { notes: ['Falha bestial'] } },
  { name: 'note: dice in the comment', kind: 'roll', formula: '1d8 slashing + 2d6', notation: 'avrae', expect: { notes: ['"+ 2d6" na posição 14 faz parte do comentário e não foi rolado.'] } },
  { name: 'note: no such face', kind: 'roll', formula: '3d6x10', notation: 'fvtt', expect: { notes: ['"x10" na posição 4 não faz nada: estes dados não têm essa face.'] } },
  { name: 'review: invalid', kind: 'review', formula: '1d6u', expect: { invalid: 'O modificador "u", na posição 4, não existe.' } },
  { name: 'review: invalid, power', kind: 'review', formula: '1d6^2', expect: { invalid: 'Para potência, escreva ** em vez de ^ (posição 4).' } },
  { name: 'review: changed', kind: 'review', formula: '1d6!', expect: { changed: true } },
  { name: 'review: the same', kind: 'review', formula: '2d6+3', expect: null },
];

function requestOf(row: Row): RollOptions {
  const names: Names = row.names ?? {};
  return {
    notation: notationChoice(row.notation ?? 'roll20'),
    average: row.average ?? false,
    random: row.random === 'zero' ? () => 0 : row.random === 'half' ? () => 0.5 : row.random === 'top' ? () => 0.999 : undefined,
    resolve: (name) => {
      const found = Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined;
      return Array.isArray(found) ? { formula: found[0], notation: found[1] } : found;
    },
  };
}

/** What the plugin shows for a row, in the shape of `Row.expect`. */
function shown(row: Row): Row['expect'] {
  const request = requestOf(row);
  if (row.kind === 'review') {
    const review = reviewFormula(row.formula);
    if (review === null) return null;
    return review.reason === 'changed' ? { changed: true } : { invalid: messageText(review.error) };
  }
  if (row.kind === 'check') {
    const checked = checkText(check(row.formula, request));
    return 'error' in checked ? { error: checked.error } : { ok: checked.end };
  }
  const rolled = rollText(tryRoll(row.formula, request));
  return 'error' in rolled ? { error: rolled.error } : { notes: noteTexts(rolled.outcome) };
}

test('the table of texts has the errors and notes of every kind', () => {
  assert.ok(ROWS.length >= 60);
  assert.ok(ROWS.filter((row) => row.expect !== null && 'error' in row.expect).length >= 50);
  assert.ok(ROWS.filter((row) => row.expect !== null && 'notes' in row.expect && row.expect.notes.length > 0).length >= 4);
  // The suggestion of the other notation, an error inside a saved formula, a function, a modifier and a limit.
  const texts = ROWS.map((row) => JSON.stringify(row.expect));
  for (const word of ['acrescente |diceroller', 'acrescente |roll20', 'Fórmula salva', 'Função desconhecida', 'O modificador', 'no máximo 10000 dados']) {
    assert.ok(
      texts.some((text) => text.includes(word)),
      word,
    );
  }
});

test('in Brazilian Portuguese the user reads these texts', () => {
  setLocale('pt-BR');
  for (const row of ROWS) assert.deepEqual(shown(row), row.expect, row.name);
});

/** The end of the suggestion of each notation that a row suggests. */
const HINTS: Record<string, string> = { avrae: 'Avrae notation: add |avrae', obsidiandiceroller: 'Dice Roller notation: add |diceroller', roll20: 'Roll20 notation: add |roll20' };

test('the same rows give the English texts of the plugin in English', () => {
  setLocale('en');
  for (const row of ROWS) {
    const got = shown(row);
    if (got === null || !('error' in got)) continue;
    // The English text of the plugin and the one of the package are the same, but for the name that is not known.
    const request = requestOf(row);
    const failure = row.kind === 'check' ? check(row.formula, request) : tryRoll(row.formula, request);
    assert.ok(!failure.ok, row.name);
    const hint = failure.otherNotation === undefined ? '' : ` It works in the ${HINTS[failure.otherNotation]}.`;
    assert.equal(got.error, failure.error.text.replace(/^(.*)(".*") is not a known name\.$/, '$1Neither a saved formula nor a number field of this note is named $2.') + hint, row.name);
  }
});

// Every code has a text in every language

const SAMPLES: Record<string, Record<string, unknown>> = {
  empty: {},
  unmatchedClose: {},
  unexpected: { char: '$', pos: 4 },
  useInstead: { char: '×', pos: 4, instead: '*' },
  endsEarly: {},
  missingClose: {},
  wholeDice: {},
  tooLarge: { number: '99999999999' },
  modifiersRegular: {},
  conditionsRegular: {},
  unknownModifier: { name: 'zz', pos: 7 },
  stuntOne: {},
  missingBracket: {},
  facesShape: { inside: '3,' },
  unknownCondition: { pos: 5 },
  conditionNumber: { condition: '>=' },
  divZero: {},
  unknownName: { name: 'forca' },
  selfRef: { name: 'laco' },
  namesTooDeep: { name: 'laco', max: 10 },
  savedFormula: { name: 'ataque', message: make('divZero') },
  tooManyDice: { max: 10000 },
  noFaces: {},
  faceTooLarge: {},
  missing: { close: '}' },
  missingFaces: { pos: 3 },
  usePower: { pos: 6 },
  repeatedModifier: { name: '!', pos: 8 },
  failureAlone: { pos: 5 },
  textLooksLikeDice: { text: '2d6', pos: 9 },
  unknownFunction: { name: 'foo', pos: 2 },
  functionArgs: { name: 'floor' },
  tooDeep: {},
  tooLong: { max: 1000 },
  tooManyNames: { max: 1000 },
  tooManySteps: { max: 200000 },
  tooMuchOutput: { max: 100000 },
  notFinite: {},
  notNumber: {},
  notANumber: {},
  listHere: {},
  listSizes: { a: 2, b: 3 },
  tooManyResults: { max: 100 },
  groupShape: {},
  noAverage: {},
  averageSymbols: {},
  argInteger: { index: 2, name: 'repeat', min: 1, max: 100 },
  notParts: { name: 'each' },
  oneWildDie: { name: 'wild' },
  needsDice: { name: 'each' },
  onlyD10: { name: 'hunger' },
  functionFailed: { name: 'attack', message: 'x is not a thing' },
  functionResult: { name: 'attack' },
  modifierGroup: { name: 'top' },
  modifierDice: { name: 'x', pos: 4, dice: '4df' },
  afterCalculation: { name: 'kh1', pos: 10 },
  onlyNumber: { text: 'mih1', name: 'mi', pos: 4 },
  neverEnds: { text: 'rrh1', pos: 4, once: 'ro' },
  writtenNumber: { name: 'kh' },
  timesRange: { sign: '#', max: 100, value: 101 },
  comparisonLast: { name: '>=', pos: 7 },
  twoResults: { name: '>>', example: '(4d6>>5) + 2' },
  onlyDiceBefore: { name: '++' },
  diceAtLeast: { name: 'aro', pos: 4, min: 2, example: '4d6aro' },
  diceExactly: { name: 'taro', pos: 5, count: 3, example: '3d6taro' },
  tableShape: { target: 'Armas#Dano|x' },
  noTables: {},
  tableNotLoaded: { target: 'Armas#Dano' },
  tableCell: { target: 'Armas#Dano', message: make('divZero') },
  averageTable: {},
  part: { index: 2, message: make('divZero') },
  text: { text: 'Free text' },
  stuntPoints: { points: 4 },
  criticalFailure: {},
  criticalSuccess: {},
  messyCritical: {},
  bestialFailure: {},
  notRolled: { text: '+ 2d6', pos: 14 },
  neverMatches: { text: 'x10', pos: 4 },
};

/** The names of the values that a text shows, each one once. */
const placeholders = (text: string): string[] => Array.from(new Set(Array.from(text.matchAll(/\{(\w+)\}/g), ([, name]) => name))).sort();

test('the plugin has a text for every code of the engine, and the table of samples has them all', () => {
  const source = readFileSync(new URL('./index.d.ts', import.meta.resolve('diceglot')), 'utf8');
  const block = /export (?:declare )?interface MessageVars \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
  const codes = [...block.matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]).sort();
  assert.ok(codes.length > 40);
  // `text` has no key: it is shown as it is.
  assert.deepEqual([...Object.keys(MESSAGE_KEYS), 'text'].sort(), codes);
  assert.deepEqual(Object.keys(SAMPLES).sort(), codes);
});

for (const locale of LOCALES) {
  test(`${locale}: every code has a text, with the markers of its values`, () => {
    setLocale(locale);
    for (const [code, key] of Object.entries(MESSAGE_KEYS)) {
      const vars = SAMPLES[code];
      assert.deepEqual(placeholders(catalogOf(locale)[key]), Object.keys(vars).sort(), `${locale}: ${key} against the values of ${code}`);
      const text = messageText(make(code, vars));
      assert.ok(text.trim() !== '' && !/\{\w+\}/.test(text), `${locale}: ${code}: ${text}`);
      for (const value of Object.values(vars)) {
        const wanted = typeof value === 'object' && value !== null ? messageText(value as DiceMessage) : String(value);
        assert.ok(text.includes(wanted), `${locale}: ${code} shows ${wanted}`);
      }
    }
  });
}

test('the English text of the package and the one of the plugin are the same, but for the name that is not known', () => {
  setLocale('en');
  for (const [code, key] of Object.entries(MESSAGE_KEYS)) {
    const given = make(code, SAMPLES[code]);
    const translate = t as (key: string, vars: Record<string, unknown>) => string;
    // A message inside another one is its English text in the key of the plugin.
    const vars = { ...SAMPLES[code], ...(code === 'savedFormula' || code === 'tableCell' || code === 'part' ? { message: (SAMPLES[code].message as DiceMessage).text } : {}) };
    if (code === 'unknownName') {
      assert.equal(given.text, '"forca" is not a known name.');
      assert.equal(messageText(given), 'Neither a saved formula nor a number field of this note is named "forca".');
    } else {
      assert.equal(translate(key, vars), given.text, code);
      assert.equal(messageText(given), given.text, code);
    }
  }
});

test('a text is shown as it is, and a code the plugin does not know keeps its English text', () => {
  setLocale('pt-BR');
  assert.equal(messageText(textMessage('Fórmula salva inválida.')), 'Fórmula salva inválida.');
  const foreign = { code: 'madeUp', vars: { a: 1 }, text: 'Made up, in English.' } as unknown as DiceMessage;
  assert.equal(messageText(foreign), 'Made up, in English.');
});

test('a message inside another one is translated too, at any depth', () => {
  setLocale('pt-BR');
  const inner = make('savedFormula', { name: 'b', message: make('endsEarly') });
  const outer = make('savedFormula', { name: 'a', message: inner });
  assert.equal(messageText(outer), 'Na fórmula salva "a": Na fórmula salva "b": Falta algo no fim da fórmula.');
  assert.equal(outer.text, 'In the saved formula "a": In the saved formula "b": Something is missing at the end of the formula.');
  assert.equal(messageText(make('savedFormula', { name: 'c', message: textMessage('Texto livre.') })), 'Na fórmula salva "c": Texto livre.');
  setLocale('en');
  assert.equal(messageText(outer), outer.text);
});

/** A failed check or roll, by its message. */
const failed = (error: DiceMessage, otherNotation?: SelectableNotation): Failure => ({ ok: false, error, notation: otherNotation === 'roll20' ? 'obsidiandiceroller' : 'roll20', otherNotation });

test('the suggestion of the other notation names it and its marker, in both directions', () => {
  setLocale('en');
  const error = make('endsEarly');
  assert.equal(failureText(failed(error)), 'Something is missing at the end of the formula.');
  assert.equal(failureText(failed(error, 'obsidiandiceroller')), 'Something is missing at the end of the formula. It works in the Dice Roller notation: add |diceroller.');
  assert.equal(failureText(failed(error, 'roll20')), 'Something is missing at the end of the formula. It works in the Roll20 notation: add |roll20.');
  assert.equal(failureText(failed(error, 'roll20')), `Something is missing at the end of the formula. ${t('error.tryNotation', { notation: 'Roll20', marker: '|roll20' })}`);
});

for (const locale of LOCALES) {
  test(`${locale}: the suggestion keeps the names of the notations and the markers as they are written`, () => {
    setLocale(locale);
    const error = make('endsEarly');
    const toDiceRoller = failureText(failed(error, 'obsidiandiceroller'));
    const toRoll20 = failureText(failed(error, 'roll20'));
    assert.ok(toDiceRoller.includes('Dice Roller') && toDiceRoller.includes('|diceroller'), toDiceRoller);
    assert.ok(toRoll20.includes('Roll20') && toRoll20.includes('|roll20'), toRoll20);
    assert.ok(!/\{\w+\}/.test(toDiceRoller + toRoll20));
  });
}

test('the fixed messages of the Dice Roller notation follow the language', () => {
  const cases: [string, string, string][] = [
    ['1d0', 'There is no die without faces.', 'Não existe dado sem faces.'],
    ['1d[1,99999999999]', 'A face is over the largest number allowed.', 'Uma face é maior que o máximo permitido.'],
  ];
  for (const [formula, english, portuguese] of cases) {
    setLocale('en');
    assert.deepEqual(checkText(check(formula, { notation: notationChoice('obsidiandiceroller') })), { error: english });
    setLocale('pt-BR');
    assert.deepEqual(checkText(check(formula, { notation: notationChoice('obsidiandiceroller') })), { error: portuguese });
  }
});

// The errors and the notes of the functions

const numberResult = (extra: Partial<FunctionResult> = {}): FunctionResult => ({ items: [{ value: { kind: 'number', value: 1 }, dice: [] }], ...extra });

const FUNCTIONS: FunctionsConfig = {
  add: {
    fails: { args: { min: 0, max: 0 }, evaluate: (_args, ctx) => ctx.fail('Deu errado: texto livre.') },
    typed: { args: { min: 0, max: 0 }, evaluate: (_args, ctx) => ctx.fail(message('argInteger', { index: 2, name: 'typed', min: 1, max: 5 })) },
    crash: { args: { min: 0, max: 0 }, evaluate: () => { throw new TypeError('x is not a thing'); } },
    noted: { args: { min: 0, max: 0 }, evaluate: () => numberResult({ notes: ['Nota em texto', message('criticalFailure'), message('stuntPoints', { points: 3 })] }) },
    again: { args: { min: 0, max: 0 }, evaluate: () => numberResult({ notes: ['Nota em texto', message('criticalFailure')] }) },
  },
};

test('an external function that fails with a text shows the text, and one with a message shows it in the language', () => {
  const error = (formula: string): string => {
    const rolled = rollText(tryRoll(formula, { notation: notationChoice('roll20'), functions: FUNCTIONS }));
    assert.ok('error' in rolled, formula);
    return rolled.error;
  };
  setLocale('pt-BR');
  assert.equal(error('fails()'), 'Deu errado: texto livre.');
  assert.equal(error('typed()'), 'O argumento 2 de typed deve ser um número inteiro de 1 a 5.');
  assert.equal(error('crash()'), 'crash: x is not a thing');
  setLocale('en');
  assert.equal(error('typed()'), 'Argument 2 of typed must be a whole number from 1 to 5.');
});

test('the notes of an external function are shown in the language, and equal notes show once', () => {
  const notes = (formula: string): string[] => {
    const rolled = rollText(tryRoll(formula, { notation: notationChoice('roll20'), functions: FUNCTIONS }));
    assert.ok('outcome' in rolled, formula);
    return noteTexts(rolled.outcome);
  };
  setLocale('pt-BR');
  assert.deepEqual(notes('noted()+again()'), ['Nota em texto', 'Falha crítica', '3 pontos de façanha']);
  setLocale('en');
  assert.deepEqual(notes('noted()+again()'), ['Nota em texto', 'Critical failure', '3 Stunt Points']);
});
