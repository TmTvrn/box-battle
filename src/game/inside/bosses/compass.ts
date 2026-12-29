import { audio } from "@/audio/audio";
import { TAU, turnTo } from "@/engine/math";
import { wait, type Script } from "@/engine/script";
import type { Box } from "@/engine/shapes";
import { DT } from "@/engine/time";
import type { Dir } from "@/game/player/blade";
import { L, R } from "@/game/tuning";
import type { Spot } from "../room";
import { on, type Side, type Where } from "../side";
import { Ring } from "../things/ring";
import type { Met } from "../things/thing";
import { Boss, FIGURE } from "./boss";
import { LEG, SKIRT, about, aimed, feet, headOf, onToe, propped, round, upright, type Stance } from "./compass/legs";
import { over, smooth } from "./moves";
import type { Part } from "./parts";
import type { CompassPose } from "./poses";

const FLOOR_Y = 880;
/** Her music is three beats to a bar, and everything that she does takes whole ones. */
const BEAT = 60 / 184;
const BAR = BEAT * 3;
const [DOWN, UP] = [Math.PI / 2, -Math.PI / 2];

/** Where in the page she puts her needle for the great circles. There are only three such places. She is exact. */
const MIDDLES: readonly Spot[] = [
  { x: 350, y: 598 },
  { x: 500, y: 546 },
  { x: 650, y: 598 },
];
/** The smallest that she draws, and the largest about each of those; and half of how wide the line is. */
const [NEAR, LINE] = [170, 24];
const widest = (c: Spot): number => Math.min(310, c.x - 88, 912 - c.x);
/** Where what she has drawn is folded up to be stood on, in radians below its middle; how wide that is, and for how long. */
const FOLDS = [0.7, -0.06, -0.86];
const FOLD_W = 84;
const STAYS = 11;
/** How many of them there can be at once. */
const KEPT = 2;

/** Between one thing and the next she is up on the page, on one toe, where nobody could get at her from the floor. */
const PERCH = 516;
/** The places that she goes up to. It is always one with some room between you. */
const PERCHES = [220, 500, 780];
/** How far apart her feet are, standing; the shortest step she takes, and the longest; and how far down she goes when she curtseys. */
const APART = 120;
const [STEP, STRIDE] = [74, 330];
const SPLITS = 400;
/** When she steps on you it is with both legs, and all of them: this much to either side. */
const THRUST = 24;
/** How far up off the floor she is when she comes back over your head. */
const ALOFT = 196;

/** How much of her there is to be had in one go when she has left herself open, and how much while she is on her knees. */
const ENOUGH = 7;
const SPOILS = 4;
/** And how much, if what she did has reached you. */
const TOUCHED = 2;
/** How far off she finishes from anybody. */
const CLEAR = 250;
/** How many times running she will have her guard knocked at, before she answers it. */
const PATIENCE = 3;
/** Seconds that anybody can be up a wall for, how near to it that is, and what she does about it: how far out from it, and how far apart her feet are. */
const CLING = { s: 2.2, near: 130 } as const;
const LADDER = { out: 250, least: 100, step: 145, steps: 5 } as const;
/** Where she lunges from, and half as wide as that is. */
const SALLE = { x: 330, y: 400, r: 38 } as const;

/**
 * COMPASS. A dancer, and a duellist, and never wrong by a hair. She puts her needle in the page and swings the pencil right
 * round it, and what she has drawn stays there, and can be stood on: so it is her own work that you climb up to get at her.
 */
export class Compass extends Boss<CompassPose> {
  readonly id = "compass";
  readonly name = "COMPASS";
  readonly bars = 4;
  readonly each = 12;
  readonly pose: CompassPose = {
    ...FIGURE,
    needle: DOWN,
    pencil: DOWN,
    kneeNeedle: 0,
    kneePencil: 0,
    planted: false,
    sharpNeedle: 0,
    sharpPencil: 0,
    skirt: 0,
  };
  private rings: Ring[] = [];
  /** What of her hurts, while it does. */
  private red: (() => Part[]) | null = null;
  /** How far the red is out on each of her points, or on its way to being. */
  private sharpTo = { needle: 0, pencil: 0 };
  /** Seconds that she is still offended for. */
  private cross = 0;
  /** She is looking where she is going, and not at you. */
  private busy = false;
  private last = "";
  /** She has finished, and it is your turn. At any other time she is on her guard, and turns all of it aside. */
  private open = false;
  /** How much of her has gone since she was last on her guard. */
  private took = 0;
  /** How many sections she had lost when somebody last got past that. She can be taken by surprise once in each. */
  private startled = -1;
  /** Times that her guard has been knocked at, with nothing to show for it. */
  private knocks = 0;
  /** Seconds that you have been up the wall. */
  private cling = 0;
  /** She has yet to show you what she does about either of those. */
  private kind = { wall: true, lunge: true };
  /** How many edges you had when she began on whatever this is. */
  private had = 0;

  /** What she set out on has reached you. Nobody has to pay for the same thing twice. */
  private get got(): boolean {
    return this.g.player.edgeCount < this.had;
  }

  /** Where she can be got at, and on which side of the page. For the bots. */
  get bare(): { x: number; y: number; side: Where }[] {
    const has = this.reeling ? this.took < SPOILS : this.open && this.took < ENOUGH;
    if (!has) return [];
    const head = headOf(this.pose);
    return [{ x: (head.x + this.x) / 2, y: (head.y + this.y) / 2, side: this.pose.side }];
  }

