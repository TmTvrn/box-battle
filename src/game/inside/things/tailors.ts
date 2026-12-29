import { clamp } from "@/engine/math";
import type { Box } from "@/engine/shapes";
import { FIGURE } from "../bosses/boss";
import { smooth } from "../bosses/moves";
import type { BladePose } from "../bosses/poses";
import { DOWN, POINT } from "../bosses/shears/blade";
import type { Thing } from "./thing";

/** One of THE SHEARS, about the place, and with his edge put away. */
export const tailor = (which: 0 | 1): BladePose => ({ ...FIGURE, which, a: DOWN, sharp: 0, side: "both", face: which ? -1 : 1 });

/**
 * The two of them at work, a long way in. They bow; one of them goes over, and through the thread on the way, while the other goes
 * under; and what was on it comes down between them. Then it is wound up again, and it is the other one's turn. It is exactly what
 * there is to be done in here, and nobody has said so.
 */
export interface TailorsPlan {
  /** The middle of it, and what they stand on. */
  x: number;
  y: number;
  /** How large they are, that far away; how far each of them stands from the middle; and how high what hangs there hangs. */
  size: number;
  wide: number;
  high: number;
  from?: number;
}

/** Seconds: when the bow is over, when he goes, when he gets there, when it has been wound up again; and all of it. */
const BOWED = 1.5;
const GOES = 1.95;
const THERE = 2.75;
const THANKS = [3.3, 4.5] as const;
const WINDS = [4.7, 6.2] as const;
const LAP = 6.8;
/** When the thread is cut, and how long what was on it takes to come down. */
export const CUT = 2.32;
const FALLS = 0.34;

/** There and back, once. */
const nod = (t: number, from: number, to: number): number => Math.sin(clamp((t - from) / (to - from)) * Math.PI) ** 0.8;

export class Tailors implements Thing {
  readonly kind = "tailors";
  readonly side = "both" as const;
  readonly behind = true as const;
  readonly both = [tailor(0), tailor(1)] as const;
  /** How far down it is, from 0 to 1, and how long ago the thread was cut, if it hasn't been wound up. */
  down = 0;
  since: number | null = null;

  constructor(readonly plan: TailorsPlan) {
    this.update(0, 0);
  }

  update(_: number, time: number): void {
    const { x, y, size, wide } = this.plan;
    const all = (time + (this.plan.from ?? 0)) / LAP;
    const n = Math.floor(all);
    const t = (all - n) * LAP;
    this.since = t > CUT && t < WINDS[0] ? t - CUT : null;
    const fell = clamp((t - CUT) / FALLS) ** 2;
    this.down = t < WINDS[0] ? fell : 1 - smooth(clamp((t - WINDS[0]) / (WINDS[1] - WINDS[0])));
    const u = clamp((t - GOES) / (THERE - GOES));
    for (const [i, p] of this.both.entries()) {
      // They change places every time.
      const home = i === n % 2 ? -1 : 1;
      const cuts = i === n % 2;
      const at = home * (1 - 2 * smooth(u));
      const inward = -Math.sign(at) || home;
      p.face = inward;
      const crouch = nod(t, BOWED, GOES + 0.1);
      const landed = u >= 1 ? Math.exp(-(t - THERE) * 9) : 0;
      // To each other; and then whoever only went under says how well it was done.
      const bow = nod(t, 0.2, BOWED) * 0.62 + (cuts ? -0.16 : 0.72) * nod(t, ...THANKS);
      p.a = DOWN - inward * (bow - (cuts ? crouch * 0.34 : 0));
      if (cuts && u > 0 && u < 1) p.a = DOWN + home * smooth(u) * Math.PI * 2;
      const up = Math.sin(u * Math.PI) * (cuts ? this.plan.high * 0.72 : 26 * size);
      const foot = { x: x + at * wide, y: y - up + (cuts ? crouch * 10 * size * (u ? 0 : 1) : 0) };
      p.x = foot.x - Math.cos(p.a) * POINT * size;
      p.y = foot.y - Math.sin(p.a) * POINT * size;
      // In the air he goes round his own middle, and not his point.
      if (cuts && u > 0 && u < 1) [p.x, p.y] = [foot.x, foot.y - POINT * size];
      p.sy = 1 - 0.1 * landed;
      p.sx = 1 + 0.08 * landed;
      const watching = t > CUT - 0.3;
      p.lookX = watching && Math.abs(at) > 0.2 ? inward * 0.8 : inward;
      p.lookY = this.since !== null ? 0.5 : t > WINDS[0] ? -0.7 : 0;
      p.open = t > THANKS[0] && t < THANKS[1] && !cuts ? 0.4 : 1;
    }
  }

  bounds(): Box {
    const { x, y, size, wide, high } = this.plan;
    const far = wide + 260 * size;
    return { x0: x - far, x1: x + far, y0: y - high - 260 * size, y1: y + 40 };
  }
}
