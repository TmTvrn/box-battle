import { player, slash } from "@/art/characters/player";
import { scraps } from "@/art/overlay/scraps";
import { blob } from "@/art/paper/edges";
import { inkOver } from "@/art/paper/ink";
import { newCanvas, type Ctx } from "@/art/paper/pen";
import { effects, rings, streaks } from "@/art/world/effects";
import { seen, type View } from "@/art/world/view";
import { lerp } from "@/engine/math";
import type { Game } from "@/game/game";
import { on, other, type Side } from "@/game/inside/side";
import type { Thing } from "@/game/inside/things/thing";
import { BONE, INK, css, mix, type Theme } from "@/game/palette";
import { seenFrom } from "@/art/scenery/places";
import { BRAD, SIZE, THROUGH } from "@/game/tuning";
import { boss } from "./bosses/cast";
import { brad, bradOutline } from "./brad";
import { DRY } from "./card";
import { lay, layAhead, layOut } from "./laid";
import { marks } from "./marks";
import { omenEdges, omens } from "./omens";
import { piecesFrom } from "./pieces";
import { spines, spinesAhead } from "./spines";
import { drawThing } from "./things/index";
import { turned, type Turning } from "./turning";

/**
 * Everything in a room, inside the box, from the page forward. Going through turns the picture over from where you are,
 * outwards: inside the circle it is already the other side, and outside it is still the one you have left.
 */
export function stage(ctx: Ctx, g: Game, v: View, alpha: number): void {
  const { page } = g.inside;
  const { theme } = g.backdrop;
  const { r, far } = ripple(g, v.x0, v.y0);
  const now = seenFrom(theme, page.side);
  piecesFrom(ctx);
  layOut(g.inside.room, page.leaves);
  if (r >= far) side(ctx, g, v, alpha, page.side, null);
  else {
    const turning = { x: page.x, y: page.y, r: r + 6 };
    side(ctx, g, v, alpha, other(page.side), { ...turning, within: false });
    ctx.save();
    ctx.beginPath();
    blob(ctx, page.x, page.y, r + 6, 12, 5);
    ctx.clip();
    ctx.fillStyle = css(now.field);
    ctx.fillRect(v.x0 - 40, v.y0 - 40, SIZE + 80, SIZE + 80);
    behindIt(ctx, g);
    side(ctx, g, v, alpha, page.side, { ...turning, within: true });
    ctx.restore();
    lifted(ctx, now, page.x, page.y, r, r / far);
  }
  // Whoever is there is in the light that there is on that side.
  g.backdrop.theme = now;
  people(ctx, g, alpha);
  g.backdrop.theme = theme;
  ahead(g, v);
}

/** How far out of the window it is worth having things ready: you can be there in half a second. */
const SOON = 260;
/** What you could be looking at next: the other side of the page, since you may go through it at any moment; and then what is just out of the window. */
function ahead(g: Game, v: View): void {
  const { page } = g.inside;
  const wide: View = { x0: v.x0 - SOON, y0: v.y0 - SOON, x1: v.x1 + SOON, y1: v.y1 + SOON };
  const [here, there] = [page.side, other(page.side)];
  for (const [s, w] of [
    [there, v],
    [here, wide],
    [there, wide],
  ] as const) {
    const th = seenFrom(g.backdrop.theme, s);
    layAhead(s, th, w);
    spinesAhead(th, page.spines, s, w);
  }
}

/** How far the turning over has got, and how far it has to go to be over all of a window that begins here. */
function ripple(g: Game, x0: number, y0: number): { r: number; far: number } {
  const { page } = g.inside;
  const far = Math.max(page.x - x0, x0 + SIZE - page.x) + Math.max(page.y - y0, y0 + SIZE - page.y);
  return { r: page.since * THROUGH.ripple, far };
}
/** Which side of the page the edges of the window are still on. */
export function outer(g: Game, x0: number, y0: number): Side {
  const { r, far } = ripple(g, x0, y0);
  return r >= far ? g.inside.page.side : other(g.inside.page.side);
}

/**
 * The edge of it, where the page is standing up: a strip of what it is made of, turned towards you, with the light along the top of
 * it, and its shadow on what it hasn't got to yet. It stands lower the farther out it is.
 */