  body(side: Side): Part[] {
    if (!on(this.pose.side, side)) return [];
    // Her head, and as far down as the hinge.
    const head = headOf(this.pose);
    return [{ x: head.x, y: head.y, x2: this.x, y2: this.y, r: 44 }];
  }

  edges(side: Side): Part[] {
    if (!on(this.pose.side, side)) return [];
    return [...(this.red?.() ?? []), ...this.rings.filter((r) => on(r.side, side)).flatMap((r) => r.edges())];
  }

  /** It rings, if she turned it. */
  strike(b: Box, side: Side, dir?: Dir): Met | null {
    const met = super.strike(b, side, dir);
    if (!met) return met;
    if (this.reeling ? this.took < SPOILS : this.open && this.took < ENOUGH) return met;
    if (!this.reeling && !this.open) {
      if (this.startled < this.stage) {
        this.startled = this.stage;
        return met;
      }
      this.knocks++;
      this.squash(1.05, 0.95);
    }
    return { ...met, sound: "steel", dull: true };
  }

  wound(n: number, ox: number, oy: number): boolean {
    this.took += n;
    this.knocks = 0;
    return super.wound(n, ox, oy);
  }

  stagger(): void {
    super.stagger();
    this.took = this.knocks = 0;
  }

  protected settle(): void {
    for (const r of [...this.rings]) r.rubOut();
    this.rings = [];
    this.red = null;
    this.cross = 0;
    this.blunt();
    this.open = false;
    this.busy = false;
    this.last = "";
    this.took = this.knocks = this.cling = 0;
    this.startled = -1;
    this.kind = { wall: true, lunge: true };
    this.had = this.g.player.edgeCount;
    Object.assign(this.pose, {
      side: "front",
      planted: false,
      kneeNeedle: 0,
      kneePencil: 0,
      open: 1,
      face: -1,
      sharpNeedle: 0,
      sharpPencil: 0,
    });
    this.be(this.stood(680));
  }

  /** Down on one toe out of nowhere; and before anything else, a salute. */
  *enter(): Script {
    const { pose } = this;
    this.be(onToe(640, -60, DOWN - 0.1));
    yield* this.to(onToe(640, FLOOR_Y, DOWN - 0.1), 0.75);
    pose.planted = true;
    audio.player.strike("steel", this.x);
    this.g.fx.shake(4, 0, 1);
    // Once round, because she can.
    yield* over(0.62, (u) => this.spin(smooth(u) * 2, 0.9 * Math.sin(u * Math.PI)));
    yield* wait(0.12);
    // The pencil up in front of her face, and held there; and away.
    yield* this.to(onToe(640, FLOOR_Y, UP - 0.12), 0.42);
    pose.tilt = 0;
    yield* wait(0.42);
    pose.open = 0.2;
    yield* wait(0.16);
    pose.open = 1;
    audio.inside.compassTurn(this.x, 0.24);
    yield* this.to({ ...onToe(640, FLOOR_Y, DOWN + 1.5), tilt: -0.1 }, 0.2);
    yield* wait(0.3);
    yield* this.to(this.stood(680), 0.34, 26);
  }

  protected *mind(): Script {
    yield* this.rest(BEAT);
    for (;;) {
      yield* this.perch();
      if (this.pose.side !== this.g.inside.page.side) yield* this.follow();
      const { stage } = this;
      this.took = 0;
      this.had = this.g.player.edgeCount;
      if (this.cling > CLING.s || this.knocks >= PATIENCE) {
        yield* this.rest(BEAT);
        yield* this.cling > CLING.s ? this.ladder() : this.lunge();
        continue;
      }
      const ways = [
        this.circle,
        this.walk,
        this.whirl,
        ...(stage ? [this.dart, this.circle] : []),
        ...(stage > 2 ? [this.fans, this.fans] : []),
      ];
      // Somebody who is up out of the way isn't going to be troubled by anything along the floor.
      const high = this.g.player.y < 700;
      // And there are corners that she can't draw anything through.
      const past = !this.crosses();
      const not = (w: () => Script) => w.name === this.last || (high ? w === this.walk || w === this.whirl : past && w === this.circle);
      const open = ways.filter((w) => !not(w));
      const next = open.length ? open[Math.floor(this.dice.roll() * open.length)] : this.dart;
      this.last = next.name;
      yield* this.rest(BEAT * 1.5);
      yield* next.call(this);
    }
  }

  /** All of the red, away. */
  private blunt(): void {
    this.red = null;
    this.sharpTo = { needle: 0, pencil: 0 };
    this.pose.skirt = 0;
  }

  // --- getting about ------------------------------------------------------------------------------------------------

  private be(s: Stance): void {
    [this.x, this.y] = [s.x, s.y];
    Object.assign(this.pose, { x: s.x, y: s.y, needle: s.needle, pencil: s.pencil, tilt: s.tilt });
  }

  private stood(x: number, wide = APART): Stance {
    return feet({ x: x - wide / 2, y: FLOOR_Y }, { x: x + wide / 2, y: FLOOR_Y });
  }

