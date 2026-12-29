import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import type { Thing } from "./thing";

/** A zip, up the back of all of it. The end of it goes up as you do, and what is on the other side comes in underneath. */
export class Zip implements Thing {
  readonly kind = "zip";
  readonly side = "both" as const;
  readonly behind = true as const;
  /** How far up it has been pulled, and how fast it is going; and what time it is. */
  at: number;
  v = 0;

  constructor(
    private readonly g: Game,
    readonly x: number,
    readonly top: number,
    readonly foot: number
  ) {
    this.at = foot;
  }

  update(dt: number): void {
    const { player: p } = this.g;
    // As far up as you have been, and it takes a moment to catch up with you.
    const to = Math.max(this.top, Math.min(this.at, p.dead ? this.at : p.y - 60));
    const was = this.at;
    this.at += (to - this.at) * (1 - Math.exp(-5 * dt));
    this.v = was - this.at;
  }

  bounds(): Box {
    return { x0: this.x - 160, x1: this.x + 160, y0: this.top - 60, y1: this.foot + 60 };
  }
}
