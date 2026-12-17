/* Ember Roll — level data. y grows downward; "floor" y values are surfaces you stand on. */
(function (root) {
  'use strict';
  const EG = root.EG;
  const DEEP = 1000;

  /* Solid ground: a top profile, closed downward. */
  const land = (...top) => ({
    pts: top.concat([[top[top.length - 1][0], DEEP], [top[0][0], DEEP]]),
    style: 'ground'
  });
  const rock = (x, y, w, h) => ({ pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], style: 'rock' });
  const plank = (x, y, w) => ({ pts: [[x, y], [x + w, y], [x + w, y + 18], [x, y + 18]], style: 'plank', oneWay: true });

  const mover = (x, y, w, dx, dy, period, phase = 0) => ({ x, y, w, h: 22, dx, dy, period, phase });
  const crumble = (x, y, w) => ({ x, y, w, h: 22 });
  const conveyor = (x, y, w, speed) => ({ x, y, w, h: 30, speed });
  const spring = (x, y, power = 1000) => ({ x, y, power });
  const spikes = (x, y, w) => ({ x, y, w });
  const saw = (x, y, r, dx = 0, dy = 0, period = 3, phase = 0) => ({ x, y, r, dx, dy, period, phase });
  const hammer = (x, y, len, amp, period, phase = 0) => ({ x, y, len, amp, period, phase, r: 34 });
  const liquid = (x, w, y, type) => ({ x, w, y, type });
  const walker = (x, y, min, max) => ({ type: 'walker', x, y, min, max });
  const spiker = (x, y, min, max) => ({ type: 'spiker', x, y, min, max });
  const hopper = (x, y, min, max) => ({ type: 'hopper', x, y, min, max });
  const bat = (x, y, min, max) => ({ type: 'bat', x, y, min, max });

  const line = (x, y, n, gap = 46) => Array.from({ length: n }, (_, i) => [x + i * gap, y]);
  const arc = (x, y, n, width, height) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      return [Math.round(x + t * width), Math.round(y - Math.sin(t * Math.PI) * height)];
    });

  EG.LEVELS = [
    {
      name: 'Sunny Meadows', theme: 'meadow', width: 4900, height: 820,
      tip: 'Roll, jump and bounce on the grumps.',
      start: [120, 570], goal: [4700, 600],
      solids: [
        land([0, 600], [520, 600], [680, 540], [800, 540], [960, 600], [1100, 600]),
        land([1250, 600], [1720, 600], [1840, 520], [2000, 520], [2120, 600], [2500, 600]),
        land([2660, 600], [3000, 600], [3150, 530], [3290, 530], [3440, 600], [3500, 600]),
        land([3670, 600], [4900, 600]),
        plank(1420, 490, 170), plank(2250, 500, 130), plank(3860, 490, 130), plank(4040, 400, 150)
      ],
      liquids: [liquid(1100, 150, 665, 'water'), liquid(2500, 160, 665, 'water'), liquid(3500, 170, 665, 'water')],
      spikes: [spikes(4140, 600, 70)],
      enemies: [walker(1560, 600, 1320, 1680), walker(2360, 600, 2180, 2460), walker(3900, 600, 3760, 4060), walker(4420, 600, 4280, 4580)],
      checkpoints: [[2730, 600]],
      sparks: [].concat(line(300, 560, 4), arc(1090, 540, 5, 170, 80), line(1440, 450, 4), line(1860, 480, 3),
        arc(2490, 540, 5, 180, 80), line(3170, 490, 3), arc(3490, 540, 5, 190, 80), line(4060, 360, 3), line(4380, 540, 4)),
      signs: [[210, 600, 'Move: ← → or A D'], [420, 600, 'Jump: Space / ↑ / W'], [1330, 600, 'Stomp grumps from above'], [2830, 600, 'Flags save your progress']]
    },
    {
      name: 'Whisperwood', theme: 'forest', width: 5500, height: 820,
      tip: 'Heavy switches need a heavy crate.',
      start: [110, 570], goal: [5300, 600],
      solids: [
        land([0, 600], [700, 600]),
        land([1180, 600], [2600, 600]),
        land([2980, 600], [3560, 600], [3560, 380], [4200, 380]),
        land([4360, 450], [4560, 450], [4780, 600], [5500, 600]),
        plank(360, 500, 140), plank(2150, 490, 150)
      ],
      movers: [mover(730, 570, 130, 280, 0, 4.6), mover(2630, 570, 110, 0, -130, 3.6), mover(2820, 510, 110, 0, 90, 3.6, 0.5)],
      liquids: [liquid(700, 480, 665, 'water'), liquid(2600, 380, 665, 'water'), liquid(4200, 160, 665, 'water')],
      crates: [[1420, 600]],
      buttons: [{ id: 'a', x: 1660, y: 600 }],
      gates: [{ id: 'a', x: 1900, y: 600, h: 230 }],
      springs: [spring(3440, 600, 1010)],
      spikes: [],
      enemies: [walker(520, 600, 320, 640), hopper(2150, 600, 2040, 2300), walker(2450, 600, 2340, 2540), spiker(3200, 600, 3100, 3300), walker(3900, 380, 3700, 4100), hopper(5050, 600, 4920, 5160)],
      checkpoints: [[2000, 600], [3700, 380]],
      sparks: [].concat(line(380, 460, 3), arc(720, 520, 8, 430, 70), line(1500, 560, 3), line(2160, 450, 4),
        arc(2620, 440, 6, 340, 80), [[3440, 470], [3440, 420], [3450, 370]], line(3820, 340, 6), arc(4180, 340, 5, 210, 60), line(4880, 560, 5)),
      signs: [[1270, 600, 'Push the crate onto the switch'], [3300, 600, 'Springs reach high ledges']]
    },
    {
      name: 'Crystal Hollows', theme: 'cave', width: 6000, height: 820,
      tip: 'Cracked ledges fall. Keep rolling!',
      start: [110, 570], goal: [5800, 420],
      solids: [
        land([0, 600], [600, 600]),
        land([1220, 600], [1900, 600], [1900, 520], [2100, 520], [2100, 440], [2500, 440]),
        land([3120, 500], [3800, 500], [3800, 290], [4300, 290]),
        land([4950, 420], [6000, 420]),
        rock(0, -200, 6000, 270), rock(1420, 250, 180, 50), plank(5220, 320, 150)
      ],
      crumbles: [crumble(650, 580, 110), crumble(840, 560, 110), crumble(1030, 580, 110),
        crumble(4340, 310, 110), crumble(4540, 330, 110), crumble(4740, 360, 120)],
      movers: [mover(2540, 440, 120, 170, 0, 3.8), mover(2850, 470, 120, 140, 0, 3.8, 0.5)],
      liquids: [liquid(600, 620, 680, 'acid'), liquid(2500, 620, 680, 'acid'), liquid(4300, 650, 680, 'acid')],
      springs: [spring(3700, 500, 1000)],
      spikes: [spikes(1500, 600, 80), spikes(2270, 440, 60), spikes(3420, 500, 80), spikes(5480, 420, 70)],
      enemies: [walker(1350, 600, 1260, 1440), bat(1750, 470, 1650, 1880), walker(2400, 440, 2350, 2470), hopper(3260, 500, 3180, 3340), bat(3620, 360, 3520, 3700), spiker(4100, 290, 3960, 4220), bat(4640, 190, 4420, 4860), walker(5120, 420, 5020, 5300), hopper(5640, 420, 5580, 5700)],
      checkpoints: [[2160, 440], [3920, 290]],
      sparks: [].concat(line(260, 560, 5), [[705, 530], [895, 505], [1085, 530]], arc(1470, 540, 4, 140, 80), line(1930, 480, 3),
        arc(2520, 390, 8, 580, 50), arc(3390, 440, 4, 140, 70), [[3700, 390], [3700, 340], [3705, 290]], [[4395, 265], [4595, 285], [4800, 310]], line(5240, 280, 3), arc(5450, 360, 4, 130, 70))
    },
    {
      name: 'Ember Foundry', theme: 'foundry', width: 6100, height: 820,
      tip: 'Time the saws and hammers.',
      start: [110, 570], goal: [5900, 600],
      solids: [
        land([0, 600], [500, 600]),
        land([1000, 600], [1950, 600]),
        land([2500, 600], [3520, 600]),
        land([3720, 600], [4600, 600]),
        land([5140, 600], [6100, 600]),
        plank(3050, 500, 100)
      ],
      conveyors: [conveyor(560, 590, 380, -110), conveyor(4650, 590, 200, 130)],
      movers: [mover(1990, 580, 120, 0, -110, 3.4), mover(2180, 500, 120, 140, 0, 3.6), mover(4890, 570, 110, 130, 0, 3.2)],
      liquids: [liquid(500, 500, 665, 'lava'), liquid(1950, 550, 665, 'lava'), liquid(3520, 200, 665, 'lava'), liquid(4600, 540, 665, 'lava')],
      saws: [saw(1280, 590, 34, 0, -190, 2.8), saw(3440, 596, 30), saw(5450, 590, 34, 0, -180, 2.6, 0.3)],
      hammers: [hammer(1620, 290, 260, 1.0, 3.0), hammer(3920, 290, 260, 1.05, 2.8), hammer(4320, 290, 260, 1.05, 2.8, 0.5)],
      crates: [[2720, 600]],
      buttons: [{ id: 'a', x: 2920, y: 600 }],
      gates: [{ id: 'a', x: 3200, y: 600, h: 260 }],
      spikes: [spikes(5640, 600, 60)],
      enemies: [walker(300, 600, 220, 450), spiker(1100, 600, 1050, 1200), walker(1800, 600, 1730, 1900), walker(3060, 600, 2990, 3150), spiker(4100, 600, 4060, 4180), hopper(5300, 600, 5220, 5380), bat(5750, 450, 5600, 5850)],
      checkpoints: [[1830, 600], [3290, 600], [5200, 600]],
      sparks: [].concat(line(600, 540, 7, 50), arc(1230, 480, 4, 120, 40), line(1420, 560, 3), arc(1970, 450, 7, 500, 60),
        line(2760, 560, 3), line(3060, 460, 2), arc(3500, 540, 5, 240, 90), line(4050, 560, 4), arc(4620, 520, 7, 500, 70), arc(5590, 540, 4, 160, 80)),
      signs: [[380, 600, 'Belts push you around'], [2580, 600, 'Crate + switch = open sesame']]
    },
    {
      name: 'Storm Citadel', theme: 'citadel', width: 5600, height: 820,
      tip: 'Stomp the Warden while it is dizzy.',
      start: [110, 570], goal: [5380, 600],
      solids: [
        land([0, 600], [620, 600]),
        land([1150, 600], [1700, 600], [1700, 510], [1900, 510]),
        land([2600, 500], [3000, 500], [3150, 600], [5600, 600]),
        plank(3950, 480, 140), plank(4470, 480, 140)
      ],
      movers: [mover(660, 570, 120, 150, 0, 3.4), mover(940, 530, 120, 80, 0, 3.4, 0.5)],
      crumbles: [crumble(1970, 500, 110), crumble(2160, 480, 110), crumble(2360, 490, 120)],
      liquids: [liquid(620, 530, 665, 'storm'), liquid(1900, 700, 665, 'storm')],
      saws: [saw(1450, 590, 32, 0, -200, 2.8)],
      hammers: [hammer(3380, 320, 235, 1.0, 2.9)],
      spikes: [spikes(380, 600, 70), spikes(2830, 500, 60)],
      enemies: [spiker(1260, 600, 1190, 1330), bat(1020, 420, 900, 1140), walker(1800, 510, 1740, 1870), bat(2250, 340, 2100, 2420), hopper(2720, 500, 2660, 2780)],
      boss: { x: 4600, y: 600, min: 3800, max: 4780, trigger: 3860 },
      gates: [{ id: 'boss', x: 4980, y: 600, h: 700 }],
      checkpoints: [[1200, 600], [2650, 500], [3620, 600]],
      sparks: [].concat(arc(340, 540, 4, 150, 80), arc(650, 500, 8, 470, 60), line(1550, 560, 3), [[2025, 450], [2215, 430], [2420, 440]], line(3200, 560, 3), line(3960, 440, 3), line(4480, 440, 3), line(5080, 560, 5)),
      signs: [[3770, 600, 'The Warden awaits…']]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
