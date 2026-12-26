import type { Box } from "@/engine/shapes";
import { over, smooth } from "../bosses/moves";
import type { Script } from "@/engine/script";
import type { Thing } from "./thing";

/** An ink pad in a tin, that comes up through the floor when he wants one. It is only to look at. */
export class Pad implements Thing {
  readonly kind = "pad";
  readonly side = "both" as const;
  /** How far up it is, 0 to 1, and how far he has pressed it in. */
  up = 0;
  pressed = 0;

  constructor(
    public x: number,
    readonly floor: number
  ) {}

  *rise(on: boolean, s: number): Script {
    yield* over(s, (u) => (this.up = on ? smooth(u) : 1 - smooth(u)));
  }

  update(dt: number): void {
    this.pressed *= Math.exp(-7 * dt);
  }

  bounds(): Box {
    return { x0: this.x - 130, x1: this.x + 130, y0: this.floor - 60, y1: this.floor + 10 };
  }
}
