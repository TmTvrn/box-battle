import type { Box } from "@/engine/shapes";
import type { HandPose } from "../bosses/poses";
import type { Spot } from "../room";
import { fingers } from "./fingers";
import type { Thing } from "./thing";

/** Somebody has got the lid open a little, to see who that is. Only the fingers of it, over the edge. */
export class Opener implements Thing {
  readonly kind = "opener";
  readonly side = "both" as const;
  readonly him: HandPose;

  constructor(readonly at: Spot) {
    this.him = fingers(0.9, "limp", { x: at.x, y: at.y, lift: 0.1 });
  }

  update(_: number, t: number): void {
    // One after another, as people do who are waiting.
    const tap = (i: number) => Math.max(0, Math.sin(t * 5 - i * 0.7)) ** 6 * (Math.sin(t * 0.8) > 0.2 ? 0.16 : 0);
    this.him.fingers = [0.5, 0.42 + tap(0), 0.46 + tap(1), 0.5 + tap(2), 0.56 + tap(3)];
    this.him.y = this.at.y + Math.sin(t * 1.3) * 4;
  }

  bounds(): Box {
    const { x, y } = this.at;
    return { x0: x - 260, x1: x + 260, y0: y - 300, y1: y + 340 };
  }
}
