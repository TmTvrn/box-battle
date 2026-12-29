/**
 * The sixth face: the lid, from straight underneath. It is shut, and there is a light on outside. From the first of the rooms it is so
 * far up that it is hardly bigger than you are; from the last you could nearly put a hand to it, and it is warm. On the way there
 * something from everywhere you have been hangs from it, each place on a floor of its own: the smaller, the higher.
 */

import { box, cut } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import type { Ctx, Pt } from "@/art/paper/pen";
import { plain, printed } from "@/art/scenery/cutouts/backing";
import { card, inside } from "@/art/scenery/cutouts/card";
import { panel, seam } from "@/art/scenery/cutouts/carton";
import { cutEdge, onEnd } from "@/art/scenery/cutouts/corrugated";
import { pencilStick, protractor, setSquare } from "@/art/scenery/cutouts/drafting";
import { bloom, folded, pour, run } from "@/art/scenery/cutouts/inkblots";
import { inkBottle } from "@/art/scenery/cutouts/inkpot";
import { label, letter, parcel, sack } from "@/art/scenery/cutouts/post";
import { bobbin, button, hank, needle } from "@/art/scenery/cutouts/sewing";
import { boxNet } from "@/art/scenery/cutouts/signs";
import { darkCorner } from "@/art/scenery/cutouts/weather";
import { hung } from "@/art/scenery/hanging/onStrings";
import type { Body } from "@/art/scenery/hanging/shapes";
import { blank, type Paint, type Place, type Rand, type Tones } from "@/art/scenery/place";
import { TAU, lerp } from "@/engine/math";
import { BONE, css, mix, type RGB } from "@/game/palette";
import { SIZE } from "@/game/tuning";

/** Where the lid is in the picture. */
export interface Top {
  /** The middle of it, and how far it is turned: nothing up there lies level, or somebody would try to stand on it. */
  at: Pt;
  turn: number;
  /** Half as wide and half as tall as it looks from here. */
  size: Pt;
}

/** What isn't the same from one floor to the next. */
interface Floor {
  top: Top;
  /** How much of the light gets as far down as this: 0 to 1. */
  warm: number;
  /** What hangs from it: which way out from the middle that is from here, how far, how large next to the rest, and what. */
  kept: readonly Kept[];
  /** And the last of it, right beside you. */
  mid: Paint;
  near: Paint;
  /** Whatever moves, if anything does. */
  hanging?: Place["hanging"];
}
type Kept = readonly [angle: number, far: number, large: number, what: (q: Ctx, r: Rand, c: Tones) => void];

/** The box round you, which is out of the picture. */
const NEAR: Pt = [900, 900];
const FOOT: Pt = [500, 600];

const between = (a: Pt, b: Pt, u: number): Pt => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
const corner = ([x, y]: Pt, [w, h]: Pt, turn: number, i: number): Pt => {
  const [dx, dy] = [w * (i === 0 || i === 3 ? -1 : 1), h * (i < 2 ? -1 : 1)];
  return [x + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn)];
};

/** The light that gets in under one edge of it, from here to there along it, fanning out down the wall. */
const FANS: readonly (readonly [wall: number, from: number, to: number])[] = [
  [0, 0.2, 0.7],
  [1, 0.12, 0.3],
  [1, 0.52, 0.84],
  [2, 0.1, 0.24],
  [2, 0.4, 0.62],
  [2, 0.8, 0.9],
  [3, 0.2, 0.52],
  [3, 0.7, 0.86],
];

/** What something hangs by, from there up to `top`, which is behind the next thing. */
function string(q: Ctx, c: Tones, x: number, y: number, top: number): void {
  q.strokeStyle = css(mix(c.body, c.lit, 0.7));
  q.lineWidth = 2.6;
  q.beginPath();
  q.moveTo(x, y + 6);
  q.lineTo(x, top);
  q.stroke();
}

const tag =
  (s: number): Body =>
  (ctx, c) =>
    label(ctx, c, s, mix(c.body, c.lit, 0.35));

