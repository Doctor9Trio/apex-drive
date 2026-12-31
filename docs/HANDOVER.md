# Handover

State: 30 December 2026.

## What is handed over

A complete, playable driving game with two maps and 13 vehicles. It has no server, no database, no accounts and no running costs. The [code guide](3-CODE-GUIDE.md) explains how it works.

**Tested on this state:**

- all 47 automatic checks passed
- both maps opened in the browser from the local server: no file missing, 13 vehicles load
- both maps opened directly from the folder in Edge
- a job driven from start to pay card (on Pune, just before the files were put into folders)

**Not tested:**

- the real frame rate on a normal screen, and the sound by ear
- Firefox, Safari and real phones (the phone layout was only looked at in a phone-sized window)
- the scripts in `tools/` that build the map data and the models: only their paths were changed

## Do this first

1. Get the project from <https://github.com/Doctor9Trio/apex-drive>:

   ```powershell
   git clone https://github.com/Doctor9Trio/apex-drive.git
   ```

2. Run `node tests/run-all.js`.
3. Open both maps and drive.
4. Read [How to change things](4-HOW-TO-CHANGE.md).

## Rules to keep

- The game must open by **double-click**. So: only script files, no `fetch` of own files, no external ES modules.
- **Both maps** share the physics, graphics, traffic and rules. Test both.
- The default car is the **Fortuner**.
- `CREDITS.txt` and the Credits page must stay: the licences require it. Some sounds are CC BY-SA, so changed versions of those must keep the same licence.
- **The Suzuki Eeco model is for non-commercial use only.** If the game is ever sold or earns money, take `eeco` out first; CREDITS.txt names the places.
- The map data is under the ODbL licence: keep "© OpenStreetMap contributors" on the screen.

## What is not real

Say this openly when you show the game:

- **Thar:** the body is a Jeep Wrangler. **Bullet:** a repainted 1970 Yamaha. No good free models were found.
- The hatchback, the player's lorry, the small tempos, the tankers, some buses and the cones are shaped in code.
- Bikaner's ordinary houses and Lalgarh Palace were made without photos. Junction signals in Bikaner, breakers, potholes and Pune's repair shops are placed by rule, not from data.
- Pune's direction boards are added; the adverts on hoardings are made up.
- Angry shouts are words on the screen with market sound, not recorded voices.
- Fuel is used up ten times faster than in life. Fines follow the 2019 law only roughly.
- Car names and badges belong to their owners. **Get legal advice before selling the game or using it in advertising.**

## Known limits

- It needs the internet for Three.js. To be free of that, put the library into the project as a script that also works by double-click.
- On an Intel UHD 770 the frame rate is limited by drawing pixels. The smoother edges on Low cost about 2 ms a frame.
- The autopilot can still get stuck, but rarely: 2 times in 291 km of random trips, mostly in the densest traffic (103 times in 314 km before the last repair). It then stops and says so: press R, then T. Tight corners between walls are the hardest for the lorry, and it sometimes scrapes along one.
- Finding a way can stop the picture for a moment: usually under 0.1 s, at worst nearly 1 s, on Bikaner.
- Traffic is still thin in places: in simulated drives there were on average about 3 vehicles within 45 m in Pune and 2 in Bikaner.
- Several source files are written very densely, and the main program sits inside `index.html`. That is on purpose for opening by double-click, but it makes reading harder.

## Open work

In the order I would do it:

1. **Something to earn for.** Money buys only fuel and repairs, and all vehicles are free from the start. Three reviewers scored version 1.0.0: Looks 8.6, Code 8.9, Gameplay 9.0 out of 10, but only 8.3 as a game to come back to, for this reason. The faults they found are repaired (see the [changelog](../CHANGELOG.md)); the repaired version has not been scored.
2. More variety in Pune's buildings.
3. More traffic near the player in Bikaner, with the frame rate measured.
4. Try it on real phones and in Firefox.
5. Bring Three.js into the project, so that no internet is needed.

## Where things came from

| What | Source |
|---|---|
| Streets and buildings | OpenStreetMap, Overture Maps, Google Open Buildings |
| Heights | AWS Terrain Tiles |
| Hand-made Pune buildings | Street View and aerial views, January and February 2026, drawn anew in code |
| Models, people, animals, sounds | open licences, all listed in `CREDITS.txt` |

The downloaded originals (about 2.5 GB) are not in this project. The scripts that converted them are in `tools/model-converters/`.
