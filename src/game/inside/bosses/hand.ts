import { audio } from "@/audio/audio";
import { wait, type Script } from "@/engine/script";
import { DT } from "@/engine/time";
import { progress } from "../progress";
import { on, other, type Side } from "../side";
import { Dawn } from "../things/dawn";
import { Fold } from "../things/fold";
import { Hole } from "../things/hole";
import { Boss } from "./boss";
import { Creases } from "./hand/creases";
import { DOWN, Glove } from "./hand/glove";
import { CAUGHT, CLAP, EAST, ENOUGH, FINGER, FLOOR_Y, LOW, ODD, PRESS, SPOILS, SWEEP, WEST, inside } from "./hand/measure";
import { over, smooth, together } from "./moves";
import type { OmenShape } from "./omen";
import type { Part } from "./parts";
import type { HandPose, HandsPose } from "./poses";

const QUARTER = Math.PI / 2;
/** Where one of them is when it is only waiting: by itself; and out of the way, when it is the other's turn. */
const ALONE = { x: 500, y: 210 };
const ASIDE = { left: { x: 176, y: 40 }, right: { x: 824, y: 40 } } as const;
/** Where the page is folded over to. */
const MIDDLE: number = 500;
/** All of the page between there and there, as high as that: shown from the end that it will come from. */
const across = (x0: number, x1: number, up: number): OmenShape => ({
  kind: "way",
  pts: [
    [x0, (up + FLOOR_Y) / 2],
    [x1, (up + FLOOR_Y) / 2],
  ],
  w: FLOOR_Y - up,
});
/** Higher up than this, it doesn't wait for you to come down. */
const PERCH = 560;

/** The most places that it leaves in the page. */
const HOLES = 5;

/** What it does in each section of it, what is new first. */
const MENU = [
  ["slap", "smooth", "poke"],
  ["fold", "smooth", "slaps", "poke"],
  ["clap", "cross", "slaps", "pokes", "fold"],
  ["last"],
] as const;
type Does = (typeof MENU)[number][number];

/**
 * THE HAND. It made all of this, and now it is putting it away. It isn't angry. It presses on the page, smooths it, puts a
 * finger through it and folds it in half, and you happen to be on it. After a while there are two of them.
 *
 * Whatever it has caught you with, it takes away again at once. Only when it has hit nothing but page does it lie there.
 */
export class Hand extends Boss<HandsPose> {
  readonly id = "hand";
  readonly name = "THE HAND";
  readonly bars = 4;
  readonly each = 15;
  private one = new Glove(1, 500, -400);
  private two = new Glove(-1, 500, -400);
  private fold = new Fold(this.g);
  private dawn = new Dawn();
  private creases = new Creases(this.g);
  /** What it is going to do, in order; and how many sections it had lost when that was thought of. */
  private menu: Does[] = [];
  private course = -1;
  private last: Does | "" = "";
  /** How much of it has gone since it could last be got at, and how much of that it will put up with. */
  private took = 0;
  private bears = ODD;
  /** How many edges you had when it set out to do this. */
  private had = 4;
  readonly pose: HandsPose = Object.assign(this.one.pose, { two: null as HandPose | null });

  body(side: Side): Part[] {
    if (this.took >= this.bears) return [];
    return [this.one, this.two].filter((h) => on(h.side, side)).flatMap((h) => h.body());
  }

  edges(side: Side): Part[] {
    return [this.one, this.two].filter((h) => on(h.side, side)).flatMap((h) => h.edges());
  }

  protected settle(): void {
    const { page } = this.g.inside;
    this.fold = new Fold(this.g);
    this.dawn = new Dawn();
    this.creases = new Creases(this.g);
    page.things = [this.dawn, this.fold];
    for (const h of [this.one, this.two]) {
      Object.assign(h, {
        ...ALONE,
        grip: "open",
        sharp: false,
        area: null,
        lift: 1,
        liftTo: 1,
        size: 1,
        wakes: 1,
        home: ALONE,
        here: true,
      });
      Object.assign(h.pose, { tilt: DOWN, side: "front", gone: 0, hurt: 0, wind: 0, palm: 0, sharp: 0, open: 1 });
    }
    this.two.here = false;
    this.pose.two = null;
    Object.assign(this, { menu: [], course: -1, last: "", took: 0, bears: ODD });
    this.follow();
  }

