import { audio } from "@/audio/audio";
import { wait, type Script } from "@/engine/script";
import type { Box } from "@/engine/shapes";
import { DT } from "@/engine/time";
import type { Dir } from "@/game/player/blade";
import { L, R } from "@/game/tuning";
import { on, other, type Side } from "../side";
import { belts, type Belt } from "../things/belt";
import { Pad } from "../things/pad";
import { PRINT_H } from "../things/print";
import { Prints } from "../things/prints";
import { SPILL_H, Spill } from "../things/spill";
import type { Met } from "../things/thing";
import { Boss, FIGURE } from "./boss";
import { drop, glide, leap, over, smooth } from "./moves";
import type { Omen } from "./omen";
import type { Part } from "./parts";
import type { StampPose } from "./poses";

/** Where the floor is, and how far the middle of him is from what he prints with, and so where he is when he sits on it. */
const FLOOR_Y = 880;
const FOOT = 60;
const SITS = FLOOR_Y - FOOT;
/** Half as wide as he is, and what he leaves. */
const HALF = 100;
const WIDE = 192;
/** How high he goes to have a good look at where you are. */
const ABOVE = 300;
/** Seconds that he takes to come down from anywhere. */
const FALL = 0.15;
/** One pace of his along the floor. */
const PACE = 230;
/** How fast the floor goes when he has it turned round, and how much faster with every blow; and when he only leaves it running. */
const RETURN = 220;
const HASTE = 55;
const DRIFT = 95;
/** And when there are steps to be taken along on it. */
const SORTS = 215;
/** Seconds of amber before what he has left behind him is wet. */
const SEEPS = 0.8;
/** How much of him there is to be had, sitting down, before he has had enough of it and gets up; and while he is after his cap. */
const PATIENCE = 8;
const SPOILS = 4;
/** And how much, if he has just landed on you: he is hardly going to be put out by anything after that. */
const PROUD = 3;
/** How many times anybody bounces on his head, without coming down off it, before he does something about that; and how many of those he feels. */
const RIDDEN = 4;
const FELT = 2;
/** Seconds that anybody can be up a wall for, and how near to it that is. */
const CLING = { s: 2.4, near: 130 } as const;

/** All along the floor, as deep as the ink will be. */
const FLOODED = { kind: "box", x: L, y: FLOOR_Y - SPILL_H, w: R - L, h: SPILL_H } as const;

const within = (x: number): number => Math.max(L + HALF + 8, Math.min(R - HALF - 8, x));

/**
 * THE STAMP. An official. He comes down on you, and what he prints is wet, and then it dries, and then it comes through on the
 * other side. He does it in march time. You are not franked, and he has never been so insulted.
 */
export class Stamp extends Boss<StampPose> {
  readonly id = "stamp";
  readonly name = "THE STAMP";
  readonly bars = 3;
  readonly each = 15;
  readonly pose: StampPose = { ...FIGURE, pressed: 0, inked: 1, sharp: 0 };
  private floor: Belt[] = [];
  private prints!: Prints;
  private spill!: Spill;
  private pad!: Pad;
  /** The red of him is on its way down. */
  private coming = false;
  private pressTo = 0;
  /** How fast the floor in front ought to be going. The one behind goes the other way, unless he has had it off its rollers. */
  private turnTo = 0;
  private both = false;
  /** What he has done since he last inked himself, and what the last of those was. */
  private done = 0;
  private last = "";
  /** What you have had from him already. Anything that you haven't comes first. */
  private shown = new Set<string>();
  /** He is sitting on something he hasn't let go of yet, on this side or on both. */
  private printing: Omen["side"] | null = null;
  /** How many edges you had when he began on whatever this is. */
  private had = 4;
  /** Bounces on his head since you last had your feet on anything. */
  private ridden = 0;
  /** He has put himself down on something, and is pleased with it. At any other time he is brass and turned wood, and knows it. */
  private open = false;
  /** How much of him has gone since he was last on his feet. */
  private took = 0;
  /** How many sections he had lost when somebody last took him by surprise. It can be done once in each. */
  private startled = -1;
  /** On his side, and going at the wall with it: which wall. */
  private across = 0;
  /** Seconds that you have been up one; and whether he has yet to do anything about it. */
  private cling = 0;
  private kind = true;

  /** Where he can be got at, and on which side of the page. For the bots. */
  get bare(): { x: number; y: number; side: Omen["side"] }[] {
    const has = this.reeling ? this.took < SPOILS : this.open && this.took < PATIENCE;
    return has ? [{ x: this.x, y: this.y - 6, side: this.pose.side }] : [];
  }

