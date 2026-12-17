/* Ember Roll — all sound is synthesised with the Web Audio API (no audio files). */
(function (root) {
  'use strict';
  const EG = root.EG;
  let ctx = null, master = null, musicGain = null, timer = null;
  let muted = false, beat = 0, nextTime = 0, song = 0;

  /* Browsers only allow audio after a user gesture, so this is called from input events. */
  function unlock() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.35; musicGain.connect(master);
      nextTime = ctx.currentTime + 0.1;
      timer = setInterval(schedule, 60);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type, vol, slide, when, out) {
    if (!ctx) return;
    const t = when ?? ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out || master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  const SONGS = [
    { bpm: 112, root: 60, prog: [0, 5, 7, 5], mel: [0, 4, 7, 9, 7, 4, 2, 4] },
    { bpm: 96, root: 57, prog: [0, 3, 5, 7], mel: [7, 10, 12, 10, 7, 3, 5, 3] },
    { bpm: 84, root: 52, prog: [0, -4, 3, -2], mel: [12, 7, 15, 14, 10, 7, 8, 7] },
    { bpm: 126, root: 50, prog: [0, 0, 3, -2], mel: [0, 7, 3, 7, 10, 7, 5, 3] },
    { bpm: 132, root: 48, prog: [0, -4, -2, 0], mel: [12, 15, 19, 17, 15, 12, 14, 15] }
  ];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const s = SONGS[song], len = 60 / s.bpm / 2;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.25) {
      const chord = s.prog[Math.floor(beat / 8) % s.prog.length];
      if (beat % 4 === 0) tone(hz(s.root - 24 + chord), len * 3, 'triangle', 0.45, 0, nextTime, musicGain);
      if (beat % 2 === 0) tone(hz(s.root + chord + [0, 7, 12, 7][(beat / 2) % 4]), len * 1.6, 'sine', 0.16, 0, nextTime, musicGain);
      if (Math.floor(beat / 32) % 2 === 1 || beat % 8 === 6) tone(hz(s.root + s.mel[beat % 8] + (chord > 0 ? 0 : chord)), len * 0.9, 'square', 0.05, 0, nextTime, musicGain);
      nextTime += len; beat++;
    }
  }

  const SFX = {
    jump: () => tone(280, 0.16, 'square', 0.12, 2.2),
    land: (e) => e.power > 500 && tone(120, 0.1, 'sine', 0.25, 0.5),
    spark: () => { tone(988, 0.09, 'square', 0.1); tone(1319, 0.18, 'square', 0.1, 0, ctx.currentTime + 0.06); },
    stomp: () => tone(420, 0.18, 'square', 0.2, 0.3),
    hurt: () => tone(300, 0.3, 'sawtooth', 0.22, 0.35),
    die: () => tone(400, 0.7, 'sawtooth', 0.2, 0.15),
    splash: () => tone(180, 0.35, 'sawtooth', 0.14, 0.3),
    checkpoint: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.25, 0, ctx.currentTime + i * 0.08)),
    spring: () => tone(200, 0.35, 'triangle', 0.35, 4),
    crack: () => tone(90, 0.2, 'sawtooth', 0.2, 0.6),
    switch: () => [330, 494, 659].forEach((f, i) => tone(f, 0.18, 'square', 0.14, 0, ctx.currentTime + i * 0.09)),
    slam: () => tone(110, 0.45, 'sawtooth', 0.4, 0.3),
    roar: () => tone(160, 0.9, 'sawtooth', 0.3, 0.45),
    clang: () => { tone(1500, 0.15, 'square', 0.1, 0.8); tone(2100, 0.12, 'triangle', 0.1); },
    bosshit: () => { tone(600, 0.3, 'square', 0.25, 0.2); tone(130, 0.3, 'sawtooth', 0.3, 0.5); },
    bossdown: () => [200, 160, 120, 90].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.3, 0.4, ctx.currentTime + i * 0.14)),
    win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'square', 0.13, 0, ctx.currentTime + i * 0.11)),
    click: () => tone(660, 0.07, 'triangle', 0.2, 1.3)
  };

  EG.Audio = {
    unlock,
    play: (e) => { if (ctx && !muted && SFX[e.type]) SFX[e.type](e); },
    setSong: (i) => { if (i !== song) { song = i; beat = 0; } },
    setMuted: (m) => { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    isMuted: () => muted,
    stop: () => { clearInterval(timer); if (ctx) ctx.close(); ctx = null; }
  };
})(window);
