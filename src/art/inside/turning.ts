/** While the page is turning over there are two pictures, one inside a circle and one outside it, and no use in painting what is in the wrong one. */

export interface Turning {
  x: number;
  y: number;
  r: number;
  /** It is the one inside that is being drawn. */
  within: boolean;
}

/** More than the edge of it wavers, and what is standing up along it. */
const EDGE = 34;

/** Is all of this rectangle in the other picture? */
export function turned(t: Turning | null, x: number, y: number, w: number, h: number): boolean {
  if (!t) return false;
  if (t.within) return Math.hypot(Math.max(x - t.x, 0, t.x - x - w), Math.max(y - t.y, 0, t.y - y - h)) > t.r + EDGE;
  return Math.hypot(Math.max(t.x - x, x + w - t.x), Math.max(t.y - y, y + h - t.y)) < t.r - EDGE;
}
