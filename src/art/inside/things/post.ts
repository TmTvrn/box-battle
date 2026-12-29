import { box, cut } from "@/art/paper/edges";
import { ink, inkOver } from "@/art/paper/ink";
import { disc, type Ctx, type Pt } from "@/art/paper/pen";
import { still } from "@/art/world/still";
import { TAU, lerp } from "@/engine/math";
import { hash, wander } from "@/engine/noise";
import type { Belt } from "@/game/inside/things/belt";
import type { Parcel, Parcels } from "@/game/inside/things/parcels";
import type { Pad } from "@/game/inside/things/pad";
import type { Prints } from "@/game/inside/things/prints";
import { SPILL_H, type Spill } from "@/game/inside/things/spill";
import { PRINT_H, type Print } from "@/game/inside/things/print";
import { HEAD, RUBBER, type Stamper } from "@/game/inside/things/stamper";
import { other } from "@/game/inside/side";
import { AMBER, BLOOD, BONE, INK, RED, css, mix, type RGB, type Theme } from "@/game/palette";
import { CELL } from "@/game/tuning";
import { cutline } from "../cutline";
import { omens } from "../omens";
import { sheetTone } from "../card";
import { whose } from "../whose";
import { draws } from "./draws";

/** What there is in the post room: belts, parcels, presses, and what presses leave behind them. */

const SHADE = "rgb(0 0 0 / 0.17)";
/** Canvas, and the wood and brass that everything else in here is made of. */
const CANVAS = mix(INK, [120, 92, 70], 0.32);
const WOOD: RGB = [128, 84, 56];
const BRASS: RGB = [190, 160, 104];

/** The bright line that means you can stand on it. */
function lip(ctx: Ctx, x: number, y: number, w: number, color: RGB): void {
  ctx.fillStyle = css(color);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  const n = Math.max(2, Math.round(w / 34));
  for (let i = n; i >= 0; i--) ctx.lineTo(x + (i * w) / n, y + 4.4 + wander(w * 0.031 + i * 1.7) * 1.4);
  ctx.closePath();
  ctx.fill();
}

// --- belts ------------------------------------------------------------------------------------------------------------

/** From one slat of a belt to the next. */
const SLAT = 34;

/** As fast as any of them goes, near enough. */
const QUICK = 600;

/** An arrow cut in a slat, about the middle of it. The quicker it goes the longer it is, and the more it leans. */
function arrow(ctx: Ctx, x: number, y0: number, y1: number, v: number, wide: number): void {
  const way = Math.sign(v) || 1;
  const lean = way * (6 + 17 * Math.min(1, Math.abs(v) / QUICK));
  const tail = way * wide;
  const mid = (y0 + y1) / 2;
  ctx.moveTo(x - lean, y0);
  ctx.lineTo(x - lean + tail, y0);
  ctx.lineTo(x + tail, mid);
  ctx.lineTo(x - lean + tail, y1);
  ctx.lineTo(x - lean, y1);
  ctx.lineTo(x, mid);
  ctx.closePath();
}

draws<Belt>("belt", (b, { ctx, th, here, time }) => {
  // There is always one of them on your own side, in the same place. The other one is drawn with it.
  if (!here) return;
  const { x, y, w, v, over } = b;
  const h = CELL;
  const round = (d: number) => ctx.roundRect(x + d, y + d, w - d * 2, h - d * 2, h / 2 - d);
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  ctx.roundRect(x + 9, y + 14, w, h, h / 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  round(0);
  ink(ctx, mix(CANVAS, sheetTone(th, b.side), 0.16), 0.5);
  ctx.clip();
  const shake = b.shiver * Math.sin(time * 64) * 5;
  const slats = (run: number, each: (q: number) => void) => {
    const from = ((run % SLAT) + SLAT) % SLAT;
    for (let q = x + from - SLAT; q < x + w + SLAT; q += SLAT) each(q + shake);
  };
  ctx.beginPath();
  slats(b.run, (q) => arrow(ctx, q, y + 2, y + 20, v, 9));
  ink(ctx, mix(CANVAS, BONE, 0.44), 0.4);
  ctx.restore();
  // The board along the side of it, and through that, where it would be cut, which way the one behind is going.
  ctx.beginPath();
  cut(ctx, box(x + 16, y + 21, w - 32, h - 24), 1, x * 0.1);
  ink(ctx, mix(sheetTone(th, b.side), INK, 0.12), 0.4);
  if (over) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 30, y + 21, w - 60, h - 21);
    ctx.clip();
    cutline(ctx, () => slats(over.run, (q) => arrow(ctx, q, y + 24, y + 35, over.v, 7)), th, BONE, 0.72);
    ctx.restore();
  }
  // And the rollers it goes round.
  const spin = (b.run / (h / 2)) % TAU;
  const n = Math.max(2, Math.round(w / 170) + 1);
  for (let i = 0; i < n; i++) {
    const cx = x + h / 2 + ((w - h) * i) / (n - 1);
    const r = i % (n - 1) ? 7.5 : 13;
    disc(ctx, cx, y + h / 2 + (i % (n - 1) ? 9 : 0), r);
    ink(ctx, mix(BRASS, INK, 0.12), 0.4);
    ctx.save();
    ctx.translate(cx, y + h / 2 + (i % (n - 1) ? 9 : 0));
    ctx.rotate(spin + shake * 0.1);
    ctx.fillStyle = css(INK, 0.55);
    ctx.fillRect(-r * 0.8, -1.3, r * 1.6, 2.6);
    ctx.restore();
  }
  lip(ctx, x + 6, y, w - 12, th.edge);
});

