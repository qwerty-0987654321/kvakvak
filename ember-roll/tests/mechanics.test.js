/* Rules of the game, checked against the real simulation. Run: node --test tests/*.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const EG = require('./load');
const { World, C } = EG;

const run = (w, input, seconds) => {
  const events = [];
  for (let i = 0; i < seconds / C.STEP; i++) { World.step(w, input, C.STEP); events.push(...w.events.splice(0).map((e) => e.type)); }
  return events;
};
const at = (level, x, y, extra) => {
  const w = World.create(level);
  Object.assign(w.player, { x, y }, extra);
  return w;
};
const alone = (w, type) => { w.enemies = w.enemies.filter((e) => e.type === type).slice(0, 1); return w.enemies[0]; };

test('a resting ball stays put, on flat ground and on a slope', () => {
  for (const [x, y] of [[200, 560], [600, 535]]) {
    const w = at(0, x, y); w.enemies = [];
    run(w, {}, 1);
    const before = w.player.x;
    run(w, {}, 2);
    assert.ok(Math.abs(w.player.x - before) < 1, `drifted at ${x}`);
    assert.ok(w.player.grounded);
  }
});

test('holding jump goes higher than tapping it', () => {
  const height = (hold) => {
    const w = at(0, 200, 578); run(w, {}, 0.3);
    let top = w.player.y;
    for (let i = 0; i < 120; i++) { World.step(w, { jump: i * C.STEP < hold }, C.STEP); top = Math.min(top, w.player.y); }
    return 578 - top;
  };
  assert.ok(height(1) > 115);
  assert.ok(height(0.05) < height(1) * 0.6);
});

test('walls and level edges are solid', () => {
  const edge = at(0, 40, 578);
  run(edge, { left: true }, 1);
  assert.equal(edge.player.x, C.RADIUS);
  const wall = at(1, 3480, 578); wall.enemies = [];
  EG.LEVELS[1].springs[0].x = -999;
  run(wall, { right: true }, 1);
  EG.LEVELS[1].springs[0].x = 3440;
  assert.ok(wall.player.x <= 3560 - C.RADIUS + 1);
});

test('stomping a grump defeats it; touching its side hurts', () => {
  const w = at(0, 0, 0); const e = alone(w, 'walker');
  Object.assign(w.player, { x: e.x, y: e.y - 90, vy: 100 });
  assert.ok(run(w, {}, 0.3).includes('stomp'));
  assert.equal(w.hearts, 3);
  const s = at(0, 0, 0); const f = alone(s, 'walker');
  Object.assign(s.player, { x: f.x - 36, y: 578 });
  assert.ok(run(s, { right: true }, 0.2).includes('hurt'));
  assert.equal(s.hearts, 2);
});

test('spiky enemies cannot be stomped', () => {
  const w = at(1, 0, 0); const e = alone(w, 'spiker');
  Object.assign(w.player, { x: e.x, y: e.y - 90, vy: 100 });
  run(w, {}, 0.3);
  assert.equal(w.hearts, 2);
  assert.ok(!e.dead);
});

test('spikes, saws and hammers hurt once, then grant a grace period', () => {
  const w = at(0, 4175, 560);
  run(w, {}, 0.5);
  assert.equal(w.hearts, 2);
  const saw = at(3, 3440, 578); saw.enemies = [];
  run(saw, {}, 0.3);
  assert.equal(saw.hearts, 2);
});

test('a checkpoint refills hearts and is where you come back after falling', () => {
  const w = at(0, 2730, 578, {}); w.hearts = 1; w.enemies = [];
  assert.ok(run(w, {}, 0.2).includes('checkpoint'));
  assert.equal(w.hearts, 3);
  Object.assign(w.player, { x: 3580, y: 640 });
  const events = run(w, {}, 1.5);
  assert.ok(events.includes('splash') && events.includes('respawn'));
  assert.equal(w.hearts, 2);
  assert.ok(Math.abs(w.player.x - 2730) < 2);
});

test('losing the last heart ends the run', () => {
  const w = at(0, 1170, 640); w.hearts = 1;
  run(w, {}, 1.5);
  assert.ok(w.over);
});

test('springs launch the ball', () => {
  const w = at(1, 3440, 560);
  let top = 999;
  for (let i = 0; i < 120; i++) { World.step(w, {}, C.STEP); top = Math.min(top, w.player.y); }
  assert.ok(top < 360, `only reached ${top}`);
});

test('cracked ledges fall and later return', () => {
  const w = at(2, 705, 550); w.enemies = [];
  run(w, {}, 0.9);
  assert.ok(w.crumbles[0].fall > 0);
  w.player.x = 200; w.player.y = 578;
  run(w, {}, 4);
  assert.equal(w.crumbles[0].fall, 0);
});

test('conveyor belts carry an idle ball', () => {
  const w = at(3, 800, 560);
  run(w, {}, 0.5);
  assert.ok(w.player.x < 780);
});

test('moving platforms carry the ball', () => {
  const w = at(1, 795, 546);
  run(w, {}, 1.5);
  assert.ok(w.player.grounded && w.player.x > 870);
});

test('pushing the crate onto the switch opens the gate', () => {
  const w = at(1, 1340, 578); w.enemies = [];
  assert.ok(run(w, { right: true }, 3.5).includes('switch'));
  assert.equal(w.gates[0], 1);
});

test('the Warden only takes damage while dizzy, and must fall before the exit works', () => {
  const stomp = (state) => {
    const w = at(4, 4000, 578); w.enemies = [];
    Object.assign(w.boss, { x: 4300, state, t: 0 });
    Object.assign(w.player, { x: 4300, y: state === 'dizzy' ? 490 : 470, vy: 200 });
    run(w, {}, 0.1);
    return w;
  };
  assert.equal(stomp('walk').boss.hp, 3);
  assert.equal(stomp('dizzy').boss.hp, 2);
  const blocked = at(4, 5380, 578);
  run(blocked, {}, 0.2);
  assert.ok(!blocked.won);
  blocked.boss.dead = 1;
  run(blocked, {}, 0.2);
  assert.ok(blocked.won);
});

test('every level has flags, sparks and an exit, and stars are scored', () => {
  assert.equal(EG.LEVELS.length, 5);
  EG.LEVELS.forEach((L, i) => {
    assert.ok(L.checkpoints.length && L.sparks.length && L.goal[0] < L.width, L.name);
    const w = World.create(i);
    w.collected = L.sparks.length;
    assert.equal(World.stars(w), 3);
  });
});
