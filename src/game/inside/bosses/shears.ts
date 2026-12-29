import { audio } from "@/audio/audio";
import { wait, type Script } from "@/engine/script";
import type { Box } from "@/engine/shapes";
import type { Dir } from "@/game/player/blade";
import { L, R } from "@/game/tuning";
import { LEDGE_H, slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import { on, other, type Side } from "../side";
import { Hung } from "../things/hung";
import type { Met } from "../things/thing";
import { Boss, FIGURE } from "./boss";
import { over, smooth, together } from "./moves";
import type { Part } from "./parts";
import type { Figure, ShearsPose } from "./poses";
import { Blade, DOWN, FLOOR_Y, POINT, RING, STANDS, turnBy } from "./shears/blade";
import {
  ALOFT,
  ENDS,
  ENOUGH,
  GAP,
  JAWS,
  KNEE,
  NEAR,
  PATIENCE,
  POLITE,
  ROUND,
  RUN,
  SPOILS,
  STILL,
  STRIDE,
  STRIP,
  STRIPS,
  WIDE,
} from "./shears/measure";
import { Slit } from "./shears/slit";

const within = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

/**
 * THE SHEARS. There were two halves of them, and then the rivet went. They are very polite about it: one on the front of the page and
 * one on the back, and each waits for the other to have finished. On his guard, either of them turns aside anything you do. But they
 * put a great deal into whatever they do, and it takes them with it: so the one on your side ends up at the far end of the room, and
 * the one who isn't ends up at yours. When one of them has had enough, the other picks him up, and then there is only one of them,
 * and it is a pair.
 */
export class Shears extends Boss<Figure & ShearsPose> {
  readonly id = "shears";
  readonly name = "THE SHEARS";
  readonly bars = 4;
  readonly each = 10;
  private one = new Blade(0, 330, STANDS);
  private two = new Blade(1, 670, STANDS);
  readonly pose: Figure & ShearsPose = { ...FIGURE, side: "both", blades: [this.one.pose, this.two.pose], joined: null };
  /** Whichever has the other in hand, once they are together. */
  private lead = this.one;
  /** The last of them to be struck. */
  private struck = this.one;
  /** How far open they are meant to be. */
  private openTo = 0;
  /** Together, and closing on something: everything between them is cut. */
  private closing = false;
  /** The leg that is coming down: where. */
  private foot: number | null = null;
  /** On their points. */
  private walking = false;
  private strips: Hung[] = [];
  private last = "";
  /** What is still to come before any of it comes again, and the last section that they had something new for. */
  private bag: (() => Script)[] = [];
  private met = 0;
  /** Whoever has missed, and hasn't got himself together yet. This is the time to hit him. */
  private spent: Blade[] = [];
  /** How much of them has gone since they last missed. */
  private took = 0;
  /** How many sections they had lost when somebody last got past their guard. They can be taken by surprise once in each. */
  private startled = -1;
  /** The other end of them as well: there is all of them in it, from the wall they have come out of. */
  private through = false;
  /** Bounces on their heads, since you were last on the ground. */
  private heads = 0;
  /** Seconds that you have been off the floor, about there; and whether they have yet to lose patience with you. */
  private aloft = 0;
  private perch = 500;
  private kind = true;
  /** Times that their guard has been hit, without anybody getting anywhere by it; and seconds since. */
  private knocks = 0;
  private since = 9;
  /** How many edges you had when they began on whatever this is. */
  private had = 0;

  private get pair(): boolean {
    return this.pose.joined !== null;
  }
  /** The one on your side of the page, and the one who isn't. */
  private get mine(): Blade {
    return on(this.one.side, this.g.inside.page.side) ? this.one : this.two;
  }
  private not(b: Blade): Blade {
    return b === this.one ? this.two : this.one;
  }
  /** Which way the far end of the room is, from you: -1 for the left. */
  private get far(): number {
    return this.g.player.x > 500 ? -1 : 1;
  }
  /** What they set out on has reached you. Nobody has to pay for the same thing twice. */
  private get got(): boolean {
    return this.g.player.edgeCount < this.had;
  }
  /** Where they can be got at, and on which side of the page. For the bots. */
  get bare(): { x: number; y: number; side: Side | "both" }[] {
    if (this.reeling) return this.pair || !this.mine.out ? [{ x: this.mine.x, y: this.mine.y, side: "both" }] : [];
    return this.spent.map(({ x, y, a, side }) => ({ x: x - Math.cos(a) * 40, y: y - Math.sin(a) * 40, side: side as Side }));
  }

  // --- what there is of them ------------------------------------------------------------------------------------------

  body(side: Side): Part[] {
    if (!this.pair) return [this.mine, this.not(this.mine)].filter((b) => on(b.side, side)).flatMap((b) => (b.pose.gone ? [] : b.body()));
    const { x, y, a } = this.lead;
    const half = this.pose.joined! / 2;
    const [[ax, ay], [bx, by]] = [this.handle(a - half, 1), this.handle(a + half, -1)];
    if (this.pose.parted) {
      const one = on(this.lead.side, side);
      const [hx, hy] = one ? [ax, ay] : [bx, by];
      return [{ x: hx, y: hy, r: 46 }, { x, y, r: 34 }, ...this.legs(one ? -half : half).map((p) => ({ ...p, r: 22 }))];
    }
    return [{ x: ax, y: ay, x2: bx, y2: by, r: 50 }, { x, y, r: 34 }, ...this.legs(-half, half).map((p) => ({ ...p, r: 22 }))];
  }

  private handle(a: number, up: number): [number, number] {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = RING.over * up;
    return [this.lead.x - c * RING.back - s * k, this.lead.y - s * RING.back + c * k];
  }

  /** From the rivet towards their points, at each of these angles from the way they are facing. */
  private legs(...at: number[]): Part[] {
    const { x, y, a } = this.lead;
    return at.map((d) => {
      const [c, s] = [Math.cos(a + d), Math.sin(a + d)];
      return { x: x + c * 30, y: y + s * 30, x2: x + c * (POINT - 4), y2: y + s * (POINT - 4), r: 17 };
    });
  }

  edges(side: Side): Part[] {
    if (!this.pair) return [this.one, this.two].filter((b) => on(b.side, side)).flatMap((b) => b.edges());
    if (this.foot !== null) return [{ x: this.foot, y: KNEE + 30, x2: this.foot, y2: FLOOR_Y - 6, r: 20 }];
    if (!this.lead.sharp) return [];
    const half = this.pose.joined! / 2;
    if (this.through) {
      const [bx, by] = this.lead.at(-120);
      return [...this.legs(-half, half), { x: bx, y: by, x2: this.lead.x, y2: this.lead.y, r: 36 }];
    }
    if (!this.closing) return this.legs(-half, half);
    const cut = [0.8, 0.46, 0.14].map((u) => u * WIDE);
    const [one, two] = this.pose.parted ? [on(this.lead.side, side), on(this.not(this.lead).side, side)] : [true, true];
    return this.legs(...(one ? cut.map((d) => -d) : []), ...(two ? cut : [])).map((p) => ({ ...p, r: 18 }));
  }

  /** They are both very good at this, and nothing gets past either of them that he has seen coming. */
  strike(b: Box, side: Side, dir?: Dir): Met | null {
    const it = super.strike(b, side);
    if (!it) return it;
    const far = (q: Blade) => (on(q.side, side) ? Math.hypot(q.x - it.x, q.y - it.y) : 1e9);
    if (!this.pair) this.struck = far(this.one) < far(this.two) ? this.one : this.two;
    const q = this.pair ? this.lead : this.struck;
    const steel: Met = { ...it, sound: "steel", dull: true };
    if (this.reeling) return this.took < SPOILS ? it : steel;
    if (dir === "down" && !q.sharp && ++this.heads > PATIENCE) return steel;
    if (this.spent.includes(q)) return this.took < ENOUGH ? it : steel;
    this.knocks = this.since < 3 ? this.knocks + 1 : 1;
    this.since = 0;
    q.quiver = Math.max(q.quiver, 0.3);
    if (this.startled >= this.stage) return steel;
    this.startled = this.stage;
    return it;
  }

  wound(n: number, ox: number, oy: number): boolean {
    this.took += n;
    const q = this.pair ? this.lead : this.struck;
    if (this.spent.includes(q)) {
      const { fx, backdrop } = this.g;
      fx.ring(q.x, q.y, 20, 190, backdrop.theme.text, 9, 0.28);
      fx.burst(q.x, q.y, 9, backdrop.theme.text, 620, Math.atan2(oy, ox), 1);
    }
    return super.wound(n, ox, oy);
  }

  protected flinch(ox: number, oy: number): void {
    const q = this.pair ? this.lead : this.struck;
    q.pose.hurt = 1;
    if (this.pair) this.not(q).pose.hurt = 1;
    this.knocks = 0;
    q.quiver = Math.max(q.quiver, 0.45);
    if (q.sharp || this.foot !== null) return;
    q.x = within(q.x + ox * 7, 60, 940);
    q.y -= Math.max(0, -oy) * 4;
  }

  /** A section of them has gone, and so has some of the cloth behind them: right along, and it doesn't heal. */
  stagger(): void {
    super.stagger();
    this.took = this.knocks = 0;
    const i = this.stage - 1;
    const it = new Slit([352, 214, 470][i], [150, 210, 90][i], [770, 900, 640][i], true);
    this.g.inside.page.things = [it, ...this.g.inside.page.things];
  }

  // --- coming in ----------------------------------------------------------------------------------------------------------

  protected settle(): void {
    const { g } = this;
    const { page } = g.inside;
    page.things = page.things.filter((t) => t.kind !== "hung" && t.kind !== "slit");
    page.leaves = page.leaves.filter((s) => s.id !== "hung" && s.id !== "spine");
    this.strips = STRIPS.map(
      ({ x, wall }) =>
        new Hung(g, page, {
          as: "strip",
          x: x - STRIP.w / 2,
          y: STRIP.y,
          w: STRIP.w,
          by: [
            { x, y: STRIP.top },
            { x: wall, y: STRIP.top },
            { x: wall, y: FLOOR_Y },
          ],
          mend: 3.5,
          lifts: "all",
          rest: FLOOR_Y - LEDGE_H,
        })
    );
    page.things.push(...this.strips);
    page.leaves.push(...this.strips.flatMap((s) => s.leaves));
    page.refresh();
    for (const [b, x] of [
      [this.one, 640],
      [this.two, 400],
    ] as const) {
      Object.assign(b, { x, y: STANDS, a: DOWN, sharp: false, quiver: 0, out: false, size: 1, grow: 1, whole: false });
      Object.assign(b.pose, { gone: 0, hurt: 0, wind: 0, face: x > 500 ? 1 : -1, open: 1, sx: 1, sy: 1 });
    }
    this.one.side = "front";
    this.two.side = "back";
    this.lead = this.struck = this.one;
    this.pose.joined = null;
    this.openTo = 0;
    this.last = "";
    this.bag = [];
    this.met = this.heads = this.aloft = this.took = 0;
    this.startled = -1;
    this.knocks = 0;
    this.kind = true;
    this.calm();
  }

  /** Nothing out, and nothing half done. */
  private calm(): void {
    this.closing = this.walking = this.through = this.pose.parted = false;
    this.foot = null;
    this.spent = [];
    for (const b of [this.one, this.two]) {
      b.sharp = b.whole = b.tail = false;
      b.grow = 1;
      b.pose.wind = 0;
    }
    for (const t of this.g.inside.page.things) if (t instanceof Slit) t.done = true;
  }

  /** One, and then the other, straight down into the floor. They bow to each other, and then to you. */
  *enter(): Script {
    const { one, two } = this;
    [one.y, two.y] = [-300, -300];
    yield* this.plunge(one);
    yield* wait(0.25);
    yield* this.plunge(two);
    yield* wait(0.45);
    yield* together(one.bow(-1, 0.6), two.bow(1, 0.6));
    yield* wait(0.1);
    // You are on the left, as a rule.
    const { x } = this.g.player;
    yield* together(one.bow(Math.sign(x - one.x) || 1, 0.75, 0.85), two.bow(Math.sign(x - two.x) || 1, 0.75, 0.85));
  }

  private *plunge(b: Blade): Script {
    const y0 = b.y;
    yield* over(0.26, (u) => (b.y = y0 + (STANDS - y0) * u * u));
    b.y = STANDS;
    this.stuckIn(b, b.x, FLOOR_Y, 0.7);
  }

  /** The point of him has gone into something, here. */
  private stuckIn(b: Blade, x: number, y: number, hard: number): void {
    const { g } = this;
    b.quiver = 1;
    g.fx.shake(10 * hard, Math.cos(b.a), Math.sin(b.a));
    for (let i = 0; i < 4; i++) g.fx.scrap(x, y, b.a + Math.PI + (Math.random() - 0.5) * 1.7, 420 * hard, 13, g.backdrop.theme.slab);
    audio.inside.land(x, 0.75 * hard);
    audio.player.strike("steel", x);
  }

  // --- what they do -------------------------------------------------------------------------------------------------------

  protected *mind(): Script {
    yield* this.rest(0.35);
    if (this.stage > 1 && !this.pair) yield* this.rivet();
    for (;;) {
      this.begins();
      if (this.aloft > ALOFT) yield* this.upTheWall();
      else if (this.knocks >= 3 || this.heads > PATIENCE) yield* this.excuseMe();
      else {
        const next = this.choose();
        this.last = next.name;
        yield* next.call(this);
      }
      yield* this.rest(this.pair ? 0.35 : 0.45);
    }
  }

  /** This is the beginning of something. */
  private begins(): void {
    this.had = this.g.player.edgeCount;
    this.took = 0;
  }

  /** Whatever is new to this section of them, first of all; and after that all of it, in any order, before any of it again. */
  private choose(): () => Script {
    const s = this.stage;
    const ways = this.pair
      ? [this.snip, this.along, this.stroll, ...(s > 2 ? [this.parted] : [])]
      : [this.round, this.thrown, ...(s ? [this.afterYou, this.close] : [])];
    if (this.met < s) {
      this.met = s;
      const debut = [this.round, this.afterYou, this.snip, this.parted][s];
      this.bag = ways.filter((w) => w !== debut);
      return debut;
    }
    if (!this.bag.length) this.bag = ways;
    const open = this.bag.filter((w) => w.name !== this.last);
    const from = open.length ? open : this.bag;
    const next = from[Math.floor(this.dice.roll() * from.length)];
    this.bag = this.bag.filter((w) => w !== next);
    return next;
  }

  /**
   * It has missed, and he can't believe it. He stays exactly as he is, for this long, and has nothing to turn a blow aside with. If it
   * hasn't missed, he begs your pardon, and he is on his guard while he does.
   */
  private *missed(s: number, ...who: Blade[]): Script {
    if (this.got) {
      yield* together(
        ...who.map((b) => (this.pair ? this.rest(0.7) : b.bow(Math.sign(this.g.player.x - b.x) || 1, 0.8 / this.tempo, 0.8)))
      );
      return;
    }
    this.spent.push(...who);
    try {
      yield* this.rest(s);
    } finally {
      this.spent = this.spent.filter((b) => !who.includes(b));
    }
  }

  /** It has taken him with it, end over end: to the far wall, if he is on your side of the page, and if he isn't to the near one. */
  private *flung(b: Blade): Script {
    const way = on(b.side, this.g.inside.page.side) ? this.far : -this.far;
    const x = ENDS[way > 0 ? 1 : 0] + (this.pair ? -way * 20 : 0);
    if (this.got || Math.abs(b.x - x) < 60) return void (yield* this.stands(b, x));
    b.sharp = false;
    b.pose.wind = 0;
    b.grow = 1;
    const [x0, y0, a0] = [b.x, b.y, b.a];
    const turn = turnBy(a0, DOWN) + Math.sign(x - x0) * Math.PI * 2;
    if (this.pair) this.openTo = 0.5;
    yield* over(0.46, (u) => {
      b.x = x0 + (x - x0) * u;
      b.y = y0 + (STANDS - y0) * u - Math.sin(u * Math.PI) * 150;
      b.a = a0 + turn * u;
    });
    b.a = DOWN;
    this.stuckIn(b, x, FLOOR_Y, 0.6);
  }

  /** Back up on to his point, somewhere about here. */
  private *stands(b: Blade, x = b.x, s = 0.34): Script {
    b.sharp = false;
    b.pose.wind = 0;
    b.grow = 1;
    yield* b.hop(within(x, 130, 870), 46, s / this.tempo);
  }

  /** Right round with the edge of him, like the hand of a clock, first on your side and then on the other. */
  private *round(): Script {
    const { mine } = this;
    const { x } = this.g.player;
    const way = x > 500 ? -1 : 1;
    // Somebody in a corner is still inside it.
    const at = within(x + way * 70, 258, 742);
    yield* together(this.sweep(mine, at, way, 0), this.sweep(this.not(mine), at, -way, 0.62));
  }

  private *sweep(b: Blade, cx: number, way: number, late: number): Script {
    const [a0, a1] = way > 0 ? [-ROUND.past, Math.PI + ROUND.past] : [Math.PI + ROUND.past, -ROUND.past];
    const side = b.side;
    if (late) yield* b.bow(Math.sign(cx - b.x) || 1, late / this.tempo, 0.4);
    b.pose.face = way;
    const [x0, y0, from] = [...b.ring, b.a];
    const lift = turnBy(from, a0);
    yield* over(0.42 / this.tempo, (u) => {
      const k = smooth(u);
      b.a = from + lift * k;
      b.about(x0 + (cx - x0) * k, y0 + (ROUND.y - y0) * k);
    });
    audio.inside.bladeSweep(cx, 0.72 / this.tempo);
    yield* this.warn([{ kind: "arc", x: cx, y: ROUND.y, r0: 34, r1: ROUND.r, a0, a1 }], 0.72, side, (u) => {
      b.pose.wind = u;
      // Back first, as far as he can get.
      b.a = a0 - way * 0.42 * smooth(u) + Math.sin(u * 40) * 0.012 * u;
      b.about(cx, ROUND.y - 10 * smooth(u));
    });
    b.pose.wind = 0;
    const wound = a0 - way * 0.42;
    yield* over(0.24, (u) => {
      b.a = wound + (a1 - wound) * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);
      b.about(cx, ROUND.y);
      // Not before he has got as far as where it says he begins.
      b.sharp = (b.a - a0) * way >= 0;
    });
    b.sharp = false;
    this.g.fx.shake(6, way, 0);
    this.g.wind.push(cx - way * 160, FLOOR_Y - 60, -way * 800, -200, 260);
    // And on a bit, which he hadn't meant to.
    yield* over(0.2, (u) => {
      b.a = a1 + way * 0.34 * Math.sin((u * Math.PI) / 2);
      b.about(cx, ROUND.y);
    });
    yield* this.flung(b);
    yield* this.missed(1.7, b);
  }

  /** Point first, out of the wall behind you and into the other. The spine of him is somewhere to stand until he has got himself out. */
  private *thrown(): Script {
    const { mine } = this;
    const way = this.far;
    yield* together(this.dart(mine, way, 0), this.dart(this.not(mine), -way, 0.7));
  }

  private *dart(b: Blade, way: number, late: number): Script {
    const { g } = this;
    const { page } = g.inside;
    const side = b.side as Side;
    const a = way > 0 ? 0 : Math.PI;
    const x0 = way > 0 ? L + 116 : R - 116;
    if (late) yield* b.bow(-way, late / this.tempo, 0.4);
    const level = () => within(g.player.y + 4, 420, 846);
    yield* b.to(x0, level(), a, 0.42 / this.tempo, (u) => u > 0.5 && (b.pose.face = way));
    yield* over(0.16 / this.tempo, () => (b.y += (level() - b.y) * 0.3));
    const { y } = b;
    // Along the floor he goes edge up, or he would be no use to anybody.
    const low = y > 790;
    b.pose.face = low ? -way : way;
    audio.inside.bladeSweep(x0, 0.62 / this.tempo);
    const wall = way > 0 ? R : L;
    yield* this.warn(
      [
        {
          kind: "way",
          pts: [
            [L + R - wall, y],
            [wall, y],
          ],
          w: 46,
        },
      ],
      0.62,
      side,
      (u) => {
        b.pose.wind = u;
        b.x = x0 - way * 46 * smooth(u) + Math.sin(u * 60) * 1.5 * u;
      }
    );
    b.pose.wind = 0;
    b.sharp = b.tail = true;
    const [from, end] = [b.x, wall - way * (POINT - 12)];
    b.pose.sx = 1.1;
    yield* over(0.3, (u) => (b.x = from + (end - from) * (0.35 * u + 0.65 * u * u)));
    b.sharp = b.tail = false;
    this.stuckIn(b, wall, y, 1);
    let spine: Leaf | null = null;
    if (!low) {
      spine = { ...slab("spine", "here", false, end - (way > 0 ? 90 : 120), y - 24, 210, LEDGE_H), side };
      page.leaves = [...page.leaves, spine];
      page.refresh();
    }
    try {
      yield* this.missed(1.9, b);
      // He would like his point back.
      for (let i = 0; i < 2; i++) {
        b.quiver = 0.7;
        yield* this.rest(0.2);
      }
    } finally {
      if (spine) page.drop(spine);
    }
    yield* this.stands(b, end - way * 120, 0.4);
  }

  /**
   * One of them bows to you, very low, and stays there. The other is behind the page, and is coming through it; and then he has gone
   * back again, and there is the first one, with the back of his neck to you.
   */
  private *afterYou(): Script {
    const { mine: polite } = this;
    const { player: p } = this.g;
    const manners = function* (this: Shears): Script {
      // From just next to it, so that his bow is towards where it is going to be.
      const at = within(p.x + this.far * POLITE, 130, 870);
      yield* polite.hop(at, 70, 0.4 / this.tempo);
      const foot = polite.at(POINT);
      const to = Math.sign(p.x - at) || 1;
      const low = (k: number) => {
        polite.a = DOWN + to * k;
        polite.stand(foot[0], foot[1]);
      };
      yield* over(1.1 / this.tempo, (u) => low(smooth(Math.min(1, u * 1.6))));
      // And there he stays. He was so sure of it that he hasn't looked up.
      yield* this.missed(1.75, polite);
      yield* over(0.24 / this.tempo, (u) => low(1 - smooth(u)));
    };
    yield* together(manners.call(this), this.excuse(this.not(polite), 0.68));
  }

  /** "Excuse me." The one who isn't on your side comes through the page, exactly where you are, and goes back again. */
  private *excuse(rude: Blade, s: number): Script {
    const { player: p } = this.g;
    const there = rude.side as Side;
    const here = other(there);
    const way = p.x > 500 ? -1 : 1;
    const a = way > 0 ? 0.74 : Math.PI - 0.74;
    rude.pose.face = way;
    /** So that you are under the middle of him. */
    const spot = () => [p.x - Math.cos(a) * 60, Math.min(p.y, FLOOR_Y - 24) - Math.sin(a) * 60] as const;
    yield* rude.to(...spot(), a, 0.4 / this.tempo);
    yield* over(0.24 / this.tempo, () => {
      const [x, y] = spot();
      rude.x += (x - rude.x) * 0.24;
      rude.y += (y - rude.y) * 0.24;
    });
    audio.inside.bladeSweep(rude.x, s / this.tempo);
    const shape = { kind: "cut", pts: rude.outline(NEAR) } as const;
    yield* this.warn(
      [shape],
      s,
      here,
      (u) => {
        rude.pose.wind = u;
        rude.grow = 0.9;
      },
      true
    );
    rude.pose.wind = 0;
    rude.side = here;
    rude.sharp = rude.whole = true;
    rude.size = rude.grow = NEAR;
    Object.assign(rude.pose, { sx: NEAR, sy: NEAR });
    audio.inside.through(here === "back");
    this.stuckIn(rude, ...rude.at(POINT), 0.9);
    yield* wait(0.13);
    rude.sharp = rude.whole = false;
    yield* this.rest(0.2);
    rude.side = there;
    audio.inside.through(there === "back");
    yield* this.flung(rude);
    yield* this.missed(1.2, rude);
  }

  /**
   * You have been hammering at them in one place, or jumping up and down on their heads, and there is a limit to it. The one who is in
   * front of you gets out of the way for the other. The first time he is in no hurry.
   */
  private *excuseMe(): Script {
    const s = this.kind ? 1 : 0.7;
    this.kind = false;
    const heads = this.heads > PATIENCE;
    this.knocks = this.heads = 0;
    if (this.pair) {
      if (heads) yield* this.upward();
      else yield* this.snip(s + 0.1);
      return;
    }
    const { mine } = this;
    yield* together(this.flung(mine), this.excuse(this.not(mine), s));
    yield* this.missed(1.3, mine);
  }

  /** Nobody can be got at up there, from down here. So they cut all of it, from the floor to the lid, on both sides of the page. */
  private *upTheWall(): Script {
    const s = this.kind ? 1.15 : 0.8;
    this.kind = false;
    const x = within(this.g.player.x, L + RUN.wall / 2, R - RUN.wall / 2);
    const who = this.pair ? [this.lead] : [this.one, this.two];
    const foot = FLOOR_Y - 84;
    if (this.pair) this.openTo = 0.24;
    yield* together(...who.map((b) => b.to(x, foot, -DOWN, 0.5 / this.tempo)));
    audio.inside.bladeSweep(x, s / this.tempo);
    const all = { kind: "box", x: x - RUN.wall / 2, y: L, w: RUN.wall, h: FLOOR_Y - L } as const;
    yield* this.warn([all], s, "both", (u) => {
      for (const b of who) {
        b.pose.wind = u;
        b.x = x + Math.sin(u * 60) * 1.6 * u;
        b.y = foot + 14 * smooth(u);
      }
      if (this.pair) {
        this.windUp(u);
        this.openTo = 0.24 + 0.3 * Math.abs(Math.sin(u * u * 13));
      }
    });
    this.windUp(0);
    for (const b of who) {
      b.sharp = b.whole = true;
      b.grow = 1.35;
    }
    this.through = this.pair;
    this.strips.forEach((q, i) => Math.abs(STRIPS[i].wall - x) < RUN.wall / 2 && q.cut(STRIPS[i].wall, 500));
    let snips = 0;
    yield* over(0.42, (u) => {
      for (const b of who) b.y = foot + (L + POINT - foot) * u;
      if (this.pair) this.openTo = this.pose.joined = 0.1 + 0.5 * Math.abs(Math.cos(u * 4 * Math.PI));
      if (u * 4 < snips) return;
      snips++;
      audio.inside.snip(x);
      this.g.fx.scrap(x, who[0].y - POINT, DOWN, 380, 14, this.g.backdrop.theme.slab);
    });
    for (const b of who) {
      b.sharp = b.whole = false;
      b.grow = 1;
      this.stuckIn(b, x, L + 10, 0.8);
    }
    this.through = false;
    this.aloft = 0;
    yield* this.rest(0.25);
    yield* together(...who.map((b) => this.flung(b)));
    yield* this.missed(1.4, ...who);
  }

  /** One down each wall, and in towards each other, right through the page. There is a gap between them, and they stop there. */
  private *close(): Script {
    const { mine } = this;
    const theirs = this.not(mine);
    const sides = [mine.side, theirs.side] as [Side, Side];
    const [left, right] = mine.x < theirs.x ? [mine, theirs] : [theirs, mine];
    const { x } = this.g.player;
    const gap = within(x + (x > 500 ? -1 : 1) * (110 + this.dice.roll() * 130), 230, 770);
    yield* together(left.to(L + 34, STANDS, DOWN, 0.5 / this.tempo), right.to(R - 34, STANDS, DOWN, 0.5 / this.tempo));
    left.pose.face = -1;
    right.pose.face = 1;
    left.side = right.side = "both";
    // Right up to you, and as tall as you can jump.
    left.grow = right.grow = JAWS.size;
    const tall = (b: Blade) => (b.y = FLOOR_Y + 6 - POINT * b.size * Math.sin(b.a));
    audio.inside.bladeSweep(gap, 1 / this.tempo);
    yield* this.warn(
      [
        { kind: "box", x: L, y: JAWS.top, w: gap - GAP - L, h: FLOOR_Y - JAWS.top },
        { kind: "box", x: gap + GAP, y: JAWS.top, w: R - gap - GAP, h: FLOOR_Y - JAWS.top },
      ],
      1,
      "both",
      (u) => {
        left.pose.wind = right.pose.wind = u;
        left.a = DOWN + 0.2 * smooth(u);
        right.a = DOWN - 0.2 * smooth(u);
        tall(left);
        tall(right);
      }
    );
    left.pose.wind = right.pose.wind = 0;
    left.sharp = right.sharp = true;
    this.strips.forEach((s, i) => s.cut(STRIPS[i].wall, FLOOR_Y - 90));
    const [a, b] = [gap - GAP - JAWS.stop, gap + GAP + JAWS.stop];
    yield* over(0.36, (u) => {
      const k = u * u * (1.6 - 0.6 * u);
      left.x = L + 34 + (a - L - 34) * k;
      right.x = R - 34 + (b - R + 34) * k;
      left.a = DOWN + 0.34 * (1 - u);
      right.a = DOWN - 0.34 * (1 - u);
      tall(left);
      tall(right);
    });
    left.sharp = right.sharp = false;
    audio.inside.snip(gap);
    this.stuckIn(left, left.x, FLOOR_Y, 1);
    this.stuckIn(right, right.x, FLOOR_Y, 1);
    // Leaning over, to see whether they have got you.
    yield* over(0.18, (u) => {
      left.a = DOWN - 0.14 * Math.sin(u * Math.PI);
      right.a = DOWN + 0.14 * Math.sin(u * Math.PI);
    });
    // Which they haven't, and they have run into each other. Back they go, on their heels, the way that they came.
    [mine.side, theirs.side] = sides;
    yield* this.rest(0.12);
    yield* together(this.flung(left), this.flung(right));
    yield* this.missed(2, left, right);
  }

  // --- together again -------------------------------------------------------------------------------------------------------

  /** One of them can't get up. The other looks at him, and at you, and picks him up. */
  private *rivet(): Script {
    const beaten = this.not(this.lead);
    const { lead } = this;
    const { g } = this;
    lead.side = beaten.side = "both";
    beaten.out = true;
    const way = Math.sign(beaten.x - lead.x) || 1;
    yield* this.stands(lead, beaten.x - way * 130, 0.36);
    yield* lead.bow(way, 0.7, 0.8);
    yield* wait(0.12);
    beaten.out = false;
    yield* together(lead.to(500, 520, -DOWN, 0.6), beaten.to(500, 520, -DOWN, 0.6));
    this.pose.blades = [lead.pose, beaten.pose];
    lead.pose.face = beaten.pose.face = 1;
    this.pose.joined = 0;
    this.openTo = 0;
    audio.inside.knock(500);
    g.fx.ring(500, 520, 10, 210, g.backdrop.theme.text, 8, 0.4);
    g.fx.shake(8);
    yield* wait(0.3);
    for (let i = 0; i < 2; i++) {
      this.openTo = 1.1;
      yield* wait(0.2);
      this.openTo = 0;
      audio.inside.snip(500);
      yield* wait(0.16);
    }
  }

  /** Open, as wide as they go, with you in the middle of it. Three times running, later on, and each time where you have got to. */
  private *snip(first = 0.8): Script {
    const n = this.stage > 2 ? 3 : 1;
    for (let i = 0; i < n && !this.got; i++) {
      yield* this.bite(i ? 0.5 : first);
      if (i < n - 1) yield* this.rest(0.12);
    }
    const { lead } = this;
    // Shut, with nothing in it. It is a moment before either of them can believe it.
    yield* over(0.22, (u) => (lead.y += (Math.min(lead.y, 800) + 12 - lead.y) * u * 0.2));
    yield* this.flung(lead);
    yield* this.missed(n > 1 ? 1.7 : 1.5, lead);
  }

  /** With the page between them. One blade is on your side and the other isn't, so that half of what they cut is only on the other. */
  private *bite(s: number): Script {
    const { lead } = this;
    const him = this.not(lead);
    const { player: p } = this.g;
    const here = this.g.inside.page.side;
    const way = Math.sign(p.x - lead.x) || 1;
    // The lower one is on your side, and you are in the middle of what it will cut.
    const spot = () => [within(p.x - way * 112, 90, 910), within(p.y - 34, 200, 798)] as const;
    const aim = (x: number, y: number) => {
      const low = Math.asin(Math.min(1, (FLOOR_Y - 8 - y) / POINT));
      const down = Math.min(Math.atan2(p.y - y, Math.abs(p.x - x)) - WIDE / 2, low - WIDE);
      return way > 0 ? down : Math.PI - down;
    };
    this.openTo = 0.3;
    const [x, y] = spot();
    yield* lead.to(x, y, aim(x, y), (s * 0.55) / this.tempo);
    const [near, far] = way > 0 ? [him, lead] : [lead, him];
    near.side = here;
    far.side = other(here);
    this.pose.parted = true;
    audio.inside.through(false);
    const { a } = lead;
    const wedge = (d: number) => ({ kind: "arc", x, y, r0: 0, r1: POINT + 20, a0: a, a1: a + d }) as const;
    const theirs = this.warn([wedge(-way * WIDE)], s, far.side as Side);
    yield* together(
      theirs,
      this.shut(a, s, (gen) => this.warn([wedge(way * WIDE)], s, here, gen))
    );
    this.pose.parted = false;
    lead.side = him.side = "both";
  }

  /** Open, wider and wider; and then not. `shows` is where it is said to be. */
  private *shut(a: number, s: number, shows: (each: (u: number) => void) => Script): Script {
    const { lead } = this;
    const { x, y } = lead;
    audio.inside.bladeSweep(x, s / this.tempo);
    yield* shows((u) => {
      this.windUp(u);
      this.openTo = this.pose.joined = 0.3 + (WIDE * 2 - 0.3) * Math.sin(Math.min(1, u * 1.5) * DOWN);
      lead.x = x - Math.cos(a) * 16 * smooth(u) + Math.sin(u * 60) * 1.4 * u;
      lead.y = y - Math.sin(a) * 16 * smooth(u);
    });
    this.windUp(0);
    this.closing = lead.sharp = true;
    yield* over(0.075, (u) => {
      this.openTo = this.pose.joined = WIDE * 2 * (1 - u * u);
      lead.x = x + Math.cos(a) * 10 * u;
      lead.y = y + Math.sin(a) * 10 * u;
    });
    audio.inside.snip(x);
    this.g.fx.shake(10, Math.cos(a), Math.sin(a));
    yield* wait(0.04);
    this.closing = lead.sharp = false;
    lead.quiver = 0.5;
  }

  /** You have been jumping up and down on their heads, and there is a limit. Over they go, and it is the other end of them that is up. */
  private *upward(): Script {
    const { lead } = this;
    lead.side = this.not(lead).side = "both";
    this.openTo = 0.3;
    yield* lead.to(within(lead.x, 130, 870), Math.min(lead.y + 40, 740), -DOWN, 0.3 / this.tempo);
    const a = -DOWN;
    const wedge = { kind: "arc", x: lead.x, y: lead.y, r0: 0, r1: POINT + 20, a0: a - WIDE, a1: a + WIDE } as const;
    yield* this.shut(a, 0.6, (each) => this.warn([wedge], 0.6, "both", each));
    this.openTo = 0.06;
    yield* this.flung(lead);
    yield* this.missed(1.5, lead);
    this.heads = 0;
  }

  private windUp(u: number): void {
    for (const b of [this.one, this.two]) b.pose.wind = u;
  }

  /** From one wall to the other with both blades going, cutting the page as they go; and whatever is hanging in the way of it. */
  private *along(): Script {
    const high = this.g.player.y < 700;
    // They finish up in the wall that is the furthest from you.
    const twice = this.stage > 2;
    yield* this.cutAlong(this.far * (twice ? -1 : 1), high ? RUN.high : RUN.low, 0.8);
    if (twice && !this.got) yield* this.cutAlong(this.far, high ? RUN.low : RUN.high, 0.66);
    this.openTo = 0.12;
    yield* this.missed(1.9, this.lead);
  }

  private *cutAlong(way: number, y: number, s: number): Script {
    const { lead, g } = this;
    const { page } = g.inside;
    const [x0, x1] = way > 0 ? [L + 122, R - POINT + 10] : [R - 122, L + POINT - 10];
    this.openTo = 0.2;
    yield* lead.to(x0, y, way > 0 ? 0 : Math.PI, 0.46 / this.tempo);
    audio.inside.bladeSweep(x0, s / this.tempo);
    // From where he is, and there is nothing to be afraid of behind him.
    const x = way > 0 ? x0 - 26 : L;
    const box = { kind: "box", x, y: y - RUN.w / 2, w: way > 0 ? R - x : x0 + 26 - L, h: RUN.w } as const;
    yield* this.warn([box], s, "both", (u) => {
      this.windUp(u);
      this.openTo = 0.2 + 0.34 * Math.abs(Math.sin(u * u * 13));
      lead.x = x0 - way * 26 * smooth(u);
    });
    this.windUp(0);
    lead.sharp = true;
    const slit = new Slit(y, x0 + way * 60, x0 + way * 60);
    page.things = [...page.things.filter((t) => !(t instanceof Slit) || t.kept), slit];
    let snips = 0;
    const from = lead.x;
    yield* over(Math.abs(x1 - from) / 660, (u) => {
      lead.x = from + (x1 - from) * u;
      const beat = u * 6;
      this.openTo = this.pose.joined = 0.1 + 0.56 * Math.abs(Math.cos(beat * Math.PI));
      lead.y = y - Math.abs(Math.sin(beat * Math.PI)) * 5;
      const point = lead.x + way * POINT;
      slit.x1 = point - way * 40;
      this.strips.forEach((q, i) => {
        const at = y < 700 ? STRIPS[i].x : STRIPS[i].wall;
        if ((point - at) * way > 0) q.cut(at, y);
      });
      if (beat < snips + 0.5) return;
      snips++;
      audio.inside.snip(point);
      g.fx.scrap(point, y, -DOWN - way * 0.8, 380, 14, g.backdrop.theme.slab);
    });
    slit.done = true;
    lead.sharp = false;
    this.openTo = this.pose.joined = 0;
    this.stuckIn(lead, x1 + way * POINT, y, 1);
    yield* this.rest(0.18);
  }

  /**
   * Out for a walk, on their points, and it is you they are walking to: each foot comes down where you will be, if it can reach.
   * There is plenty of room underneath.
   */
  private *stroll(): Script {
    const { lead, g } = this;
    const { player: p } = g;
    const way = p.x > lead.x ? 1 : -1;
    const { usual, short, long } = STRIDE;
    const x = within(lead.x, 60 + usual / 2, 940 - usual / 2);
    // Where the points of the two of them are.
    let [front, rear] = [x + (way * usual) / 2, x - (way * usual) / 2];
    /** 1 if the one in front is the one with the other in hand. */
    let plus = way;
    /** On their points, there and there: which says where the rivet is, and how far open they are. */
    const stand = (free: number, still: number) => {
      const half = Math.asin((free - still) / 2 / POINT);
      lead.x = (free + still) / 2;
      lead.y = FLOOR_Y - Math.cos(half) * POINT;
      return half * 2;
    };
    const spread = 2 * Math.asin(usual / 2 / POINT);
    this.openTo = spread;
    yield* lead.to(x, FLOOR_Y - Math.cos(spread / 2) * POINT, DOWN, 0.5 / this.tempo);
    this.pose.joined = spread;
    this.step(lead.x);
    this.walking = true;
    for (let i = 0; i < (this.stage > 2 ? 5 : 4) && !this.got; i++) {
      const to = within(p.x + p.vx * 0.3, 84, 916);
      // With this one going and that one staying: how near to you it can come down.
      const reach = (from: number, still: number) => {
        const heading = Math.sign(to - still) || way;
        const near = within(still + heading * within(Math.abs(to - still), short, long), 84, 916);
        const at = Math.abs(near - still) < short - 1 ? still - heading * short : near;
        return { at, off: Math.abs(at - to) + (Math.abs(at - from) < 50 ? 300 : 0) };
      };
      // The one behind goes, past the other, unless the other would do it better.
      if (reach(front, rear).off < reach(rear, front).off) {
        [front, rear] = [rear, front];
        plus = -plus;
      }
      let next = reach(rear, front).at;
      // You are too near to his toes for that. So he takes that foot away, past the other; and the next one is for you.
      if (reach(rear, front).off > 80 && Math.abs(to - front) < long) {
        if (Math.abs(front - to) < Math.abs(rear - to)) {
          [front, rear] = [rear, front];
          plus = -plus;
        }
        next = front + (Math.sign(front - rear) || way) * usual;
        if (next < 84 || next > 916) next = 2 * front - next;
      }
      const foot = {
        kind: "way",
        pts: [
          [next, KNEE + 10],
          [next, FLOOR_Y],
        ],
        w: 56,
      } as const;
      const [from, still, turn] = [rear, front, -plus];
      yield* this.warn([foot], this.stage > 2 ? 0.5 : 0.56, "both", (u) => {
        this.windUp(u * 0.7);
        // Slowly up and over, and then down with a stamp.
        const k = u < 0.7 ? 0.62 * smooth(u / 0.7) : 0.62 + 0.38 * ((u - 0.7) / 0.3) ** 2;
        this.openTo = this.pose.joined = turn * stand(from + (next - from) * k, still);
        lead.a = DOWN;
        if (u > 0.9) this.foot = next;
      });
      this.windUp(0);
      this.foot = next;
      this.step(next);
      yield* wait(0.05);
      this.foot = null;
      [rear, front] = [front, next];
      plus = -plus;
    }
    // Which is as far as he goes before lunch.
    this.walking = false;
    yield* this.flung(lead);
    yield* this.missed(1.5, lead);
    this.openTo = 0;
  }

  private step(x: number): void {
    const { g } = this;
    g.fx.shake(6, 0, 1);
    g.dust(x, FLOOR_Y, 4);
    audio.player.strike("steel", x);
    audio.inside.land(x, 0.4);
  }

  /** They can do without each other for as long as it takes to do that again. */
  private *parted(): Script {
    const { lead } = this;
    const him = this.not(lead);
    yield* lead.to(500, 560, DOWN, 0.36 / this.tempo);
    this.openTo = 1.2;
    yield* this.rest(0.2);
    this.pose.joined = null;
    Object.assign(him, { x: lead.x, y: lead.y, a: DOWN + 0.6 });
    lead.a = DOWN - 0.6;
    lead.side = this.g.inside.page.side;
    him.side = other(lead.side as Side);
    audio.player.strike("steel", 500);
    yield* this.close();
    yield* this.rest(0.1);
    yield* this.rivet();
  }

  // --- how they take it -----------------------------------------------------------------------------------------------------

  protected *sag(s: number): Script {
    const { one, two } = this;
    this.calm();
    this.g.inside.page.leaves = this.g.inside.page.leaves.filter((q) => q.id !== "spine");
    this.g.inside.page.refresh();
    for (const b of [one, two]) {
      b.side = "both";
      b.pose.open = 0.3;
    }
    audio.inside.stagger(this.x);
    if (this.pair) {
      const { lead } = this;
      this.openTo = 0.7;
      yield* lead.to(within(lead.x, 220, 780), FLOOR_Y - 132, DOWN + 0.16, 0.34);
      this.step(lead.x);
      yield* this.sways(s, [lead]);
      return;
    }
    // Two steps back, both of them, and one of them only when he remembers.
    const x = within(this.struck.x, 200, 800);
    const him = this.not(this.struck);
    const apart = Math.abs(him.x - x) < 170 ? within(x + (x > 500 ? -230 : 230), 160, 840) : within(him.x, 160, 840);
    if (this.stage > 1) {
      // That is one of them done.
      this.lead = him;
      const flat = this.struck.x > 500 ? 0 : Math.PI;
      this.struck.out = true;
      yield* together(this.struck.to(x, FLOOR_Y - 34, flat, 0.4), him.hop(apart, 60, 0.4));
      this.step(x);
      yield* this.sways(s, [him]);
      return;
    }
    yield* together(this.struck.hop(x, 70, 0.34), him.hop(apart, 50, 0.4));
    yield* this.sways(s, [one, two]);
    [one.side, two.side] = ["front", "back"];
  }

  private *sways(s: number, who: Blade[]): Script {
    const feet = who.map((b) => b.at(POINT));
    const from = who.map((b) => b.a);
    yield* over(s, (u) => {
      who.forEach((b, i) => {
        b.a = from[i] + Math.sin(u * 13 + i * 2) * 0.17 * (1 - u) + (i ? -0.1 : 0.1) * Math.sin(u * Math.PI);
        if (!this.pair) b.stand(...feet[i]);
      });
    });
  }

  /** They come apart, and stand up straight, and bow, because it was very well done; and that is all the standing up they can do. */
  *fall(): Script {
    const { lead } = this;
    const him = this.not(lead);
    this.calm();
    const x = within(lead.x, 330, 670);
    Object.assign(him, { x: lead.x, y: lead.y, a: lead.a + (this.pose.joined ?? 0) });
    this.pose.joined = null;
    lead.side = him.side = "both";
    lead.out = him.out = false;
    yield* together(lead.hop(x - 120, 120, 0.55), him.hop(x + 120, 150, 0.65));
    yield* wait(0.4);
    const to = Math.sign(this.g.player.x - x) || 1;
    yield* together(lead.bow(to, 1, 0.8), him.bow(to, 1, 0.8));
    yield* wait(0.2);
    yield* over(1.6, (u) => {
      lead.pose.gone = Math.min(1, u * 1.2);
      him.pose.gone = Math.max(0, u * 1.2 - 0.2);
    });
  }

  protected hold(dt: number): void {
    const { one, two, pose, lead } = this;
    const { player: p } = this.g;
    if (Math.abs(p.x - this.perch) > STILL) [this.perch, this.aloft] = [p.x, Math.min(this.aloft, 1)];
    this.aloft = p.ground ? Math.max(0, this.aloft - 6 * dt) : this.aloft + dt;
    this.since += dt;
    this.had = Math.max(this.had, p.edgeCount);
    if (p.ground && this.heads <= PATIENCE) this.heads = Math.max(0, this.heads - dt * 2);
    // On a walk, the red is only out for as long as a foot is coming down.
    lead.blunt = this.walking && this.foot === null;
    for (const b of [one, two]) b.hold(dt, [p.x, p.y]);
    if (this.pair) {
      const him = this.not(lead);
      Object.assign(him, { x: lead.x, y: lead.y, a: lead.a });
      him.pose.sharp = lead.pose.sharp;
      lead.pose.face = him.pose.face = 1;
      pose.joined! += (this.openTo - pose.joined!) * (1 - Math.exp(-24 * dt));
    }
    const it = this.pair ? lead : this.mine;
    [this.x, this.y] = [it.x, it.y];
  }
}
