import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { SIZE } from "@/game/tuning";
import type { Thing } from "./thing";

/** Seconds from one to the next, how long before the first, and how long it takes to go by. */
const [LAP, FIRST, TAKES] = [13, 3.2, 3.4];

/** Something with fingers has gone across the light. It is outside, and it is only the shadow of it. */
export class Shade implements Thing {
  readonly kind = "shade";
  readonly side = "both" as const;
  readonly behind = true as const;
  /** How far over it is, 0 to 1, or nothing; and which way it is going this time. */
  u = 0;
  way: 1 | -1 = 1;

  constructor(readonly g: Game) {}

  update(_: number, t: number): void {
    const n = Math.floor((t - FIRST) / LAP);
    const u = (t - FIRST - n * LAP) / TAKES;
    this.u = n < 0 || u > 1 ? 0 : u;
    this.way = n % 2 ? -1 : 1;
  }

  /** Wherever the window is. */
  bounds(): Box {
    const { x, y } = this.g.cam;
    return { x0: x, x1: x + SIZE, y0: y, y1: y + SIZE };
  }
}
