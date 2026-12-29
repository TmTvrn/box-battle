import type { Box } from "@/engine/shapes";
import type { HandPose } from "../bosses/poses";
import type { Leaf } from "../room";
import { fingers, PINCH } from "./fingers";
import { Shuttle, type ShuttlePlan } from "./shuttle";
import type { Thing } from "./thing";

const SIZE = 0.62;

/** A strip of card that somebody has hold of by one end, and is trying first here and then there. It isn't being kind. It hasn't seen you. */
export class Mover implements Thing {
  readonly kind = "mover";
  readonly side = "both" as const;
  readonly leaves: Leaf[];
  readonly him: HandPose;
  private readonly ledge: Shuttle;

  constructor(readonly plan: ShuttlePlan) {
    this.ledge = new Shuttle(plan);
    this.leaves = this.ledge.leaves;
    this.him = fingers(SIZE, "pinch", { tilt: -Math.PI / 2, lift: 0.2 });
    this.update(0, 0);
    this.leaves[0].dx = 0;
  }

  update(dt: number, t: number): void {
    this.ledge.update(dt, t);
    const [s] = this.leaves;
    const { him } = this;
    him.x = s.x + s.w + (PINCH - 16) * SIZE;
    him.y = s.y + 8;
    // Its wrist comes along a little after the rest of it.
    him.tilt += (-Math.PI / 2 - s.dx * 0.05 - him.tilt) * (1 - Math.exp(-9 * dt));
    him.lookX = Math.sin(t * 0.9) * 0.7;
  }

  bounds(): Box {
    const { x0, x1, y0, y1 } = this.ledge.bounds();
    return { x0: x0 - 40, x1: x1 + 420, y0: y0 - 160, y1: y1 + 160 };
  }
}
