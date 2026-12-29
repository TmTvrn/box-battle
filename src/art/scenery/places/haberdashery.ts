/** The rest of the workbasket: what somebody was in the middle of making, a hill of pins, the inside of a long bag, and the table. */

import { halo } from "@/art/paper/halo";
import { blob, box, cut, gouge } from "@/art/paper/edges";
import type { Ctx, Pt } from "@/art/paper/pen";
import { plain, pool, printed } from "@/art/scenery/cutouts/backing";
import { DOWN, card, gougeMarks, inside } from "@/art/scenery/cutouts/card";
import { bobbin, button, hank, needle, pinCushion, pocket } from "@/art/scenery/cutouts/sewing";
import { NET } from "@/art/scenery/cutouts/signs";
import { bothSides, comingRound, down } from "@/art/scenery/cutouts/sides";
import { BLACK } from "@/art/scenery/tones";
import { BONE, css, mix, type RGB } from "@/game/palette";
import { SIZE } from "@/game/tuning";
import { line, lined } from "./workbasket";

/** Sewn: a dark line with a pale one in it, and gaps. */
function stitches(q: Ctx, color: RGB, wide: number, dash: readonly number[], trace: () => void, alpha = 0.9): void {
  q.lineCap = "round";
  q.setLineDash([...dash]);
  for (const [d, tone, w] of [
    [1.6, mix(color, BLACK, 0.7), wide * 1.3],
    [0, color, wide],
  ] as const) {
    q.save();
    q.translate(d, d * 1.4);
    q.strokeStyle = css(tone, alpha);
    q.lineWidth = w;
    q.beginPath();
    trace();
    q.stroke();
    q.restore();
  }
  q.setLineDash([]);
}

/** The weave of something, held up to the light. */
function weave(q: Ctx, color: RGB, alpha: number, gap: number): void {
  q.fillStyle = css(color, alpha);
  for (let i = -20; i < SIZE + 20; i += gap) {
    q.fillRect(i, -20, gap * 0.34, SIZE + 40);
    q.fillRect(-20, i + gap / 2, SIZE + 40, gap * 0.28);
  }
}

/** The middle of the hoop, and how big it is. */
const HOOP: Pt = [560, 420];
const ROUND = 318;

/** A box, as you would draw it if you had only a needle: the lid up, and a light in it. */
function sampler(q: Ctx, dark: RGB, warm: RGB): void {
  const at = (u: number, v: number): Pt => [HOOP[0] + u * 128 - 14, HOOP[1] + v * 128 + 50];
  const run = (...pts: Pt[]) => {
    for (const [i, p] of pts.entries()) if (i) q.lineTo(...p); else q.moveTo(...p); // prettier-ignore
  };
  // What was done first is filled in: rows and rows of crosses.
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      if (i + j * 0.6 > 9.4) continue;
      const [x, y] = at(-0.92 + i * 0.255 - (j % 2) * 0.02, 0.12 + j * 0.13 + i * 0.012);
      q.strokeStyle = css(j < 2 ? warm : mix(dark, warm, 0.16), 0.75);
      q.lineWidth = 3.4;
      q.beginPath();
      q.moveTo(x - 9, y - 6);
      q.lineTo(x + 9, y + 6);
      q.moveTo(x + 9, y - 6);
      q.lineTo(x - 9, y + 6);
      q.stroke();
    }
  stitches(q, dark, 5.4, [15, 7], () => {
    run(at(-1.05, 0), at(1.05, 0.06), at(1.02, 1.12), at(-1.02, 1.1), at(-1.05, 0));
    run(at(-1.05, 0), at(-1.6, -0.5), at(-0.6, -0.62), at(-0.3, 0.02));
    run(at(1.05, 0.06), at(1.5, -0.46));
  });
  // The light in it, in the other thread. There was more of this to come.
  stitches(q, warm, 4.2, [13, 9], () => {
    for (const [u, long] of [[-0.42, 0.7], [-0.12, 1.04], [0.2, 0.86], [0.52, 0.52]] as const) // prettier-ignore
      run(at(u * 0.8, -0.16), at(u * 1.7, -0.16 - long));
  });
}

