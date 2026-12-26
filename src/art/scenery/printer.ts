/** The other end of press.ts: it runs by itself, away from the game, and prints whatever it is sent, one after another. */

import type { Order, Proof } from "./press";
import { PLACES } from "./places";
import { printed } from "./sheets";

const places = [...PLACES.keys()];

self.onmessage = ({ data: { place, key, scale } }: MessageEvent<Order>) => {
  const { img, ...rest } = printed(places[place], key, scale);
  const sheet = (img as unknown as OffscreenCanvas).transferToImageBitmap();
  self.postMessage({ ...rest, sheet } satisfies Proof, { transfer: [sheet] });
};
