/**
 * Fights everybody in the box, by hands of differing skill, and says how long it takes and what it costs.
 * It is no proof that a fight is a good one, only that it can be won, and can be lost.
 *
 *   npm run build && node scripts/qa/bouts.mjs [--who punch]
 *   node scripts/qa/bouts.mjs --who punch --idle      (by somebody who stands in one place and swings, who ought to lose)
 *   node scripts/qa/bouts.mjs --who punch --flat      (by somebody who never goes through the page; against PUNCH, that ought not to do)
 *   node scripts/qa/bouts.mjs --who punch --perch     (by three people who won't come down: off his head, off the wall, and off a brad)
 *   node scripts/qa/bouts.mjs --who punch --chase     (by somebody who only walks up to them and swings)
 *   node scripts/qa/bouts.mjs --who punch --stand     (each thing he does, by somebody who stands still for it, in fifteen places: it should
 *                                                      cost them one edge, wherever that is, and never two)
 */
import path from "path";
import { fileURLToPath } from "url";
import { arg, open } from "./browser.mjs";

/** What they do, in which section of them, and how it is asked for. */
const DOES = {
  punch: [
    ["bites", 0, 1],
    ["feast", 0],
    ["ploughs", 0],
    ["cloth", 1],
    ["ploughs", 1],
    ["feast", 1],
    ["bites", 1, 2],
    ["right", 2],
    ["bites", 2, 3],
  ],
  // Smoothing the page is two things, there and back, so it isn't in here: it costs somebody who only stands there one for each.
  hand: [
    ["slap", 0, 1],
    ["pokes", 0, 1],
    ["turnover", 1],
    ["slap", 1, 2],
    ["cross", 2],
    ["clap", 2, 2],
    ["pokes", 2, 2],
  ],
  shears: [
    ["round", 0],
    ["thrown", 0],
    ["afterYou", 1],
    ["close", 1],
    ["snip", 2],
    ["along", 2],
    ["stroll", 2],
    ["snip", 3],
    ["along", 3],
    ["stroll", 3],
    ["parted", 3],
  ],
  compass: [
    ["circle", 0],
    ["walk", 0],
    ["whirl", 0],
    ["circle", 1],
    ["walk", 1],
    ["whirl", 1],
    ["dart", 1],
    ["walk", 2],
    ["dart", 2],
    ["lunge", 0],
    ["fans", 3],
  ],
  blot: [
    ["moth", 0],
    ["stag", 0],
    ["moth", 1],
    ["skull", 1],
    ["moth", 2],
    ["stag", 2],
    ["skull", 2],
    ["dogs", 2],
    ["dogs", 3],
    ["you", 3],
  ],
};

/** One of those, and then nothing else, with nobody at the buttons. How many edges it costs, from left to right. */
const stand = ([den, does, stage, ...how]) => {
  const { game: g, step } = window.__BOX__;
  const cost = Array.from({ length: 15 }, (_, i) => {
    g.reseed(3);
    g.debugInside(den);
    for (let t = 0; t < 900 && g.scene !== "bout"; t++) step(1, [], false);
    const { boss: b } = g.inside;
    b.hp = b.hpWas = b.each * (b.bars - stage);
    // From one bottom corner to the other.
    g.player.x = 60 + (i * 880) / 14;
    // Some of them are more than one, by then.
    b.ready?.();
    b.instead(b[does](...how));
    b.mind = function* () {
      for (;;) yield;
    };
    step(420, [], false);
    return 4 - g.player.edgeCount;
  });
  return { does, section: stage + 1, "edges, from the left": cost.join(" "), ok: cost.every((n) => n === 1) };
};

const here = path.dirname(fileURLToPath(import.meta.url));
const { page, errors, close } = await open();
let failed = true;
try {
  const p0 = await page();
  if (process.argv.includes("--stand")) {
    const rows = [];
    const only = arg("who", null);
    for (const [den, all] of Object.entries(DOES))
      for (const it of !only || only === den ? all : []) rows.push(await p0.evaluate(stand, [den, ...it]));
    console.table(rows);
    await close();
    process.exit(rows.every((r) => r.ok) ? 0 : 1);
  }
  const who = arg("who", null);
  const dens = (await p0.evaluate(() => window.__BOX__.faces.map((f) => f.den.id))).filter((d) => !who || d === who);
  const idle = process.argv.includes("--idle");
  const flat = process.argv.includes("--flat");
  const perch = process.argv.includes("--perch");
  const chase = process.argv.includes("--chase");
  const hands = chase
    ? ["walk", "mash"]
    : idle
      ? [80, 300, 500, 920]
      : perch
        ? ["head", "wall", "brad"]
        : flat
          ? [0.5, 1, 2]
          : [0.25, 0.5, 1, 2];
  const queue = dens.flatMap((den) => hands.map((skill) => ({ den, skill, idle, flat, perch, chase })));
  const rows = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let j; (j = queue.shift()); ) {
        const p = await page();
        await p.addScriptTag({ path: path.join(here, "hand-inside.js") });
        rows.push(
          await p.evaluate(({ den, skill, idle, flat, perch, chase }) => {
            const { game: g, step } = window.__BOX__;
            const out = [];
            for (let seed = 1; seed <= 4; seed++) {
              g.reseed(seed);
              g.debugInside(den);
              const hand = chase
                ? window.makeWalker(skill)
                : idle
                  ? window.makeIdler(skill)
                  : perch
                    ? window.makePercher(skill)
                    : flat
                      ? window.makeStayer(skill)
                      : window.makeHand(skill);

              let ticks = 0;
              let lost = 0;
              let was = 4;
              for (
                let i = 0;
                i < 60 * (idle || perch || chase ? 150 : flat ? 200 : 420) &&
                g.inside.boss &&
                (g.scene === "bout" || g.scene === "turn" || g.scene === "dead");
                i++
              ) {
                const fighting = g.scene === "bout";
                step(1, fighting ? hand() : [], false);
                if (!fighting) continue;
                ticks++;
                const n = g.player.edgeCount;
                if (n < was) lost++;
                was = n;
              }
              const { boss, bout } = g.inside;
              out.push({ won: !boss || boss.hp <= 0, seconds: Math.round(ticks / 60), falls: bout.falls, lost });
            }
            const mean = (k) => +(out.reduce((a, o) => a + o[k], 0) / out.length).toFixed(1);
            return {
              den,
              [chase ? "walks" : idle ? "stands at" : perch ? "perch" : "skill"]: skill,
              won: `${out.filter((o) => o.won).length}/${out.length}`,
              seconds: mean("seconds"),
              falls: mean("falls"),
              "edges lost": mean("lost"),
            };
          }, j)
        );
        await p.close();
      }
    })
  );
  rows.sort(
    (a, b) =>
      dens.indexOf(a.den) - dens.indexOf(b.den) ||
      hands.indexOf(a.skill ?? a.perch ?? a.walks ?? a["stands at"]) - hands.indexOf(b.skill ?? b.perch ?? b.walks ?? b["stands at"])
  );
  console.table(rows);
  failed = rows.some((r) => (idle || flat || perch || chase ? r.won !== "0/4" : r.skill >= 1 && r.won !== "4/4"));
} finally {
  await close();
}
if (errors.length) console.error(errors);
process.exit(failed || errors.length ? 1 : 0);