  /** It comes in from above, sees that there is something on the page, and tells you off. */
  *enter(): Script {
    const h = this.one;
    h.y = -420;
    h.grip = "limp";
    this.follow();
    yield* h.to(500, 330, DOWN, 1.3);
    h.grip = "open";
    yield* wait(0.55);
    h.grip = "tut";
    yield* wait(0.3);
    yield* this.wag(h, 3);
    h.grip = "open";
    yield* h.to(500, 250, DOWN, 0.4);
  }

  private *wag(h: Glove, n: number): Script {
    const { x, y } = h;
    for (let i = 0; i < n; i++) {
      yield* h.to(x, y, DOWN + 0.26, 0.13);
      audio.inside.knock(h.x);
      yield* h.to(x, y, DOWN - 0.2, 0.13);
    }
  }

  // --- what it is going to do -----------------------------------------------------------------------------------------

  protected *mind(): Script {
    this.allow(ODD);
    this.creases.to = this.stage > 2 ? 0 : 1;
    yield* this.rest(0.35);
    for (;;) {
      if (this.stage > 1 && !this.two.here) yield* this.join();
      const next = this.choose();
      this.had = this.g.player.edgeCount;
      yield* this.does(next);
      if (this.caught) yield* this.tut();
      yield* this.rest(0.3);
    }
  }

  /** Any of them, by its name. */
  protected does(what: Does): Script {
    const all: Record<Does, () => Script> = {
      slap: () => this.slap(1),
      slaps: () => this.slap(this.two.here ? 3 : 2),
      smooth: () => this.smooth(),
      cross: () => this.cross(),
      poke: () => this.pokes(1),
      pokes: () => this.pokes(2),
      fold: () => this.turnover(),
      clap: () => this.clap(2),
      last: () => this.finale(),
    };
    return all[what]();
  }

  /** Everything once, what is new first, and never the same thing twice running. */
  private choose(): Does {
    const s = this.stage;
    if (this.course !== s) this.menu = [...MENU[s]];
    this.course = s;
    if (!this.menu.length) {
      this.menu = [...MENU[s]];
      for (let i = this.menu.length - 1; i > 0; i--) {
        const j = Math.floor(this.dice.roll() * (i + 1));
        [this.menu[i], this.menu[j]] = [this.menu[j], this.menu[i]];
      }
      if (this.menu.length > 1 && this.menu[0] === this.last) this.menu.push(this.menu.shift()!);
    }
    return (this.last = this.menu.shift()!);
  }

  /** It got you with that. */
  private get caught(): boolean {
    return this.g.player.edgeCount < this.had;
  }

  /** From now on, this much of it can be had. */
  private allow(n: number): void {
    [this.took, this.bears] = [0, n];
  }

  wound(n: number, ox: number, oy: number): boolean {
    this.took += n;
    return super.wound(n, ox, oy);
  }

  /** There to be hit, for so long, or until it has had enough of that. If it has just hit you, it isn't. */
  private *lies(s: number, n = ENOUGH, each: (t: number) => void = () => {}): Script {
    if (this.caught) return;
    this.allow(n);
    for (let t = 0; t < s && this.took < n; t += DT * this.tempo) {
      each(t);
      yield;
    }
    this.allow(ODD);
  }

  /** You were told about that. */
  private *tut(): Script {
    const h = this.one;
    this.had = this.g.player.edgeCount;
    h.on(this.g.inside.page.side);
    h.liftTo = 0.8;
    h.grip = "tut";
    yield* h.to(500 + Math.sign(500 - this.g.player.x) * 120, 230, DOWN, 0.3);
    yield* this.wag(h, 2);
    yield* this.off(h, 0.25);
  }

  // --- each of the things it does ---------------------------------------------------------------------------------------

  private hands(): Glove[] {
    return [this.one, this.two].filter((h) => h.here);
  }
  /** The next one to do something, if there are two of them. */
  private turn(i: number): Glove {
    return i % 2 && this.two.here ? this.two : this.one;
  }

  /** Only the one of them that means it, whichever it was that was asked. */
  private winds(h: Glove, u: number): void {
    this.one.pose.wind = 0;
    h.pose.wind = u;
  }