/** Which of these a place is: whoever opens the lid has to know where it is. */
const TOPS = new WeakMap<Place, Top>();
const NOWHERE: Top = { at: [500, 232], turn: 0, size: [108, 78] };
export const topOf = (place: Place | undefined): Top => (place && TOPS.get(place)) ?? NOWHERE;

function floor({ top, warm, kept, mid, near, hanging }: Floor): Place {
  const { at: TOP, size: FAR, turn } = top;
  /** How large it is, next to the middle one of them. */
  const big = FAR[0] / 108;
  const up = (i: number) => corner(TOP, FAR, turn, i % 4);
  /** On wall `i`, so far across it, and so far down it from the lid. */
  const onWall = (i: number, across: number, far: number): Pt =>
    between(
      between(up(i), up(i + 1), across),
      between(corner(FOOT, NEAR, turn, i), corner(FOOT, NEAR, turn, (i + 1) % 4), across),
      far
    );
  const place: Place = {
    dial: null,
    facing: "card",
    wrap: "xy",
    ways: { mid: "y", near: "y", front: "y", close: null },
    light: {
      at: [TOP[0], TOP[1]],
      shafts: [
        [1.5, 0.07],
        [1.98, 0.05],
        [1.06, 0.06],
        [2.5, 0.04],
        [0.5, 0.035],
      ],
      strength: 0.7 + warm * 0.6,
    },
    sky(q, c, r) {
      const { th } = c;
      // It is warm out there.
      const light = mix(mix(th.haze, th.tint, 0.75), BONE, 0.2 + warm * 0.3);
      const lit = mix(th.haze, th.field, 0.3);
      plain(q, th.field);
      const out = (x: number, y: number) => Math.atan2(y - TOP[1], x - TOP[0]);
      const tones: readonly RGB[] = [
        mix(th.field, th.haze, 0.1),
        mix(th.field, th.wall, 0.42),
        mix(th.field, th.haze, 0.05),
        mix(th.field, th.wall, 0.22),
      ];
      // Four walls going away up to it, and what gets in down each of them.
      for (const [i, tone] of tones.entries())
        panel(q, r, [onWall(i, 0, 0), onWall(i, 1, 0), onWall(i, 1, 1), onWall(i, 0, 1)], tone, lit, 0, out);
      const g = q.createRadialGradient(...TOP, 40 * big, ...TOP, 520 + 340 * warm);
      g.addColorStop(0, css(light, 0.34 + 0.16 * warm));
      g.addColorStop(0.35, css(light, 0.13 + 0.09 * warm));
      g.addColorStop(1, css(light, 0));
      q.fillStyle = g;
      for (const [i, from, to] of FANS) {
        q.beginPath();
        for (const p of [onWall(i, from, 0), onWall(i, to, 0), onWall(i, to, 1), onWall(i, from, 1)]) q.lineTo(...p);
        q.fill();
      }
      // The corners of the box.
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 7; k++)
          seam(q, onWall(i, 0, k * 0.07), onWall(i, 0, k * 0.07 + 0.071), 2.6 - k * 0.2, mix(light, th.field, 0.3 + k * 0.1));
      halo(q, ...TOP, 120 + 150 * big, light, 0.3 + 0.12 * warm);
      // Four flaps: two over the other two, and light wherever they don't meet.
      const flap = (a: number, b: number, tone: number) =>
        panel(
          q,
          r,
          [between(up(0), up(1), a), between(up(0), up(1), b), between(up(3), up(2), b), between(up(3), up(2), a)],
          mix(th.field, th.haze, tone),
          lit,
          4
        );
      flap(0, 0.5, 0.44);
      flap(0.5, 1, 0.3);
      // From near to it you can see what it is made of.
      if (big > 1.8) for (const i of [0, 3]) cutEdge(q, { ...c, body: mix(th.field, th.haze, 0.3), lit: light }, up(i), up(i + 1), 9 * big);
      const hot = mix(light, BONE, 0.4);
      const wide = big ** 0.7;
      for (let i = 0; i < 4; i++) seam(q, up(i), up(i + 1), (i === 2 ? 7 : 5) * wide, hot);
      const mid = (i: number) => between(up(i), up(i + 1), 0.5);
      seam(q, mid(0), mid(2), 9 * wide, hot);
      seam(q, mid(3), mid(1), 5 * wide, light);
      // All of it hangs by a thread, and the lower it is the bigger and the darker.
      for (const [a, far, large, what] of kept) {
        const k = far / 420;
        const body = mix(mix(th.field, th.haze, 0.3), th.wall, k * 0.75);
        const own = { ...c, body, lit: mix(body, light, 0.5 - k * 0.2), dim: mix(body, th.wall, 0.6) };
        q.save();
        q.translate(...TOP);
        q.rotate(a - TAU / 4);
        q.strokeStyle = css(mix(body, light, 0.5));
        q.lineWidth = 1 + k * 1.6;
        q.beginPath();
        q.moveTo(0, FAR[1] * 0.8);
        q.lineTo(0, far + 4);
        q.stroke();
        q.translate(0, far);
        q.scale(k * 0.9 * large, k * 0.9 * large);
        what(q, r, own);
        q.restore();
      }
      printed(q, 0.26, 0.06);
    },
    deep: blank,
    far(q, c, r) {
      // Bits of paper, on their way down, a long way over the other side.
      for (let i = 0; i < 10; i++) {
        const [x, y, s, a] = [r() * SIZE, r() * SIZE, 7 + r() * 12, 0.4 + r() * 0.8];
        q.save();
        q.translate(x, y);
        q.rotate(a);
        card(q, () => cut(q, box(-s, -s * 0.6, s * 2, s * 1.2), 1.2, i), mix(c.body, c.lit, 0.2 + r() * 0.4), 6, 0.2);
        q.restore();
      }
    },
    mid,
    near,
    front(q, c) {
      // The corner of the box on either side, and a line of light all the way down it.
      const glow = mix(c.th.haze, BONE, 0.2);
      for (const way of [1, -1]) {
        const x = way > 0 ? 0 : SIZE;
        q.fillStyle = css(c.body);
        q.fillRect(way > 0 ? -60 : x - 56, -1, 116, SIZE + 2);
        q.fillStyle = css(glow, 0.36 + 0.3 * warm);
        q.fillRect(x + way * 50 - 1, 0, 2 + warm, SIZE);
      }
    },
    close(q, c) {
      darkCorner(q, c, 0, 0, 120, 200);
      darkCorner(q, c, 1000, 0, -120, 200);
    },
    ...(hanging ? { hanging } : {}),
  };
  TOPS.set(place, top);
  return place;
}

