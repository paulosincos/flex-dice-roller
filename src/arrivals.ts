/** The rolls that were just made, which the history shows once as new. Pure, so it runs under plain Node. */

/** How long a new card of the history shows that it is new, in milliseconds. It is in `styles.css` too. */
export const ENTERING = 1200;

/** How long a roll that was made with no dice tray in sight waits for one, in milliseconds. */
export const WAITING = 60 * 1000;

export class Arrivals {
  /** When each roll was made, and when a dice tray first showed it, by the id of its entry. */
  private readonly rolls = new Map<string, { made: number; seen?: number }>();

  add(id: string, now: number): void {
    for (const [old, { made }] of this.rolls) if (now - made > WAITING + ENTERING) this.rolls.delete(old);
    this.rolls.set(id, { made: now });
  }

  /** For a dice tray that is in sight: the rolls that it shows as new, with how long ago each one was first seen, in milliseconds. */
  show(now: number): ReadonlyMap<string, number> {
    const entering = new Map<string, number>();
    for (const [id, roll] of this.rolls) {
      if (roll.seen === undefined && now - roll.made <= WAITING) roll.seen = now;
      const past = now - (roll.seen ?? -Infinity);
      if (past < ENTERING) entering.set(id, past);
      else this.rolls.delete(id);
    }
    return entering;
  }
}
