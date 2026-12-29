import type { Game } from "@/game/game";
import type { Leaf } from "../../room";

/** Seconds that a crease takes to be pressed out of the page, and to come up again. */
const OUT = 0.28;

/** The ledges where THE HAND is. They are only creases in the page, and it can press them flat; but they come back, as creases do. */
export class Creases {
  /** How much of them there is, 0 to 1, and how much there is going to be. */
  private k = 1;
  to = 1;
  private readonly all: readonly { leaf: Leaf; x: number; w: number }[];

  constructor(private readonly g: Game) {
    this.all = g.inside.page.leaves.filter((s) => !s.solid).map((leaf) => ({ leaf, x: leaf.x, w: leaf.w }));
  }

  update(dt: number): void {
    if (this.k === this.to) return;
    this.k = this.to > this.k ? Math.min(this.to, this.k + dt / OUT) : Math.max(this.to, this.k - dt / OUT);
    for (const { leaf, x, w } of this.all) {
      // Towards whichever wall it is nearer.
      leaf.w = leaf.tw = w * this.k;
      leaf.x = leaf.tx = x < 500 ? x : x + w - leaf.w;
    }
    const { page, player: p } = { page: this.g.inside.page, player: this.g.player };
    if (!this.k && p.ground && this.all.some((c) => c.leaf === p.ground)) p.ground = null;
    page.leaves = [...page.leaves.filter((s) => !this.all.some((c) => c.leaf === s)), ...(this.k ? this.all.map((c) => c.leaf) : [])];
    page.refresh();
  }
}
