/**
 * One finished sheet: printed, looked over for the parts of it with anything on them, and trimmed to those. It owes
 * nothing to the game or to the page, so it can be done anywhere. prints.ts decides when, and keeps them.
 */

import { newCanvas } from "@/art/paper/pen";
import type { Theme } from "@/game/palette";
import { SIZE } from "@/game/tuning";
import type { Depth } from "./depths";
import { inkedTiles, islands, type Area } from "./inkedAreas";
import { blank } from "./place";
import { PLACES } from "./places";
import { printMark, printSheet, printSky } from "./printing";

/** One sheet, and the parts of it that have anything on them, in its own pixels. */
export interface Print {
  /** Only as much of the sheet as has anything on it. */
  img: HTMLCanvasElement;
  /** How many pixels to a unit it was printed for. */
  scale: number;
  /** How wide the whole sheet is, and where in it `img` begins. */
  width: number;
  left: number;
  top: number;
  /** Edge to edge, for when it lies square to the window. */
  tiles: readonly Area[];
  /** Cut only where there is nothing, for when it is stretched or leaning. */
  islands: readonly Area[];
}

/** The sky, a sheet, or whichever of the marks along a road. */
export type Key = "sky" | Depth | number;
const SHEETS: readonly Key[] = ["sky", "deep", "far", "mid", "near", "front", "close"];
/** All of them that there are in a place. */
export const keysOf = (th: Theme): Key[] => [...SHEETS, ...(PLACES.get(th)!.marks ?? []).map((_, i) => i)];

/** Nothing on it at all. */
export const nothing = (scale: number): Print => ({
  img: newCanvas(1, 1)[0],
  scale,
  width: 1,
  left: 0,
  top: 0,
  tiles: [],
  islands: [],
});

function whole(img: HTMLCanvasElement, scale: number): Print {
  const all: Area[] = [[0, 0, img.width, img.height]];
  return { img, scale, width: img.width, left: 0, top: 0, tiles: all, islands: all };
}

/** Blown up to the size it will be seen, so that it isn't done again every frame. */
function enlarged(img: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const [c, q] = newCanvas(img.width * k, img.height * k);
  q.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Without whatever is empty all round it, which there is a good deal of. */
function trimmed(img: HTMLCanvasElement, scale: number, tiles: readonly Area[], isles: readonly Area[]): Print {
  const { width } = img;
  if (!tiles.length) return nothing(scale);
  const left = Math.min(...tiles.map(([x]) => x));
  const top = Math.min(...tiles.map(([, y]) => y));
  const right = Math.max(...tiles.map(([x, , w]) => x + w));
  const bottom = Math.max(...tiles.map(([, y, , h]) => y + h));
  const within = ([x, y, w, h]: Area): Area => {
    const [x0, y0] = [Math.max(left, x), Math.max(top, y)];
    return [x0, y0, Math.min(right, x + w) - x0, Math.min(bottom, y + h) - y0];
  };
  const [c, q] = newCanvas(right - left, bottom - top);
  q.drawImage(img, -left, -top);
  return { img: c, scale, width, left, top, tiles, islands: isles.map(within) };
}

/** Whichever one it is, printed for so many pixels to a unit. */
export function printed(th: Theme, key: Key, scale: number): Print {
  if (key === "sky") return whole(printSky(th, scale), scale);
  const place = PLACES.get(th)!;
  if (typeof key === "number") return whole(printMark(th, place.marks![key], scale), scale);
  if (place[key] === blank) return nothing(scale);
  const raw = printSheet(th, place, key, scale);
  // The closest is only a few smudges, and one that turns has to be stretched whatever size it is.
  const coarse = Math.abs(raw.width - SIZE * scale) > 1;
  const img = coarse && key === "deep" && !place.rock ? enlarged(raw, (SIZE * scale) / raw.width) : raw;
  return trimmed(img, scale, inkedTiles(img), islands(img));
}
