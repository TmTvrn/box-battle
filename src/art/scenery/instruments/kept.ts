/**
 * The pieces of an instrument that are only standing there, printed once and then copied. Each is a dozen fills one over another,
 * some of them as tall as the window, and nearly always nothing about it has changed since the last frame. One that has just
 * been struck, or is filling up, is painted as it goes, and printed again when it has settled.
 */

import { newCanvas, type Ctx } from "@/art/paper/pen";
import { pixelsNow } from "@/art/scenery/prints";
import type { Kit, Piece } from "./kit";

interface Kept {
  /** What it was like when it was last seen to change, and for how many frames it has been like that. */
  like: number;
  same: number;
  seen: number;
  /** Is that what is on the print? */
  good: boolean;
  img: HTMLCanvasElement | null;
  q: Ctx | null;
}

/** Frames it has to have been the same for, before it is worth printing. */
const STEADY = 6;
/** Pixels in all of them. Anything over that is painted every time. */
const MOST = 6e6;
/** Frames since any of an instrument was drawn, before all of it is let go of. */
const FORGOTTEN = 40;

/** One instrument, in the colours of one place. */
interface Set {
  of: object;
  th: object;
  seen: number;
  parts: Kept[];
}
let sets: Set[] = [];
let frame = 0;
let scale = 1;
let pixels = 0;
/** One has been printed in this frame. */
let busy = false;

function drop(s: Set): void {
  for (const { img } of s.parts) {
    if (!img) continue;
    pixels -= img.width * img.height;
    img.width = img.height = 0;
  }
  s.parts = [];
}

/** Called every frame, before any of them. */
export function keptFrom(): void {
  frame++;
  busy = false;
  if (scale !== pixelsNow()) {
    sets.forEach(drop);
    scale = pixelsNow();
  }
  if (!sets.some((s) => frame - s.seen > FORGOTTEN)) return;
  sets = sets.filter((s) => {
    if (frame - s.seen <= FORGOTTEN) return true;
    drop(s);
    return false;
  });
}

function setOf({ of, th }: Kit): Set {
  let s = sets.find((o) => o.of === of && o.th === th);
  if (!s) sets.push((s = { of, th, seen: frame, parts: [] }));
  s.seen = frame;
  return s;
}

/** In place, and near enough to standing still. */
export const stands = (p: Piece): boolean => p.t === 1 && Math.abs(p.jolt) < 0.06;
/** And with nothing left of the last time it was struck. */
const settled = (p: Piece): boolean => stands(p) && p.hit < 0.002;
/** How lit it is, as one of so many steps that nobody could see one of them: or not to be printed, because it is changing. */
export const litOf = (p: Piece): number | null => (settled(p) ? Math.round(p.on * 255) : null);
/** The same for something that goes about all in one piece, however much it is being shaken. */
export const litLoose = (p: Piece): number | null => (p.t === 1 && p.hit < 0.002 ? Math.round(p.on * 255) : null);

/** How much finer to print whatever turns as it hangs, or it would be a little soft. Where the pixels are that small already, not at all. */
export const finely = (): number => (scale >= 1.4 ? 1 : 1.5);

/**
 * One part of one. `slot` says which; `like` is anything about it that may change, or null while it is moving. `x`, `y`, `w` and `h`
 * are all the room it takes, with its shadow. `paint` is given whatever it is to be painted with. If it turns as it hangs,
 * `fine` is how much finer than the window to print it.
 */
export function kept(
  k: Kit,
  slot: number,
  like: number | null,
  [x, y, w, h]: readonly [number, number, number, number],
  paint: (k: Kit) => void,
  fine = 1
): void {
  const { parts } = setOf(k);
  const s = (parts[slot] ??= { like: -1, same: 0, seen: 0, good: false, img: null, q: null });
  if (like === null || s.like !== like) {
    s.like = like ?? -1;
    s.same = 0;
    s.good = false;
  } else if (s.seen !== frame) s.same++;
  s.seen = frame;
  const px = scale * fine;
  const [left, top] = [Math.floor(x * px), Math.floor(y * px)];
  if (!s.good && like !== null && s.same >= STEADY && !busy) {
    const [across, down] = [Math.ceil(w * px) + 1, Math.ceil(h * px) + 1];
    if (s.img && (s.img.width !== across || s.img.height !== down)) {
      pixels -= s.img.width * s.img.height;
      s.img = s.q = null;
    }
    if (!s.img && pixels + across * down <= MOST) {
      [s.img, s.q] = newCanvas(across, down);
      pixels += across * down;
    }
    if (s.img && s.q) {
      s.q.setTransform(1, 0, 0, 1, 0, 0);
      s.q.clearRect(0, 0, across, down);
      s.q.setTransform(px, 0, 0, px, -left, -top);
      paint({ ...k, ctx: s.q });
      s.good = busy = true;
    }
  }
  if (s.good && s.img) k.ctx.drawImage(s.img, left / px, top / px, s.img.width / px, s.img.height / px);
  else paint(k);
}