  strike(b: Box, side: Side, dir?: Dir): Met | null {
    const met = super.strike(b, side, dir);
    if (!met) return met;
    const ridden = dir === "down" && ++this.ridden > FELT;
    if (!ridden && (this.reeling ? this.took < SPOILS : this.open && this.took < PATIENCE)) return met;
    if (!this.reeling && !this.open && this.startled < this.stage) {
      this.startled = this.stage;
      return met;
    }
    this.squash(1.06, 0.94);
    return { ...met, sound: "steel", dull: true };
  }

  wound(n: number, ox: number, oy: number): boolean {
    this.took += n;
    return super.wound(n, ox, oy);
  }

  stagger(): void {
    super.stagger();
    this.took = this.ridden = 0;
  }

  body(side: Side): Part[] {
    if (!on(this.pose.side, side)) return [];
    const { x, y } = this;
    if (this.across)
      return [
        { x, y, r: 74 },
        { x: x - this.across * 60, y, x2: x - this.across * 158, y2: y, r: 46 },
      ];
    return [
      { x, y: y - 6, r: 74 },
      { x, y: y - 60, x2: x, y2: y - 158, r: 46 },
    ];
  }

  edges(side: Side): Part[] {
    if (!this.coming || !on(this.pose.side, side)) return [];
    if (this.across) {
      const x = this.x + this.across * 42;
      return [{ x, y: this.y - HALF + 26, x2: x, y2: this.y + HALF - 26, r: 22 }];
    }
    return [{ x: this.x - HALF + 26, y: this.y + 42, x2: this.x + HALF - 26, y2: this.y + 42, r: 22 }];
  }

  protected settle(): void {
    const { page } = this.g.inside;
    this.floor = belts(L, FLOOR_Y, R - L, 0);
    this.prints = new Prints(this.g, this.floor);
    this.spill = new Spill(FLOOR_Y);
    this.pad = new Pad(500, FLOOR_Y);
    page.things = [
      ...page.things.filter((t) => !["belt", "prints", "spill", "pad"].includes(t.kind)),
      this.pad,
      ...this.floor,
      this.prints,
      this.spill,
    ];
    page.leaves = [...page.leaves.filter((s) => !s.bare), ...this.floor.flatMap((b) => b.leaves)];
    page.refresh();
    [this.x, this.y] = [680, SITS];
    Object.assign(this.pose, { side: "front", pressed: 0, inked: 1, sharp: 0, face: -1, open: 1, cap: undefined });
    this.coming = false;
    this.pressTo = this.turnTo = this.done = 0;
    this.last = "";
    this.shown.clear();
    this.printing = null;
    this.both = this.open = false;
    this.ridden = this.took = this.across = this.cling = 0;
    this.startled = -1;
    this.kind = true;
  }

  /** He lands, and there is something on his floor. He goes to have a look at it, and it hasn't got a stamp on. */
  *enter(): Script {
    const { pose } = this;
    this.y = -260;
    yield* drop(this, SITS, 0.5);
    this.thud(1);
    this.pressTo = 1;
    yield* wait(0.45);
    this.pressTo = 0;
    for (const x of [570, 450]) yield* this.hop(x, 0.3, 46);
    // Right down to it, and one eye shut.
    yield* over(0.3, (u) => (pose.tilt = -0.3 * smooth(u)));
    pose.open = 0.55;
    yield* wait(0.55);
    pose.open = 1.25;
    this.squash(0.9, 1.14);
    yield* over(0.16, (u) => (pose.tilt = -0.3 * (1 - u)));
    for (let i = 0; i < 2; i++) {
      this.pressTo = 1;
      audio.inside.knock(this.x);
      yield* wait(0.13);
      this.pressTo = 0;
      yield* wait(0.13);
    }
    pose.open = 1;
    yield* this.hop(640, 0.36, 90);
  }

  protected *mind(): Script {
    yield* this.rest(0.4);
    for (;;) {
      const s = this.stage;
      this.had = this.g.player.edgeCount;
      if (this.done >= 3) {
        yield* this.ink();
        // As full as that, he can't put himself down anywhere without some of it going somewhere.
        if (s === 1) yield* this.flood();
        if (s > 1) yield* this.sorting();
        this.done = 0;
        this.last = "";
      } else {
        const ways = [this.slam, this.march, ...(s ? [this.sendBack, this.upstairs] : [])];
        const fresh = ways.filter((w) => !this.shown.has(w.name));
        const open = fresh.length && s ? fresh : ways.filter((w) => w.name !== this.last);
        const next = open[Math.floor(this.dice.roll() * open.length)];
        this.last = next.name;
        this.shown.add(next.name);
        yield* next.call(this);
        if (this.ridden >= RIDDEN) yield* this.unseat();
        if (this.cling > CLING.s) yield* this.frank();
        this.done++;
        this.pose.inked = Math.max(0, 1 - this.done / 3);
      }
      if (this.stage > 1) yield* this.turnFloor(this.turnTo > 0 ? -DRIFT : DRIFT);
      else yield* this.rest(0.35);
    }
  }

