/**
 * Somebody fighting in the box. Runs in the page against `window.__BOX__` and returns, each tick, the buttons it would hold.
 * It keeps out from under anything amber on its side of the page, going through if that is nearer, and goes for them when it can.
 *
 * What it has on it knows how to use, more or less: it leaves late with PUNCH's, keeps its blade still for a blow with COMPASS's, stands
 * off with the SHEARS', comes down from high up with the STAMP's, hangs in the air with the HAND's, and with BLOT's it strikes from
 * whichever side of the page it happens to be on.
 *
 * `skill` is how long ago everything it can see really was, and how well it aims: 0.5 has the hang of it, 1 is comfortable, 2 is good.
 */
window.makeHand = (skill = 1) => {
  const { game: g, progress } = window.__BOX__;
  const LATE = { 0.25: 22, 0.5: 16, 1: 11, 2: 6 }[skill] ?? 11;
  const OFF = { 0.25: 44, 0.5: 30, 1: 18, 2: 8 }[skill] ?? 18;
  const seen = [];
  let [swing, jump, dash, aim, seat, tried] = [0, 0, 0, 0, 0, 0];
  /** Which way he is getting out of it, and for how much longer he won't change his mind; and what was the last thing shown. */
  let [flee, sure, shown, since] = [0, 0, [], 99];
  /** What it saw of the red a tick ago; and ticks left of getting over something, the second half of which is the second jump. */
  let before = [];
  let vault = 0;

  /**
   * Something is coming along the floor. In how many seconds is it here, as far as it can tell, and how far up does it go? The hand is
   * looking at how things were, so it allows for that; one that hasn't the hang of it doesn't quite.
   */
  const coming = (all, p) => {
    let soon = null;
    if (before.length === all.length)
      all.forEach((q, i) => {
        const v = (q.x - before[i].x) * 60;
        const [lo, hi] = [Math.min(q.x, q.x2 ?? q.x) - q.r, Math.max(q.x, q.x2 ?? q.x) + q.r];
        const low = Math.max(q.y, q.y2 ?? q.y) + q.r;
        const gap = v > 0 ? p.x - 20 - hi : lo - p.x - 20;
        if (Math.abs(v) < 150 || gap < -20 || low < p.y - 30) return;
        const s = gap / Math.abs(v) - (LATE / 60) * Math.min(1, 0.4 + skill * 0.6);
        if (!soon || s < soon.s) soon = { s, top: Math.min(q.y, q.y2 ?? q.y) - q.r };
      });
    before = all.map((q) => ({ ...q }));
    return soon;
  };

  /** How far inside one of these somebody here would be; less than nothing is that far outside. */
  const into = (s, x, y) => {
    const pad = 24;
    if (s.kind === "disc") return s.r + pad - Math.hypot(x - s.x, y - s.y);
    if (s.kind === "box") return Math.min(x - s.x + pad, s.x + s.w + pad - x, y - s.y + pad, s.y + s.h + pad - y);
    if (s.kind === "arc") {
      const d = Math.hypot(x - s.x, y - s.y);
      const deep = Math.min(d - s.r0 + pad, s.r1 + pad - d);
      const mid = (s.a0 + s.a1) / 2;
      const off = Math.abs(((Math.atan2(y - s.y, x - s.x) - mid + Math.PI * 9) % (Math.PI * 2)) - Math.PI);
      return Math.min(deep, (Math.abs(s.a1 - s.a0) / 2 - off) * d + pad);
    }
    if (s.kind === "cut") {
      const inside = s.pts.reduce((odd, [ax, ay], i) => {
        const [bx, by] = s.pts[(i + 1) % s.pts.length];
        return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
      }, false);
      const d = Math.min(...s.pts.map((q, i) => from(q, s.pts[(i + 1) % s.pts.length], x, y)));
      return inside ? pad + d : pad - d;
    }
    let best = -1e9;
    for (let i = 1; i < s.pts.length; i++) best = Math.max(best, s.w / 2 + pad - from(s.pts[i - 1], s.pts[i], x, y));
    return best;
  };
  const from = ([ax, ay], [bx, by], x, y) => {
    const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long));
    return Math.hypot(x - ax - (bx - ax) * u, y - ay - (by - ay) * u);
  };
  /** Wet ink, ink that is on its way through the page or out from under him, and ink all along the floor. */
  const ink = (t) => {
    if (t.kind === "spill" && t.deep > 0) return [{ side: "both", t: 1, shape: { kind: "box", x: 0, y: t.floor - 34, w: 1000, h: 40 } }];
    // Half of the page, on its way over.
    if (t.kind === "fold" && t.coming)
      return [{ side: "both", t: 1, shape: { kind: "box", x: t.way > 0 ? 0 : 500, y: 0, w: 500, h: 880 } }];
    if (t.kind !== "prints") return [];
    return t.all.flatMap((m) => {
      // And over it: whoever is in the air above one is on the way down into it.
      const shape = { kind: "box", x: m.x - m.w / 2, y: m.y - 130, w: m.w, h: 174 };
      const back = m.side === "front" ? "back" : "front";
      const here = m.age < 0 ? t.seeping(m) : m.wet > 0 ? 1 : 0;
      return [...(here ? [{ side: m.side, t: here, shape }] : []), ...(t.coming(m) ? [{ side: back, t: t.coming(m), shape }] : [])];
    });
  };
  const on = (w, s) => w === "both" || w === s;
  /** How far on the ink was, that is about to go all along the floor, when it last looked. */
  let rose = 0;
  /**
   * All of the floor, on both sides of the page. If there is something up out of it to stand on, that is where to be; and if there
   * isn't, up in the air is, when it comes. Nothing, if it is no such thing.
   */
  const afloat = (now, p, page) => {
    const sea = now.omens.find((o) => o.side === "both" && o.shape.kind === "box" && o.shape.w > 800 && o.shape.y > 800);
    const rate = sea ? (sea.t - rose) * 60 : 0;
    rose = sea?.t ?? 0;
    if (!sea) return null;
    const dry = (s) => s.id === "print" && on(s.side, page.side) && s.y < 850;
    const [it] = page.leaves.filter(dry).sort((a, b) => Math.abs(a.x + a.w / 2 - p.x) - Math.abs(b.x + b.w / 2 - p.x));
    if (it && it.x > 60 && it.x + it.w < 940) {
      const dx = it.x + it.w / 2 - p.x;
      const held = Math.abs(dx) > 50 ? [dx > 0 ? "right" : "left"] : [];
      if (p.y > it.y && Math.abs(dx) < 230 && jump <= 0) jump = 20;
      if (jump > 4) held.push("jump");
      return held;
    }
    const left = rate > 0 ? (1 - sea.t) / rate - (LATE / 60) * Math.min(1, 0.4 + skill * 0.6) : 9;
    if (left < 0.1 && p.ground && vault <= 0) vault = 30;
    return null;
  };

  /**
   * Somebody who is on their guard until they have missed: what there is of them to go for is only what they have left open, on
   * whichever side of the page that is. Anybody who hasn't got the hang of it goes for them anyway, now and then.
   */
  const open = (then) => {
    if (!then.bare || (skill < 0.5 && g.time % 9 < 2)) return then;
    const at = (side) => then.bare.filter((q) => on(q.side, side)).map((q) => ({ x: q.x, y: q.y, r: 40 }));
    const body = [at("front"), at("back")];
    return { ...then, body, side: body[0].length ? (body[1].length ? "both" : "front") : "back", none: !then.bare.length };
  };

  return () => {
    const { player: p, inside } = g;
    const b = inside.boss;
    const { page } = inside;
    if (!b) return [];
    seen.push({
      omens: b.omens.map((o) => ({ ...o })),
      x: b.x,
      y: b.y,
      side: b.pose.side,
      body: ["front", "back"].map((s) => b.body(s).map((q) => ({ ...q }))),
      edges: ["front", "back"].map((s) => (b.reeling ? [] : b.edges(s).map((q) => ({ ...q })))),
      reeling: b.reeling,
      steel: b.steel ?? 0,
      bare: b.bare?.map((q) => ({ ...q })),
      things: page.things
        .filter((t) => t.touch && t.y !== undefined && (t.kind !== "hung" || t.stage === 1))
        .map((t) => ({ t, x: t.x, y: t.y, r: t.r ?? 30, side: t.side })),
      ink: page.things.flatMap(ink),
    });
    if (seen.length > LATE + 1) seen.shift();
    const now = open(seen[0]);
    const held = [];
    const mine = page.side === "back" ? 1 : 0;
    // While there is red about, wherever was shown is still where it is going to be.
    if (now.omens.length) [shown, since] = [now.omens, 0];
    else since++;
    const going = since > 0 && since < 45 && now.edges.some((e) => e.length) ? shown : [];
    const danger = (x, y, side) => {
      let worst = 0;
      for (const o of [...now.omens, ...going, ...now.ink])
        if (on(o.side, side)) worst = Math.max(worst, into(o.shape, x, y) * (0.5 + o.t));
      for (const q of now.edges[side === "back" ? 1 : 0]) {
        const d = from([q.x, q.y], [q.x2 ?? q.x, q.y2 ?? q.y], x, y);
        worst = Math.max(worst, (q.r + 60 - d) * 2);
      }
      for (const t of now.things)
        if (on(t.side, side) && t.x !== undefined) worst = Math.max(worst, t.r + 44 - Math.hypot(t.x - x, t.y - y));
      // Nothing to stand on is as bad as anything.
      const slabs = page.leaves.filter((s) => on(s.side, side));
      if (!slabs.some((s) => x > s.x - 14 && x < s.x + s.w + 14 && s.y > y - 10)) worst = Math.max(worst, 40);
      return worst;
    };
    if (p.ground) seat = 0;
    swing--;
    jump--;
    dash--;
    sure--;
    const up = afloat(now, p, page);
    if (up) return up;
    const next = coming(now.edges[mine], p);
    if (next && next.s < 0.36 && p.ground && vault <= 0) vault = next.top < 745 ? 30 : 15;
    if (vault > 0) {
      // Up; let go; and up again.
      const press = vault-- !== 15;
      return press ? ["jump"] : [];
    }
    const here = danger(p.x + p.vx * 0.08, p.y, page.side);
    const there = danger(p.x, p.y, mine ? "front" : "back");
    const [body] = now.body[mine];
    const worn = progress.worn[page.side];
    const { carried } = inside;
    /** How long there is before the worst of what is here comes down, from 1 to 0, as far as it can see. */
    const due = Math.max(0, ...now.omens.filter((o) => on(o.side, page.side) && into(o.shape, p.x, p.y) > 0).map((o) => o.t));
    if (here > 0 && due > 0) {
      const LAST = 0.62;
      // Stand there until it is nearly on you, and then not.
      if (worn === "corrugate" && !carried.chew && p.dash.ready && there <= 0) return due > LAST ? ["dash"] : [];
      if (worn === "board" && p.blade.still > 0.4) {
        const from = now.body[mine][0] ?? now;
        return due > LAST ? [from.x > p.x ? "right" : "left", "slash"] : [];
      }
    }
    const through = worn === "spill" ? now.body[1 - mine][0] : null;
    const target = (on(now.side, page.side) && body) || through;
    if (here > 0 && worn === "lid") jump = Math.min(jump, 0);
    // Somebody who is too high up to get on top of has to be gone for like anybody else.
    if (here <= 0 && target && (worn === "lid" || (worn === "post" && target.y > 470 && tried++ % 300 < 170))) {
      const dx = target.x - p.x;
      const held = [];
      const near = worn === "post" ? 12 : target.r + 40;
      if (Math.abs(dx) > near) held.push(dx > 0 ? "right" : "left");
      const free = danger(p.x + Math.sign(dx) * 70, p.y, page.side) <= 0;
      if (!free) held.length = 0;
      const d = Math.hypot(dx, target.y - p.y);
      if (worn === "post" && Math.abs(dx) < 260) {
        // Up, up again, and then down on to them.
        if (p.ground || (p.hasDouble && p.vy > -60 && p.y > target.y - 330)) jump = jump > 0 ? jump : 14;
        if (!p.ground && p.vy > 0 && p.y < target.y - 30) held.push("down", ...(d < target.r + 96 && swing <= 0 ? ["slash"] : []));
      } else if (worn === "lid" && Math.abs(dx) < 260) {
        if (p.ground && target.y < p.y - 20) jump = 16;
        if (!p.ground && p.vy > 0) jump = d < target.r + 110 ? 2 : 0;
        if (d < target.r + 92 && swing <= 0) held.push(dx > 0 ? "right" : "left", "slash");
      } else if (d < target.r + 92 && swing <= 0) held.push(dx > 0 ? "right" : "left", "slash");
      if (held.includes("slash")) swing = Math.round(16 + 10 / skill);
      if (p.y > 850 && !p.ground && jump <= 0) jump = 14;
      if (jump > 0) held.push("jump");
      return held;
    }
    const reach = target;
    const long = worn === "workbasket" ? 34 : 0;
    if (here > 0) {
      const left = danger(p.x - 150, p.y, page.side) + danger(p.x - 90, p.y, page.side) / 2;
      const right = danger(p.x + 150, p.y, page.side) + danger(p.x + 90, p.y, page.side) / 2;
      if (p.dash.ready && dash <= 0 && there < here * 0.4 && here > 30) {
        held.push("dash");
        dash = 20;
      }
      if (sure <= 0) {
        const lean = danger(p.x - 40, p.y, page.side) - danger(p.x + 40, p.y, page.side);
        if (left !== right) flee = left < right ? -1 : 1;
        else flee = lean ? (lean < 0 ? -1 : 1) : p.x > 500 ? -1 : 1;
        sure = 12;
      }
      held.push(flee < 0 ? "left" : "right");
      if (left > 0 && right > 0 && jump <= 0 && (!due || skill < 0.5)) jump = 16;
    } else if (reach) {
      if (swing === -1 || Math.random() < 0.02) aim = (Math.random() + Math.random() - 1) * OFF;
      // Somebody who is steel in front has to be got round behind, and then it is the near end of the soft of them that is wanted.
      const { steel } = now;
      const behind = !steel || (p.x - target.x) * steel < 0;
      const dx = (steel && !behind ? target.x - steel * 90 : target.x) + aim - p.x;
      const gap = steel && !behind ? 10 : target.r + 26 + long * 1.7;
      const way = Math.sign(dx);
      if (Math.abs(dx) > gap) {
        if (danger(p.x + way * 90, p.y, page.side) <= 0) held.push(way > 0 ? "right" : "left");
        // No floor that way. There may be some on the other side.
        else if (p.dash.ready && dash <= 0 && [60, 168].every((d) => danger(p.x + way * d, p.y, mine ? "front" : "back") <= 0)) {
          held.push(way > 0 ? "right" : "left", "dash");
          dash = 24;
        }
      }
      if (target.y < p.y - 120 && Math.abs(dx) < 220 && jump <= 0) jump = 18;
      // And nobody likes to be bounced on, over and over.
      const above = target.y > p.y + 60;
      if (steel && above && seat >= 2) held.push(p.x < 500 ? "right" : "left");
      else if (swing <= 0 && (behind || above) && Math.hypot(target.x - p.x, target.y - p.y) < target.r + 92 + long) {
        if (target.y < p.y - 70) held.push("up");
        else if (above) {
          held.push("down");
          seat++;
        } else if (Math.abs(dx) > 8 && !held.includes("left") && !held.includes("right")) held.push(dx > 0 ? "right" : "left");
        held.push("slash");
        swing = Math.round(16 + 10 / skill);
      }
    } else if (
      !now.none &&
      now.side !== page.side &&
      now.side !== "both" &&
      p.dash.ready &&
      dash <= 0 &&
      there <= 0 &&
      Math.random() < 0.04 * Math.sqrt(skill)
    ) {
      const lands = (d) => danger(p.x + d * 168, p.y, mine ? "front" : "back") <= 0;
      const way = p.x < 500 ? 1 : -1;
      const to = [way, -way].find(lands);
      if (to) {
        held.push(to > 0 ? "right" : "left", "dash");
        dash = 30;
      }
    } else if (now.none) {
      // Nothing to go for, and all the time there is to get back to the middle.
      const off = 500 - p.x;
      if (Math.abs(off) > 120 && danger(p.x + Math.sign(off) * 90, p.y, page.side) <= 0) held.push(off > 0 ? "right" : "left");
    } else if (now.side !== page.side && body === undefined) {
      // They are on the other side, with their back to somewhere, and there is all of this side to get there by.
      const [it] = now.body[1 - mine];
      const dx = it ? it.x - (now.steel ?? 0) * 200 - p.x : 0;
      if (Math.abs(dx) > 40 && danger(p.x + Math.sign(dx) * 90, p.y, page.side) <= 0) held.push(dx > 0 ? "right" : "left");
    }
    if (p.y > 850 && !p.ground && jump <= 0) jump = 14;
    if (jump > 0) held.push("jump");
    return held;
  };
};

