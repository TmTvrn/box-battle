import { INSIDE } from "@/game/palette";
import { CELL } from "@/game/tuning";
import { Hand } from "../bosses/hand";
import type { Face } from "../faces";
import type { Room, RoomPlan, Spot } from "../room";
import { Arm } from "../things/arm";
import { Hung } from "../things/hung";
import type { Hollow } from "../things/ink";
import { Lift } from "../things/lift";
import { Shuttle } from "../things/shuttle";
import { Well } from "../things/well";

/**
 * The lid: back up where you came in, and shut. There is light all the way round it, and somebody on the other side. Everything that
 * there was on the way here is here again, only it goes up, and it has been put together with something else.
 */
const common = { theme: INSIDE.lid, mood: "lid" } as const;

/** So many letters in from the left of the room, and down from the top of it. */
const C = CELL;
const to = (i: number, j: number): Spot => ({ x: i * C, y: j * C });

/** A bar of the music in here: twenty-four of its shortest notes, at 140 to the minute. */
const BAR = (24 * 15) / 140;

/**
 * Walls, and the threads that they hang by. A wall that is only there in front is held up from behind; so you let it down from the one
 * side, and climb it from the other. Then two of them that somebody is letting down and pulling up, by turns.
 */
const first: RoomPlan = {
  ...common,
  id: "lid-1",
  exits: { "1": "bottom", "2": "lid-2" },
  things: (r) => {
    const down = r.from === "lid-2";
    const wall = { as: "wall", w: 3 * C, h: 8 * C, down } as const;
    const swung = { as: "wall", x: 16 * C, w: 4 * C, h: 4 * C, mend: 3 } as const;
    return [
      new Hung(r.g, r, { ...wall, x: 9 * C, y: 31 * C, side: "front", thread: "back", by: [to(10.5, 30), to(5.4, 30), to(5.4, 58), to(5, 56)] }),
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

/**
 * Rulers, with every other end of them on the other side. So where one of them meets the next, that one is behind; and where the
 * paddle wheel goes through a wall you have to be on a paddle that the wall isn't there for. The last is a minute hand, all the way up.
 */
const second: RoomPlan = {
  ...common,
  id: "lid-2",
  exits: { "1": "lid-1", "2": "lid-3" },
  things: ({ mark }) => {
    const rung = { r: 6 * C, lap: 2 * BAR, steps: 2, still: 0.3, from: 0.25, split: true } as const;
    return [
      new Arm({ ...mark("A"), ...rung }),
      new Arm({ ...mark("C"), ...rung }),
      new Arm({ ...to(12.5, 44.5), r: 8 * C, lap: 5 * BAR, ends: 8, w: 104, split: true }),
      new Arm({ ...mark("G"), r: 10 * C, lap: 4 * BAR, from: 0.25, ends: 1, waits: 2 * BAR }),
    ];
  },
  map: [
    "#########################",
    "#########################",
    "#########################",
    "#########################",
    "#                       #",
    "#                       #",
    "#                       2",
    "#                       2",
    "#                       2",
    "#                       2",
    "#                   a   2",
    "#              x#########",
    "#              x#########",
    "#FFFFFFFFFFx    xxxxxxxx#",
    "# xxxxxxxxx            x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#xBBBBBBBBBBx          x#",
    "#xxxxxxxxxxxG          x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#FFFFFFFFFFFx          x#",
    "#xxxxxxxxxxx           x#",
    "#x                     x#",
    "#x                      #",
    "#x                      #",
    "#x                      #",
    "###############x        #",
    "###############x        #",
    "#xxxxxxxxxx             #",
    "#x         xFx  xB   a  #",
    "#x         xFx  xB ######",
    "#x         xFx  xB ######",
    "#x         xFx  xBxxxxx #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx     #",
    "#x         xFx  xBx    x#",
    "#x         xFx  xBx    x#",
    "#x         xFx  xBx    x#",
    "#x         xFx  xBx    x#",
    "#x         xFx  xBx    x#",
    "#          xFx  xBx    x#",
    "#          xFx  xBx    x#",
    "#          xFx  xBx    x#",
    "#  a       xFx  xBx    x#",
    "#######     Fx  xBx    x#",
    "# xxxxx                x#",
    "#                      x#",
    "#x                     x#",
    "#x                     x#",
    "#x          C          x#",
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
    "#x          A          x#",
    "#x                     x#",
    "#x                      #",
    "#                       1",
    "#                       1",
    "#                       1",
    "#                       1",
    "#                   S   1",
    "#########################",
    "#########################",
    "#########################",
    "#########################",
  ],
};

/** The bottom corners of a hollow, and so all of it. */
const between = ({ at }: Room, m: string): Hollow => {
  const [a, b] = at(m);
  return { x: a.x - C / 2, w: b.x - a.x + C, floor: a.y + C / 2 };
};
/** So many letters up from the bottom of one, and a hair under. */
const up = ({ floor }: Hollow, n: number): number => floor - n * C + 4;

/**
 * Ink comes up in front, as high as the thread; and what the thread was holding back takes you the rest of the way, only it goes up
 * behind. Then the other half of the fold, where it is always up on the side that you aren't on. Then somebody is moving things about.
 */
const third: RoomPlan = {
  ...common,
  id: "lid-3",
  exits: { "1": "lid-2", "2": "hand" },
  things: (r) => {
    const [k, l] = [between(r, "K"), between(r, "L")];
    return [
      new Well(r.g, { ...k, front: [up(k, 9), up(k, 20)], back: [up(k, 9), up(k, 9)], rate: 260, ebb: 200 }),
      new Lift(r.g, {
        pan: { x: 10 * C, y: 65.4 * C, w: 4 * C, side: "back" },
        weight: { x: 19 * C, y: 37.8 * C, w: 3 * C, h: 3 * C, side: "back" },
        over: [to(12, 31), to(20.5, 31)],
        held: [to(19, 39), to(17, 38.4), to(17, 51.6)],
        thread: "front",
        rise: 27 * C,
        gently: 330,
        toss: 760,
        stays: 1.6,
      }),
      new Well(r.g, { ...l, front: [up(l, 1), up(l, 13)], back: [up(l, 1), up(l, 13)], rate: 200, ebb: 300, fold: true }),
      new Shuttle({ x: 11.6 * C, y: 16 * C, w: 3.4 * C, dx: 6 * C, lap: 5 }),
    ];
  },
  map: [
    "#########################",
    "#########################",
    "#########################",
    "#                       #",
    "#                       #",
    "#                       2",
    "#                       2",
    "#                       2",
    "#                       2",
    "#                     a 2",
    "#                  x#####",
    "#                  x#####",
    "#                   xxxx#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#   a                  x#",
    "##########x            x#",
    "##########x            x#",
    "# xxxxxxxx             x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#                      x#",
    "#                      x#",
    "#                      x#",
    "#   a                   #",
    "#########x     #L     L##",
    "#########x     ##########",
    "#xxxxxxxx      xxxxxxxx #",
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
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#x                     x#",
    "#                      x#",
    "1                      x#",
    "1                      x#",
    "1                      x#",
    "1                      x#",
    "1  S                    #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########                #",
    "########K              K#",
    "#########################",
    "#########################",
    "#########################",
    "#########################",
  ],
};

export const lid: Face = {
  id: "lid",
  boss: "hand",
  rooms: [first, second, third],
  den: {
    id: "hand",
    theme: INSIDE.lid,
    mood: "hand",
    exits: {},
    who: (g, room) => new Hand(g, room),
    map: [
      "#########################",
      ...Array.from({ length: 10 }, () => "#                       #"),
      "#    o             o    #",
      ...Array.from({ length: 3 }, () => "#                       #"),
      "# =====           ===== #",
      ...Array.from({ length: 5 }, () => "#                       #"),
      "#   S                   #",
      "#########################",
      "#########################",
      "#########################",
    ],
  },
};
