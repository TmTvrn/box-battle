/**
 * The card that a room is cut out of. What the room was written down with stays where it is, so that is printed in pieces (see
 * pieces.ts), for each side of the page, and copied. Whatever moves is drawn over it every frame: anything that a Thing or somebody
 * in a fight has brought with them, and every ledge on your side, because they give a little when you land on them. If something that
 * was printed goes anywhere after all, the pieces that it was on are printed again without it, and from then on it is one of those.
 */

import type { Ctx } from "@/art/paper/pen";
import { still } from "@/art/world/still";
import type { View } from "@/art/world/view";
import type { Leaf, Room } from "@/game/inside/room";
import { on, type Side } from "@/game/inside/side";
import type { Theme } from "@/game/palette";
import { covers, drawTop, face, ghost, isSunk, near, outline, shadow, shape, topsOf, type Top, type Wet } from "./card";
import { deepen, isDeep } from "./depth";
import { EACH, busy, forgetPieces, letGo, piece, pieces, put, scale, type Pieces } from "./pieces";
import { turned, type Turning } from "./turning";

/** One side of the page. */
interface Face {
  th: Theme;
  pieces: Pieces;
  /** The top of everything solid that is printed on it, as far as it isn't covered by anything else that is. */
  tops: Map<Leaf, Top[]>;
}
/** The room that we are in, and where everything in it was that has been printed. */
let laid: { room: Room; fixed: Map<Leaf, Leaf>; faces: Partial<Record<Side, Face>> } | null = null;

/** The ones that are written down in the picture of a room are called after where they are in it. */
const WRITTEN = /^[cl]\d/;

/** We are in this room now, or in none. */
export function layOut(room: Room | null, leaves: readonly Leaf[]): void {
  if (laid?.room !== (room ?? undefined)) {
    if (laid) forgetPieces(!room);
    laid = room && { room, faces: {}, fixed: new Map(leaves.filter((s) => !s.bare && WRITTEN.test(s.id)).map((s) => [s, { ...s }])) };
  }
  if (!laid) return;
  const { fixed } = laid;
  let n = 0;
  for (const s of leaves) {
    const was = fixed.get(s);
    if (!was) continue;
    if (s.x === was.x && s.y === was.y && s.w === was.w && s.h === was.h && s.side === was.side) n++;
    else loosen(s);
  }
  if (n === fixed.size) return;
  const there = new Set(leaves);
  for (const s of fixed.keys()) if (!there.has(s)) loosen(s);
}

/** It has gone, or it is going somewhere. */
function loosen(s: Leaf): void {
  const { fixed, faces } = laid!;
  const { x, y, w, h } = fixed.get(s)!;
  fixed.delete(s);
  for (const f of Object.values(faces)) {
    f.tops.clear();
    across({ x0: x - 20, y0: y - 20, x1: x + w + 20, y1: y + h + 40 }, (n) => letGo(f.pieces, n));
  }
}

function faceOf(side: Side, th: Theme): Face {
  const { faces } = laid!;
  const had = faces[side];
  if (had?.th === th) return had;
  if (had) for (const n of had.pieces.keys()) letGo(had.pieces, n);
  return (faces[side] = { th, pieces: had?.pieces ?? pieces(), tops: new Map() });
}

/** Every piece that is in this part of the room, by its number, and where it begins, in pixels. */
function across(v: View, see: (n: number, x: number, y: number) => void): void {
  const each = EACH / scale;
  for (let j = Math.floor(v.y0 / each); j * each < v.y1; j++)
    for (let i = Math.floor(v.x0 / each); i * each < v.x1; i++) see((j + 64) * 4096 + i + 64, i * EACH, j * EACH);
}

/** One piece of it: all that doesn't move, from the back to the front, except for the tops of things. */
function printPiece(q: Ctx, th: Theme, side: Side, v: View, shown: readonly Leaf[]): void {
  for (const s of shown) if (!on(s.side, side)) ghost(q, th, s);
  const here = shown.filter((s) => on(s.side, side));
  for (const s of here) shadow(q, th, s);
  for (const s of here) shape(q, th, s, v);
  for (const s of here) face(q, th, s);
  deepen(q, th, laid!.room, v);
}