  /** Up off the page, and out of the way. */
  private *off(h: Glove, s: number): Script {
    Object.assign(h, { sharp: false, area: null, grip: "open", liftTo: 0.75, wakes: 1 });
    const from = h.size;
    yield* h.to(h.home.x, h.home.y, DOWN, s / this.tempo, (u) => (h.size = from + (1 - from) * u));
  }

  /** Flat down on the page, wherever you are on it, on your side. And again, on whichever side that is by then; and again. */
  private *slap(times: number): Script {
    for (let i = 0; i < times && !this.caught; i++) {
      const h = this.turn(times - 1 - i);
      const last = i === times - 1;
      yield* this.press(h, i ? 0.52 : 0.68, i ? 0.28 : 0.42);
      if (last) {
        h.wakes = 0.7;
        yield* this.lies(1.6, 4);
      } else yield* wait(0.08);
      if (!last && !this.two.here) {
        // There is only the one of it, so it has to come up again first.
        h.liftTo = 1;
        yield* this.rest(0.12);
      } else yield* together(this.off(h, 0.34), this.rest(last ? 0.34 : 0.05));
    }
  }

  private *press(h: Glove, warned: number, comes: number): Script {
    const { player: p, inside: box, fx } = this.g;
    h.on(box.page.side);
    h.grip = "flat";
    h.liftTo = 1;
    h.area = null;
    const x = () => Math.max(WEST + PRESS.w / 2, Math.min(EAST - PRESS.w / 2, p.x));
    // Somebody up a wall is as good as anybody. It is only a page.
    const y = () => (p.y < PERCH ? Math.max(250, p.y - 60) : LOW);
    yield* h.to(x(), y() - 50, DOWN, comes / this.tempo);
    const [at, to] = [x(), y()];
    const shape = {
      kind: "box",
      x: at - PRESS.w / 2,
      y: to - PRESS.up,
      w: PRESS.w,
      h: Math.min(FLOOR_Y, to + PRESS.down) - to + PRESS.up,
    } as const;
    audio.inside.handSlap(at, warned / this.tempo);
    const from = h.x;
    // It is over all of what it is going to be on, so that has to be seen through it.
    yield* this.warn(
      [shape],
      warned,
      h.side,
      (u) => {
        h.x = from + (at - from) * smooth(Math.min(1, u * 2));
        h.y = to - 50 - 26 * smooth(u);
        h.lift = h.liftTo = 1 + 0.4 * smooth(u);
        this.winds(h, u);
      },
      true
    );
    h.pose.wind = 0;
    h.liftTo = 0;
    const y0 = h.y;
    yield* over(0.08, (u) => {
      h.y = y0 + (to - y0) * u;
      h.lift = (1 - u) * 1.4;
    });
    h.lift = 0;
    h.area = inside(shape);
    h.sharp = true;
    Object.assign(h.pose, { sx: 1.14, sy: 0.9 });
    fx.shake(16, 0, 1);
    for (const d of [-1, 1]) {
      this.g.dust(at + d * 120, Math.min(FLOOR_Y, to + PRESS.down), 7);
      this.g.wind.push(at + d * 150, to + 200, d * 700, -240, 240);
    }
    audio.inside.land(at, 1);
    yield* wait(0.07);
    h.sharp = false;
    h.area = null;
  }

  /** From wall to wall, and as high as you can jump; and then back again, on whichever side of the page you have gone to. */
  private *smooth(): Script {
    const h = this.one;
    const { page } = this.g.inside;
    let way = this.g.player.x > 500 ? 1 : -1;
    this.creases.to = 0;
    yield* this.setOut(h, way, 0.5);
    for (let i = 0; i < 2; i++) {
      yield* this.sweep(h, way, page.side, i && !this.caught ? 0.68 : 0.95);
      way = -way;
    }
    this.creases.to = 1;
    yield* this.spent(h, -way);
  }

  /** Round to the end of the page that it is going to begin at. */
  private *setOut(h: Glove, way: number, s: number): Script {
    h.grip = "flat";
    h.liftTo = 1;
    yield* h.to(500 - way * (500 + SWEEP.off), SWEEP.y, way * QUARTER, s / this.tempo);
    h.size = SWEEP.size;
  }

