# 3. Code guide

## The idea in short

- Plain HTML, CSS and JavaScript. **No build step and no installed packages.** What is in the folder is what runs.
- Drawing uses Three.js 0.160.0, loaded from a CDN by `index.html`.
- Every file in `src/` is an ordinary script that hands out **one global object**, for example `window.CarSim`.
- Everything the game loads from its own folder is a `.js` file, even models and sounds (as base64 text). Browsers refuse to read other files on a page opened by double-click, and refuse external ES modules there too.
- The world is computed in plain numbers, separate from the drawing. That is why the roads, physics, routes, fines and jobs can be tested in Node.js without a browser.

`src/modules.js` offers the same parts as ES modules for another page or a bundler. The game itself does not use it.

## What happens at the start

All of this is in `index.html`, in the last `<script>`:

1. `garage.js` and `menu.js` load. The map, place and car come from the address or from last time.
2. The loading screen opens. Three.js and the files of **one** map load (the lists are in `FILES`).
3. The world is built from the map data, then the scenery, then the graphics.
4. People and traffic are added, shaders are prepared.
5. The menu opens over the living town, or driving starts at once with `&drive` in the address.

## What happens in every frame

`frame()` in `index.html` calls, in this order:

1. `simulate(dt)`: clock, signals, input or autopilot, car physics, fuel and fines, the job, traffic and people, sound
2. horn of the autopilot, tyre smoke, the car's model, camera, sun and shadows
3. `gfx.draw()`: draws the picture with all effects
4. the display and the small map, a few times a second

`pace()` keeps driving smooth. It aims at the rate of the screen, at most 90 pictures a second, and goes by the time the graphics card itself needs (`gfx.stat.gpu`; where the browser does not tell it, by trying). `STEPS` in `index.html` lists what it changes: the share of the screen's size the world is drawn at (`scale` in `graphics.js`, which enlarges and sharpens it) and the edge smoothing.

What keeps a picture cheap, and is easily lost again:

- Nothing in the scene works out its place by itself (`matrixAutoUpdate` is off). After moving something, call `updateMatrix()`, or give it a parent that does.
- Lists of places that change in each picture go through `Gfx.ring()`: three buffers in turn. Without it, an Intel chip waits up to 10 ms a picture.
- Layers: 0 everything, 1 only the driver's view, 2 only shadows, 3 only reflections, 4 the driver's view and the water but not the car's paint.
- To measure, take the limit of the screen off (`--disable-gpu-vsync --disable-frame-rate-limit`) and also try the weak chip (`--force_low_power_gpu`).

## File by file

### `src/core/`: the world in numbers

| File | Global | What it does |
|---|---|---|
| `world.js` | `World` | builds the Pune world: roads, land, barriers, collisions, routes. Also the clock and the neighbour grid used by both maps |
| `junctions.js` | `Junctions` | joins roads without steps; traffic signals |
| `car.js` | `CarSim` | car physics, weights and knocks, and the autopilot (`Pilot`). `Pilot.room()` says how far the car can go on its real way before it touches somebody, `walls()` the same for walls, and `choose()` picks the side to pass on. `life.js` uses `room()` for the free distance `W.gap` and tells in `W.ahead` who stands there and in `W.folk` how near people on foot are |
| `nav.js` | `Nav` | finds the quickest legal way and the turns; the street field for traffic |

### `src/maps/`: what is particular to each map

| File | Global | What it does |
|---|---|---|
| `pune/places.js` | `Places` | the tools for hand-made buildings |
| `pune/real.js` | `Real` | EKA plant road and MIDC road |
| `pune/kuruli.js`, `chimbali.js`, `moshi.js`, `akurdi.js`, `silver.js` | none | the buildings of each stretch, added to `Places` |
| `pune/landmarks.js`, `signs.js` | `buildLandmarks`, `buildParked`, `buildSigns` | gatehouse, toll plaza, bridges, pumps, boards, signals |
| `pune/scenery.js` | `buildScenery` | turns the Pune world into 3D shapes. Where things stand is decided once, at the start (heights, collisions, lists); the shapes of buildings, roads, walls and small things are made per square of 420 m by `build(cell, light)` when `squares.js` asks. To add something that stands on the map, call `later(x, z, metres it is seen from, function that adds it to home.g)`; something added to `scene` directly stays for the whole drive |
| `bikaner/bikaner-world.js` | `BikanerWorld` | builds the Bikaner world from its data |
| `bikaner/bikaner-places.js` | `BikanerPlaces` | landmarks, ready-made routes, signs, labels |
| `bikaner/bikaner-scenery.js` | `buildBikaner` | draws the city in squares of 200 m around the car |

### `src/graphics/`

| File | Global | What it does |
|---|---|---|
| `graphics.js` | `Gfx` | shadows, reflections, water, motion blur, colour grade, daylight, culling |
| `textures.js` | `Tex` | paints every surface in code. `release` lets go of the page's copy once the graphics card has a picture, so use `X.texture(canvas, { live: true })` for one that changes later, and `X.board(w, h)` in place of `X.mk` for boards that come and go with the distance |
| `grass.js` | `Grass` | the grass of both maps: square beds of real blades, lighter with distance, drawn only where the camera looks |
| `squares.js` | `Squares` | builds the map squares near the car, the way ahead first, and removes those far behind (used by Pune; Bikaner has its own) |
| `effects.js` | `buildEffects` | tyre marks, smoke, dust |
| `camera.js` | `Cams` | the five cameras and the shaking |