// --- parcels ----------------------------------------------------------------------------------------------------------

/** Brown paper, and no two the same brown. */
const PAPER = (n: number): RGB => mix([201, 164, 116], n % 3 === 1 ? BONE : [150, 112, 76], 0.18 + 0.2 * hash(n * 1.7));

function parcel(ctx: Ctx, p: Parcel, w: number, h: number, th: Theme): void {
  const u = p.broken;
  ctx.save();
  ctx.translate(p.x + w / 2, p.y + h);
  if (u) {
    ctx.globalAlpha *= 1 - u * u;
    ctx.scale(1 + 0.34 * u, 1 - 0.72 * u);
  }
  ctx.translate(-w / 2, -h);
  ctx.beginPath();
  ctx.rect(9, 13, w, h);
  ctx.fillStyle = SHADE;
  ctx.fill();
  const paper = PAPER(p.n);
  ctx.beginPath();
  cut(ctx, box(0, 0, w, h), 1.3, p.n * 3 + 1);
  ink(ctx, paper, 0.34);
  // The flaps at one end, folded in.
  ctx.fillStyle = css(INK, 0.13);
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w * 0.8, h * 0.5);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.rect(1, h - 9, w - 2, 9);
  inkOver(ctx, "shade", 0.6);
  // Who it is for. Nobody can read it.
  ctx.beginPath();
  cut(ctx, box(9, h * 0.46, w * 0.3, h * 0.38), 0.7, p.n);
  ink(ctx, mix(BONE, paper, 0.1), 0.2);
  ctx.fillStyle = css(INK, 0.5);
  for (const [i, k] of [0.8, 1, 0.6].entries()) ctx.fillRect(13, h * 0.53 + i * 6, w * 0.22 * k, 1.8);
  // String, both ways, and a bow.
  const [kx, ky] = [w * 0.62, h * 0.32];
  ctx.strokeStyle = css(mix(INK, paper, 0.12));
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(kx, 0);
  ctx.lineTo(kx + 1, h);
  ctx.moveTo(0, ky);
  ctx.lineTo(w, ky + 1);
  for (const d of [-1, 1]) {
    ctx.moveTo(kx, ky);
    ctx.bezierCurveTo(kx + d * 6, ky - 13, kx + d * 18, ky - 7, kx, ky);
    ctx.quadraticCurveTo(kx + d * 4, ky + 6, kx + d * 9, ky + 11);
  }
  ctx.stroke();
  if (!u) lip(ctx, 0, 0, w, th.edge);
  ctx.restore();
}

