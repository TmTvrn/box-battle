import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { SIZE } from "@/game/tuning";
import { FIGURE } from "../bosses/boss";
import type { BlotPose, BlotShape } from "../bosses/poses";
import { other } from "../side";
import type { Drip } from "./drip";
import type { Flood } from "./flood";
import type { Thing } from "./thing";

/** BLOT, about the place, and still in the page: only the ink of it and its eyes. The rest was cut out for the fight. */
export const inkling = (shape: BlotShape, size: number): BlotPose => ({
  ...FIGURE,
  face: 1,
  from: shape,
  to: shape,
  morph: 1,
  apart: 0,
  size,
  side: "both",
});

/** Keeping an eye on whoever is there, and shutting them both now and again. */
export function watch(it: BlotPose, g: Game, t: number): void {
  const { x, y } = g.player;
  it.lookX = Math.max(-1, Math.min(1, (x - it.x) / 300));
  it.lookY = Math.max(-1, Math.min(1, (y - it.y) / 300));
  it.open = t % 3.7 < 0.13 ? 0.1 : 1;
}

/** Whatever it is being, it is drawn the same way: behind the card, any ink that it is in, and anything red. */
abstract class Lurk implements Thing {
  readonly kind = "lurk";
  readonly side = "both" as const;
  readonly behind = "far" as const;
  readonly him: BlotPose;

  constructor(
    protected readonly g: Game,
    shape: BlotShape,
    size: number
  ) {
    this.him = inkling(shape, size);
  }

  abstract update(dt: number, t: number): void;

  bounds(): Box {
    const { x, y, size = 1 } = this.him;
    const r = 190 * size;
    return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
  }
}

/** Upside down in the ceiling, and it is the one that the drops come out of. It takes some doing. */
export class Squeezer extends Lurk {
  constructor(
    g: Game,
    private readonly drip: Drip,
    shape: BlotShape,
    size: number,
    /** How far out of it: enough for there to be eyes. */
    out: number
  ) {
    super(g, shape, size);
    const { x, y } = drip.plan;
    Object.assign(this.him, { x, y: y + out, tilt: Math.PI });
  }

  update(_: number, t: number): void {
    const { him, drip } = this;
    watch(him, this.g, t);
    // It is the wrong way up, and so is what it sees.
    him.lookY *= -1;
    const last = drip.drops[0];
    // All the way in, and then out with it.
    const u = last && last.grown < 1 ? last.grown : 1;
    const since = last ? Math.min(1, Math.abs(last.y - drip.plan.y) / 90) : 1;
    him.sy = u < 1 ? 1 - 0.24 * u : 1 + 0.26 * (1 - since) * Math.cos(since * 9);
    him.sx = 2 - him.sy;
  }
}

/** The page was folded, so there is somebody on the other half of it, doing what you do, the other way about. */
export class Twin extends Lurk {
  private readonly trail: { x: number; y: number }[] = [];

  constructor(g: Game) {
    super(g, "you", 0.25);
    this.update();
  }

  update(): void {
    const { g, him, trail } = this;
    const { x, y, face } = g.player;
    trail.push({ x, y });
    // A little late. It has to look first.
    const at = trail.length > 9 ? trail.shift()! : trail[0];
    him.sy = 1 + Math.max(-0.2, Math.min(0.2, (y - at.y) / 400));
    him.sx = 2 - him.sy;
    him.x = SIZE - at.x;
    him.y = at.y;
    him.lookX = -face;
  }

  /** You have been put back, and so has it. */
  rewind(): void {
    this.trail.length = 0;
  }
}

/** How far up out of it, and seconds to get there. */
const OUT = 118;
const RISES = 0.9;

/** In the flood, and going up with it, on the other side of the page from the middle of you. Something else on every stretch. */
export class Riser extends Lurk {
  private out = 0;
  private was: number;
  private n = 0;

  constructor(
    g: Game,
    private readonly flood: Flood
  ) {
    super(g, "stag", 1.05);
    this.was = flood.left;
    this.him.x = 700;
  }

  update(dt: number, t: number): void {
    const { g, him, flood } = this;
    const { page } = g.inside;
    const going = flood.left < this.was - 0.01;
    this.was = flood.left;
    const before = this.out;
    this.out = Math.max(0, Math.min(1, this.out + (going ? dt : -dt) / RISES));
    // It goes down as one thing and comes up as another.
    if (before > 0 && !this.out) him.from = him.to = (["stag", "skull", "moth"] as const)[++this.n % 3];
    watch(him, g, t);
    const to = Math.max(250, Math.min(750, SIZE - g.player.x));
    him.x += (to - him.x) * (1 - Math.exp(-1.6 * dt));
    him.tilt = Math.sin(t * 1.7) * 0.05;
    const k = this.out * this.out * (3 - 2 * this.out);
    // Both sides of it are as wet as each other, so it is at the top of whichever you are on.
    const side = page.side;
    him.y = Math.max(flood.level(side), flood.level(other(side)) - 400) + 170 - (170 - 70 + OUT) * k;
  }

  rewind(): void {
    this.out = 0;
  }
}