  // --- what he does -------------------------------------------------------------------------------------------------

  /**
   * Over you, and down on you, in the hole that the band has left for him. Once he has lost a section he does it again on
   * wherever you went, and that time it goes right through the page.
   */
  private *slam(): Script {
    const times = this.stage ? 2 : 1;
    for (let i = 0; i < times; i++) {
      const warned = (i ? 0.62 : 0.6) / this.tempo;
      yield* this.up();
      this.pose.side = this.g.inside.page.side;
      const s = audio.band.untilGap(0.45 / this.tempo + warned + FALL) - FALL - warned;
      yield* this.follow(ABOVE, s * this.tempo);
      const x = within(this.g.player.x);
      const from = this.x;
      if (i) this.pose.side = "both";
      audio.inside.stampSlam(x, warned);
      yield* this.warn([this.column(x, ABOVE)], warned * this.tempo, this.pose.side, (u) => {
        this.x = from + (x - from) * smooth(Math.min(1, u * 2.4));
        this.rear(u, ABOVE);
      });
      this.pose.tilt = 0;
      yield* this.down(SITS);
      this.printing = this.pose.side;
      yield* this.sit(i < times - 1 ? 0.4 : this.stage ? 1.8 : 2);
    }
    yield* this.up();
  }

  /** Nobody sits on an official. Out from under you, a good look at you coming down, and then he is on top. */
  private *unseat(): Script {
    const { player: p, inside } = this.g;
    const { pose } = this;
    this.ridden = 0;
    const way = this.x > 500 ? -1 : 1;
    this.squash(1.2, 0.76);
    audio.inside.knock(this.x);
    yield* this.rest(0.1);
    this.squash(0.82, 1.22);
    audio.player.jump(true);
    const from = this.x;
    yield* over(0.24 / this.tempo, (u) => {
      this.x = from + way * 300 * smooth(u);
      this.y += (SITS - ABOVE - this.y) * 0.2;
      pose.tilt = way * 0.3 * Math.sin(u * Math.PI);
    });
    // Not until you are well on your way.
    for (let t = 0; t < 0.7 && p.y < 480 && !p.ground; t += DT) yield;
    const x = within(p.x);
    const [x0, y0] = [this.x, this.y];
    pose.side = inside.page.side;
    pose.face = Math.sign(x - x0) || 1;
    // Wherever you will be when you come down, if you leave it at that.
    yield* this.toBeat([this.column(x, 200)], 0.75, pose.side, (u) => {
      const k = smooth(Math.min(1, u * 1.8));
      this.x = x0 + (x - x0) * k;
      this.rear(u, y0 + (200 - y0) * Math.sin((k * Math.PI) / 2));
    });
    yield* this.down(SITS);
    this.printing = pose.side;
    yield* this.sit(1.3);
    yield* this.up();
  }

