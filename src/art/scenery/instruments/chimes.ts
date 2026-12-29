/** Tubes on a rail. */

import { box, cut } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { inkOver } from "@/art/paper/ink";
import { kept, litLoose } from "./kept";
import { paint, part, ring, shine, type Kit, type Piece } from "./kit";
import { BONE, css, mix } from "@/game/palette";
import { L, R } from "@/game/tuning";

export function chimes(k: Kit, ps: readonly Piece[]): void {
  const { ctx } = k;
  const drop = (1 - ps[0].t) * 700;
  kept(k, 0, drop ? null : 0, [L - 26, 100, R - L + 64, 50], (q) => {
    part(q, () => cut(q.ctx, box(L - 20, 108 - drop, R - L + 40, 24), 2.4, 6), k.body);
    q.ctx.beginPath();
    q.ctx.rect(L, 120 - drop, R - L, 12);
    inkOver(q.ctx, "shade", 0.6 * k.hatch);
  });
  for (const p of ps) {
    const w = Math.min(58, ((R - L) / p.n) * 0.52);
    const len = p.y - 110;
    ctx.save();
    ctx.translate(p.x, 132 - (1 - p.t) * 760);
    ctx.rotate(Math.sin(k.time * 0.8 + p.i) * 0.008 + p.jolt * 0.004 + ring(p, 7.5, 1.2) * 0.075 * (p.i % 2 ? 1 : -1));
    ctx.strokeStyle = css(k.lit, 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, 0);
    ctx.lineTo(-w * 0.3, 36);
    ctx.moveTo(w * 0.3, 0);
    ctx.lineTo(w * 0.3, 36);
    ctx.stroke();
    halo(ctx, 0, len, 130, k.hue, (p.on * 0.44 + p.hit * 0.4) * k.glow);
    kept(k, p.i + 1, litLoose(p), [-w / 2 - 4, 28, w + 18, len + 34], (q) => tubeOf(q, p, w, len));
    ctx.restore();
  }
}

function tubeOf(k: Kit, p: Piece, w: number, len: number): void {
  const { ctx } = k;
  const c = paint(k, p);
  const tube = () => {
    cut(
      ctx,
      [
        [-w / 2, 34],
        [w / 2, 34],
        [w / 2, len + 24],
        [w * 0.3, len + 42],
        [-w * 0.3, len + 42],
        [-w / 2, len + 24],
      ],
      1.6,
      p.i * 4 + 2
    );
  };
  part(k, tube, c);
  ctx.save();
  ctx.beginPath();
  tube();
  ctx.clip();
  shine(ctx, -w * 0.28, 66, len - 60, w * 0.075, mix(c, BONE, 0.42), p.i);
  ctx.beginPath();
  ctx.rect(w * 0.08, 30, w, len + 20);
  inkOver(ctx, "shade", 0.5 * k.hatch);
  // Where a tube keeps still while it sounds, which is where you would drill it.
  for (const y of [34 + (len + 8) * 0.224, 34 + (len + 8) * 0.776]) {
    ctx.fillStyle = css(mix(k.dim, k.hue, p.on * 0.7), 0.8);
    ctx.fillRect(-w, y, w * 2, 7);
  }
  ctx.restore();
}
