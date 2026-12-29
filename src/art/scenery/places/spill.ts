/**
 * The fourth face: ink in wet paper, more of it in every room. It begins as one drop off the end of a pen; then somebody has knocked
 * the bottle over; then the page is folded on it; and then you are at the bottom of all that there is. Black is only at the very
 * edges of the pictures, because the black that matters here is what you stand on.
 */

import { blob, cut, gouge } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import type { Ctx, Pt } from "@/art/paper/pen";
import { plain, pool, printed } from "@/art/scenery/cutouts/backing";
import { card, gougeMarks, inside } from "@/art/scenery/cutouts/card";
import { bloom, folded, pour, run, spatter } from "@/art/scenery/cutouts/inkblots";
import { MOUTH, dipPen, inkBottle } from "@/art/scenery/cutouts/inkpot";
import { bothSides, comingRound, down } from "@/art/scenery/cutouts/sides";
import { darkCorner } from "@/art/scenery/cutouts/weather";
import { blank, type Place, type Rand, type Tones } from "@/art/scenery/place";
import { BLACK } from "@/art/scenery/tones";
import { wander } from "@/engine/noise";
import { BONE, css, mix, type RGB } from "@/game/palette";
import { SIZE } from "@/game/tuning";

/** What isn't the same from one sheet to the next. */
interface Sheet {
  /** Where the light comes through the paper from. */
  light: Pt;
  strength?: number;
  /** How much has come in at the sides by now: 1 is as much as there can be with anybody still in the middle. */
  wet: number;
}

/** How far down the sides there is the most of it. */
const FULL = [0.06, 0.55] as const;
/** What is running down the sides: how far in, from where, how wide, and how far it has got. */
const RUNS = [
  [74, 80, 26, 330],
  [108, 70, 15, 210],
  [134, 62, 8, 90],
  [70, 566, 28, 350],
  [104, 562, 15, 240],
  [132, 554, 8, 110],
] as const;

/** A page, held up to the light, and what has soaked into the edges of it. What is on it is each one's own. */
const page = ({ light: [lx, ly], strength = 0.8, wet }: Sheet): Omit<Place, "sky"> => ({
  dial: null,
  facing: "wet",
  wrap: "xy",
  ways: { mid: "y", near: "y", front: "y", close: null },
  light: {
    at: [lx, ly - 1800],
    shafts: [
      [Math.PI / 2 - 0.07, 0.05],
      [Math.PI / 2 + 0.07, 0.05],
    ],
    strength,
  },
  deep: blank,
  far: blank,
  mid(q, c) {
    // It has come in at both sides, and is running down.
    const ink = mix(c.th.wall, c.th.field, 0.2);
    const soak = (u: number) => {
      // It has gathered where it is running from.
      const full = Math.max(...FULL.map((at) => Math.exp(-((((u - at + 1.5) % 1) - 0.5) ** 2) * 260)));
      const much = 58 + full * 84 + comingRound(u, 3, 3) * 14 + Math.abs(comingRound(u, 11, 8)) * 26 + Math.abs(comingRound(u, 31, 5)) * 11;
      return 34 + (much - 34) * wet;
    };
    bothSides(q, (way) => {
      const x = (d: number) => (way > 0 ? d : SIZE - d);
      pour(
        q,
        ink,
        () => down(q, way, soak, 3),
        ...RUNS.map(
          ([d, y, wide, long]) =>
            () =>
              run(q, x(34 + (d - 34) * wet), y, wide * (0.4 + 0.6 * wet), long * wet)
        )
      );
    });
  },
  near: blank,
  front(q, c) {
    // It has soaked in from both sides.
    q.fillStyle = css(c.body);
    bothSides(q, (way) => {
      q.beginPath();
      down(q, way, (u) => 38 + Math.abs(comingRound(u, 9, 2 + way)) * 22 * wet + Math.abs(comingRound(u, 31, 6 + way)) * 11, 3);
      q.fill();
    });
  },
  close(q, c) {
    darkCorner(q, c, 0, 0, 170, 230);
    darkCorner(q, c, 1000, 0, -170, 230);
  },
});

