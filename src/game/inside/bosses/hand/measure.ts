import type { Box } from "@/engine/shapes";
import { L, R } from "@/game/tuning";
import { REACH } from "./glove";

/** Where the floor is, and where the middle of a palm is when its fingers have come down to it. */
export const FLOOR_Y = 880;
export const LOW = FLOOR_Y - REACH;
/** A hand, flat on the page: how much of that it has under it, from the middle of the palm. */
export const PRESS = { w: 244, up: 112, down: REACH + 14 } as const;
/** Smoothing the page: how large it makes itself, how high that reaches, where its middle goes, and how far off the window it sets out from. */
export const SWEEP = { size: 1.36, y: 722, up: 556, off: 500, back: 150, front: 390 } as const;
/** How wide a finger is, coming through. */
export const FINGER = 64;
/** Two of them, meeting in the middle: how large, how high, and how far from the middle the palm is then. */
export const CLAP = { size: 1.3, y: 728, up: 566, at: 372 } as const;
/** What there is of the page: from wall to wall. */
export const [WEST, EAST] = [L, R] as const;

/** How much of it it puts up with, each time that it can be got at; and on its knees; and with its fingers caught. */
export const ENOUGH = 5;
export const SPOILS = 4;
export const CAUGHT = 99;
/** And the odd one in between. */
export const ODD = 2;

/** The red is a hair inside what was shown. */
export const inside = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): Box => ({
  x0: x + 5,
  y0: y + 5,
  x1: x + w - 5,
  y1: y + h - 5,
});
