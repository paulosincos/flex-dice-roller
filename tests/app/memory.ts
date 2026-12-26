/** Who keeps something in the memory of the window: the way to it, in a picture of the whole memory. */
import { setTimeout as sleep } from 'node:timers/promises';
import type { Obsidian } from './obsidian.ts';

interface Snapshot {
  snapshot: { meta: { node_fields: string[]; edge_fields: string[]; edge_types: [string[]] } };
  nodes: number[];
  edges: number[];
  strings: string[];
}

/**
 * Where Chromium writes which elements have the focus, are pressed or are under the mouse. Now and then it does not
 * forget one that left the page, and nothing in the page can make it do so.
 */
const PRESSED = /HashTable<.*blink::Element,.*KeyValuePair<.*blink::Element,[^>]*>, unsigned int>/;

/**
 * What only a note inside another one has, in the code of Obsidian, such as the preview of a page that opens under the
 * mouse on a link. When the note is closed right before the preview opens, Obsidian never lets go of the preview, which
 * leads to the note: it happens with no plugin too.
 */
const PREVIEW = 'requestEdit';

/**
 * For each object that `list` (the code of an array) gives, the way from the window to it, or null when nothing but
 * Chromium holds it. One that the window holds goes last, to know that the search works.
 */
export async function holders(app: Obsidian, list: string): Promise<(string | null)[]> {
  // An object of a class of its own is easy to find in the picture.
  const count = await app.eval<number>(`(() => { class FlexMark { constructor(n) { this['mark' + n] = {}; } } const all = [...${list}, (window.flexHeld = {})]; all.forEach((one, i) => { one.flexMark = new FlexMark(i); }); return all.length; })()`);
  const { nodes, edges, strings, snapshot } = await picture(app);
  const { node_fields: nodeFields, edge_fields: edgeFields, edge_types: [types] } = snapshot.meta;
  const [n, e] = [nodeFields.length, edgeFields.length];
  const [name, id, size] = ['name', 'id', 'edge_count'].map((field) => nodeFields.indexOf(field));
  const [type, label, to] = ['type', 'name_or_index', 'to_node'].map((field) => edgeFields.indexOf(field));
  const total = nodes.length / n;
  const first = new Uint32Array(total + 1);
  for (let i = 0; i < total; i++) first[i + 1] = first[i] + nodes[i * n + size];
  const named = (edge: number): string => (['element', 'hidden'].includes(types[edges[edge * e + type]]) ? `[${edges[edge * e + label]}]` : strings[edges[edge * e + label]]);
  const nameOf = (node: number): string => strings[nodes[node * n + name]];

  const isPreview = (node: number): boolean => {
    for (let edge = first[node]; edge < first[node + 1]; edge++) if (types[edges[edge * e + type]] === 'property' && named(edge) === PREVIEW) return true;
    return false;
  };

  // From the roots, each object by the shortest way.
  const from = new Int32Array(total).fill(-1);
  const by = new Int32Array(total).fill(-1);
  const queue = [0];
  from[0] = 0;
  for (const node of queue) {
    if (PRESSED.test(nameOf(node)) || isPreview(node)) continue;
    for (let edge = first[node]; edge < first[node + 1]; edge++) {
      const next = edges[edge * e + to] / n;
      if (from[next] !== -1 || types[edges[edge * e + type]] === 'weak') continue;
      // A WeakMap does not hold its values: their keys do.
      const table = / pair in WeakMap \(table @(\d+)\)/.exec(named(edge));
      if (table && Number(table[1]) === nodes[node * n + id]) continue;
      from[next] = node;
      by[next] = edge;
      queue.push(next);
    }
  }

  const marks = new Map<string, number>();
  for (let node = 0; node < total; node++) {
    if (nameOf(node) !== 'FlexMark') continue;
    for (let edge = first[node]; edge < first[node + 1]; edge++) if (/^mark\d+$/.test(named(edge))) marks.set(named(edge), node);
  }
  const ways = Array.from({ length: count }, (_, i) => {
    const mark = marks.get(`mark${i}`);
    // Without a mark, it was already let go of.
    if (mark === undefined || from[mark] === -1) return null;
    const way: string[] = [];
    for (let node = mark; node !== 0; node = from[node]) way.push(`${named(by[node])} → ${nameOf(node).replace(/\s+/g, ' ').slice(0, 100)}`);
    return way.reverse().join('\n');
  });
  if (!ways.pop()?.includes('flexHeld')) throw new Error('What the window holds was not found in the picture of the memory.');
  return ways;
}

/**
 * Waits for what `refs` (the code of an array of WeakRef) points to to leave the memory. `left` is how many did not,
 * and `held` has the way to each one that something besides Chromium holds.
 */
export async function forgotten(app: Obsidian, refs: string, ms = 5000): Promise<{ left: number; held: string[] }> {
  const there = `${refs}.map((ref) => ref.deref()).filter((one) => one)`;
  let left = -1;
  // Obsidian draws, saves and lets go of what was closed a little later.
  for (const end = Date.now() + ms; left !== 0 && Date.now() < end; ) {
    await sleep(250);
    await app.send('HeapProfiler.collectGarbage');
    left = await app.eval<number>(`${there}.length`);
  }
  const ways = left > 0 ? await holders(app, there) : [];
  return { left, held: ways.filter((way) => way !== null) };
}

async function picture(app: Obsidian): Promise<Snapshot> {
  const chunks: string[] = [];
  const stop = app.listen('HeapProfiler.addHeapSnapshotChunk', (params) => chunks.push(String(params.chunk)));
  try {
    await app.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  } finally {
    stop();
  }
  return JSON.parse(chunks.join('')) as Snapshot;
}
