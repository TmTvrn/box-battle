import type { Box } from "@/engine/shapes";
import type { Thing } from "./thing";

/** Where a finger has been through the page. It is through both sides of it, so there is light in it. It is only to look at. */
export class Hole implements Thing {
  readonly kind = "hole";
  readonly side = "both" as const;
  /** Seconds since. */
  t = 0;

  constructor(
    readonly x: number,
    readonly y: number,
    /** Which way the finger was going. */
    readonly a: number
  ) {}

  update(dt: number): void {
    this.t += dt;
  }

  bounds(): Box {
    return { x0: this.x - 90, x1: this.x + 90, y0: this.y - 90, y1: this.y + 90 };
  }
}