/** The bottom of it, and it is no more than a star. This is what was kept from the workbasket: thread, and what it goes round and through. */
export const under = floor({
  top: { at: [612, 158], turn: -0.27, size: [42, 30] },
  warm: 0,
  kept: [
    [1.05, 128, 1, (q, r, c) => button(q, r, c, 0, 60, 62, 0.3, 0.9)],
    [2.3, 176, 1.1, (q, _, c) => hank(q, c, 0, 0, 80, 210, mix(c.body, c.tint, 0.3))],
    [0.42, 236, 1, (q, r, c) => button(q, r, c, 0, 66, 70, -0.4, 0.84, 2)],
    [2.78, 300, 1.1, (q, r, c) => button(q, r, c, 0, 70, 78, 0.2, 0.86)],
    [1.38, 330, 0.9, (q, _, c) => needle(q, c, 0, 0, 260, 1.4)],
    [2.06, 372, 2.3, (q, _, c) => bobbin(q, c, 0, 170, 116, 180, mix(c.body, c.tint, 0.46))],
  ],
  mid(q, c, r) {
    string(q, c, 60, 420, -250);
    bobbin(q, c, 60, 760, 210, 350, mix(c.body, c.tint, 0.2));
    string(q, c, 930, 180, -606);
    button(q, r, c, 930, 290, 112, 0.4, 0.84);
  },
  near(q, c, r) {
    string(q, c, 20, 60, -644);
    hank(q, c, 20, 60, 130, 300, mix(c.body, c.lit, 0.3));
    string(q, c, 980, 640, -176);
    button(q, r, c, 980, 730, 92, -0.2, 0.9, 2);
  },
});

