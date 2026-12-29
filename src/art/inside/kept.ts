/**
 * What never moves and never changes, but isn't card: a hole in the wall, with all its torn edges. It is printed in pieces, and
 * copied, like the card round it. Until all of it is ready it is painted straight on to the picture, and there is only ever one piece
 * made to a frame, so it costs no more to come across one of these than it would have to paint it.
 */

import type { Ctx } from "@/art/paper/pen";
import type { Box } from "@/engine/shapes";
import type { Side } from "@/game/inside/side";
import type { Theme } from "@/game/palette";
import { EACH, busy, inWindow, letGo, piece, pieces, put, scale, type Piece, type Pieces } from "./pieces";

interface Kept {
  th: Theme;
  pieces: Pieces;
}
const all = new WeakMap<object, Partial<Record<Side, Kept>>>();

function keptOf(of: object, side: Side, th: Theme): Pieces {
  let sides = all.get(of);
  if (!sides) all.set(of, (sides = {}));
  const had = sides[side];
  if (had?.th === th) return had.pieces;
  if (had) for (const n of had.pieces.keys()) letGo(had.pieces, n);
  return (sides[side] = { th, pieces: pieces() }).pieces;
}

/** `box` is all the room that it takes, and `paint` puts it where it is in the world. The pen has to be where the world is. */
export function kept(ctx: Ctx, th: Theme, of: object, side: Side, box: Box, paint: (q: Ctx) => void): void {
  const these = keptOf(of, side, th);
  const [x0, y0, x1, y1] = [box.x0, box.y0, box.x1, box.y1].map((v) => Math.floor(v * scale));
  const u = 1 / scale;
  const ready: Piece[] = [];
  let whole = true;
  for (let y = y0, j = 0; y <= y1; y += EACH, j++)
    for (let x = x0, i = 0; x <= x1; x += EACH, i++) {
      if (!inWindow(ctx, x * u, y * u, (x + EACH) * u, (y + EACH) * u)) continue;
      const n = j * 256 + i;
      const [w, h] = [Math.min(EACH, x1 + 1 - x), Math.min(EACH, y1 + 1 - y)];
      const it = busy && !these.has(n) ? null : piece(these, n, x, y, w, h, paint, false);
      if (it) ready.push(it);
      else whole = false;
    }
  if (!whole) {
    paint(ctx);
    return;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const it of ready) put(ctx, it);
  ctx.restore();
}
