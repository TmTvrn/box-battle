import type { Box } from "@/engine/shapes";
import { L, R, SIZE } from "@/game/tuning";
import type { Bite, Thing } from "./thing";

/** How deep it is: less than what he prints is, so that anybody standing on one of those is out of it. */
export const SPILL_H = 34;
/** Seconds that there is any of it for, and to get to the walls. */
const LASTS = 0.36;
const SPREADS = 0.1;

/** Too much ink. It goes everywhere along the floor from under him, right through the page, and then down between the slats. */
export class Spill implements Thing {
  readonly kind = "spill";
  readonly side = "both" as const;
  x = SIZE / 2;
  t = 9;

  constructor(readonly floor: number) {}

  burst(x: number): void {
    this.x = x;
    this.t = 0;
  }

  /** How high it is at this moment, 0 to 1, and how far along it has got on either side. */
  get deep(): number {
    return this.t < LASTS ? 1 : Math.max(0, 1 - (this.t - LASTS) / 0.22);
  }
  get reach(): number {
    return Math.min(1, this.t / SPREADS) * SIZE;
  }

  update(dt: number): void {
    this.t += dt;
  }

  touch(b: Box): Bite | null {
    if (this.t > LASTS || b.y1 < this.floor - SPILL_H + 6) return null;
    const x = (b.x0 + b.x1) / 2;
    return Math.abs(x - this.x) < this.reach ? { x, y: this.floor } : null;
  }

  bounds(): Box {
    return { x0: L, x1: R, y0: this.floor - 80, y1: this.floor + 10 };
  }
}