draws<Parcels>("parcels", (all, { ctx, th, here }) => {
  const { x, w, h, line, hatch, sill, legs, side } = all.plan;
  const b = all.bounds();
  const along = legs.reduce((s, l) => s + ("drop" in l ? 0 : l.dx), 0);
  const rise = legs.reduce((s, l) => s + ("drop" in l ? 0 : (l.dy ?? 0)), 0);
  const way = Math.sign(along) || 1;
  if (line !== undefined) {
    const [x0, x1] = [Math.min(x, x + along) + w / 2, Math.max(x, x + along) + w / 2];
    const wire = () => {
      const [y0, y1] = way > 0 ? [line, line + rise] : [line + rise, line];
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 10, x1, y1);
    };
    if (here) {
      ctx.beginPath();
      wire();
      ctx.strokeStyle = css(mix(sheetTone(th, side), INK, 0.62));
      ctx.lineWidth = 4;
      ctx.stroke();
    } else cutline(ctx, wire, th, undefined, 0.3);
  }
  if (sill !== undefined) {
    // One cord, all the way up, and they are tied on to it.
    const cord = () => {
      ctx.moveTo(x + w / 2, sill);
      ctx.lineTo(x + w / 2, sill + rise);
    };
    if (here) {
      ctx.beginPath();
      cord();
      ctx.strokeStyle = css(mix(sheetTone(th, side), INK, 0.62));
      ctx.lineWidth = 4;
      ctx.stroke();
    } else cutline(ctx, cord, th, undefined, 0.3);
  }
  ctx.save();
  if (sill !== undefined) {
    ctx.beginPath();
    ctx.rect(b.x0, b.y0 - 40, b.x1 - b.x0, sill - b.y0 + 40);
    ctx.clip();
  }
  if (hatch !== undefined) {
    ctx.beginPath();
    if (way > 0) ctx.rect(hatch, b.y0, b.x1 - hatch, b.y1 - b.y0 + 40);
    else ctx.rect(b.x0, b.y0, hatch - b.x0, b.y1 - b.y0 + 40);
    ctx.clip();
  }
  for (const p of all.all) {
    if (p.broken >= 1 || p.x < b.x0 - 200) continue;
    if (line !== undefined && p.hung) {
      // Two strings, up to a hook that runs along the line.
      const cx = p.x + w / 2;
      const hook = line + p.y - all.plan.y;
      ctx.strokeStyle = css(mix(INK, th.slab, here ? 0.1 : 0.5), here ? 1 : 0.5);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (const d of [-1, 1]) {
        ctx.moveTo(cx, hook + 8);
        ctx.lineTo(cx + d * w * 0.4, p.y);
      }
      ctx.stroke();
      if (here) {
        disc(ctx, cx, hook + 2, 8);
        ink(ctx, BRASS, 0.3);
        disc(ctx, cx, hook + 2, 2.6);
        ctx.fillStyle = css(INK);
        ctx.fill();
      }
    }
    if (here && !p.broken) still(ctx, th, p, p.x - 4, p.y - 4, w + 16, h + 20, p.n, (q) => parcel(q, p, w, h, th));
    else if (here) parcel(ctx, p, w, h, th);
    else if (!p.broken) {
      ctx.fillStyle = css(sheetTone(th, side), 0.16);
      ctx.fillRect(p.x, p.y, w, h);
      cutline(ctx, () => ctx.rect(p.x + 1, p.y + 1, w - 2, h - 2), th, mix(sheetTone(th, side), th.text, 0.55), 0.62);
    }
  }
  ctx.restore();
});

// --- what is printed --------------------------------------------------------------------------------------------------

/** All round it the little half circles where it was torn off the sheet. */
function perforated(ctx: Ctx, w: number, h: number): void {
  const [nx, ny] = [Math.round(w / 15), Math.round(h / 15)];
  const [dx, dy] = [w / nx, h / ny];
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  for (let j = 0; j < ny; j++) {
    ctx.lineTo(w, j * dy + dy * 0.2);
    ctx.quadraticCurveTo(w - 6, (j + 0.5) * dy, w, (j + 0.8) * dy);
  }
  for (let i = nx; i > 0; i--) {
    ctx.lineTo((i - 0.2) * dx, h);
    ctx.quadraticCurveTo((i - 0.5) * dx, h - 6, (i - 0.8) * dx, h);
  }
  ctx.lineTo(0, h);
  for (let j = ny; j > 0; j--) {
    ctx.lineTo(0, (j - 0.2) * dy);
    ctx.quadraticCurveTo(6, (j - 0.5) * dy, 0, (j - 0.8) * dy);
  }
  ctx.closePath();
}

