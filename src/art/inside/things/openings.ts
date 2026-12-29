import { halo } from "@/art/paper/halo";
import { cut, gouge } from "@/art/paper/edges";
import { ink } from "@/art/paper/ink";
import type { Ctx } from "@/art/paper/pen";
import { card, gougeMarks, inside } from "@/art/scenery/cutouts/card";
import { dimension, pencil, protractor, ruled, setSquare } from "@/art/scenery/cutouts/drafting";
import { bobbin, button, hank, needle } from "@/art/scenery/cutouts/sewing";
import { boxNet } from "@/art/scenery/cutouts/signs";
import type { Rand, Tones } from "@/art/scenery/place";
import { tones } from "@/art/scenery/tones";
import { faced } from "@/art/world/faced";
import { TAU } from "@/engine/math";
import { wander } from "@/engine/noise";
import type { Kept, Lost } from "@/game/inside/things/kept";
import type { Opening } from "@/game/inside/things/opening";
import { BONE, css, mix, type Theme } from "@/game/palette";
import { baked } from "./baked";
import { tear } from "./corrugate";
import { draws } from "./draws";

/** Where cloth has come away from cloth, and paper from paper; and what there is to see there. */

/** A seam that has gone. The edge of it is frayed, and there is a good deal of the lining to see before there is a hole. */
draws<Opening>("unpicked", (it, { ctx, th, side }) => {
  const { x, y, w, h } = it;
  ctx.save();
  if (side === "back") ctx.globalAlpha = 0.86;
  baked(ctx, it, th, [x - 2, y - 2, w + 4, h + 16], (q, r) => {
    q.translate(-x + 2, -y + 2);
    const seed = (x * 0.013 + y * 0.007) % 50;
    const cloth = th.slab;
    const lining = mix(th.tint, th.wall, 0.42);
    const all = new Path2D();
    all.rect(x - 2, y - 2, w + 4, h + 16);
    const [hole, edge] = [tear(it, 2, 4, seed), tear(it, 22, 7, seed + 1)];
    const ring = (inner: Path2D, outer: Path2D, fill: string) => {
      const it = new Path2D(outer);
      it.addPath(inner);
      q.save();
      q.shadowColor = "rgb(0 0 0 / 0.42)";
      [q.shadowBlur, q.shadowOffsetX, q.shadowOffsetY] = [20, 6, 11];
      q.fillStyle = fill;
      q.fill(it, "evenodd");
      q.restore();
      return it;
    };
    const under = ring(hole, all, css(lining));
    // Ticking: that is what linings are.
    q.save();
    q.clip(under, "evenodd");
    q.fillStyle = css(mix(lining, th.wall, 0.5), 0.8);
    for (let i = Math.floor(x / 14) * 14; i < x + w; i += 14) q.fillRect(i, y, 4, h + 14);
    q.restore();
    const over = ring(edge, all, css(cloth));
    q.save();
    q.clip(over, "evenodd");
    // The same cloth as there is all round it, so that nobody sees where the one stops.
    q.beginPath();
    q.rect(x - 2, y - 2, w + 4, h + 16);
    ink(q, cloth, 0.46);
    faced(q, th, "cloth", x - 80, y - 100, w + 160, h + 200);
    q.restore();
    // What it was sewn with, still in some of the holes; and the ends of the weave, which have begun to come out.
    q.lineCap = "round";
    const n = Math.round((w + h) / 13);
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.6) / n) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [u, v] = [Math.sign(c) * Math.abs(c) ** 0.42, Math.sign(s) * Math.abs(s) ** 0.42];
      const out = wander(seed + 1 + c * 3.1 + 40) * 24 + wander(seed * 2 + 2 + s * 5.3 + c * 2 + 90) * 18 - 10;
      const [px, py] = [x + w / 2 + u * (w / 2 + out), y + h / 2 + v * (h / 2 + out)];
      const long = 7 + r() * 15;
      const way = Math.atan2(-v * h, -u * w) + (r() - 0.5) * 0.9;
      q.strokeStyle = css(mix(cloth, BONE, 0.2 + r() * 0.34), 0.9);
      q.lineWidth = 1.7;
      q.beginPath();
      q.moveTo(px, py);
      q.quadraticCurveTo(
        px + Math.cos(way) * long * 0.6,
        py + Math.sin(way) * long * 0.6,
        px + Math.cos(way) * long,
        py + Math.sin(way) * long + 4
      );
      q.stroke();
    }
  });
  ctx.restore();
});