/** The paper, and the light on the far side of it. `u` is how clean it still is. */
function paper(q: Ctx, c: Tones, r: Rand, light: Pt, size: Pt, u: number, squash = 1): RGB {
  const { th } = c;
  const it = mix(th.field, th.haze, 0.34 + u * 0.4);
  plain(q, it);
  pool(q, r, light, size, 4, mix(it, th.haze, 0.5), mix(th.haze, BONE, 0.3 + u * 0.4), squash);
  return it;
}

/** One line of where a tide of it stopped, as far as the edges of the picture. `y` is how high, and it is all filled in under it. */
function tide(q: Ctx, y: number, high: number, seed: number, ink: RGB, edge: RGB): void {
  q.beginPath();
  q.moveTo(-20, SIZE + 20);
  for (let x = -20; x <= SIZE + 20; x += 6) {
    const u = x / SIZE;
    // Round on top, with a crease between one and the next, as everything here is.
    const lobes =
      0.4 * wander(seed + u * 3) +
      0.4 * Math.abs(Math.sin(u * 17 + seed + wander(seed + u * 5))) +
      0.14 * Math.abs(Math.sin(u * 61 + seed));
    q.lineTo(x, y - lobes * high);
  }
  q.lineTo(SIZE + 20, SIZE + 20);
  q.fillStyle = css(ink);
  q.fill();
  q.strokeStyle = css(edge, 0.75);
  q.lineWidth = 3;
  q.lineJoin = "round";
  q.stroke();
}

/** Where it lives: a clean page, folded down the middle and opened out again. There is nothing on it, because of who is about to be. */
const LAIR: Sheet = { light: [500, 420], wet: 1 };
const FOLD = 500;
export const spill: Place = {
  ...page(LAIR),
  sky(q, c, r) {
    const { th } = c;
    const it = paper(q, c, r, [500, 400], [640, 280], 0.3, 1.04);
    // It has crept in from the corners, the same amount from each.
    const ink = mix(th.field, th.haze, 0.18);
    folded(
      q,
      FOLD,
      () => {
        bloom(q, -30, 960, 330, 210, 14, it, ink, 4);
        bloom(q, 0, 30, 270, 150, 21, it, mix(ink, it, 0.35), 3);
      },
      0.95
    );
    // Which side of the fold is away from the light, and how sharp it is.
    const g = q.createLinearGradient(FOLD, 0, FOLD + 230, 0);
    g.addColorStop(0, css(th.wall, 0.3));
    g.addColorStop(1, css(th.wall, 0));
    q.fillStyle = g;
    q.fillRect(FOLD, 0, 230, SIZE);
    q.fillStyle = css(BONE, 0.6);
    q.beginPath();
    for (let y = 0; y < SIZE; y += 125) gouge(q, FOLD - 2, y - 12, Math.PI / 2, 150, 2.4, 1);
    q.fill();
    printed(q, 0.24, 0.1);
  },
};

/** Hardly any of it is wet yet. Somebody put a pen down, to think what to say, and didn't pick it up again. */
export const dry: Place = {
  ...page({ light: [300, 0], strength: 1.1, wet: 0.2 }),
  sky(q, c, r) {
    const { th } = c;
    const it = paper(q, c, r, [250, 330], [560, 200], 0.9, 0.9);
    halo(q, 230, 300, 420, BONE, 0.45);
    const ink = mix(th.field, th.wall, 0.55);
    const at: Pt = [452, 640];
    bloom(q, at[0] - 20, at[1] + 6, 262, 214, 5, it, mix(ink, it, 0.12), 5);
    q.fillStyle = css(mix(ink, it, 0.3));
    q.beginPath();
    spatter(q, r, [300, 700], 210, 11);
    q.fill();
    dipPen(q, r, { ...c, body: mix(th.field, th.haze, 0.5), lit: mix(th.haze, BONE, 0.5) }, ...at, 0.62, 1.12, mix(ink, th.wall, 0.4));
    printed(q, 0.22, 0.1);
  },
};

