/* Ember Roll — scenery: themes, parallax backgrounds and terrain. All drawn in code. */
(function (root) {
  'use strict';
  const EG = root.EG;
  const { TAU, rng } = EG;

  const THEMES = {
    meadow: {
      sky: ['#5fb6f2', '#aee0ff', '#fff1d6'], sun: '#fff3b0', sunPos: [0.78, 0.17],
      far: '#9cc4e4', mid: '#79bd8a', near: '#4f9f5e', deco: 'hills',
      dirt: ['#a9713f', '#5a3620'], top: '#63c74d', topDark: '#2f8f3a', rock: ['#a9a4b4', '#646077'],
      mote: 'petal', label: '#2f8f3a'
    },
    forest: {
      sky: ['#1f5a63', '#63a58c', '#e6e6a8'], sun: '#f6f3bd', sunPos: [0.3, 0.2],
      far: '#4f8a78', mid: '#2e6456', near: '#1c4239', deco: 'pines',
      dirt: ['#6d4c35', '#35231c'], top: '#4f9d45', topDark: '#245b33', rock: ['#73857a', '#3e4c47'],
      mote: 'firefly', label: '#1c4239'
    },
    cave: {
      sky: ['#120f2b', '#231c4d', '#3b2a63'], sun: null,
      far: '#2a2257', mid: '#211a45', near: '#171232', deco: 'crystals',
      dirt: ['#4b4274', '#1d1836'], top: '#8d7fd0', topDark: '#5a4e96', rock: ['#5d5488', '#2a2448'],
      mote: 'glint', dark: true, label: '#5a4e96'
    },
    foundry: {
      sky: ['#2a1420', '#7a2e2b', '#f08a3c'], sun: '#ffb65c', sunPos: [0.6, 0.55],
      far: '#5d2a35', mid: '#3c1e2b', near: '#261420', deco: 'factory',
      dirt: ['#6b5250', '#2c2022'], top: '#c9c2bd', topDark: '#766a68', rock: ['#7d6a66', '#43333a'],
      mote: 'ember', label: '#7a2e2b'
    },
    citadel: {
      sky: ['#0d1230', '#2b3566', '#7783a8'], sun: '#dfe6ff', sunPos: [0.18, 0.16],
      far: '#39436e', mid: '#252c4f', near: '#171c36', deco: 'towers',
      dirt: ['#5a607c', '#23273c'], top: '#aab3d1', topDark: '#646c8e', rock: ['#737a99', '#383d57'],
      mote: 'rain', label: '#39436e'
    }
  };

  const LAYER_W = 1600, LAYER_H = 720;
  const cache = {};

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  /* A wavy silhouette that tiles seamlessly across LAYER_W. */
  function ridge(g, color, base, amp, seed, jagged) {
    const r = rng(seed);
    const phases = [r() * TAU, r() * TAU, r() * TAU];
    const yAt = (x) => {
      const u = (x / LAYER_W) * TAU;
      let v = Math.sin(u * 2 + phases[0]) * 0.55 + Math.sin(u * 5 + phases[1]) * 0.3 + Math.sin(u * 11 + phases[2]) * 0.15;
      if (jagged) v = Math.asin(Math.sin(u * 7 + phases[0])) * 0.45 + Math.asin(Math.sin(u * 13 + phases[1])) * 0.2 + v * 0.3;
      return base - v * amp;
    };
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 8) g.lineTo(x, yAt(x));
    g.lineTo(LAYER_W, LAYER_H);
    g.fill();
    return yAt;
  }

  function poly(g, color, pts) {
    g.fillStyle = color;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }

  function circle(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  /* Draws an item and its wrapped twin so layers tile without seams. */
  const wrapped = (x, fn) => { fn(x); fn(x - LAYER_W); fn(x + LAYER_W); };

  function decorate(g, T, depth, yAt, seed) {
    const r = rng(seed * 7 + 3);
    const color = depth === 0 ? T.far : depth === 1 ? T.mid : T.near;
    const scale = [0.55, 0.8, 1.1][depth];
    const count = [14, 16, 12][depth];
    for (let i = 0; i < count; i++) {
      const px = ((i + r() * 0.8) / count) * LAYER_W;
      const k = scale * (0.7 + r() * 0.7), pick = r();
      wrapped(px, (x) => {
        const y = yAt((x + LAYER_W) % LAYER_W) + 10;
        if (T.deco === 'hills') {
          if (depth === 0) return;
          g.fillStyle = '#6d5137'; g.fillRect(x - 5 * k, y - 50 * k, 10 * k, 56 * k);
          circle(g, x, y - 72 * k, 34 * k, color);
          circle(g, x - 24 * k, y - 52 * k, 26 * k, color);
          circle(g, x + 24 * k, y - 54 * k, 27 * k, color);
          circle(g, x - 10 * k, y - 82 * k, 14 * k, 'rgba(255,255,255,.12)');
          if (pick > 0.6) for (let j = 0; j < 5; j++) circle(g, x - 24 * k + j * 12 * k, y - (55 + (j % 2) * 20) * k, 3.5 * k, '#ff7d8f');
        } else if (T.deco === 'pines') {
          const h = 190 * k;
          g.fillStyle = color; g.fillRect(x - 6 * k, y - 30 * k, 12 * k, 40 * k);
          for (let j = 0; j < 4; j++) {
            const by = y - 24 * k - j * h * 0.19, w = (52 - j * 10) * k;
            poly(g, color, [[x - w, by], [x, by - h * 0.34], [x + w, by]]);
          }
        } else if (T.deco === 'crystals') {
          const h = 130 * k, hue = pick > 0.5 ? '120,230,255' : '214,140,255';
          const gl = g.createRadialGradient(x, y - h / 2, 4, x, y - h / 2, h);
          gl.addColorStop(0, `rgba(${hue},${0.12 + depth * 0.07})`); gl.addColorStop(1, `rgba(${hue},0)`);
          g.fillStyle = gl; g.fillRect(x - h, y - h * 1.5, h * 2, h * 2);
          for (const [dx, s] of [[-22, 0.55], [0, 1], [24, 0.7]]) {
            poly(g, `rgba(${hue},${0.2 + depth * 0.14})`, [[x + (dx - 13) * k, y], [x + (dx * 1.5 - 8) * k, y - h * s * 0.8], [x + dx * 1.7 * k, y - h * s], [x + (dx + 13) * k, y]]);
          }
          poly(g, T.near, [[x + 60 * k, 0], [x + 90 * k, 0], [x + 74 * k, 130 * k + 40 * depth]]);
        } else if (T.deco === 'factory') {
          const h = (90 + pick * 110) * k, w = 56 * k;
          g.fillStyle = color; g.fillRect(x - w / 2, y - h, w, h + 40);
          if (pick > 0.45) { g.fillRect(x - 9 * k, y - h - 70 * k, 18 * k, 72 * k); g.fillRect(x - 13 * k, y - h - 74 * k, 26 * k, 8 * k); }
          else poly(g, color, [[x - w / 2, y - h], [x - w / 2 + 6, y - h - 28 * k], [x, y - h], [x + 6, y - h - 28 * k], [x + w / 2, y - h]]);
          g.fillStyle = 'rgba(255,190,90,.55)';
          for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) if (r() > 0.5) g.fillRect(x - w / 2 + (10 + b * 26) * k, y - h + (16 + a * 24) * k, 8 * k, 10 * k);
        } else {
          const h = (130 + pick * 150) * k, w = 46 * k;
          g.fillStyle = color; g.fillRect(x - w / 2, y - h, w, h + 40);
          poly(g, color, [[x - w * 0.72, y - h], [x, y - h - 70 * k], [x + w * 0.72, y - h]]);
          g.fillRect(x + w / 2, y - h * 0.5, 52 * k, h * 0.5 + 40);
          g.fillStyle = 'rgba(255,224,140,.7)';
          for (let a = 0; a < 3; a++) if (r() > 0.35) g.fillRect(x - 4 * k, y - h + (18 + a * 36) * k, 8 * k, 15 * k);
        }
      });
    }
  }

  function buildTheme(name) {
    if (cache[name]) return cache[name];
    const T = THEMES[name];
    const layers = [0, 1, 2].map((depth) => {
      const c = canvas(LAYER_W, LAYER_H), g = c.getContext('2d');
      const seed = name.length * 31 + depth * 17;
      const yAt = ridge(g, [T.far, T.mid, T.near][depth], [430, 525, 625][depth], [95, 60, 36][depth], seed,
        depth === 0 && (T.deco === 'hills' || T.deco === 'crystals'));
      decorate(g, T, depth, yAt, seed);
      // Atmospheric haze toward the bottom of each layer.
      g.globalCompositeOperation = 'source-atop';
      const haze = g.createLinearGradient(0, 330, 0, 720);
      haze.addColorStop(0, 'rgba(255,255,255,0)');
      haze.addColorStop(1, T.dark ? 'rgba(90,60,150,.25)' : `rgba(255,245,220,${0.3 - depth * 0.09})`);
      g.fillStyle = haze; g.fillRect(0, 0, LAYER_W, LAYER_H);
      return c;
    });

    // Speckled texture used inside terrain.
    const tex = canvas(160, 160), g = tex.getContext('2d');
    const r = rng(name.length * 101);
    for (let i = 0; i < 70; i++) {
      const x = r() * 160, y = r() * 160, s = 2 + r() * 9;
      const c = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.16)';
      for (const ox of [-160, 0, 160]) for (const oy of [-160, 0, 160]) {
        g.fillStyle = c; g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.7, i, 0, TAU); g.fill();
      }
    }
    if (name === 'foundry' || name === 'citadel') {
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3;
      for (let y = 0; y < 160; y += 40) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(160, y);
        for (let x = (y / 40) % 2 ? 20 : 60; x < 160; x += 80) { g.moveTo(x, y); g.lineTo(x, y + 40); }
        g.stroke();
      }
    }
    return (cache[name] = { T, layers, tex });
  }

  function cloud(g, x, y, s, a) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    for (const [dx, dy, r] of [[0, 0, 34], [32, -16, 40], [70, -2, 32], [34, 6, 40]]) {
      g.moveTo(x + (dx + r) * s, y + dy * s);
      g.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    }
    g.fill();
  }

  function background(g, name, camX, camY, viewW, time) {
    const { T, layers } = buildTheme(name);
    const sky = g.createLinearGradient(0, 0, 0, LAYER_H);
    sky.addColorStop(0, T.sky[0]); sky.addColorStop(0.55, T.sky[1]); sky.addColorStop(1, T.sky[2]);
    g.fillStyle = sky; g.fillRect(0, 0, viewW, LAYER_H);

    if (T.sun) {
      const x = viewW * T.sunPos[0], y = LAYER_H * T.sunPos[1];
      const glow = g.createRadialGradient(x, y, 10, x, y, 230);
      glow.addColorStop(0, T.sun); glow.addColorStop(0.18, T.sun + 'aa'); glow.addColorStop(1, T.sun + '00');
      g.fillStyle = glow; g.fillRect(x - 230, y - 230, 460, 460);
      circle(g, x, y, 42, T.sun);
    }
    if (name !== 'cave') {
      const r = rng(77), span = viewW + 400;
      const alpha = name === 'meadow' ? 0.85 : name === 'citadel' ? 0.14 : 0.18;
      for (let i = 0; i < 7; i++) {
        const x = ((((r() * span + time * (6 + i) - camX * 0.06) % span) + span) % span) - 200;
        cloud(g, x, 60 + r() * 220, 0.6 + r() * 0.9, alpha * (0.6 + r() * 0.4));
      }
    }
    layers.forEach((layer, i) => {
      const off = -((camX * [0.12, 0.28, 0.5][i]) % LAYER_W);
      const y = Math.round((100 - camY) * [0.1, 0.2, 0.35][i]);
      for (let x = off; x < viewW; x += LAYER_W) g.drawImage(layer, Math.floor(x), y);
      if (y < 0) { g.fillStyle = [T.far, T.mid, T.near][i]; g.fillRect(0, LAYER_H + y - 1, viewW, -y + 2); }
    });
  }

  function trace(g, pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  }

  let patternFor = null, pattern = null;

  function solid(g, s, name, time) {
    const { T, tex } = buildTheme(name);
    if (patternFor !== name) { pattern = g.createPattern(tex, 'repeat'); patternFor = name; }
    const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys);

    if (s.style === 'plank') {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(x0 + 14, y0 + 18, 8, 22); g.fillRect(x1 - 22, y0 + 18, 8, 22);
      for (let x = x0; x < x1; x += 34) {
        const w = Math.min(34, x1 - x);
        g.fillStyle = '#b97a43'; g.fillRect(x, y0, w, 18);
        g.fillStyle = '#e0a866'; g.fillRect(x, y0, w, 5);
        g.strokeStyle = '#6e4226'; g.lineWidth = 2; g.strokeRect(x + 1, y0 + 1, w - 2, 16);
        circle(g, x + 7, y0 + 11, 2, '#5b361f');
      }
      return;
    }

    const colors = s.style === 'rock' ? T.rock : T.dirt;
    const grad = g.createLinearGradient(0, y0, 0, y0 + 260);
    grad.addColorStop(0, colors[0]); grad.addColorStop(1, colors[1]);
    trace(g, s.pts);
    g.fillStyle = grad; g.fill();
    g.fillStyle = pattern; g.fill();
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 12; g.stroke();
    g.restore();

    // Caps on every walkable edge.
    for (let i = 0; i < s.pts.length; i++) {
      const [ax, ay] = s.pts[i], [bx, by] = s.pts[(i + 1) % s.pts.length];
      if (bx <= ax) continue;
      const slope = (by - ay) / (bx - ax);
      g.lineCap = 'round';
      g.strokeStyle = T.topDark; g.lineWidth = 18;
      g.beginPath(); g.moveTo(ax + 4, ay + 8); g.lineTo(bx - 4, by + 8); g.stroke();
      g.strokeStyle = T.top; g.lineWidth = 10;
      g.beginPath(); g.moveTo(ax + 4, ay + 4); g.lineTo(bx - 4, by + 4); g.stroke();
      g.lineCap = 'butt';

      const grassy = name === 'meadow' || name === 'forest';
      for (let x = ax + 9; x < bx - 6; x += grassy ? 13 : 46) {
        const y = ay + slope * (x - ax);
        const n = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
        if (grassy) {
          const sway = Math.sin(time * 1.8 + x * 0.05) * 2;
          g.strokeStyle = n > 0.5 ? T.top : T.topDark; g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(x, y + 3); g.quadraticCurveTo(x + sway, y - 3, x + sway * 2 - 3, y - 4 - n * 7);
          g.moveTo(x + 3, y + 3); g.quadraticCurveTo(x + 4, y - 2, x + 7 + sway, y - 3 - n * 6);
          g.stroke();
          if (n > 0.9) {
            g.fillStyle = T.topDark; g.fillRect(x - 1, y - 12, 2, 14);
            const petal = n > 0.95 ? '#ffffff' : '#ff8fb1';
            for (let k = 0; k < 5; k++) circle(g, x + Math.cos(k * 1.256) * 4, y - 13 + Math.sin(k * 1.256) * 4, 3, petal);
            circle(g, x, y - 13, 2.5, '#ffd23f');
          }
        } else if (name === 'cave') {
          if (n > 0.62) poly(g, n > 0.82 ? '#8ff0ff' : '#e0a5ff', [[x - 5, y + 2], [x - 1, y - 10 - n * 8], [x + 5, y + 2]]);
        } else {
          circle(g, x + 10, y + 7, 2.6, 'rgba(30,20,30,.55)');
        }
      }
    }
    // Underside teeth on hanging rock.
    if (s.style === 'rock') {
      const yb = Math.max(...ys);
      for (let x = x0 + 10; x < x1 - 20; x += 62) {
        const n = Math.abs(Math.sin(x * 78.233) * 1234.56) % 1;
        poly(g, T.rock[1], [[x, yb - 1], [x + 12, yb + 10 + n * 24], [x + 24, yb - 1]]);
      }
    }
  }

  EG.Art = { THEMES, background, solid, poly, circle, canvas, buildTheme };
})(window);