/** Weights. Something somebody was sewing, and put down; it is in its hoop, and the light is on the other side of it. */
export const hoop = lined({
  light: { at: [HOOP[0] - 160, -800], shafts: [[1.5, 0.05], [1.38, 0.03]], strength: 1.1 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.wall, 0.3));
    halo(q, ...HOOP, 620, mix(th.haze, BONE, 0.2), 0.42);
    // What didn't go in the hoop hangs down from it in folds.
    const cloth = mix(th.field, th.haze, 0.24);
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      const [x0, x1] = [HOOP[0] - 300 + u * 600, HOOP[0] - 560 + u * 1090];
      const fold = () => {
        q.moveTo(x0 - 30, HOOP[1] + 60);
        q.quadraticCurveTo(x0 - 40, 800, x1 - 58, 1030);
        q.lineTo(x1 + 50, 1030);
        q.quadraticCurveTo(x0 + 46, 800, x0 + 34, HOOP[1] + 60);
        q.closePath();
      };
      const tone = mix(cloth, i % 2 ? th.wall : th.haze, i % 2 ? 0.26 : 0.03 + 0.1 * Math.sin(u * Math.PI));
      card(q, fold, tone, 12, 0.24);
    }
    const drum = () => blob(q, ...HOOP, ROUND, 2, 6);
    const lit = mix(th.haze, th.field, 0.5);
    card(q, drum, lit, 0, 0.2);
    inside(q, drum, () => {
      pool(q, r, [HOOP[0] + 30, HOOP[1] - 40], [ROUND, 120], 4, mix(th.haze, th.field, 0.5), mix(th.haze, th.field, 0.02), 1);
      weave(q, mix(th.haze, th.wall, 0.5), 0.2, 9);
      sampler(q, mix(th.field, th.wall, 0.2), mix(th.tint, th.field, 0.12));
    });
    // Two rings of wood, one inside the other, and the screw that holds them shut.
    const wood = mix(th.tint, th.wall, 0.4);
    for (const [R, wide, tone] of [
      [ROUND + 24, 28, wood],
      [ROUND - 2, 20, mix(wood, th.wall, 0.34)],
    ] as const) {
      const ring = () => {
        blob(q, ...HOOP, R, 2.4, 3);
        blob(q, ...HOOP, R - wide, 2, 8);
      };
      card(q, ring, tone, 16);
      inside(q, ring, () => {
        const round = (x: number, y: number) => Math.atan2(y - HOOP[1], x - HOOP[0]) + Math.PI / 2;
        gougeMarks(q, r, [HOOP[0] - R, HOOP[1] - R, R * 2, R * 2], 420, mix(tone, BONE, 0.34), 0.4, round, 60, 2.4);
      });
    }
    const [sx, sy] = [HOOP[0] + 28, HOOP[1] - ROUND - 34];
    card(q, () => cut(q, box(sx - 44, sy - 16, 88, 32), 1.2, 4), mix(wood, th.haze, 0.3), 8);
    card(q, () => cut(q, box(sx + 40, sy - 27, 22, 54), 1, 7), mix(th.haze, th.wall, 0.3), 8);
    printed(q, 0.3, 0.05);
  },
  far(q, c, r) {
    // The thread it was being done in, a long way down from the needle.
    line(q, c, 236, 760, -240);
    button(q, r, c, 236, 700, 26, 0.3, 0.9, 2, mix(c.body, c.lit, 0.2));
  },
  mid(q, c) {
    for (const [x, y, w, h, k] of [
      [70, 120, 118, 300, 0.5],
      [936, 560, 130, 330, 0.34],
    ] as const) {
      line(q, c, x, y, -200);
      hank(q, c, x, y, w, h, mix(c.body, k > 0.4 ? c.tint : c.lit, k));
    }
  },
  near(q, c) {
    // A measure, gone over the edge on both sides.
    bothSides(q, (way) => {
      const k = way > 0 ? 2 : 9;
      const strip = () => down(q, way, (u) => 74 + comingRound(u, 3, k) * 12);
      card(q, strip, mix(c.body, c.lit, 0.3), 14);
      inside(q, strip, () => {
        q.fillStyle = css(mix(c.body, c.lit, 1.5), 0.7);
        for (let i = 0; i < 50; i++) {
          const t = i % 5 ? 14 : 30;
          q.fillRect(way > 0 ? 88 - t : SIZE - 88, i * 20, t, 3);
        }
      });
    });
  },
});