/** And while it is wet, points: `out` is how far they stand up. */
function splashed(ctx: Ctx, w: number, h: number, out: number, seed: number): void {
  const pts: Pt[] = [];
  const side = (n: number, at: (u: number) => Pt, nx: number, ny: number) => {
    for (let i = 0; i < n; i++) {
      const far = out * (0.65 + 0.5 * hash(seed + pts.length * 2.3));
      const [ax, ay] = at(i / n);
      const [bx, by] = at((i + 0.5) / n);
      pts.push([ax, ay], [bx + nx * far, by + ny * far]);
    }
  };
  side(Math.round(w / 19), (u) => [u * w, 2], 0, -1);
  side(2, (u) => [w - 2, u * h], 0.6, -0.2);
  side(Math.round(w / 30), (u) => [w - u * w, h - 2], 0, 0.5);
  side(2, (u) => [2, h - u * h], -0.6, -0.2);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.closePath();
}

/** His mark: two rings with a square in them, and four wavy lines through whatever it is next to. */
function postmark(ctx: Ctx, w: number, h: number, color: RGB, a: number): void {
  ctx.strokeStyle = css(color, a);
  const r = h * 0.37;
  const cx = w * 0.3;
  ctx.lineWidth = 2.6;
  disc(ctx, cx, h / 2 + 1, r);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  disc(ctx, cx, h / 2 + 1, r * 0.72);
  ctx.stroke();
  ctx.fillStyle = css(color, a);
  ctx.fillRect(cx - r * 0.3, h / 2 + 1 - r * 0.3, r * 0.6, r * 0.6);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    for (let x = cx + r + 3; x <= w - 12; x += 4) ctx.lineTo(x, h * 0.26 + i * h * 0.17 + Math.sin(x * 0.16) * 2.6);
    ctx.stroke();
  }
}

