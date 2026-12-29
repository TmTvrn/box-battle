import { audio } from "@/audio/audio";
import { clamp } from "@/engine/math";
import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { smooth } from "../bosses/moves";
import type { BladePose } from "../bosses/poses";
import { DOWN, RING } from "../bosses/shears/blade";
import { tailor } from "./tailors";
import type { Thing } from "./thing";

/**
 * The way up out of here is sewn over, and they are waiting beside it, one at each end, hung up by their rings. When they see you coming
 * they both swing up at it, and for a moment they are a pair again. Then they bow. It is always open long before you get there.
 */
export interface AfterYouPlan {
  /** What it is sewn across: from here to there, and how high up. */
  x0: number;
  x1: number;
  y: number;
  /** They see you when you are above this. */
  sees: number;
  done?: boolean;
}

/** Seconds: drawing back, swinging, and holding it there; and then down again, and the bow. */
const BACK = 0.55;
const SNIP = BACK + 0.16;
const HELD = SNIP + 0.4;
const DOWN_AGAIN = HELD + 0.5;
const BOW = DOWN_AGAIN + 1.4;
const SIZE = 0.86;

export class AfterYou implements Thing {
  readonly kind = "afteryou";
  readonly side = "both" as const;
  readonly behind = true as const;
  readonly size = SIZE;
  readonly both: readonly [BladePose, BladePose] = [tailor(0), tailor(1)];
  /** Seconds since they saw you, or less than nothing. */
  t = -1;
  private kept = false;

  constructor(
    private readonly g: Game,
    readonly plan: AfterYouPlan
  ) {
    if (plan.done) this.t = 99;
    this.kept = !!plan.done;
    this.stand(0);
  }

  /** Seconds since it was cut, or less than nothing. */
  get open(): number {
    return this.t - SNIP;
  }

  update(dt: number, time: number): void {
    const { player: p } = this.g;
    if (this.t < 0) {
      if (p.y < this.plan.sees && !p.dead) this.t = 0;
    } else {
      const was = this.t;
      this.t += dt;
      if (was < SNIP && this.t >= SNIP) {
        const x = (this.plan.x0 + this.plan.x1) / 2;
        audio.inside.snip(x - this.g.cam.x);
        for (const a of [-2.4, -0.7]) this.g.fx.scrap(x, this.plan.y, a, 240, 9, this.g.backdrop.theme.slab);
      }
    }
    this.stand(time);
  }

  private stand(time: number): void {
    const { t, plan } = this;
    for (const [i, p] of this.both.entries()) {
      const way = i ? -1 : 1;
      const peg = { x: i ? plan.x1 + 26 : plan.x0 - 26, y: plan.y + 60 };
      const idle = Math.sin(time * 1.7 + i * 2) * 0.05;
      // Up to just under it, from below: that is a little less than a right angle and a half, the long way about.
      const up = 1.86;
      let swing = idle;
      if (t >= 0) {
        if (t < BACK) swing = -0.42 * smooth(t / BACK);
        else if (t < SNIP) swing = -0.42 + (up + 0.42) * ((t - BACK) / (SNIP - BACK)) ** 2;
        else if (t < HELD) swing = up + Math.sin((t - SNIP) * 60) * 0.05 * Math.exp(-(t - SNIP) * 9);
        else if (t < DOWN_AGAIN) swing = up * (1 - smooth((t - HELD) / (DOWN_AGAIN - HELD)));
        else swing = idle + 0.62 * Math.sin(clamp((t - DOWN_AGAIN) / (BOW - DOWN_AGAIN)) * Math.PI) ** 0.8;
      }
      p.face = way;
      p.a = DOWN - way * swing;
      const [c, s] = [Math.cos(p.a), Math.sin(p.a)];
      const over = RING.over * (p.face < 0 ? -1 : 1);
      p.x = peg.x + (RING.back * c + over * s) * SIZE;
      p.y = peg.y + (RING.back * s - over * c) * SIZE;
      const { player: you } = this.g;
      const d = Math.hypot(you.x - p.x, you.y - p.y) || 1;
      p.lookX = (you.x - p.x) / d;
      p.lookY = (you.y - p.y) / d;
      p.open = t > DOWN_AGAIN && t < BOW ? 0.45 : 1;
    }
  }

  keep(): void {
    if (this.t > SNIP) this.kept = true;
  }

  rewind(): void {
    this.t = this.kept ? 99 : -1;
  }

  bounds(): Box {
    const { x0, x1, y } = this.plan;
    return { x0: x0 - 260, x1: x1 + 260, y0: y - 200, y1: y + 420 };
  }
}
