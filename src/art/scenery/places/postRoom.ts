/**
 * The fifth face: the post room, in the afternoon. You are in an aisle of it, with pigeonholes up both sides as far as
 * there is any up, and a window at the end. Somebody has dropped the lot.
 */

import type { Ctx } from "@/art/paper/pen";
import { plain, printed } from "@/art/scenery/cutouts/backing";
import { card, inside } from "@/art/scenery/cutouts/card";
import { aisle, farEnd, label, letter, parcel, sack, tallWindow, type Aisle } from "@/art/scenery/cutouts/post";
import { blob } from "@/art/paper/edges";
import { halo } from "@/art/paper/halo";
import { hung } from "@/art/scenery/hanging/onStrings";
import { type Body } from "@/art/scenery/hanging/shapes";
import { blank, type Place, type Tones } from "@/art/scenery/place";
import { BONE, INK, INSIDE, css, mix, type RGB } from "@/game/palette";
import { SIZE } from "@/game/tuning";

/** Which of the pigeonholes the sun is on: a slant of them, and only down one side. */
const sunny = (way: number, column: number, row: number): boolean => way > 0 && Math.abs(row + 0.5 - column * 0.9) < 2.1;

/** The end of the aisle: the window, or whatever is where the window was. */
const end = (sun: Aisle["sunny"], air: RGB): Aisle => ({ eye: [500, 400], wide: 610, sunny: sun, air });
/** The nearer it is to you the less light gets to it. */
function shade(q: Ctx, dark: RGB): void {
  for (const way of [1, -1]) {
    const x = way > 0 ? 0 : SIZE;
    const g = q.createLinearGradient(x, 0, x + way * 300, 0);
    g.addColorStop(0, css(dark, 0.55));
    g.addColorStop(1, css(dark, 0));
    q.fillStyle = g;
    q.fillRect(way > 0 ? 0 : SIZE - 300, 0, 300, SIZE);
  }
}

/** Where a label comes away from the rest. */
const KNOT = [838, 130] as const;

const tag =
  (s: number): Body =>
  (ctx, c) =>
    label(ctx, c, s, mix(c.body, c.lit, 0.6));

/** What something hangs by, from there up to `top`, which is behind the next thing. */
function cord(q: Ctx, c: Tones, x: number, y: number, top: number, wide = 3): void {
  q.strokeStyle = css(mix(c.body, INK, 0.35));
  q.lineWidth = wide;
  q.beginPath();
  q.moveTo(x, y + 4);
  q.lineTo(x, top);
  q.stroke();
}

export const postRoom: Place = {
  dial: null,
  facing: "manila",
  back: INSIDE.postNight,
  wrap: "xy",
  ways: { mid: "y", near: "y", front: "y", close: null },
  light: {
    at: [470, -420],
    shafts: [
      [1.36, 0.05],
      [1.2, 0.035],
      [1.72, 0.045],
      [1.9, 0.03],
    ],
    strength: 1.3,
  },
  sky(q, c, r) {
    const { th } = c;
    const air = mix(th.haze, th.field, 0.35);
    const hall = end(sunny, air);
    const wood = mix(th.field, th.slab, 0.6);
    plain(q, mix(th.field, th.haze, 0.3));
    const half = farEnd(hall);
    tallWindow(q, r, hall.eye[0], half - 34, 60, SIZE + 40, mix(th.haze, th.field, 0.36), mix(th.field, th.slab, 0.34));
    aisle(q, r, { ...c, body: wood, lit: mix(wood, th.haze, 0.6), dim: mix(wood, INK, 0.3) }, hall);
    shade(q, mix(th.slab, INK, 0.45));
    printed(q, 0.14, 0.24);
  },
  deep: blank,
  far(q, c) {
    // On their way down. None of them ever lies flat, or it would look like something to land on.
    for (const [x, y, w, a] of [
      [330, 120, 58, 0.5],
      [610, 300, 74, -0.7],
      [420, 520, 50, 1.1],
      [700, 690, 62, 0.42],
      [260, 760, 70, -0.5],
      [540, 900, 54, 0.8],
      [890, 80, 50, -0.9],
      [60, 420, 60, 0.7],
    ] as const)
      letter(q, c, x, y, w, a, mix(c.body, c.th.haze, 0.4));
  },
  mid(q, c, r) {
    const dark = mix(c.body, INK, 0.16);
    // It goes up in nets and slings, and comes down the same way.
    cord(q, c, 96, 250, -206);
    parcel(q, r, c, 6, 440, 180, 200, dark, 0.05);
    cord(q, c, 84, 640, 430);
    parcel(q, r, c, 20, 800, 136, 168, mix(dark, c.lit, 0.2), -0.07);
    cord(q, c, 912, 480, -176, 5);
    sack(q, r, c, 912, 480, 190, 340, dark);
    cord(q, c, ...KNOT, -190, 2.6);
  },
  near: blank,
  front(q, c) {
    // A door post on each side, with a rail along it. A thin one: the belts put people right up against it, and they have to be seen.
    for (const way of [1, -1]) {
      const x = way > 0 ? -1 : SIZE + 1;
      const post = () => q.rect(way > 0 ? -59 : SIZE - 17, -1, 76, SIZE + 2);
      const wood = mix(c.body, INK, 0.36);
      card(q, post, wood, 0);
      inside(q, post, () => {
        q.fillStyle = css(mix(wood, c.lit, 0.6));
        q.fillRect(x + way * 16 - 2, 0, 4, SIZE);
        q.fillStyle = css(INK, 0.35);
        q.fillRect(x + way * 9, 0, 3, SIZE);
      });
    }
  },
  close: blank,
  hanging: () => [hung("mid", ...KNOT, 70, tag(46), 2.4, 900)],
};

/** Somebody is still working: one hole here and there with a lamp in it. */
const lamps = (way: number, column: number, row: number): boolean => column > 0 && (row * 5 + column * 3 + (way > 0 ? 4 : 0)) % 11 === 0;

/** The same aisle from behind, and the night shift. Everything has been picked up, and there is a moon. */
export const nightShift: Place = {
  ...postRoom,
  back: undefined,
  light: { ...postRoom.light!, strength: 0.7 },
  sky(q, c, r) {
    const { th } = c;
    const hall = end(lamps, mix(th.field, th.haze, 0.3));
    plain(q, mix(th.field, th.wall, 0.3));
    const half = farEnd(hall);
    tallWindow(q, r, hall.eye[0], half - 34, 60, SIZE + 40, mix(th.field, th.wall, 0.42), mix(th.field, th.haze, 0.34));
    // Behind the lead. It is on its way down.
    const [x, y, size] = [566, 236, 62];
    halo(q, x, y, size * 3.4, th.haze, 0.42);
    q.beginPath();
    blob(q, x, y, size, 2.6, 5);
    q.fillStyle = css(mix(th.haze, BONE, 0.62));
    q.fill();
    q.fillStyle = css(th.haze, 0.5);
    for (const [dx, dy, s] of [
      [-18, -14, 15],
      [20, 6, 10],
      [-8, 24, 8],
    ]) {
      q.beginPath();
      blob(q, x + dx, y + dy, s, 1.6, dx);
      q.fill();
    }
    aisle(q, r, { ...c, body: mix(th.field, th.slab, 0.3), lit: mix(th.field, th.haze, 0.6), dim: mix(th.wall, INK, 0.2) }, hall);
    shade(q, mix(th.wall, INK, 0.4));
    printed(q, 0.14, 0.24);
  },
  far: blank,
  hanging: undefined,
};