export function printed(ctx: Ctx, th: Theme, p: Print, here: boolean, time: number): void {
  if (p.covered || p.peeled >= 1) return;
  const { w, wet } = p;
  const h = PRINT_H;
  const left = p.x - w / 2;
  if (!here) {
    cutline(ctx, () => ctx.rect(left + 2, p.y + 2, w - 4, h - 4), th, wet > 0 ? RED : undefined, 0.62);
    return;
  }
  const seed = p.n;
  // By hand, and he does a great many: turned a little, hardly ever in the middle, and now and then twice.
  const mark = (color: RGB, a: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(3, 3, w - 6, h - 6);
    ctx.clip();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((hash(seed) - 0.5) * 0.13);
    ctx.translate(-w / 2 + (hash(seed + 1) - 0.5) * 26, -h / 2 + (hash(seed + 2) - 0.5) * 7);
    if (hash(seed + 3) > 0.72) {
      ctx.translate(5, -3);
      postmark(ctx, w, h, color, a * 0.4);
      ctx.translate(-5, 3);
    }
    postmark(ctx, w, h, color, a);
    ctx.restore();
  };
  ctx.save();
  ctx.translate(left, p.y + p.leaf.dip);
  if (p.peeled) {
    // One corner of it first.
    const u = p.peeled;
    ctx.translate(w / 2 + Math.sin(time * 34) * 1.6 * Math.min(1, u * 2), u > 0.6 ? (u - 0.6) * 90 : 0);
    ctx.rotate(u > 0.6 ? (u - 0.6) * 0.6 : 0);
    ctx.translate(-w / 2, 0);
    ctx.globalAlpha *= 1 - Math.max(0, u - 0.6) * 2.4;
  }
  if (wet > 0) {
    ctx.beginPath();
    splashed(ctx, w, h, 7 + 13 * wet, seed);
    ink(ctx, mix(BLOOD, RED, 0.25), 0.2);
    ctx.beginPath();
    cut(ctx, box(4, 4, w - 8, h - 8), 1.6, seed);
    ink(ctx, RED, 0.34);
    mark(mix(BLOOD, INK, 0.2), 0.75);
    // It shines for as long as it is wet.
    ctx.fillStyle = css(BONE, 0.8 * Math.min(1, wet * 1.6));
    for (let i = 0; i < w / 34; i++) ctx.fillRect(12 + i * 32 + wander(i + seed) * 5, 7, 12 + wander(i * 3) * 5, 2.6);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.rect(7, 10, w, h);
  ctx.fillStyle = SHADE;
  ctx.fill();
  ctx.beginPath();
  perforated(ctx, w, h);
  // Just dry, it is as white as it ever is.
  ink(ctx, mix(BONE, [255, 255, 255], Math.max(0, 1 - p.dry * 3) * 0.8), 0.22);
  mark(mix(th.slab, INK, 0.35), 0.62);
  // One corner of it never had enough ink.
  const starved = hash(seed + 4) > 0.5 ? w - 34 : 0;
  ctx.fillStyle = css(BONE, 0.62);
  ctx.beginPath();
  cut(ctx, [[starved, 2], [starved + 34, 2], [starved + (starved ? 34 : 12), h - 4], [starved + (starved ? 18 : 0), h - 4]], 2.4, seed); // prettier-ignore
  ctx.fill();
  lip(ctx, 0, 0, w, th.edge);
  if (p.peeled) {
    const k = 8 + 16 * Math.min(1, p.peeled * 1.7);
    ctx.beginPath();
    ctx.moveTo(w - k * 1.5, h);
    ctx.lineTo(w, h - k);
    ctx.lineTo(w - k * 1.2, h - k * 0.9);
    ctx.closePath();
    ink(ctx, mix(BONE, th.slab, 0.6), 0.3);
  }
  ctx.restore();
}

/** The same; and once it has dried it stays as it is until it is peeled off. */
function drying(ctx: Ctx, th: Theme, p: Print, here: boolean, time: number): void {
  if (!here || p.wet > 0 || p.peeled || p.covered) printed(ctx, th, p, here, time);
  else {
    const like = p.n + Math.max(0, 1 - p.dry * 3) * 0.5;
    still(ctx, th, p, p.x - p.w / 2 - 4, p.y + p.leaf.dip - 4, p.w + 14, PRINT_H + 18, like, (q) => printed(q, th, p, true, time));
  }
}

draws<Prints>("prints", (all, { ctx, th, time, side }) => {
  // What is on its way out from under him, over him, because he is sitting on it; and what is coming through, exactly as large as it will be.
  for (const m of all.all) {
    const [out, through] = [all.seeping(m), all.coming(m)];
    const shape = { kind: "box", x: m.x - m.w / 2, y: m.y, w: m.w, h: PRINT_H } as const;
    if (out) omens(ctx, th, [{ side: m.side, t: out, shape }], side);
    if (through) omens(ctx, th, [{ side: other(m.side), t: through, shape }], side);
  }
  for (const m of all.all) drying(ctx, th, m, m.side === side, time);
});

/** Ink, everywhere: a row of points as deep as it was shown to be. */
draws<Spill>("spill", (s, { ctx }) => {
  if (!s.deep) return;
  const { x0, x1 } = s.bounds();
  const [a, b] = [Math.max(x0, s.x - s.reach), Math.min(x1, s.x + s.reach)];
  const n = Math.max(2, Math.round((b - a) / 26));
  const row = (h: number, seed: number) => {
    ctx.beginPath();
    ctx.moveTo(a, s.floor + 3);
    for (let i = 0; i < n; i++) {
      ctx.lineTo(a + ((i + 0.5) * (b - a)) / n, s.floor - h * (0.8 + 0.34 * hash(i * 1.3 + seed)) * s.deep);
      ctx.lineTo(a + ((i + 1) * (b - a)) / n, s.floor - h * 0.34 * s.deep);
    }
    ctx.lineTo(b, s.floor + 3);
    ctx.closePath();
  };
  row(SPILL_H + 4, 3);
  ink(ctx, mix(BLOOD, RED, 0.2), 0.2);
  row(SPILL_H * 0.74, 8);
  ink(ctx, RED, 0.34);
});

/** A tin with a hinge, and what is in it. */
draws<Pad>("pad", (p, { ctx, th }) => {
  if (p.up <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x - 140, p.floor - 80, 280, 80);
  ctx.clip();
  ctx.translate(p.x, p.floor + (1 - p.up) * 40);
  const sink = 6 * p.pressed;
  ctx.beginPath();
  cut(ctx, box(-112, -20 + sink, 224, 14), 1.2, 5);
  ink(ctx, mix(BLOOD, INK, 0.45), 0.5);
  ctx.beginPath();
  cut(ctx, box(-122, -13, 244, 16), 0.9, 2);
  ink(ctx, mix(BRASS, th.slab, 0.2), 0.45);
  ctx.fillStyle = css(BONE, 0.45);
  ctx.fillRect(-120, -12, 240, 2);
  ctx.restore();
});

// --- presses ----------------------------------------------------------------------------------------------------------

/** The rubber, from well up behind the brass. Flat along the bottom, until the points of it come out. */
function teeth(ctx: Ctx, w: number, out: number): void {
  const n = Math.max(4, Math.round(w / 17));
  const [flat, root] = [-7, -7 - 2 * out];
  ctx.moveTo(-w / 2, -RUBBER - 9);
  ctx.lineTo(-w / 2, root);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(-w / 2 + ((i + 0.5) * w) / n, flat + (2 - flat) * out);
    ctx.lineTo(-w / 2 + ((i + 1) * w) / n, root);
  }
  ctx.lineTo(w / 2, -RUBBER - 9);
  ctx.closePath();
}