/** And somebody who has put the thing down on the button: stands there, and swings. Nobody should be beaten by that. */
window.makeIdler = (x) => {
  const { game: g } = window.__BOX__;
  let n = 0;
  return () => {
    n++;
    const off = x - g.player.x;
    // Only as far as that place, once.
    if (n < 90 && Math.abs(off) > 14) return [off > 0 ? "right" : "left"];
    return n % 16 < 3 ? ["slash"] : [];
  };
};

/** And three who would sooner not come down: one who bounces on their heads, one who kicks up the wall, and one who sits on a brad. */
window.makePercher = (how) => {
  const { game: g } = window.__BOX__;
  let n = 0;
  return () => {
    n++;
    const { player: p, inside } = g;
    const { boss: b, page } = inside;
    if (!b) return [];
    const held = [];
    if (how === "wall") return n % 24 < 12 ? ["left", "jump"] : ["left"];
    const brad = page.brads.find((q) => q.x < 500);
    const x = how === "head" ? b.x : (brad?.x ?? 220);
    const y = how === "head" ? b.y - 60 : (brad?.y ?? 500);
    if (Math.abs(x - p.x) > 12) held.push(x > p.x ? "right" : "left");
    if (p.y < y - 20) {
      held.push("down");
      if (p.vy > 0 && y - p.y < 130 && n % 3 === 0) held.push("slash");
    } else if (n % 26 < 13) held.push("jump");
    if (how === "head" && b.pose.side !== "both" && b.pose.side !== page.side && n % 40 === 0) held.push("dash");
    return held;
  };
};

/** And one who plays as well as anybody, and has never found out what a dash does in here. */
window.makeStayer = (skill) => {
  const hand = window.makeHand(skill);
  return () => hand().filter((k) => k !== "dash");
};

/** Somebody who only walks up to them and swings; and somebody who does that and presses everything else as well. */
window.makeWalker = (how) => {
  const { game: g } = window.__BOX__;
  let n = 0;
  return () => {
    n++;
    const { player: p, inside } = g;
    const { boss: b, page } = inside;
    if (!b) return [];
    const [it] = b.body(page.side);
    const x = it?.x ?? b.x;
    const held = Math.abs(x - p.x) > 46 ? [x > p.x ? "right" : "left"] : [];
    if (n % 16 < 3) held.push(x > p.x ? "right" : "left", "slash");
    if (how === "mash") {
      if (n % 34 < 12) held.push("jump");
      if (n % 53 === 0) held.push("dash");
      if (!p.ground && it && it.y > p.y + 50) held.push("down");
    }
    return held;
  };
};
