/* Ember Roll — shared namespace, constants and math helpers. */
(function (root) {
  'use strict';
  const EG = (root.EG = root.EG || {});

  EG.C = {
    STEP: 1 / 120,          // fixed simulation step (seconds)
    GRAVITY: 1800,
    RADIUS: 22,
    MAX_SPEED: 360,
    GROUND_ACCEL: 1500,
    AIR_ACCEL: 1000,
    GROUND_FRICTION: 1100,
    AIR_DRAG: 120,
    JUMP_SPEED: 690,
    COYOTE: 0.1,
    BUFFER: 0.13,
    MAX_FALL: 1000,
    HEARTS: 3,
    VIEW_H: 720
  };

  EG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  EG.lerp = (a, b, t) => a + (b - a) * t;
  EG.TAU = Math.PI * 2;

  /* Deterministic random numbers so scenery never changes between visits. */
  EG.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
