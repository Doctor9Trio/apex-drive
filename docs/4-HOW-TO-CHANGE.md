# 4. How to change things

**Before you start:** make a Git branch, or copy the whole folder.
**After every change:** run `node tests/run-all.js quick`, reload with Ctrl+F5, and drive a little on **both** maps. They share most of the code.

## Change how a vehicle drives

Open `src/vehicles/garage.js` and find the vehicle in the list `C`:

| Field | Meaning |
|---|---|
| `m` | mass in kg |
| `bhp`, `nm` | power and torque |
| `cg` | height of the centre of mass: higher leans more |
| `grip` | tyre grip, 1 is the standard car |
| `off` | extra grip off the road |
| `tall` | gearing: more is a higher top speed and slower acceleration |
| `cda` | air drag |
| `rear` | share of the drive at the back wheels |
| `paints` | colours, as `0xrrggbb` |

Then measure it and copy the result into `TEST` in `src/ui/menu.js`, so that the garage shows the truth:

```powershell
node tools/measure-vehicles.js scorpio
```

## Add a vehicle

1. Get a model whose licence allows it. Write the maker, link and licence into `CREDITS.txt` **and** into `CREDITS` in `garage.js`.
2. Turn it into `assets/cars/<id>.js` (see [the format](3-CODE-GUIDE.md#file-formats) and `tools/model-converters/vehicles/`).
3. Add an entry to `C` and the id to `ORDER` in `garage.js`.
4. Add a line to `TEST` in `src/ui/menu.js` and a picture `assets/img/car-<id>.webp`.
5. Run `node tests/check-cars.js <id> pune` and `node tests/check-cars.js <id> bikaner`.

## Add a place to start from

In `src/ui/menu.js`:

1. Add `["Name", x, z]` at the **end** of `places` of that map in `MAPS`. You get x and z by driving there and typing `game.car.x` and `game.car.z` in the console.
2. For Pune, add its number to the right city in `CITIES`. For Bikaner, add it to the list of numbers.

The place then also appears on the map and as a goal for jobs. The car is put on the nearest street.

## Add or change a job

Open `src/play/work.js`. Each line of `KINDS` is one kind of job: `id`, `title`, `who` (what is carried), `fits` (which vehicles), `pay` (times the normal pay), `clock: true` for a time limit, and the words `take` and `give`. The ranks are in `RANKS`. Then run `node tests/run-all.js work`.

## Change fines, fuel or repair costs

Open `src/play/rules.js`: `limit` (speed limits), the calls of `fine(...)` (amounts), `TANK` and `THIRST` (fuel), `PER`, `LITRE` and `HOME` (prices). Then run `node tests/check-rules.js`.

## More or fewer people and vehicles

In `index.html`, `PRESETS`, change `life: { people, animals, rides, parked }`. Watch the frame rate (Settings, Frame rate, Shown).

## Add a sound

1. Use a recording whose licence allows it and add it to `CREDITS.txt`.
2. Put it as a small mono mp3 in base64 into one of the packs in `assets/sounds/`.
3. Use its name in `src/audio/sound.js`: `KINDS` for engines, `OTHERS` for traffic, `CALLS` for animals.

## Change colours, texts and layout

- Look of menus and displays: `css/style.css`. The main colours are at the top.
- Texts of the panels: `index.html`. Loading tips: `TIPS` in `src/ui/menu.js`.
- Phone layout: the rules that begin with `.touch` in `css/style.css`.

## Add a new source file

1. Put it into the fitting folder in `src/` and let it hand out one global.
2. Add its path without `.js` to `FILES` in `index.html` (for one map) or to the list of common files a few lines below. **The order matters**: a file must come after those it needs at once.
3. Add it to `src/modules.js`.

## Move or rename files

Paths are written in `index.html`, in the `require(...)` lines of `src/`, `tests/` and `tools/`, and in `garage.js`, `life.js`, `sound.js` and `menu.js` for the assets. Afterwards run all checks and open both maps.

## Make the map data again

This is only needed for newer map data. The downloads are not part of this project.

- **Bikaner:** `python tools/build-bikaner.py <folder>`. The top of the script lists what the folder must hold. It needs Python with duckdb, numpy, shapely and Pillow.
- **Pune:** `node tools/build-data.js …`. The top of the script lists the inputs. It takes the finished first part of the road from the existing data file, so keep a copy of `data/chakan-data.js`.

Both write into `data/` and replace the file there.
