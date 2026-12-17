# Ember Roll

A rolling-ball platformer that runs in the browser. Guide Ember, a very round hero, through five lands, past grumps, saws and lava, to the Warden of the Storm Citadel.

Plain HTML, CSS and JavaScript. No build step, no backend, no libraries, no downloaded assets: the art is drawn on a canvas and the sound is synthesised in the browser.

![Four of the five levels](docs/screenshot.jpg)

## Features

- Rolling physics with slopes, momentum, variable-height jumps, and forgiving jump timing
- Five levels with their own scenery, music and mechanics
- Stompable and spiky enemies, a three-hit boss
- Moving platforms, crumbling ledges, springs, conveyor belts, crates, switches and gates
- Checkpoints, hearts, collectible sparks, a three-star rating per level
- Level select with saved progress (stored in your browser)
- Keyboard, touch and gamepad controls

| # | Level | What it introduces |
|---|-------|--------------------|
| 1 | Sunny Meadows | Rolling, jumping, stomping |
| 2 | Whisperwood | Crates and switches, moving platforms, springs |
| 3 | Crystal Hollows | Darkness, crumbling ledges, bats |
| 4 | Ember Foundry | Lava, saws, hammers, conveyor belts |
| 5 | Storm Citadel | Everything, then the Warden |

## Controls

| Action | Keyboard | Gamepad | Touch |
|--------|----------|---------|-------|
| Roll | ← → or A D | Stick / D-pad | ◀ ▶ |
| Jump (hold for height) | Space, ↑ or W | A | ▲ |
| Pause | Esc or P | Start | ❚❚ |
| Back to last flag | R | | Pause menu |
| Sound on/off | M | | 🔊 |

**Stars:** one for finishing, one for collecting 80% of the sparks, one for taking no hits.

## Run it locally

Download or clone the repository, then **double-click `index.html`**. That is all.

If you prefer to serve it over HTTP (closer to how GitHub Pages behaves), run one of these in the project folder and open the address it prints:

```bash
python3 -m http.server 8000      # then visit http://localhost:8000
npx serve .                      # needs Node.js
```

The local server is only a convenience. The game does not depend on it.

## Deploy with GitHub Pages

1. Create a new repository on GitHub, for example `ember-roll`.
2. From the project folder, push the files (replace `YOUR-NAME`):

   ```bash
   git init
   git add .
   git commit -m "Add Ember Roll"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/ember-roll.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to *Deploy from a branch*.
5. Choose branch **main** and folder **/ (root)**, then **Save**.
6. After the deployment finishes (usually a minute or two), the game is at `https://YOUR-NAME.github.io/ember-roll/`.

`index.html` must sit at the top level of the repository, not inside an extra folder.

All asset paths are relative, so the game works from a repository subdirectory and keeps working if you rename the repository. The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.

## Project structure

```
.
├── index.html            Page, menus and HUD
├── css/style.css         Interface styling
├── js/
│   ├── core.js           Constants and helpers (tune physics here)
│   ├── levels.js         The five levels, as data
│   ├── world.js          Simulation: physics, collisions, enemies, boss
│   ├── art.js            Themes, parallax backgrounds, terrain
│   ├── render.js         Characters, props, particles, lighting
│   ├── audio.js          Synthesised sound and music
│   ├── input.js          Keyboard, touch, gamepad
│   └── main.js           Game loop, camera, menus, saved progress
├── assets/favicon.svg
├── docs/screenshot.jpg
├── tests/                Optional; the game does not load these
└── .nojekyll
```

Scripts are plain `<script>` tags rather than ES modules so that the game also runs straight from disk.

## Editing levels

Each level in `js/levels.js` is a list of pieces. Coordinates are in pixels and `y` grows downward.

```js
land([0, 600], [500, 600], [650, 540], [900, 540])  // ground, traced along its top
plank(1420, 490, 170)                               // one-way ledge: x, y, width
walker(1560, 600, 1320, 1680)                       // enemy: x, y, patrol from, to
```

A full-height jump rises about 130 px and covers about 270 px at top speed. After editing, run the completion test below.

## Tests

Optional, and only for development.

```bash
node --test tests/*.test.js     # game rules: collisions, enemies, checkpoints, boss
node tests/autopilot.js         # plays all five levels start to exit

pip install playwright
python -m playwright install chromium
python tests/browser.py         # menus and controls in a real browser, served from a subfolder
```

The browser test starts a temporary server on your own machine while it runs.

The autopilot proves each level *can* be finished. It searches for inputs, so it says nothing about how hard a level feels to a person.

## Browser support

Any current version of Chrome, Edge, Firefox or Safari. Automated testing was done in Chromium only.