/** What is different about this one. They have all been here a long time, and each has had its own accidents. */
function worn(ctx: Ctx, w: number, n: number): void {
  const [a, b] = [hash(n * 1.9), hash(n * 3.3)];
  const top = -HEAD + 12;
  // Which press it is. Nobody has been able to read that for years.
  if (a < 0.6) {
    const px = (b - 0.5) * w * 0.4;
    ctx.beginPath();
    cut(ctx, box(px - 17, top, 34, 15), 0.7, n);
    ink(ctx, mix(BRASS, INK, 0.12), 0.5);
    ctx.fillStyle = css(INK, 0.42);
    for (let i = 0; i < 3; i++) ctx.fillRect(px - 11 + i * 8, top + 4 + (i % 2), 4.5, 6 * (0.5 + 0.5 * hash(n + i)));
  }
  // Old ink, that ran up it.
  if (b > 0.3) {
    const side = a > 0.5 ? 1 : -1;
    ctx.fillStyle = css(mix(BLOOD, INK, 0.6), 0.5);
    ctx.beginPath();
    ctx.moveTo(side * w * 0.5, -RUBBER);
    ctx.lineTo(side * w * 0.5, -HEAD + 10 + 16 * b);
    ctx.lineTo(side * w * 0.44, -RUBBER - 18 * a - 8);
    ctx.lineTo(side * w * (0.4 - 0.1 * b), -RUBBER - 16);
    ctx.lineTo(side * w * 0.3, -RUBBER);
    ctx.fill();
  }
  ctx.strokeStyle = css(INK, 0.26);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const y = top + 5 + i * 9;
    ctx.moveTo(-w / 2, y);
    ctx.quadraticCurveTo((a - 0.5) * w, y + (b - 0.5) * 11, w / 2, y + 2);
  }
  ctx.stroke();
}

/** Card folded to and fro, that opens out as the press comes down. However long it is there is the same number of folds in it. */
function pleats(ctx: Ctx, x: number, y: number, h: number, w: number, color: RGB): void {
  const n = 7;
  ctx.fillStyle = SHADE;
  ctx.fillRect(x - w / 2 + 9, y, w, h + 10);
  for (let i = 0; i < n * 2; i++) {
    const [a, b] = [y + (i * h) / (n * 2), y + ((i + 1) * h) / (n * 2)];
    const [u, v] = i % 2 ? [w / 2, w / 2 - 7] : [w / 2 - 7, w / 2];
    ctx.beginPath();
    ctx.moveTo(x - u, a);
    ctx.lineTo(x + u, a);
    ctx.lineTo(x + v, b);
    ctx.lineTo(x - v, b);
    ctx.closePath();
    // The light is above it, so every other face of it is in the dark.
    ink(ctx, mix(color, INK, i % 2 ? 0.3 : 0.05), 0.34);
  }
}