/** From the drawing board: everything that there is to measure with, and one pencil. */
export const rungs = floor({
  top: { at: [396, 196], turn: 0.2, size: [70, 50] },
  warm: 0.25,
  kept: [
    [2.7, 150, 1, (q, r, c) => button(q, r, c, 0, 60, 58, 0.3, 0.9)],
    [0.16, 236, 0.9, (q, r, c) => setSquare(q, r, c, -50, 20, 150, 210, 0.1)],
    [2.36, 300, 1.2, (q, r, c) => pencilStick(q, r, c, 0, 380, 40, 370, 0.06, mix(c.body, c.th.wall, 0.8))],
    [0.66, 392, 1.9, (q, r, c) => protractor(q, r, c, 0, 150, 142, 0.2)],
    [1.5, 330, 1.9, (q, r, c) => setSquare(q, r, c, -120, 16, 240, 300, 0.16)],
  ],
  mid(q, c, r) {
    string(q, c, 92, 210, -640);
    setSquare(q, r, c, 22, 190, 170, 400, 0.05);
    string(q, c, 952, 520, -260);
    protractor(q, r, c, 960, 650, 140, 0.5);
  },
  near(q, c, r) {
    string(q, c, 30, 700, -20);
    pencilStick(q, r, c, 34, 1030, 46, 330, 0.03, c.dim);
    string(q, c, 966, 30, -700);
    setSquare(q, r, c, 1040, 20, -150, 260, -0.06);
  },
});

/** A page out of the wet, hung up to dry with somebody still on it, and the bottle. Neither of them has stopped dripping. */
const drying = (q: Ctx, c: Tones, w: number, h: number): void => {
  const sheet = () => cut(q, box(-w / 2, 0, w, h), 2, 6);
  const paper = mix(c.lit, BONE, 0.12);
  const ink = mix(c.body, c.th.wall, 0.8);
  card(q, sheet, paper, 16, 0.3);
  inside(q, sheet, () => {
    folded(
      q,
      0,
      () => {
        bloom(q, -w * 0.22, h * 0.3, w * 0.26, h * 0.17, 3, paper, ink, 4);
        bloom(q, -w * 0.15, h * 0.56, w * 0.15, h * 0.17, 8, paper, ink, 3);
      },
      0.94
    );
    bloom(q, 0, h * 0.42, w * 0.05, h * 0.2, 12, paper, ink, 2);
    q.fillStyle = css(c.th.wall, 0.16);
    q.fillRect(0, 0, w / 2, h);
  });
  pour(
    q,
    ink,
    () => run(q, -w * 0.24, h * 0.62, 12, h * 0.56),
    () => run(q, w * 0.24, h * 0.62, 12, h * 0.5),
    () => run(q, -w * 0.1, h * 0.66, 8, h * 0.42)
  );
};
export const sopping = floor({
  top: { at: [592, 236], turn: -0.18, size: [112, 80] },
  warm: 0.5,
  kept: [
    [-0.1, 246, 0.9, (q, r, c) => button(q, r, c, 0, 66, 70, -0.4, 0.84, 2)],
    [2.86, 296, 0.9, (q, r, c) => setSquare(q, r, c, -50, 20, 150, 210, 0.1)],
    [0.86, 330, 1.2, (q, r, c) => inkBottle(q, r, c, 0, 200, 0.72, 0.12, mix(c.body, c.th.wall, 0.85), 0.45)],
    [2.16, 330, 1.7, (q, _, c) => drying(q, c, 250, 300)],
  ],
  mid(q, c, r) {
    string(q, c, 78, 120, -820);
    q.save();
    q.translate(78, 120);
    q.rotate(0.03);
    drying(q, c, 200, 300);
    q.restore();
    string(q, c, 938, 470, -360);
    inkBottle(q, r, c, 938, 620, 0.62, -0.1, mix(c.body, c.th.wall, 0.8), 0.5);
  },
  near(q, c) {
    string(q, c, 972, 30, -800);
    q.save();
    q.translate(980, 30);
    drying(q, c, 150, 230);
    q.restore();
  },
});

