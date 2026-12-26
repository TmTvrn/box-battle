import type { Box } from "@/engine/shapes";
import { CELL } from "@/game/tuning";
import { slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import type { Side } from "../side";
import type { Thing } from "./thing";

/** A belt on two rollers, that carries whoever stands on it. There is one on each side of the page, and the one behind goes the other way. */
export class Belt implements Thing {
  readonly kind = "belt";
  readonly built = true as const;
  readonly leaves: Leaf[];
  /** How far it has gone, for drawing. */
  run = 0;
  /** It is about to go some other way: 0 to 1. The slats of it shiver. */
  shiver = 0;

  /** The one on the other side of the page, that goes the other way. */
  over: Belt | null = null;

  constructor(
    readonly side: Side,
    readonly x: number,
    readonly y: number,
    readonly w: number,
    /** Units a second, to the right. */
    public v: number
  ) {
    this.leaves = [{ ...slab("belt", "here", true, x, y, w, CELL), side, bare: true }];
  }

  update(dt: number): void {
    this.leaves[0].dx = this.v * dt;
    this.run += this.v * dt;
  }

  bounds(): Box {
    return { x0: this.x - 10, x1: this.x + this.w + 10, y0: this.y - 10, y1: this.y + CELL + 20 };
  }
}

/** Both of them, going this fast in front. */
export function belts(x: number, y: number, w: number, v: number): Belt[] {
  const [front, back] = [new Belt("front", x, y, w, v), new Belt("back", x, y, w, -v)];
  [front.over, back.over] = [back, front];
  return [front, back];
}
