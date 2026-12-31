/**
 * Runs the built plugin in a real Obsidian, apart from the one of the person: a profile and a
 * copy of `tests/vault` of their own, in a temporary folder, driven by the DevTools protocol.
 * No vault, setting or window of the person is touched.
 */
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
export const PLUGIN = 'flex-dice-roller';

/** Where Obsidian is installed; `OBSIDIAN_PATH` wins. */
function executable(): string {
  const places = [
    process.env.OBSIDIAN_PATH,
    join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Obsidian', 'Obsidian.exe'),
    '/Applications/Obsidian.app/Contents/MacOS/Obsidian',
    '/usr/bin/obsidian',
  ];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('Obsidian was not found. Set OBSIDIAN_PATH to its program.');
  return found;
}

/** The newest version the person already downloaded, so the test runs with it and nothing is downloaded. */
function newestApp(): string | null {
  const folder = process.platform === 'win32' ? join(process.env.APPDATA ?? '', 'obsidian') : process.platform === 'darwin' ? join(homedir(), 'Library', 'Application Support', 'obsidian') : join(homedir(), '.config', 'obsidian');
  if (!existsSync(folder)) return null;
  const files = readdirSync(folder).filter((f) => /^obsidian-[\d.]+\.asar$/.test(f));
  files.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const last = files.pop();
  return last ? join(folder, last) : null;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A port nobody uses, given by the system: files that run at the same time must not share a window. */
function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });
}

export interface StartOptions {
  /** `data.json` of the plugin before it loads. */
  data?: unknown;
  /** Other files in the folder of the plugin before it loads, by name. */
  files?: Record<string, string>;
  /** The folder with the notes to start from; `tests/vault`, when there is none. */
  vault?: string;
  /** More notes for the vault, by path. */
  notes?: Record<string, string>;
  /** The folder with the build to open; this one, when there is none. */
  build?: string;
  /** Folders with other plugins, to be turned on too. */
  plugins?: string[];
  /** The language of the interface. */
  language?: string;
}

export class Obsidian {
  readonly folder: string;
  readonly vault: string;
  private child: ChildProcess | null = null;
  private port = 0;
  private socket: WebSocket | null = null;
  private next = 0;
  /** Why the window answers no more; null while it does. */
  private lost: Error | null = null;
  private waiting = new Map<number, { done: (value: unknown) => void; fail: (error: Error) => void }>();
  /** Errors of the console and exceptions nobody caught, since the start. */
  readonly errors: string[] = [];

  private constructor() {
    this.folder = mkdtempSync(join(tmpdir(), 'flex-dice-roller-'));
    this.vault = join(this.folder, 'vault');
  }

  static async start(options: StartOptions = {}): Promise<Obsidian> {
    const app = new Obsidian();
    try {
      app.prepare(options);
      await app.open(options.language ?? 'en');
      // The 3D dice and the formula start on, and only the tests about them have them.
      const { data, build } = options;
      const off = Object.entries({ dice3d: 'off', showFormula: false }).filter(([key]) => !(data && key in (data as object)));
      if (!build && off.length > 0) {
        const plugin = `app.plugins.plugins['${PLUGIN}']`;
        const drawn = await app.eval<number>(`(async () => { const p = ${plugin}; const { epoch } = p.notes; Object.assign(p.settings, ${JSON.stringify(Object.fromEntries(off))}); await p.saveSettings(); return epoch; })()`);
        // New settings draw the open notes again a moment later, and a test that began before it would see a note with no rolls.
        await app.until(`${plugin}.notes.epoch > ${drawn}`);
      }
      return app;
    } catch (e) {
      await app.close();
      throw e;
    }
  }

