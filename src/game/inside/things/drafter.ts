import { clamp } from "@/engine/math";
import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { FIGURE } from "../bosses/boss";
import { LEG, about, feet } from "../bosses/compass/legs";
import { smooth } from "../bosses/moves";
import type { CompassPose } from "../bosses/poses";
import type { Spot } from "../room";
import type { Arm } from "./arm";
import type { Thing } from "./thing";

const DOWN = Math.PI / 2;

/** COMPASS, about the place, and only drawing. */
export const draughtsman = (): CompassPose => ({
  ...FIGURE,
  needle: DOWN,
  pencil: DOWN,
  kneeNeedle: 0,
  kneePencil: 0,
  planted: false,
  sharpNeedle: 0,
  sharpPencil: 0,
  skirt: 0,
  side: "both",
});

/** All of what can be done to her at once: where her hinge goes, that much smaller. */
function put(him: CompassPose, foot: Spot, size: number, needle: number, pencil: number, on: "needle" | "pencil"): void {
  const a = on === "needle" ? needle : pencil;
  Object.assign(him, { needle, pencil, x: foot.x - Math.cos(a) * LEG * size, y: foot.y - Math.sin(a) * LEG * size });
}

/**
 * She goes along where something is going to go, on the point of her pencil, and the line is there when she has been. Then she stands
 * at the end of it and curtseys, and when you get there she has gone.
 */
export interface DrafterPlan {
  /** Whose way it is. */
  arm: Arm;
  size: number;
  /** She begins when you are past here, and takes this many seconds; or she goes as far along it as you have along that one. */
  past?: number;
  takes?: number;
  with?: Arm;
}

export class Drafter implements Thing {
  readonly kind = "drafter";
  readonly side = "both" as const;
  readonly him = draughtsman();
  /** How far along it she is, from 0 to 1, and how fast; and seconds since she got there. */
  u = 0;
  v = 0;
  done = 0;
  /** And how nearly she has gone. */
  gone = 0;
  private on = false;

  constructor(
    private readonly g: Game,
    readonly plan: DrafterPlan
  ) {
    this.plan.arm.inked = 0;
    this.stand(0);
  }

  update(dt: number, time: number): void {
    const { arm, past, takes = 2.4, with: first } = this.plan;
    const { player: p } = this.g;
    this.on ||= first ? first.gone > 0.02 : p.x > (past ?? 0);
    const to = first ? clamp((first.gone / (first.plan.waits ?? 1)) * 1.12) : this.on ? Math.min(1, this.u + dt / takes) : 0;
    const was = this.u;
    // She never goes back over it.
    if (to > this.u) this.u += first ? (to - this.u) * (1 - Math.exp(-9 * dt)) : to - this.u;
    if (this.u > 0.995) this.u = 1;
    this.v += ((this.u - was) / dt - this.v) * (1 - Math.exp(-8 * dt));
    this.done = this.u >= 1 ? this.done + dt : 0;
    arm.inked = Math.max(arm.inked, this.u);
    // Out of your way, up and over, as soon as you are on your way to where she is.
    const end = arm.tip(arm.plan.waits ?? 0);
    if (this.gone || (this.done > 2.2 && Math.hypot(p.x - end.x, p.y - end.y) < 420) || arm.gone > (arm.plan.waits ?? 0) * 0.45)
      this.gone = Math.min(1, this.gone + dt / 0.6);
    this.stand(time);
  }

  private stand(time: number): void {
    const { arm, size } = this.plan;
    const { him, u } = this;
    const all = arm.plan.waits ?? 0;
    const at = arm.tip(u * all);
    const next = arm.tip(Math.min(1, u + 0.02) * all);
    const last = arm.tip(Math.max(0, u - 0.02) * all);
    const way = Math.sign(next.x - last.x) || 1;
    const going = clamp(this.v * 3);
    him.face = way;
    // Leaning into it, with the other leg held out behind her; and at the end of it that comes down beside this one.
    const land = smooth(clamp(this.done / 0.4));
    const lean = 0.26 * way * going;
    const pencil = DOWN + lean;
    const out = (1.15 - 0.95 * land) * (0.75 + 0.25 * going) + Math.sin(time * 2.1) * 0.05 * (1 - land);
    const curtsey = Math.sin(clamp((this.done - 0.5) / 1.3) * Math.PI) ** 0.8;
    const wide = 0.2 + curtsey * 0.62;
    if (land < 1) put(him, at, size, DOWN + way * out, pencil, "pencil");
    else {
      const d = Math.sin(wide) * LEG * size;
      const s = feet({ x: 0, y: 0 }, { x: (-way * d) / size, y: 0 });
      Object.assign(him, { x: at.x + way * d + s.x * size, y: at.y + s.y * size, needle: s.needle, pencil: s.pencil });
    }
    him.kneeNeedle = (1 - land) * 0.5 * going * -way;
    him.tilt = -0.16 * way * going + curtsey * 0.32 * way;
    him.lookX = land ? -way * 0.7 : way * 0.6;
    him.lookY = land ? 0.4 : 0.8;
    him.open = curtsey > 0.4 ? 0.5 : 1;
    if (!this.gone) return;
    const k = this.gone;
    him.y -= 1100 * k * k + 160 * Math.sin(k * Math.PI);
    him.x += way * 340 * k;
    him.pencil = DOWN - 0.7 * k;
    him.needle = DOWN + 0.7 * k;
  }

