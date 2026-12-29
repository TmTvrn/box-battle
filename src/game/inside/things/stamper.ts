import { audio } from "@/audio/audio";
import type { Box } from "@/engine/shapes";
import { overlap } from "@/engine/shapes";
import { SCORE } from "@/audio/score";
import type { Game } from "@/game/game";
import { slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import { on, type Side, type Where } from "../side";
import { AWAY } from "./parcels";
import { PEELS, Print } from "./print";
import type { Bite, Thing } from "./thing";

/** Seconds to a beat in the post room, which everything here is measured in. */
const { foot, bpm } = SCORE.post;
export const BEAT = (foot * 15) / bpm;

/** The parts of one stamp of it, in beats. It lands on the beat. */
const DOWN = 0.14;
const STAY = 0.5;
const RISE = 0.7;
/** How far it draws itself up first. */
const BACK = 12;
/** Anybody can stand on the head of one, and ride it, if there is this much room over that when it is as high as it goes. */
const ROOM = 64;
/** Beats that what it has printed is wet for, from when it landed. */
const WET = 2;
/** How tall the head of it is, and the rubber under that. */
export const HEAD = 58;
export const RUBBER = 16;

export interface StamperPlan {
  x: number;
  w: number;
  side: Where;
  /** Where the rubber is when it hangs there, and when it is down. */
  top: number;
  to: number;
  /** What its post comes out of. */
  roof: number;
  /** Beats from one stamp to the next, and which of them it lands on. */
  lap: number;
  beat: number;
  /** Beats of amber, and beats that it stays down for. */
  warn?: number;
  stay?: number;
  /** It leaves something behind. */
  prints?: boolean;
  /** Pleated card all the way up from the head of it, so that nobody goes over the top. If there isn't room for them there, it always is. */
  pleated?: boolean;
  /** Seconds to a beat, where they don't go by the post room's. */
  pace?: number;
}

/** A press. It hangs there, it goes amber as far as it will come, and it stamps, on the beat. Under some of them there is something to stand on, afterwards. */
export class Stamper implements Thing {
  readonly kind = "stamper";
  readonly side: Where;
  readonly leaves: Leaf[];
  readonly print: Print | null;
  /** The bottom of the rubber, now and a tick ago. */
  y: number;
  py: number;
  /** How full the amber is, or nothing. */
  warned = 0;
  /** Coming down, and what is under it had better not be. */
  coming = false;
  /** Seconds since it landed. */
  since = 9;
  /** How far out the red of it is, 0 to 1. Only when it means it: the rest of the time it is blunt, and dark. */
  bared = 0;
  /** Card all the way up. */
  readonly pleated: boolean;
  readonly head: Leaf;
  private readonly pleats: Leaf | null;
  /** Beats that the band was ahead of this room when you came in, so that it all goes on the first of the bar. */
  private lead: number | null = null;

  constructor(
    private readonly g: Game,
    readonly plan: StamperPlan
  ) {
    const { x, w, side, top } = plan;
    this.side = side;
    this.y = this.py = top;
    this.head = { ...slab("stamper", "here", true, x - w / 2, top - HEAD, w, HEAD), side, bare: true };
    this.print = plan.prints ? new Print(x, plan.to, w - 8, side) : null;
    const up = { ...slab("pleats", "here", true, x - w / 2 + 6, plan.roof, w - 12, top - HEAD - plan.roof), side, bare: true as const };
    this.pleated = plan.pleated ?? top - HEAD - BACK - plan.roof < ROOM;
    this.pleats = this.pleated ? up : null;
    this.leaves = [this.head, ...(this.pleats ? [this.pleats] : []), ...(this.print ? [this.print.leaf] : [])];
    this.put(0);
  }

  update(_: number, t: number): void {
    if (this.lead === null) {
      const { cycle, corners } = audio.band;
      this.lead = cycle === null ? 0 : Math.round(cycle * corners);
    }
    this.py = this.y;
    const was = this.since;
    this.put(t / this.pace + this.lead);
    if (this.since < was) this.landed();
  }

  private get pace(): number {
    return this.plan.pace ?? BEAT;
  }

  /** As it is at this beat. */
  private put(beats: number): void {
    const { lap, beat, warn = 1.5, stay = STAY, top, to, x, w } = this.plan;
    const b = (((beats - beat) % lap) + lap) % lap;
    this.since = b * this.pace;
    const left = lap - b;
    this.coming = left < DOWN;
    this.warned = left < warn + DOWN && !this.coming ? 1 - (left - DOWN) / warn : 0;
    let u = 0;
    if (this.coming) u = (1 - left / DOWN) ** 2;
    else if (b < stay) u = 1;
    else if (b < stay + RISE) {
      const k = (b - stay) / RISE;
      u = 1 - k * k * (3 - 2 * k);
    }
    // Up a little first.
    const back = this.warned ? BACK * Math.sin((Math.min(1, this.warned * 1.6) * Math.PI) / 2) : this.coming ? BACK * (1 - u) : 0;
    this.bared = this.coming ? 1 : this.warned ? Math.max(0, Math.min(1, (this.warned - 0.5) * 3)) : Math.max(0, 1 - this.since / 0.14);
    this.y = top + (to - top) * u - back;
    const { head, print, pleats } = this;
    if (pleats) pleats.h = Math.max(1, this.y - HEAD - this.plan.roof);
    [head.y, head.ty] = [this.y - HEAD, this.y - HEAD];
    if (!print) return;
    print.wet = Math.max(0, 1 - b / WET);
    print.dry = Math.max(0, b - WET) * this.pace;
    // It is about to be printed again.
    print.peeled = Math.max(0, 1 - (left * this.pace) / PEELS) * 0.6;
    print.leaf.x = print.leaf.tx = print.wet <= 0 && !this.coming ? x - w / 2 + 4 : AWAY;
  }

  private landed(): void {
    const { g } = this;
    const { x, w, to } = this.plan;
    const at = x - g.cam.x;
    if (at < -40 || at > 1040 || to < g.cam.y || to > g.cam.y + 1040) return;
    audio.inside.press(at);
    if (!on(this.side, g.inside.page.side)) return;
    for (const d of [-1, 1]) g.dust(x + (d * w) / 2, to, 3);
  }

  /** What of it hurts, or is about to, for anybody who wants to know beforehand. */
  touch(b: Box, side: Side): Bite | null {
    if (!on(this.side, side)) return null;
    const { x, w } = this.plan;
    const under = { x0: x - w / 2 + 5, x1: x + w / 2 - 5, y0: this.y - RUBBER, y1: this.y + 8 };
    if ((this.coming || this.since < 0.05) && overlap(b, under)) return { x, y: this.y - 20 };
    return this.print?.touch(b, side) ?? null;
  }

  bounds(): Box {
    const { x, w, roof, to } = this.plan;
    return { x0: x - w / 2 - 20, x1: x + w / 2 + 20, y0: roof, y1: to + 70 };
  }
}
