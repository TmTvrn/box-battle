/** How many pixels the game is given to fill, by how well this machine is keeping up. For `loop`. */

interface PictureSize {
  /** Of the full size, 1 or less. */
  size: number;
  /** Told how long each frame took. True if the size has just changed. */
  frame(ms: number): boolean;
}

/** So many frames, or milliseconds of them, whichever comes first: a machine that is slow enough to need help shouldn't have to wait for it. */
const SETTLE = { frames: 60, ms: 1000 };
const JUDGE = { frames: 80, ms: 1600 };

/**
 * Watches how long frames are taking. If the machine can't keep up it is given a smaller picture to fill,
 * and if that turns out not to help it is given the smallest, because a frame that is late waits for the next one, and being
 * nearly quick enough looks just like not being quicker at all. If even that is no help (some screens only go that fast) it
 * gets the big one back.
 */
export function pictureSize(): PictureSize {
  const SIZES = [1, 0.8, 0.64, 0.5];
  let level = 0;
  /** The one it had before this, to go back to. */
  let before = 0;
  // Nothing is judged while it is still settling in.
  let settling = true;
  let n = 0;
  let sum = 0;
  let was = 0;
  let lately = 0;
  let done = false;
  const enough = (of: typeof JUDGE) => n >= of.frames || sum >= of.ms;
  return {
    size: 1,
    frame(ms) {
      // One this long by itself is a hitch, or another tab. One after another, it is the machine.
      const alone = ms > 120 && lately <= 120;
      lately = ms;
      if (done || alone || ms > 1000) return false;
      n++;
      sum += ms;
      if (!enough(settling ? SETTLE : JUDGE)) return false;
      const mean = sum / n;
      n = sum = 0;
      if (settling) return (settling = false);
      const last = SIZES.length - 1;
      const helped = !was || mean < was * 0.95;
      if (!helped && level < last) level = last;
      else if (!helped) {
        level = before;
        done = true;
      } else if (mean > 19.5 && level < last) {
        was = mean;
        before = level;
        // A long way is better gone in one.
        level = Math.min(last, level + (mean > 50 ? 2 : 1));
      } else {
        was = 0;
        return false;
      }
      settling = true;
      this.size = SIZES[level];
      return true;
    },
  };
}
