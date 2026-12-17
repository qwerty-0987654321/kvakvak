/*
 * Ember Roll — game simulation. No DOM access, so it also runs under Node for tests.
 * A "world" is plain data (safe to structuredClone); the level definition is read-only.
 */
(function (root) {
  'use strict';
  const EG = root.EG;
  const C = EG.C;
  const { clamp, TAU } = EG;

  const SIZES = { walker: [46, 36], spiker: [46, 38], hopper: [42, 36], bat: [46, 28] };

  function makeEnemy(d, i) {
    const [w, h] = SIZES[d.type];
    return { type: d.type, x: d.x, y: d.y, homeY: d.y, min: d.min, max: d.max, w, h, dir: i % 2 ? 1 : -1, vy: 0, t: i * 0.7, dead: 0, squash: 0 };
  }

  function makeBoss(d) {
    if (!d) return null;
    return { x: d.x, y: d.y, w: 108, h: 92, vx: 0, vy: 0, hp: 3, state: 'sleep', t: 0, dir: -1, dead: 0, flash: 0 };
  }

  const list = (a) => a || [];

  function create(index) {
    const L = EG.LEVELS[index];
    const w = {
      index, time: 0, won: false, over: false, events: [],
      hearts: C.HEARTS, falls: 0, damage: 0, collected: 0,
      player: null,
      respawn: { x: L.start[0], y: L.start[1] },
      checkpoint: -1,
      sparks: list(L.sparks).map(() => 0),
      enemies: list(L.enemies).map(makeEnemy),
      crates: [], movers: [], crumbles: [], waves: [],
      springs: list(L.springs).map(() => 0),
      buttons: list(L.buttons).map(() => false),
      gates: list(L.gates).map(() => 0),
      boss: makeBoss(L.boss)
    };
    resetProps(w, L);
    w.player = newPlayer(w.respawn);
    return w;
  }

  function newPlayer(p) {
    return { x: p.x, y: p.y, vx: 0, vy: 0, angle: 0, grounded: false, nx: 0, ny: -1, coyote: 0, buffer: 0, jumping: false, jumpHeld: false, inv: 0, squash: 0, dead: 0, face: 1 };
  }

  function resetProps(w, L) {
    w.crates = list(L.crates).map(([x, y]) => ({ x, y, w: 56, h: 56, vx: 0, vy: 0, hx: x, hy: y }));
    w.crumbles = list(L.crumbles).map(() => ({ timer: -1, fall: 0, vy: 0, back: 0 }));
    w.movers = list(L.movers).map((m) => moverAt(m, w.time));
    w.waves = [];
  }

  function moverAt(m, t) {
    const a = ((t / m.period + m.phase) % 1) * TAU;
    const k = (1 - Math.cos(a)) / 2;
    const dk = (Math.sin(a) * Math.PI) / m.period;
    return { x: m.x + m.dx * k, y: m.y + m.dy * k, vx: m.dx * dk, vy: m.dy * dk };
  }

  const oscillate = (o, t) => {
    const k = (1 - Math.cos(((t / o.period + o.phase) % 1) * TAU)) / 2;
    return { x: o.x + o.dx * k, y: o.y + o.dy * k };
  };
  const hammerHead = (h, t) => {
    const a = Math.sin((t / h.period + h.phase) * TAU) * h.amp;
    return { x: h.x + Math.sin(a) * h.len, y: h.y + Math.cos(a) * h.len, a };
  };

  /* ---------- solid geometry ---------- */
  const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

  function colliders(w, x0, x1) {
    const L = EG.LEVELS[w.index];
    const out = [];
    const add = (x, y, width, h, sx = 0, sy = 0, tag = null, i = 0) => {
      if (x + width < x0 || x > x1) return;
      out.push({ pts: rectPts(x, y, width, h), sx, sy, tag, i });
    };
    for (const s of L.solids) {
      if (!s.bounds) {
        const xs = s.pts.map((p) => p[0]);
        s.bounds = [Math.min(...xs), Math.max(...xs)];
      }
      if (s.bounds[1] < x0 || s.bounds[0] > x1) continue;
      out.push({ pts: s.pts, sx: 0, sy: 0, oneWay: s.oneWay });
    }
    w.movers.forEach((m, i) => add(m.x, m.y, L.movers[i].w, L.movers[i].h, m.vx, m.vy));
    w.crumbles.forEach((c, i) => {
      const d = L.crumbles[i];
      if (c.fall === 0) add(d.x, d.y, d.w, d.h, 0, 0, 'crumble', i);
    });
    list(L.conveyors).forEach((c) => add(c.x, c.y, c.w, c.h, c.speed, 0, 'belt'));
    list(L.gates).forEach((g, i) => {
      const h = g.h * (1 - w.gates[i]);
      if (h > 2) add(g.x - 18, g.y - g.h, 36, h);
    });
    w.crates.forEach((c, i) => add(c.x - c.w / 2, c.y - c.h, c.w, c.h, c.vx, 0, 'crate', i));
    return out;
  }

  /* Closest point on a polygon outline and whether (px,py) is inside it. */
  function closest(pts, px, py) {
    let best = Infinity, bx = 0, by = 0, ex = 0, ey = 0, inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], cx = pts[i][0], cy = pts[i][1];
      const dx = cx - ax, dy = cy - ay;
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const qx = ax + dx * t, qy = ay + dy * t;
      const d = (px - qx) * (px - qx) + (py - qy) * (py - qy);
      if (d < best) { best = d; bx = qx; by = qy; ex = dx; ey = dy; }
      if ((cy > py) !== (ay > py) && px < ((ax - cx) * (py - cy)) / (ay - cy) + cx) inside = !inside;
    }
    return { d: Math.sqrt(best), x: bx, y: by, ex, ey, inside };
  }

  /* Pushes the ball out of one collider. Returns contact normal or null. */
  function resolve(p, col, prevBottom) {
    if (col.oneWay && (p.vy < 0 || prevBottom > col.pts[0][1] + 6)) return null;
    const r = C.RADIUS;
    const c = closest(col.pts, p.x, p.y);
    if (!c.inside && c.d >= r) return null;
    let nx, ny, depth;
    if (c.d > 1e-4) {
      const s = c.inside ? -1 : 1;
      nx = ((p.x - c.x) / c.d) * s;
      ny = ((p.y - c.y) / c.d) * s;
      depth = c.inside ? r + c.d : r - c.d;
    } else {
      const len = Math.hypot(c.ex, c.ey) || 1;
      nx = c.ey / len; ny = -c.ex / len; depth = r;
    }
    p.x += nx * depth;
    p.y += ny * depth;
    const vn = (p.vx - col.sx) * nx + (p.vy - col.sy) * ny;
    if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; }
    return { nx, ny, impact: -vn };
  }

  /* Highest walkable surface under x, at or below y - 1. */
  function floorAt(cols, x, y, slack, skipCrate) {
    let best = Infinity;
    for (const col of cols) {
      if (col.tag === 'crate' && col.i === skipCrate) continue;
      const pts = col.pts;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[j], [bx, by] = pts[i];
        if (bx <= ax || x < ax || x > bx) continue; // only left-to-right (top) edges
        const sy = ay + ((by - ay) * (x - ax)) / (bx - ax);
        if (sy >= y - slack && sy < best) best = sy;
      }
    }
    return best;
  }

  const emit = (w, type, x, y, extra) => w.events.push(Object.assign({ type, x, y }, extra));

  /* ---------- damage & respawn ---------- */
  function hurt(w, fromX) {
    const p = w.player;
    if (p.inv > 0 || p.dead > 0 || w.won) return;
    w.hearts--; w.damage++;
    emit(w, 'hurt', p.x, p.y);
    if (w.hearts <= 0) return die(w);
    p.inv = 1.4;
    p.vx = (p.x < fromX ? -1 : 1) * 260;
    p.vy = -420;
    p.jumping = false; p.grounded = false; p.coyote = 0;
  }

  function die(w) {
    const p = w.player;
    if (p.dead > 0) return;
    p.dead = 0.9;
    emit(w, 'die', p.x, p.y);
  }

  function fallOut(w) {
    if (w.player.dead > 0) return;
    w.hearts--; w.damage++; w.falls++;
    die(w);
  }

  function respawn(w) {
    const L = EG.LEVELS[w.index];
    if (w.hearts <= 0) { w.over = true; return; }
    resetProps(w, L);
    if (w.boss && !w.boss.dead) w.boss = makeBoss(L.boss);
    w.player = newPlayer(w.respawn);
    w.player.inv = 1.2;
    emit(w, 'respawn', w.player.x, w.player.y);
  }

  /* ---------- main step ---------- */
  function step(w, input, dt) {
    if (w.won || w.over) return;
    const L = EG.LEVELS[w.index];
    const p = w.player;
    w.time += dt;

    // Moving platforms follow a pure function of time.
    let carry = -1;
    w.movers.forEach((m, i) => {
      const d = L.movers[i];
      const n = moverAt(d, w.time);
      if (p.grounded && p.x > m.x - 8 && p.x < m.x + d.w + 8 && Math.abs(p.y + C.RADIUS - m.y) < 6) carry = i;
      if (carry === i) { p.x += n.x - m.x; p.y += n.y - m.y; }
      w.movers[i] = n;
    });

    w.gates.forEach((g, i) => {
      const id = L.gates[i].id;
      const open = id === 'boss' ? w.boss && w.boss.dead > 0 : list(L.buttons).some((b, k) => b.id === id && w.buttons[k]);
      if (open) w.gates[i] = Math.min(1, g + dt * 1.2);
    });

    stepCrumbles(w, L, dt);
    stepCrates(w, L, dt);

    if (p.dead > 0) {
      p.dead -= dt;
      stepEnemies(w, dt);
      if (p.dead <= 0) respawn(w);
      return;
    }

    movePlayer(w, L, input, dt, carry >= 0);
    stepEnemies(w, dt);
    stepBoss(w, L, dt);
    interact(w, L);
  }

  function movePlayer(w, L, input, dt, riding) {
    const p = w.player;
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (move) p.face = move;
    p.inv = Math.max(0, p.inv - dt);
    p.squash *= Math.pow(0.001, dt);

    if (input.jump && !p.jumpHeld) p.buffer = C.BUFFER;
    p.jumpHeld = !!input.jump;

    const sx = p.grounded && !riding ? p.sx || 0 : 0;
    // Acceleration is applied relative to the surface (conveyor belts add their speed).
    let rel = p.vx - sx;
    if (move) {
      const acc = p.grounded ? C.GROUND_ACCEL : C.AIR_ACCEL;
      if (rel * move < C.MAX_SPEED) rel = move * Math.min(C.MAX_SPEED, rel * move + acc * (rel * move < 0 ? 1.7 : 1) * dt);
    } else {
      const f = (p.grounded ? C.GROUND_FRICTION : C.AIR_DRAG) * dt;
      rel = Math.abs(rel) <= f ? 0 : rel - Math.sign(rel) * f;
    }
    p.vx = rel + sx;

    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -C.JUMP_SPEED;
      p.buffer = 0; p.coyote = 0; p.jumping = true; p.grounded = false;
      p.squash = -0.25;
      emit(w, 'jump', p.x, p.y + C.RADIUS);
    }
    p.buffer -= dt;
    if (p.jumping && !input.jump && p.vy < -260) p.vy = -260; // short hop
    if (p.vy > 0) p.jumping = false;

    // Gentle slopes should not make an idle ball slide away.
    const resting = p.grounded && !move && p.ny < -0.8;
    p.vy = Math.min(C.MAX_FALL, p.vy + C.GRAVITY * dt);
    const prevBottom = p.y + C.RADIUS;
    const startX = p.x;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const cols = colliders(w, p.x - 80, p.x + 80);
    const wasGrounded = p.grounded;
    let ground = null;
    for (let pass = 0; pass < 2; pass++) {
      for (const col of cols) {
        if (col.tag === 'crate') {
          const c = w.crates[col.i];
          const side = p.y > c.y - c.h + 6 && p.y < c.y + 6;
          if (side && move && Math.sign(c.x - p.x) === move && Math.abs(p.x - c.x) < c.w / 2 + C.RADIUS + 1) {
            c.vx = move * 130;
          }
        }
        const hit = resolve(p, col, prevBottom);
        if (!hit) continue;
        if (hit.ny < -0.55) {
          if (!ground || hit.ny < ground.ny) ground = { nx: hit.nx, ny: hit.ny, sx: col.sx, sy: col.sy };
          if (hit.impact > 330) { p.squash = Math.min(0.3, hit.impact / 2600); emit(w, 'land', p.x, p.y + C.RADIUS, { power: hit.impact }); }
          if (col.tag === 'crumble') {
            const c = w.crumbles[col.i];
            if (c.timer < 0) { c.timer = 0.45; emit(w, 'crack', p.x, p.y + C.RADIUS); }
          }
        } else if (hit.ny > 0.7) p.jumping = false;
      }
    }

    // Stay glued to ramps when rolling downhill.
    if (!ground && wasGrounded && !p.jumping && p.vy >= 0) {
      const fy = floorAt(cols, p.x, p.y, 0, -1);
      if (fy - (p.y + C.RADIUS) < 9) {
        p.y = fy - C.RADIUS; p.vy = 0;
        ground = { nx: 0, ny: -1, sx: p.sx || 0, sy: 0 };
      }
    }

    p.grounded = !!ground;
    if (ground) {
      p.nx = ground.nx; p.ny = ground.ny; p.sx = ground.sx;
      p.coyote = C.COYOTE;
      if (resting && !ground.sx && !riding) { p.x = startX; p.vx = 0; p.vy = 0; }
    } else p.coyote -= dt;

    p.x = clamp(p.x, C.RADIUS, L.width - C.RADIUS);
    p.angle += ((p.vx - (p.grounded ? p.sx || 0 : 0)) * dt) / C.RADIUS;
  }

  function stepCrumbles(w, L, dt) {
    w.crumbles.forEach((c, i) => {
      if (c.timer > 0) {
        c.timer -= dt;
        if (c.timer <= 0) { c.timer = 0; c.fall = 0.001; c.back = 3.2; }
      }
      if (c.fall > 0) {
        c.vy += C.GRAVITY * 0.6 * dt;
        c.fall += c.vy * dt;
        c.back -= dt;
        const d = L.crumbles[i], p = w.player;
        const clear = Math.abs(p.x - (d.x + d.w / 2)) > d.w / 2 + 30 || p.y < d.y - 80;
        if (c.back <= 0 && clear) Object.assign(c, { timer: -1, fall: 0, vy: 0, back: 0 });
      }
    });
  }

  function stepCrates(w, L, dt) {
    w.crates.forEach((c, i) => {
      const cols = colliders(w, c.x - 100, c.x + 100).filter((k) => !(k.tag === 'crate' && k.i === i));
      let nx = c.x + c.vx * dt;
      // Side blocking: probe the leading edge against solid volumes.
      const lead = nx + (Math.sign(c.vx) * c.w) / 2;
      if (c.vx && cols.some((k) => !k.oneWay && closest(k.pts, lead, c.y - c.h / 2).inside)) { nx = c.x; c.vx = 0; }
      c.x = nx;
      c.vy = Math.min(C.MAX_FALL, c.vy + C.GRAVITY * dt);
      let ny = c.y + c.vy * dt;
      const fy = Math.min(...[-c.w / 2 + 6, 0, c.w / 2 - 6].map((o) => floorAt(cols, c.x + o, c.y, 8, i)));
      if (ny >= fy) { ny = fy; c.vy = 0; }
      c.y = ny;
      c.vx *= Math.pow(0.0005, dt);
      if (Math.abs(c.vx) < 4) c.vx = 0;
      if (c.y > L.height - 100) { c.x = c.hx; c.y = c.hy; c.vx = c.vy = 0; }
      list(L.buttons).forEach((b, k) => {
        if (!w.buttons[k] && Math.abs(c.x - b.x) < 40 && Math.abs(c.y - b.y) < 8) {
          w.buttons[k] = true;
          emit(w, 'switch', b.x, b.y);
        }
      });
    });
  }

  function stepEnemies(w, dt) {
    const L = EG.LEVELS[w.index];
    for (const e of w.enemies) {
      if (e.dead) { e.dead += dt; continue; }
      e.t += dt;
      const speed = { walker: 62, spiker: 48, hopper: 80, bat: 85 }[e.type];
      if (e.type === 'hopper') {
        if (e.y >= e.homeY && e.t > 1.3) { e.vy = -520; e.t = 0; }
        e.vy += C.GRAVITY * dt;
        e.y = Math.min(e.homeY, e.y + e.vy * dt);
        if (e.y >= e.homeY) e.vy = 0; else e.x += e.dir * speed * dt;
      } else {
        e.x += e.dir * speed * dt;
        if (e.type === 'bat') e.y = e.homeY + Math.sin(e.t * 2.6) * 38;
      }
      // Crates block enemies too.
      for (const c of w.crates) {
        if (Math.abs(c.x - e.x) < (c.w + e.w) / 2 && e.y > c.y - c.h && e.y - e.h < c.y) e.dir = e.x < c.x ? -1 : 1;
      }
      if (e.x < e.min) { e.x = e.min; e.dir = 1; }
      if (e.x > e.max) { e.x = e.max; e.dir = -1; }
    }
    void L;
  }

  function stepBoss(w, L, dt) {
    const b = w.boss;
    if (!b) return;
    const d = L.boss, p = w.player;
    b.flash = Math.max(0, b.flash - dt);
    for (const s of w.waves) { s.x += s.dir * 300 * dt; s.life -= dt; }
    w.waves = w.waves.filter((s) => s.life > 0 && s.x > d.min - 80 && s.x < d.max + 80);
    if (b.dead) { b.dead += dt; return; }
    b.t += dt;
    const go = (state) => { b.state = state; b.t = 0; };
    const rage = 3 - b.hp;
    if (b.state === 'sleep') {
      if (p.x > d.trigger) { go('walk'); emit(w, 'roar', b.x, b.y); }
    } else if (b.state === 'walk') {
      b.dir = p.x < b.x ? -1 : 1;
      b.x += b.dir * (80 + rage * 30) * dt;
      if (b.t > 2.2 - rage * 0.4) go('windup');
    } else if (b.state === 'windup') {
      if (b.t > 0.6) {
        b.vy = -760;
        b.vx = clamp((p.x - b.x) / 0.84, -380, 380);
        go('leap');
      }
    } else if (b.state === 'leap') {
      b.vy += C.GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= d.y) {
        b.y = d.y; b.vy = 0;
        w.waves.push({ x: b.x - 50, y: d.y, dir: -1, life: 1.6 }, { x: b.x + 50, y: d.y, dir: 1, life: 1.6 });
        emit(w, 'slam', b.x, b.y);
        go('dizzy');
      }
    } else if (b.state === 'dizzy') {
      if (b.t > 2.8 - rage * 0.3) go('walk');
    } else if (b.state === 'recover') {
      if (b.t > 1.1) go('walk');
    }
    b.x = clamp(b.x, d.min, d.max);
  }

  const circleRect = (px, py, r, x, y, w, h) => {
    const dx = px - clamp(px, x, x + w), dy = py - clamp(py, y, y + h);
    return dx * dx + dy * dy < r * r;
  };

  function bounce(w, high) {
    const p = w.player;
    p.vy = high ? -C.JUMP_SPEED : -470;
    p.jumping = !!high; p.grounded = false; p.coyote = 0;
    p.squash = -0.2;
  }

  function interact(w, L) {
    const p = w.player, r = C.RADIUS, t = w.time;

    list(L.sparks).forEach(([x, y], i) => {
      if (!w.sparks[i] && (p.x - x) ** 2 + (p.y - y) ** 2 < (r + 14) ** 2) {
        w.sparks[i] = 1; w.collected++;
        emit(w, 'spark', x, y);
      }
    });

    list(L.checkpoints).forEach(([x, y], i) => {
      if (i > w.checkpoint && Math.abs(p.x - x) < 40 && p.y > y - 130 && p.y < y + 10) {
        w.checkpoint = i;
        w.respawn = { x, y: y - r - 2 };
        w.hearts = C.HEARTS;
        emit(w, 'checkpoint', x, y);
      }
    });

    list(L.springs).forEach((s, i) => {
      w.springs[i] = Math.max(0, w.springs[i] - C.STEP * 3);
      if (p.vy >= 0 && Math.abs(p.x - s.x) < 34 && p.y + r > s.y - 22 && p.y + r < s.y + 12) {
        p.vy = -s.power; p.jumping = false; p.grounded = false; p.coyote = 0; p.squash = -0.35;
        w.springs[i] = 1;
        emit(w, 'spring', s.x, s.y);
      }
    });

    for (const s of list(L.spikes)) if (circleRect(p.x, p.y, r - 5, s.x, s.y - 20, s.w, 20)) hurt(w, s.x + s.w / 2);
    for (const s of list(L.saws)) {
      const c = oscillate(s, t);
      if (Math.hypot(p.x - c.x, p.y - c.y) < r + s.r - 8) hurt(w, c.x);
    }
    for (const h of list(L.hammers)) {
      const c = hammerHead(h, t);
      if (Math.hypot(p.x - c.x, p.y - c.y) < r + h.r - 7) hurt(w, c.x);
    }

    for (const e of w.enemies) {
      if (e.dead || !circleRect(p.x, p.y, r - 3, e.x - e.w / 2, e.y - e.h, e.w, e.h)) continue;
      const above = p.y < e.y - e.h + 6 && p.vy > 40;
      if (above && e.type !== 'spiker') {
        e.dead = 0.001;
        bounce(w, p.jumpHeld);
        emit(w, 'stomp', e.x, e.y - e.h / 2, { kind: e.type });
      } else hurt(w, e.x);
    }

    const b = w.boss;
    if (b && !b.dead) {
      const h = b.state === 'dizzy' ? 74 : b.h;
      if (circleRect(p.x, p.y, r - 3, b.x - b.w / 2, b.y - h, b.w, h)) {
        const above = p.y < b.y - h + 12 && p.vy > 0;
        if (above) {
          bounce(w, true);
          p.vx = (p.x < b.x ? -1 : 1) * 300;
          if (b.state === 'dizzy') {
            b.hp--; b.flash = 0.6; b.state = 'recover'; b.t = 0;
            emit(w, 'bosshit', b.x, b.y - h);
            if (b.hp <= 0) { b.dead = 0.001; w.waves = []; emit(w, 'bossdown', b.x, b.y - 50); }
          } else emit(w, 'clang', p.x, b.y - h);
        } else if (b.state !== 'recover' && b.state !== 'dizzy') hurt(w, b.x);
        else p.vx = (p.x < b.x ? -1 : 1) * 220;
      }
    }
    for (const s of w.waves) if (circleRect(p.x, p.y, r - 4, s.x - 14, s.y - 34, 28, 34)) hurt(w, s.x);

    for (const q of list(L.liquids)) if (p.x > q.x && p.x < q.x + q.w && p.y + r * 0.4 > q.y) { emit(w, 'splash', p.x, q.y, { kind: q.type }); fallOut(w); return; }
    if (p.y > L.height + 60) { fallOut(w); return; }

    const [gx, gy] = L.goal;
    if (Math.abs(p.x - gx) < 34 && p.y > gy - 110 && p.y < gy + 10 && !(w.boss && !w.boss.dead)) {
      w.won = true;
      emit(w, 'win', gx, gy - 60);
    }
  }

  /* Back to the last flag on request (R). */
  function retry(w) {
    if (w.won || w.over || w.player.dead > 0) return;
    respawn(w);
  }

  function stars(w) {
    const total = EG.LEVELS[w.index].sparks.length;
    return 1 + (w.collected >= Math.ceil(total * 0.8) ? 1 : 0) + (w.damage === 0 ? 1 : 0);
  }

  EG.World = { create, step, retry, stars, oscillate, hammerHead };
})(typeof window !== 'undefined' ? window : globalThis);
