import type { Box } from "@/engine/shapes";
import { overlap } from "@/engine/shapes";
import { slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import { on, type Side, type Where } from "../side";
import type { Bite } from "./thing";

/** How tall what is printed is. */
export const PRINT_H = 44;
/** Seconds that one shivers before it comes off the page. */
export const PEELS = 1.1;

/**
 * What a stamp leaves on the page. Wet, it is red, and it hurts. Dry, it is bone and you can stand on it, until it comes off.
 * Whoever printed it says how it is getting on.
 */
export class Print {
  readonly leaf: Leaf;
  /** Which it is, so that no two come out the same. */
  readonly n: number;
  /** 1 as it is printed, and dry at 0. */
  wet = 1;
  /** How much of it has come off the page, 0 to 1. */
  peeled = 0;
  /** Seconds since it was dry. */
  dry = 0;
  /** Under whatever printed it, and nothing to anybody yet. */
  covered = false;

  constructor(
    /** The middle of the top of it. */
    public x: number,
    public y: number,
    readonly w: number,
    readonly side: Where
  ) {
    this.n = Math.round(x * 0.37 + y * 1.7);
    this.leaf = { ...slab("print", "here", false, x - w / 2, y, w, PRINT_H), side, bare: true };
  }

  get stands(): boolean {
    return this.wet <= 0 && !this.covered && this.peeled < 1;
  }

  touch(b: Box, side: Side): Bite | null {
    if (this.wet <= 0 || this.covered || !on(this.side, side)) return null;
    const { x, y, w } = this;
    return overlap(b, { x0: x - w / 2 + 8, x1: x + w / 2 - 8, y0: y - 4, y1: y + PRINT_H }) ? { x, y: y + PRINT_H / 2 } : null;
  }
}
