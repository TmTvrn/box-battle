import { SIZE } from "@/game/tuning";
import type { Box } from "@/engine/shapes";
import type { Game } from "@/game/game";
import { slab } from "@/game/world/ground";
import type { Leaf } from "../room";
import type { Bite, Thing } from "./thing";

/** How far over it has to be before there is no room under it. */
const LOW = 0.42;
/** How far into it you can be and only be up against the edge of it. */
const EDGE = 12;

/**
 * Half of the page, folded over on to itself: from one edge of the window as far as the middle. Where it was there is nothing,
 * and where it has come down there is no room for anybody. It is the same on both sides, because it is the same page. Once it is
 * down it hurts nobody: it is card, twice as thick, and the edge of it is a wall.
 */
export class Fold implements Thing {
  readonly kind = "fold";
  readonly side = "both" as const;
  /** From the left, or from the right. */
  way: 1 | -1 = 1;
  /** How far over it has gone: 0 is flat, 1 is all the way. */
  u = 0;
  /** It is on its way over. Going back, it hurts nobody. */
  coming = false;
  private wall: Leaf | null = null;

  constructor(private readonly g: Game) {}

  update(): void {
    // Whatever was pinned to that half of it goes with it.
    const { page, room } = this.g.inside;
    const all = room?.brads ?? page.brads;
    const left = this.u < 0.2 ? all : all.filter((b) => this.way * (b.x - SIZE / 2) > 0);
    if (left.length !== page.brads.length) page.brads = [...left];
  }

  /** Where the edge of it has got to. */
  get edge(): number {
    const x = (SIZE / 4) * (1 - Math.cos(this.u * Math.PI));
    return this.way > 0 ? x : SIZE - x;
  }
  /** And where it is folded. */
  get crease(): number {
    return this.way > 0 ? SIZE / 4 : (SIZE * 3) / 4;
  }
  /** Down, and staying down for now; or not. */
  set down(yes: boolean) {
    const { page } = this.g.inside;
    this.coming = false;
    if (yes === !!this.wall) return;
    if (this.wall) {
      page.drop(this.wall);
      this.wall = null;
      return;
    }
    this.wall = {
      ...slab("fold", "here", true, this.way > 0 ? -200 : SIZE / 2, -200, SIZE / 2 + 200, SIZE + 400),
      side: "both",
      bare: true,
    };
    page.leaves = [...page.leaves, this.wall];
    page.refresh();
    const { player: p } = this.g;
    p.x = this.way > 0 ? Math.max(p.x, SIZE / 2 + 20) : Math.min(p.x, SIZE / 2 - 20);
  }

  touch(b: Box): Bite | null {
    if (this.u < LOW || !this.coming) return null;
    const x = (b.x0 + b.x1) / 2;
    const under = this.way > 0 ? b.x0 < SIZE / 2 - EDGE : b.x1 > SIZE / 2 + EDGE;
    return under ? { x: x - this.way * 40, y: (b.y0 + b.y1) / 2 } : null;
  }

  bounds(): Box {
    return { x0: 0, x1: SIZE, y0: 0, y1: SIZE };
  }
}
