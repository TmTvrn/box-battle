/** Somebody has come home. */

import { cut } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { ink, inkOver } from "@/art/paper/ink";
import type { Ctx } from "@/art/paper/pen";
import { kept, litOf, stands } from "./kept";
import { part, sinceStruck, type Kit, type Piece } from "./kit";
import { BONE, css, mix } from "@/game/palette";
import { L, R, SIZE } from "@/game/tuning";

export function windows(k: Kit, ps: readonly Piece[]): void {
  const { ctx } = k;
  for (const p of ps) {
    const w = Math.min(122, ((R - L) / p.n) * 0.86);
    const y = p.y + p.jolt * 0.5 + (1 - p.t) * (SIZE - p.y + 160);
    const top = y - w * 0.62;
    // How far any of it can be carried by the lean, or by how it was cut.
    const over = Math.abs(k.leans) * 1.4 * (SIZE - top + 90) + 12;
    const all = [p.x - w * 0.6 - over, top - w * 0.8 - over, w * 1.2 + over * 2, SIZE - top + w * 0.8 + over + 20] as const;
    kept(k, p.i * 2, stands(p) ? 0 : null, all, (q) => leaning(q, p, y, () => house(q, p, w, top)));
    leaning(k, p, y, () => halo(ctx, p.x, y, w * 1.7, k.hue, (p.on * 0.4 + p.hit * 0.4) * k.glow));
    const a = w * 0.21;
    const h = w * 0.36;
    const room = h * 1.5 + 26;
    kept(k, p.i * 2 + 1, litOf(p), [p.x - room, y - room, room * 2, room * 2], (q) => leaning(q, p, y, () => frame(q, p, y, a, h)));
    leaning(k, p, y, () => inside(k, p, y, a, h));
  }
}

/** About the window, which stays where it is; and not all of them have gone quite as far. */
function leaning({ ctx, leans }: Kit, p: Piece, y: number, paint: () => void): void {
  if (!leans) {
    paint();
    return;
  }
  ctx.save();
  ctx.translate(p.x, y);
  ctx.rotate(leans * (0.7 + ((p.i * 3) % 4) * 0.2));
  ctx.translate(-p.x, -y);
  paint();
  ctx.restore();
}

function house(k: Kit, p: Piece, w: number, top: number): void {
  const { ctx } = k;
  const wall = mix(k.body, k.dim, 0.35);
  part(
    k,
    () =>
      cut(
        ctx,
        [
          [p.x - w / 2, top],
          [p.x, top - w * 0.72],
          [p.x + w / 2, top],
          [p.x + w / 2, SIZE + 90],
          [p.x - w / 2, SIZE + 90],
        ],
        2,
        p.i * 3 + 1
      ),
    wall
  );
  ctx.beginPath();
  ctx.rect(p.x, top, w / 2, SIZE);
  inkOver(ctx, "shade", 0.45 * k.hatch);
  // Tiles on the roof of it.
  ctx.beginPath();
  cut(
    ctx,
    [
      [p.x - w * 0.6, top + 4],
      [p.x, top - w * 0.8],
      [p.x + w * 0.6, top + 4],
    ],
    1.6,
    p.i + 20
  );
  ink(ctx, k.dim, 0.2);
}

/** The hole the window is in: `q` is how much of the frame round it as well. */
function arch(ctx: Ctx, p: Piece, y: number, a: number, h: number, q: number): void {
  ctx.moveTo(p.x - a - q, y + h + q);
  ctx.lineTo(p.x - a - q, y - h * 0.3);
  ctx.quadraticCurveTo(p.x - a - q, y - h - q, p.x, y - h - q * 1.6);
  ctx.quadraticCurveTo(p.x + a + q, y - h - q, p.x + a + q, y - h * 0.3);
  ctx.lineTo(p.x + a + q, y + h + q);
  ctx.closePath();
}

function frame(k: Kit, p: Piece, y: number, a: number, h: number): void {
  const { ctx } = k;
  ctx.beginPath();
  arch(ctx, p, y, a, h, 7);
  ink(ctx, mix(k.lit, k.hue, p.on * 0.3), 0.3);
  ctx.beginPath();
  arch(ctx, p, y, a, h, 0);
  ink(ctx, mix(mix(k.dim, k.hue, p.on * 0.86), BONE, p.hit * 0.6 + p.on * 0.16), 0.3);
}

/** Whoever has come home, and the bars across. */
function inside(k: Kit, p: Piece, y: number, a: number, h: number): void {
  const { ctx } = k;
  if (p.on > 0.02) {
    // Whoever it is comes to look, and jumps when you ring.
    const s = a * (0.62 + (p.i % 3) * 0.16);
    const t = sinceStruck(p);
    const hop = t < 1.6 ? Math.abs(Math.sin(t * 5.9)) * Math.exp(-t * 1.5) * h * 0.7 : 0;
    const x = p.x + Math.sin(k.time * 0.6 + p.i * 2.3) * a * 0.62;
    ctx.save();
    ctx.beginPath();
    arch(ctx, p, y, a, h, 0);
    ctx.clip();
    ctx.translate(x, y + h - s / 2 - hop + (1 - p.on) * h);
    ctx.rotate(Math.sin(k.time * 1.2 + p.i * 2.3) * 0.05);
    ctx.fillStyle = css(k.dim, 0.7);
    ctx.fillRect(-s / 2, -s / 2, s, s * 1.2);
    ctx.restore();
  }
  ctx.fillStyle = css(k.dim, 0.85);
  ctx.fillRect(p.x - 2, y - h, 4, h * 2);
  ctx.fillRect(p.x - a, y - 4, a * 2, 4);
}