/** A sheet that has come away from the board. There is another drawing under it, that was given up: older, and gone pale. */
draws<Opening>("peeled", (it, { ctx, th, side }) => {
  const { x, y, w, h } = it;
  const pad = 40;
  ctx.save();
  if (side === "back") ctx.globalAlpha = 0.7;
  baked(ctx, it, th, [x - pad, y - pad, w + pad * 2, h + pad * 2], (q, r) => {
    q.translate(-x + pad, -y + pad);
    const seed = (x * 0.011 + y * 0.017) % 50;
    const [hole, edge] = [tear(it, 4, 7, seed), tear(it, 21, 10, seed + 2)];
    const old = mix(mix(th.haze, th.tint, 0.34), th.field, 0.44);
    // How thick the paper is, where it tore: only the very edge of it is white, and it isn't as white as anything to stand on.
    q.save();
    q.shadowColor = "rgb(0 0 0 / 0.3)";
    q.shadowBlur = 16;
    q.fillStyle = css(mix(th.field, th.haze, 0.62));
    q.fill(edge);
    q.restore();
    q.fillStyle = css(old);
    q.fill(hole);
    q.save();
    q.clip(hole);
    halo(q, x + w * 0.4, y + h * 0.4, Math.max(w, h) * 0.6, mix(old, BONE, 0.5), 0.5);
    const faded = mix(th.wall, th.field, 0.7);
    q.strokeStyle = css(faded, 0.16);
    q.lineWidth = 1.4;
    q.beginPath();
    for (let i = 0; i < w + h; i += 34) {
      q.moveTo(x + i, y - 20);
      q.lineTo(x + i - (h + 40) * 0.2, y + h + 20);
      q.moveTo(x - 20, y + i);
      q.lineTo(x + w + 20, y + i + w * 0.2);
    }
    q.stroke();
    gougeMarks(q, r, [x, y, w, h], (w * h) / 9000, BONE, 0.2, () => 0.4, 60, 2);
    // Its shadow, on that.
    q.lineWidth = 18;
    q.strokeStyle = "rgb(0 0 0 / 0.24)";
    q.translate(6, 9);
    q.stroke(hole);
    q.restore();
    // And the corner of it, turned over, and hanging down.
    const [cx, cy, s] = [x + w * 0.84, y + h * 0.06, Math.min(w, h) * 0.42];
    const curl = () => {
      q.moveTo(cx - s, cy - 8);
      q.quadraticCurveTo(cx - s * 0.2, cy + s * 0.16, cx + s * 0.36, cy + s * 0.9);
      q.quadraticCurveTo(cx - s * 0.46, cy + s * 0.94, cx - s * 0.62, cy + s * 0.5);
      q.closePath();
    };
    card(q, curl, mix(th.field, th.haze, 0.46), 14);
    inside(q, curl, () => {
      q.fillStyle = css(mix(th.haze, BONE, 0.2), 0.4);
      q.beginPath();
      gouge(q, cx - s * 0.9, cy, 0.74, s * 1.5, 9, 12);
      q.fill();
    });
  });
  ctx.restore();
});

