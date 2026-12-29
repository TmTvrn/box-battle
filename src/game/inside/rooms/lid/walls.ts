import { INSIDE } from "@/game/palette";
import type { RoomPlan } from "../../room";
import { Hung } from "../../things/hung";
import { Shade } from "../../things/shade";
import { C, common, to } from "./common";

/**
 * Walls, and the threads that they hang by. A wall that is only there in front is held up from behind; so you let it down from the one
 * side, and climb it from the other. Then two of them that somebody is letting down and pulling up, by turns.
 */
export const walls: RoomPlan = {
  ...common,
  theme: INSIDE.under,
  id: "lid-1",
  exits: { "1": "bottom", "2": "lid-2" },
  things: (r) => {
    const down = r.from === "lid-2";
    const wall = { as: "wall", w: 3 * C, h: 8 * C, down } as const;
    const swung = { as: "wall", x: 16 * C, w: 4 * C, h: 4 * C, mend: 3 } as const;
    return [
      new Shade(r.g),
      new Hung(r.g, r, {
        ...wall,
        x: 9 * C,
        y: 31 * C,
        side: "front",
        thread: "back",
        by: [to(10.5, 30), to(5.4, 30), to(5.4, 58), to(5, 56)],
      }),
      new Hung(r.g, r, { ...wall, x: 17 * C, y: 30 * C, side: "back", thread: "front", by: [to(18.5, 29), to(21.6, 29), to(21.6, 44)] }),
      new Hung(r.g, r, { ...swung, y: 22 * C, side: "front", by: [to(18, 5.6)], bob: { deep: 8 * C, lap: 3.4 } }),
      new Hung(r.g, r, { ...swung, y: 14 * C, side: "back", by: [to(18, 5.6)], bob: { deep: 8 * C, lap: 3.4, from: 0.5 } }),
    ];
  },
  map: [
    "#########################",
    "#########################",
    "#########################",
    "#########################",
    "#########################",
    "#                       #",
    "#                       #",
    "#                       #",
    "2                       #",
    "2                      x#",
    "2                      x#",
    "2                      x#",
    "2   a                  x#",
    "###########            x#",
    "###########            x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#             B        x#",
    "#             Bx       x#",
    "#             Bx       x#",
    "#  a          Bx       x#",
    "#########     Bx       x#",
    "#########     Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            Bx       x#",
    "#x            B         #",
    "#x            B      a  #",
    "#x             ##########",
    "#x             xxxxxxxx #",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "1                      x#",
    "1                      x#",
    "1                       #",
    "1                       #",
    "1   S                   #",
    "#########################",
    "#########################",
    "#########################",
    "#########################",
  ],
};
