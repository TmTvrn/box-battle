/**
 * Printing somewhere else, so that the game never waits for it: a sheet takes longer than a frame, and here it can take as
 * long as it likes. One at a time. Where a browser won't have it, `idle` is never true and prints.ts goes on as if it weren't here.
 */

import { newCanvas } from "@/art/paper/pen";
import type { Theme } from "@/game/palette";
import { PLACES } from "./places";
import type { Key, Print } from "./sheets";

/** What is sent: the place by its number, since what it is made of can't be. */
export interface Order {
  place: number;
  key: Key;
  scale: number;
}
/** And what comes back. */
export type Proof = Omit<Print, "img"> & { sheet: ImageBitmap };

const places = [...PLACES.keys()];

let printer: Worker | null = null;
let works = typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";
/** What it is busy with, and what has come of it. */
let order: { th: Theme; key: Key } | null = null;
let proof: Proof | null = null;

function broken(): void {
  works = false;
  printer?.terminate();
  printer = order = proof = null;
}

/** Can anything be printed here at all? */
export const pressWorks = (): boolean => works;
/** Is it waiting for something to do? */
export const pressIdle = (): boolean => works && !order;

/** Begin on this. */
export function send(th: Theme, key: Key, scale: number): void {
  try {
    if (!printer) {
      printer = new Worker(new URL("./printer.ts", import.meta.url), { type: "module" });
      printer.onmessage = ({ data }: MessageEvent<Proof>) => (proof = data);
      printer.onerror = printer.onmessageerror = broken;
    }
    order = { th, key };
    printer.postMessage({ place: places.indexOf(th), key, scale } satisfies Order);
  } catch {
    broken();
  }
}

/** Whatever has been finished since you last asked. It is copied, once, to where the rest of the picture is made. */
export function collect(): { th: Theme; key: Key; print: Print } | null {
  if (!order || !proof) return null;
  const { sheet, ...rest } = proof;
  const [img, q] = newCanvas(sheet.width, sheet.height, order.key === "sky");
  q.drawImage(sheet, 0, 0);
  sheet.close();
  const done = { ...order, print: { ...rest, img } };
  order = proof = null;
  return done;
}