/** Each of them, about (0, 0), and `s` from there to the edge. */
const LOST: Record<Lost, (q: Ctx, r: Rand, c: Tones, s: number, th: Theme) => void> = {
  button: (q, r, c, s) => button(q, r, c, 0, 0, s, 0.3, 0.86, 4, mix(c.body, c.lit, 0.7)),
  stack(q, r, c, s) {
    for (let i = 0; i < 6; i++)
      button(
        q,
        r,
        c,
        wander(i * 3.7) * s * 0.16,
        s * 0.76 - i * s * 0.27,
        s * (0.72 - (i % 3) * 0.1),
        i,
        0.4,
        i % 2 ? 2 : 4,
        mix(c.body, i % 3 ? c.lit : c.tint, 0.34 + (i % 2) * 0.24)
      );
  },
  reels(q, _, c, s) {
    for (const [x, w, h, k] of [
      [-0.62, 0.6, 1.3, 0.5],
      [0.62, 0.66, 0.96, 0.34],
      [0.02, 0.74, 1.72, 0.7],
    ] as const)
      bobbin(q, c, x * s, s * 0.86, w * s, h * s, mix(c.body, k > 0.6 ? c.tint : c.lit, k));
  },
  hank(q, _, c, s) {
    for (const [x, k] of [
      [-0.5, 0.4],
      [0.46, 0.66],
    ] as const)
      hank(q, c, x * s, -s * 0.9, s * 0.62, s * 1.7, mix(c.body, k > 0.5 ? c.tint : c.lit, k));
  },
  pins(q, r, c, s) {
    for (const [i, a] of [-0.5, 0.24, 0.9, 1.6, 2.3].entries())
      needle(q, { ...c, lit: c.th.haze }, -Math.cos(a) * s * 0.8, -Math.sin(a) * s * 0.7, s * (1.3 + (i % 2) * 0.3), a + (r() - 0.5) * 0.3);
  },
  gears(q, _, c, s) {
    // Not cut out, because nobody has worked out what it is for. It is only drawn.
    const wheel = (x: number, y: number, R: number, n: number) => {
      pencil(q, c, 0.42, 2.2, () => {
        for (let i = 0; i <= n * 4; i++) {
          const a = (i / (n * 4)) * TAU;
          const k = i % 4 < 2 ? 1 : 0.86;
          const at = [x + Math.cos(a) * R * k, y + Math.sin(a) * R * k] as const;
          if (i) q.lineTo(...at);
          else q.moveTo(...at);
        }
        for (const k of [0.7, 0.2]) {
          q.moveTo(x + R * k, y);
          q.arc(x, y, R * k, 0, TAU);
        }
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + n;
          q.moveTo(x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2);
          q.lineTo(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7);
        }
      });
      pencil(q, c, 0.2, 1.4, () => {
        ruled(q, [x - R * 1.2, y], [x + R * 1.2, y], 0);
        ruled(q, [x, y - R * 1.2], [x, y + R * 1.2], 0);
      });
    };
    wheel(-s * 0.3, s * 0.12, s * 0.56, 16);
    wheel(s * 0.52, -s * 0.36, s * 0.38, 11);
    q.save();
    q.globalAlpha = 0.6;
    dimension(q, c, [-s * 0.86, s * 0.86], [s * 0.26, s * 0.86], 4);
    q.restore();
  },
  square: (q, r, c, s) => setSquare(q, r, { ...c, body: mix(c.body, c.lit, 0.2) }, -s * 0.7, s * 0.8, s * 1.1, -s * 1.7, 0, 16),
  curve(q, r, c, s) {
    protractor(q, r, { ...c, body: mix(c.body, c.lit, 0.24) }, 0, s * 0.4, s * 0.94, 0);
  },
  net: (q, _, c, s) => boxNet(q, { ...c, body: mix(c.body, c.lit, 0.16) }, 0, 0, s * 0.46, 0),
  plan(q, r, c, s) {
    // A sheet of something else, stuck up with tape.
    const sheet = () => cut(q, [[-s * 0.8, -s], [s * 0.78, -s * 0.94], [s * 0.84, s * 0.9], [-s * 0.76, s * 0.96]], 2, 4); // prettier-ignore
    const paper = mix(c.body, c.lit, 0.5);
    card(q, sheet, paper, 12, 0.24);
    inside(q, sheet, () => {
      q.fillStyle = "rgb(0 0 0 / 0.1)";
      q.fillRect(-s, -2, s * 2, 4);
      q.fillRect(-2, -s, 4, s * 2);
      gougeMarks(q, r, [-s, -s, s * 2, s * 2], 14, BONE, 0.16, () => 0.5, 50, 2);
    });
    const top = (u: number, v: number): [number, number] => [u * s * 0.4, v * s * 0.4];
    pencil(q, { ...c, lit: BONE, tint: BONE }, 0.42, 2.4, () => {
      // A box, a long way from being one yet.
      for (const [
        a,
        b,
      ] of [[[-1, -0.3], [0.4, 0.1]], [[0.4, 0.1], [1.2, -0.6]], [[1.2, -0.6], [-0.2, -1]], [[-0.2, -1], [-1, -0.3]], [[-1, -0.3], [-1, 1]], [[0.4, 0.1], [0.4, 1.4]], [[1.2, -0.6], [1.2, 0.7]], [[-1, 1], [0.4, 1.4]], [[0.4, 1.4], [1.2, 0.7]]] as const) // prettier-ignore
        ruled(q, top(...(a as [number, number])), top(...(b as [number, number])), 8);
    });
    for (const [x, y, a] of [
      [-0.78, -0.96, -0.7],
      [0.78, -0.9, 0.7],
    ] as const) {
      // prettier-ignore
      q.save();
      q.translate(x * s, y * s);
      q.rotate(a);
      card(q, () => cut(q, [[-28, -10], [28, -10], [28, 10], [-28, 10]], 1.4, 5), mix(paper, c.th.haze, 0.5), 3); // prettier-ignore
      q.restore();
    }
  },
};

draws<Kept>("kept", (k, { ctx, th, side }) => {
  const far = k.size * 1.4;
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.a);
  // It is at the back, and the air is in front of it.
  ctx.globalAlpha = side === "back" ? 0.62 : 0.88;
  baked(ctx, k, th, [-far, -far, far * 2, far * 2], (q, r) => {
    q.translate(far, far);
    const c = tones(th, "mid");
    LOST[k.what](q, r, { ...c, body: mix(c.body, th.haze, 0.12), lit: mix(c.lit, th.haze, 0.5) }, k.size, th);
  });
  ctx.restore();
});
