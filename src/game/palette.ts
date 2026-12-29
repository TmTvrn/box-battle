/**
 * Colour is grammar, and there are only four words in it:
 *   green  you
 *   red    hurts, and can be struck
 *   amber  is about to hurt
 *   bone   everything that is neither
 * The rest is the dark (or the light) it happens in.
 */
export type RGB = readonly [number, number, number];

export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The last few thousand that were asked for. The same ones are wanted every frame, and writing one out is most of the work. */
const KNOWN = 4096;
const colors = new Int32Array(KNOWN).fill(-1);
const alphas = new Int32Array(KNOWN);
const written = new Array<string>(KNOWN).fill("");
const channel = (v: number): number => (v > 255 ? 255 : v > 0 ? v | 0 : 0);

/** As a browser wants it written, to a thousandth of its strength. */
export function css(c: RGB, a = 1): string {
  const r = channel(c[0]);
  const g = channel(c[1]);
  const b = channel(c[2]);
  const color = (r << 16) | (g << 8) | b;
  const alpha = a >= 1 ? 1000 : a > 0 ? Math.round(a * 1000) : 0;
  // Each has one place it may be, and whatever was there before is forgotten.
  const at = Math.imul(color ^ (alpha << 14), 0x9e3779b1) >>> 20;
  if (colors[at] !== color || alphas[at] !== alpha) {
    colors[at] = color;
    alphas[at] = alpha;
    written[at] = alpha === 1000 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha / 1000})`;
  }
  return written[at];
}

export const BONE = hex("#f4ead6");
export const INK = hex("#191a28");
export const GREEN = hex("#3fe086");
export const RED = hex("#f2433f");
export const BLOOD = hex("#a01d30");
export const AMBER = hex("#ffb52e");

export interface Theme {
  wall: RGB;
  field: RGB;
  /** Whatever is waiting to be lit. */
  pipe: RGB;
  slab: RGB;
  /** The bright line you can stand on. */
  edge: RGB;
  spike: RGB;
  spikeTip: RGB;
  text: RGB;
  player: RGB;
  playerEdge: RGB;
  /** Your own light. */
  lit: RGB;
  /** The air around the sun, and a second ink for the scenery. */
  haze: RGB;
  tint: RGB;
  /**
   * What colour the light is, if it isn't only a paler piece of the haze. Never the colour of the shadows, or a place is all one
   * colour; and never one of the four words.
   */
  sun?: RGB;
}

const LIGHT: Theme = {
  wall: hex("#e9dfc9"),
  field: hex("#f6eedd"),
  pipe: hex("#ead9bb"),
  slab: hex("#c8b18d"),
  edge: INK,
  spike: hex("#e9dfc9"),
  spikeTip: hex("#e9dfc9"),
  text: INK,
  player: hex("#1fae62"),
  playerEdge: hex("#0b5a35"),
  lit: hex("#1fae62"),
  haze: hex("#fffaf0"),
  tint: hex("#8eb2cb"),
};

const dark = (wall: string, field: string, pipe: string, slab: string, spike: string, haze: string, tint: string, sun?: string): Theme => ({
  wall: hex(wall),
  field: hex(field),
  pipe: hex(pipe),
  slab: hex(slab),
  edge: BONE,
  spike: hex(spike),
  spikeTip: RED,
  text: BONE,
  player: GREEN,
  playerEdge: hex("#e4ffee"),
  lit: GREEN,
  haze: hex(haze),
  tint: hex(tint),
  ...(sun ? { sun: hex(sun) } : {}),
});

/**
 * It goes from light into the dark, side by side, and comes back out in one long fall. None of the
 * places is ever red, green or amber: those words are taken.
 */
export const THEMES = {
  light: LIGHT,
  one: dark("#12142a", "#212546", "#30365f", "#474e7e", "#5b2136", "#56609a", "#7d6f9f", "#f2d0c4"),
  up: dark("#0f1d38", "#1a3359", "#27477a", "#416797", "#5b2136", "#4f7fb4", "#9a92c4", "#f3d3cc"),
  upB: dark("#0d1838", "#19295f", "#263c80", "#4059a5", "#5b2140", "#4d6cc0", "#9d86cf", "#e3c4ee"),
  upC: dark("#141438", "#23255f", "#34377e", "#5054a6", "#5b2143", "#5f61b8", "#b087c8", "#efb6d6"),
  two: dark("#150e24", "#2a1c40", "#3f2c5c", "#59427a", "#5f1d33", "#6c4a94", "#5a7f9c", "#a9c4f2"),
  twoB: dark("#200f27", "#3b1c44", "#562e60", "#72477f", "#66203b", "#8a4f8f", "#6b7fb0", "#f3bccb"),
  right: dark("#1a1630", "#352c50", "#4c4269", "#6b6088", "#642638", "#8f7ba8", "#6f8ba6", "#ecd6cc"),
  rightB: dark("#171526", "#2c2846", "#423d64", "#605b88", "#642638", "#746ca6", "#6f93b4", "#c5cdf2"),
  three: dark("#0d0816", "#20162f", "#33264a", "#4c3a60", "#7a1c2e", "#5d4a80", "#3f5f78", "#a3bfe0"),
  threeB: dark("#070b1a", "#15234a", "#223763", "#3a4f7c", "#7a1c2e", "#4a72ac", "#5c5a92", "#c9b4e6"),
  threeC: dark("#07060e", "#1b1738", "#2b2552", "#40386a", "#7a1c2e", "#655cb0", "#4a5a86", "#c3d0ff"),
  down: dark("#1a1530", "#352a58", "#4a3d74", "#645a8c", "#7a1c2e", "#a48ad0", "#b98fae", "#f0bfc6"),
  downB: dark("#3a3356", "#5b5080", "#73689a", "#968bbd", "#7a1c34", "#c0a6cf", "#e0a9b4", "#ffe2d6"),
  /** The first light, with thorns still in it. */
  morning: {
    ...LIGHT,
    wall: hex("#d3cad3"),
    field: hex("#e6dee0"),
    pipe: hex("#dcd3d8"),
    slab: hex("#aa9fb2"),
    spike: hex("#a01d30"),
    spikeTip: RED,
    haze: hex("#fff3e6"),
    tint: hex("#d9a9b8"),
  },
} as const;

/**
 * And inside the box: the bottom of it, and its six faces, which are in docs/INSIDE.md. The same grammar holds. Brown is as
 * near as any of them may go to amber, and blue to green.
 */
export const INSIDE = {
  /** Where you land, and come back to. Bare card, with the light falling in from a long way up. */
  bottom: dark("#17120f", "#2b221c", "#40332a", "#6d5847", "#5b2136", "#8b715a", "#6f7f9c"),
  corrugate: dark("#1d1512", "#3a2b23", "#54402f", "#8a6c50", "#66203b", "#a88460", "#7c6a62"),
  /** Four caves on the way to him, out of the same card, in better light and worse. */
  slats: dark("#1c1614", "#392d25", "#534334", "#8c7156", "#66203b", "#b08f68", "#786c68"),
  crushed: dark("#1f1512", "#402c22", "#5c4230", "#8f6c4e", "#66203b", "#b28658", "#7f6860"),
  flats: dark("#1b1513", "#382c26", "#504136", "#8b7259", "#66203b", "#b69a78", "#746c70"),
  drift: dark("#181110", "#2f221e", "#46342a", "#7f6048", "#66203b", "#966f52", "#6f5e5c"),
  workbasket: dark("#0e1d27", "#1a3442", "#284c5e", "#4a7488", "#5b2136", "#6d99aa", "#b79c86"),
  /** The rest of what is in it, out of the same cloth: held up to the light, by night, a long way down in, and out on the table. */
  hoop: dark("#101e2a", "#1d3546", "#2c4e63", "#50788e", "#5b2136", "#7aa4b4", "#b89a80"),
  hill: dark("#0f1a2c", "#1b2f49", "#294868", "#4a6d90", "#5b2136", "#6c93b8", "#b88f8e"),
  bag: dark("#0c1c22", "#18343c", "#254d57", "#467682", "#5b2136", "#74a6ae", "#b7a088"),
  pattern: dark("#0f1b24", "#1c313f", "#2a4858", "#4b7084", "#5b2136", "#7096a6", "#b79c86"),
  board: dark("#0a1640", "#13307e", "#1e46a4", "#587ace", "#5b2140", "#5f8cea", "#cdd8f2"),
  /** And what else there is to draw with, in the same blue: early, by daylight, a long way in, and late. */
  pencils: dark("#0c1a48", "#173688", "#234fae", "#5c80d2", "#5b2140", "#6d9aee", "#d2dcf2"),
  drawer: dark("#0b1b4a", "#163a86", "#2354a8", "#5a86d0", "#5b2140", "#6ba2ea", "#cfe0f2"),
  roll: dark("#0b1544", "#152f80", "#2147a4", "#5a79cc", "#5b2140", "#6a92ec", "#d2daf4"),
  rose: dark("#0a123a", "#142770", "#203e98", "#566fc4", "#5b2140", "#6680e4", "#d0d4f4"),
  spill: dark("#090a10", "#4c5365", "#363c4b", "#2a2e3c", "#7a1c2e", "#a3acbf", "#7d879d"),
  /** Four sheets of it on the way there, each wetter than the last: one drop, the bottle, the fold, and as deep as it goes. */
  dry: dark("#0a0b12", "#5a6070", "#404655", "#353a49", "#7a1c2e", "#c3c6cc", "#8c93a6", "#f0e6dc"),
  tipped: dark("#090b14", "#434d66", "#333c50", "#2c3346", "#7a1c2e", "#94a5c4", "#7480a4", "#d6e0f4"),
  creased: dark("#0b0a12", "#535068", "#3d3a4e", "#322f40", "#7a1c2e", "#b3aec4", "#8a819f", "#eadfee"),
  brimming: dark("#06080f", "#343d50", "#272e3e", "#262b3a", "#7a1c2e", "#8b9cb8", "#66748f", "#dbe6f2"),
  /** The post room is in daylight. */
  post: {
    ...LIGHT,
    wall: hex("#c4b08e"),
    field: hex("#e0d0b0"),
    pipe: hex("#d2c09c"),
    slab: hex("#9c8866"),
    spike: hex("#a01d30"),
    spikeTip: RED,
    haze: hex("#fff4dc"),
    tint: hex("#aa9c98"),
  },
  /** And round the back of it, where the night shift is. Dusk, and no darker, because you may be in and out of it twice in a second. */
  postNight: dark("#23263a", "#454d6c", "#565d7a", "#7b7078", "#7a1c2e", "#8b94b8", "#948680", "#efe2c8"),
  /** Up to the lid, and the light on the other side of it: a little more of that in the air on every floor. */
  under: dark("#080c24", "#141b45", "#242f6c", "#5565b2", "#7a1c2e", "#7f8cd6", "#a9a6cf", "#c9d0f6"),
  rungs: dark("#0a0e2a", "#19214f", "#2b387d", "#5e6dbb", "#7a1c2e", "#929de2", "#c4b4d2", "#d9d5f4"),
  sopping: dark("#0c0f2e", "#20265a", "#343f88", "#6974c2", "#7a1c2e", "#a5abe8", "#d9bfd2", "#ead9ee"),
  sorted: dark("#110f33", "#2a2963", "#40408f", "#777ac6", "#7a1c2e", "#bcb5ea", "#eac8d0", "#f6e0e2"),
  brim: dark("#181236", "#37306e", "#4e4697", "#8983ca", "#7a1c2e", "#d2c2ea", "#f4d2ce", "#ffe9dc"),
  lid: dark("#15112f", "#2b2860", "#40408f", "#716fc0", "#7a1c2e", "#bdb4e6", "#f2cfcd", "#ffe6da"),
  /** Between two sheets, where the glue has gone. */
  seam: dark("#0d0c14", "#221f30", "#37334a", "#5d5674", "#7a1c2e", "#d9d2ec", "#8d86a8"),
  /** And out on the edge of the box, before anybody is up. */
  out: {
    ...LIGHT,
    wall: hex("#cfd3dc"),
    field: hex("#e3e2e4"),
    pipe: hex("#d3d3da"),
    slab: hex("#a99a86"),
    haze: hex("#fff3e4"),
    tint: hex("#a4b4cb"),
  },
} as const;