/** The bottle has gone over, and the light is behind that. */
export const tipped: Place = {
  ...page({ light: [700, 0], strength: 0.7, wet: 0.6 }),
  sky(q, c, r) {
    const { th } = c;
    paper(q, c, r, [420, 470], [600, 250], 0.3, 0.86);
    const ink = mix(th.wall, th.field, 0.16);
    const own = { ...c, body: mix(th.field, th.haze, 0.36), lit: mix(th.haze, BONE, 0.4) };
    const [x, y, size, a] = [330, 500, 1.24, 1.78];
    const [mx, my]: Pt = [x + (-MOUTH[1] - 20) * size * Math.sin(a), y - (-MOUTH[1] - 20) * size * Math.cos(a)];
    // All that has come out of it so far: over the edge of the lip, and down, and wider as it goes.
    const fall = (d: number) => () => {
      q.moveTo(mx - 40, my - 30 + d);
      q.bezierCurveTo(mx + 60, my - 46 + d, mx + 92 - d, my + 60, mx + 88 - d, my + 190);
      q.bezierCurveTo(mx + 84 - d, my + 300, mx + 170 - d, 930 + d, mx + 330 - d, 1010);
      q.lineTo(mx - 220 + d, 1010);
      q.bezierCurveTo(mx - 70 + d, 930 + d, mx + 6 + d, my + 300, mx + 2 + d, my + 170);
      q.bezierCurveTo(mx + d, my + 90, mx - 10, my + 50, mx - 50, my + 40);
      q.closePath();
    };
    pour(q, mix(ink, th.haze, 0.3), fall(0));
    pour(q, ink, fall(9));
    tide(q, 960, 70, 4, mix(ink, th.haze, 0.3), mix(ink, th.haze, 0.6));
    tide(q, 985, 60, 9, ink, mix(ink, th.haze, 0.5));
    q.fillStyle = css(mix(ink, th.haze, 0.75));
    q.beginPath();
    gouge(q, mx + 68, my + 40, Math.PI / 2 - 0.04, 210, 8, 5);
    gouge(q, mx + 34, my + 110, Math.PI / 2, 90, 5, 2);
    q.fill();
    inkBottle(q, r, own, x, y, size, a, ink, 0.34);
    // What was in the neck of it.
    q.save();
    q.translate(820, 300);
    q.rotate(0.5);
    const cork = () => cut(q, [[-46, -40], [46, -48], [38, 52], [-38, 46]], 3, 5); // prettier-ignore
    card(q, cork, mix(own.body, own.lit, 0.2), 14, 0.4);
    q.fillStyle = css(ink, 0.8);
    q.fillRect(-44, 26, 90, 14);
    q.restore();
    printed(q, 0.28, 0.08);
  },
};

