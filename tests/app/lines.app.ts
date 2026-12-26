// A roll that goes on in the next lines: its color can be seen through, and where two of them overlap there would be a darker band.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Obsidian } from './obsidian.ts';

const LONG = '`dice: 12d6+8d8+4d10+2d12+1d20+35|form`';
const NOTE = `Long: ${LONG} with text after it, and more text so that the lines go on.

- In a list ${LONG} ${LONG}

> [!note] Callout
> ${LONG} ${LONG}

| A | B |
| --- | --- |
| ${LONG.replaceAll('|', '\\|')} | B |

## Heading ${LONG} ${LONG}
`;

let app: Obsidian;
before(async () => {
  app = await Obsidian.start({ data: { dice3d: 'off', version: 4 }, notes: { 'lines.md': NOTE } });
});
after(() => app?.close());

async function check(device: string): Promise<void> {
  for (const mode of ['read', 'live'] as const) {
    await app.rolled('lines.md', mode);
    // For each roll, how far each line goes into the next one.
    const over = await app.eval<number[][]>(`[...document.querySelectorAll('.workspace-leaf.mod-active .flex-dice-roller-roll')].filter((e) => e.getClientRects().length).map((e) => {
      const lines = [...e.getClientRects()].filter((box, i, all) => i === 0 || box.top - all[i - 1].top > 5);
      return lines.slice(1).map((box, i) => lines[i].bottom - box.top);
    })`);
    await app.screenshot(`lines-${device}-${mode}`);
    assert.equal(over.length, 8, `${device}, ${mode}`);
    assert.ok(over.every((roll) => roll.length > 0), `${device}, ${mode}: ${JSON.stringify(over)}`);
    assert.ok(over.flat().every((far) => far <= 0), `${device}, ${mode}: ${JSON.stringify(over)}`);
  }
}

test('the lines of a long roll do not overlap on a computer', () => check('computer'));

test('nor on a phone', async () => {
  await app.phone(true);
  await check('phone');
});

test('nor on a tablet', async () => {
  await app.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 1200, deviceScaleFactor: 2, mobile: true });
  await app.settled();
  await check('tablet');
});
