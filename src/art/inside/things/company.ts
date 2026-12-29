import { blade } from "@/art/inside/bosses/blade";
import { compass } from "@/art/inside/bosses/compass";
import { STEEL } from "@/art/inside/bosses/materials";
import { box, cut } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { ink } from "@/art/paper/ink";
import type { Ctx } from "@/art/paper/pen";
import { TAU, clamp, lerp } from "@/engine/math";
import { wander } from "@/engine/noise";
import type { Figure } from "@/game/inside/bosses/poses";
import type { AfterYou } from "@/game/inside/things/afterYou";
import type { Drafter, Practise } from "@/game/inside/things/drafter";
import type { Tailors } from "@/game/inside/things/tailors";
import type { Zip } from "@/game/inside/things/zip";
import { BONE, INK, css, mix, type Theme } from "@/game/palette";
import { drawn } from "./board";
import { draws } from "./draws";
import { reel, tape, thread } from "./workbasket";

/** THE SHEARS and COMPASS, about the place, before anybody has to fight them; and what they have to do with it. */

/** Any of them, that much smaller, about where they are. */
function small<P extends Figure>(
  ctx: Ctx,
  how: (ctx: Ctx, p: P, time: number, th: Theme) => void,
  p: P,
  size: number,
  time: number,
  th: Theme
): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(size, size);
  how(ctx, { ...p, x: 0, y: 0 }, time, th);
  ctx.restore();
}

/** How large what they have hung up is. */
const [WIDE, TALL] = [118, 84];

draws<Tailors>("tailors", (t, { ctx, th, time }) => {
  const { x, y, size, wide, high } = t.plan;
  ctx.save();
  // A long way in, so there is a good deal of dust between you.
  ctx.globalAlpha = 0.84;
  halo(ctx, x, y - high * 0.5, high * 1.2, mix(th.haze, BONE, 0.4), 0.4);
  // What they are standing on: the edge of something, folded.
  ctx.fillStyle = css(mix(th.slab, th.wall, 0.42));
  ctx.beginPath();
  cut(ctx, box(x - wide - 150, y, wide * 2 + 300, 60), 2, 7);
  ctx.fill();
  ctx.fillStyle = css(mix(th.edge, th.haze, 0.5), 0.8);
  ctx.fillRect(x - wide - 150, y, wide * 2 + 300, 3);
  const [w, h] = [WIDE * size, TALL * size];
  const top = y - high;
  const at = lerp(top + 30 * size, y - h, t.down);
  ctx.save();
  // The pulley is out of sight, over the top; and the thread goes along to it.
  if (t.since === null)
    thread(ctx, th, [{ x, y: at }, { x, y: top - 90 }], true, time); // prettier-ignore
  else if (t.since < 0.5) {
    ctx.strokeStyle = css(BONE, 1 - t.since * 2);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, top - 90);
    ctx.quadraticCurveTo(x + Math.sin(t.since * 40) * 16, top - 60, x + 6, lerp(top, top - 80, t.since * 2));
    ctx.stroke();
  }
  ctx.restore();
  reel(ctx, th, x - w / 2, at, w, h, mix(th.tint, BONE, 0.3), 5);
  for (const p of t.both) small(ctx, blade, p, size, time, th);
  ctx.restore();
});

/** Half of the cloth over the way out, from whichever side it is still sewn on to. `u` is how far it has fallen. */
function curtain(ctx: Ctx, th: Theme, x0: number, x1: number, y: number, u: number, seed: number): void {
  const way = Math.sign(x1 - x0);
  const long = Math.abs(x1 - x0);
  const cloth = mix(th.slab, th.wall, 0.16);
  // It comes down like a door, and then it hangs there.
  const a = clamp(u) ** 1.6 * 1.5 + Math.sin(u * 9) * 0.12 * Math.exp(-u * 2) * (u > 0 ? 1 : 0);
  ctx.save();
  ctx.translate(x0, y);
  ctx.rotate(way * a);
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.lineTo(way * long, -46);
  for (let i = 0; i <= 5; i++) ctx.lineTo(way * (long + wander(seed + i * 1.7) * 5), -46 + i * 12);
  for (let i = 6; i >= 0; i--)
    ctx.lineTo((way * (long * i)) / 6, 14 + Math.sin((i / 6) * Math.PI) * 9 * (1 - clamp(u)) + wander(seed * 2 + i) * 3);
  ctx.closePath();
  ink(ctx, cloth, 0.5);
  ctx.strokeStyle = css(mix(cloth, BONE, 0.5), 0.8);
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(way * 8, 4);
  ctx.lineTo(way * (long - 8), 6);
  ctx.moveTo(way * 9, -40);
  ctx.lineTo(way * 9, 8);
  ctx.stroke();
  ctx.restore();
}

