import { running, type Gap } from "@/art/inside/bosses/blotShapes";
import { tracePoints } from "@/art/king/cutting";
import { blob, boil } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { inkOver } from "@/art/paper/ink";
import { disc, type Ctx, type Pt } from "@/art/paper/pen";
import { TAU, clamp } from "@/engine/math";
import { hash, wander } from "@/engine/noise";
import type { BlotPose } from "@/game/inside/bosses/poses";
import type { Sump } from "@/game/inside/things/sump";
import type { Thing } from "@/game/inside/things/thing";
import { BONE, INK, css, hex, mix, type Theme } from "@/game/palette";
import { kept } from "../kept";
import { draws } from "./draws";

/** Somebody who is still in the page, and the places where it has worn through and you can see them. */

const THICK = hex("#0c0d17");
const THIN = hex("#69749c");

/** Where the ink kept off, turned and squared as it says. */
function gap(ctx: Ctx, [x, y, w, h, lean, square]: Gap): void {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const k = 1 + (1 / Math.max(Math.abs(u), Math.abs(v)) - 1) * square;
    ctx.lineTo(x + u * w * k * c - v * h * k * s, y + u * w * k * s + v * h * k * c);
  }
  ctx.closePath();
}

/** The ink of it, with a stain in the paper all round, and nothing red. It isn't doing anything. */
function inkling(ctx: Ctx, p: BlotPose, time: number, th: Theme): void {
  const print = running(p.from, p.to, p.morph);
  const size = p.size ?? 1;
  const seed = boil(time);
  const right = print.half.map(([x, y], i): Pt => [Math.max(0, x + wander(i * 0.42 + seed) * 1.1), y + wander(i * 0.37 + seed + 50) * 1.1]);
  const shape = new Path2D();
  tracePoints(shape, [...right, ...[...right].reverse().map(([x, y]): Pt => [-x, y])]);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  ctx.scale(size * p.sx, size * p.sy);
  ctx.lineJoin = "round";
  for (const [wide, a] of [
    [26, 0.13],
    [11, 0.24],
  ]) {
    ctx.strokeStyle = css(mix(THICK, th.field, 0.2), a);
    ctx.lineWidth = wide;
    ctx.stroke(shape);
  }
  ctx.fillStyle = css(THICK);
  ctx.fill(shape);
  // Where one tide of it stopped.
  ctx.save();
  ctx.clip(shape);
  ctx.strokeStyle = css(THIN, 0.5);
  ctx.lineWidth = 7;
  ctx.stroke(shape);
  ctx.restore();
  const [[x, y, w, h, lean, square], ...rest] = print.gaps;
  const open = clamp(p.open, 0.1, 1);
  for (const way of [-1, 1]) {
    ctx.save();
    ctx.scale(way, 1);
    for (const g of rest) {
      if (g[2] < 0.6 || g[3] < 0.6) continue;
      gap(ctx, g);
      ctx.fillStyle = css(mix(BONE, th.haze, 0.3));
      ctx.fill();
    }
    gap(ctx, [x, y, w * 1.12, h * open, lean, square]);
    ctx.fillStyle = css(BONE);
    ctx.fill();
    const r = Math.min(w, h) * 0.55 * clamp(1 - square * 1.6);
    if (open > 0.3 && r > 0.5) {
      ctx.clip();
      disc(ctx, x + way * p.lookX * (w - r * 0.7), y + p.lookY * (h - r * 0.7) * 0.8, r);
      ctx.fillStyle = css(THICK);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

draws<Thing & { him: BlotPose }>("lurk", ({ him }, { ctx, th, time }) => inkling(ctx, him, time, th));

/** All the way round it: soft, and in lobes, as wet paper goes. `out` is how far beyond the hole. */
function worn({ x, y, w, h }: Sump, out: number, rag: number, seed: number): Path2D {
  const it = new Path2D();
  const n = Math.round((w + h) / 8);
  for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [u, v] = [Math.sign(c) * Math.abs(c) ** 0.5, Math.sign(s) * Math.abs(s) ** 0.5];
    const lobes = Math.abs(Math.sin(a * 5 + seed)) * 15 + Math.abs(Math.sin(a * 13 + seed * 2)) * 6;
    const o = out - 34 + lobes + wander(seed * 7 + (i % n) * 0.9) * rag;
    it.lineTo(x + w / 2 + u * (w / 2 + o), y + h / 2 + v * (h / 2 + o));
  }
  it.closePath();
  return it;
}

interface Cuts {
  hole: Path2D;
  /** From the inside out, where each sheet of it stops. */
  sheets: readonly Path2D[];
  all: Path2D;
}
const made = new WeakMap<Sump, Cuts>();
function cutsOf(it: Sump): Cuts {
  let cuts = made.get(it);
  if (!cuts) {
    const seed = (it.x * 0.013 + it.y * 0.007) % 50;
    const all = new Path2D();
    all.rect(it.x - 1, it.y - 1, it.w + 2, it.h + 13);
    cuts = { hole: worn(it, 0, 3, seed), sheets: [worn(it, 11, 3, seed + 0.3), worn(it, 24, 4, seed + 0.7)], all };
    made.set(it, cuts);
  }
  return cuts;
}

draws<Sump>("sump", (it, { ctx, th, time, side }) => {
  const { x, y, w, h, him } = it;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // What is in it, and who. As much of it as comes outside the hole goes under the edges of that.
  halo(ctx, x + w * 0.6, y + h * 0.3, h * 0.9, mix(th.haze, BONE, 0.6), side === "back" ? 0.2 : 0.4);
  if (him) inkling(ctx, him, time, th);
  const top = it.level(side);
  ctx.beginPath();
  ctx.moveTo(x - 20, y + h + 30);
  for (let u = -20; u <= w + 20; u += 12) ctx.lineTo(x + u, top + wander(u * 0.02 + time * 0.9) * 2.6);
  ctx.lineTo(x + w + 20, y + h + 30);
  ctx.fillStyle = css(THICK);
  ctx.fill();
  inkOver(ctx, "bare", 0.1);
  // No bright line along the top of it, because nobody is ever going to stand there.
  ctx.fillStyle = css(THIN, 0.6);
  for (const [at, long] of [
    [0.22, 0.24],
    [0.6, 0.14],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x + w * (at + long / 2) + Math.sin(time * 0.4 + at * 9) * 8, top + 13, (w * long) / 2, 2.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  kept(ctx, th, it, side, { x0: x - 2, y0: y - 2, x1: x + w + 2, y1: y + h + 13 }, (q) => edges(q, th, it));
});

/** All of it that stays the same: the shadow its own edge throws on what is in there, and what it has soaked through. */
function edges(ctx: Ctx, th: Theme, it: Sump): void {
  const { hole, sheets, all } = cutsOf(it);
  const { x, y, w, h } = it;
  ctx.save();
  ctx.clip(all);
  ctx.save();
  ctx.clip(hole);
  ctx.lineWidth = 15;
  ctx.strokeStyle = "rgb(0 0 0 / 0.26)";
  ctx.translate(4, 7);
  ctx.stroke(hole);
  ctx.restore();
  // Sheet on sheet of it, each gone farther than the one over it, and darker the wetter it is.
  const tones = [mix(th.slab, th.haze, 0.5), mix(th.slab, th.haze, 0.22), mix(th.slab, INK, 0.14)];
  const outer = [...sheets, all];
  let inner = hole;
  for (const [i, sheet] of outer.entries()) {
    const ring = new Path2D(sheet);
    ring.addPath(inner);
    ctx.fillStyle = css(tones[i]);
    ctx.fill(ring, "evenodd");
    ctx.strokeStyle = css(mix(tones[i], th.haze, 0.4), 0.6);
    ctx.lineWidth = 1.6;
    ctx.stroke(inner);
    inner = sheet;
  }
  // And it is still coming through, from the card over it.
  ctx.fillStyle = css(THICK);
  for (let i = 0; i < Math.max(2, Math.round(w / 110)); i++) {
    const at = x + 34 + hash(i + x) * (w - 68);
    const long = 16 + hash(i * 3 + y) * Math.min(56, h * 0.24);
    ctx.beginPath();
    ctx.moveTo(at - 19, y - 4);
    ctx.quadraticCurveTo(at - 2.6, y + 6, at - 2.6, y + 34 + long);
    ctx.lineTo(at + 2.6, y + 34 + long);
    ctx.quadraticCurveTo(at + 2.6, y + 6, at + 19, y - 4);
    blob(ctx, at, y + 34 + long, 4.6, 0.6, i);
    ctx.fill();
  }
  ctx.restore();
}
