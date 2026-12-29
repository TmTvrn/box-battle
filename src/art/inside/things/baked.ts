import { newCanvas, type Ctx } from "@/art/paper/pen";
import { scale as printing, setPrintScale } from "@/art/scenery/cutouts/card";
import type { Rand } from "@/art/scenery/place";
import { rng } from "@/engine/noise";
import type { Theme } from "@/game/palette";

/**
 * Something in a room that is made the way the scenery is, with all of the shadows and the gouge marks, and never changes: it is
 * printed once, the first time that anybody sees it, and after that it is only a picture.
 */
const FINE = 1.5;

/** One to a thing, and to whatever it is printed in. */
const made = new WeakMap<object, Map<Theme, HTMLCanvasElement>>();

/** `x, y` is the left and the top of it, and `paint` has that for its corner. */
export function baked(
  ctx: Ctx,
  of: object,
  th: Theme,
  [x, y, w, h]: readonly [number, number, number, number],
  paint: (q: Ctx, r: Rand) => void
): void {
  let all = made.get(of);
  if (!all) made.set(of, (all = new Map()));
  let c = all.get(th);
  if (!c) {
    const [sheet, q] = newCanvas(w * FINE, h * FINE);
    q.scale(FINE, FINE);
    q.lineJoin = "round";
    // The scenery may be half way through being printed, at some other size.
    const was = printing;
    setPrintScale(FINE);
    paint(q, rng(Math.round(x + y * 3) + 5));
    setPrintScale(was);
    all.set(th, (c = sheet));
  }
  ctx.drawImage(c, x, y, w, h);
}