draws<AfterYou>("afteryou", (a, { ctx, th, time }) => {
  const { x0, x1, y } = a.plan;
  const mid = (x0 + x1) / 2;
  // As soon as it is open, there is light in it.
  const lit = clamp(a.open * 2.2);
  if (lit > 0) {
    halo(ctx, mid, y - 60, 330 * lit, mix(th.haze, BONE, 0.7), 0.7 * lit);
    const down = ctx.createLinearGradient(0, y, 0, y + 560);
    down.addColorStop(0, css(mix(th.haze, BONE, 0.5), 0.26 * lit));
    down.addColorStop(1, css(mix(th.haze, BONE, 0.5), 0));
    ctx.fillStyle = down;
    ctx.beginPath();
    ctx.moveTo(x0, y - 60);
    ctx.lineTo(x1, y - 60);
    ctx.lineTo(x1 + 60, y + 560);
    ctx.lineTo(x0 - 60, y + 560);
    ctx.fill();
  }
  const u = Math.max(0, a.open * 1.7);
  curtain(ctx, th, x0, mid, y, u, 3);
  curtain(ctx, th, x1, mid, y, u * 0.92, 8);
  for (const [i, p] of a.both.entries()) {
    const x = i ? x1 + 26 : x0 - 26;
    tape(ctx, th, [{ x, y: y - 60 }, { x, y: y + 58 }], 0); // prettier-ignore
    small(ctx, blade, p, a.size, time, th);
  }
});

/** Half of how wide it is, and how far down from the end of it it has come all the way open. */
const TOOTH = 13;
const OPENS = 460;

draws<Zip>("zip", (z, { ctx, th }) => {
  const { x, top, foot, at } = z;
  const gap = (y: number) => 62 * clamp((y - at) / OPENS) ** 0.7;
  const cloth = mix(th.field, th.wall, 0.3);
  const metal = mix(STEEL.base, th.wall, 0.44);
  // What there is on the other side of it: the day, or some of it.
  if (at < foot) {
    ctx.fillStyle = css(mix(th.haze, th.tint, 0.2));
    ctx.beginPath();
    for (let y = at; y <= foot; y += 24) ctx.lineTo(x - gap(y), y);
    for (let y = foot; y >= at; y -= 24) ctx.lineTo(x + gap(y), y);
    ctx.fill();
    halo(ctx, x, at + 260, 300, mix(th.haze, BONE, 0.5), 0.45);
  }
  for (const d of [-1, 1]) {
    // The tape that the teeth are on.
    ctx.beginPath();
    for (let y = top; y <= foot; y += 24) ctx.lineTo(x + d * gap(y), y);
    for (let y = foot; y >= top; y -= 24) ctx.lineTo(x + d * (gap(y) + 38 + wander(y * 0.02 + d) * 3), y);
    ctx.closePath();
    ink(ctx, cloth, 0.4);
    ctx.strokeStyle = css(mix(cloth, th.haze, 0.6), 0.6);
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 9]);
    ctx.beginPath();
    for (let y = top; y <= foot; y += 24) ctx.lineTo(x + d * (gap(y) + 28), y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = css(metal);
  ctx.beginPath();
  for (let i = 0, y = top; y < foot; y += 13, i++) {
    const d = i % 2 ? 1 : -1;
    const g = gap(y);
    ctx.rect(x + d * g - (d > 0 ? (g < 1 ? 5 : 9) : TOOTH - 5), y, TOOTH, 7);
  }
  ctx.fill();
  // And the thing that you pull, which swings.
  ctx.save();
  ctx.translate(x, at);
  ctx.beginPath();
  cut(ctx, [[-17, 24], [-11, -22], [11, -22], [17, 24], [0, 12]], 1, 4); // prettier-ignore
  ink(ctx, mix(metal, STEEL.hi, 0.3), 0.4);
  ctx.rotate(Math.sin(at * 0.03) * 0.16);
  ctx.beginPath();
  cut(ctx, box(-8, -8, 16, 70), 1, 9);
  ctx.moveTo(4.5, 50);
  ctx.arc(0, 50, 4.5, 0, TAU, true);
  ink(ctx, mix(metal, INK, 0.24), 0.4);
  ctx.restore();
});

draws<Drafter>("drafter", (d, { ctx, th, time }) => {
  if (d.gone >= 1) return;
  small(ctx, compass, d.him, d.plan.size, time, th);
});

draws<Practise>("practise", (p, { ctx, th, time }) => {
  const { about, r, size } = p.plan;
  ctx.save();
  ctx.globalAlpha = 0.9;
  for (const [i, c] of about.entries()) {
    const now = i === p.n;
    const way = i % 2 ? -1 : 1;
    const from = way > 0 ? 0 : Math.PI;
    // The last one is still there, until she comes round to it again.
    if (now) drawn(ctx, th, c.x, c.y, r, 0.5, 2.6, from, from + way * p.u * TAU);
    else drawn(ctx, th, c.x, c.y, r, 0.24, 2.2);
  }
  ctx.globalAlpha = 0.84;
  small(ctx, compass, p.him, size, time, th);
  ctx.restore();
});