  /** From however she is to however this is, `up` at the middle of it. In the air her knees come up. */
  private *to(s: Stance, secs: number, up = 0): Script {
    const { pose } = this;
    const [x, y, needle, pencil, tilt] = [this.x, this.y, pose.needle, pose.pencil, pose.tilt];
    const [dn, dp, dt] = [turnTo(needle, s.needle), turnTo(pencil, s.pencil), turnTo(tilt, s.tilt)];
    if (up > 60) pose.planted = false;
    yield* over(secs, (u) => {
      const k = smooth(u);
      const lift = Math.sin(u * Math.PI);
      this.be({
        x: x + (s.x - x) * k,
        y: y + (s.y - y) * k - lift * up,
        needle: needle + dn * k,
        pencil: pencil + dp * k,
        tilt: tilt + dt * k,
      });
      const bend = up > 60 ? lift * 0.8 : 0;
      [pose.kneeNeedle, pose.kneePencil] = [bend, -bend];
    });
  }

  /** On one toe, that many times round, with the other leg this far out. All that there is to see of it is that it goes to and fro. */
  private spin(turns: number, out: number): void {
    const a = turns * TAU;
    this.pose.pencil = DOWN - out * Math.cos(a) * this.way;
    this.pose.face = Math.cos(a) > 0 ? this.way : -this.way;
    this.pose.sx = 0.82 + 0.18 * Math.abs(Math.cos(a));
  }
  private way = 1;

  /** Up, and on guard: the needle in the page, well over your head, and a look down at you along the other leg. */
  private *perch(): Script {
    const { pose } = this;
    this.busy = true;
    pose.planted = false;
    const { x: px } = this.g.player;
    // The nearest to her that isn't near you.
    const [x] = PERCHES.filter((q) => Math.abs(q - px) > 260).sort((a, b) => Math.abs(a - this.x) - Math.abs(b - this.x));
    const way = Math.sign(px - x) || 1;
    yield* this.to(onToe(x, PERCH, DOWN - way * 0.62), (BEAT * 1.3) / this.tempo, 70);
    pose.planted = true;
    audio.player.strike("steel", x);
    this.g.fx.burst(x, PERCH, 4, this.g.backdrop.theme.text, 220, UP, 2);
    this.squash(1.06, 0.94);
    this.busy = false;
  }

  /** Through the page after you. One turn, and she is on the other side of it. */
  private *follow(): Script {
    const { pose } = this;
    this.busy = true;
    yield* this.to(onToe(this.x, PERCH, DOWN - 0.5), BEAT / this.tempo);
    let there = false;
    yield* over((BEAT * 1.5) / this.tempo, (u) => {
      this.spin(u, 0.7);
      if (u < 0.5 || there) return;
      there = true;
      pose.side = this.g.inside.page.side;
      audio.inside.through(pose.side === "back");
    });
    pose.sx = 1;
    this.busy = false;
  }

  /** Low, with a foot out to either side, and in no hurry to get up. It is the only time that her head is anywhere near the floor. */
  private *curtsey(x: number, wide: number, s: number, up = 0): Script {
    const { pose } = this;
    this.blunt();
    this.leaves();
    const [lo, hi] = [L_IN + wide / 2, 1000 - L_IN - wide / 2];
    // Nobody curtseys on top of somebody. Whoever would like to say something about it has to come over.
    const { x: px } = this.g.player;
    const clear = Math.abs(x - px) < CLEAR ? px + (x < px || (x === px && px > 500) ? -CLEAR : CLEAR) : x;
    const at = Math.max(lo, Math.min(hi, clear < lo || clear > hi ? px + (px < 500 ? CLEAR : -CLEAR) : clear));
    const far = Math.abs(at - this.x);
    yield* this.to(this.stood(at, wide), (0.24 + far / 1600) / this.tempo, Math.max(up, far > 120 ? 70 : 0));
    pose.planted = true;
    this.g.dust(at - wide / 2, FLOOR_Y, 3);
    this.g.dust(at + wide / 2, FLOOR_Y, 3);
    this.squash(1.05, 0.9);
    pose.open = 0.6;
    // Her head goes down, and comes up again to see what you thought of it.
    const bow = pose.face * 0.34;
    for (let t = 0; t < s && this.took < ENOUGH; t += DT * this.tempo) {
      const u = t / s;
      pose.tilt = bow * Math.sin(Math.min(1, u * 1.6) * Math.PI) + Math.sin(u * 9) * 0.03;
      yield;
    }
    pose.open = 1;
    pose.tilt = 0;
    pose.planted = false;
    this.open = false;
  }

  // --- what she does --------------------------------------------------------------------------------------------------

  /** Right round, through where you are. In, or out, or through the page: all of them will do. */
  private *circle(): Script {
    const c = this.middle();
    const r = this.reach(c);
    yield* this.draw(c, r, this.pose.side, BAR);
    if (this.stage && !this.got) {
      // And again: about the same place, but where it was safe; or later on, about another, and across it.
      const again = this.stage > 1 ? this.middle(c) : c;
      const r2 = this.stage > 1 ? this.reach(again) : r > (NEAR + widest(c)) / 2 ? NEAR : widest(c);
      if (this.stage > 1) this.pose.side = this.g.inside.page.side;
      yield* this.draw(again, r2, this.pose.side, BAR * 0.8);
    }
    yield* this.curtsey(this.x, SPLITS, this.stage ? 1.45 : 1.75, 40);
  }

  private middle(not?: Spot): Spot {
    const { player: p } = this.g;
    const off = (m: Spot) => Math.abs(Math.hypot(p.x - m.x, p.y - m.y) - 240);
    return MIDDLES.filter((m) => m !== not).sort((a, b) => off(a) - off(b))[0];
  }
  /** She leaves herself open. If she has just touched you, she is very pleased, and has kept most of her guard up: there is one blow in it. */
  private leaves(): void {
    this.open = true;
    if (this.got) this.took = Math.max(this.took, ENOUGH - TOUCHED);
  }

