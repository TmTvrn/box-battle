/** What the ink came out of, and what it was meant for: a bottle, and a pen. Both of them are a good deal too large. */

import { box, cut } from "@/art/paper/edges";
import type { Ctx, Pt } from "@/art/paper/pen";
import { DOWN, card, gougeMarks, inside } from "@/art/scenery/cutouts/card";
import type { Rand, Tones } from "@/art/scenery/place";
import { BLACK } from "@/art/scenery/tones";
import { TAU } from "@/engine/math";
import { BONE, css, mix, type RGB } from "@/game/palette";
import { blot } from "./inkblots";

/** Half the outline of something, from the top down, and then the other half of it. */
const whole = (half: readonly Pt[]): Pt[] => [...half, ...[...half].reverse().map(([x, y]): Pt => [-x, y])];

const NIB = whole([
  [1, 0],
  [9, -40],
  [22, -104],
  [44, -170],
  [56, -226],
  [52, -276],
  [38, -320],
]);

/** A pen, with its point at (x, y), and the rest of it going away up out of the picture, `a` over to the right. */
export function dipPen(q: Ctx, r: Rand, c: Tones, x: number, y: number, a: number, size: number, ink: RGB): void {
  q.save();
  q.translate(x, y);
  q.rotate(a);
  q.scale(size, size);
  const steel = mix(c.body, c.lit, 0.62);
  const stick = () => cut(q, [[-34, -290], [34, -290], [50, -420], [44, -1100], [-44, -1100], [-50, -420]], 1.2, 5); // prettier-ignore
  const wood = mix(c.body, c.th.wall, 0.42);
  card(q, stick, wood, 20, 0.3);
  inside(q, stick, () => {
    gougeMarks(q, r, [-50, -1100, 100, 820], 40, mix(wood, BLACK, 0.4), 0.5, DOWN, 150, 3);
    q.fillStyle = css(c.lit, 0.4);
    q.fillRect(-36, -1100, 9, 700);
  });
  const band = () => cut(q, [[-37, -286], [37, -286], [43, -356], [-43, -356]], 0.8, 9); // prettier-ignore
  card(q, band, mix(steel, BONE, 0.2), 8, 0.24);
  const nib = () => cut(q, NIB, 0.7, 3, 14);
  card(q, nib, steel, 16, 0.2);
  inside(q, nib, () => {
    // The side that is away from the light, and as much of it as has been in the bottle.
    q.fillStyle = css(mix(steel, c.th.wall, 0.4), 0.7);
    q.fillRect(6, -330, 80, 330);
    q.beginPath();
    blot(q, 0, -20, 90, 118, 6, 0.6);
    q.fillStyle = css(ink);
    q.fill();
    q.strokeStyle = css(mix(ink, BLACK, 0.5));
    q.lineWidth = 3;
    q.beginPath();
    q.moveTo(0, -4);
    q.lineTo(0, -186);
    q.stroke();
    q.fillStyle = css(mix(ink, BLACK, 0.5));
    q.beginPath();
    q.arc(0, -192, 10, 0, TAU);
    q.fill();
    q.fillStyle = css(BONE, 0.5);
    cutLight(q, [-40, -250], [-26, -150], 7);
  });
  q.restore();
}

/** One stroke of light down the side of something hard. */
function cutLight(q: Ctx, [x0, y0]: Pt, [x1, y1]: Pt, wide: number): void {
  q.beginPath();
  q.moveTo(x0, y0);
  q.quadraticCurveTo((x0 + x1) / 2 - wide, (y0 + y1) / 2, x1, y1);
  q.quadraticCurveTo((x0 + x1) / 2 + wide, (y0 + y1) / 2, x0, y0);
  q.fill();
}

const GLASS = whole([
  [46, -238],
  [50, -196],
  [44, -186],
  [44, -150],
  [110, -128],
  [158, -84],
  [166, 40],
  [160, 166],
  [140, 184],
]);
/** Where the mouth of it is, from the middle, standing up. */
export const MOUTH: Pt = [0, -240];

/** A bottle, from the middle of it, turned `a` from standing up. Whatever is still in there lies level. */
export function inkBottle(q: Ctx, r: Rand, c: Tones, x: number, y: number, size: number, a: number, ink: RGB, full = 0.4): void {
  q.save();
  q.translate(x, y);
  q.rotate(a);
  q.scale(size, size);
  const glass = mix(c.body, c.lit, 0.4);
  const shape = () => cut(q, GLASS, 1.2, 4, 18);
  card(q, shape, glass, 22, 0.24);
  inside(q, shape, () => {
    // How thick it is.
    q.strokeStyle = css(mix(glass, c.th.wall, 0.45), 0.8);
    q.lineWidth = 22;
    q.beginPath();
    shape();
    q.stroke();
    q.save();
    q.rotate(-a);
    q.fillStyle = css(ink);
    q.beginPath();
    const top = 190 - 380 * full;
    q.moveTo(-400, top);
    for (let u = -400; u <= 400; u += 40) q.lineTo(u, top + Math.sin(u * 0.05) * 3);
    q.lineTo(400, 400);
    q.lineTo(-400, 400);
    q.fill();
    q.fillStyle = css(mix(ink, c.lit, 0.55));
    q.fillRect(-400, top - 1, 800, 4);
    q.restore();
    gougeMarks(q, r, [-160, -120, 320, 300], 26, mix(glass, c.th.wall, 0.4), 0.3, DOWN, 60, 2.4);
    q.fillStyle = css(BONE, 0.6);
    cutLight(q, [-128, -70], [-138, 120], 12);
    cutLight(q, [-104, -84], [-108, -20], 7);
  });
  // The label, with nothing on it but a picture of what is inside.
  const paper = mix(c.lit, BONE, 0.4);
  const label = () => cut(q, box(-84, -46, 168, 156), 1.4, 7);
  card(q, label, paper, 6, 0.3);
  q.strokeStyle = q.fillStyle = css(mix(paper, ink, 0.75));
  q.lineWidth = 3;
  q.strokeRect(-73, -35, 146, 134);
  for (const way of [-1, 1]) {
    q.beginPath();
    blot(q, way * 24, 18, 30, 34, 4, 0.9);
    blot(q, way * 18, 60, 18, 20, 7, 0.9);
    q.fill();
  }
  q.restore();
}