  /**
   * Somebody is up on the wall, where nothing is meant to go. Then the wall can have one. Over on his side, level with you, and
   * straight at it; which isn't dignified, and he comes down off it on his seat.
   */
  private *frank(): Script {
    const { player: p, inside } = this.g;
    const { pose } = this;
    yield* this.up();
    const way = p.x < 500 ? -1 : 1;
    const level = () => Math.max(L + HALF, Math.min(SITS - HALF, p.y));
    const lies = -way * (Math.PI / 2);
    pose.side = inside.page.side;
    pose.face = way;
    const [x0, y0] = [this.x, this.y];
    const from = 500 - way * 130;
    this.across = way;
    yield* over(0.55 / this.tempo, (u) => {
      const k = smooth(u);
      this.x = x0 + (from - x0) * k;
      this.y = y0 + (level() - y0) * k;
      pose.tilt = lies * k;
    });
    const y = level();
    const wall = way < 0 ? L : R;
    const near = from + way * (FOOT - 20);
    const box = { kind: "box", x: Math.min(wall, near), y: y - HALF, w: Math.abs(wall - near), h: HALF * 2 } as const;
    const s = this.kind ? 1.2 : 0.9;
    this.kind = false;
    yield* this.toBeat([box], s, pose.side, (u) => {
      this.y += (y - this.y) * 0.3;
      this.x = from - way * 44 * smooth(u);
      pose.tilt = lies + Math.sin(u * 22) * 0.035 * u;
    });
    pose.tilt = lies;
    this.squash(0.8, 1.28);
    this.coming = true;
    const x = this.x;
    const end = wall - way * FOOT;
    yield* over(0.24, (u) => (this.x = x + (end - x) * u * u));
    this.pressTo = pose.pressed = 1;
    this.squash(1.34, 0.7);
    this.g.fx.shake(14, way, 0);
    for (const d of [-1, 1]) this.g.dust(wall, y + d * 70, 5);
    audio.inside.print(end);
    audio.inside.land(end, 1);
    yield* wait(0.05);
    this.coming = false;
    this.cling = 0;
    yield* this.rest(0.16);
    // Back off it, all the way over, and down.
    this.pressTo = 0;
    const down = end - way * 270;
    yield* over(0.5 / this.tempo, (u) => {
      this.x = end + (down - end) * u;
      this.y = y + (SITS - y) * u * u - Math.sin(u * Math.PI) * 50;
      pose.tilt = lies * (1 - smooth(u));
    });
    this.across = 0;
    this.pose.tilt = 0;
    this.thud(1);
    yield* this.sit(1.4);
    yield* this.up();
  }

  /**
   * Left, right, and both feet together, where you are, in the hole in the bar. All of it is shown before the first of them comes
   * down. Later on there is an about turn, and he comes back.
   */
  private *march(): Script {
    const { band } = audio;
    const beat = band.beatLength;
    yield* this.up();
    const passes = this.stage ? 2 : 1;
    // When the last foot of the first pass comes down, from now.
    let clock = 0;
    let due = band.untilGap((this.stage ? 1.5 : 1.25) / this.tempo + beat * 2);
    for (let k = 0; k < passes; k++) {
      const paces = this.paces();
      if (k) due += band.untilGap(due - clock + beat * 4.2) - (due - clock);
      const at = paces.map((_, i) => due - (paces.length - 1 - i) * beat);
      const began = clock;
      const all = paces.map(({ x, side }): Omen => ({ side, t: 0, shape: this.column(x, 520) }));
      this.omens.push(...all);
      this.pose.face = Math.sign(paces[1].x - paces[0].x) || 1;
      audio.inside.stampSlam(paces[0].x, at[0] - clock);
      const tick = () => {
        clock += DT;
        all.forEach((o, i) => (o.t = Math.min(1, (clock - began) / (at[i] - began))));
      };
      for (const [i, pace] of paces.entries()) {
        const [x, y] = [this.x, this.y];
        const lean = (i % 2 ? 1 : -1) * 0.13;
        if (i || k) {
          this.pressTo = 0;
          this.leave();
          this.squash(0.86, 1.18);
          audio.player.jump(true);
        }
        this.pose.side = pace.side;
        yield* over(Math.max(0.1, at[i] - clock - FALL), (u) => {
          tick();
          const go = smooth(Math.min(1, u * 1.5));
          this.x = x + (pace.x - x) * go;
          this.y = y + (500 - y) * Math.sin((Math.min(1, u * 1.4) * Math.PI) / 2);
          this.pose.tilt = lean * Math.sin(go * Math.PI);
          this.pose.wind = u;
        });
        this.pose.wind = this.pose.tilt = 0;
        this.coming = true;
        this.squash(0.84, 1.2);
        const top = this.y;
        yield* over(FALL, (u) => {
          tick();
          this.y = top + (SITS - top) * u * u;
        });
        this.omens = this.omens.filter((o) => o !== all[i]);
        this.landed(i === 2 ? 1 : 0.75);
        this.printing = pace.side;
        yield;
        clock += DT;
        this.coming = false;
      }
    }
    // At ease.
    yield* this.sit(this.stage ? 1.8 : 2);
    yield* this.up();
  }

  /** Where he will put his feet: from whichever way there is more room, as far as you. The last of them is both at once. */
  private paces(): { x: number; side: Omen["side"] }[] {
    const { player: p, inside } = this.g;
    const yours = inside.page.side;
    const x = within(p.x);
    const way = x < 500 ? 1 : -1;
    const long = Math.min(PACE, (way > 0 ? within(R) - x : x - within(L)) / 2);
    return [
      { x: x + way * long * 2, side: yours },
      { x: x + way * long, side: other(yours) },
      { x, side: "both" },
    ];
  }

