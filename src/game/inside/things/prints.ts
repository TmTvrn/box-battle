import type { Box } from "@/engine/shapes";
import { L, R, SIZE } from "@/game/tuning";
import type { Game } from "@/game/game";
import { other, type Side } from "../side";
import type { Belt } from "./belt";
import { PEELS, PRINT_H, Print } from "./print";
import type { Bite, Thing } from "./thing";

/** One that THE STAMP has left, and how it is getting on. */
export interface Mark extends Print {
  side: Side;
  /** Seconds since it was printed. Less than nothing, while it is only amber. */
  age: number;
  /** Seconds that it was amber for: it comes out from under him, and nobody is ever standing in it when it does. */
  seeps: number;
  /** Seconds that it is wet for, and that it is dry for after that. */
  wets: number;
  lasts: number;
  /** How long it takes the ink to get through the page, or 0 if it won't. */
  soaks: number;
  /** It is on the belt, and goes where that goes. */
  rides: boolean;
}

/** Seconds of amber on the other side before it comes through. */
const COMES = 0.85;

/**
 * Everything that he has printed. It is wet, and it dries; and by the time that it has, the same thing is coming through the
 * page, on the side that you may have gone to because it was safer there.
 */
export class Prints implements Thing {
  readonly kind = "prints";
  readonly side = "both" as const;
  all: Mark[] = [];

  constructor(
    private readonly g: Game,
    /** The floor, in front and behind. */
    private readonly floor: readonly Belt[]
  ) {}

  add(
    x: number,
    y: number,
    w: number,
    side: Side,
    o: { wets: number; lasts: number; seeps?: number; soaks?: number; rides?: boolean }
  ): Mark {
    // One on top of another is the same as one.
    for (const m of this.all) if (m.side === side && Math.abs(m.x - x) < w * 0.6 && Math.abs(m.y - y) < PRINT_H) this.end(m);
    const mark = Object.assign(new Print(x, y, w, side) as Mark, {
      age: -(o.seeps ?? 0),
      seeps: o.seeps ?? 0,
      covered: !!o.seeps,
      wets: o.wets,
      lasts: o.lasts,
      soaks: o.soaks ?? 0,
      rides: o.rides ?? false,
    });
    this.all.push(mark);
    return mark;
  }

  /** What is on its way through, and how far it has got: 0 to 1. */
  coming(m: Mark): number {
    return m.soaks && m.age > m.soaks - COMES ? Math.min(1, (m.age - m.soaks + COMES) / COMES) : 0;
  }

  /** What is on its way out from under him, and how far it has got. */
  seeping(m: Mark): number {
    return m.age < 0 ? 1 + m.age / m.seeps : 0;
  }

  /** None of it hurts anybody any more. */
  blot(): void {
    for (const m of this.all) {
      m.age = Math.max(m.age, m.wets);
      m.soaks = 0;
    }
  }

  /** Off the page, now. */
  private end(m: Mark): void {
    m.age = Math.max(m.age, m.wets + m.lasts);
  }

  update(dt: number): void {
    const { page } = this.g.inside;
    let changed = false;
    for (const m of [...this.all]) {
      const stood = m.stands;
      m.age += dt;
      m.covered = m.age < 0;
      m.wet = Math.max(0, Math.min(1, 1 - m.age / m.wets));
      m.dry = Math.max(0, m.age - m.wets);
      m.peeled = Math.max(0, Math.min(1, 1 - (m.wets + m.lasts - m.age) / PEELS));
      if (m.rides) {
        const by = this.floor.find((b) => b.side === m.side)!.v * dt;
        m.x += by;
        m.leaf.dx = by;
        // Round the end of the belt, and gone.
        if (m.x < L || m.x > R) m.peeled = 1;
      }
      m.leaf.x = m.leaf.tx = m.x - m.w / 2;
      if (m.soaks && m.age >= m.soaks) {
        m.soaks = 0;
        this.add(m.x, m.y, m.w, other(m.side), { wets: m.wets, lasts: m.lasts, rides: m.rides });
        this.g.dust(m.x, m.y + PRINT_H, 3);
      }
      if (m.stands !== stood) {
        changed = true;
        if (m.stands) page.leaves.push(m.leaf);
        else page.leaves = page.leaves.filter((s) => s !== m.leaf);
      }
    }
    this.all = this.all.filter((m) => m.peeled < 1);
    if (changed) page.refresh();
  }

  touch(b: Box, side: Side): Bite | null {
    for (const m of this.all) {
      const it = m.touch(b, side);
      if (it) return it;
    }
    return null;
  }

  bounds(): Box {
    return { x0: 0, x1: SIZE, y0: 0, y1: SIZE };
  }
}
