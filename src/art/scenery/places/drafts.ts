/** The rest of the drawing board: what is kept on it, what is kept in it, a drawing rolled up, and one that is finished. */

import { halo } from "@/art/paper/halo";
import { blob, box, cut } from "@/art/paper/edges";
import type { Ctx, Pt } from "@/art/paper/pen";
import { plain, pool, printed } from "@/art/scenery/cutouts/backing";
import { ALONG, card, gougeMarks, inside } from "@/art/scenery/cutouts/card";
import { dimension, pencil, pencilStick, protractor, ruled, setSquare } from "@/art/scenery/cutouts/drafting";
import { TAU } from "@/engine/math";
import { wander } from "@/engine/noise";
import { BONE, css, mix, type RGB } from "@/game/palette";
import { SIZE } from "@/game/tuning";
import { drafted, squared } from "./drawingBoard";

/** Along the far edge of the board, against the light: every pencil there is, on its end, like a town. */
export const pencils = drafted({
  light: { at: [760, -420], shafts: [[1.86, 0.05], [2.02, 0.035], [1.7, 0.03]], strength: 0.9 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.wall, 0.34));
    const sun: Pt = [640, 470];
    pool(q, r, sun, [560, 150], 5, mix(th.field, th.haze, 0.1), mix(th.haze, BONE, 0.34), 0.9);
    halo(q, ...sun, 420, mix(th.haze, BONE, 0.7), 0.55);
    // Three rows of them. The farthest are hardly there.
    for (const [row, [n, w, high, foot]] of ([[10, 62, 380, 1000], [8, 84, 330, 1010], [6, 116, 260, 1030]] as const).entries()) // prettier-ignore
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const x = u * 1080 - 40 + wander(i * 3.1 + row * 9) * 22;
        // Lower in the middle, where the light is.
        const tall = high + Math.abs(u - 0.6) * 330 + (hashed(i + row * 13) - 0.5) * 190;
        const body = mix(mix(th.haze, th.field, 0.5), th.wall, row * 0.34);
        const own = { ...c, body, lit: mix(body, th.haze, 0.6), dim: mix(body, th.wall, 0.5), tint: mix(body, th.haze, 0.5) };
        // On its end, so it is drawn standing on its point and turned over.
        q.save();
        q.translate(x, foot - tall);
        q.rotate(Math.PI + (hashed(i * 5 + row) - 0.5) * 0.1);
        pencilStick(q, r, own, 0, 0, w, tall + 60, 0, mix(body, i % 3 ? th.haze : th.wall, 0.6));
        q.restore();
      }
    // What they are standing in: the long brass lip of the board.
    const lip = () => cut(q, box(-20, 930, 1040, 90), 1.4, 4);
    card(q, lip, mix(th.field, th.wall, 0.5), 16);
    inside(q, lip, () => gougeMarks(q, r, [0, 930, SIZE, 80], 60, th.haze, 0.3, ALONG, 90, 2.4));
    printed(q, 0.26, 0.07);
  },
  mid(q, c, r) {
    protractor(q, r, { ...c, body: mix(c.body, c.lit, 0.12) }, 996, 300, 170, -TAU / 4);
  },
});

const hashed = (n: number): number => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** The drawer that the set squares are kept in: one on another, with the light coming through all of them. */
export const drawer = drafted({
  light: { at: [180, -600], shafts: [[1.28, 0.06], [1.42, 0.03]], strength: 0.9 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.haze, 0.12));
    pool(q, r, [440, 520], [640, 230], 4, mix(th.field, th.haze, 0.2), mix(th.haze, BONE, 0.22), 0.92);
    const pale: RGB = mix(th.haze, BONE, 0.25);
    for (const [x, y, w, h, a, alpha] of [
      [930, 1010, -900, -860, 0.05, 0.42],
      [80, 60, 700, 640, 0.1, 0.36],
      [150, 960, 520, -800, -0.12, 0.42],
      [900, 90, -440, 700, 0.16, 0.5],
    ] as const) {
      q.save();
      q.globalAlpha = alpha;
      setSquare(q, r, { ...c, body: mix(th.field, th.haze, 0.55), lit: pale }, x, y, w, h, a, 20);
      q.restore();
    }
    // Something that rolled to the back of it, and has never been missed.
    q.save();
    q.globalAlpha = 0.6;
    protractor(q, r, { ...c, body: mix(th.field, th.haze, 0.4), lit: pale }, 520, 640, 170, -0.3);
    q.restore();
    printed(q, 0.26, 0.07);
  },
  mid(q, c, r) {
    pencilStick(q, r, c, 930, 780, 54, 560, 0.06, mix(c.th.haze, BONE, 0.3));
    setSquare(q, r, { ...c, body: mix(c.body, c.lit, 0.1) }, -30, 420, 170, 330, 0, 16);
  },
});

/** How far in the light is, round a drawing that somebody rolled up. */
const DEEP: Pt = [540, 330];