draws<Stamper>("stamper", (p, { ctx, th, alpha, here, time, side }) => {
  const { x, w, to, top, roof } = p.plan;
  const y = lerp(p.py, p.y, alpha);
  if (p.warned)
    omens(ctx, th, [{ side: here ? "both" : "front", t: p.warned, shape: { kind: "box", x: x - w / 2, y: top, w, h: to - top } }], "back");
  if (p.print) drying(ctx, th, p.print, here, time);
  const shaft = Math.min(30, w * 0.24);
  const n = Math.round(x * 0.13 + to * 0.7);
  // One corner or the other has been knocked off it.
  const [chipL, chipR] = hash(n) > 0.5 ? [13, 13 + 15 * hash(n + 1)] : [13 + 15 * hash(n + 2), 13];
  // The head of it, about the middle of its bottom edge.
  const block = (ctx: Ctx) => {
    ctx.moveTo(-w / 2, -RUBBER);
    ctx.lineTo(-w / 2, -HEAD + 14);
    ctx.lineTo(-w / 2 + chipL, -HEAD);
    ctx.lineTo(w / 2 - chipR, -HEAD);
    ctx.lineTo(w / 2, -HEAD + 14);
    ctx.lineTo(w / 2, -RUBBER);
    ctx.closePath();
  };
  ctx.save();
  if (!here) {
    ctx.translate(x, y);
    const wide = p.pleated ? w - 12 : shaft;
    cutline(ctx, () => (ctx.rect(-wide / 2, roof - y, wide, y - roof - HEAD), block(ctx)), th);
    ctx.restore();
    return;
  }
  if (p.pleated) pleats(ctx, x, roof, y - HEAD - roof, w - 12, mix(th.slab, BONE, 0.42));
  // The post it is on, and a collar where that comes out.
  ctx.fillStyle = SHADE;
  if (!p.pleated) ctx.fillRect(x - shaft / 2 + 9, roof, shaft, y - HEAD - roof + 14);
  ctx.beginPath();
  cut(ctx, box(x - shaft / 2, roof - 2, shaft, y - HEAD - roof + 6), 1.7, n);
  ink(ctx, mix(WOOD, th.slab, 0.2 + 0.2 * hash(n + 5)), 0.5);
  ctx.fillStyle = css(BONE, 0.3);
  ctx.fillRect(x - shaft / 2 + 3, roof, 3, y - HEAD - roof);
  // String round some of them, where they were getting loose.
  if (hash(n + 6) > 0.4) {
    ctx.strokeStyle = css(mix(INK, WOOD, 0.3));
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      ctx.moveTo(x - shaft / 2 - 1.5, y - HEAD - 13 - i * 5);
      ctx.lineTo(x + shaft / 2 + 1.5, y - HEAD - 16 - i * 5);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  cut(ctx, box(x - shaft * 0.95, roof - 2, shaft * 1.9, 14), 0.8, x + 2);
  ink(ctx, BRASS, 0.4);
  const jolt = p.since < 0.12 ? (1 - p.since / 0.12) * 0.1 : 0;
  const at = x + (p.warned > 0.4 ? Math.sin(time * 70) * 1.6 * p.warned : 0);
  const paint = (q: Ctx) => {
    q.save();
    q.translate(at, y);
    q.scale(1 + jolt, 1 - jolt);
    head(q, th, w, n, p.bared, block);
    q.restore();
  };
  if (jolt) paint(ctx);
  else still(ctx, th, whose(p, side), at - w / 2 - 4, y - HEAD - 4, w + 20, HEAD + 26, p.bared, paint);
  if (p.warned) {
    ctx.translate(at, y);
    ctx.scale(1 + jolt, 1 - jolt);
    ctx.strokeStyle = css(AMBER, Math.min(1, p.warned * 3));
    ctx.lineWidth = 3 + 4 * p.warned;
    ctx.beginPath();
    block(ctx);
    ctx.stroke();
  }
  ctx.restore();
});

/** The part that comes down on you, about the middle of its bottom edge. `block` is the outside of it. */
function head(ctx: Ctx, th: Theme, w: number, n: number, bared: number, block: (ctx: Ctx) => void): void {
  ctx.save();
  ctx.translate(9, 14);
  ctx.beginPath();
  block(ctx);
  ctx.fillStyle = SHADE;
  ctx.fill();
  ctx.restore();
  // The red is only out when it means it. The rest of the time it is a flat piece of old rubber.
  ctx.beginPath();
  teeth(ctx, w - 12, bared);
  ink(ctx, mix(mix(BLOOD, INK, 0.55), RED, bared), 0.3);
  ctx.beginPath();
  block(ctx);
  ink(ctx, mix(WOOD, th.slab, 0.24), 0.5);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = css(BONE, 0.24);
  ctx.fillRect(-w / 2, -HEAD, w, 8);
  worn(ctx, w, n);
  ctx.beginPath();
  ctx.moveTo(w * (0.18 + 0.12 * hash(n + 7)), -HEAD);
  ctx.lineTo(w, -HEAD);
  ctx.lineTo(w, 0);
  ctx.lineTo(w * 0.36, 0);
  ctx.closePath();
  inkOver(ctx, "shade", 0.6);
  // Bound in brass, like him.
  ctx.beginPath();
  cut(ctx, box(-w / 2 - 4, -RUBBER - 11, w + 8, 14), 0.6, 4);
  ink(ctx, BRASS, 0.42);
  ctx.fillStyle = css(INK, 0.5);
  for (const d of [-1, 1]) {
    disc(ctx, d * (w / 2 - 11), -RUBBER - 4, 2.6);
    ctx.fill();
  }
  ctx.restore();
}
