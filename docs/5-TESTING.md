# 5. Testing

The checks run in Node.js, without a browser and without installing anything.

```powershell
node tests/run-all.js
```

This runs all 49 checks at the same time and takes about one and a half minutes on a fast computer. At the end it says how many passed and shows the output of those that failed.

| Shorter | What it runs |
|---|---|
| `node tests/run-all.js quick` | rules, tempers, Bikaner routes: about 10 seconds |
| `node tests/run-all.js work` | only checks with "work" in the name; also `nav`, `cars`, `chakan`, `pune`, `scooter` and so on |

## What each check does

| File | What it checks |
|---|---|
| `check-chakan.js` | Pune: land below the road, height under bridges, and long autopilot drives in every lane |
| `check-bikaner.js` | Bikaner: every ready-made route, grip, edges and flyovers |
| `check-nav.js` | the route finder with random starts and goals, then drives some of the routes |
| `check-autopilot.js` | whether the autopilot gets past somebody who stands beside or in front of the car, with a hatchback and a lorry |
| `check-cars.js` | one vehicle driving a long route |
| `check-rules.js` | fines, fuel, damage, money |
| `check-squares.js` | the loading and removing of map squares: nothing missing near the car, nothing kept far behind |
| `check-temper.js` | how anger grows and fades |
| `check-work.js` | jobs: offers, pay, clock, stars, and damaged saved data, and driving nine jobs on each map with a hatchback, a Fortuner and a lorry. Every job has to arrive |
| `check-view.js` | in the **browser**: looks for things that stick into the road |

For `check-view.js`, start the local server, open a map, press F12 and enter:

```js
await import("./tests/check-view.js"); checkView()
```

## What the checks cannot see

They know nothing about pictures, sound or traffic on the screen. After a change, look yourself:

- [ ] The game opens by double-click on `index.html`, not only from the server
- [ ] Both maps load, and the console (F12) shows no red lines
- [ ] Drive, brake and turn with the keys, on the road and off it
- [ ] Take a job with J and finish it
- [ ] Open the garage, change the vehicle, paint and rims
- [ ] Look at noon, dusk and night (press L)
- [ ] Phone size: in F12, switch the device view to a phone held sideways
- [ ] The frame rate with Settings, Frame rate, Shown
