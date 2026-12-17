/* Ember Roll — keyboard, touch and gamepad input. */
(function (root) {
  'use strict';
  const EG = root.EG;
  const keys = new Set(), touch = { left: false, right: false, jump: false };
  const MAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', ArrowUp: 'jump', KeyW: 'jump'
  };
  let onCommand = () => {};
  let padPrev = {};
  // A jump tapped and released between two frames must still count.
  let jumpQueued = false;

  function init(handler) {
    onCommand = handler;
    addEventListener('keydown', (e) => {
      EG.Audio.unlock();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (onCommand(e.code, e) === true) { e.preventDefault(); return; }
      if (MAP[e.code]) {
        keys.add(e.code);
        if (MAP[e.code] === 'jump' && !e.repeat) jumpQueued = true;
      }
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', clear);
    addEventListener('pointerdown', () => EG.Audio.unlock());

    document.querySelectorAll('[data-touch]').forEach((el) => {
      const k = el.dataset.touch;
      const set = (v) => (e) => {
        e.preventDefault();
        touch[k] = v;
        if (v && k === 'jump') jumpQueued = true;
        el.classList.toggle('held', v);
      };
      el.addEventListener('pointerdown', (e) => { if (el.setPointerCapture) el.setPointerCapture(e.pointerId); set(true)(e); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => el.addEventListener(n, set(false)));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  function clear() {
    keys.clear();
    touch.left = touch.right = touch.jump = false;
    jumpQueued = false;
  }

  function gamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = Array.from(pads).find(Boolean);
    if (!p) return {};
    const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const now = { left: b(14) || p.axes[0] < -0.35, right: b(15) || p.axes[0] > 0.35, jump: b(0), pause: b(9) };
    if (now.pause && !padPrev.pause) onCommand('Escape', null);
    if (now.jump && !padPrev.jump) jumpQueued = true;
    padPrev = now;
    return now;
  }

  function read() {
    const s = { left: touch.left, right: touch.right, jump: touch.jump };
    keys.forEach((k) => (s[MAP[k]] = true));
    const pad = gamepad();
    for (const k in s) s[k] = s[k] || !!pad[k];
    if (jumpQueued) s.jump = true;
    return s;
  }

  const consumed = () => (jumpQueued = false);

  EG.Input = { init, read, clear, consumed };
})(window);
