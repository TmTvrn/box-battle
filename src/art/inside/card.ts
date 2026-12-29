import { ink, inkOver } from "@/art/paper/ink";
import type { Ctx } from "@/art/paper/pen";
import { PLACES } from "@/art/scenery/places";
import { isDay } from "@/art/scenery/tones";
import { front } from "@/art/world/facing";
import { seen, type View } from "@/art/world/view";
import { wander } from "@/engine/noise";
import type { Leaf } from "@/game/inside/room";
import type { Side } from "@/game/inside/side";
import { on } from "@/game/inside/side";
import { BONE, INK, css, mix, type RGB, type Theme } from "@/game/palette";
import { cutline } from "./cutline";

/** What a room is made of: card, cut right through, or only out of one side of the page. */

/** What is only on one side is printed a little towards one of the two inks, so that you know which without counting. */
export const sheetTone = (th: Theme, side: Leaf["side"]): RGB =>
  side === "both" ? th.slab : side === "front" ? mix(th.slab, BONE, 0.24) : mix(th.slab, th.tint, 0.42);

/** Round it with a rule and a knife. */
function ruled(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const e = (k: number) => wander(x * 0.013 + y * 0.017 + k * 9.1) * 1.6;
  ctx.moveTo(x + e(1), y + e(2));
  ctx.lineTo(x + w + e(3), y + e(4));
  ctx.lineTo(x + w + e(5), y + h + e(6));
  ctx.lineTo(x + e(7), y + h + e(8));
  ctx.closePath();
}

/** Along the edge with a knife. It wavers with the place and not with the piece. */
function edged(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, amp: number): void {
  const s = 26;
  const e = (q: number, k: number) => wander(q / s + k * 0.37) * amp;
  ctx.moveTo(x0, y0);
  for (let q = Math.ceil(x0 / s) * s; q < x1; q += s) ctx.lineTo(q, y0 + e(q, y0) * 0.35);
  ctx.lineTo(x1, y0);
  for (let q = Math.ceil(y0 / s) * s; q < y1; q += s) ctx.lineTo(x1 + e(q, x1), q);
  ctx.lineTo(x1, y1);
  for (let q = Math.floor(x1 / s) * s; q > x0; q -= s) ctx.lineTo(q, y1 + e(q, y1));
  ctx.lineTo(x0, y1);
  for (let q = Math.floor(y1 / s) * s; q > y0; q -= s) ctx.lineTo(x0 + e(q, x0), q);
  ctx.closePath();
}

/** The bright line that means you can stand on it. */
function lip(p: Ctx | Path2D, x: number, y: number, w: number): void {
  p.moveTo(x - 1, y);
  p.lineTo(x + w + 1, y);
  const n = Math.max(2, Math.round(w / 34));
  for (let i = n; i >= 0; i--) p.lineTo(x + (i * w) / n, y + 4.6 + wander(x * 0.031 + i * 1.7) * 1.5);
  p.closePath();
}

/** And what is left of it under ink, where nobody could. */
const sunk = (th: Theme): RGB => mix(th.slab, th.edge, 0.1);
/** How far up you would be under something wet here. */
export type Wet = (x: number) => number;
export const DRY: Wet = () => Infinity;

/** Is this lying over the top of that, somewhere along it? */
export const covers = (o: Leaf, s: Leaf): boolean =>
  o !== s && o.solid && o.y < s.y && o.y + o.h >= s.y - 1 && o.x < s.x + s.w && o.x + o.w > s.x;

/** Is there card of the same kind over this stretch of its top? Then it isn't an edge. */
function openTops(s: Leaf, all: readonly Leaf[], side: Side): [number, number][] {
  let runs: [number, number][] = [[s.x, s.x + s.w]];
  for (const o of all) {
    if (o.bare || !covers(o, s) || !on(o.side, side)) continue;
    runs = runs.flatMap(([a, b]): [number, number][] => {
      if (o.x >= b || o.x + o.w <= a) return [[a, b]];
      return (
        [
          [a, o.x],
          [o.x + o.w, b],
        ] as [number, number][]
      ).filter(([p, q]) => q - p > 2);
    });
  }
  return runs;
}

