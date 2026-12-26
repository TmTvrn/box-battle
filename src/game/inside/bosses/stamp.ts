import { audio } from "@/audio/audio";
import { wait, type Script } from "@/engine/script";
import { DT } from "@/engine/time";
import { L, R } from "@/game/tuning";
import { on, other, type Side } from "../side";
import { belts, type Belt } from "../things/belt";
import { Pad } from "../things/pad";
import { PRINT_H } from "../things/print";
import { Prints } from "../things/prints";
import { SPILL_H, Spill } from "../things/spill";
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
/** The four places that he marches over, and which beats he puts his foot down on: left, right, nothing, right. */
const PACES = [155, 385, 615, 845] as const;
const MARCH = [0, 1, 3, 4] as const;
/** How fast the floor goes when he has it turned round, and when he only leaves it running. */
const RETURN = 250;
const DRIFT = 95;

const within = (x: number): number => Math.max(L + HALF + 8, Math.min(R - HALF - 8, x));

/**
 * THE STAMP. An official. He comes down on you, and what he prints is wet, and then it dries, and then it comes through on the
 * other side. He does it in march time. You are not franked, and he has never been so insulted.
 */
export class Stamp extends Boss<StampPose> {
  readonly id = "stamp";
  readonly name = "THE STAMP";
  readonly bars = 3;
  readonly each = 22;
  readonly pose: StampPose = { ...FIGURE, pressed: 0, inked: 1 };
  private floor: Belt[] = [];
  private prints!: Prints;
  private spill!: Spill;
  private pad!: Pad;
  /** The red of him is on its way down. */
  private coming = false;
  private pressTo = 0;
  /** How fast the floor in front ought to be going. The one behind goes the other way. */
  private turnTo = 0;
  /** What he has done since he last inked himself, and what the last of those was. */
  private done = 0;
  private last = "";
  /** He is sitting on something he hasn't let go of yet. */
  private under: Side | null = null;

  body(side: Side): Part[] {
    if (!on(this.pose.side, side)) return [];
    const { x, y } = this;
    return [
      { x, y: y - 6, r: 74 },
      { x, y: y - 60, x2: x, y2: y - 158, r: 46 },
    ];
  }