### `src/vehicles/`

| File | Global | What it does |
|---|---|---|
| `garage.js` | `Garage` | the list of vehicles with their figures, loading, paint, rims, and the garage hall |
| `carmodel.js`, `truckmodel.js` | `buildCar`, `buildTruck` | the hatchback and the lorry, shaped in code |
| `car-lite.js`, `bike-lite.js` | `liteCar` | light models for traffic, parked cars and parked bikes |
| `real.js` | `realCar`, `realPaint` | traffic, parked vehicles and the policeman from downloaded models (`assets/life/traffic.js`), with rolling and steering wheels |

### `src/life/`

| File | Global | What it does |
|---|---|---|
| `life.js` | `Life` | people, animals and traffic: appear, walk, drive, queue, give way. `stand()` puts a vehicle's wheels on the road, `veiled()` dissolves one detail level into the next. `beside()` finds the place to walk beside a street, `squeeze()` the one in a narrow lane between walls, and `e.over` marks somebody who crosses |
| `animals.js` | `Fauna` | how animals behave |
| `temper.js` | `Temper` | who hears the horn, and who gets angry |

### `src/play/`

| File | Global | What it does |
|---|---|---|
| `rules.js` | `Rules` | speed limits, fines, fuel, damage, money |
| `work.js` | `Work` | paid jobs, stars, ranks, trip card |
| `hazards.js` | `Hazards` | speed breakers, potholes, signal poles, pumps, repair shops |

### `src/audio/` and `src/ui/`

| File | Global | What it does |
|---|---|---|
| `sound.js` | `Sound` | engines, horns, streets, animals; at most 12 voices at once |
| `menu.js` | `Menu` | loading screen, main menu, garage panel, settings, touch controls, and the list of maps and places |
| `mapui.js` | `MapUI` | small map, big map, directions |

## Conventions

- **Units:** metres, seconds, radians, kilograms. Speeds in the code are m/s; only the display uses km/h.
- **Axes:** x is east, z is south, y is up. A heading of 0 points east.
- **Origin:** Pune at 18.7093° N, 73.8475° E; Bikaner at Jawahar Nagar, 28.0214° N, 73.2893° E.
- **Models:** x forward, y up, z to the right, wheels or feet on y = 0.
- **Road rank:** 0 (path) to 9 (highway). Speed limits go by road class instead, because ranks differ between the maps.
- **Node and browser:** files that are tested without a browser end with `if (typeof module !== "undefined") module.exports = api; else root.Name = api;`. Keep that line.
- The code is written densely, with long lines. Search by function name instead of scrolling.

## Looking inside the running game

Press F12 and type `game` in the console.

| Command | What it does |
|---|---|
| `game.car` | position, speed and state of the car |
| `game.hold(true)` / `game.hold(false)` | stop and go on |
| `game.simulate(1/60)` | compute one step |
| `game.clock.hour = 19` | change the time |
| `game.look("orbit")` | change the camera |
| `game.setPilot(true)` | switch the autopilot on |
| `game.life.list()` | everybody who moves |

## Graphics settings

`PRESETS` in `index.html` holds Low, Medium and High: resolution, shadows, view distance, number of people and vehicles. On Intel graphics the game starts on **Low**, otherwise on **Medium**; what the player chooses is remembered. Low was tuned on an Intel UHD 770, where the time goes into colouring pixels, not into the number of triangles. To make the game faster there, cut resolution or effects, not shapes.

## What is saved

All in the browser's `localStorage`:

| Key | What it holds |
|---|---|
| `drive-choice-2` | map, place, car, paint, rim |
| `drive-settings`, `drive-day` | settings, length of a day |
| `drive-looks` | paint and rims of each vehicle |
| `drive-care` | fuel and condition of each vehicle |
| `drive-dues` | money: above zero is owed, below zero is money in hand |
| `drive-work` | jobs done, stars, best times |
| `drive-own` | a note for pages opened from a folder |

## File formats

**Vehicle**, `assets/cars/<id>.js`: `CARDATA.<id> = "<base64>"`. Inside: 4 bytes with the length of the header, a JSON header (`size`, `LF` and `LR` for the axles, `wheels`, `mats`, `parts`, `imgs`), then the numbers of the shapes.

**Person or animal**, `assets/life/<id>.js`: `MOVERS["<id>"] = {...}` with

| Field | What it is |
|---|---|
| `n`, `nf` | points, and frames in all |
| `box`, `h` | outer size, height in metres |
| `pos`, `nrm`, `uv` | places, directions and picture points, as base64 |
| `idx`, `far` | triangles near and far |
| `tex` | the picture as a data address |
| `clips` | for example `walk: { f: first frame, n: frames, dur: seconds, len: metres per cycle }` |

**Sounds**, `assets/sounds/<pack>.js`: `SOUNDS.<name> = { b: "<mp3 in base64>", … }`. The packs are `core`, `street`, `animals`, `desert`.

**Map data**, `data/*.js`: made by the scripts in `tools/`. Do not edit by hand.