/** Inside a roll of it. The sheet goes round and round you, and there is a way out at the far end of that. */
export const roll = drafted({
  light: { at: [560, -700], shafts: [[1.52, 0.05], [1.66, 0.03], [1.4, 0.03]], strength: 1.4 }, // prettier-ignore
  sky(q, c) {
    const { th } = c;
    plain(q, mix(th.field, th.wall, 0.4));
    const turns = 6;
    for (let i = 0; i < turns; i++) {
      const u = i / (turns - 1);
      const R = 780 * (1 - u) ** 1.25 + 124;
      const [x, y] = [500 + (DEEP[0] - 500) * u, 520 + (DEEP[1] - 520) * u];
      const tone = mix(mix(th.field, th.wall, 0.34), mix(th.haze, BONE, 0.3), u ** 1.5);
      const round = () => blob(q, x, y, R, R * 0.012, i + 4, 0.97);
      card(q, round, tone, 24, 0.24);
      inside(q, round, () => {
        // What was drawn on it runs away down the inside.
        q.strokeStyle = css(mix(tone, th.haze, 0.6), 0.4);
        q.lineWidth = 1.8;
        q.beginPath();
        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * TAU + i * 0.05;
          q.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
          q.lineTo(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5);
        }
        for (const k of [0.93, 0.86, 0.79]) {
          q.moveTo(x + R * k, y);
          q.arc(x, y, R * k, 0, TAU);
        }
        q.stroke();
      });
      // Where it begins again there is the edge of the paper, and that catches the light.
      const a0 = i * 2.1 + 0.6;
      q.strokeStyle = css(mix(tone, BONE, 0.5), 0.8);
      q.lineWidth = 5 - u * 2;
      q.beginPath();
      q.arc(x, y, R * 0.992, a0, a0 + 2.6);
      q.stroke();
    }
    halo(q, ...DEEP, 300, BONE, 0.55);
    const hole = () => blob(q, ...DEEP, 92, 2, 9);
    card(q, hole, mix(th.haze, BONE, 0.8), 0, 0.12);
    printed(q, 0.26, 0.07);
  },
  // It is only a sheet, however far round it goes, and there is nothing else in here.
  far: (q, c) => {
    q.save();
    q.globalAlpha = 0.45;
    squared(q, c);
    q.restore();
  },
});

/** The middle of the one that is finished. */
const ROSE: Pt = [520, 440];

/** Petals, cut out and laid one over another: so many of them, so long, and that far round. */
function petals(q: Ctx, n: number, long: number, wide: number, turn: number, tone: RGB, lift: number): void {
  for (let i = 0; i < n; i++) {
    q.save();
    q.translate(...ROSE);
    q.rotate(turn + (i / n) * TAU);
    const petal = () => {
      q.moveTo(0, 0);
      q.quadraticCurveTo(long * 0.42, -wide, long, 0);
      q.quadraticCurveTo(long * 0.42, wide, 0, 0);
      q.closePath();
    };
    card(q, petal, mix(tone, BONE, 0.05 * (i % 2)), lift, 0.24);
    // Folded down the middle of it.
    inside(q, petal, () => {
      q.fillStyle = "rgb(0 0 0 / 0.13)";
      q.fillRect(0, 0, long, wide);
    });
    q.restore();
  }
}

/** The one that she finished: a flower, set out with nothing but a pair of compasses, and hung up with a light behind it. */
export const rose = drafted({
  light: { at: [ROSE[0], -640], shafts: [[1.57, 0.05], [1.36, 0.03], [1.78, 0.03]], strength: 1 }, // prettier-ignore
  sky(q, c, r) {
    const { th } = c;
    plain(q, mix(th.field, th.wall, 0.6));
    halo(q, ...ROSE, 660, mix(th.haze, BONE, 0.2), 0.5);
    pool(q, r, ROSE, [470, 400], 2, mix(th.field, th.haze, 0.16), mix(th.field, th.haze, 0.3), 1);
    petals(q, 12, 400, 88, 0, mix(th.field, th.haze, 0.42), 12);
    petals(q, 12, 306, 74, TAU / 24, mix(th.field, th.haze, 0.72), 11);
    petals(q, 6, 214, 78, 0, mix(th.haze, BONE, 0.22), 10);
    petals(q, 6, 132, 52, TAU / 12, mix(th.haze, BONE, 0.5), 8);
    card(q, () => blob(q, ...ROSE, 34, 1, 3), mix(th.haze, BONE, 0.75), 6);
    // All the working, still there round the outside of it.
    pencil(q, c, 0.2, 1.8, () => {
      for (const R of [430, 452]) {
        q.moveTo(ROSE[0] + R, ROSE[1]);
        q.arc(...ROSE, R, 0, TAU);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const at = (k: number): Pt => [ROSE[0] + Math.cos(a) * k, ROSE[1] + Math.sin(a) * k];
        ruled(q, at(410), at(484), 6);
      }
    });
    q.save();
    q.globalAlpha = 0.5;
    dimension(q, c, [ROSE[0] - 400, 944], [ROSE[0] + 400, 944], 5);
    q.restore();
    printed(q, 0.26, 0.07);
  },
  mid(q, c, r) {
    pencilStick(q, r, c, 66, 760, 50, 480, -0.07, mix(c.th.haze, BONE, 0.3));
    setSquare(q, r, { ...c, body: mix(c.body, c.lit, 0.1) }, 1030, 900, -190, -380, 0, 16);
  },
});
