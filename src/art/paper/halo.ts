/** Soft light round things. */

import { rng } from "@/engine/noise";
import type { RGB } from "@/game/palette";
import { newCanvas, type Ctx } from "./pen";

/** From the middle of a printed one to its edge, in pixels. */
const HALF = 64;
/** How quickly it dies away towards the edge, and how strong it can be anywhere. */
const FALL = 2.1;
const MOST = 1.1;
const halos = new Map<number, HTMLCanvasElement>();

/**
 * How strong it is at each pixel: soft, but with a grain to it, like chalk rubbed in with a thumb. It is the same for every
 * colour, and worked out rather than painted, because looking at what has been painted makes everything else wait.
 */
let chalk: Uint8ClampedArray | null = null;
function strengths(): Uint8ClampedArray {
  const out = new Uint8ClampedArray(HALF * HALF * 4);
  const n = rng(21);
  const step = (i: number) => (1 - i / 8) ** FALL * 0.96;
  for (let i = 0; i < out.length; i++) {
    const far = (Math.hypot((i % (HALF * 2)) + 0.5 - HALF, Math.floor(i / (HALF * 2)) + 0.5 - HALF) / HALF) * 8;
    const k = Math.floor(far);
    const a = far < 8 ? step(k) + (step(k + 1) - step(k)) * (far - k) : 0;
    out[i] = a * 255 * (0.72 + n() * 0.42);
  }
  return out;
}

function printed(color: RGB): HTMLCanvasElement {
  chalk ??= strengths();
  const [c, q] = newCanvas(HALF * 2, HALF * 2);
  const img = q.createImageData(HALF * 2, HALF * 2);
  for (let i = 0; i < chalk.length; i++) {
    img.data[i * 4] = color[0] | 0;
    img.data[i * 4 + 1] = color[1] | 0;
    img.data[i * 4 + 2] = color[2] | 0;
    img.data[i * 4 + 3] = chalk[i];
  }
  q.putImageData(img, 0, 0);
  return c;
}

/** Light coming off something at (x, y), as far as `r`. */
export function halo(ctx: Ctx, x: number, y: number, r: number, color: RGB, alpha: number): void {
  if (alpha <= 0.004) return;
  const key = ((color[0] >> 3) << 12) | ((color[1] >> 3) << 6) | (color[2] >> 3);
  let c = halos.get(key);
  if (!c) {
    if (halos.size > 40) halos.clear();
    halos.set(key, (c = printed(color)));
  }
  const a = ctx.globalAlpha;
  const strength = a * Math.min(1, alpha);
  // The rim of a faint one is too faint for a screen to show, and there is a lot of rim.
  const h = Math.ceil(HALF * (1 - Math.min(1, 0.4 / (255 * MOST * strength)) ** (1 / FALL)));
  if (h <= 0) return;
  const k = r / HALF;
  ctx.globalAlpha = strength;
  ctx.drawImage(c, HALF - h, HALF - h, h * 2, h * 2, x - h * k, y - h * k, h * 2 * k, h * 2 * k);
  ctx.globalAlpha = a;
}