  edges(side: Side): Part[] {
    if (!this.coming || !on(this.pose.side, side)) return [];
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
    Object.assign(this.pose, { side: "front", pressed: 0, inked: 1, face: -1, open: 1, cap: undefined });
    this.coming = false;
    this.pressTo = this.turnTo = this.done = 0;
    this.last = "";
    this.under = null;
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
      if (this.done >= 3) {
        yield* this.ink();
        // As full as that, he can't put himself down anywhere without some of it going somewhere.
        if (s) yield* this.flood();
        this.done = 0;
        this.last = "";
      } else {
        const ways = [this.slam, this.march, ...(s ? [this.sendBack, this.upstairs] : [])];
        const open = ways.filter((w) => w.name !== this.last);
        const next = open[Math.floor(this.dice.roll() * open.length)];
        this.last = next.name;
        yield* next.call(this);
        this.done++;
        this.pose.inked = Math.max(0, 1 - this.done / 3);
      }
      if (this.stage > 1) this.turnTo = this.turnTo > 0 ? -DRIFT : DRIFT;
      yield* this.rest(0.45);
    }
  }

  // --- what he does -------------------------------------------------------------------------------------------------

  /** Over you, and down on you. When he is down to his last he does it again, on wherever you went. */
  private *slam(): Script {
    const again = this.stage > 1 ? 2 : 1;
    for (let i = 0; i < again; i++) {
      yield* this.up();
      this.pose.side = this.g.inside.page.side;
      yield* this.follow(ABOVE, 0.45);
      const x = within(this.g.player.x);
      const from = this.x;
      yield* this.toBeat([this.column(x, ABOVE)], i ? 0.42 : 0.55, this.pose.side, (u) => {
        this.x = from + (x - from) * smooth(Math.min(1, u * 2.4));
        this.rear(u, ABOVE);
      });
      yield* this.down(SITS);
      this.under = this.pose.side as Side;
      yield* this.sit(i < again - 1 ? 0.35 : 1.8);
    }
    yield* this.up();
  }

  /** Along the floor, one foot in front and one behind, with all of it shown before the first of them comes down. */
  private *march(): Script {
    const { player: p, inside } = this.g;
    // From the far end, towards you.
    const paces = p.x > 500 ? [...PACES] : [...PACES].reverse();
    const n = this.stage > 1 ? 4 : 3;
    const yours = paces.reduce((k, x, i) => (Math.abs(x - p.x) < Math.abs(paces[k] - p.x) ? i : k), 0);
    const foot = (i: number): Side => ((i - yours) % 2 ? other(inside.page.side) : inside.page.side);
    const sides = paces.map((_, i) => foot(i));
    yield* this.up();
    this.pose.side = sides[0];
    this.pose.face = Math.sign(paces[1] - paces[0]);
    yield* glide(this, paces[0], 520, 0.5 / this.tempo);
    const beat = audio.band.beatLength / this.tempo;
    const due = MARCH.map((b) => audio.band.untilBeat(1.3 / this.tempo) + b * beat);
    const all = paces.slice(0, n).map((x, i): Omen => ({ side: sides[i], t: 0, shape: this.column(x, 520) }));
    this.omens.push(...all);
    audio.inside.stampSlam(paces[0], due[0]);
    let clock = 0;
    const tick = () => {
      clock += DT;
      all.forEach((o, i) => (o.t = Math.min(1, clock / due[i])));
    };
    for (let i = 0; i < n; i++) {
      const [x, y] = [this.x, this.y];
      const lean = (i % 2 ? 1 : -1) * 0.13;
      if (i) {
        this.pressTo = 0;
        this.leave();
        this.pose.side = sides[i];
        this.squash(0.86, 1.18);
        audio.player.jump(true);
      }
      yield* over(Math.max(0.1, due[i] - clock - FALL), (u) => {
        tick();
        const k = smooth(Math.min(1, u * 1.5));
        this.x = x + (paces[i] - x) * k;
        this.y = y + (500 - y) * Math.sin((Math.min(1, u * 1.4) * Math.PI) / 2);
        this.pose.tilt = lean * Math.sin(k * Math.PI);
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
      this.landed(0.8);
      this.under = sides[i];
      yield;
      clock += DT;
      this.coming = false;
    }
    // At ease.
    yield* this.sit(1.8);
    yield* this.up();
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
    for (let i = 0; i < 3; i++) {
      this.pressTo = 1;
      pad.pressed = 1;
      this.squash(1.1, 0.88);
      audio.inside.ink(this.x);
      yield* over(0.62 / this.tempo, (u) => {
        pose.inked = Math.max(pose.inked, (i + u) / 3);
        // Well into the corners.
        pose.tilt = (i % 2 ? -1 : 1) * 0.07 * Math.sin(u * Math.PI);
      });
      this.pressTo = 0.15;
      yield* this.rest(0.16);
    }
    pose.open = 1;
    pose.inked = 1;
    this.pressTo = 0;
    pose.side = this.g.inside.page.side;
    this.squash(0.84, 1.2);
    yield* glide(this, this.x - way * 90, SITS - 210, 0.32 / this.tempo);
    yield* pad.rise(false, 0.2);
  }

  /** Dripping. All along the floor, on both sides of it: anywhere that has been printed is dry. */
  private *flood(): Script {
    const { pose } = this;
    pose.side = "both";
    const times = this.stage > 1 ? 2 : 1;
    for (let i = 0; i < times; i++) {
      const high = i ? 560 : 330;
      const x = i ? this.x : 500;
      const [x0, y0] = [this.x, this.y];
      if (i) this.pressTo = 0;
      const strip = { kind: "box", x: L, y: FLOOR_Y - SPILL_H, w: R - L, h: SPILL_H } as const;
      if (!i) yield* glide(this, x, high, 0.5 / this.tempo);
      yield* this.toBeat([strip, this.column(x, high)], i ? 1 : 1.35, "both", (u) => {
        const k = i ? smooth(Math.min(1, u * 1.6)) : 1;
        this.x = x0 + (x - x0) * (i ? k : 1);
        this.rear(u, i ? y0 + (high - y0) * k : high);
      });
      yield* this.down(SITS);
      this.spill.burst(this.x);
      audio.inside.ink(this.x);
      this.g.fx.shake(17, 0, 1);
      pose.inked = 0.5 - 0.3 * i;
    }
    this.under = this.g.inside.page.side;
    yield* this.sit(1.5);
    yield* this.up();
  }

  /** Return to sender. He goes and stands at one end of the floor, and has it bring you to him. Behind, it takes away whatever he puts on it. */
  private *sendBack(): Script {
    const { player: p, inside } = this.g;
    const { pose } = this;
    const way = p.x > 500 ? -1 : 1;
    const end = 500 + way * (460 - HALF - 12);
    yield* this.hop((this.x + end) / 2, 0.3, 110);
    yield* this.hop(end, 0.34, 130);
    pose.face = -way;
    // That way.
    this.squash(0.88, 1.16);
    yield* over(0.24 / this.tempo, (u) => (pose.tilt = way * 0.24 * smooth(u)));
    const yours = way * (inside.page.side === "front" ? 1 : -1);
    this.turnTo = yours * RETURN;
    this.pressTo = 1;
    audio.inside.knock(this.x);
    yield* over(0.18, (u) => (pose.tilt = way * 0.24 * (1 - u)));
    yield* this.rest(0.3);
    const times = this.stage > 1 ? 4 : 3;
    for (let i = 0; i < times; i++) {
      const [y0, high] = [this.y, SITS - 250];
      this.pressTo = 0;
      this.leave();
      pose.side = inside.page.side;
      yield* this.toBeat([this.column(end, high)], 0.95, pose.side, (u) => this.rear(u, y0 + (high - y0) * smooth(Math.min(1, u * 2.2))));
      yield* this.down(SITS);
      this.under = pose.side;
      yield* this.sit(i < times - 1 ? 0.4 : 0);
    }
    this.turnTo = 0;
    yield* this.sit(1.4);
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
      prints.add(x, top, WIDE, side, { wets: 0.9, lasts: 9.5, soaks: 1.6 });
      yield* this.rest(0.1);
      this.pressTo = 0;
    }
    // Nose in the air.
    const x = 500 + way * 90;
    yield* glide(this, x, 262, 0.45 / this.tempo);
    pose.side = "both";
    pose.face = way;
    pose.open = 0.3;
    this.squash(1.1, 0.9);
    yield* over(4.4 / this.tempo, (u) => {
      this.y = 262 + Math.sin(u * 17) * 7;
      pose.tilt = way * (0.12 + 0.05 * Math.sin(u * 9));
    });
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
    for (let i = 0; i < n; i++) {
      yield* this.rest(s / n);
      if (n > 1) this.squash(1.05, 0.94);
    }
    this.pose.open = 1;
  }

  /** Off it. It is as wet as it will ever be. */
  private leave(): void {
    if (!this.under) return;
    const lasts = this.stage > 1 ? 4.5 : 6;
    this.prints.add(this.x, FLOOR_Y - PRINT_H, WIDE, this.under, { wets: 1.25, lasts, soaks: 1.7, rides: true });
    this.under = null;
  }

  /** Off the floor, if that is where he is. */
  private *up(): Script {
    this.pressTo = 0;
    if (this.y < SITS - 40) return;
    this.squash(1.14, 0.82);
    yield* this.rest(0.12);
    this.leave();
    this.squash(0.84, 1.22);
    audio.player.jump(true);
    yield* glide(this, this.x, SITS - 200, 0.26 / this.tempo);
  }

  /** Over there with both feet together. */
  private *hop(x: number, s: number, high: number, y = SITS): Script {
    this.pressTo = 0;
    this.squash(1.14, 0.84);
    yield* this.rest(0.1);
    this.leave();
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
    this.coming = false;
    this.pressTo = this.turnTo = 0;
    this.under = null;
    this.prints.blot();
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
    this.coming = false;
    this.turnTo = 0;
    for (const b of this.floor) b.v = 0;
    const { page } = this.g.inside;
    const mine = this.prints.all.map((m) => m.leaf);
    this.prints.all = [];
    page.leaves = page.leaves.filter((s) => !mine.includes(s));
    page.refresh();
  }

  protected hold(dt: number): void {
    const { pose, g } = this;
    pose.pressed += (this.pressTo - pose.pressed) * (1 - Math.exp(-(this.pressTo ? 26 : 13) * dt));
    this.floor.forEach((b, i) => (b.v += ((i ? -1 : 1) * this.turnTo - b.v) * (1 - Math.exp(-5 * dt))));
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