  private prepare({ data, files = {}, notes = {}, vault = join(ROOT, 'tests', 'vault'), build = ROOT, plugins = [] }: StartOptions): void {
    cpSync(vault, this.vault, { recursive: true });
    const plugin = this.pluginFolder;
    mkdirSync(plugin, { recursive: true });
    for (const file of ['main.js', 'manifest.json', 'styles.css']) cpSync(join(build, file), join(plugin, file));
    for (const [name, text] of Object.entries(files)) writeFileSync(join(plugin, name), text);
    for (const [path, text] of Object.entries(notes)) writeFileSync(join(this.vault, path), text);
    if (data !== undefined) writeFileSync(join(plugin, 'data.json'), JSON.stringify(data));
    const others = plugins.map((from) => {
      const { id } = JSON.parse(readFileSync(join(from, 'manifest.json'), 'utf8')) as { id: string };
      cpSync(from, join(this.vault, '.obsidian', 'plugins', id), { recursive: true });
      return id;
    });
    writeFileSync(join(this.vault, '.obsidian', 'community-plugins.json'), JSON.stringify([PLUGIN, ...others]));
    const profile = this.profile;
    mkdirSync(profile, { recursive: true });
    writeFileSync(join(profile, 'obsidian.json'), JSON.stringify({ vaults: { flextest: { path: this.vault, ts: Date.now(), open: true } }, updateDisabled: true }));
    const app = newestApp();
    if (app) cpSync(app, join(profile, app.split(/[\\/]/).pop()!));
  }

  private get profile(): string {
    return join(this.folder, 'profile');
  }

  get pluginFolder(): string {
    return join(this.vault, '.obsidian', 'plugins', PLUGIN);
  }