  private *sweep(h: Glove, way: number, side: Side, s: number, from: number = WEST, to: number = EAST): Script {
    const { g } = this;
    const [near, far] = way > 0 ? [from, to] : [to, from];
    h.on(side);
    h.pose.tilt = way * QUARTER;
    h.size = SWEEP.size;
    const start = near - way * SWEEP.off;
    [h.x, h.y] = [start, SWEEP.y];
    const shape = across(near, far, SWEEP.up);
    audio.inside.handSlap(near + way * 100, s / this.tempo);
    // The tips of them, round the edge.
    yield* this.warn([shape], s, side, (u) => {
      h.x = start + way * (110 * Math.sin(Math.min(1, u * 1.4) * QUARTER) - 50 * u ** 4);
      this.winds(h, u);
    });
    h.pose.wind = 0;
    h.lift = h.liftTo = 0;
    h.sharp = true;
    Object.assign(h.pose, { sx: 0.93, sy: 1.1 });
    let next = 0;
    const x0 = h.x;
    // If the end of it isn't the end of the page, it stops there.
    const x1 = far === WEST || far === EAST ? far + way * SWEEP.off : far - way * SWEEP.front;
    yield* over((0.95 * Math.abs(x1 - x0)) / 1900, (u) => {
      h.x = x0 + (x1 - x0) * u;
      const [a, b] = [h.x - way * SWEEP.back, h.x + way * SWEEP.front];
      h.area = { x0: Math.max(from, Math.min(a, b)), x1: Math.min(to, Math.max(a, b)), y0: SWEEP.up + 5, y1: FLOOR_Y - 5 };
      if (h.area.x1 - h.area.x0 < 10) h.area = { x0: -999, x1: -990, y0: 0, y1: 10 };
      g.fx.shake(3, way, 0);
      if (u < next) return;
      next = u + 0.07;
      g.dust(h.x + way * 300, FLOOR_Y, 3);
      g.wind.push(h.x + way * 300, SWEEP.y, way * 900, -100, 240);
    });
    h.sharp = false;
    h.area = null;
  }

  /** Tired, for somebody with no arms; and it has come up on the side of the page that you aren't on. */
  private *spent(h: Glove, end: number): Script {
    h.on(other(this.g.inside.page.side));
    h.pose.tilt = DOWN - end * 0.9;
    h.size = 1;
    [h.x, h.y] = [500 + end * 640, 160];
    if (this.caught) return;
    h.liftTo = 0;
    h.grip = "limp";
    h.wakes = 0.45;
    yield* h.to(500 + end * 190, LOW, DOWN, 0.55 / this.tempo);
    // It breathes.
    yield* this.lies(2.5, ENOUGH, (t) => (h.y = LOW + Math.sin(t * 5) * 5));
    yield* this.off(h, 0.4);
  }

  /** From both ends, one in front and one behind, and the second sets out before the first has got there. */
  private *cross(): Script {
    const { one, two } = this;
    const { page } = this.g.inside;
    // The first from the end that you are nearer to, and so there is all the time that there could be before the second.
    const way = this.g.player.x > 500 ? -1 : 1;
    this.creases.to = 0;
    yield* together(this.setOut(one, way, 0.5), this.setOut(two, -way, 0.5));
    const { side } = page;
    const after = function* (this: Hand): Script {
      yield* this.rest(1.2);
      yield* this.sweep(two, -way, other(side), 0.72);
    };
    yield* together(this.sweep(one, way, side, 0.95), after.call(this));
    this.creases.to = 1;
    two.size = 1;
    [two.x, two.y] = [two.home.x, -420];
    two.pose.tilt = DOWN;
    yield* together(this.spent(one, way), this.off(two, 0.5));
    if (this.caught) yield* this.off(one, 0.3);
  }