  /** On to the pad, with great dignity, and with his eye shut. It is as well not to watch. */
  private *ink(): Script {
    const { pose, pad } = this;
    const way = this.g.player.x < 500 ? 1 : -1;
    pad.x = 500 + way * 320;
    pose.side = "both";
    yield* pad.rise(true, 0.3 / this.tempo);
    pose.face = way;
    yield* this.hop((this.x + pad.x) / 2, 0.3, 90);
    yield* this.hop(pad.x, 0.4, 150, SITS - 14);
    pose.face = -way;
    yield* over(0.25 / this.tempo, (u) => (pose.open = 1 - u));
    this.open = true;
    this.took = 0;
    for (let i = 0; i < 3; i++) {
      this.pressTo = 1;
      pad.pressed = 1;
      this.squash(1.1, 0.88);
      audio.inside.ink(this.x);
      yield* over(0.52 / this.tempo, (u) => {
        pose.inked = Math.max(pose.inked, (i + u) / 3);
        // Well into the corners.
        pose.tilt = (i % 2 ? -1 : 1) * 0.07 * Math.sin(u * Math.PI);
      });
      this.pressTo = 0.15;
      yield* this.rest(0.16);
    }
    this.open = false;
    pose.open = 1;
    pose.inked = 1;
    this.pressTo = 0;
    pose.side = this.g.inside.page.side;
    this.squash(0.84, 1.2);
    yield* glide(this, this.x - way * 90, SITS - 210, 0.32 / this.tempo);
    yield* pad.rise(false, 0.2);
  }

  /** Dripping. All along the floor, on both sides of it: anywhere that has been printed is dry, and so is the air. */
  private *flood(): Script {
    const high = 330;
    this.pose.side = "both";
    yield* glide(this, 500, high, 0.5 / this.tempo);
    yield* this.toBeat([FLOODED, this.column(500, high)], 1.75, "both", (u) => this.rear(u, high));
    yield* this.down(SITS);
    this.spill.burst(this.x);
    audio.inside.ink(this.x);
    this.g.fx.shake(17, 0, 1);
    this.pose.inked = 0.5;
    this.printing = this.g.inside.page.side;
    yield* this.sit(1.8);
    yield* this.up();
  }

  /**
   * Return to sender. He goes and stands at one end of the floor and has it bring you to him, on both sides of the page, and faster
   * every time. When he comes down it is on both sides as well. In the air it hasn't got hold of you.
   */
  private *sendBack(): Script {
    const { player: p } = this.g;
    const { pose } = this;
    const way = p.x > 500 ? -1 : 1;
    const end = 500 + way * (460 - HALF - 12);
    yield* this.hop((this.x + end) / 2, 0.3, 110);
    pose.side = "both";
    yield* this.hop(end, 0.34, 130);
    pose.face = -way;
    // That way.
    this.squash(0.88, 1.16);
    this.shiverTo = 1;
    yield* over(0.4 / this.tempo, (u) => (pose.tilt = way * 0.24 * smooth(u)));
    this.pressTo = 1;
    audio.inside.knock(this.x);
    yield* over(0.18, (u) => (pose.tilt = way * 0.24 * (1 - u)));
    this.shiverTo = 0;
    this.both = true;
    for (let i = 0; i < 3; i++) {
      this.turnTo = way * (RETURN + HASTE * i) * this.tempo;
      const [y0, high] = [this.y, SITS - 250];
      this.pressTo = 0;
      this.leave();
      yield* this.toBeat([this.column(end, high)], 1, "both", (u) => this.rear(u, y0 + (high - y0) * smooth(Math.min(1, u * 2.2))));
      yield* this.down(SITS);
      this.printing = "both";
      yield* this.sit(i < 2 ? 0.4 : 0);
      if (this.ridden >= RIDDEN) break;
    }
    this.turnTo = 0;
    if (this.ridden < RIDDEN) yield* this.sit(1.7);
    this.both = false;
    yield* this.up();
  }