  private async open(language: string): Promise<void> {
    const port = await freePort();
    this.port = port;
    this.child = spawn(executable(), [`--user-data-dir=${this.profile}`, `--remote-debugging-port=${port}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], { stdio: 'ignore' });
    let url = '';
    for (let i = 0; i < 80 && !url; i++) {
      await sleep(250);
      try {
        const pages = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
        url = pages.find((p) => p.type === 'page' && p.url.includes('index.html'))?.webSocketDebuggerUrl ?? '';
      } catch {
        // Not listening yet.
      }
    }
    if (!url) throw new Error('Obsidian did not open.');
    const socket = new WebSocket(url);
    this.socket = socket;
    await new Promise<void>((done, fail) => {
      socket.onopen = () => done();
      socket.onerror = () => fail(new Error('The DevTools connection failed.'));
    });
    socket.onmessage = (m) => this.receive(String(m.data));
    socket.onclose = () => this.lose('The window of Obsidian closed.');
    this.listen('Inspector.targetCrashed', () => this.lose('The window of Obsidian crashed.'));
    await this.send('Inspector.enable');
    await this.send('Runtime.enable');
    await this.send('Page.enable');
    await this.lessMotion(false);
    await this.until('window.app?.workspace?.layoutReady === true', 20000);
    // A window that reloads in the middle of the first write of this file leaves it cut.
    for (let i = 0; i < 60 && !this.isWritten('core-plugins.json'); i++) await sleep(50);
    // The vault is ours, so its plugins are trusted without the question. Both values are read when the window loads.
    await this.eval(`localStorage.setItem('enable-plugin-' + app.appId, 'true'); localStorage.setItem('language', ${JSON.stringify(language)}); window.old = true; location.reload()`);
    await this.until(`!window.old && window.app?.workspace?.layoutReady === true && !!app.plugins.plugins[${JSON.stringify(PLUGIN)}]`, 20000);
  }

  /**
   * Waits until the window can be loaded again. Obsidian writes its settings about a second after it opens, and each
   * file is empty for a moment: loaded then, it would open with no plugin.
   */
  async settled(): Promise<void> {
    await this.until('performance.now() > 2500');
    const files = ['app.json', 'appearance.json', 'community-plugins.json', 'core-plugins.json'].filter((name) => existsSync(join(this.vault, '.obsidian', name)));
    for (let i = 0; i < 100 && !files.every((name) => this.isWritten(name)); i++) await sleep(50);
  }

  /** Is this file of the configuration there, whole, and no longer being written? */
  private isWritten(name: string): boolean {
    try {
      const path = join(this.vault, '.obsidian', name);
      JSON.parse(readFileSync(path, 'utf8'));
      return Date.now() - statSync(path).mtimeMs > 500;
    } catch {
      return false;
    }
  }

  private readonly listeners = new Set<{ method: string; run: (params: Record<string, unknown>) => void }>();

  /** Calls `run` at each event `method` of the DevTools, until what it gives is called. */
  listen(method: string, run: (params: Record<string, unknown>) => void): () => void {
    const listener = { method, run };
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  private receive(data: string): void {
    const m = JSON.parse(data) as { id?: number; method?: string; params?: Record<string, unknown>; result?: unknown; error?: { message: string } };
    if (m.id !== undefined) {
      const w = this.waiting.get(m.id);
      this.waiting.delete(m.id);
      if (m.error) w?.fail(new Error(m.error.message));
      else w?.done(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = (m.params as { exceptionDetails: { text: string; exception?: { description?: string } } }).exceptionDetails;
      this.errors.push(d.exception?.description ?? d.text);
    } else if (m.method === 'Runtime.consoleAPICalled') {
      const p = m.params as { type: string; args: { value?: unknown; description?: string }[] };
      if (p.type === 'error') this.errors.push(p.args.map((a) => String(a.value ?? a.description)).join(' '));
    }
    for (const { method, run } of this.listeners) if (method === m.method) run(m.params ?? {});
  }

  /** Nothing else will be answered: without this, a test would wait forever. */
  private lose(why: string): void {
    this.lost ??= new Error(why);
    for (const { fail } of this.waiting.values()) fail(this.lost);
    this.waiting.clear();
  }

  send(method: string, params: object = {}): Promise<unknown> {
    if (this.lost) return Promise.reject(this.lost);
    const id = ++this.next;
    return new Promise((done, fail) => {
      this.waiting.set(id, { done, fail });
      this.socket?.send(JSON.stringify({ id, method, params }));
    });
  }

  /** Runs JavaScript in the window and gives its value, waiting for a promise. */
  async eval<T = unknown>(code: string): Promise<T> {
    const r = (await this.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true })) as { result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } };
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  /** Waits for a condition of the window, which can be a promise. */
  async until(condition: string, ms = 6000): Promise<void> {
    const end = Date.now() + ms;
    for (;;) {
      if (await this.eval<boolean>(`(async () => !!(await (${condition})))()`).catch(() => false)) return;
      if (this.lost) throw this.lost;
      if (Date.now() > end) throw new Error(`Waited for too long: ${condition}`);
      await sleep(50);
    }
  }

  /** Opens a note, in Live Preview (`live`) or in reading view (`read`). */
  async note(path: string, mode: 'live' | 'read' = 'read'): Promise<void> {
    await this.eval(`(async () => {
      const leaf = app.workspace.getLeaf(false);
      await leaf.openFile(app.vault.getAbstractFileByPath(${JSON.stringify(path)}), { state: { mode: ${JSON.stringify(mode === 'read' ? 'preview' : 'source')}, source: false } });
    })()`);
    await sleep(300);
  }

  /** Opens a note and rolls what was not rolled in it, as if each roll had been clicked, but with no entry in the history. */
  async rolled(path: string, mode: 'live' | 'read' = 'read'): Promise<void> {
    await this.note(path, mode);
    await this.eval(`(async () => {
      const p = app.plugins.plugins['${PLUGIN}'];
      const text = await app.vault.read(app.vault.getAbstractFileByPath(${JSON.stringify(path)}));
      p.rolls.renew(${JSON.stringify(path)} + '\\u0000', p.notes.rollsOf(${JSON.stringify(path)}, text), (state) => state.data !== null || state.kept !== null);
    })()`);
    await sleep(200);
  }

  /** The middle of the element, in pixels of the window, once it does not move: a panel that opens moves the lines of a note. */
  private async middle(selector: string, index = 0): Promise<{ x: number; y: number }> {
    const find = () => this.eval<{ x: number; y: number } | null>(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.getClientRects().length)[${index}];
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getClientRects()[0];
      return { x: r.x + Math.min(r.width / 2, 40), y: r.y + r.height / 2 };
    })()`);
    for (let last = await find(), i = 0; ; i++) {
      await sleep(60);
      const at = await find();
      if (!at) throw new Error(`Nothing on the screen for ${selector} (${index}).`);
      if (i === 20 || (last && Math.abs(last.x - at.x) < 1 && Math.abs(last.y - at.y) < 1)) return at;
      last = at;
    }
  }

  async click(selector: string, index = 0, options: { button?: 'left' | 'right'; modifiers?: number } = {}): Promise<void> {
    const at = await this.middle(selector, index);
    const button = options.button ?? 'left';
    const rest = { ...at, button, clickCount: 1, modifiers: options.modifiers ?? 0 };
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...rest });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...rest });
    await sleep(120);
  }

  /** The window has the focus of the keyboard for its page, also when the person works in another one meanwhile. */
  async keepFocus(): Promise<void> {
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  }

  async hover(selector: string, index = 0): Promise<void> {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...(await this.middle(selector, index)) });
  }

  /** A finger on the element, for `ms`. */
  async touch(selector: string, index = 0, ms = 60): Promise<void> {
    const at = await this.middle(selector, index);
    await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await sleep(ms);
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(150);
  }

  async key(key: string, options: { modifiers?: number; text?: string } = {}): Promise<void> {
    const codes: Record<string, number> = { Enter: 13, Escape: 27, Tab: 9, ' ': 32, ArrowRight: 39, ArrowLeft: 37, ContextMenu: 93 };
    const base = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0), modifiers: options.modifiers ?? 0 };
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(options.text ? { text: options.text } : {}) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(80);
  }

  /** Whether the system asks for less motion: a computer that is used from another one does, and the tests must not depend on it. */
  async lessMotion(on: boolean): Promise<void> {
    await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] });
  }

  /** Turns on the emulation of a phone, or goes back to the computer. */
  async phone(on: boolean): Promise<void> {
    if (on) await this.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    else await this.send('Emulation.clearDeviceMetricsOverride');
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: on });
    await this.settled();
    await this.eval(`app.emulateMobile(${on})`);
    await sleep(1500);
    await this.until('window.app?.workspace?.layoutReady === true');
    await this.until(`!!app.plugins.plugins[${JSON.stringify(PLUGIN)}]`);
  }

  /** Of the whole window, or of the part `clip`. */
  async screenshot(name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<string> {
    const { data } = (await this.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 2 } } : {}) })) as { data: string };
    const folder = process.env.SHOTS ?? join(this.folder, 'shots');
    mkdirSync(folder, { recursive: true });
    const path = join(folder, `${name}.png`);
    writeFileSync(path, Buffer.from(data, 'base64'));
    return path;
  }

  /** Pictures of the part `clip`, one after the other, while `work` runs; `frames.txt` has them and their times, for ffmpeg. */
  async film(name: string, clip: { x: number; y: number; width: number; height: number }, work: () => Promise<void>): Promise<void> {
    const folder = join(process.env.SHOTS ?? join(this.folder, 'shots'), `${name}-frames`);
    mkdirSync(folder, { recursive: true });
    const frames: { file: string; at: number }[] = [];
    let running = true;
    const taking = (async () => {
      while (running) {
        const at = Date.now();
        const { data } = (await this.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 }, optimizeForSpeed: true })) as { data: string };
        const file = `${String(frames.length).padStart(4, '0')}.png`;
        writeFileSync(join(folder, file), Buffer.from(data, 'base64'));
        frames.push({ file, at });
      }
    })();
    await work();
    running = false;
    await taking;
    const lines = frames.map(({ file, at }, i) => `file '${file}'\nduration ${(((frames[i + 1]?.at ?? at + 50) - at) / 1000).toFixed(3)}`);
    writeFileSync(join(folder, 'frames.txt'), `${lines.join('\n')}\n`);
  }

  /** A picture of another window of the program, such as the one of the players. */
  async otherWindow(name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
    const pages = (await (await fetch(`http://127.0.0.1:${this.port}/json`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
    const page = pages.find((p) => p.type === 'page' && !p.url.includes('index.html'));
    if (!page) throw new Error('There is no other window.');
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise<void>((done) => (socket.onopen = () => done()));
    const answer = new Promise<{ result: { data: string } }>((done) => (socket.onmessage = (m) => done(JSON.parse(String(m.data)) as { result: { data: string } })));
    socket.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) } }));
    const folder = process.env.SHOTS ?? join(this.folder, 'shots');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${name}.png`), Buffer.from((await answer).result.data, 'base64'));
    socket.close();
  }

  /** Closes the program and deletes the temporary folder, which only has what `prepare` and Obsidian put there. */
  async close(): Promise<void> {
    const child = this.child;
    if (child && child.exitCode === null) {
      const gone = new Promise<void>((done) => child.once('exit', () => done()));
      void this.send('Browser.close').catch(() => undefined);
      await Promise.race([gone, sleep(4000)]);
      if (child.exitCode === null) child.kill();
      await Promise.race([gone, sleep(2000)]);
    }
    this.socket?.close();
    try {
      rmSync(this.folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      // A file still in use stays in the temporary folder of the system.
    }
  }
}