/** Pins, and what they go in: as big as a hill, with a button come up over it. */
export const hill = lined({
  light: { at: [980, -500], shafts: [[1.98, 0.05], [2.12, 0.03], [1.84, 0.04]], strength: 1.2 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.haze, 0.1));
    const moon: Pt = [742, 236];
    pool(q, r, moon, [470, 170], 4, mix(th.field, th.haze, 0.22), mix(th.haze, BONE, 0.12), 0.94);
    halo(q, ...moon, 380, mix(th.haze, BONE, 0.7), 0.7);
    button(q, r, { ...c, lit: BONE }, ...moon, 112, 0.3, 0.96, 4, mix(th.haze, BONE, 0.6));
    // One hill behind another. The far one is only its own edge, with the light coming over it.
    const cloth = mix(th.tint, th.field, 0.62);
    const own = { ...c, lit: mix(th.haze, th.tint, 0.5) };
    pinCushion(q, r, own, 900, 1120, 420, mix(cloth, th.haze, 0.3));
    pinCushion(q, r, own, 300, 1240, 640, mix(cloth, th.wall, 0.16));
    // And whole woods of pins, down the side of the near one.
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      const [x, y] = [470 + u * 470, 668 + u ** 1.6 * 300 + (i % 3) * 26];
      const [long, a] = [150 + ((i * 53) % 110), 0.12 + u * 0.6 + ((i * 7) % 5) * 0.04 - 0.08];
      const [px, py] = [x + Math.sin(a) * long, y - Math.cos(a) * long];
      q.strokeStyle = css(mix(th.wall, th.haze, 0.3));
      q.lineWidth = 6;
      q.beginPath();
      q.moveTo(x, y);
      q.lineTo(px, py);
      q.stroke();
      card(q, () => blob(q, px, py, 17 + (i % 3) * 4, 1, i), mix(i % 2 ? th.tint : th.haze, th.wall, 0.24 + (i % 3) * 0.1), 7);
    }
    printed(q, 0.3, 0.05);
  },
  far(q, c) {
    line(q, c, 870, 940, -60);
  },
  mid(q, c, r) {
    // Buttons that nobody has got a coat for, threaded up by the dozen, down one side; and a pocket with a needle in it.
    line(q, c, 78, 1000, 0);
    for (let i = 0; i < 12; i++)
      button(
        q,
        r,
        c,
        78 + ((i * 37) % 23) - 11,
        42 + i * 83.3,
        60 + ((i * 31) % 26),
        0.2 * i,
        0.52,
        i % 3 ? 4 : 2,
        mix(c.body, i % 4 ? c.lit : c.tint, 0.2 + (i % 3) * 0.16)
      );
    needle(q, { ...c, body: mix(c.body, c.th.haze, 0.55), lit: c.th.haze }, 900, 380, 300, 1.42);
    pocket(q, r, c, -1, 560, 190, 260, mix(c.body, c.lit, 0.22));
  },
});

/** How many widths of cloth there are to it, and where they are all going. */
const GORES = 11;
const TOP: Pt = [500, -190];

/** A long bag, from inside it. All the seams go up to where it is open. */
export const bag = lined({
  light: { at: [500, -900], shafts: [[1.57, 0.06], [1.45, 0.03], [1.7, 0.035]], strength: 1.5 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, th.field);
    for (let i = 0; i < GORES; i++) {
      const [a0, a1] = [0, 1].map((k) => Math.PI * (0.02 + ((i + k) / GORES) * 0.96));
      const out = (a: number): Pt => [TOP[0] + Math.cos(a) * 1900, TOP[1] + Math.sin(a) * 1900];
      const gore = () => {
        q.moveTo(...TOP);
        q.lineTo(...out(a0 - 0.01));
        q.lineTo(...out(a1 + 0.01));
        q.closePath();
      };
      const tone = mix(mix(th.field, th.wall, 0.34), th.haze, i % 2 ? 0.08 : 0.26);
      card(q, gore, tone, 8, 0.2);
      inside(q, gore, () => {
        const m = (a0 + a1) / 2;
        gougeMarks(q, r, [0, 0, SIZE, SIZE], 90, mix(tone, th.haze, 0.6), 0.32, () => m, 90, 2.6);
      });
      // Turned in, and gone down on both sides.
      for (const d of [-0.012, 0.012])
        stitches(q, mix(th.haze, th.field, 0.3), 2.6, [13, 10], () => { q.moveTo(...TOP); q.lineTo(...out(a0 + d)); }, 0.6); // prettier-ignore
    }
    // Lighter the nearer it gets to the top of it.
    halo(q, 500, -60, 700, mix(th.haze, BONE, 0.5), 0.75);
    halo(q, 500, -60, 330, BONE, 0.6);
    // A tape round the inside of it, with the name of whoever it belonged to picked off.
    for (const [R, wide, tone] of [
      [830, 62, mix(th.field, th.wall, 0.3)],
      [560, 44, mix(th.field, th.haze, 0.42)],
    ] as const) {
      const band = () => {
        q.arc(...TOP, R + wide / 2, 0, Math.PI);
        q.arc(...TOP, R - wide / 2, Math.PI, 0, true);
        q.closePath();
      };
      card(q, band, tone, 10);
      for (const d of [-1, 1])
        stitches(q, mix(tone, th.haze, 0.6), 2.4, [10, 8], () => q.arc(...TOP, R + d * (wide / 2 - 8), 0.1, Math.PI - 0.1), 0.7);
    }
    printed(q, 0.3, 0.05);
  },
  mid(q, c, r) {
    bobbin(q, c, 60, 420, 170, 300, mix(c.body, c.tint, 0.5));
    pocket(q, r, c, 1, 360, 176, 190, mix(c.body, c.lit, 0.24));
    line(q, c, 948, 640, 0);
    button(q, r, c, 948, 690, 74, -0.2, 0.9, 4, mix(c.body, c.lit, 0.32));
  },
});

