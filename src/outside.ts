/**
 * What another plugin does can fail, and nothing of this one may depend on it. Every call to one goes through here: what
 * fails is caught, and after some failures in a row the integration turns itself off. Pure, so it runs under plain Node.
 */

/** The failures in a row that turn an integration off. */
export const MOST_FAILURES = 3;

/** How long a call to another plugin can take, in milliseconds. */
export const PATIENCE = 5000;

export interface Outlet {
  on: () => boolean;
  /** One failure: a short notice. */
  failed: (error: unknown) => void;
  /** The last one: the setting goes off, and the person can turn it on again. */
  turnOff: (error: unknown) => void;
}

export class Outside {
  private failures = 0;
  private readonly outlet: Outlet;

  constructor(outlet: Outlet) {
    this.outlet = outlet;
  }

  get on(): boolean {
    return this.outlet.on();
  }

  /** It worked: the count starts again. */
  worked(): void {
    this.failures = 0;
  }

  failed(error: unknown): void {
    // What was still on its way when it went off is not told twice.
    if (!this.on) return;
    this.failures++;
    if (this.failures < MOST_FAILURES) this.outlet.failed(error);
    else {
      this.failures = 0;
      this.outlet.turnOff(error);
    }
  }

  /** Runs what touches the other plugin; what fails counts, and gives `fallback`. */
  attempt<T, U>(work: () => T, fallback: U): T | U {
    try {
      return work();
    } catch (e) {
      this.failed(e);
      return fallback;
    }
  }
}

/** Waits for `work`, but not for more than `ms`. */
export function within<T>(work: Promise<T>, ms = PATIENCE): Promise<T> {
  let timer: number | undefined;
  const late = new Promise<never>((_, fail) => (timer = window.setTimeout(() => fail(new Error(`No answer in ${ms / 1000} seconds.`)), ms)));
  return Promise.race([work, late]).finally(() => window.clearTimeout(timer));
}
