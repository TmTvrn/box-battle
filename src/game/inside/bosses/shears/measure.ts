import { L, R } from "@/game/tuning";

/** THE SHEARS, in numbers: how large each thing is that they do, and how much of them you can have for it. */

/** One of them going right round: where the ring of him is while he does, how far out he cuts, and how far past level he goes. */
export const ROUND = { y: 662, r: 234, past: 0.3 } as const;
/** Half as wide as what they leave uncut between them when they close; how large they are for it; and how high it is cut. */
export const GAP = 88;
export const JAWS = { size: 1.6, top: 644, stop: 40 } as const;
/** How large he is, on his way through the page. */
export const NEAR = 1.16;
/** How high a foot of them is sharp. */
export const KNEE = 712;
/** How wide a strip they cut when they run: along the floor, and higher up; and up a wall. */
export const RUN = { w: 124, low: 818, high: 596, wall: 150 } as const;
/** How far apart their points are when they walk on them: as a rule, at least, and at most. */
export const STRIDE = { usual: 170, short: 96, long: 232 } as const;
/** How far they open to snip, each way. */
export const WIDE = 0.8;
/** The two strips to stand on: the middle of each, how high, how wide; and the wall that the thread comes down. */
export const STRIPS = [
  { x: 270, wall: L + 22 },
  { x: 730, wall: R - 22 },
] as const;
export const STRIP = { y: 664, w: 150, top: 96 } as const;

/** Where whoever has missed ends up, on the left or on the right. Neither is anywhere near the other. */
export const ENDS = [186, 814] as const;
/** How far off he stands to say "after you", so that the whole of his bow is out of your reach. */
export const POLITE = 400;

/** How much of them anybody can have for one mistake, before they have got themselves together; and while they are on their knees. */
export const ENOUGH = 4;
export const SPOILS = 2;
/** How many times running they will be bounced on. */
export const PATIENCE = 3;
/** Seconds that you can keep off the floor for, and how far along you can go in that time and it is still the same place. */
export const ALOFT = 4;
export const STILL = 190;
