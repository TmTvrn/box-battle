import { INSIDE } from "@/game/palette";
import { CELL } from "@/game/tuning";
import type { Room, Spot } from "../../room";
import type { Hollow } from "../../things/ink";

/** What all of the rooms of the lid have, and how they are measured. */
export const common = { theme: INSIDE.lid, mood: "lid" } as const;

/** So many letters in from the left of the room, and down from the top of it. */
export const C = CELL;
export const to = (i: number, j: number): Spot => ({ x: i * C, y: j * C });

/** A bar of the music in here: twenty-four of its shortest notes, at 140 to the minute. And what you would tap your foot to. */
export const BAR = (24 * 15) / 140;
export const BEAT = BAR / 4;

/** The bottom corners of a hollow, and so all of it. */
export const between = ({ at }: Room, m: string): Hollow => {
  const [a, b] = at(m);
  return { x: a.x - C / 2, w: b.x - a.x + C, floor: a.y + C / 2 };
};
/** So many letters up from the bottom of one, and a hair under. */
export const up = ({ floor }: Hollow, n: number): number => floor - n * C + 4;