  /** One finger, right through. It points at you wherever you go; then for a moment it doesn't; and then it does it. */
  private *pokes(times: number): Script {
    for (let i = 0; i < times && !this.caught; i++) {
      const h = this.turn(i);
      yield* this.poke(h, i ? 0.75 : 0.95);
      if (i < times - 1) {
        yield* together(this.off(h, 0.4), this.rest(0.1));
        continue;
      }
      // It has gone right through, and so that is where it is; and it is a finger, and that was a floor.
      h.on(other(this.g.inside.page.side));
      const [x, y] = [h.x, h.y];
      yield* this.lies(1.8, ENOUGH, (t) => {
        const tug = Math.max(0, Math.sin(t * 7));
        [h.x, h.y] = [x - h.way[0] * 12 * tug + Math.sin(t * 60) * 2 * tug, y - h.way[1] * 12 * tug];
      });
      yield* this.off(h, 0.4);
    }
  }

  private *poke(h: Glove, s: number): Script {
    const { player: p, fx } = this.g;
    h.on("both");
    h.grip = "point";
    h.liftTo = 0.5;
    yield* h.to(p.x > 500 ? 330 : 670, p.y < 420 ? 480 : 270, h.towards(p.x, p.y), 0.4 / this.tempo);
    const aim = (k: number) => {
      const d = h.towards(p.x, p.y) - h.pose.tilt;
      h.pose.tilt += Math.atan2(Math.sin(d), Math.cos(d)) * k;
    };
    /** From the end of the finger as far as the floor, or the wall. */
    const line = () => {
      const [[tx, ty], [ux, uy]] = [h.tip, h.way];
      const ends = [uy > 0.05 ? (FLOOR_Y + 6 - ty) / uy : 900, ux > 0.05 ? (EAST - 8 - tx) / ux : ux < -0.05 ? (WEST + 8 - tx) / ux : 900];
      return { tx, ty, ux, uy, far: Math.max(40, Math.min(...ends)) };
    };
    const shape = { kind: "way", pts: [], w: FINGER } as Extract<OmenShape, { kind: "way" }>;
    let it = line();
    const lay = () => {
      it = line();
      shape.pts = [
        [it.tx, it.ty],
        [it.tx + it.ux * it.far, it.ty + it.uy * it.far],
      ];
    };
    const [x0, y0] = [h.x, h.y];
    lay();
    audio.inside.handFlick(h.x, s / this.tempo);
    yield* this.warn([shape], s, "both", (u) => {
      this.winds(h, u);
      if (u < 0.5) {
        aim(0.2);
        lay();
        return;
      }
      const back = 52 * smooth((u - 0.5) * 2);
      [h.x, h.y] = [x0 - it.ux * back, y0 - it.uy * back];
    });
    h.pose.wind = 0;
    h.lift = h.liftTo = 0;
    h.sharp = true;
    const [xa, ya] = [h.x, h.y];
    yield* over(0.12, (u) => {
      h.x = xa + (x0 + it.ux * it.far - xa) * u;
      h.y = ya + (y0 + it.uy * it.far - ya) * u;
    });
    fx.shake(13, it.ux, it.uy);
    const [ex, ey] = h.tip;
    for (let i = 0; i < 7; i++)
      fx.scrap(ex, ey, Math.atan2(-it.uy, -it.ux) + (Math.random() - 0.5) * 1.6, 560, 18, this.g.backdrop.theme.slab);
    const { page } = this.g.inside;
    const holes = page.things.filter((t) => t.kind === "hole");
    page.things = [...page.things.filter((t) => t !== holes[holes.length - HOLES]), new Hole(ex, ey, Math.atan2(it.uy, it.ux))];
    audio.inside.land(ex, 0.8);
    yield* wait(0.06);
    h.sharp = false;
  }

  /** It takes hold of one edge of the page and folds it over, with whatever is on it; and then it has to hold it there. */
  private *turnover(): Script {
    const h = this.one;
    yield* this.foldOver(h, 0.5, 0.95);
    h.wakes = 0.8;
    yield* this.lies(2);
    yield* this.unfold(h);
    yield* this.off(h, 0.4);
  }

