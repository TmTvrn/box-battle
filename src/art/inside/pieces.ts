/**
 * What stands still in a room, printed in pieces. Nearly all that there is in the window in there is card that never moves, and
 * it is a great deal to print; so each piece of it is printed once, at exactly the size it is seen, and after that it is only
 * copied. A piece is made when it is wanted, or a frame or so before that if there was one to spare, and there is a limit to how
 * many are kept: whichever hasn't been wanted for longest goes first. This knows nothing about what is on them.
 */

import { newCanvas, type Ctx } from "@/art/paper/pen";

export interface Piece {
  /** Null if there is nothing on it. */
  img: HTMLCanvasElement | null;
  /** The pixel of the world that its first pixel is. */
  x: number;
  y: number;
  /** The last frame that anybody wanted it. */
  seen: number;
}
/** Some that belong together, each by a number of its own. */
export type Pieces = Map<number, Piece>;

/** How wide and tall the largest is, in pixels. */
export const EACH = 512;
/** Pixels in all of them: both sides of the page in a window two thousand across, and some to spare. */
const MOST = 16e6;
/** Frames that one has to have been left alone for, before it can be let go of for something that nobody has asked for yet. */
const COLD = 90;
/** Blank ones, to be used again: making one costs more than wiping it. */
const SPARE = 6;

const all = new Set<Pieces>();
const spare: HTMLCanvasElement[] = [];
let held = 0;
let frame = 0;

/** How many pixels there are to a unit; and where the corner of the world is in the window, to the nearest of them. */
export let scale = 1;
export let atX = 0;
export let atY = 0;
/** One has been made in this frame, or there is no room for one. */
export let busy = false;

/** Somewhere to keep some. */
export function pieces(): Pieces {
  const these: Pieces = new Map();
  all.add(these);
  return these;
}

/** Called every frame, before any of them, with the pen where the world is. */
export function piecesFrom(ctx: Ctx): void {
  const m = ctx.getTransform();
  if (m.a !== scale) {
    for (const these of all) for (const n of these.keys()) letGo(these, n);
    dropSpare();
    scale = m.a;
  }
  [atX, atY] = [Math.round(m.e), Math.round(m.f)];
  busy = false;
  frame++;
}

function dropSpare(): void {
  for (const c of spare) c.width = c.height = 0;
  spare.length = 0;
}

/** This one isn't like that any more. */
export function letGo(these: Pieces, n: number): void {
  const img = these.get(n)?.img;
  these.delete(n);
  if (!img) return;
  held -= img.width * img.height;
  if (spare.length < SPARE && img.width === EACH && img.height === EACH) spare.push(img);
  else img.width = img.height = 0;
}

/** Nobody is going to want any of them again. `gone` if there won't be any more to come, either. */
export function forgetPieces(gone = false): void {
  for (const these of all) for (const n of these.keys()) letGo(these, n);
  all.clear();
  if (gone) dropSpare();
}

/** Is there room for so many pixels more, if whatever nobody has looked at for this many frames goes? */
function roomFor(size: number, cold: number): boolean {
  while (held + size > MOST) {
    let from: Pieces | null = null;
    let which = 0;
    let oldest = frame - cold;
    for (const these of all)
      for (const [n, p] of these)
        if (p.img && p.seen < oldest) {
          [from, which] = [these, n];
          oldest = p.seen;
        }
    if (!from) return false;
    letGo(from, which);
  }
  return true;
}

/**
 * One of them, made if it isn't there: `w` by `h` pixels of the world, from (x, y). `paint` puts everything where it is in the
 * world. `asked` is whether it is in the window now. If it isn't, and there is no room for it, it isn't made.
 */
export function piece(
  these: Pieces,
  n: number,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: ((q: Ctx) => void) | null,
  asked: boolean
): Piece | null {
  const had = these.get(n);
  if (had) {
    had.seen = frame;
    return had;
  }
  const it: Piece = { img: null, x, y, seen: frame };
  if (paint) {
    if (!roomFor(w * h, asked ? 0 : COLD) && !asked) {
      // There is no use in asking for any more of them until something has gone.
      busy = true;
      return null;
    }
    const used = w === EACH && h === EACH ? spare.pop() : undefined;
    const [img, q] = used ? [used, used.getContext("2d")!] : newCanvas(w, h);
    q.save();
    if (used) q.clearRect(0, 0, w, h);
    // In the same place in the world as it will be seen, so that the grain of the ink falls where it would have.
    q.setTransform(scale, 0, 0, scale, -x, -y);
    paint(q);
    q.restore();
    it.img = img;
    held += w * h;
    busy = true;
  }
  // Somebody may have held on to these since they were last forgotten.
  all.add(these);
  these.set(n, it);
  return it;
}

/** Is any of this in the window, measured in units of the world? */
export const inWindow = ({ canvas }: Ctx, x0: number, y0: number, x1: number, y1: number): boolean =>
  x1 * scale + atX > 0 && x0 * scale + atX < canvas.width && y1 * scale + atY > 0 && y0 * scale + atY < canvas.height;

/** On to the window, pixel for pixel. The pen has to be at the corner of the window, and a pixel to a unit. */
export function put(ctx: Ctx, { img, x, y }: Piece): void {
  if (img) ctx.drawImage(img, x + atX, y + atY);
}