  rewind(): void {
    if (this.plan.with && this.u < 1) this.u = this.v = this.done = 0;
    this.on = this.u > 0;
  }

  bounds(): Box {
    const { arm, size } = this.plan;
    const b = arm.bounds();
    const far = 620 * size;
    return { x0: b.x0 - far, x1: b.x1 + far, y0: b.y0 - far - 500, y1: b.y1 + 60 };
  }
}

/** The other thing that she does, a long way in: a circle, about the point of herself; and a curtsey; and another, somewhere else. */
export interface PractisePlan {
  /** Where she goes round, one after another, how far out, and how large she is. */
  about: readonly Spot[];
  r: number;
  size: number;
  from?: number;
}

const ROUND = 3.2;
const EACH = 5.6;

export class Practise implements Thing {
  readonly kind = "practise";
  readonly side = "both" as const;
  readonly behind = true as const;
  readonly him = draughtsman();
  /** Which of them she is at, and how far round she is. */
  n = 0;
  u = 0;
  /** And how long ago she finished it. */
  since = 0;

  constructor(readonly plan: PractisePlan) {
    this.update(0, 0);
  }

  update(_: number, time: number): void {
    const { about: all, r, size, from = 0 } = this.plan;
    const { him } = this;
    const q = (time + from) / EACH;
    this.n = Math.floor(q) % all.length;
    const t = (q - Math.floor(q)) * EACH;
    const c = all[this.n];
    const way = this.n % 2 ? -1 : 1;
    this.u = smooth(clamp((t - 0.3) / (ROUND - 0.3)));
    this.since = Math.max(0, t - ROUND);
    him.face = way;
    him.planted = t < ROUND;
    him.open = 1;
    if (t < ROUND) {
      const s = about({ x: 0, y: 0 }, r / size, way * (this.u * Math.PI * 2) + (way > 0 ? 0 : Math.PI), way);
      Object.assign(him, { x: c.x + s.x * size, y: c.y + s.y * size, needle: s.needle, pencil: s.pencil, tilt: s.tilt });
      [him.lookX, him.lookY] = [way * 0.6, 0.7];
      return;
    }
    // And over to the next one, by way of a curtsey.
    const to = all[(this.n + 1) % all.length];
    const k = smooth(clamp((t - ROUND - 1.5) / 0.8));
    const d = r / size;
    const low = Math.sin(clamp((t - ROUND) / 1.4) * Math.PI) ** 0.8;
    const w = Math.min(LEG * 1.7, d * (1 + low * 0.45));
    // The next begins with the pencil on the other side of her.
    const s = feet({ x: 0, y: 0 }, { x: w * way * (1 - 2 * k), y: 0 });
    him.x = c.x + (to.x - c.x) * k + s.x * size;
    him.y = c.y + (to.y - c.y) * k + s.y * size - Math.sin(k * Math.PI) * 90 * size;
    Object.assign(him, { needle: s.needle, pencil: s.pencil, tilt: way * 0.34 * low });
    him.open = low > 0.5 ? 0.45 : 1;
    [him.lookX, him.lookY] = [-way * 0.4, 0.3];
  }

  bounds(): Box {
    const { about: all, r, size } = this.plan;
    const far = r + 330 * size;
    const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)];
    return { x0: Math.min(...xs) - far, x1: Math.max(...xs) + far, y0: Math.min(...ys) - far, y1: Math.max(...ys) + r + 60 };
  }
}
