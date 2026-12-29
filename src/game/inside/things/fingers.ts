import { FIGURE } from "../bosses/boss";
import type { HandPose } from "../bosses/poses";
import { DOWN, GRIPS, type Grip } from "../bosses/hand/glove";

/** From the middle of its palm to where its finger and thumb meet. */
export const PINCH = 150;

/** THE HAND, about the place, seeing to things. Its nails are in. It is drawn from its pose here as it is anywhere else. */
export const fingers = (size: number, grip: Grip, o: Partial<HandPose> = {}): HandPose => ({
  ...FIGURE,
  which: 1,
  ...GRIPS[grip],
  palm: 0,
  lift: 0.3,
  sharp: 0,
  tilt: DOWN,
  size,
  ...o,
});

/** Making it into something else, a little at a time. */
export function making(p: HandPose, grip: Grip, dt: number): void {
  const to = GRIPS[grip];
  const k = 1 - Math.exp(-13 * dt);
  p.fingers = p.fingers.map((f, i) => f + (to.fingers[i] - f) * k) as unknown as HandPose["fingers"];
  p.spread += (to.spread - p.spread) * k;
}
