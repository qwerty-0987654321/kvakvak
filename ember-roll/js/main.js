/* Ember Roll — game loop, camera, menus, HUD and saved progress. */
(function (root) {
  'use strict';
  const EG = root.EG;
  const { C, World, Render, Audio, Input, Art, clamp } = EG;
  const $ = (s) => document.querySelector(s);

  const canvas = $('#game'), g = canvas.getContext('2d');
  let viewW = 1280, world = null, screen = 'title', time = 0, acc = 0, last = 0, endTimer = 0;
  const cam = { x: 0, y: 0 };

  /* ---------- saved progress ---------- */
  const KEY = 'ember-roll.save.v1';
  const save = { unlocked: 1, stars: [], sparks: [], muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* storage unavailable */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } };

  /* ---------- layout ---------- */
  function resize() {
    const stage = $('#stage');
    const aspect = clamp(innerWidth / innerHeight, 1.25, 2.2);
    viewW = Math.round(C.VIEW_H * aspect);
    const scale = Math.min(innerWidth / viewW, innerHeight / C.VIEW_H);
    const w = Math.floor(viewW * scale), h = Math.floor(C.VIEW_H * scale);
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    document.documentElement.style.setProperty('--u', Math.max(0.55, Math.min(1.3, h / 720)) + 'px');
  }

  /* ---------- screens ---------- */
  function show(name) {
    screen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + name));
    const playing = name === 'play';
    $('#hud').classList.toggle('active', playing || name === 'pause');
    $('#touch').classList.toggle('active', playing);
    Input.clear();
    if (!playing) {
      const first = $('#screen-' + name + ' [data-default]') || $('#screen-' + name + ' button:not(:disabled)');
      if (first) first.focus({ preventScroll: true });
    }
  }

  function start(i) {
    world = World.create(i);
    Render.reset();
    Audio.setSong(i);
    acc = 0; endTimer = 0;
    snapCamera();
    show('play');
    $('#banner-title').textContent = `${i + 1}. ${EG.LEVELS[i].name}`;
    $('#banner-tip').textContent = EG.LEVELS[i].tip;
    const banner = $('#banner');
    banner.classList.remove('run'); void banner.offsetWidth; banner.classList.add('run');
    hud(true);
  }

  function toTitle() {
    world = null;
    Audio.setSong(0);
    show('title');
  }

  function buildLevelSelect() {
    const grid = $('#level-grid');
    grid.textContent = '';
    EG.LEVELS.forEach((L, i) => {
      const locked = i >= save.unlocked;
      const b = document.createElement('button');
      b.className = 'card';
      b.disabled = locked;
      b.setAttribute('aria-label', `Level ${i + 1}: ${L.name}${locked ? ' (locked)' : ''}`);
      const thumb = Art.canvas(240, 150), t = thumb.getContext('2d');
      t.save(); t.scale(150 / C.VIEW_H, 150 / C.VIEW_H);
      Art.background(t, L.theme, 300 + i * 210, 100, 1152, 2);
      t.translate(-60, -30);
      Art.solid(t, { pts: [[0, 610], [420, 610], [560, 540], [760, 540], [900, 610], [1300, 610], [1300, 800], [0, 800]], style: 'ground' }, L.theme, 0);
      Render.hero(t, 660, 518, { angle: 0.3, grounded: true, face: 1, time: 0 });
      t.restore();
      if (locked) {
        t.fillStyle = 'rgba(14,10,28,.72)'; t.fillRect(0, 0, 240, 150);
        t.strokeStyle = '#ddd'; t.lineWidth = 6; t.beginPath(); t.arc(120, 66, 16, Math.PI, 0); t.stroke();
        t.fillStyle = '#ddd'; t.fillRect(96, 66, 48, 38);
      }
      const n = save.stars[i] || 0;
      const name = document.createElement('strong'); name.textContent = `${i + 1}. ${L.name}`;
      const stars = document.createElement('span'); stars.className = 'stars';
      stars.innerHTML = [0, 1, 2].map((k) => `<i class="${k < n ? 'on' : ''}">★</i>`).join('');
      const info = document.createElement('small');
      info.textContent = locked ? 'Finish the level before' : `Best sparks ${save.sparks[i] || 0}/${L.sparks.length}`;
      b.append(thumb, name, stars, info);
      b.addEventListener('click', () => start(i));
      grid.append(b);
    });
    const current = grid.children[Math.min(save.unlocked, EG.LEVELS.length) - 1];
    if (current) current.dataset.default = '1';
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function complete() {
    const i = world.index, n = World.stars(world), total = EG.LEVELS[i].sparks.length;
    save.stars[i] = Math.max(save.stars[i] || 0, n);
    save.sparks[i] = Math.max(save.sparks[i] || 0, world.collected);
    save.unlocked = Math.max(save.unlocked, Math.min(EG.LEVELS.length, i + 2));
    persist();
    const lastLevel = i === EG.LEVELS.length - 1;
    const name = lastLevel ? 'victory' : 'complete';
    const el = $('#screen-' + name);
    el.querySelector('.stars').innerHTML = [0, 1, 2].map((k) => `<i class="${k < n ? 'on' : ''}" style="animation-delay:${k * 0.25}s">★</i>`).join('');
    el.querySelector('.summary').textContent = `Time ${fmt(world.time)} · Sparks ${world.collected}/${total} · Hits taken ${world.damage}`;
    if (lastLevel) {
      const sum = save.stars.reduce((a, b) => a + (b || 0), 0);
      el.querySelector('.total').textContent = `Total stars: ${sum} of ${EG.LEVELS.length * 3}`;
    }
    show(name);
  }

  /* ---------- HUD ---------- */
  let hudState = '';
  function hud(force) {
    if (!world) return;
    const L = EG.LEVELS[world.index];
    const s = `${world.hearts}|${world.collected}|${fmt(world.time)}`;
    if (s === hudState && !force) return;
    hudState = s;
    $('#hearts').innerHTML = Array.from({ length: C.HEARTS }, (_, i) => `<i class="${i < world.hearts ? 'on' : ''}">♥</i>`).join('');
    $('#hearts').setAttribute('aria-label', `${world.hearts} hearts`);
    $('#sparks').textContent = `${world.collected}/${L.sparks.length}`;
    $('#timer').textContent = fmt(world.time);
  }

  /* ---------- camera ---------- */
  function cameraTarget() {
    const L = EG.LEVELS[world.index], p = world.player;
    let x = p.x - viewW * 0.42 + clamp(p.vx * 0.35, -120, 140);
    const y = clamp(p.y - C.VIEW_H * 0.64, -40, L.height - C.VIEW_H);
    return { x: clamp(x, 0, L.width - viewW), y };
  }
  const snapCamera = () => Object.assign(cam, cameraTarget());

  function moveCamera(dt) {
    if (world.player.dead > 0) return;
    const t = cameraTarget();
    cam.x += (t.x - cam.x) * (1 - Math.pow(0.0015, dt));
    cam.y += (t.y - cam.y) * (1 - Math.pow(0.02, dt));
  }

  /* ---------- loop ---------- */
  function simulate(dt) {
    acc += dt;
    const input = Input.read();
    while (acc >= C.STEP) {
      World.step(world, input, C.STEP);
      acc -= C.STEP;
      Input.consumed();
      for (const e of world.events.splice(0)) {
        Render.handle(e);
        Audio.play(e);
        if (e.type === 'respawn') snapCamera();
      }
    }
    moveCamera(dt);
    hud();
    if (world.won || world.over) {
      endTimer += dt;
      if (world.won && endTimer > 1.1) complete();
      else if (world.over) show('gameover');
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (screen !== 'pause') time += dt;
    if (screen === 'play') simulate(dt);
    if (screen !== 'pause') Render.update(dt);

    g.setTransform(canvas.height / C.VIEW_H, 0, 0, canvas.height / C.VIEW_H, 0, 0);
    if (world) Render.draw(g, world, cam, viewW, time);
    else attract();
    requestAnimationFrame(frame);
  }

  /* Animated title backdrop. */
  function attract() {
    Art.background(g, 'meadow', time * 40, 100, viewW, time);
    g.save();
    g.translate(0, 20);
    Art.solid(g, { pts: [[-20, 600], [viewW + 20, 600], [viewW + 20, 800], [-20, 800]], style: 'ground' }, 'meadow', time);
    const hop = Math.abs(Math.sin(time * 2.4));
    Render.hero(g, viewW * 0.16, 578 - hop * 110, { angle: time * 2, grounded: hop < 0.15, squash: hop < 0.15 ? 0.2 : 0, face: 1, time });
    g.restore();
  }

  /* ---------- commands ---------- */
  function togglePause() {
    if (screen === 'play') show('pause');
    else if (screen === 'pause') show('play');
  }

  function toggleMute() {
    save.muted = !save.muted;
    Audio.setMuted(save.muted);
    persist();
    document.querySelectorAll('[data-action="mute"]').forEach((b) => {
      b.textContent = b.classList.contains('icon') ? (save.muted ? '🔇' : '🔊') : save.muted ? 'Sound: off' : 'Sound: on';
      b.setAttribute('aria-pressed', String(save.muted));
    });
  }

  function command(code, event) {
    if (code === 'KeyM') { toggleMute(); return true; }
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'play' || screen === 'pause') togglePause();
      else if (screen === 'levels' || screen === 'help') toTitle();
      return true;
    }
    if (screen === 'play') {
      if (code === 'KeyR') { World.retry(world); return true; }
      return false;
    }
    // Arrow keys move focus between menu buttons.
    if (event && code.startsWith('Arrow')) {
      const items = Array.from(document.querySelectorAll('#screen-' + screen + ' button:not(:disabled)'));
      const at = items.indexOf(document.activeElement);
      const d = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1;
      if (items.length) items[(at + d + items.length) % items.length].focus();
      return true;
    }
    return false;
  }

  const ACTIONS = {
    play: () => start(Math.min(save.unlocked, EG.LEVELS.length) - 1),
    levels: () => { world = null; buildLevelSelect(); show('levels'); },
    help: () => show('help'),
    title: toTitle,
    pause: togglePause,
    resume: () => show('play'),
    checkpoint: () => { show('play'); World.retry(world); },
    restart: () => start(world.index),
    next: () => start(world.index + 1),
    mute: toggleMute,
    fullscreen: () => {
      const d = document;
      if (d.fullscreenElement) d.exitFullscreen();
      else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {});
    }
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    Audio.unlock(); Audio.play({ type: 'click' });
    if (ACTIONS[b.dataset.action]) ACTIONS[b.dataset.action]();
    if (screen === 'play') b.blur(); // so Space jumps instead of pressing the button again
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') show('pause'); });
  addEventListener('blur', () => { if (screen === 'play') show('pause'); });
  addEventListener('resize', () => { resize(); if (world) snapCamera(); });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  if (save.muted) { save.muted = false; toggleMute(); }
  Input.init(command);
  resize();
  show('title');
  requestAnimationFrame(frame);

  /* Small read-only hook used by the automated browser test. */
  EG.debug = { get world() { return world; }, get screen() { return screen; }, start };
})(window);