  /**
   * The sorting. The floor runs, and he stands at the end of it and prints: one after another they go by, and dry on the way, and
   * what has gone through the page goes by the other way. Then he spills the lot, and it is as well to be on one of them.
   */
  private *sorting(): Script {
    const { inside } = this.g;
    const { pose } = this;
    const way = this.x > 500 ? 1 : -1;
    const end = 500 + way * (460 - HALF - 12);
    const side = (pose.side = inside.page.side);
    yield* this.up();
    yield* this.turnFloor(way * (side === "front" ? -1 : 1) * SORTS);
    for (let i = 0; i < 3; i++) {
      const high = SITS - 230;
      const [x0, y0] = [this.x, this.y];
      yield* this.toBeat([this.column(end, high)], i ? 0.95 : 0.8, side, (u) => {
        const k = smooth(Math.min(1, u * 1.9));
        this.x = x0 + (end - x0) * k;
        this.rear(u, y0 + (high - y0) * k);
      });
      yield* this.down(SITS, 0.7);
      this.prints.add(end, FLOOR_Y - PRINT_H, WIDE, side, { seeps: 0.4, wets: 0.7, lasts: 5, soaks: 0.95, rides: true });
      yield* this.rest(0.14);
      this.pressTo = 0;
    }
    pose.side = "both";
    const [x0, y0] = [this.x, this.y];
    yield* this.toBeat([FLOODED, this.column(end, 330)], 1.75, "both", (u) => {
      this.x = x0 + (end - x0) * u;
      this.rear(u, y0 + (330 - y0) * smooth(Math.min(1, u * 2)));
    });
    yield* this.down(SITS);
    this.spill.burst(this.x, 1);
    audio.inside.ink(this.x);
    this.g.fx.shake(17, 0, 1);
    pose.inked = 0.3;
    yield* this.rest(1);
    yield* this.turnFloor(0);
    yield* this.sit(1.8);
    yield* this.up();
  }

  /** Three on the back wall, going up, and then he is where nobody with a complaint has ever got to. He has just printed the stairs. */
  private *upstairs(): Script {
    const { pose, prints } = this;
    const { player: p, inside } = this.g;
    const way = p.x < 500 ? 1 : -1;
    const side = (pose.side = inside.page.side);
    yield* this.up();
    for (const [i, top] of [762, 640, 518].entries()) {
      const x = 500 + way * (i - 1) * 250;
      const high = top - FOOT - 130;
      yield* glide(this, x, high, (i ? 0.22 : 0.4) / this.tempo);
      const shape = { kind: "box", x: x - HALF, y: high + FOOT, w: HALF * 2, h: top + PRINT_H - high - FOOT } as const;
      yield* this.toBeat([shape], 0.4, side, (u) => this.rear(u, high));
      yield* this.down(top - FOOT, 0.6);
      prints.add(x, top, WIDE, side, { seeps: 0.45, wets: 0.6, lasts: 9.5, soaks: 1.1 });
      yield* this.rest(0.1);
      this.pressTo = 0;
    }
    // Nose in the air. And while he is up there he has the floor done.
    const x = 500 + way * 90;
    yield* glide(this, x, 262, 0.45 / this.tempo);
    pose.side = "both";
    pose.face = way;
    pose.open = 0.3;
    this.squash(1.1, 0.9);
    this.open = true;
    this.took = 0;
    const bob = (t: number) => {
      this.y = 262 + Math.sin(t * 4) * 7;
      pose.tilt = way * (0.12 + 0.05 * Math.sin(t * 2));
    };
    audio.inside.stampSlam(x, 2.1 / this.tempo);
    let t = 0;
    yield* this.warn([FLOODED], 2.1, "both", () => bob((t += DT)));
    // From the far end, towards the bottom of the stairs: it is those or nothing.
    this.spill.burst(500 + way * 460, 0.8, 0.5);
    audio.inside.ink(x);
    const until = t + 1.9;
    // For as long as there is somebody up there with him, he stays and is hit.
    while (t < until || (p.y < 700 && t < until + 1.2)) {
      bob((t += DT));
      yield;
    }
    this.open = false;
    pose.tilt = 0;
    pose.open = 1;
    pose.side = inside.page.side;
  }

  // --- how he goes about it -------------------------------------------------------------------------------------------

  /** Everywhere he will be, coming down from there to the floor. */
  private column(x: number, from: number): Omen["shape"] {
    return { kind: "box", x: x - HALF, y: from + FOOT - 20, w: HALF * 2, h: FLOOR_Y - from - FOOT + 20 };
  }

  /** Show it for this long, or for as much longer as there is until the next beat. It lands on that. */
  private *toBeat(shapes: Omen["shape"][], least: number, side: Omen["side"], each: (u: number) => void): Script {
    const s = audio.band.untilBeat(least / this.tempo + FALL) - FALL;
    audio.inside.stampSlam(this.x, s);
    yield* this.warn(shapes, s * this.tempo, side, each);
    this.pose.tilt = 0;
  }