/** The table at the end of it, from above, with a pattern pinned out on it: everything on this has a line round it, to be cut along. */
export const pattern = lined({
  light: { at: [240, -900], shafts: [[1.34, 0.055], [1.46, 0.03]], strength: 1 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.wall, 0.42));
    pool(q, r, [520, 360], [620, 300], 3, mix(th.field, th.wall, 0.1), mix(th.field, th.haze, 0.3), 0.8);
    const sheet = (trace: () => void, tone: RGB, more: () => void) => {
      card(q, trace, tone, 13, 0.24);
      inside(q, trace, more);
    };
    /** One large sheet of it, that has been folded in eight for years. */
    const all = () => cut(q, [[150, 92], [520, 70], [886, 104], [868, 420], [900, 716], [520, 740], [132, 706], [166, 400]], 3, 5); // prettier-ignore
    sheet(all, mix(th.haze, th.field, 0.52), () => {
      const tone = mix(th.haze, th.field, 0.52);
      const ink = mix(th.wall, th.field, 0.3);
      for (const [x, y, w, h] of [
        [336, 0, 3, SIZE],
        [520, 0, 3, SIZE],
        [704, 0, 3, SIZE],
        [0, 404, SIZE, 3],
      ] as const) {
        // prettier-ignore
        q.fillStyle = css(mix(tone, BLACK, 0.4), 0.3);
        q.fillRect(x, y, w, h);
        q.fillStyle = css(mix(tone, BONE, 0.5), 0.3);
        q.fillRect(x + (w > h ? 0 : 3), y + (w > h ? 3 : 0), w, h);
      }
      // What it is a pattern of: six sides, all in one piece. The line to cut along, and inside that the ones to fold along.
      const s = 150;
      const at = ([u, v]: readonly [number, number]): Pt => [520 + (v - 2) * s, 404 - u * s];
      q.strokeStyle = css(ink, 0.66);
      q.lineWidth = 4;
      q.beginPath();
      for (const p of NET) q.lineTo(...at(p));
      q.closePath();
      q.stroke();
      q.lineWidth = 2.6;
      q.setLineDash([15, 10]);
      q.beginPath();
      for (const v of [1, 2, 3]) {
        q.moveTo(...at([-0.5, v]));
        q.lineTo(...at([0.5, v]));
      }
      for (const [u, v] of [
        [-0.5, 1],
        [0.5, 2],
      ] as const) {
        // prettier-ignore
        q.moveTo(...at([u, v]));
        q.lineTo(...at([u, v + 1]));
      }
      q.stroke();
      q.setLineDash([]);
      // Notches, so that you know which goes with which.
      q.fillStyle = css(ink, 0.7);
      q.beginPath();
      for (const [u, v] of [
        [-0.5, 0.5],
        [0.5, 0.5],
        [-0.5, 3.5],
        [0.5, 3.5],
      ] as const) {
        // prettier-ignore
        const [x, y] = at([u, v]);
        q.moveTo(x - 9, y);
        q.lineTo(x + 9, y);
        q.lineTo(x, y + (u < 0 ? 15 : -15));
      }
      q.fill();
      gougeMarks(q, r, [0, 0, SIZE, SIZE], 70, BONE, 0.12, DOWN, 90, 3);
    });
    // Pinned at the corners.
    for (const [x, y, a] of [
      [168, 196, 0.6],
      [446, 660, -0.5],
      [586, 150, 0.8],
      [846, 640, -0.7],
      [214, 672, 0.2],
      [838, 176, 0.3],
    ] as const) {
      // prettier-ignore
      needle(q, { ...c, body: mix(th.haze, th.wall, 0.2), lit: BONE }, x, y, 74, a + 1.2);
      card(q, () => blob(q, x, y, 9, 0.6, x), mix(th.tint, th.haze, 0.3), 5);
    }
    // And a flat piece of chalk, worn down at one corner.
    const chalk = () => cut(q, [[700, 800], [790, 772], [826, 836], [748, 876], [704, 850]], 2, 8); // prettier-ignore
    card(q, chalk, mix(th.haze, BONE, 0.3), 12);
    q.fillStyle = css(mix(th.haze, BONE, 0.4), 0.5);
    q.beginPath();
    gouge(q, 270, 846, -0.06, 390, 7, 14);
    q.fill();
    printed(q, 0.3, 0.05);
  },
  mid(q, c, r) {
    bobbin(q, c, 78, 790, 172, 300, mix(c.body, c.tint, 0.55));
    pinCushion(q, r, c, 944, 850, 150, mix(c.body, c.tint, 0.5));
  },
});
