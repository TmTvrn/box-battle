import { SIZE } from "@/game/tuning";
import type { OmenShape } from "../omen";
import type { BlotShape } from "../poses";

/** BLOT, in numbers: how large it is in each of its shapes, how large each thing is that it does, and how much of it you can have. */

export const FLOOR_Y = 880;
/** How far its feet are below the middle of it, in each shape. */
export const FEET: Readonly<Record<BlotShape, number>> = {
  drop: 134,
  puddle: 45,
  moth: 110,
  stag: 112,
  skull: 104,
  dogs: 110,
  reach: 76,
  gather: 76,
  you: 93,
};
/** How much of it there is to strike. */
export const ROUND: Readonly<Record<BlotShape, number>> = {
  drop: 70,
  puddle: 46,
  moth: 78,
  stag: 66,
  skull: 88,
  dogs: 74,
  reach: 60,
  gather: 60,
  you: 88,
};
/** How large it is when it is a moth, a stag, a skull, a skull with both of them in the one place, a pair of dogs, and you. */
export const MOTH = 0.8;
export const STAG = 0.56;
export const SKULL = 1.3;
export const BOTH = 1.74;
export const DOGS = 0.85;
export const YOU = 0.48;
/** Down on you, along the floor at you, and a third of the window. */
export const DIVE = 176;
export const CHARGE = { y: 812, w: 136 } as const;
export const THIRD = { w: 300, top: 360 } as const;
export const PACK = 110;
/** How much of it anybody can have in one go. Then it has had enough of lying there. */
export const ENOUGH = 7;
/** How much of that it will have from one end of the room; and how much there is to be had while it is on its knees. */
export const SHARE = 4;
export const SPOILS = 2;
/** How many times running it will be bounced on; and how far round you it closes when it won't. */
export const SEAT = 3;
export const CLOSES = 132;
/** How far off it lands from anybody. */
export const CLEAR = 240;
/** And how much while it is you. */
export const PASS = 4;
/** Up here is out of the way, but not for longer than this. */
export const HIGH = { y: 450, s: 2.6 } as const;

/** The same place, or the same shape, on the other side of the page. */
export const flip = (x: number): number => SIZE - x;
export function mirrored(s: OmenShape): OmenShape {
  if (s.kind === "way" || s.kind === "cut") return { ...s, pts: s.pts.map(([x, y]) => [flip(x), y] as const) };
  if (s.kind === "box") return { ...s, x: flip(s.x + s.w) };
  if (s.kind === "disc") return { ...s, x: flip(s.x) };
  return { ...s, x: flip(s.x), a0: Math.PI - s.a0, a1: Math.PI - s.a1 };
}
