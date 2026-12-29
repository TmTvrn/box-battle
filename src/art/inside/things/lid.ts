import { cut } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { ink } from "@/art/paper/ink";
import type { Ctx, Pt } from "@/art/paper/pen";
import { wander } from "@/engine/noise";
import { TAU, clamp } from "@/engine/math";
import { PLACES } from "@/art/scenery/places";
import { topOf } from "@/art/scenery/places/lid";
import type { Dawn } from "@/game/inside/things/dawn";
import type { Fold } from "@/game/inside/things/fold";
import type { Hole } from "@/game/inside/things/hole";
import type { Mover } from "@/game/inside/things/mover";
import type { Opener } from "@/game/inside/things/opener";
import type { Shade } from "@/game/inside/things/shade";
import type { Taken } from "@/game/inside/things/taken";
import { BONE, INK, RED, css, mix } from "@/game/palette";
import { SIZE } from "@/game/tuning";
import { glove } from "../bosses/hands";
import { draws } from "./draws";

/** Everything on the page as far as the edge of it, seen from more and more to one side as it comes up. */
function tipped(ctx: Ctx, crease: number, wall: number, edge: number): void {
  const m = ctx.getTransform();
  const [a, b] = [Math.min(crease, wall), Math.max(crease, wall)];
  const [x, w] = [Math.max(0, a * m.a + m.e), (b - a) * m.a];
  const wide = Math.min(w, ctx.canvas.width - x);
  const k = wide / w;
  if (wide < 2) return;
  const h = ctx.canvas.height;
  // Whichever end of it is out of the picture isn't there to be copied.
  const at = crease < wall ? crease : crease - (crease - edge) * k;
  ctx.drawImage(ctx.canvas, x, 0, wide, h, at, -m.f / m.d, Math.abs(edge - crease) * k, h / m.d);
}

/** The page itself, half of it over on top of the other half. What was under it is nothing at all. */
draws<Fold>("fold", (f, { ctx, th }) => {
  if (f.u < 0.004) return;
  const { edge, crease, way } = f;
  const wall = way > 0 ? -30 : SIZE + 30;
  const over = edge * way > crease * way;
  const stand = Math.sin(f.u * Math.PI);
  if (!over) tipped(ctx, crease, wall, edge);
  // Where it was.
  const gone = over ? crease : edge;
  ctx.fillStyle = css(mix(th.wall, INK, 0.75));
  ctx.fillRect(Math.min(wall, gone), -30, Math.abs(gone - wall), SIZE + 60);
  // Its shadow, on whatever it is coming down on.
  const ahead = edge + way * (18 + 130 * stand);
  ctx.fillStyle = "rgb(0 0 0 / 0.36)";
  ctx.fillRect(Math.min(edge, ahead), -30, Math.abs(ahead - edge), SIZE + 60);
  // Standing up, the edge of it is nearer to you than the crease.
  const near = 70 * stand;
  const sheet: Pt[] = [
    [crease, -30],
    [edge, -30 - near],
    [edge, SIZE + 30 + near],
    [crease, SIZE + 30],
  ];
  if (over) {
    ctx.beginPath();
    cut(ctx, sheet, 3, 5);
    // The back of the page is plain, and the light goes across it as it turns.
    ink(ctx, mix(mix(th.haze, BONE, 0.35), INK, 0.5 - 0.42 * f.u), 0.4);
  } else {
    const g = ctx.createLinearGradient(crease, 0, edge, 0);
    g.addColorStop(0, css(INK, 0.1 + 0.5 * stand));
    g.addColorStop(1, css(mix(BONE, INK, stand), 0.1 + 0.2 * stand));
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(crease, edge), -30, Math.abs(edge - crease), SIZE + 60);
    ctx.fillStyle = css(mix(th.haze, BONE, 0.5));
    ctx.fillRect(edge - 2, -30, 4, SIZE + 60);
  }
  // Where it bends.
  for (const [d, a] of [
    [10, 0.34],
    [26, 0.16],
    [48, 0.08],
  ]) {
    ctx.fillStyle = css(INK, a);
    ctx.fillRect(Math.min(crease, crease + way * d), -30, d, SIZE + 60);
  }
  const sharp = f.coming ? clamp((f.u - 0.12) * 5) : 0;
  if (!sharp) return;
  ctx.beginPath();
  const n = 34;
  const step = (SIZE + 60) / n;
  ctx.moveTo(edge - way * 5, -30);
  for (let i = 0; i < n; i++) {
    ctx.lineTo(edge + way * 17 * sharp, -30 + (i + 0.5) * step);
    ctx.lineTo(edge - way * 3, -30 + (i + 1) * step);
  }
  ctx.lineTo(edge - way * 9, SIZE + 30);
  ctx.lineTo(edge - way * 9, -30);
  ctx.closePath();
  ink(ctx, RED, 0.34);
});