  private *foldOver(h: Glove, comes: number, warned: number, y = 640): Script {
    const { fold, g } = this;
    const way = (fold.way = g.player.x < 500 ? 1 : -1);
    const out = way > 0 ? 26 : 974;
    h.on("both");
    h.grip = "open";
    h.liftTo = 0.6;
    yield* h.to(out + way * 150, y, -way * QUARTER, comes / this.tempo);
    h.grip = "pinch";
    audio.inside.handFlick(out, warned / this.tempo);
    const shape = { kind: "box", x: way > 0 ? WEST : 500, y: 40, w: 460, h: FLOOR_Y - 40 } as const;
    yield* this.warn(
      [shape],
      warned,
      "both",
      (u) => {
        // Working a corner of it loose.
        fold.u = 0.055 * smooth(u) + Math.sin(u * 30) * 0.006;
        h.x = fold.edge + way * 150;
        this.winds(h, u);
      },
      true
    );
    h.pose.wind = 0;
    const was = g.player.edgeCount;
    audio.paper.unfold(1, out);
    fold.coming = true;
    yield* over(0.42, (u) => {
      this.held(h, 0.055 + (1 - 0.055) * u * u);
      if (g.player.edgeCount < was && fold.coming) this.tossed(way);
    });
    this.held(h, 1);
    fold.down = true;
    h.lift = h.liftTo = 0;
    g.fx.shake(14, way, 0);
    g.wind.push(500, 560, way * 1100, -200, 400);
    audio.inside.land(500, 1);
  }

  /** Whoever was in that is out at the edge of it, on what is left of the page. Once is enough. */
  private tossed(way: number): void {
    this.fold.coming = false;
    this.g.player.blow(500 + way * 210, FLOOR_Y, 820);
  }

  /** Up and over with it. Its fingers are always on the edge. */
  private held(h: Glove, u: number): void {
    const { fold } = this;
    fold.u = u;
    h.lift = h.liftTo = Math.sin(u * Math.PI) * 1.1;
    h.x = fold.edge + fold.way * 150 * (1 - u * 0.4);
  }

  private *unfold(h: Glove): Script {
    const { fold } = this;
    fold.down = false;
    yield* over(0.45 / this.tempo, (u) => this.held(h, 1 - smooth(u)));
    fold.u = 0;
  }

  // --- the other one ------------------------------------------------------------------------------------------------

  /** There are two of them, of course. */
  private *join(): Script {
    const { one, two } = this;
    this.second(-420);
    two.grip = "limp";
    yield* together(one.to(300, 240, DOWN, 0.8), two.to(700, 240, DOWN, 0.95));
    // One knuckle against another. That is what they do instead of saying anything.
    two.grip = one.grip = "fist";
    yield* wait(0.2);
    yield* together(one.to(392, 250, DOWN - 0.5, 0.14), two.to(608, 250, DOWN + 0.5, 0.14));
    audio.inside.knock(500);
    this.g.fx.shake(6);
    yield* together(this.off(one, 0.4), this.off(two, 0.4));
  }

  /** As it would be by now, for somebody who wants to look at one thing out of the middle of it. */
  ready(): void {
    this.had = this.g.player.edgeCount;
    if (this.stage > 1) this.second(40);
  }

  private second(y: number): void {
    const { one, two } = this;
    if (two.here) return;
    Object.assign(two, { here: true, x: 760, y, grip: "open", lift: 0.6, liftTo: 0.6, home: ASIDE.right });
    two.on("both");
    one.on("both");
    this.pose.two = two.pose;
    one.home = ASIDE.left;
  }

