import { SIZE } from "@/game/tuning";
import type { Box } from "@/engine/shapes";
import type { Thing } from "./thing";

/** The light that gets in round the lid, where THE HAND is. There is more of it for everything that it has lost hold of. */
export class Dawn implements Thing {
  readonly kind = "dawn";
  readonly side = "both" as const;
  readonly behind = true as const;
  readonly built = true as const;
  /** How far open it is, 0 to 1; and how far it is going to be. */
  open = 0;
  to = 0;
  t = 0;

  update(dt: number): void {
    this.t += dt;
    this.open += (this.to - this.open) * (1 - Math.exp(-2.2 * dt));
  }

  bounds(): Box {
    return { x0: 0, x1: SIZE, y0: 0, y1: SIZE };
  }
}
