import type { Box } from "@/engine/shapes";
import { slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import type { Where } from "../side";
import type { Thing } from "./thing";

/** How far off the page something is put when it isn't anywhere. */
export const AWAY = -99999;
/** Falling off the end, in units a second a second: slower than you would, so that there is time to get off. */
const FALLS = 1100;
/** Seconds to come to pieces in. */
const BREAKS = 0.3;

/** One stretch of the way they go: so far along in so many seconds, and perhaps up or down as well; or a drop, which takes as long as it takes. */
export type Leg = { dx: number; dy?: number; s: number } | { drop: number };

export interface ParcelsPlan {
  /** Where the first corner of one is when it sets out, */
  x: number;
  y: number;
  w: number;
  h: number;
  side: Where;
  legs: readonly Leg[];
  /** and seconds from one to the next. */
  every: number;
  /** How many seconds before you came in the first of them set out. */
  from?: number;
  /** Hung from a line at this height, and not standing on a belt. You can jump up through those. */
  line?: number;
  /** They come out from behind here, whichever way they are going. */
  hatch?: number;
  /** They go straight up, on a cord, and this is what they come up from behind. You can jump up through those as well. */
  sill?: number;
}

/** One of them, on its way. */
export interface Parcel {
  leaf: Leaf;
  /** Where to draw it, which is still somewhere when it is in pieces. */
  x: number;
  y: number;
  /** Which of them it is, so that no two are quite alike. */
  n: number;
  /** Still on the line. */
  hung: boolean;
  /** How far gone to pieces, 0 to 1. */
  broken: number;
}

const lasts = (l: Leg): number => ("drop" in l ? Math.sqrt((2 * l.drop) / FALLS) : l.s);

/** Parcels, one after another for ever: along on a belt or on a line, and off the end of it. */
export class Parcels implements Thing {
  readonly kind = "parcels";
  readonly side: Where;
  readonly leaves: Leaf[];
  readonly all: Parcel[];
  /** Seconds from setting out to the end. */
  private readonly life: number;

  constructor(readonly plan: ParcelsPlan) {
    const { side, w, h, legs, every, line, sill } = plan;
    this.side = side;
    this.life = legs.reduce((s, l) => s + lasts(l), 0);
    const n = Math.ceil((this.life + BREAKS + 0.1) / every);
    this.all = Array.from({ length: n }, (_, i) => ({
      leaf: { ...slab(`parcel${i}`, "here", line === undefined && sill === undefined, AWAY, plan.y, w, h), side, bare: true },
      x: AWAY,
      y: 0,
      n: i,
      hung: false,
      broken: 0,
    }));
    this.leaves = this.all.map((p) => p.leaf);
    this.update(0, 0);
    for (const s of this.leaves) s.dx = 0;
  }

  update(_: number, t: number): void {
    const { every, from = 0 } = this.plan;
    const round = every * this.all.length;
    for (const p of this.all) this.put(p, (((t + from - p.n * every) % round) + round) % round);
  }

  /** Where one is, this long after it set out. Whoever is on it goes too, but not when it is taken round to the beginning again. */
  private put(p: Parcel, since: number): void {
    let { x, y } = this.plan;
    let left = since;
    p.hung = this.plan.line !== undefined;
    for (const l of this.plan.legs) {
      const s = Math.min(left, lasts(l));
      if ("drop" in l) {
        // Whatever comes after this, it isn't on a string.
        if (s > 0) p.hung = false;
        y += (FALLS * s * s) / 2;
      } else {
        x += (l.dx * s) / l.s;
        y += ((l.dy ?? 0) * s) / l.s;
      }
      left -= s;
      if (left <= 0) break;
    }
    const gone = since >= this.life;
    p.broken = Math.min(1, Math.max(0, since - this.life) / BREAKS);
    const { leaf } = p;
    const was = leaf.x;
    leaf.x = leaf.tx = gone ? AWAY : x;
    leaf.y = leaf.ty = y;
    leaf.dx = gone || was === AWAY ? 0 : x - was;
    [p.x, p.y] = [x, y];
  }

  bounds(): Box {
    const { x, y, w, h, legs, line } = this.plan;
    let [x0, x1, y0, y1] = [x, x, line ?? y, y];
    for (const l of legs) {
      if ("drop" in l) y1 += l.drop;
      else {
        [x0, x1] = [Math.min(x0, x + l.dx, x0 + l.dx), Math.max(x1, x + l.dx, x1 + l.dx)];
        [y0, y1] = [y0 + Math.min(0, l.dy ?? 0), y1 + Math.max(0, l.dy ?? 0)];
      }
    }
    return { x0: x0 - 30, x1: x1 + w + 30, y0: Math.min(y, y0) - 30, y1: y1 + h + 30 };
  }
}
