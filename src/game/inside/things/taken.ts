import { audio } from "@/audio/audio";
import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { LEDGE_H, slab } from "@/game/world/ground";
import type { HandPose } from "../bosses/poses";
import type { Leaf } from "../room";
import { fingers, making, PINCH } from "./fingers";
import { carry, type Thing } from "./thing";

export interface TakenPlan {
  /** The left of the ledge, the top of it, and how wide. */
  x: number;
  y: number;
  w: number;
  /** Which wall it is taken away to: 1 is the right. */
  way: 1 | -1;
}

const SIZE = 0.66;
/** How far off it goes. */
const AWAY = 900;
/** Seconds to get there, to go away with it, and until somebody puts it back. */
const [COMES, GOES, LATER] = [0.42, 0.7, 5];

/** A ledge; and as soon as you have finished with it, somebody comes and puts it away. Never while you are on it. */
export class Taken implements Thing {
  readonly kind = "taken";
  readonly side = "both" as const;
  readonly leaves: Leaf[];
  readonly him: HandPose;
  /** 0 there, 1 stood on, 2 being fetched, 3 going, 4 gone, 5 coming back. */
  stage = 0;
  since = 0;

  constructor(
    private readonly g: Game,
    readonly plan: TakenPlan
  ) {
    const { x, y, w, way } = plan;
    this.leaves = [{ ...slab("taken", "here", false, x, y, w, LEDGE_H), side: "both" }];
    this.him = fingers(SIZE, "open", { tilt: (-way * Math.PI) / 2, which: way, gone: 1 });
    this.put(1, 0);
  }

  private to(stage: number): void {
    [this.stage, this.since] = [stage, 0];
  }

  /** The hand, so far off from having hold of it; and that, so far from where it belongs. */
  private put(hand: number, off: number): void {
    const { x, y, w, way } = this.plan;
    const { him, leaves } = this;
    const at = x + way * AWAY * off;
    carry(leaves[0], at, y + 60 * off);
    him.x = at + (way > 0 ? w : 0) + way * (PINCH * SIZE - 12 + 620 * hand);
    him.y = y + 8 + 60 * off - 50 * hand;
    him.gone = hand >= 1 || off >= 1 ? 1 : 0;
    him.lift = 0.15 + 0.6 * hand;
  }

  update(dt: number): void {
    const { g, him } = this;
    const [s] = this.leaves;
    const x = this.plan.x + this.plan.w / 2 - g.cam.x;
    this.since += dt;
    making(him, this.stage === 3 || (this.stage === 2 && this.since > COMES * 0.7) || this.stage === 5 ? "pinch" : "open", dt);
    const u = (n: number) => Math.min(1, this.since / n);
    const soft = (k: number) => k * k * (3 - 2 * k);
    if (this.stage === 0) {
      if (s.loaded) this.to(1);
    } else if (this.stage === 1) {
      if (s.loaded) this.since = 0;
      else if (this.since > 0.3) {
        this.to(2);
        audio.inside.handFlick(x, COMES);
      }
    } else if (this.stage === 2) {
      this.put(1 - soft(u(COMES)), 0);
      if (this.since >= COMES + 0.12 && !s.loaded) this.to(3);
    } else if (this.stage === 3) {
      this.put(0, u(GOES) ** 2);
      if (this.since >= GOES) this.to(4);
    } else if (this.stage === 4) {
      if (this.since > LATER) this.to(5);
    } else {
      const k = u(GOES * 2);
      this.put(Math.max(0, k * 2 - 1), 1 - soft(Math.min(1, k * 2)));
      if (k >= 1) this.to(0);
    }
  }

  rewind(): void {
    this.to(0);
    this.put(1, 0);
    this.leaves[0].dx = 0;
  }

  bounds(): Box {
    const { x, y, w } = this.plan;
    return { x0: x - AWAY, x1: x + w + AWAY, y0: y - 220, y1: y + 260 };
  }
}
