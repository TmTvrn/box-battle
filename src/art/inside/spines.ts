import { row } from "@/art/world/thorns";
import type { Ctx } from "@/art/paper/pen";
import type { View } from "@/art/world/view";
import type { Spines } from "@/game/inside/room";
import { on, type Side } from "@/game/inside/side";
import { RED, type Theme } from "@/game/palette";
import { THORN } from "@/game/world/thorns";
import { cutline } from "./cutline";
import { EACH, busy, letGo, piece, pieces, put, scale, type Pieces } from "./pieces";
import { turned, type Turning } from "./turning";

/** The thorns in a room. They never go anywhere, so each row of them is printed once, a length at a time: see pieces.ts. */

const TURN = { u: 0, r: Math.PI / 2, d: Math.PI, l: -Math.PI / 2 } as const;

function paint(ctx: Ctx, th: Theme, t: Spines, s: Side): void {
  const long = t.way === "u" || t.way === "d" ? t.w : t.h;
  ctx.save();
  // Rooted in the face behind them.
  if (t.way === "u") ctx.translate(t.x, t.y + t.h);
  else if (t.way === "d") ctx.translate(t.x + t.w, t.y);
  else if (t.way === "r") ctx.translate(t.x, t.y);
  else ctx.translate(t.x + t.w, t.y + t.h);
  ctx.rotate(TURN[t.way]);
  if (on(t.side, s)) row(ctx, th, long, THORN + 4, t.w + t.h);
  else {
    const n = Math.max(2, Math.round(long / 23));
    cutline(
      ctx,
      () => {
        ctx.moveTo(0, 0);
        for (let i = 0; i < n; i++) {
          ctx.lineTo(((i + 0.5) * long) / n, -THORN);
          ctx.lineTo(((i + 1) * long) / n, 0);
        }
      },
      th,
      RED,
      0.6
    );
  }
  ctx.restore();
}

/** What each side of these has been printed on, and in what colours. */
interface Printed {
  of: readonly Spines[];
  th: Theme;
  pieces: Pieces;
}
const printed: Partial<Record<Side, Printed>> = {};
/** How far they stick out of where they are said to be. */
const OUT = 14;
/** The most lengths that there are to a row. */
const LENGTHS = 256;

function printedOn(side: Side, of: readonly Spines[], th: Theme): Pieces {
  const had = printed[side];
  if (had?.of === of && had.th === th) return had.pieces;
  if (had) for (const n of had.pieces.keys()) letGo(had.pieces, n);
  return (printed[side] = { of, th, pieces: pieces() }).pieces;
}

function eachLength(all: readonly Spines[], side: Side, th: Theme, v: View, turning: Turning | null, asked: boolean, ctx?: Ctx): void {
  const these = printedOn(side, all, th);
  const u = 1 / scale;
  for (let i = 0; i < all.length; i++) {
    const t = all[i];
    if (t.x - OUT >= v.x1 || t.x + t.w + OUT <= v.x0 || t.y - OUT >= v.y1 || t.y + t.h + OUT <= v.y0) continue;
    const [x0, y0] = [Math.floor((t.x - OUT) * scale), Math.floor((t.y - OUT) * scale)];
    const [w, h] = [Math.ceil((t.w + OUT * 2) * scale) + 1, Math.ceil((t.h + OUT * 2) * scale) + 1];
    const across = w > h;
    for (let k = 0; k * EACH < Math.max(w, h); k++) {
      if (!asked && busy) return;
      const [x, y] = [x0 + (across ? k * EACH : 0), y0 + (across ? 0 : k * EACH)];
      const [pw, ph] = [across ? Math.min(EACH, w - k * EACH) : w, across ? h : Math.min(EACH, h - k * EACH)];
      if (x * u >= v.x1 || (x + pw) * u <= v.x0 || y * u >= v.y1 || (y + ph) * u <= v.y0) continue;
      if (turned(turning, x * u, y * u, pw * u, ph * u)) continue;
      const it = piece(these, i * LENGTHS + k, x, y, pw, ph, (q) => paint(q, th, t, side), asked);
      if (it && ctx) put(ctx, it);
    }
  }
}

export function spines(ctx: Ctx, th: Theme, all: readonly Spines[], side: Side, v: View, turning: Turning | null): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  eachLength(all, side, th, v, turning, true, ctx);
  ctx.restore();
}

/** Any of them that could be wanted soon, one to a frame. */
export function spinesAhead(th: Theme, all: readonly Spines[], side: Side, v: View): void {
  if (!busy) eachLength(all, side, th, v, null, false);
}
