# 2. Setup and problems

## What you need

- A computer with an up-to-date **Edge, Chrome or Firefox**, with hardware acceleration switched on
- An **internet connection**: Three.js 0.160.0 comes from `cdn.jsdelivr.net` every time the game starts
- About 40 MB of disk space

Nothing has to be installed to play.

## Ways to open the game

**From the folder (simplest).** Double-click `index.html`.

**From a local server (best for developers).** With Python installed, open a terminal in this folder:

```powershell
npm start
```

or, without Node.js:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open <http://localhost:8765/>. Press Ctrl+C in the terminal to stop.

**On a phone.** Publish the folder on a web host as below, or start the server with `--bind 0.0.0.0` and open `http://<address of the computer>:8765/` on the phone in the same Wi-Fi. That makes the folder readable for everybody in that network, so stop the server afterwards.

## Share or publish it

- **Send it to somebody:** zip the whole folder. The other person unzips it and opens `index.html`.
- **Put it on the web:** upload the whole folder to any host for static files. There is no server program, database or build step. `docs/`, `tests/` and `tools/` may be left out; `CREDITS.txt` must stay.

## Open a certain place directly

Add this to the address:

| Part | Values |
|---|---|
| `map` | `pune` or `bikaner` |
| `place` | number of the start, from 0, in the order of `MAPS` in `src/ui/menu.js` |
| `car` | `fortuner scorpio thar gclass x5 q7 hatch ambassador rs5 auto truck bullet scooter` |
| `paint`, `rim` | number of the colour, from 0 |
| `drive` | skips the menu |

Example: `index.html?map=bikaner&place=4&car=thar&drive`

## If something goes wrong

| What you see | What to do |
|---|---|
| "The 3D library could not be loaded" | Check the internet connection. A company firewall may block `cdn.jsdelivr.net` |
| "… could not be loaded. Keep the whole game folder together" | A file is missing or was moved. Copy the complete folder again |
| "This browser is not giving the page 3D graphics" | Follow the steps on the screen: switch on hardware acceleration, then restart the browser |
| It is slow or jerky | Settings, Graphics, **Low**. Switch motion blur off. Close other tabs. Plug a laptop in |
| No sound | Browsers allow sound only after the first key or click. Press U, and check the volume in Settings |
| No people or traffic, or no sound at all | `assets/life/` or `assets/sounds/` is missing. The game runs on without them |
| It still looks old after a change | Press Ctrl+F5 to load everything afresh |
| Start again from nothing | See below |

**Delete all saved progress:** on the game page press F12, open *Console*, paste this and press Enter:

```js
Object.keys(localStorage).filter(k => k.startsWith("drive-")).forEach(k => localStorage.removeItem(k)); location.reload();
```

This deletes money, stars, vehicle state and settings of this game in this browser. It cannot be undone.