  /** Drawing himself up. */
  private rear(u: number, y: number): void {
    this.y = y - 26 * Math.sin((u * Math.PI) / 2);
    this.pose.tilt = Math.sin(u * 22) * 0.035 * u;
  }

  private *down(y: number, hard = 1): Script {
    this.squash(0.8, 1.28);
    this.coming = true;
    yield* drop(this, y, FALL);
    this.landed(hard);
    yield* wait(0.04);
    this.coming = false;
  }

  private landed(hard: number): void {
    this.pressTo = this.pose.pressed = 1;
    this.thud(hard);
    audio.inside.print(this.x);
  }

  /** After you, for so long. */
  private *follow(y: number, s: number): Script {
    const y0 = this.y;
    yield* over(s / this.tempo, (u) => {
      this.y = y0 + (y - y0) * smooth(u);
      const by = (within(this.g.player.x) - this.x) * 0.13;
      this.x += by;
      this.pose.tilt = Math.max(-0.16, Math.min(0.16, by * 0.012));
    });
  }

  /** Down on what he has just done, and pleased with it. This is when he can be got at. */
  private *sit(s: number): Script {
    if (!s) return;
    this.pose.open = 0.45;
    const n = Math.max(1, Math.round(s / 0.5));
    this.open = true;
    this.took = this.g.player.edgeCount < this.had ? PATIENCE - PROUD : 0;
    for (let i = 0; i < n && this.took < PATIENCE && this.ridden < RIDDEN; i++) {
      yield* this.rest(s / n);
      if (n > 1) this.squash(1.05, 0.94);
    }
    this.open = false;
    this.pose.open = 1;
  }

  /** Off it. It comes out from under him, amber first, and then it is as wet as it will ever be. */
  private leave(): void {
    const { printing: under } = this;
    if (!under) return;
    const o = { seeps: SEEPS / this.tempo, wets: this.stage ? 1.1 : 0.9, lasts: this.stage > 1 ? 4.5 : 6, rides: true };
    if (under === "both") for (const side of ["front", "back"] as const) this.prints.add(this.x, FLOOR_Y - PRINT_H, WIDE, side, o);
    else this.prints.add(this.x, FLOOR_Y - PRINT_H, WIDE, under, { ...o, soaks: 1.7 });
    this.printing = null;
  }

  /** The floor is going to go this fast instead. The slats of it shiver first. */
  private *turnFloor(v: number): Script {
    this.shiverTo = 1;
    audio.inside.knock(500);
    yield* this.rest(0.5);
    this.shiverTo = 0;
    this.turnTo = v;
  }
  private shiverTo = 0;

  /** Off the floor, if that is where he is. */
  private *up(): Script {
    this.pressTo = 0;
    if (this.y < SITS - 40) return;
    this.squash(1.14, 0.82);
    this.leave();
    yield* this.rest(0.18);
    this.squash(0.84, 1.22);
    audio.player.jump(true);
    yield* glide(this, this.x, SITS - 200, 0.26 / this.tempo);
  }

  /** Over there with both feet together. */
  private *hop(x: number, s: number, high: number, y = SITS): Script {
    this.pressTo = 0;
    this.squash(1.14, 0.84);
    this.leave();
    yield* this.rest(0.14);
    this.squash(0.88, 1.16);
    const way = Math.sign(x - this.x);
    const { pose } = this;
    pose.tilt = way * 0.1;
    yield* leap(this, x, y, s / this.tempo, high);
    pose.tilt = 0;
    this.thud(0.45);
  }

  // --- how he takes it ------------------------------------------------------------------------------------------------

