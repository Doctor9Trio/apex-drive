# Model and sound converters

These scripts turned the downloaded models and recordings into the files in `assets/`. **The game does not need them.** They are kept so that the work can be understood and repeated.

They are saved as they were used. They have not been run again since they were moved here, and they expect the downloaded originals, which are **not** in this project (about 2.5 GB). The names, authors and links of all originals are in [CREDITS.txt](../../CREDITS.txt).

| Folder | What it made |
|---|---|
| `vehicles/` | `assets/cars/*.js` (`pack.mjs`) and `src/vehicles/car-lite.js` (`lite.mjs`) |
| `traffic/` | `assets/life/traffic.js`: run `node make.js <folder with the .glb files>`. It needs no other software than Edge or Chrome |
| `scorpio/` | the rebuilt Scorpio body, called by `vehicles/pack.mjs`. Its cached intermediate files (17 MB) are not kept |
| `bikes-and-riders/` | the Bullet and scooter with riders, and the two-wheelers in `assets/life/bikes.js` |
| `people/` | `assets/life/man*.js`, `woman*.js`, `child1.js` |
| `animals/` | cow, camel, dogs, goat, cat, pigeon in `assets/life/` |
| `sounds/` | `assets/sounds/*.js` |

You need Node.js (run `npm install` in the folder that has a `package.json`), Python with numpy, scipy and Pillow, and ffmpeg for the sounds.

The two file formats are described in [docs/3-CODE-GUIDE.md](../../docs/3-CODE-GUIDE.md#file-formats).
