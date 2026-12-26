/**
 * Somebody who only leans on one key, in every room of a face: from where you come in, on either side, starting at every sort of
 * moment. A room that lets them out at the other end is a corridor. And somebody who stands on the head of every press for two
 * laps of it, and ought not to be moved along or hurt.
 *
 *   npx vite build && node scripts/qa/inside-lean.mjs --face post
 */
import { arg, open } from "./browser.mjs";

const { page, errors, close } = await open();
let failed = true;
try {
  const p = await page();
  const rows = await p.evaluate(
    ([face]) => {
      const { game: g, step, faces } = window.__BOX__;
      const rows = [];
      for (const f of faces.filter((f) => !face || f.id === face))
        for (const { id } of f.rooms) {
          const row = { room: id, leans: 0, "gets out": 0, heads: 0, "moved or hurt": 0 };
          for (const key of ["right", "left"])
            for (const side of ["front", "back"])
              for (let late = 0; late < 16; late++) {
                g.debugInside(id);
                const { room, page } = g.inside;
                step(20 + late * 8, [], false);
                if (page.side !== side) page.show(side);
                // Not by the way that they came in.
                const near = room.exits.filter((e) => e.to !== f.rooms[f.rooms.findIndex((r) => r.id === id) + 1]?.id && e.to !== f.den.id);
                let out = false;
                g.inside.leave = (to) => (out ||= !near.some((e) => e.to === to));
                for (let i = 0; i < 60 * 25 && !out; i++) step(1, [key], false);
                delete g.inside.leave;
                row.leans++;
                if (out) row["gets out"]++;
              }
          g.debugInside(id);
          const n = g.inside.page.things.filter((t) => t.kind === "stamper" && !t.pleated).length;
          for (let k = 0; k < n; k++) {
            g.debugInside(id);
            const { page } = g.inside;
            const press = page.things.filter((t) => t.kind === "stamper" && !t.pleated)[k];
            const { player: p } = g;
            if (press.side !== "both") page.show(press.side);
            step(10, [], false);
            p.place(press.head.x + press.head.w / 2, press.head.y - 21);
            const x = p.x;
            const edges = p.edgeCount;
            step(press.plan.lap * 60, [], false);
            row.heads++;
            if (Math.abs(p.x - x) > 40 || p.edgeCount < edges) row["moved or hurt"]++;
          }
          rows.push(row);
        }
      return rows;
    },
    [arg("face", null)]
  );
  console.table(rows);
  failed = rows.some((r) => r["gets out"] || r["moved or hurt"]);
} finally {
  await close();
}
if (errors.length) console.error(errors);
process.exit(failed || errors.length ? 1 : 0);