function lifted(ctx: Ctx, th: Theme, x: number, y: number, r: number, u: number): void {
  const high = Math.min(r * 0.6, 58 * (1 - u) ** 0.6);
  const ring = (at: number, wide: number, color: string) => {
    ctx.beginPath();
    blob(ctx, x, y, at, 12, 5);
    ctx.lineWidth = wide;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  // Soft, in three steps, since it is all cut out of something.
  for (const [out, a] of [
    [46, 0.1],
    [30, 0.14],
    [14, 0.18],
  ] as const)
    ring(r + 6 + (out * high) / 58, (out * high) / 29, css(INK, a));
  const inner = Math.max(2, r + 6 - high / 2);
  // What has been torn away of it isn't as even as what is standing up.
  const strip = (from: number, rough: number, color: string) => {
    ctx.beginPath();
    blob(ctx, x, y, r + 6, 12, 5);
    ctx.closePath();
    blob(ctx, x, y, Math.max(1, from), rough, 11);
    ctx.fillStyle = color;
    ctx.fill("evenodd");
  };
  strip(inner - high * 0.42, 9 * (1 - u) + 5, css(mix(th.slab, INK, 0.36), 0.7));
  strip(inner, 6, css(mix(th.slab, th.text, 0.2), 0.96));
  ring(r + 5, 7, css(mix(th.text, BONE, 0.4)));
}

/** Whatever is behind the room has to be there on both sides of the edge as it goes by. Whoever draws the scenery puts it here. */
let behindIt: (ctx: Ctx, g: Game) => void = () => {};
export const backWith = (paint: typeof behindIt): void => void (behindIt = paint);

/** Round the back it is another sheet, in the other ink, and rougher: both of those at once, because it is as large as the window. */
const backs = new WeakMap<Theme, CanvasPattern>();
function backing(ctx: Ctx, th: Theme): CanvasPattern {
  let it = backs.get(th);
  if (!it) {
    const [c, q] = newCanvas(256, 256);
    q.rect(0, 0, 256, 256);
    q.fillStyle = css(mix(th.wall, th.tint, 0.36), 0.5);
    q.fill();
    inkOver(q, "drag", 0.16);
    backs.set(th, (it = ctx.createPattern(c, "repeat")!));
  }
  return it;
}

/** The room, as it is on one side of the page; or as much of that as there is to see while it is turning over. */
function side(ctx: Ctx, g: Game, v: View, alpha: number, s: Side, turning: Turning | null): void {
  const { page, boss: b } = g.inside;
  const { theme } = g.backdrop;
  const th = seenFrom(theme, s);
  if (s === "back" && th === theme) {
    ctx.fillStyle = backing(ctx, th);
    ctx.fillRect(v.x0 - 40, v.y0 - 40, SIZE + 80, SIZE + 80);
  }
  if (b) omens(ctx, th, b.omens, s);
  const shown = page.things.filter((t) => {
    const { x0, y0, x1, y1 } = t.bounds();
    return seen(v, x0, y0, x1 - x0, y1 - y0) && !turned(turning, x0, y0, x1 - x0, y1 - y0);
  });
  const things = (behind: Thing["behind"]) => {
    for (const t of shown) if (t.behind === behind) drawThing(t, { ctx, th, time: g.time, alpha, here: on(t.side, s), side: s });
  };
  things("far");
  spines(ctx, th, page.spines, s, v, turning);
  things(true);
  lay(ctx, th, page.leaves, s, v, page.things.some((t) => t.skin) ? (x) => page.wet(x, s) : DRY, turning);
  things(undefined);
  for (const q of page.brads) {
    if (!seen(v, q.x - 40, q.y - 40, 80, 80) || turned(turning, q.x - 40, q.y - 40, 80, 80)) continue;
    if (on(q.side, s))
      brad(ctx, { x: q.x + q.dx, y: q.y + q.dy, spin: q.a, struck: q.struck, spent: q.rest / BRAD.rest, back: s === "back" }, th);
    else bradOutline(ctx, q.x, q.y, th);
  }
  if (b) boss(ctx, b, g.time, th, s, lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha));
  if (b) omenEdges(ctx, b.omens, s);
  if (b) omens(ctx, th, b.omens, s, true);
  if (s === page.side) marks(ctx, th, page.marks);
}

/** You, and everything that flies about. */
function people(ctx: Ctx, g: Game, alpha: number): void {
  rings(ctx, g, true);
  streaks(ctx, g);
  scraps(ctx, g, g.backdrop.theme.wall);
  player(ctx, g, alpha);
  slash(ctx, g, alpha);
  effects(ctx, g);
}