  /** One from the left in front, and one from the right behind, and then the other way about. */
  private *clap(times: number, quick = 1): Script {
    const { one, two, g } = this;
    this.second(40);
    this.creases.to = 0;
    for (const h of [one, two]) {
      h.grip = "flat";
      h.liftTo = 1;
    }
    const wide = (s: number) =>
      together(
        one.to(-230, CLAP.y, QUARTER, s / this.tempo, () => (one.size += (CLAP.size - one.size) * 0.2)),
        two.to(1230, CLAP.y, -QUARTER, s / this.tempo, () => (two.size += (CLAP.size - two.size) * 0.2))
      );
    let flip = false;
    yield* wide(0.55 * quick);
    for (let i = 0; i < times && !this.caught; i++) {
      // The first of them is where you are, and so nobody can only stand there.
      flip = i ? !flip : (g.inside.page.side === "front") === g.player.x > 500;
      const [left, right] = flip ? (["back", "front"] as const) : (["front", "back"] as const);
      one.on(left);
      two.on(right);
      const box = (x: number) => ({ kind: "box", x, y: CLAP.up, w: 460, h: FLOOR_Y - CLAP.up }) as const;
      const s = (i ? 0.66 : 0.95) * quick;
      audio.inside.handSlap(500, s / this.tempo);
      // Both at once, each on its own side.
      yield* together(
        this.warn([across(WEST, MIDDLE, CLAP.up)], s, left, (u) => (one.x = -230 - 40 * smooth(u))),
        this.warn([across(EAST, MIDDLE, CLAP.up)], s, right, (u) => {
          two.x = 1230 + 40 * smooth(u);
          two.pose.wind = u;
        })
      );
      two.pose.wind = 0;
      for (const h of [one, two]) h.lift = h.liftTo = 0;
      yield* together(one.to(500 - CLAP.at, CLAP.y, QUARTER, 0.1), two.to(500 + CLAP.at, CLAP.y, -QUARTER, 0.1));
      [one.area, two.area] = [inside(box(WEST)), inside(box(500))];
      one.sharp = two.sharp = true;
      g.fx.shake(15);
      audio.inside.land(500, 1);
      yield* wait(0.06);
      one.sharp = two.sharp = false;
      one.area = two.area = null;
      if (i === times - 1) break;
      yield* this.rest(0.16 * quick);
      one.liftTo = two.liftTo = 1;
      yield* wide(0.3 * quick);
    }
    if (times < 3) {
      one.wakes = two.wakes = 0.7;
      yield* this.lies(1.7);
      yield* together(this.off(one, 0.45), this.off(two, 0.45));
    }
  }

  /**
   * And everything at once, the same every time, so that it can be learnt. One of them holds half of the page down while the other
   * smooths what is left; they change over; a finger comes through from under the fold; they clap, and clap, and clap, and this time
   * each has got hold of the other.
   */
  private *finale(): Script {
    const { one, two, fold } = this;
    this.second(40);
    this.creases.to = 0;
    for (const [h, o] of [
      [one, two],
      [two, one],
    ] as const) {
      this.had = this.g.player.edgeCount;
      yield* this.foldOver(h, 0.42, 0.85, 300);
      const { way } = fold;
      o.grip = "flat";
      o.liftTo = 1;
      yield* o.to(500 + way * (500 + SWEEP.off), SWEEP.y, -way * QUARTER, 0.4 / this.tempo);
      yield* this.sweep(o, -way, this.g.inside.page.side, 0.78, way > 0 ? MIDDLE : WEST, way > 0 ? EAST : MIDDLE);
      o.on("both");
      yield* this.lies(1.3, 3);
      if (h === two) yield* this.lance(o, way);
      yield* together(this.unfold(h), this.off(o, 0.45));
    }
    this.had = this.g.player.edgeCount;
    yield* this.clap(3, 0.9);
    if (!this.caught) yield* this.locked();
    yield* together(this.off(one, 0.5), this.off(two, 0.5));
  }

  /** From under the edge of the fold, along the floor. */
  private *lance(h: Glove, way: number): Script {
    const y = FLOOR_Y - 38;
    h.liftTo = 0.4;
    h.size = 1;
    h.grip = "point";
    // The first finger is over to one side of it, and it is that which has to be as low as this.
    const down = 82 * h.pose.which * way;
    yield* h.to(500 - way * 330, y + down, way * QUARTER, 0.45 / this.tempo);
    const x = h.x;
    audio.inside.handFlick(500, 0.72 / this.tempo);
    const pts = [
      [500, y],
      [way > 0 ? EAST : WEST, y],
    ] as const;
    yield* this.warn([{ kind: "way", pts, w: FINGER }], 0.72, "both", (u) => {
      h.x = x - way * 60 * smooth(u);
      this.winds(h, u);
    });
    h.pose.wind = 0;
    h.lift = h.liftTo = 0;
    h.sharp = true;
    const x0 = h.x;
    yield* over(0.17, (u) => (h.x = x0 + way * 500 * u));
    this.g.fx.shake(9, way, 0);
    audio.inside.land(500 + way * 400, 0.7);
    yield* wait(0.05);
    h.sharp = false;
    yield* this.rest(0.35);
  }

