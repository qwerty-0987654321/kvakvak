/* Ember Roll — draws the world: hero, enemies, props, particles and lighting. */
(function (root) {
  'use strict';
  const EG = root.EG;
  const { TAU, C, clamp, rng, World, Art } = EG;
  const { poly, circle } = Art;

  let parts = [];
  let shake = 0;
  let darkness = null;

  function burst(x, y, n, opts) {
    for (let i = 0; i < n; i++) {
      const a = (opts.angle ?? 0) + (Math.random() - 0.5) * (opts.spread ?? TAU);
      const s = (opts.speed || 160) * (0.35 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: opts.g ?? 700, life: (opts.life || 0.6) * (0.6 + Math.random() * 0.6), t: 0, size: (opts.size || 4) * (0.6 + Math.random() * 0.8), color: opts.colors[(Math.random() * opts.colors.length) | 0] });
    }
    if (parts.length > 500) parts = parts.slice(-500);
  }

  function handle(e) {
    const up = -Math.PI / 2;
    switch (e.type) {
      case 'jump': burst(e.x, e.y, 7, { colors: ['#fff8', '#e8dcc0aa'], angle: up, spread: 2.6, speed: 90, g: 300, size: 4 }); break;
      case 'land': burst(e.x, e.y, Math.min(14, e.power / 60), { colors: ['#fff7', '#d8c8a8aa'], angle: up, spread: 3, speed: 130, g: 400 }); if (e.power > 700) shake = 5; break;
      case 'spark': burst(e.x, e.y, 10, { colors: ['#ffd23f', '#fff6b0', '#ff9f1c'], speed: 150, g: 100, size: 3.5 }); break;
      case 'stomp': burst(e.x, e.y, 18, { colors: ['#6b4fa0', '#c6a8ff', '#fff'], speed: 220, size: 5 }); shake = 4; break;
      case 'hurt': burst(e.x, e.y, 16, { colors: ['#ff5a36', '#ffb03a'], speed: 240 }); shake = 9; break;
      case 'die': burst(e.x, e.y, 34, { colors: ['#ff5a36', '#ffb03a', '#ffe08a'], speed: 320, size: 6 }); shake = 11; break;
      case 'splash': burst(e.x, e.y, 30, { colors: e.kind === 'lava' ? ['#ffb03a', '#ff5a1f', '#ffe27a'] : e.kind === 'acid' ? ['#7dffe0', '#d4fff4'] : ['#bfe9ff', '#5cb8f0', '#fff'], angle: up, spread: 1.6, speed: 340 }); break;
      case 'checkpoint': burst(e.x, e.y - 80, 30, { colors: ['#ffd23f', '#7ee0a0', '#fff', '#ff7a59'], speed: 220, g: 300 }); break;
      case 'switch': burst(e.x, e.y - 6, 16, { colors: ['#7ee0a0', '#fff'], angle: up, spread: 2, speed: 200 }); shake = 4; break;
      case 'spring': burst(e.x, e.y - 20, 8, { colors: ['#fff', '#ffd23f'], angle: up, spread: 1.5, speed: 200 }); break;
      case 'crack': burst(e.x, e.y, 8, { colors: ['#cbb8a0', '#8d7a68'], angle: Math.PI / 2, spread: 2, speed: 80 }); break;
      case 'slam': burst(e.x, e.y, 40, { colors: ['#aab3d1', '#fff', '#646c8e'], angle: up, spread: 3.1, speed: 330 }); shake = 16; break;
      case 'clang': burst(e.x, e.y, 14, { colors: ['#fff', '#9fe8ff'], speed: 260, g: 200, size: 3 }); shake = 5; break;
      case 'bosshit': burst(e.x, e.y, 40, { colors: ['#ff5a36', '#ffd23f', '#fff'], speed: 380 }); shake = 14; break;
      case 'bossdown': burst(e.x, e.y, 120, { colors: ['#ff5a36', '#ffd23f', '#fff', '#9fe8ff'], speed: 520, life: 1.4, size: 7 }); shake = 22; break;
      case 'win': burst(e.x, e.y, 70, { colors: ['#ffd23f', '#ff7a59', '#7ee0a0', '#7cc8ff', '#fff'], speed: 380, life: 1.3, g: 500 }); break;
    }
  }

  function update(dt) {
    shake *= Math.pow(0.002, dt);
    for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    parts = parts.filter((p) => p.t < p.life);
  }

  const reset = () => { parts = []; shake = 0; };

  /* ---------- hero ---------- */
  function hero(g, x, y, o) {
    const R = C.RADIUS;
    g.save();
    g.translate(x, y + R);
    const sq = clamp(o.squash || 0, -0.3, 0.3);
    g.scale(1 + sq * 0.6, 1 - sq * 0.6);
    g.translate(0, -R);

    const body = g.createRadialGradient(-8, -10, 2, 0, 0, R + 2);
    body.addColorStop(0, '#ffb27a'); body.addColorStop(0.45, '#f5532f'); body.addColorStop(1, '#a5201c');
    circle(g, 0, 0, R, body);

    // Rolling markings turn with the ball; the face stays upright.
    g.save();
    g.beginPath(); g.arc(0, 0, R - 1, 0, TAU); g.clip();
    g.rotate(o.angle || 0);
    g.strokeStyle = 'rgba(255,214,110,.75)'; g.lineWidth = 5;
    g.beginPath(); g.arc(0, R * 1.25, R * 1.05, 0, TAU); g.stroke();
    circle(g, -9, -13, 3.5, 'rgba(255,226,150,.8)');
    circle(g, 12, -9, 2.5, 'rgba(255,226,150,.65)');
    g.restore();

    g.strokeStyle = '#6e1512'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, R - 0.5, 0, TAU); g.stroke();

    const lx = clamp((o.vx || 0) / 90, -4, 4) + (o.face || 1) * 1.5;
    const ly = clamp((o.vy || 0) / 250, -3, 3);
    const blink = (o.time || 0) % 3.4 > 3.28;
    for (const side of [-1, 1]) {
      const ex = side * 7.5 + lx, ey = -3 + ly * 0.4;
      if (o.hurt) {
        g.strokeStyle = '#2b0d12'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(ex - 4, ey - 3); g.lineTo(ex + 4, ey + 3); g.moveTo(ex + 4, ey - 3); g.lineTo(ex - 4, ey + 3); g.stroke();
        continue;
      }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, 5.8, blink ? 1 : 7, 0, 0, TAU); g.fill();
      if (!blink) { circle(g, ex + lx * 0.4, ey + ly * 0.7, 3.1, '#2b0d12'); circle(g, ex + lx * 0.4 - 1, ey + ly * 0.7 - 1.2, 1.1, '#fff'); }
    }
    g.strokeStyle = '#5a0f10'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath();
    if (o.hurt) g.arc(lx, 13, 4, Math.PI * 1.15, Math.PI * 1.85);
    else if (!o.grounded) g.ellipse(lx, 9, 3, 3.6, 0, 0, TAU);
    else g.arc(lx, 6, 5.5, 0.2, Math.PI - 0.2);
    g.stroke();
    g.lineCap = 'butt';
    circle(g, -10, -12, 4.5, 'rgba(255,255,255,.5)');
    g.restore();
  }

  /* ---------- enemies ---------- */
  function eyes(g, x, y, dir, angry, color = '#2a1438') {
    for (const s of [-1, 1]) {
      circle(g, x + s * 8, y, 6, '#fff');
      circle(g, x + s * 8 + dir * 2.5, y + 1, 3, color);
      if (angry) {
        g.strokeStyle = color; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x + s * 15, y - 9); g.lineTo(x + s * 2, y - 4); g.stroke();
      }
    }
  }

  function enemy(g, e, time) {
    const x = e.x, y = e.y;
    if (e.dead) {
      if (e.dead > 0.45) return;
      g.globalAlpha = 1 - e.dead / 0.45;
      g.fillStyle = '#6b4fa0'; g.beginPath(); g.ellipse(x, y - 5, e.w * 0.7, 7, 0, 0, TAU); g.fill();
      g.globalAlpha = 1;
      return;
    }
    const step = Math.sin(e.t * 10) * 4;
    if (e.type === 'walker') {
      g.fillStyle = '#2f1d4a';
      g.beginPath(); g.ellipse(x - 12, y - 4 + Math.min(0, step), 10, 6, 0, 0, TAU); g.ellipse(x + 12, y - 4 + Math.min(0, -step), 10, 6, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(0, y - e.h, 0, y);
      gr.addColorStop(0, '#9d7bd8'); gr.addColorStop(1, '#4b2f7a');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y - 7, e.w / 2, e.h - 7, 0, Math.PI, 0); g.quadraticCurveTo(x, y + 2, x - e.w / 2, y - 7); g.fill();
      circle(g, x - 9, y - 30, 4, 'rgba(255,255,255,.28)');
      eyes(g, x, y - 20, e.dir, true);
    } else if (e.type === 'spiker') {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        const bx = x + Math.cos(a) * 18, by = y - 12 + Math.sin(a) * 18;
        poly(g, '#f4e9d8', [[bx - Math.sin(a) * 6, by + Math.cos(a) * 6], [x + Math.cos(a) * 32, y - 12 + Math.sin(a) * 32], [bx + Math.sin(a) * 6, by - Math.cos(a) * 6]]);
      }
      g.fillStyle = '#b33a5b'; g.beginPath(); g.arc(x, y - 12, 22, Math.PI, 0); g.lineTo(x + 22, y - 3); g.lineTo(x - 22, y - 3); g.fill();
      circle(g, x - 13 + step * 0.4, y - 3, 5, '#3a1020'); circle(g, x + 13 - step * 0.4, y - 3, 5, '#3a1020');
      eyes(g, x, y - 17, e.dir, true, '#3a1020');
    } else if (e.type === 'hopper') {
      const air = y < e.homeY - 2, s = air ? 1.12 : 1 - Math.max(0, e.t - 1) * 0.6;
      g.fillStyle = '#2f9e78';
      g.beginPath(); g.ellipse(x, y - (18 * s), 21 / Math.sqrt(s), 18 * s, 0, 0, TAU); g.fill();
      g.fillStyle = '#1d6e55';
      g.beginPath(); g.ellipse(x - 17, y - 4, 9, 5, air ? 0.8 : 0, 0, TAU); g.ellipse(x + 17, y - 4, 9, 5, air ? -0.8 : 0, 0, TAU); g.fill();
      g.strokeStyle = '#1d6e55'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y - 34 * s); g.quadraticCurveTo(x - 8, y - 48 * s, x - 14, y - 44 * s); g.stroke();
      circle(g, x - 14, y - 44 * s, 4, '#ffd23f');
      eyes(g, x, y - 21 * s, e.dir, false, '#0e3b2d');
    } else {
      const flap = Math.sin(time * 14 + e.min) * 14;
      for (const s of [-1, 1]) poly(g, '#5a3d7a', [[x + s * 10, y - 18], [x + s * 30, y - 30 - flap], [x + s * 46, y - 14 - flap], [x + s * 34, y - 14 - flap * 0.4], [x + s * 30, y - 4 - flap * 0.5], [x + s * 20, y - 10], [x + s * 8, y - 6]]);
      circle(g, x, y - 14, 15, '#7a55a8');
      poly(g, '#7a55a8', [[x - 13, y - 20], [x - 11, y - 36], [x - 3, y - 27]]);
      poly(g, '#7a55a8', [[x + 13, y - 20], [x + 11, y - 36], [x + 3, y - 27]]);
      eyes(g, x, y - 16, e.dir, true);
      poly(g, '#fff', [[x - 5, y - 6], [x - 3, y - 1], [x - 1, y - 6]]);
      poly(g, '#fff', [[x + 1, y - 6], [x + 3, y - 1], [x + 5, y - 6]]);
    }
  }

  function boss(g, b, time) {
    if (!b || b.dead > 0.6) return;
    const x = b.x + (b.state === 'windup' ? Math.sin(time * 70) * 3 : 0), y = b.y;
    const dizzy = b.state === 'dizzy', h = dizzy ? 74 : b.h;
    g.save();
    if (b.dead) g.globalAlpha = 1 - b.dead / 0.6;
    g.fillStyle = '#20243c';
    for (const s of [-1, 1]) g.fillRect(x + s * 34 - 17, y - 16, 34, 16);
    const gr = g.createLinearGradient(x - 54, y - h, x + 54, y);
    gr.addColorStop(0, '#8d95bd'); gr.addColorStop(1, '#343a60');
    g.fillStyle = b.flash > 0 && Math.sin(time * 50) > 0 ? '#fff' : gr;
    g.beginPath();
    g.moveTo(x - 54, y - 10); g.lineTo(x - 50, y - h + 30);
    g.quadraticCurveTo(x - 46, y - h, x - 16, y - h); g.lineTo(x + 16, y - h);
    g.quadraticCurveTo(x + 46, y - h, x + 50, y - h + 30); g.lineTo(x + 54, y - 10); g.fill();
    g.strokeStyle = '#15182b'; g.lineWidth = 3; g.stroke();
    for (const s of [-1, 1]) {
      poly(g, '#e9d9a8', [[x + s * 30, y - h + 6], [x + s * 56, y - h - 20], [x + s * 46, y - h + 22]]);
      g.fillStyle = '#454c78'; g.beginPath(); g.ellipse(x + s * 58, y - 34 + (b.state === 'windup' ? -18 : 0), 15, 20, 0, 0, TAU); g.fill();
    }
    g.fillStyle = '#12142a'; g.fillRect(x - 34, y - h + 20, 68, 24);
    if (dizzy) {
      g.strokeStyle = '#9fe8ff'; g.lineWidth = 3;
      for (const s of [-1, 1]) {
        g.beginPath();
        for (let a = 0; a < 12; a += 0.4) g.lineTo(x + s * 15 + Math.cos(a + time * 8) * a * 0.7, y - h + 32 + Math.sin(a + time * 8) * a * 0.7);
        g.stroke();
      }
      for (let i = 0; i < 3; i++) star(g, x + Math.cos(time * 4 + i * 2.1) * 46, y - h - 18 + Math.sin(time * 4 + i * 2.1) * 9, 9, '#ffd23f');
    } else {
      const c = b.state === 'windup' ? '#ffdf4a' : '#ff4b57';
      for (const s of [-1, 1]) poly(g, c, [[x + s * 26, y - h + 24], [x + s * 6, y - h + 33], [x + s * 10, y - h + 40], [x + s * 26, y - h + 36]]);
    }
    circle(g, x, y - 26, 13, '#15182b');
    circle(g, x, y - 26, 8 + Math.sin(time * 6) * 1.5, dizzy ? '#9fe8ff' : '#ff7a3c');
    for (let i = 0; i < 3; i++) circle(g, x - 18 + i * 18, y - h - 34, 6, i < b.hp ? '#ff4b57' : '#0006');
    g.restore();
  }

  function star(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.46 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.fill();
  }

  /* ---------- props ---------- */
  function spikes(g, s) {
    const n = Math.max(1, Math.round(s.w / 18)), w = s.w / n;
    for (let i = 0; i < n; i++) {
      const x = s.x + i * w;
      poly(g, '#d9dde8', [[x, s.y], [x + w / 2, s.y - 24], [x + w / 2, s.y]]);
      poly(g, '#8e93a8', [[x + w / 2, s.y - 24], [x + w, s.y], [x + w / 2, s.y]]);
    }
    g.fillStyle = '#4a4e62'; g.fillRect(s.x - 3, s.y - 3, s.w + 6, 7);
  }

  function saw(g, x, y, r, time) {
    g.save(); g.translate(x, y); g.rotate(time * 9);
    g.fillStyle = '#d5d9e4'; g.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU, k = i % 2 ? r - 7 : r + 2;
      g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    g.fill();
    circle(g, 0, 0, r * 0.62, '#9aa0b4'); circle(g, 0, 0, r * 0.22, '#3a3d4e');
    for (let i = 0; i < 3; i++) circle(g, Math.cos(i * 2.09) * r * 0.42, Math.sin(i * 2.09) * r * 0.42, 3, '#585d72');
    g.restore();
  }

  function hammer(g, h, time) {
    const c = World.hammerHead(h, time);
    g.strokeStyle = '#2d2430'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(c.x, c.y); g.stroke();
    g.strokeStyle = '#8a7a80'; g.lineWidth = 3; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
    circle(g, h.x, h.y, 12, '#54444c'); circle(g, h.x, h.y, 5, '#c9b8b0');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + c.a;
      poly(g, '#c4c8d6', [[c.x + Math.cos(a - 0.22) * 26, c.y + Math.sin(a - 0.22) * 26], [c.x + Math.cos(a) * 41, c.y + Math.sin(a) * 41], [c.x + Math.cos(a + 0.22) * 26, c.y + Math.sin(a + 0.22) * 26]]);
    }
    const gr = g.createRadialGradient(c.x - 9, c.y - 9, 3, c.x, c.y, 30);
    gr.addColorStop(0, '#8b8290'); gr.addColorStop(1, '#2b2532');
    circle(g, c.x, c.y, 29, gr);
  }

  function liquid(g, q, time, bottom) {
    const colors = {
      water: ['rgba(92,190,240,.86)', 'rgba(24,82,150,.96)', '#e4f8ff'],
      storm: ['rgba(86,110,180,.88)', 'rgba(18,24,66,.97)', '#c9d4ff'],
      acid: ['rgba(80,240,200,.85)', 'rgba(10,80,90,.96)', '#d9fff3'],
      lava: ['#ff8a1f', '#8e1608', '#ffe36a']
    }[q.type];
    const wave = (x) => q.y + Math.sin(x * 0.045 + time * (q.type === 'lava' ? 1.6 : 3)) * 4 + Math.sin(x * 0.11 - time * 2) * 2;
    const gr = g.createLinearGradient(0, q.y, 0, q.y + 130);
    gr.addColorStop(0, colors[0]); gr.addColorStop(1, colors[1]);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(q.x, bottom);
    for (let x = q.x; x <= q.x + q.w; x += 10) g.lineTo(x, wave(x));
    g.lineTo(q.x + q.w, wave(q.x + q.w)); g.lineTo(q.x + q.w, bottom); g.fill();
    g.strokeStyle = colors[2]; g.lineWidth = 4;
    g.beginPath();
    for (let x = q.x; x <= q.x + q.w; x += 10) g.lineTo(x, wave(x));
    g.stroke();
    const r = rng(q.x + 5);
    for (let i = 0; i < q.w / 60; i++) {
      const phase = (time * (0.25 + r() * 0.35) + r()) % 1;
      g.globalAlpha = (1 - phase) * 0.7;
      circle(g, q.x + 10 + r() * (q.w - 20), q.y + 90 - phase * 80, 2 + r() * 5, colors[2]);
      g.globalAlpha = 1;
    }
    if (q.type === 'lava' || q.type === 'acid') {
      const c = q.type === 'lava' ? '255,130,40' : '90,255,210';
      const glow = g.createLinearGradient(0, q.y - 90, 0, q.y);
      glow.addColorStop(0, `rgba(${c},0)`); glow.addColorStop(1, `rgba(${c},.32)`);
      g.fillStyle = glow; g.fillRect(q.x, q.y - 90, q.w, 90);
    }
  }

  function movingSlab(g, x, y, w, h, T) {
    g.fillStyle = '#2b2436'; g.fillRect(x, y, w, h);
    g.fillStyle = T.rock[0]; g.fillRect(x + 3, y + 3, w - 6, h - 9);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 3, y + 3, w - 6, 4);
    circle(g, x + 11, y + 12, 3.5, '#ffd23f'); circle(g, x + w - 11, y + 12, 3.5, '#ffd23f');
    for (let i = 0; i < 3; i++) poly(g, 'rgba(140,220,255,.55)', [[x + w / 2 - 14 + i * 14, y + h], [x + w / 2 - 10 + i * 14, y + h + 8], [x + w / 2 - 6 + i * 14, y + h]]);
  }

  function crumbleSlab(g, d, c, time) {
    if (c.fall > 400) return;
    const sx = c.timer > 0 ? Math.sin(time * 90) * 3 : 0;
    g.save(); g.globalAlpha = c.fall ? Math.max(0, 1 - c.fall / 260) : 1;
    const x = d.x + sx, y = d.y + c.fall;
    g.fillStyle = '#9b7f66'; g.fillRect(x, y, d.w, d.h);
    g.fillStyle = '#c7a988'; g.fillRect(x, y, d.w, 6);
    g.strokeStyle = '#4d3a2e'; g.lineWidth = 2.5;
    g.strokeRect(x + 1, y + 1, d.w - 2, d.h - 2);
    g.beginPath();
    for (let k = 1; k < 4; k++) { const cx = x + (d.w * k) / 4; g.moveTo(cx, y); g.lineTo(cx - 7, y + 10); g.lineTo(cx + 3, y + d.h); }
    g.stroke();
    g.restore();
  }

  function belt(g, c, time) {
    g.fillStyle = '#2a2230'; g.fillRect(c.x, c.y, c.w, c.h);
    g.fillStyle = '#55485a'; g.fillRect(c.x, c.y, c.w, 9);
    const off = (((time * c.speed) % 30) + 30) % 30, d = Math.sign(c.speed);
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    g.strokeStyle = '#ffc247'; g.lineWidth = 3;
    g.beginPath();
    for (let x = c.x - 30 + off; x < c.x + c.w + 30; x += 30) { g.moveTo(x - 4 * d, c.y + 1); g.lineTo(x + 3 * d, c.y + 5); g.lineTo(x - 4 * d, c.y + 9); }
    g.stroke(); g.restore();
    for (let x = c.x + 16; x < c.x + c.w; x += 44) {
      circle(g, x, c.y + 20, 9, '#8b7f90');
      const a = (time * c.speed) / 9;
      g.strokeStyle = '#2a2230'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x - Math.cos(a) * 7, c.y + 20 - Math.sin(a) * 7); g.lineTo(x + Math.cos(a) * 7, c.y + 20 + Math.sin(a) * 7); g.stroke();
    }
  }

  function crate(g, c) {
    const x = c.x - c.w / 2, y = c.y - c.h;
    g.fillStyle = '#b97a3c'; g.fillRect(x, y, c.w, c.h);
    g.strokeStyle = '#6b4222'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, c.w - 6, c.h - 6);
    g.lineWidth = 5; g.beginPath(); g.moveTo(x + 7, y + 7); g.lineTo(x + c.w - 7, y + c.h - 7); g.stroke();
    g.fillStyle = 'rgba(255,230,180,.35)'; g.fillRect(x + 6, y + 6, c.w - 12, 4);
    for (const [dx, dy] of [[5, 5], [c.w - 5, 5], [5, c.h - 5], [c.w - 5, c.h - 5]]) circle(g, x + dx, y + dy, 2.5, '#f1d6a8');
  }

  function button(g, b, down) {
    g.fillStyle = '#4a4458'; g.fillRect(b.x - 36, b.y - 6, 72, 8);
    g.fillStyle = down ? '#5fd68a' : '#ff5a5f'; g.fillRect(b.x - 26, b.y - (down ? 9 : 15), 52, down ? 4 : 10);
  }

  function gate(g, d, open, time) {
    const h = d.h * (1 - open);
    g.fillStyle = '#3b3450'; g.fillRect(d.x - 28, d.y - d.h - 16, 56, 18);
    if (h < 2) return;
    const x = d.x - 18, y = d.y - d.h;
    if (d.id === 'boss') {
      g.fillStyle = 'rgba(255,75,120,.28)'; g.fillRect(x, y, 36, h);
      g.strokeStyle = '#ff7aa0'; g.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let yy = y; yy <= y + h; yy += 14) g.lineTo(d.x + Math.sin(yy * 0.08 + time * (6 + k * 2) + k * 2) * 13, yy);
        g.stroke();
      }
      return;
    }
    g.fillStyle = '#4d4763'; g.fillRect(x, y, 36, h);
    g.fillStyle = '#726a8e'; g.fillRect(x + 4, y, 8, h);
    g.fillStyle = '#ffc247';
    for (let yy = y + h - 18; yy > y + 4; yy -= 36) poly(g, '#ffc247', [[x, yy], [x + 36, yy - 14], [x + 36, yy - 6], [x, yy + 8]]);
  }

  function spring(g, s, k) {
    const h = 20 + k * 16;
    g.strokeStyle = '#d5d9e4'; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i <= 5; i++) g.lineTo(s.x + (i % 2 ? 15 : -15), s.y - (i / 5) * h);
    g.stroke();
    g.fillStyle = '#4a4458'; g.fillRect(s.x - 24, s.y - 5, 48, 7);
    g.fillStyle = '#ffb627'; g.fillRect(s.x - 28, s.y - h - 8, 56, 10);
    g.fillStyle = '#fff3'; g.fillRect(s.x - 28, s.y - h - 8, 56, 3);
  }

  function spark(g, x, y, time) {
    const by = y + Math.sin(time * 3 + x * 0.02) * 4;
    const glow = g.createRadialGradient(x, by, 2, x, by, 22);
    glow.addColorStop(0, 'rgba(255,226,110,.7)'); glow.addColorStop(1, 'rgba(255,190,40,0)');
    g.fillStyle = glow; g.fillRect(x - 22, by - 22, 44, 44);
    const k = 0.35 + Math.abs(Math.cos(time * 2.6 + x * 0.01)) * 0.65;
    poly(g, '#ffbd1f', [[x, by - 13], [x + 10 * k, by], [x, by + 13], [x - 10 * k, by]]);
    poly(g, '#fff3a8', [[x, by - 8], [x + 5 * k, by], [x, by + 8], [x - 5 * k, by]]);
  }

  function flag(g, x, y, on, time) {
    g.fillStyle = '#5a5266'; g.fillRect(x - 3, y - 104, 6, 104);
    circle(g, x, y - 108, 7, on ? '#ffd23f' : '#aaa4b8');
    g.fillStyle = on ? '#3fd07a' : '#8b86a0';
    g.beginPath(); g.moveTo(x + 3, y - 100);
    for (let i = 0; i <= 8; i++) g.lineTo(x + 3 + i * 6, y - 100 + i * 2 + Math.sin(time * 5 - i * 0.7) * (on ? 4 : 1.5));
    for (let i = 8; i >= 0; i--) g.lineTo(x + 3 + i * 6, y - 68 - i * 1.5 + Math.sin(time * 5 - i * 0.7) * (on ? 4 : 1.5));
    g.fill();
  }

  function portal(g, x, y, locked, time) {
    const cy = y - 58;
    g.fillStyle = '#4a4458'; g.fillRect(x - 52, y - 8, 104, 10);
    g.strokeStyle = '#8d86a6'; g.lineWidth = 12;
    g.beginPath(); g.ellipse(x, cy, 40, 54, 0, 0, TAU); g.stroke();
    const gr = g.createRadialGradient(x, cy, 3, x, cy, 52);
    if (locked) { gr.addColorStop(0, '#555'); gr.addColorStop(1, '#222'); }
    else { gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.45, '#ffc247'); gr.addColorStop(1, '#ff5f6d'); }
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, cy, 35, 49, 0, 0, TAU); g.fill();
    if (locked) return;
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(x, cy, 10 + i * 9, 14 + i * 12, 0, time * (3 - i * 0.6) + i * 2, time * (3 - i * 0.6) + i * 2 + 2.4);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const p = (time * 0.6 + i / 8) % 1;
      circle(g, x + Math.sin(i * 7.3 + time) * 40, y - p * 130, 3 * (1 - p), '#fff3b0');
    }
  }

  function sign(g, x, y, text) {
    g.font = '700 17px system-ui, sans-serif';
    const w = g.measureText(text).width + 30;
    g.fillStyle = '#7a4f2c'; g.fillRect(x - 4, y - 66, 8, 66);
    g.fillStyle = '#f4ddb0'; g.strokeStyle = '#7a4f2c'; g.lineWidth = 4;
    g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y - 104, w, 40, 9) : g.rect(x - w / 2, y - 104, w, 40); g.fill(); g.stroke();
    g.fillStyle = '#4a2c17'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x, y - 83);
  }

  function ambient(g, type, cam, viewW, time) {
    if (!type) return;
    const r = rng(9001), n = type === 'rain' ? 130 : 40, H = C.VIEW_H;
    for (let i = 0; i < n; i++) {
      const bx = r() * viewW, by = r() * H, s = r();
      const mod = (v, m) => ((v % m) + m) % m;
      let x = mod(bx - cam.x * (0.6 + s * 0.4), viewW), y = by;
      if (type === 'rain') {
        x = mod(x - time * 220, viewW); y = mod(by + time * (750 + s * 300), H);
        g.strokeStyle = 'rgba(190,210,255,.35)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 18); g.stroke();
      } else if (type === 'petal') {
        x = mod(x + Math.sin(time + i) * 30 + time * 18, viewW); y = mod(by + time * (22 + s * 25), H);
        g.fillStyle = i % 2 ? '#ffffffb0' : '#ffb3c7b0';
        g.beginPath(); g.ellipse(x, y, 4, 2.2, time * 2 + i, 0, TAU); g.fill();
      } else if (type === 'ember') {
        x = mod(x + Math.sin(time * 1.5 + i) * 24, viewW); y = mod(by - time * (40 + s * 60), H);
        circle(g, x, y, 1.5 + s * 2, `rgba(255,${120 + s * 110 | 0},50,.8)`);
      } else {
        x = mod(x + Math.sin(time * 0.7 + i * 3) * 40, viewW); y = by + Math.cos(time * 0.9 + i) * 22;
        const a = 0.3 + 0.7 * Math.abs(Math.sin(time * 1.6 + i * 2));
        const c = type === 'firefly' ? '235,255,130' : '170,220,255';
        circle(g, x, y, 7, `rgba(${c},${a * 0.18})`); circle(g, x, y, 1.8 + s, `rgba(${c},${a})`);
      }
    }
  }

  function lighting(g, w, L, cam, viewW) {
    if (!darkness || darkness.width !== Math.ceil(viewW)) darkness = Art.canvas(Math.ceil(viewW), C.VIEW_H);
    const d = darkness.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, darkness.width, darkness.height);
    d.fillStyle = 'rgba(8,5,26,.62)'; d.fillRect(0, 0, darkness.width, darkness.height);
    d.globalCompositeOperation = 'destination-out';
    const light = (x, y, r, a = 1) => {
      x -= cam.x; y -= cam.y;
      if (x < -r || x > viewW + r) return;
      const gr = d.createRadialGradient(x, y, r * 0.15, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    light(w.player.x, w.player.y, 330);
    (L.sparks || []).forEach(([x, y], i) => { if (!w.sparks[i]) light(x, y, 70, 0.8); });
    (L.checkpoints || []).forEach(([x, y]) => light(x, y - 70, 190, 0.8));
    (L.liquids || []).forEach((q) => { for (let x = q.x + 40; x < q.x + q.w; x += 110) light(x, q.y, 150, 0.75); });
    w.enemies.forEach((e) => { if (!e.dead) light(e.x, e.y - 20, 100, 0.7); });
    light(L.goal[0], L.goal[1] - 60, 260);
    g.drawImage(darkness, 0, 0);
  }

  /* ---------- frame ---------- */
  function draw(g, w, cam, viewW, time) {
    const L = EG.LEVELS[w.index];
    const T = Art.THEMES[L.theme];
    Art.background(g, L.theme, cam.x, cam.y, viewW, time);

    g.save();
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    g.translate(-Math.round(cam.x) + sx, -Math.round(cam.y) + sy);
    const vis = (x, pad = 200) => x > cam.x - pad && x < cam.x + viewW + pad;
    const list = (a) => a || [];
    const t = w.time;

    list(L.signs).forEach(([x, y, text]) => vis(x, 260) && sign(g, x, y, text));
    list(L.checkpoints).forEach(([x, y], i) => vis(x) && flag(g, x, y, i <= w.checkpoint, time));
    portal(g, L.goal[0], L.goal[1], w.boss && !w.boss.dead, time);
    list(L.hammers).forEach((h) => vis(h.x, 320) && hammer(g, h, t));
    list(L.saws).forEach((s) => {
      if (!vis(s.x, 300)) return;
      if (s.dx || s.dy) {
        g.strokeStyle = 'rgba(20,14,24,.55)'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + s.dx, s.y + s.dy); g.stroke();
      }
      const c = World.oscillate(s, t); saw(g, c.x, c.y, s.r, t);
    });
    list(L.spikes).forEach((s) => vis(s.x) && spikes(g, s));
    list(L.gates).forEach((d, i) => vis(d.x) && gate(g, d, w.gates[i], time));
    for (const s of L.solids) {
      s.bounds = s.bounds || [Math.min(...s.pts.map((p) => p[0])), Math.max(...s.pts.map((p) => p[0]))];
      if (s.bounds[1] > cam.x - 40 && s.bounds[0] < cam.x + viewW + 40) Art.solid(g, s, L.theme, time);
    }
    list(L.buttons).forEach((b, i) => button(g, b, w.buttons[i]));
    list(L.conveyors).forEach((c) => belt(g, c, t));
    w.movers.forEach((m, i) => vis(m.x) && movingSlab(g, m.x, m.y, L.movers[i].w, L.movers[i].h, T));
    w.crumbles.forEach((c, i) => vis(L.crumbles[i].x) && crumbleSlab(g, L.crumbles[i], c, time));
    list(L.springs).forEach((s, i) => spring(g, s, w.springs[i]));
    w.crates.forEach((c) => crate(g, c));
    list(L.sparks).forEach(([x, y], i) => !w.sparks[i] && vis(x) && spark(g, x, y, time));
    w.enemies.forEach((e) => vis(e.x) && enemy(g, e, time));
    boss(g, w.boss, time);
    for (const s of w.waves) {
      for (let i = 0; i < 3; i++) poly(g, ['#ffffffdd', '#9fe8ffaa', '#5a8cff77'][i], [[s.x - s.dir * i * 16 - 16, s.y], [s.x - s.dir * i * 16 + s.dir * 4, s.y - 36 + i * 9], [s.x - s.dir * i * 16 + 16, s.y]]);
    }

    const p = w.player;
    if (p.dead <= 0 && !w.won && !(p.inv > 0 && Math.floor(time * 14) % 2)) {
      g.fillStyle = 'rgba(0,0,0,.18)';
      if (p.grounded) { g.beginPath(); g.ellipse(p.x, p.y + C.RADIUS, 19, 4, 0, 0, TAU); g.fill(); }
      hero(g, p.x, p.y, { angle: p.angle, vx: p.vx, vy: p.vy, face: p.face, grounded: p.grounded, squash: p.squash, hurt: p.inv > 0.6 && w.damage > 0, time });
    }
    list(L.liquids).forEach((q) => vis(q.x + q.w / 2, q.w) && liquid(g, q, time, cam.y + C.VIEW_H + 40));

    for (const q of parts) {
      g.globalAlpha = 1 - q.t / q.life;
      circle(g, q.x, q.y, q.size * (1 - (q.t / q.life) * 0.5), q.color);
    }
    g.globalAlpha = 1;
    g.restore();

    if (T.dark) lighting(g, w, L, cam, viewW);
    ambient(g, T.mote, cam, viewW, time);

    const vg = g.createRadialGradient(viewW / 2, C.VIEW_H / 2, C.VIEW_H * 0.45, viewW / 2, C.VIEW_H / 2, viewW * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,20,.38)');
    g.fillStyle = vg; g.fillRect(0, 0, viewW, C.VIEW_H);
    if (L.theme === 'citadel' && (time % 7 < 0.1 || (time % 7 > 0.18 && time % 7 < 0.24))) {
      g.fillStyle = 'rgba(220,230,255,.22)'; g.fillRect(0, 0, viewW, C.VIEW_H);
    }
  }

  EG.Render = { draw, hero, star, handle, update, reset };
})(window);