/** One length of the top of something solid, and all that it takes to draw it. */
export interface Top {
  a: number;
  b: number;
  y: number;
  /** Under the lip of it, where the card is in its shadow. */
  under: string;
  lip: Path2D;
}
export function topsOf(th: Theme, s: Leaf, all: readonly Leaf[], side: Side): Top[] {
  const y = s.y + s.dip;
  const under = css(mix(sheetTone(th, s.side), INK, 0.4), 0.35);
  return openTops(s, all, side).map(([a, b]) => {
    const line = new Path2D();
    lip(line, a, y, b - a);
    return { a, b, y, under, lip: line };
  });
}
export function drawTop(ctx: Ctx, th: Theme, { a, b, y, under, lip: line }: Top, wet: Wet): void {
  ctx.fillStyle = under;
  ctx.fillRect(a, y + 5, b - a, 5);
  ctx.fillStyle = css(wet((a + b) / 2) < y - 6 ? sunk(th) : th.edge);
  ctx.fill(line);
}

/** Something on the other side of the page: only the line where it would be cut. */
export function ghost(ctx: Ctx, th: Theme, s: Leaf): void {
  const tone = sheetTone(th, s.side);
  ctx.fillStyle = css(tone, 0.13);
  ctx.fillRect(s.x, s.y, s.w, s.h);
  cutline(ctx, () => ruled(ctx, s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3), th, mix(tone, th.text, 0.55), 0.62);
}

export function shadow(ctx: Ctx, th: Theme, s: Leaf): void {
  ctx.fillStyle = isDay(th) ? "rgb(0 0 0 / 0.14)" : "rgb(0 0 0 / 0.34)";
  ctx.fillRect(s.x + 9, s.y + s.dip + 14, s.w, s.h);
}

/** Begins a path: round as much of it as there is any use in, or all of it. */
export function outline(ctx: Ctx, s: Leaf, v?: View): boolean {
  const y = s.y + s.dip;
  const [x0, x1] = v ? [Math.max(s.x, v.x0 - 60), Math.min(s.x + s.w, v.x1 + 60)] : [s.x, s.x + s.w];
  const [y0, y1] = v ? [Math.max(y, v.y0 - 60), Math.min(y + s.h, v.y1 + 60)] : [y, y + s.h];
  if (x1 <= x0 || y1 <= y0) return false;
  ctx.beginPath();
  edged(ctx, x0, y0, x1, y1, s.solid ? 1.6 : 1);
  return true;
}

export function shape(ctx: Ctx, th: Theme, s: Leaf, v?: View): void {
  if (!outline(ctx, s, v)) return;
  ink(ctx, sheetTone(th, s.side), isDay(th) ? 0.26 : 0.46);
  if (s.solid) return;
  ctx.beginPath();
  ctx.rect(s.x, s.y + s.dip + s.h * 0.62, s.w, s.h * 0.4);
  inkOver(ctx, "shade", 0.7);
}

/** What it is faced with, over that; or if it is only a ledge, the lip of it. */
export function face(ctx: Ctx, th: Theme, s: Leaf, wet = DRY): void {
  const y = s.y + s.dip;
  if (!s.solid) {
    ctx.fillStyle = css(isSunk(s, wet) ? sunk(th) : th.edge);
    ctx.beginPath();
    lip(ctx, s.x, y, s.w);
    ctx.fill();
    return;
  }
  const { facing } = PLACES.get(th)!;
  if (facing && facing !== "tin") front(ctx, th, facing, s, y);
  // What is only on one side has its cut edge showing all the way down.
  if (s.side === "both") return;
  ctx.fillStyle = css(mix(sheetTone(th, s.side), BONE, 0.5), 0.8);
  ctx.fillRect(s.x, y, 3, s.h);
  ctx.fillRect(s.x + s.w - 3, y, 3, s.h);
}
/** Is this ledge under the ink? */
export const isSunk = (s: Leaf, wet: Wet): boolean => wet(s.x + s.w / 2) < s.y + s.dip - 6;

/** Is it anywhere that you can see, with its shadow? */
export const near = (v: View, s: Leaf): boolean => seen(v, s.x - 20, s.y - 20, s.w + 40, s.h + 60);

/**
 * Everything on this side of the page, as card; and everything on the other, as the line where it would be cut. All of it is done
 * from nothing, so this is for a piece or two that is going over, or on its way somewhere: the room itself is in laid.ts.
 */
export function card(ctx: Ctx, th: Theme, all: readonly Leaf[], side: Side, v: View): void {
  const leaves = all.filter((s) => !s.bare && near(v, s));
  const here = leaves.filter((s) => on(s.side, side));
  for (const s of leaves) if (!on(s.side, side)) ghost(ctx, th, s);
  // All of the shadows, and then all of the card: it is one sheet.
  for (const s of here) shadow(ctx, th, s);
  for (const s of here) shape(ctx, th, s, v);
  for (const s of here) {
    face(ctx, th, s);
    if (s.solid) for (const t of topsOf(th, s, here, side)) drawTop(ctx, th, t, DRY);
  }
}
