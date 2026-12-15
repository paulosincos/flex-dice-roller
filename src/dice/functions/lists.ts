/** `each` opens a result in several; `repeat` rolls an argument again. */
import { t } from '../../i18n.ts';
import type { FunctionArg, FunctionContext, RollFunction, RolledItem } from './types.ts';

/** The most results a list can have. */
const MAX_RESULTS = 100;

const each: RollFunction = {
  args: { min: 1, max: 1 },
  evaluate([arg]: FunctionArg[], ctx: FunctionContext) {
    const { parts } = arg.roll();
    if (parts === null) ctx.fail(t('error.notParts', { name: 'each' }));
    // Nothing to open, as in each(0d6).
    if (parts.length === 0) ctx.fail(t('error.needsDice', { name: 'each' }));
    if (parts.length > MAX_RESULTS) ctx.fail(t('error.tooManyResults', { max: MAX_RESULTS }));
    return { items: parts };
  },
};

const repeat: RollFunction = {
  args: { min: 2, max: 2 },
  evaluate([count, arg]: FunctionArg[], ctx: FunctionContext) {
    const times = count.integer(1, MAX_RESULTS);
    const items: RolledItem[] = [];
    for (let i = 0; i < times; i++) {
      // A list is never nested: the results of each roll join the same list.
      for (const item of arg.roll().items) items.push(item);
      if (items.length > MAX_RESULTS) ctx.fail(t('error.tooManyResults', { max: MAX_RESULTS }));
    }
    return { items };
  },
};

export const LISTS: [string, RollFunction][] = [
  ['each', each],
  ['repeat', repeat],
];
