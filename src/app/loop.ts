/** Runs the game on a canvas: keeps it crisp at any size, and draws a frame whenever the screen wants one. */

import { pictureSize } from "./pictureSize";
import { draw } from "@/art/draw";
import { printed } from "@/art/scenery/prints";
import type { Game } from "@/game/game";
import { css } from "@/game/palette";
import { SIZE } from "@/game/tuning";

/** Starts it, and gives back what stops it. */
export function run(game: Game, canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("This browser cannot draw a 2D canvas.");
  let raf = 0;
  let last = performance.now();
  let sheets = 0;
  /** Frames since it was paused. */
  let paused = 0;

  const picture = pictureSize();
  const fit = () => {
    const wide = canvas.clientWidth;
    game.speech.glass.fit(wide);
    const px = Math.max(1, Math.round(wide * Math.min(2, window.devicePixelRatio || 1) * picture.size));
    if (canvas.width !== px) canvas.width = canvas.height = px;
  };
  /** Changing its size wipes the canvas, and this is told too late to draw it again before it is seen: so it waits for the next frame. */
  let stretched = false;
  const watch = new ResizeObserver(() => (stretched = true));
  watch.observe(canvas);
  fit();

  let painted = "";
  /** The page round the canvas goes the colour of the wall. */
  const colourPage = () => {
    const wall = css(game.backdrop.wall);
    if (wall === painted) return;
    painted = wall;
    document.documentElement.style.setProperty("--wall", wall);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    paused = game.paused ? paused + 1 : 0;
    if (!game.manual && !paused && printed === sheets && picture.frame(now - last)) fit();
    sheets = printed;
    last = now;
    // Nothing moves behind a menu, so the picture that is there will do, but for a new one now and then in case a better print has come.
    const same = paused > 2 && paused % 10 > 0 && !stretched;
    if (stretched) {
      stretched = false;
      fit();
      if (game.manual) game.redraw();
    }
    if (!game.manual) {
      // It is asked even so, because that is also how it hears that somebody has pressed something.
      const between = game.advance(dt);
      if (!same) draw(ctx, game, canvas.width / SIZE, between);
    }
    colourPage();
  };

  raf = requestAnimationFrame(frame);
  game.redraw = () => draw(ctx, game, canvas.width / SIZE, 1);

  return () => {
    cancelAnimationFrame(raf);
    watch.disconnect();
  };
}