/** The post, tied up and labelled, and none of it will ever get there. */
export const sorted = floor({
  top: { at: [430, 290], turn: 0.13, size: [168, 120] },
  warm: 0.75,
  kept: [
    [0.1, 330, 0.8, (q, _, c) => label(q, c, 100, mix(c.body, c.lit, 0.4))],
    [2.9, 330, 0.9, (q, _, c) => bobbin(q, c, 0, 170, 110, 170, mix(c.body, c.tint, 0.4))],
    [1.42, 380, 1, (q, _, c) => letter(q, c, 0, 70, 190, 0.1, mix(c.body, c.lit, 0.5))],
    [2.3, 420, 1.35, (q, r, c) => parcel(q, r, c, -115, 170, 230, 170, mix(c.body, c.tint, 0.3), 0.06)],
    [0.74, 400, 1.7, (q, r, c) => sack(q, r, c, 0, 0, 210, 290, mix(c.body, c.lit, 0.22))],
  ],
  mid(q, c, r) {
    string(q, c, 60, 250, -580);
    parcel(q, r, c, -60, 440, 230, 190, mix(c.body, c.tint, 0.2), -0.04);
    string(q, c, 946, 640, -200);
    sack(q, r, c, 950, 640, 190, 270, mix(c.body, c.lit, 0.16));
    string(q, c, 150, 40, -820);
  },
  near(q, c, r) {
    string(q, c, 24, 660, -100);
    sack(q, r, c, 20, 660, 170, 260, c.body);
    string(q, c, 970, 90, -676);
    parcel(q, r, c, 870, 280, 250, 190, c.body, 0.05);
  },
  hanging: () => [hung("mid", 150, 46, 60, tag(44), 2.6, 900)],
});

/** What hangs this near to it is only the box itself, and the wall is so close that you can see down the flutes. */
const boards: Paint = (q, c) => {
  const own = { ...c, body: mix(c.body, c.th.haze, 0.12), lit: mix(c.lit, c.th.tint, 0.4) };
  for (const [x, t] of [
    [66, 40],
    [112, 24],
    [900, 46],
    [872, 20],
  ] as const)
    onEnd(q, own, x, t, 16);
};
export const brim = floor({
  top: { at: [512, 372], turn: -0.1, size: [262, 188] },
  warm: 1,
  kept: [
    [2.62, 400, 0.62, (q, r, c) => button(q, r, c, 0, 60, 62, 0.3, 0.9)],
    [0.5, 410, 0.66, (q, _, c) => label(q, c, 92, mix(c.body, c.lit, 0.3))],
    [2.12, 440, 0.6, (q, r, c) => setSquare(q, r, c, -50, 20, 150, 210, 0.1)],
    [1.02, 450, 1.1, (q, _, c) => boxNet(q, c, 0, 200, 78, 0.12)],
  ],
  mid: boards,
  near: blank,
});

/** And right under it. */
export const lid = floor({
  top: { at: [500, 330], turn: -0.05, size: [318, 222] },
  warm: 1,
  kept: [
    [2.5, 480, 0.62, (q, _, c) => bobbin(q, c, 0, 170, 110, 170, mix(c.body, c.tint, 0.4))],
    [0.62, 480, 0.6, (q, r, c) => button(q, r, c, 0, 60, 62, 0.3, 0.9)],
    [2.02, 450, 0.5, (q, r, c) => setSquare(q, r, c, -50, 20, 150, 210, 0.1)],
    [1.12, 450, 0.6, (q, _, c) => label(q, c, 92, mix(c.body, c.lit, 0.3))],
  ],
  mid: boards,
  near: blank,
});