/** Goes over every piece of one side that is in this part of the room, and makes whichever aren't there yet: all of them, or the first. */
function eachPiece(side: Side, th: Theme, v: View, turning: Turning | null, asked: boolean, ctx?: Ctx): void {
  const { pieces: these } = faceOf(side, th);
  const u = 1 / scale;
  const each = EACH * u;
  across(v, (n, x, y) => {
    if ((!asked && busy) || turned(turning, x * u, y * u, each, each)) return;
    let it = these.get(n) ?? null;
    if (it) it = piece(these, n, x, y, EACH, EACH, null, asked);
    else {
      const w: View = { x0: x * u, y0: y * u, x1: x * u + each, y1: y * u + each };
      // A ledge on this side isn't on it.
      const shown = [...laid!.fixed.keys()].filter((s) => near(w, s) && (s.solid || !on(s.side, side)));
      it = piece(these, n, x, y, EACH, EACH, shown.length ? (q) => printPiece(q, th, side, w, shown) : null, asked);
    }
    if (it && ctx) put(ctx, it);
  });
}

/** Any of it that could be wanted soon, one to a frame. */
export function layAhead(side: Side, th: Theme, v: View): void {
  if (laid && !busy) eachPiece(side, th, v, null, false);
}

/** Whose picture it is: one for each side of everything that moves. */
const sides = new WeakMap<Leaf, Record<Side, object>>();
const pictureOf = (s: Leaf, side: Side): object => {
  let both = sides.get(s);
  if (!both) sides.set(s, (both = { front: {}, back: {} }));
  return both[side];
};
/** One that moves, on its own: the same picture of it, wherever it has got to. */
export function moving(ctx: Ctx, th: Theme, s: Leaf, side: Side, wet: Wet): void {
  const like = (s.solid ? 0 : isSunk(s, wet) ? 1 : 2) + (s.side === "both" ? 0 : s.side === "front" ? 4 : 8);
  still(ctx, th, pictureOf(s, side), s.x - 4, s.y + s.dip - 4, s.w + 8, s.h + 8, like, (q) => {
    shape(q, th, s);
    face(q, th, s, wet);
  });
}

/** Everything on this side of the page, as card; and everything on the other, as the line where it would be cut. */
export function lay(ctx: Ctx, th: Theme, all: readonly Leaf[], side: Side, v: View, wet: Wet, turning: Turning | null): void {
  if (!laid) return;
  const { fixed, room } = laid;
  const { tops } = faceOf(side, th);
  const here: Leaf[] = [];
  const set: Leaf[] = [];
  for (const s of all) {
    if (s.bare || !near(v, s) || turned(turning, s.x - 20, s.y - 20, s.w + 40, s.h + 60)) continue;
    const mine = on(s.side, side);
    if (fixed.has(s) && (s.solid || !mine)) {
      if (mine) set.push(s);
    } else if (mine) here.push(s);
    else ghost(ctx, th, s);
  }
  for (const s of here) shadow(ctx, th, s);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  eachPiece(side, th, v, turning, true, ctx);
  ctx.restore();
  for (const s of here) moving(ctx, th, s, side, wet);
  // The tops go by themselves, over that: they may be under ink by now, or have something standing on them that has moved.
  for (const s of set) {
    let its = tops.get(s);
    if (!its) tops.set(s, (its = topsOf(th, s, [...fixed.keys()], side)));
    if (its.length && here.some((o) => covers(o, s))) its = topsOf(th, s, all, side);
    for (const t of its) drawTop(ctx, th, t, wet);
  }
  for (const s of here) {
    if (!s.solid) continue;
    for (const t of topsOf(th, s, all, side)) drawTop(ctx, th, t, wet);
    if (!isDeep(th, room, s.x, s.y, s.w, s.h)) continue;
    // It is as far in as that itself.
    ctx.save();
    outline(ctx, s);
    ctx.clip();
    deepen(ctx, th, room, {
      x0: Math.max(v.x0, s.x),
      y0: Math.max(v.y0, s.y),
      x1: Math.min(v.x1, s.x + s.w),
      y1: Math.min(v.y1, s.y + s.h),
    });
    ctx.restore();
  }
}