  /** Whether there is a circle that goes through where you are. */
  private crosses(): boolean {
    const { player: p } = this.g;
    const c = this.middle();
    return Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - this.reach(c)) < LINE;
  }
  private reach(c: Spot): number {
    const { player: p } = this.g;
    return Math.max(NEAR, Math.min(widest(c), Math.hypot(p.x - c.x, p.y - c.y)));
  }

  private *draw(c: Spot, r: number, side: Where, s: number): Script {
    const { pose } = this;
    this.busy = true;
    const way = (this.way = this.g.player.x > c.x ? 1 : -1);
    pose.face = way;
    const from = upright(r, way);
    // Up, and the needle in; and there she stands on it, with the pencil out, for you to look at.
    this.squash(0.92, 1.1);
    yield* this.to(about(c, r, from, way), (BEAT * 1.4) / this.tempo, 90);
    pose.planted = true;
    audio.player.strike("steel", c.x);
    this.g.fx.burst(c.x, c.y, 5, this.g.backdrop.theme.text, 260, UP, 2);
    audio.inside.compassTurn(c.x, s / this.tempo);
    yield* this.warn([{ kind: "arc", x: c.x, y: c.y, r0: r - LINE, r1: r + LINE, a0: from, a1: from + way * TAU }], s, side, (u) =>
      // Back a little first, for the swing of it.
      this.be(about(c, r, from - way * 0.42 * smooth(u), way))
    );
    const ring = this.pencilled({ x: c.x, y: c.y, r0: r - LINE, r1: r + LINE, from, turn: way * TAU, side, stays: STAYS });
    this.sharpTo.pencil = 1;
    const left = this.ahead(ring);
    yield* over(BAR / this.tempo, (u) => {
      // Slowly, and then not, and then slowly.
      const k = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
      ring.drawn = k;
      left(k);
      this.be(about(c, r, from - way * 0.42 * (1 - Math.min(1, u * 8)) + way * TAU * k, way));
      if (Math.random() < 0.5) this.g.fx.burst(...at(round(c, ring.head, r)), 1, this.g.backdrop.theme.text, 240, ring.head, 1.5);
    });
    ring.finish(FOLDS, FOLD_W);
    this.g.fx.shake(6);
    audio.paper.unfold(0.6, c.x);
    this.blunt();
    this.be(about(c, r, from, way));
  }

  /** What there is still to come of it stays amber, and the pencil eats it up. Call it with how much has been done. */
  private ahead(ring: Ring): (done: number) => void {
    const { x, y, r0, r1, from, turn, side } = ring.plan;
    const shape = { kind: "arc" as const, x, y, r0, r1, a0: from, a1: from + turn };
    const omen = { side, t: 0, shape };
    this.omens.push(omen);
    return (done) => {
      shape.a0 = from + turn * done;
      if (done >= 1) this.omens = this.omens.filter((o) => o !== omen);
    };
  }

  private pencilled(plan: ConstructorParameters<typeof Ring>[1]): Ring {
    const ring = new Ring(this.g, plan);
    const { page } = this.g.inside;
    this.rings = this.rings.filter((q) => page.things.includes(q));
    // The oldest goes, if there are too many to read.
    if (this.rings.length >= KEPT) this.rings[0].left = Math.min(this.rings[0].left, 1);
    this.rings.push(ring);
    page.things = [...page.things, ring];
    return ring;
  }

  /** One, two, three: needle, pencil, needle, and every one of them is where you were. Later on the last one goes right through the page. */
  private *walk(): Script {
    this.busy = true;
    const n = this.stage > 1 ? 5 : 3;
    let which: "needle" | "pencil" = "needle";
    for (let i = 0; i < n && !this.got; i++) {
      const last = i === n - 1 && this.stage > 0;
      if (last) this.pose.side = "both";
      yield* this.stab(which, i && !last ? BEAT * 1.7 : BEAT * 2.2);
      which = which === "needle" ? "pencil" : "needle";
    }
    this.pose.side = this.g.inside.page.side;
    yield* this.curtsey(this.x, 330, 1.4);
  }

  private tips(): { needle: Spot; pencil: Spot } {
    return { needle: round(this, this.pose.needle, LEG), pencil: round(this, this.pose.pencil, LEG) };
  }

  private *stab(which: "needle" | "pencil", s: number): Script {
    const { pose } = this;
    const other = which === "needle" ? "pencil" : "needle";
    const still = { ...this.tips()[other], y: FLOOR_Y };
    const want = this.g.player.x - still.x;
    // However near you are, it is a step.
    const near = (Math.sign(want) || pose.face || 1) * Math.max(STEP, Math.min(STRIDE, Math.abs(want)));
    const x = still.x + near < 60 || still.x + near > 940 ? Math.max(60, Math.min(940, still.x - Math.sign(near) * STEP)) : still.x + near;
    const foot = { x, y: FLOOR_Y };
    const way = (pose.face = Math.sign(x - still.x) || 1);
    const end = which === "needle" ? feet(foot, still) : feet(still, foot);
    const [x0, y0, a0, b0] = [this.x, this.y, pose[which], pose[other]];
    // Up on the one that stays, with the other lifted and held out over where it is going to come down.
    const lean = DOWN + way * 0.12;
    const poised = round(still, lean + Math.PI, LEG);
    const raised = DOWN - way * (Math.abs(x - still.x) < 90 ? 2.2 : 1.75);
    pose.planted = other === "needle";
    audio.inside.compassTurn(x, s / this.tempo);
    // From up on the page she waits, and comes down at the last moment.
    const high = this.y < 500;
    yield* this.warn([{ kind: "way", pts: [at(still), at(end), at(foot)], w: THRUST * 2 }], s, pose.side, (u) => {
      const k = smooth(high ? Math.max(0, u * 1.8 - 0.8) : Math.min(1, u * 1.9));
      this.x = x0 + (poised.x - x0) * k;
      this.y = y0 + (poised.y - y0) * k;
      pose[other] = b0 + turnTo(b0, lean) * k;
      pose[which] = a0 + turnTo(a0, raised) * k - way * 0.16 * smooth(Math.max(0, u * 2 - 1));
      pose.tilt = -way * 0.12 * k;
    });
    const [x1, y1, a1, b1] = [this.x, this.y, pose[which], pose[other]];
    this.sharpTo = { needle: 2, pencil: 2 };
    yield* over(0.1, (u) => {
      const k = u * u;
      [this.x, this.y, pose.tilt] = [x1 + (end.x - x1) * k, y1 + (end.y - y1) * k, way * 0.16 * k];
      pose[which] = a1 + turnTo(a1, end[which]) * k;
      pose[other] = b1 + turnTo(b1, end[other]) * k;
    });
    this.red = () => [still, foot].map((f) => ({ x: end.x, y: end.y, x2: f.x, y2: f.y, r: THRUST }));
    pose.planted = true;
    this.g.fx.shake(6, 0, 1);
    this.g.dust(x, FLOOR_Y, 5);
    audio.player.strike("steel", x);
    audio.inside.land(x, 0.3);
    yield* wait(0.12);
    this.blunt();
    yield* this.rest(BEAT * 0.5);
  }

  /**
   * On one toe, from one side of the page to the other, with the pencil going round her so fast that it is a skirt. Later on she
   * comes back again, on the other side of the page; and later still that is over your head.
   */
  private *whirl(): Script {
    const { pose } = this;
    const way = this.x < 500 ? 1 : -1;
    yield* this.pirouette(way, 0, BAR * 0.95);
    if (this.stage && !this.got) {
      // Through the page, as she turns round at the end of it.
      pose.side = pose.side === "back" ? "front" : "back";
      audio.inside.through(pose.side === "back");
      yield* this.pirouette(-way, this.stage > 1 ? ALOFT : 0, BAR * 0.8);
    }
    pose.side = this.g.inside.page.side;
    yield* this.curtsey(this.x + this.way * -40, 340, 1.5);
  }

  private *pirouette(way: number, up: number, s: number): Script {
    const { pose } = this;
    this.busy = true;
    this.way = pose.face = way;
    const [x0, x1, foot] = [500 - way * 300, 500 + way * 300, FLOOR_Y - up];
    // It is shown while she is still up there, out of the way.
    yield* this.to(onToe(x0, PERCH, DOWN - way * 0.72), (BEAT * 1.4) / this.tempo, Math.abs(this.x - x0) > 120 ? 60 : 14);
    pose.planted = true;
    audio.inside.compassTurn(x0, s / this.tempo);
    const y = foot - LEG;
    const tiers = SKIRT.map(({ down, out, r }) => ({
      kind: "way" as const,
      pts: [[x0 - way * (out + r), y + down] as const, [x1 + way * (out + r), y + down] as const],
      w: r * 2,
    }));
    yield* this.warn(tiers, s, pose.side, (u) => {
      // Wound up the other way, and then the first slow turn of it.
      pose.pencil = DOWN - way * (0.72 + 0.95 * smooth(Math.min(1, u * 1.5)));
      pose.tilt = -way * 0.16 * smooth(u);
      const down = Math.max(0, u * 4 - 3);
      this.y = PERCH - LEG + 8 * smooth(u) * (1 - down) + (y - PERCH + LEG) * down * down;
    });
    this.y = y;
    pose.planted = false;
    this.g.fx.shake(4, 0, 1);
    if (!up) this.g.dust(x0, FLOOR_Y, 6);
    this.red = () => SKIRT.map(({ down, out, r }) => ({ x: this.x - out, y: this.y + down, x2: this.x + out, y2: this.y + down, r }));
    let next = 0;
    yield* over((BAR * 1.15) / this.tempo, (u) => {
      const k = u * 0.55 + smooth(u) * 0.45;
      this.x = x0 + (x1 - x0) * k;
      this.spin(k * 4, 0.71);
      pose.skirt = Math.min(1, u * 14);
      pose.tilt = way * 0.1;
      this.g.fx.shake(1.5, way, 0);
      if (u < next) return;
      next = u + 0.09;
      if (!up) this.g.dust(this.x, FLOOR_Y, 2);
      this.g.wind.push(this.x, foot - 54, way * 700, -120, 220);
    });
    this.blunt();
    pose.sx = 1;
    pose.face = way;
  }

  /**
   * Straight up, shut like a pair of scissors; and down on you, both points first. Later on, while she is in there, a quick small
   * arc about where she is: you want to be right inside it, or well out of it.
   */
  private *dart(): Script {
    const { pose, g } = this;
    this.busy = true;
    const { player: p } = g;
    const x = () => Math.max(110, Math.min(890, p.x));
    pose.planted = false;
    this.squash(0.84, 1.2);
    audio.player.jump(true);
    const shut = (sx: number, y: number): Stance => ({ x: sx, y, needle: DOWN + 0.07, pencil: DOWN - 0.07, tilt: 0 });
    yield* this.to(shut(x(), 300), (BEAT * 1.6) / this.tempo, 60);
    const to = x();
    const from = this.x;
    const s = BEAT * 2.2;
    audio.inside.compassTurn(to, s / this.tempo);
    const pts = [
      [to, 500],
      [to, FLOOR_Y],
    ] as const;
    yield* this.warn([{ kind: "way", pts, w: 76 }], s, this.stage > 1 ? "both" : pose.side, (u) => {
      this.x = from + (to - from) * smooth(Math.min(1, u * 2.4));
      this.y = 300 - 34 * smooth(u);
      // Turning on the way up, like a screw.
      pose.face = Math.cos(u * u * 16) > 0 ? 1 : -1;
      const open = 0.07 + 0.2 * Math.sin(Math.min(1, u * 1.3) * Math.PI);
      [pose.needle, pose.pencil] = [DOWN + open, DOWN - open];
    });
    const was = pose.side;
    if (this.stage > 1) pose.side = "both";
    this.sharpTo = { needle: 2, pencil: 2 };
    this.red = () => [{ x: this.x, y: this.y + 60, x2: this.x, y2: this.y + LEG - 14, r: 38 }];
    const y0 = this.y;
    yield* over(0.13, (u) => this.be(shut(to, y0 + (FLOOR_Y - LEG + 14 - y0) * u * u)));
    yield* wait(0.05);
    this.blunt();
    pose.planted = true;
    this.squash(1.12, 0.86);
    g.fx.shake(13, 0, 1);
    for (const d of [-1, 1]) g.dust(to + d * 30, FLOOR_Y, 7);
    g.wind.push(to, FLOOR_Y - 30, 0, -500, 260);
    audio.inside.land(to, 0.8);
    pose.side = was;
    if (this.stage && !this.got) yield* this.flick({ x: to, y: FLOOR_Y });
    yield* this.pulls(DOWN);
  }

  /** She has gone in too far. She pulls, and thinks nobody has seen, and pulls. */
  private *pulls(a: number): Script {
    const { pose } = this;
    const { x, y } = this;
    const tilt = a - DOWN;
    this.leaves();
    for (let i = 0; i < 4 && this.took < ENOUGH; i++) {
      const way = i % 2 ? 1 : -1;
      yield* over(0.38 / this.tempo, (u) => {
        const k = Math.sin(u * Math.PI);
        pose.tilt = tilt + way * 0.3 * k;
        this.x = x + way * 9 * k * Math.sin(a);
        this.y = y - way * 9 * k * Math.cos(a);
      });
      const tip = round(this, a, LEG);
      this.g.dust(tip.x, tip.y, 1);
    }
    pose.tilt = tilt;
    pose.planted = false;
    this.open = false;
  }

  /** Over from one side of her to the other, on the one point that is still in the floor. */
  private *flick(c: Spot): Script {
    const { pose } = this;
    const way = (this.way = pose.face = Math.sign(this.g.player.x - c.x) || 1);
    const [r, from] = [168, way > 0 ? Math.PI : 0];
    const turn = way * Math.PI;
    const lean = (a: number): Stance => {
      const s = onToe(c.x, c.y, a);
      // Only the pencil goes round. The rest of her has quite enough to do to stay up.
      return { ...s, x: c.x + Math.cos(a) * 26, pencil: a, tilt: Math.cos(a) * 0.12 };
    };
    const s = BEAT * 2.4;
    audio.inside.compassTurn(c.x, s / this.tempo);
    const [x0, p0] = [this.x, pose.pencil];
    yield* this.warn([{ kind: "arc", ...c, r0: r - LINE, r1: r + LINE, a0: from, a1: from + turn }], s, pose.side, (u) => {
      const k = smooth(Math.min(1, u * 2));
      this.x = x0 + (lean(from).x - x0) * k;
      pose.pencil = p0 + turnTo(p0, from) * k;
    });
    const ring = this.pencilled({ ...c, r0: r - LINE, r1: r + LINE, from, turn, side: pose.side, stays: 0.8 });
    const left = this.ahead(ring);
    this.sharpTo.pencil = 1;
    yield* over((BEAT * 1.1) / this.tempo, (u) => {
      ring.drawn = u;
      left(u);
      this.be(lean(from + turn * u));
    });
    ring.finish([], 0);
    this.blunt();
    yield* this.to(onToe(c.x, c.y, DOWN - way * 0.1), 0.16);
  }

  /** The flat of the pencil, and most of the page: from one side of her over to the other, and back. Both sides of it. Close to her is all there is. */
  private *fans(): Script {
    const { pose } = this;
    this.busy = true;
    const c = { x: 500, y: FLOOR_Y - 6 };
    const first = this.g.player.x < 500 ? -1 : 1;
    const [r0, r1] = [190, 440];
    for (const way of [first, -first]) {
      if (this.got) break;
      this.way = pose.face = way;
      // As low as she can begin it with her head off the floor.
      const lag = Math.acos(r1 / (2 * LEG));
      const from = way > 0 ? Math.PI + lag + 0.22 : -lag - 0.22;
      const turn = way * (Math.PI - lag - 0.22);
      // And with her chin up, all the way over.
      const stance = (a: number): Stance => {
        const it = about(c, r1, a, way);
        return { ...it, tilt: turnTo(0, it.tilt) * 0.3 };
      };
      yield* this.to(stance(from), (BEAT * 1.8) / this.tempo, 70);
      pose.planted = true;
      pose.side = "both";
      const s = BAR * 1.15;
      audio.inside.compassTurn(500 - way * 300, s / this.tempo);
      yield* this.warn([{ kind: "arc", ...c, r0, r1, a0: from, a1: from + turn }], s, "both", (u) => {
        this.be(stance(from));
        pose.tilt -= way * 0.3 * smooth(u);
        pose.kneePencil = -0.3 * smooth(u) * way * pose.face;
      });
      pose.kneePencil = 0;
      const ring = this.pencilled({ ...c, r0, r1, from, turn, side: "both", stays: 0.9 });
      const left = this.ahead(ring);
      this.sharpTo.pencil = 1;
      yield* over((BAR * 0.62) / this.tempo, (u) => {
        const k = u * 0.5 + u * u * 0.5;
        ring.drawn = k;
        left(k);
        this.be(stance(from + turn * k));
      });
      ring.finish([], 0);
      this.blunt();
      this.g.fx.shake(12, way, 0);
      this.g.wind.push(500 + way * 300, 700, way * 900, 300, 400);
      audio.inside.land(500 + way * 380, 0.7);
      pose.planted = false;
    }
    pose.side = this.g.inside.page.side;
    yield* this.curtsey(500 - first * 120, SPLITS, 1.6, 60);
  }

  // --- what she won't have ----------------------------------------------------------------------------------------------

  /**
   * Somebody has been up the wall for some time. She has two points, and it is only another piece of paper: one over the other, she
   * walks up it, from the bottom to the top. Down off it, or through the page.
   */
  private *ladder(): Script {
    const { pose, g } = this;
    this.busy = true;
    pose.side = g.inside.page.side;
    const way = g.player.x < 500 ? -1 : 1;
    const wall = way < 0 ? L : R;
    const { out, least, step, steps } = LADDER;
    /** With her feet this far up it: first the one goes on, and then the other comes after. */
    const stance = (u: number): Stance => {
      const k = Math.min(steps - 1e-6, u * steps);
      const [n, part] = [Math.floor(k), k % 1];
      const [high, low] = [smooth(Math.min(1, part * 2)), smooth(Math.max(0, part * 2 - 1))];
      return propped(wall, FLOOR_Y - least - step * (n + high), FLOOR_Y - step * (n + low), -way);
    };
    pose.face = way;
    yield* this.to(stance(0), (BEAT * 1.8) / this.tempo, 80);
    pose.planted = true;
    audio.player.strike("steel", wall);
    const s = this.kind.wall ? 1.35 : 0.95;
    this.kind.wall = false;
    audio.inside.compassTurn(wall, s / this.tempo);
    const from = stance(0);
    yield* this.warn([{ kind: "box", x: way < 0 ? L : R - out, y: 24, w: out, h: FLOOR_Y - 24 }], s, pose.side, (u) => {
      // Down on her knees a little, for the push; and her chin up, to see how far it is.
      const k = smooth(Math.min(1, u * 1.4));
      [this.x, this.y] = [from.x + way * 16 * k, from.y + 10 * k + Math.sin(u * 44) * 2 * u];
      [pose.kneeNeedle, pose.kneePencil] = [0.36 * k, -0.36 * k];
      pose.tilt = from.tilt + way * 0.42 * k;
    });
    pose.kneeNeedle = pose.kneePencil = 0;
    this.sharpTo = { needle: 2, pencil: 2 };
    this.red = () => Object.values(this.tips()).map((f) => ({ x: this.x, y: this.y, x2: f.x, y2: f.y, r: THRUST }));
    let next = 0;
    yield* over(1.05 / this.tempo, (u) => {
      this.be(stance(u));
      if (u * steps * 2 < next) return;
      next++;
      const { y } = this.tips()[next % 2 ? "needle" : "pencil"];
      audio.player.strike("steel", wall);
      g.fx.shake(5, way, 0);
      g.fx.burst(wall, y, 4, g.backdrop.theme.text, 300, way < 0 ? 0 : Math.PI, 1.4);
    });
    this.blunt();
    this.cling = 0;
    pose.planted = false;
    yield* wait(0.1);
    // There is no more of it. She comes off as if that had been the idea.
    yield* this.curtsey(500 + way * 90, SPLITS, 1.7, 60);
  }

  /** Somebody has been knocking at her guard. Very well: heels together, a long way off, and all the way across, through where you are. */
  private *lunge(): Script {
    const { pose, g } = this;
    this.busy = true;
    this.knocks = 0;
    pose.side = g.inside.page.side;
    const { player: p } = g;
    const from = { x: 500 + (p.x < 500 ? 1 : -1) * SALLE.x, y: SALLE.y };
    const aim = () => Math.atan2(Math.min(p.y, FLOOR_Y - 40) - from.y, p.x - from.x);
    pose.face = Math.sign(p.x - from.x);
    this.squash(0.84, 1.2);
    audio.player.jump(true);
    yield* this.to(aimed(from.x, from.y, aim()), (BEAT * 1.8) / this.tempo, 70);
    const a = aim();
    const [c, d] = [Math.cos(a), Math.sin(a)];
    // As far as whatever is that way: the wall, or the floor.
    const far = Math.min(((c < 0 ? L : R) - from.x) / c, d > 0 ? (FLOOR_Y - from.y) / d : 1e9);
    const end = round(from, a, far);
    const s = this.kind.lunge ? 1.3 : 0.9;
    this.kind.lunge = false;
    audio.inside.compassTurn(from.x, s / this.tempo);
    const back = round(from, a, -46);
    yield* this.warn([{ kind: "way", pts: [at(from), at(end)], w: SALLE.r * 2 }], s, pose.side, (u) => {
      // A salute; and drawn back, all of her, as far as the string goes.
      const k = smooth(Math.max(0, u * 1.6 - 0.6));
      const open = 0.07 + 0.5 * Math.sin(Math.min(1, u * 1.7) * Math.PI);
      this.be({ ...aimed(from.x + (back.x - from.x) * k, from.y + (back.y - from.y) * k, a), needle: a + open, pencil: a - open });
      pose.sx = 1 + Math.sin(u * 50) * 0.02 * u;
    });
    this.sharpTo = { needle: 2, pencil: 2 };
    this.red = () => {
      const tip = round(this, a, LEG - 14);
      return [{ x: this.x, y: this.y, x2: tip.x, y2: tip.y, r: SALLE.r - 6 }];
    };
    const stop = round(from, a, far - LEG + 14);
    yield* over(0.2, (u) => {
      const k = u * u;
      this.be(aimed(back.x + (stop.x - back.x) * k, back.y + (stop.y - back.y) * k, a));
    });
    yield* wait(0.05);
    this.blunt();
    pose.planted = true;
    this.squash(1.12, 0.86);
    g.fx.shake(13, c, d);
    g.fx.burst(end.x, end.y, 9, g.backdrop.theme.text, 420, a + Math.PI, 1.2);
    audio.player.strike("steel", end.x);
    audio.inside.land(end.x, 0.8);
    yield* this.pulls(a);
  }

  // --- how she takes it -------------------------------------------------------------------------------------------------

  /** How dare you. */
  protected flinch(ox: number): void {
    this.cross = 0.45;
    if (!this.red && !this.pose.wind) this.pose.tilt += ox * 0.16 || this.pose.face * -0.14;
  }

  protected *sag(s: number): Script {
    const { pose } = this;
    this.open = false;
    this.blunt();
    for (const r of this.rings) if (r.hot) r.rubOut();
    this.rings = this.rings.filter((r) => !r.hot);
    pose.side = "both";
    pose.face = this.way = Math.sign(this.g.player.x - this.x) || 1;
    this.busy = true;
    audio.inside.stagger(this.x);
    const x = Math.max(280, Math.min(720, this.x));
    // Her legs go out from under her, both ways at once.
    yield* this.to(this.stood(x, SPLITS + 20), 0.42, 50);
    pose.planted = true;
    this.squash(1.16, 0.78);
    this.g.fx.shake(8, 0, 1);
    pose.open = 0.25;
    yield* over(s - 0.4, (u) => (pose.tilt = pose.face * (0.42 + Math.sin(u * 14) * 0.06 * (1 - u))));
    pose.open = 1;
    pose.planted = false;
    pose.side = this.g.inside.page.side;
    this.busy = false;
  }

  /** She knows how it is done. Both feet together, the pencil up, and down as far as she goes. */
  *fall(): Script {
    const { pose } = this;
    this.blunt();
    for (const r of [...this.rings]) r.rubOut();
    pose.side = "both";
    pose.sx = pose.sy = 1;
    const x = Math.max(260, Math.min(740, this.x));
    pose.face = Math.sign(this.g.player.x - x) || 1;
    const way = pose.face;
    yield* this.to(onToe(x, FLOOR_Y, DOWN - way * 0.1), 0.5, 30);
    pose.planted = true;
    yield* this.to(onToe(x, FLOOR_Y, UP + way * 0.12), 0.45);
    yield* wait(0.4);
    yield* this.to({ ...this.stood(x, SPLITS), tilt: way * 0.75 }, 0.7);
    pose.open = 0.15;
    yield* wait(0.65);
    yield* super.fall();
  }

  protected hold(dt: number): void {
    const { pose, g } = this;
    this.cross = Math.max(0, this.cross - dt);
    this.had = Math.max(this.had, g.player.edgeCount);
    const up = !g.player.ground && Math.abs(g.player.x - 500) > 460 - CLING.near;
    this.cling = Math.max(0, this.cling + (up ? dt : -2 * dt));
    const k = 1 - Math.exp(-30 * dt);
    pose.sharpNeedle += (this.sharpTo.needle - pose.sharpNeedle) * k;
    pose.sharpPencil += (this.sharpTo.pencil - pose.sharpPencil) * k;
    if (this.cross > 0) {
      // She won't look at you.
      pose.lookX = -Math.sign(g.player.x - this.x) * 0.9;
      pose.lookY = -0.7;
      pose.open = 0.42;
    } else if (pose.open === 0.42) pose.open = 1;
    if (!this.busy && this.live) {
      pose.face = Math.sign(g.player.x - this.x) || pose.face;
      this.way = pose.face;
      // Weight from one foot to the other, on the beat.
      pose.tilt += (Math.sin((g.time * Math.PI) / BEAT) * 0.05 - pose.tilt) * Math.min(1, 10 * dt);
    }
  }
}

/** How near the wall a foot goes. */
const L_IN = 62;
const at = (p: Spot): [number, number] => [p.x, p.y];
