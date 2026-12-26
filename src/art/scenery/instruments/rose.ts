/** A round window, a petal to a note. */

import { blob } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { ink, inkOver } from "@/art/paper/ink";
import { disc } from "@/art/paper/pen";
import { kept, litLoose } from "./kept";
import { part, ring, type Kit, type Piece } from "./kit";
import { snap } from "@/art/scenery/prints";
import { TAU, clamp } from "@/engine/math";
import { BONE, css, mix } from "@/game/palette";
import { HEART } from "@/game/world/wards";

export function rose(k: Kit, ps: readonly Piece[]): void {
  const { ctx } = k;
  const t = ps[0].t;
  ctx.save();
  ctx.globalAlpha = clamp(t * 1.3);
  ctx.translate(snap(HEART.x), snap(HEART.y));
  ctx.scale(0.8 + 0.2 * t, 0.8 + 0.2 * t);
  ctx.rotate((1 - t) * 0.5 + ps[0].jolt * 0.0016);
  const at = t === 1 ? 0 : null;
  kept(k, 0, at, [-338, -338, 690, 694], (q) => {
    part(q, () => blob(q.ctx, 0, 0, 330, 3, 6), mix(k.body, k.dim, 0.5));
    q.ctx.beginPath();
    blob(q.ctx, 0, 0, 330, 3, 6);
    inkOver(q.ctx, "shade", 0.3 * k.hatch);
  });
  const { n } = ps[0];
  for (const p of ps) {
    const a = ((p.i + 0.5) / n) * TAU;
    const half = Math.PI / n;
    halo(ctx, Math.sin(a) * 205, -Math.cos(a) * 205, 150, k.hue, (p.on * 0.3 + p.hit * 0.4) * k.glow);
    // Whichever way it points, all of it, and the boss beside it, is as near to here as this.
    const out = Math.max(160, Math.hypot(292 * Math.cos(half) - 190, 292 * Math.sin(half)) + 16);
    const whole = [Math.sin(a) * 190 - out, -Math.cos(a) * 190 - out, out * 2, out * 2] as const;
    kept(k, p.i + 1, ring(p, 15, 3.6) ? null : litLoose(p), whole, (q) => petalOf(q, p, a, half));
  }
  const lit = ps.reduce((s, p) => s + p.on, 0) / n;
  kept(k, n + 1, at === null ? null : Math.round(lit * 255), [-80, -80, 160, 160], (q) => heart(q, n, lit));
  ctx.restore();
}

function petalOf(k: Kit, p: Piece, a: number, half: number): void {
  const { ctx } = k;
  const c = mix(mix(k.body, mix(k.hue, k.th.tint, p.i % 2 ? 0.34 : 0), p.on * 0.66), BONE, p.hit * 0.4 + p.on * 0.06);
  const out = ring(p, 15, 3.6) * 26;
  const petal = (g: number) => {
    const [r0, r1] = [92 + g, 262 - g + out];
    const w = half * 0.9 - g / 220;
    ctx.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0);
    ctx.quadraticCurveTo(Math.sin(a - w * 0.9) * 170, -Math.cos(a - w * 0.9) * 170, Math.sin(a - w) * r1, -Math.cos(a - w) * r1);
    ctx.quadraticCurveTo(Math.sin(a) * (r1 + 56), -Math.cos(a) * (r1 + 56), Math.sin(a + w) * r1, -Math.cos(a + w) * r1);
    ctx.quadraticCurveTo(Math.sin(a + w * 0.9) * 170, -Math.cos(a + w * 0.9) * 170, Math.sin(a) * r0, -Math.cos(a) * r0);
    ctx.closePath();
  };
  ctx.beginPath();
  petal(0);
  ink(ctx, k.lit, 0.3);
  ctx.beginPath();
  petal(9);
  ink(ctx, c, 0.45);
  // Leading.
  ctx.strokeStyle = css(k.dim, 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const q of [150, 206]) ctx.arc(0, 0, q, a - Math.PI / 2 - half * 0.7, a - Math.PI / 2 + half * 0.7);
  ctx.stroke();
  disc(ctx, Math.sin(a + half) * 292, -Math.cos(a + half) * 292, 13);
  ctx.fillStyle = css(mix(k.body, k.hue, p.on * 0.6));
  ctx.fill();
}

function heart(k: Kit, n: number, lit: number): void {
  const { ctx } = k;
  ctx.beginPath();
  blob(ctx, 0, 0, 74, 2, 3);
  ink(ctx, k.lit, 0.3);
  ctx.beginPath();
  blob(ctx, 0, 0, 60, 2, 5);
  ink(ctx, mix(k.dim, k.hue, 0.5 * lit), 0.4);
  // The star of as many points as there are petals, in lead.
  const hop = Math.floor((n - 1) / 2);
  const tip = (i: number) => [Math.sin((i / n) * TAU) * 56, -Math.cos((i / n) * TAU) * 56] as const;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    ctx.moveTo(...tip(i));
    ctx.lineTo(...tip(i + hop));
  }
  ctx.strokeStyle = css(k.lit, 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();
}