/** Down the middle of one that was folded again and again, with the light in the last of the folds. Whatever was written on this side of it is on that one. */
export const creased: Place = {
  ...page({ light: [500, 0], strength: 0.6, wet: 0.45 }),
  sky(q, c, r) {
    const { th } = c;
    const ink = mix(th.field, th.wall, 0.5);
    plain(q, mix(th.haze, BONE, 0.7));
    halo(q, 500, 430, 330, BONE, 0.8);
    // Each fold is a strip of the page, and the farther in it is the less of it there is.
    const at = [14, 58, 118, 200, 312, 462, 660];
    const lean = [0, 26, -10, 46, -16, 74, 0];
    folded(
      q,
      FOLD,
      () => {
        for (let i = 0; i < at.length - 1; i++) {
          const near = i / (at.length - 2);
          const [a, b] = [FOLD - at[i], FOLD - at[i + 1]];
          const strip = () => cut(q, [[a, -40 + lean[i]], [a, 1040 - lean[i]], [b, 1040 - lean[i + 1]], [b, -40 + lean[i + 1]]], 1.4, i + 2, 60); // prettier-ignore
          const tone = mix(mix(th.haze, BONE, 0.5 - near * 0.5), th.field, (i % 2 ? 0.52 : 0.12) + near * 0.34);
          card(q, strip, tone, 12, 0.24);
          inside(q, strip, () => {
            gougeMarks(q, r, [b, 0, a - b, SIZE], 14, mix(tone, BLACK, 0.3), 0.3, () => Math.PI / 2, 90, 2.4);
            q.fillStyle = css(BONE, i % 2 ? 0.12 : 0.4 - near * 0.2);
            q.fillRect(a - 5, -40, 5, 1080);
          });
        }
        // What was being said, or might have been.
        q.lineCap = q.lineJoin = "round";
        const flourish = (x: number, y: number, s: number, turns: number, wide: number, tone: string) => {
          let was: Pt | null = null;
          q.strokeStyle = tone;
          for (let k = 0; k <= turns * 26; k++) {
            const t = (k / 26) * Math.PI * 2;
            const p: Pt = [
              x - (k / 26) * s * 0.62 + Math.cos(t) * s * 0.62,
              y + Math.sin(t) * s * (0.72 + 0.3 * wander(k / 40 + x)) + k * 0.5,
            ];
            if (was) {
              // Down is thick, and up is thin, and that is all there is to it.
              q.lineWidth = 2 + wide * Math.max(0, (p[1] - was[1]) / (s * 0.18)) ** 1.3;
              q.beginPath();
              q.moveTo(...was);
              q.lineTo(...p);
              q.stroke();
            }
            was = p;
          }
        };
        const soft = css(ink, 0.62);
        flourish(330, 250, 74, 4.4, 10, soft);
        flourish(346, 470, 92, 3.6, 13, soft);
        flourish(330, 720, 66, 4.8, 9, soft);
        bloom(q, 96, 480, 96, 120, 8, mix(th.haze, th.field, 0.44), ink, 3);
      },
      0.86
    );
    printed(q, 0.24, 0.08);
  },
};

/** As deep as it goes. It has come up in tides, and there is something round and dry above all of them that it hasn't got to yet. */
export const brimming: Place = {
  ...page({ light: [500, 0], strength: 1.2, wet: 1.1 }),
  sky(q, c, r) {
    const { th } = c;
    paper(q, c, r, [500, 330], [660, 260], 0.55, 0.8);
    halo(q, 500, 360, 480, BONE, 0.5);
    const wood = mix(th.field, th.wall, 0.24);
    // For blotting with: half of something round, with paper stretched over it, and a knob to hold it by.
    const rocker = (d: number) => () => {
      q.moveTo(170 + d, 150 + d);
      q.bezierCurveTo(230 + d, 420 - d, 390, 500 - d, 500, 500 - d);
      q.bezierCurveTo(610, 500 - d, 770 - d, 420 - d, 830 - d, 150 + d);
      q.closePath();
    };
    const knob = () => {
      cut(q, [[462, 90], [448, 10], [552, 10], [538, 90]], 1.4, 3); // prettier-ignore
      blob(q, 500, -24, 78, 2.4, 4, 0.72);
    };
    card(q, knob, wood, 14, 0.3);
    card(q, rocker(0), mix(th.haze, BONE, 0.34), 26, 0.28);
    inside(q, rocker(0), () => {
      // Whatever it has been put down on so far.
      for (const [x, y, s, seed] of [
        [318, 372, 52, 3],
        [470, 452, 66, 8],
        [640, 420, 44, 12],
        [752, 300, 38, 5],
      ] as const)
        bloom(q, x, y, s, s * 0.8, seed, mix(th.haze, BONE, 0.3), mix(th.field, th.haze, 0.2), 3);
    });
    card(q, rocker(38), wood, 10, 0.34);
    inside(q, rocker(38), () => gougeMarks(q, r, [170, 150, 660, 340], 90, mix(wood, th.haze, 0.5), 0.4, () => 0.04, 130, 3));
    card(q, () => cut(q, [[140, 96], [860, 90], [866, 158], [134, 164]], 1.6, 8), mix(wood, th.haze, 0.2), 14, 0.3); // prettier-ignore
    // And up it comes.
    for (const [i, y] of [650, 730, 815, 905].entries()) {
      const deep = mix(mix(th.haze, th.field, 0.55), th.wall, (i + 0.4) / 4.4);
      tide(q, y, 130 - i * 16, i * 4 + 2, deep, mix(deep, th.wall, 0.4));
    }
    printed(q, 0.28, 0.08);
  },
};
