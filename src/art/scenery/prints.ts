/**
 * The printed sheets, kept: which of them exist, at what size, and when to print the next. Each is printed once and
 * then only copied. It is done before anyone needs it, away from the game if the browser can (see press.ts), and if it can't,
 * one sheet a frame, while there is something else to look at.
 */

import type { Game } from "@/game/game";
import { inkAhead } from "@/art/paper/ink";
import { THEMES, type Theme } from "@/game/palette";
import { SIZE } from "@/game/tuning";
import { FIGHTS } from "@/game/world/fights";
import { ROADS } from "@/game/world/roads/roads";
import { collect, pressIdle, pressWorks, send } from "./press";
import { keysOf, printed as print, type Key, type Print } from "./sheets";

export type { Print } from "./sheets";

const prints = new Map<Theme, Partial<Record<Key, Print>>>();

/** How many pixels there are to a unit, in the window and on the sheets. */
let pixels = 0;
let scale = 1;
/** Frames since the window was last a different size. */
let settled = 0;

/** To whole pixels of the window. */
export const snap = (v: number): number => Math.round(v * pixels) / pixels;
/** How many of them there are to a unit. */
export const pixelsNow = (): number => pixels;
/** Is it exactly the size it will be seen? Then laying it down is a copy, and not a sum. */
export const isExact = (p: Print): boolean => Math.abs(p.width - SIZE * pixels) <= 0.5;

/** How many sheets have been printed so far. A frame with one in it is longer than the rest, and says nothing about the machine. */
export let printed = 0;

// --- which to keep ------------------------------------------------------------------------------------------------

/** The place we are in and the ones that are next, the nearest first; and the one that is still folding away. */
let wanted: readonly Theme[] = [];
let leaving: Theme | null = null;
/** Everything there is room for has been printed. */
let ready = false;

const release = (p: Print): void => void (p.img.width = p.img.height = 0);

/** Lets go of places nobody is going to until there is room for one more. False if there isn't any to be had. */
function roomFor(th: Theme): boolean {
  if (prints.has(th)) return true;
  // Two places at a time is as many as you can see, and there are one or two to come.
  const most = scale > 1.25 ? 3 : 4;
  for (const [old, set] of prints) {
    if (prints.size < most) break;
    if (wanted.includes(old) || old === leaving) continue;
    for (const p of Object.values(set)) if (p) release(p);
    prints.delete(old);
  }
  return prints.size < most;
}

function keep(th: Theme, key: Key, p: Print): void {
  let set = prints.get(th);
  if (!set) prints.set(th, (set = {}));
  const had = set[key];
  if (had) release(had);
  set[key] = p;
  printed++;
}

/** One of them, printed now if it has to be. */
export function printOf(th: Theme, key: Key): Print {
  const had = prints.get(th)?.[key];
  if (had) return had;
  roomFor(th);
  const p = print(th, key, scale);
  keep(th, key, p);
  return p;
}

/** The next that isn't there yet, or is there at the wrong size. */
function next(from: readonly Theme[]): readonly [Theme, Key] | null {
  for (const th of from) {
    if (!roomFor(th)) return null;
    for (const key of keysOf(th)) if (prints.get(th)?.[key]?.scale !== scale) return [th, key];
  }
  return null;
}

// --- and when ----------------------------------------------------------------------------------------------------

/**
 * Called every frame with how big the window is. Sheets are printed at exactly the size they will be seen, up to a
 * point. While the window is being dragged about they are only stretched, and after that until there are better ones.
 */
export function fitPrints(to: number): void {
  if (to !== pixels) {
    pixels = to;
    settled = prints.size ? 0 : 99;
  }
  const fits = Math.min(1.5, Math.max(0.4, to));
  if (fits === scale || ++settled < 20) return;
  scale = fits;
  ready = false;
}

/** Every place, in the order you come to them. */
const ORDER: readonly Theme[] = [
  THEMES.light,
  ...FIGHTS.flatMap((a, i) => [a.theme, ...(FIGHTS[i + 1]?.corner === a.corner ? [] : ROADS[a.corner].themes)]),
];
/** The next two. */
function after(th: Theme): Theme[] {
  const i = ORDER.indexOf(th);
  return i < 0 ? [] : [...new Set(ORDER.slice(i + 1, i + 3))].filter((t) => t !== th);
}

/** What somebody who isn't on that list has said comes next. */
let asked: readonly Theme[] = [];
let frames = 0;

/**
 * For anywhere the list above doesn't go, like the inside of the box: these are the places to come, the nearest first.
 * They are printed one sheet at a time, after the one you are in, and until something else is asked for. More than two would only push each other out again. None at all goes back to the list.
 */
export function printNext(themes: readonly Theme[]): void {
  if (themes.length === asked.length && themes.every((t, i) => t === asked[i])) return;
  asked = themes.slice(0, 2);
  wanted = [];
}

/** When there is something else to look at, or nothing going on. Anywhere else a sheet waits until the world holds its breath. */
const QUIET: readonly string[] = ["title", "intro", "turn", "dead", "ending", "home", "done"];
/** Inside the box you may stop and look for as long as you like. Frames of standing still before it is taken as quiet. */
const STOPPED = 45;
let still = 0;
let [stoodX, stoodY] = [0, 0];
function standing({ scene, player: p }: Game): boolean {
  still = scene === "inside" && p.x === stoodX && p.y === stoodY ? still + 1 : 0;
  [stoodX, stoodY] = [p.x, p.y];
  return still > STOPPED;
}

/** Called every frame. Away from the game it never stops until everything is there; here, it is as little as can be got away with. */
export function printAhead(g: Game): void {
  const { theme: here, wipe } = g.backdrop;
  const stopped = standing(g);
  const from = wipe?.from ?? null;
  if (wanted[0] !== here || leaving !== from) {
    wanted = [here, ...(asked.length ? asked.filter((th) => th !== here) : after(here))];
    leaving = from;
    ready = false;
  }
  frames++;
  // The clock is stopped for a test, which wants the same picture every time.
  const away = pressWorks() && !g.manual;
  if (away) {
    const done = collect();
    // Whatever was asked for may not be wanted any more, or may have been printed here in the meantime.
    if (done) {
      const { th, key, print: p } = done;
      if (p.scale === scale && wanted.includes(th) && prints.get(th)?.[key]?.scale !== scale && roomFor(th)) keep(th, key, p);
      else release(p);
      return;
    }
  }
  if (ready) return;
  if (away) {
    // Not before there is something to look at.
    if (!pressIdle() || frames < 20) return;
    if (inkAhead()) return;
    const job = next(wanted);
    if (job) send(...job, scale);
    else ready = true;
    return;
  }
  // What is in front of you comes first, if it is only that it is the wrong size.
  const wrong = frames % 3 ? null : next([here]);
  if (wrong && prints.get(here)?.[wrong[1]]) {
    keep(...wrong, print(...wrong, scale));
    return;
  }
  if (stopped || QUIET.includes(g.scene) ? frames % 4 : !g.clock.held) return;
  if (inkAhead()) return;
  const job = next(wanted);
  if (job) keep(...job, print(...job, scale));
  else ready = true;
}
