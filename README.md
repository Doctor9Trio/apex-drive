# Apex Drive

**Drive the real streets of Pune and Bikaner in your browser.** Real roads and buildings from open map data, 13 vehicles, live traffic, people and animals, day and night, and jobs that pay. Nothing to install.

![Bikaner, near Kote Gate](docs/images/bikaner.jpg)

In the game's own menu it is called *Drive India*.

## Play

1. Open the [latest release](https://github.com/Doctor9Trio/apex-drive/releases/latest) and download **Source code (zip)** at the bottom, or press **Code**, then **Download ZIP** on this page.
2. Unzip it.
3. Double-click **`index.html`** and press **Drive**.

You need an up-to-date Edge, Chrome or Firefox with hardware acceleration (tested in Edge on Windows), and an internet connection: the 3D library Three.js is loaded from the web. If the game does not start, see [Setup and problems](docs/2-SETUP-GUIDE.md).

## What is in it

- **Two maps.** Pune district from Chakan through Kuruli and Moshi to Akurdi, and Bikaner within 5 km of Jawahar Nagar, old city and Junagarh Fort included.
- **13 vehicles.** SUVs, saloons, a sports coupe, an auto-rickshaw, a goods lorry, a motorbike and a scooter, each with its own weight, power and grip.
- **Car physics.** Weight shift, suspension, tyre grip by surface, slides, ABS and traction control, automatic or manual gears.
- **Living streets.** Traffic that queues at signals, walkers, cows, camels, goats and dogs. Hoot too much and drivers get angry.
- **Paid work.** Passengers, parcels, medicine and loads, with stars, tips and ranks.
- **Rules of the road.** Speed limits, red lights, fines, fuel, damage, petrol pumps and repair shops.
- **Finding the way.** A small and a big map, turn-by-turn directions and an autopilot.
- **Light and sound.** A 24-hour day, soft shadows, reflections, motion blur and real recordings.
- **Phones.** Steering wheel and pedals on the touch screen.

| | |
|---|---|
| ![Pune, Bharat Mata Chowk](docs/images/pune.jpg) | ![Dusk on the MIDC road, with the pay card of a finished job](docs/images/dusk.jpg) |
| ![The garage](docs/images/garage.jpg) | ![The job board](docs/images/work.jpg) |
| ![The main menu](docs/images/menu.jpg) | ![On a phone](docs/images/phone.jpg) |

## Main keys

| Key | What it does |
|---|---|
| W A S D or arrows | drive |
| Space | brake, handbrake while turning |
| H | horn |
| C | change the camera |
| J | find paid work |
| M | map: click to set a destination |
| P | way to a petrol pump or repair shop |
| T | autopilot |
| R | put me back on a road |
| Esc | pause and settings |

All keys are in the [player guide](docs/1-PLAYER-GUIDE.md).

## For developers

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org/) 0.160. There is no build step and there are no packages to install.

```sh
git clone https://github.com/Doctor9Trio/apex-drive.git
cd apex-drive
npm start      # local server on http://localhost:8765 (uses Python)
npm test       # all 49 checks, about one and a half minutes (uses Node.js)
```

```
index.html          the game page: open this
src/                the program
  core/             roads, car physics, junctions, route finder
  maps/             Pune and Bikaner: buildings, places, scenery
  graphics/         light, materials, textures, camera
  vehicles/         garage, vehicle figures, models shaped in code
  life/             people, animals, traffic and their tempers
  play/             fuel, fines and damage, paid work, breakers and pumps
  audio/  ui/       sound; menu, maps and directions
css/                the look of menus and displays
data/               streets, buildings and heights of both maps
assets/             cars, people, animals, sounds, pictures
tests/              the automatic checks
tools/              scripts that made the map data, models and sounds
docs/               the guides
```

| Guide | What it is about |
|---|---|
| [1. Player guide](docs/1-PLAYER-GUIDE.md) | keys, jobs, money, fines, vehicles |
| [2. Setup and problems](docs/2-SETUP-GUIDE.md) | open, share or publish the game |
| [3. Code guide](docs/3-CODE-GUIDE.md) | how it works, file by file |
| [4. How to change things](docs/4-HOW-TO-CHANGE.md) | add a vehicle, a place, a job, a sound |
| [5. Testing](docs/5-TESTING.md) | the checks, and what to look at by eye |
| [Handover](docs/HANDOVER.md) | state, known limits, open work |
| [Changelog](CHANGELOG.md) | what changed in each version |

## Good to know

- Not everything is true to life. Some vehicles are look-alikes, and many of Bikaner's houses, all speed breakers and the adverts are made up. The [full list](docs/HANDOVER.md#what-is-not-real) says which.
- On a slow graphics chip choose Settings, Graphics, **Low**.

## Credits and licences

- **Map data** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), Overture Maps, Google Open Buildings.
- **Models and sounds** were made by others and have their own licences (mostly CC BY 4.0, CC BY-SA, MIT and CC0). One traffic model, the Suzuki Eeco, is for **non-commercial use only**. Every maker is named in [CREDITS.txt](CREDITS.txt). Keep that file with every copy.
- **The code** has no licence yet, so all rights stay with its owner.
- Car names and badges belong to their owners, who have nothing to do with this game.
