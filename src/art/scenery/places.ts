/** Which place goes with which theme. To add one: write its file in places/, and add it here. */

import { type Place } from "./place";
import { stackedTown } from "./places/stackedTown";
import { aboveStage } from "./places/aboveStage";
import { gorge } from "./places/gorge";
import { hall } from "./places/hall";
import { loft } from "./places/loft";
import { meadow } from "./places/meadow";
import { nowhere } from "./places/nowhere";
import { roofs } from "./places/roofs";
import { ruins } from "./places/ruins";
import { steeples } from "./places/steeples";
import { street } from "./places/street";
import { thicket } from "./places/thicket";
import { fallingPaper } from "./places/fallingPaper";
import { boxEdge } from "./places/boxEdge";
import { boxBottom } from "./places/boxBottom";
import { corrugate, crushed, drift, flats, slats } from "./places/corrugate";
import { drawer, pencils, roll, rose } from "./places/drafts";
import { drawingBoard } from "./places/drawingBoard";
import { bag, hill, hoop, pattern } from "./places/haberdashery";
import { brim, lid, rungs, sopping, sorted, under } from "./places/lid";
import { nightShift, postRoom } from "./places/postRoom";
import { seam } from "./places/seam";
import { brimming, creased, dry, spill, tipped } from "./places/spill";
import { workbasket } from "./places/workbasket";
import { INSIDE, THEMES, type Theme } from "@/game/palette";

/** Looked up by theme, because a theme is what a fight or a stretch of road says it is in. */
export const PLACES = new Map<Theme, Place>([
  [THEMES.light, meadow],
  [THEMES.one, hall],
  [THEMES.up, stackedTown],
  [THEMES.upB, steeples],
  [THEMES.upC, aboveStage],
  [THEMES.two, loft],
  [THEMES.twoB, roofs],
  [THEMES.right, ruins],
  [THEMES.rightB, street],
  [THEMES.three, thicket],
  [THEMES.threeB, gorge],
  [THEMES.threeC, nowhere],
  [THEMES.down, { ...fallingPaper, air: 0.72 }],
  [THEMES.downB, { ...fallingPaper, air: 0.7 }],
  [THEMES.morning, fallingPaper],

  // And inside the box.
  [INSIDE.bottom, boxBottom],
  [INSIDE.corrugate, corrugate],
  [INSIDE.slats, slats],
  [INSIDE.crushed, crushed],
  [INSIDE.flats, flats],
  [INSIDE.drift, drift],
  [INSIDE.workbasket, workbasket],
  [INSIDE.hoop, hoop],
  [INSIDE.hill, hill],
  [INSIDE.bag, bag],
  [INSIDE.pattern, pattern],
  [INSIDE.board, drawingBoard],
  [INSIDE.pencils, pencils],
  [INSIDE.drawer, drawer],
  [INSIDE.roll, roll],
  [INSIDE.rose, rose],
  [INSIDE.spill, spill],
  [INSIDE.dry, dry],
  [INSIDE.tipped, tipped],
  [INSIDE.creased, creased],
  [INSIDE.brimming, brimming],
  [INSIDE.post, postRoom],
  [INSIDE.postNight, nightShift],
  [INSIDE.under, under],
  [INSIDE.rungs, rungs],
  [INSIDE.sopping, sopping],
  [INSIDE.sorted, sorted],
  [INSIDE.brim, brim],
  [INSIDE.lid, lid],
  [INSIDE.seam, seam],
  [INSIDE.out, boxEdge],
]);

/** What a place looks like from this side of the page. */
export const seenFrom = (th: Theme, side: "front" | "back"): Theme => (side === "back" && PLACES.get(th)?.back) || th;