  /** Its fingers are between its fingers. It has made a great many things, and never anything like this. */
  private *locked(): Script {
    const { one, two, g } = this;
    for (const h of [one, two]) {
      h.on("both");
      h.grip = "locked";
      h.lift = h.liftTo = 0;
    }
    audio.inside.stagger(500);
    const at = (t: number, k: number) => {
      const pull = Math.max(0, Math.sin(t * 5.2));
      const shake = Math.sin(t * 55) * 3 * pull;
      const far = 316 + 16 * pull;
      Object.assign(one, { x: 500 - far * k - (1 - k) * CLAP.at + shake, y: 700 + 18 * pull });
      Object.assign(two, { x: 500 + far * k + (1 - k) * CLAP.at + shake, y: 700 - 18 * pull });
      one.pose.tilt = QUARTER + 0.1 * pull;
      two.pose.tilt = -QUARTER + 0.1 * pull;
      one.wakes = two.wakes = 1.15 - 0.3 * pull;
    };
    yield* over(0.18, (u) => at(0, u));
    yield* this.lies(4.8, CAUGHT, (t) => at(t, 1));
    g.fx.shake(9);
    audio.inside.land(500, 0.6);
  }

  // --- how it takes it ------------------------------------------------------------------------------------------------

  /** Whatever that was, it is over. */
  private still(): void {
    for (const h of this.hands()) {
      Object.assign(h, { sharp: false, area: null, lift: 0, liftTo: 0, size: 1, grip: "limp" });
      h.pose.wind = 0;
      h.on("both");
    }
    this.fold.down = false;
  }

  /** And whatever of the page was over comes back. */
  private *flatten(s: number): Script {
    const { u } = this.fold;
    yield* over(s, (k) => (this.fold.u = u * (1 - smooth(k))));
  }

  protected flinch(ox: number, oy: number): void {
    for (const h of this.hands()) {
      if (h.lift > 0.7) continue;
      const near = Math.hypot(h.x - this.g.player.x, h.y - this.g.player.y) < 340;
      if (!near) continue;
      h.pose.hurt = 1;
      h.x -= ox * 5;
      h.y -= oy * 5;
    }
  }

  /** Down on the floor with it, both sides. It gets up as soon as it has had enough of that, and you may have to wait for the rest. */
  protected *sag(s: number): Script {
    this.still();
    this.allow(SPOILS);
    this.creases.to = 1;
    const hands = this.hands();
    for (const h of hands) h.wakes = 0.35;
    const x = (h: Glove) => (hands.length < 2 ? Math.max(260, Math.min(740, h.x)) : h === this.one ? 300 : 700);
    yield* together(this.flatten(0.3), ...hands.map((h) => h.to(x(h), 640, DOWN + (h === this.one ? 0.2 : -0.2), 0.35)));
    for (let t = 0; t < s && this.took < SPOILS; t += DT) yield;
    this.allow(0);
    yield* together(...hands.map((h) => this.off(h, 0.4)));
  }

  /** It isn't broken. It is only a glove, and it has thought of something. */
  *fall(): Script {
    const { one, two } = this;
    this.still();
    this.creases.to = this.dawn.to = 1;
    yield* together(this.flatten(0.4), one.to(330, 560, DOWN + 0.3, 0.7), two.to(700, 560, DOWN - 0.3, 0.8));
    yield* wait(0.9);
    // Whatever that is, it has six sides now.
    one.grip = two.grip = "open";
    one.wakes = two.wakes = 1;
    yield* wait(0.6);
    two.grip = "limp";
    yield* two.to(760, -460, DOWN, 1.1);
    two.here = false;
    this.pose.two = null;
  }

  /** The last of your faces, and the way out. */
  after(): Script {
    progress.win("lid");
    audio.inside.face(6);
    return this.g.inside.out.lifted(this.one);
  }

  protected hold(dt: number): void {
    const { one, two } = this;
    const { player: p } = this.g;
    for (const h of [one, two]) h.hold(dt, [p.x, p.y]);
    if (two.here) this.pose.two = two.pose;
    if (this.live) this.dawn.to = this.stage * 0.27;
    this.creases.update(dt);
    this.follow();
  }

  /** Everything else about a boss goes by where the first of them is. */
  private follow(): void {
    [this.x, this.y] = [this.one.x, this.one.y];
  }
}
