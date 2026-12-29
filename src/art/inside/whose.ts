import type { Side } from "@/game/inside/side";

/** Whose picture it is, for whoever keeps one: there is one for each side of everything, since they aren't in the same colours. */
const sides = new WeakMap<object, Record<Side, object>>();
export function whose(of: object, side: Side): object {
  let both = sides.get(of);
  if (!both) sides.set(of, (both = { front: {}, back: {} }));
  return both[side];
}