  /** His cap comes off. Nothing else can happen until it is on again. */
  protected *sag(s: number): Script {
    const { pose } = this;
    this.coming = this.open = false;
    this.across = 0;
    this.pressTo = this.turnTo = this.shiverTo = 0;
    this.both = false;
    this.printing = null;
    this.prints.blot();
    this.spill.stop();
    pose.side = "both";
    pose.open = 1.3;
    this.pad.up = 0;
    const cap = (pose.cap = { x: 0, y: 0, a: 0 });
    const way = this.x > 500 ? -1 : 1;
    const [vx, spin] = [way * 230, way * 7];
    let vy = -760;
    let fall = 0;
    const from = this.x;
    let t = 0;
    // Where it is in the room, whatever he does in the meantime.
    const at = { x: this.x, y: this.y };
    const lies = SITS + 222;
    for (; t < s - 0.75; t += DT) {
      if (this.y < SITS) {
        fall += 3600 * DT;
        this.y = Math.min(SITS, this.y + fall * DT);
        if (this.y === SITS) this.thud(0.8);
      }
      vy += 2100 * DT;
      if (at.y < lies) {
        at.x = Math.max(110, Math.min(890, at.x + vx * DT));
        at.y = Math.min(lies, at.y + vy * DT);
        cap.a += spin * DT * pose.face;
      } else cap.a *= 0.8;
      this.hung(at);
      pose.tilt = Math.sin(t * 13) * 0.16 * Math.exp(-t * 2.2) - way * 0.05;
      yield;
    }
    this.y = SITS;
    // Oh, no, no, no.
    pose.face = way;
    this.squash(0.88, 1.14);
    yield* over(0.3, (u) => {
      this.x = from + (at.x - from) * smooth(u);
      this.y = SITS - Math.sin(u * Math.PI) * 50;
      this.hung(at);
    });
    this.thud(0.4);
    const [low, round] = [at.y, cap.a];
    yield* over(0.26, (u) => {
      at.y = low + (this.y - low) * u - Math.sin(u * Math.PI) * 170;
      this.hung(at);
      cap.a = round * (1 - u);
    });
    pose.cap = undefined;
    pose.tilt = 0;
    this.squash(1.16, 0.82);
    audio.inside.knock(this.x);
    pose.open = 1;
    yield* wait(0.19);
  }

  /** His cap, which is there. */
  private hung(at: { x: number; y: number }): void {
    const { cap, face } = this.pose;
    if (cap) [cap.x, cap.y] = [(at.x - this.x) * face, at.y - this.y];
  }

  /** He takes it off by himself, this time. */
  *fall(): Script {
    const { pose } = this;
    this.coming = false;
    this.pressTo = 0;
    pose.side = "both";
    pose.tilt = 0;
    yield* drop(this, SITS, Math.max(0.08, (SITS - this.y) / 1800));
    this.thud(0.7);
    yield* wait(0.5);
    const cap = (pose.cap = { x: 0, y: 0, a: 0 });
    yield* over(0.4, (u) => {
      [cap.x, cap.y, cap.a] = [-46 * smooth(u), -44 * Math.sin((u * Math.PI) / 2), -0.5 * smooth(u)];
      pose.open = 1 - 0.7 * smooth(u);
      pose.tilt = pose.face * 0.12 * smooth(u);
    });
    yield* wait(0.55);
    yield* super.fall();
  }

  quiet(): void {
    super.quiet();
    this.coming = this.open = false;
    this.across = 0;
    this.turnTo = this.shiverTo = 0;
    this.spill.stop();
    for (const b of this.floor) b.v = 0;
    const { page } = this.g.inside;
    const mine = this.prints.all.map((m) => m.leaf);
    this.prints.all = [];
    page.leaves = page.leaves.filter((s) => !mine.includes(s));
    page.refresh();
  }

  protected hold(dt: number): void {
    const { pose, g } = this;
    if (g.player.ground) this.ridden = 0;
    const up = !g.player.ground && Math.abs(g.player.x - 500) > 460 - CLING.near;
    this.cling = Math.max(0, this.cling + (up ? dt : -2 * dt));
    pose.pressed += (this.pressTo - pose.pressed) * (1 - Math.exp(-(this.pressTo ? 26 : 13) * dt));
    // The points only come out when he means it, and go in again as soon as he is down.
    const sharp = this.coming ? 1 : Math.max(0, Math.min(1, (pose.wind - 0.45) * 3));
    pose.sharp = sharp + ((pose.sharp ?? 0) - sharp) * (sharp ? 0 : Math.exp(-22 * dt));
    for (const [i, b] of this.floor.entries()) {
      b.v += ((i && !this.both ? -1 : 1) * this.turnTo - b.v) * (1 - Math.exp(-5 * dt));
      b.shiver += (this.shiverTo - b.shiver) * (1 - Math.exp(-14 * dt));
    }
    if (!this.coming && !pose.wind && !this.reeling && pose.open > 0.35) pose.face = Math.sign(g.player.x - this.x) || pose.face;
  }

  private thud(hard: number): void {
    const { g } = this;
    this.squash(1 + 0.34 * hard, 1 - 0.3 * hard);
    g.fx.shake(12 * hard, 0, 1);
    for (const d of [-1, 1]) {
      g.dust(this.x + d * 90, this.y + FOOT, Math.round(6 * hard));
      g.wind.push(this.x + d * 120, this.y + FOOT - 20, d * 500 * hard, -200 * hard, 240);
    }
    audio.inside.land(this.x, hard);
  }
}
