import type { Box } from "@/engine/shapes";
import { CELL } from "@/game/tuning";
import type { Thing } from "./thing";

/** What has been left lying about, at the back, where nobody goes. It never does anything, and there is no standing on it. */
export type Lost = "button" | "stack" | "reels" | "hank" | "pins" | "gears" | "square" | "net" | "curve" | "plan";

export class Kept implements Thing {
  readonly kind = "kept";
  readonly side = "both" as const;
  readonly behind = true as const;
  readonly x: number;
  readonly y: number;

  /** The middle of it, in letters, as the room is; about how large it is, from there to the edge; and which way up. */
  constructor(
    readonly what: Lost,
    x: number,
    y: number,
    readonly size: number,
    readonly a = 0
  ) {
    [this.x, this.y] = [x * CELL, y * CELL];
  }

  update(): void {}

  bounds(): Box {
    const r = this.size * 1.5;
    return { x0: this.x - r, x1: this.x + r, y0: this.y - r, y1: this.y + r };
  }
}
