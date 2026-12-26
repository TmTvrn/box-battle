/** The few things every drawing needs: a context, a point, a circle, a polygon, a spare canvas. */

import { TAU } from "@/engine/math";

/** Anything that can be drawn on. */
export type Ctx = CanvasRenderingContext2D;

/** A place: across, and down. */
export type Pt = readonly [number, number];

/** A canvas of its own, that nobody sees, and the pen for it. `solid` if all of it will be covered: laying that down is a plain copy. */
export function newCanvas(w: number, h: number, solid = false): [HTMLCanvasElement, Ctx] {
  if (typeof document === "undefined") return offPage(w, h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d", { alpha: !solid }) as Ctx];
}

/**
 * The same, for whoever is printing where there is no page (see scenery/press.ts). It is asked for as one that is going to be read,
 * so that it is painted there and then, and not by whatever is also painting the game.
 */
function offPage(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const q = c.getContext("2d", { willReadFrequently: true });
  return [c, q] as unknown as [HTMLCanvasElement, Ctx];
}

/** Begins a path: `n` even sides round (0, 0). */
export function polygon(ctx: Ctx, r: number, n: number, a = 0): void {
  ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(Math.cos(a + (i / n) * TAU) * r, Math.sin(a + (i / n) * TAU) * r);
  ctx.closePath();
}

/** Begins a path: a circle. */
export function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
}

/** Stretch along an axis without changing how much of it there is. */
export function stretch(ctx: Ctx, axis: number, k: number): void {
  ctx.rotate(axis);
  ctx.scale(1 + k, 1 / (1 + k * 0.85));
  ctx.rotate(-axis);
}
