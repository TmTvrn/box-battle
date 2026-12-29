import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { CELL } from "@/game/tuning";
import type { BlotPose, BlotShape } from "../bosses/poses";
import type { Side } from "../side";
import { inkling, watch } from "./lurk";
import type { Thing } from "./thing";

/**
 * A place where the paper was wet for so long that it has worn right through, with what did it still lying in the bottom. Nobody can
 * get there. In the picture of the room it is a space with card all round it. It stands higher on the side that you are on, as all of
 * it does; and there may be somebody in it, looking out.
 */
export interface SumpPlan {
  /** In letters, as the room is. */
  x: number;
  y: number;
  w: number;
  h: number;
  who?: BlotShape;
  size?: number;
}

/** How much of it is full, on the side that you aren't on, and on the one that you are. */
const [LOW, HIGH] = [0.16, 0.42];
const SECONDS = 0.9;

export class Sump implements Thing {
  readonly kind = "sump";
  readonly side = "both" as const;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly him: BlotPose | null;
  /** 1 is all in front, and 0 all behind. */
  private u = 1;

  constructor(
    private readonly g: Game,
    plan: SumpPlan
  ) {
    [this.x, this.y, this.w, this.h] = [plan.x * CELL, plan.y * CELL, plan.w * CELL, plan.h * CELL];
    this.him = plan.who ? inkling(plan.who, plan.size ?? 0.7) : null;
    if (this.him) this.him.x = this.x + this.w / 2;
  }

  level(side: Side): number {
    const k = side === "front" ? this.u : 1 - this.u;
    return this.y + this.h * (1 - LOW - (HIGH - LOW) * k * k * (3 - 2 * k));
  }

  update(dt: number, t: number): void {
    const { g, him } = this;
    const { side } = g.inside.page;
    const to = side === "front" ? 1 : 0;
    this.u += Math.max(-dt / SECONDS, Math.min(dt / SECONDS, to - this.u));
    if (!him) return;
    watch(him, g, t);
    // Along to whichever end of it you are nearest.
    const [a, b] = [this.x + this.w * 0.4, this.x + this.w * 0.6];
    him.x += (Math.max(a, Math.min(b, g.player.x)) - him.x) * (1 - Math.exp(-1.4 * dt));
    him.y = this.level(side) - 44 * (him.size ?? 1) + Math.sin(t * 1.9) * 4;
    him.tilt = Math.sin(t * 1.3) * 0.05;
  }

  bounds(): Box {
    const { x, y, w, h } = this;
    return { x0: x - 30, x1: x + w + 30, y0: y - 30, y1: y + h + 30 };
  }
}