/** The two flaps in the middle of the lid, coming apart, and what that lets in. */
draws<Dawn>("dawn", (d, { ctx, th, time }) => {
  if (d.open < 0.01) return;
  const light = mix(mix(th.haze, th.tint, 0.75), BONE, 0.45);
  const { at, turn, size } = topOf(PLACES.get(th));
  const [w, h] = size;
  // The nearer it is, the more there is of it to come apart; but a white glove has to be seen in front of that.
  const big = (w / 108) ** 0.6;
  const gap = (5 + 62 * d.open) * big;
  const { x0, y0 } = d.bounds();
  ctx.save();
  ctx.translate(x0, y0);
  halo(ctx, ...at, 240 * Math.sqrt(big) + 420 * d.open, light, 0.42 * d.open);
  ctx.save();
  ctx.translate(...at);
  ctx.rotate(turn);
  // Down the walls of the box, a little further out each time.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.5 + wander(i * 3.1) * 0.3;
    const wide = (0.03 + 0.055 * d.open) * (1 + 0.5 * wander(i * 1.7 + time * 0.12));
    const g = ctx.createRadialGradient(0, 0, 70, 0, 0, 780);
    g.addColorStop(0, css(light, 0.34 * d.open));
    g.addColorStop(1, css(light, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - wide * 0.6) * 60, Math.sin(a - wide * 0.6) * 60);
    ctx.lineTo(Math.cos(a - wide) * 900, Math.sin(a - wide) * 900);
    ctx.lineTo(Math.cos(a + wide) * 900, Math.sin(a + wide) * 900);
    ctx.lineTo(Math.cos(a + wide * 0.6) * 60, Math.sin(a + wide * 0.6) * 60);
    ctx.fill();
  }
  ctx.beginPath();
  cut(
    ctx,
    [
      [-gap * 0.72, -h],
      [gap * 0.8, -h],
      [gap, h],
      [-gap * 0.9, h],
    ],
    2,
    3
  );
  ctx.fillStyle = css(mix(light, BONE, 0.2));
  ctx.fill();
  // The flaps, standing up on either side of it.
  for (const way of [-1, 1]) {
    ctx.beginPath();
    cut(
      ctx,
      [
        [way * gap * 0.78, -h],
        [way * (gap * 0.78 + 16 * big * d.open), -h - 14 * big * d.open],
        [way * (gap + 18 * big * d.open), h + 10 * big * d.open],
        [way * gap * 0.95, h],
      ],
      1.4,
      way + 6
    );
    ink(ctx, mix(th.haze, light, way < 0 ? 0.5 : 0.2), 0.3);
  }
  ctx.fillStyle = css(light, 0.9);
  ctx.fillRect(-w, -h - 3, w * 2, 5 + 8 * d.open);
  ctx.restore();
  ctx.restore();
});

/** Where a finger has been. The page stands up round it in five or six bits, and there is light on the other side. */
draws<Hole>("hole", (o, { ctx, th, side }) => {
  const k = 1 - Math.exp(-14 * o.t);
  const light = mix(mix(th.haze, th.tint, 0.7), BONE, 0.4);
  halo(ctx, o.x, o.y, 110, light, 0.3);
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.a);
  const n = 7;
  const rim = (i: number, r: number): Pt => {
    const a = ((i + 0.4 * wander(o.x + i * 2.7)) / n) * TAU;
    return [Math.cos(a) * r * 1.15, Math.sin(a) * r];
  };
  ctx.beginPath();
  cut(
    ctx,
    Array.from({ length: n }, (_, i) => rim(i, 26 + 5 * wander(o.y + i))),
    1.6,
    4,
    9
  );
  ink(ctx, mix(light, BONE, 0.25), 0.3);
  // Pushed out towards you on the side that it came out of, and in, away from you, on the other.
  const out = side === "back" ? 1 : 0.62;
  for (let i = 0; i < n; i++) {
    const [a, b] = [rim(i, 27), rim(i + 1, 27)];
    const m = rim(i + 0.5, 27 + 23 * k * out);
    const m2 = rim(i + 0.72, 27 + 17 * k * out);
    ctx.beginPath();
    cut(ctx, [a, m, m2, b], 1.8, i + 3, 9);
    ink(ctx, mix(mix(th.slab, BONE, 0.3), INK, i % 2 ? 0.12 : 0.3), 0.4);
  }
  ctx.restore();
});

// --- it, about the place ----------------------------------------------------------------------------------------------

for (const kind of ["mover", "taken", "opener"])
  draws<Mover | Taken | Opener>(kind, ({ him }, { ctx, th, time }) => {
    if (!him.gone) glove(ctx, him, time, th);
  });

/** Each finger of it from the thumb: from where on the palm, to where. */
const SHADOW: readonly (readonly [number, number, number, number])[] = [
  [-60, 40, -190, -40],
  [-78, -60, -112, -282],
  [-26, -70, -36, -330],
  [28, -70, 42, -312],
  [78, -60, 112, -246],
];

/** All of it in the one stroke, so that it is no darker where one thing goes over another. It is a long way off, and soft at the edge. */
draws<Shade>("shade", (s, { ctx, th }) => {
  if (!s.u) return;
  const { x0, y0 } = s.bounds();
  const u = s.way > 0 ? s.u : 1 - s.u;
  ctx.save();
  ctx.translate(x0 - 420 + 1840 * u, y0 + 720 - 380 * Math.sin(s.u * Math.PI));
  ctx.rotate(s.way * (0.5 - 0.35 * Math.sin(s.u * Math.PI)));
  ctx.scale(1.5, 1.5);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = css(mix(th.wall, INK, 0.6), 0.2);
  for (const more of [0, 22]) {
    ctx.beginPath();
    for (const [x, y, x2, y2] of SHADOW) {
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
    }
    // The palm, and the wrist.
    for (const y of [-40, 0, 40, 80]) {
      ctx.moveTo(-74, y);
      ctx.lineTo(74, y);
    }
    for (const d of [-1, 1]) {
      ctx.moveTo(d * 30, 90);
      ctx.lineTo(d * 40, 420);
    }
    ctx.lineWidth = 58 + more;
    ctx.stroke();
  }
  ctx.restore();
});
