import { SIZE } from "@/game/tuning";
import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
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

  /** In a climb it opens as you come up to it, and goes along with the window. */
  constructor(readonly climb?: { g: Game; high: number }) {}

  update(dt: number): void {
    this.t += dt;
    if (this.climb) this.to = 0.75 * (1 - this.climb.g.player.y / this.climb.high) ** 1.5;
    this.open += (this.to - this.open) * (1 - Math.exp(-2.2 * dt));
  }

  bounds(): Box {
    const { x, y } = this.climb?.g.cam ?? { x: 0, y: 0 };
    return { x0: x, x1: x + SIZE, y0: y, y1: y + SIZE };
  }
}
