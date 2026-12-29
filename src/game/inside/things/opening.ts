import type { Box } from "@/engine/shapes";
import { CELL } from "@/game/tuning";
import type { HollowPlan } from "./hollow";
import type { Thing } from "./thing";

/**
 * A `Hollow`, in something that isn't corrugated. `unpicked` is cloth, where a seam has gone: in the picture of the room it is a space
 * with cloth all round it. `peeled` is paper: a sheet of it has come away from the board, and there is an older drawing under that.
 */
export class Opening implements Thing {
  readonly side = "both" as const;
  readonly behind?: true;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;

  constructor(
    readonly kind: "unpicked" | "peeled",
    plan: HollowPlan
  ) {
    [this.x, this.y, this.w, this.h] = [plan.x * CELL, plan.y * CELL, plan.w * CELL, plan.h * CELL];
    if (kind === "peeled") this.behind = true;
  }

  update(): void {}

  bounds(): Box {
    const { x, y, w, h } = this;
    return { x0: x - 40, x1: x + w + 40, y0: y - 40, y1: y + h + 40 };
  }
}
