/*
 * Proves every level can be finished: a best-first search plays the real simulation
 * with keyboard-style inputs from the start flag to the exit.
 * Usage: node tests/autopilot.js [levelNumber]
 */
const EG = require('./load');
const { World, C } = EG;

const ACTIONS = [
  { right: true }, { right: true, jump: true }, {}, { jump: true },
  { left: true }, { left: true, jump: true }
];
const HOLD = 12; // simulation steps per decision (0.1 s)

class Heap {
  constructor() { this.a = []; }
  push(v, k) {
    const a = this.a; a.push([k, v]); let i = a.length - 1;
    while (i) { const p = (i - 1) >> 1; if (a[p][0] >= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        let l = i * 2 + 1, m = i;
        if (l < a.length && a[l][0] > a[m][0]) m = l;
        if (l + 1 < a.length && a[l + 1][0] > a[m][0]) m = l + 1;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top && top[1];
  }
}

/* Boss fight: react only to what a player can see on screen. */
function bossPolicy(w) {
  const p = w.player, b = w.boss, d = EG.LEVELS[w.index].boss;
  const dx = b.x - p.x, toward = dx > 0 ? { right: true } : { left: true };
  if (b.dead) return { right: true };
  const wave = w.waves.find((s) => (p.x - s.x) * s.dir > -10 && Math.abs(p.x - s.x) < 100);
  if (wave) return { jump: true, [dx > 0 ? 'left' : 'right']: Math.abs(dx) < 200 };
  if (!p.grounded && p.jumpHeld) {
    if (b.state === 'dizzy') return Object.assign({ jump: true }, Math.abs(dx) > 8 ? toward : {});
    return { jump: true };
  }
  if (b.state === 'dizzy') return Math.abs(dx) < 165 && Math.abs(dx) > 100 && p.grounded ? Object.assign({ jump: true }, toward) : Math.abs(dx) <= 100 ? (dx > 0 ? { left: true } : { right: true }) : toward;
  // Keep a safe distance; if pinned against a wall, vault over the Warden.
  const cornered = (p.x < d.min + 60 && dx > 0) || (p.x > d.max - 40 && dx < 0);
  if (cornered && Math.abs(dx) < 200) return Object.assign({ jump: Math.abs(dx) < 180 }, toward);
  if (Math.abs(dx) < 260) return dx > 0 ? { left: true } : { right: true };
  if (Math.abs(dx) > 340) return toward;
  return {};
}

function solve(index, limit = 400000) {
  const L = EG.LEVELS[index];
  const start = World.create(index);
  const open = new Heap(), seen = new Set();
  open.push({ w: start, path: null }, 0);
  let expanded = 0, furthest = 0;

  const score = (w) => {
    const b = w.boss;
    let s = w.player.x - w.time * 12 - w.damage * 500;
    s += w.buttons.filter(Boolean).length * 12000;
    // While a switch is still up, the goal is to get behind its crate and push.
    w.crates.forEach((c, i) => {
      if (w.buttons[i] || w.player.x < c.hx - 500) return;
      const behind = c.x - 52;
      s = behind - Math.abs(w.player.x - behind) - w.time * 12 + (c.x - c.hx) * 6;
    });
    if (b && b.state !== 'sleep') s += (3 - b.hp) * 4000 - (b.dead ? 0 : Math.abs(w.player.x - b.x) * 0.8) + (b.dead ? 2000 : 0) + w.time * 6;
    s += w.gates.reduce((a, g) => a + g * 800, 0);
    return s;
  };
  const key = (w) => {
    const p = w.player, b = w.boss;
    return [p.x / 14 | 0, p.y / 14 | 0, p.vx / 100 | 0, p.vy / 150 | 0, p.grounded | 0, w.time * 2 | 0,
      w.crates.map((c) => c.x / 20 | 0).join(), w.buttons.join(), b ? `${b.hp}${b.state}${b.x / 60 | 0}` : ''].join('|');
  };

  while (expanded < limit) {
    const node = open.pop();
    if (!node) break;
    expanded++;
    for (let a = 0; a < ACTIONS.length; a++) {
      const w = structuredClone(node.w);
      for (let i = 0; i < HOLD && !w.won; i++) World.step(w, ACTIONS[a], C.STEP);
      w.events.length = 0;
      if (w.damage > 0) continue; // demand a clean, damage-free run
      // Once the Warden wakes, hand over to the boss strategy.
      if (w.boss && w.boss.state !== 'sleep') {
        const inputs = [];
        for (let i = 0; i < 120 * 120 && !w.won && !w.over; i++) {
          const act = bossPolicy(w);
          World.step(w, act, C.STEP);
          inputs.push(act);
          w.events.length = 0;
        }
        if (w.won) return { ok: true, world: w, expanded };
        continue;
      }
      furthest = Math.max(furthest, w.player.x);
      const path = { a, prev: node.path };
      if (w.won) {
        const acts = [];
        for (let n = path; n; n = n.prev) acts.push(n.a);
        return { ok: true, world: w, inputs: acts.reverse(), expanded };
      }
      const k = key(w);
      if (seen.has(k)) continue;
      seen.add(k);
      open.push({ w, path }, score(w));
    }
  }
  return { ok: false, furthest, expanded };
}

module.exports = { solve, bossPolicy, ACTIONS, HOLD };

if (require.main === module) {
  const only = Number(process.argv[2]) - 1;
  let failed = false;
  EG.LEVELS.forEach((L, i) => {
    if (only >= 0 && only !== i) return;
    const r = solve(i);
    failed = failed || !r.ok;
    console.log(r.ok
      ? `PASS level ${i + 1} "${L.name}": finished in ${r.world.time.toFixed(1)}s, ${r.world.damage} hits taken, ${r.world.collected}/${L.sparks.length} sparks, boss ${r.world.boss ? 'defeated' : 'n/a'}`
      : `FAIL level ${i + 1} "${L.name}": stuck around x=${Math.round(r.furthest)} after ${r.expanded} states`);
  });
  process.exit(failed ? 1 : 0);
}
