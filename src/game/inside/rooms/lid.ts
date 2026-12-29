import { INSIDE } from "@/game/palette";
import { Hand } from "../bosses/hand";
import type { Face } from "../faces";
import { climb } from "./lid/climb";
import { rulers } from "./lid/rulers";
import { soaked } from "./lid/soaked";
import { timed } from "./lid/timed";
import { walls } from "./lid/walls";

/**
 * The lid: back up where you came in, and shut. There is light all the way round it, and somebody on the other side. Everything that
 * there was on the way here is here again, only it goes up, and it has been put together with something else. Then all of it at once,
 * once, as fast as you like.
 */
export const lid: Face = {
  id: "lid",
  boss: "hand",
  rooms: [walls, rulers, soaked, timed, climb],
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
