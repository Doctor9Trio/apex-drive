# Changelog

## 1.0.3 (31 December 2026)

- Vehicles no longer bump, sink or pop as they come closer. Their wheels rest on the road at every distance (before, more than half of the far ones in Pune hung or sank by over 5 cm, some by half a metre), a finer shape dissolves in dot by dot instead of jumping in, and vehicles keep to their own street's height beside bridges and underpasses
- The plain, box-shaped vehicles are gone from the traffic and from the parking places: mini truck, tempo, tanker, minibus and two buses. Detailed coaches, lorries, vans and cars take their place. Your own goods truck stays
- Much smoother: far streets, houses and trees are drawn in far fewer pieces, things that stand still are no longer calculated again for each picture, and the processor no longer waits for the graphics card. With the limit of the screen taken off, at High in 1920x1080, a strong graphics card (RTX 4000 Ada) went from 80-103 pictures a second to 140-188
- When the graphics card cannot keep up, the game now draws the world a little smaller and enlarges and sharpens it, instead of getting slow; panels and text stay sharp. The aim is the rate of your screen, up to 90 pictures a second. On a built-in Intel chip (UHD 770) High went from about 30 to about 60 on the Pune highway, with a softer picture
- The autopilot gets through dense traffic. It goes round whoever stands in the way, backs up a little if there is no room for that, and lets people step aside at a walk. In tests on the same random trips in both cities, mostly in the densest traffic, it gave up 2 times in 291 km; version 1.0.2 gave up 103 times in 314 km
- It no longer waits for somebody who only stands beside the car, and it gives up only after 40 seconds without getting on
- Oncoming vehicles nose to nose with the autopilot back off sooner, and vehicles no longer wait for each other in a circle
- The route finder knows how tall the vehicle is: lorries are no longer sent under bridges that are too low for them
- People and animals keep to the side of the street. They no longer walk on the other carriageway, on narrow strips between two carriageways or in the middle of junctions, and whoever goes along with somebody walks on the side away from the traffic. They still cross now and then, wait for a gap first and walk a little faster
- Nobody jumps aside any more when the car creeps up to them: they step aside at a walk. People further away no longer hop up and down on uneven ground
- In reverse, vehicles push harder when the ground is soft, so a loaded lorry gets out of the sand

## 1.0.2 (31 December 2026)

- The Pune map starts in about half the time and uses less than half the memory of 1.0.1 (measured on one computer: 14 s instead of 30 s, 2.1 GB instead of 5.8 GB): far pictures are painted only when needed, equal vehicles share one shape, and shapes leave the page's memory once the graphics card has them. The map itself is the same
- Online, people, animals and sounds are fetched while the town is being built, not afterwards
- The garage's light and shadow are prepared together with the town's
- New grass on both maps: blades that bend in the wind, coloured like the ground around them, growing out softly instead of ending at a line. It reaches about twice as far
- Only what the camera can see is drawn: grass behind the camera is left out, and so are far trees to the side and behind
- Far trees and far traffic use very light shapes
- The page no longer keeps a second copy of pictures that the graphics card already has: about 360 MB less memory in Pune, 200 MB in Bikaner. Signboards are painted again when they are needed; every one is the same to the last dot
- Pune is now loaded around the car. Buildings, roads, walls, lamps, wires and parked vehicles are built square by square, the way ahead first, and removed again far behind. Up to about 600 m (420 m on Low, 950 m on High) everything is there in full, further off a lighter copy, beyond that only land, hand-made shop fronts and landmarks. Collisions, traffic and the route finder still know the whole map

## 1.0.1 (30 December 2026)

New vehicles on the streets:

- Parked vehicles are real models instead of boxes. None stands at a street corner or through a wall, fence or post, and their wheels are on the ground
- Traffic: new coaches, lorries, a container lorry, cars, a tractor and an auto-rickshaw, sharp up to 90 m away; their wheels roll and the front wheels steer
- Pune: a policeman at each junction with signals
- The Suzuki Eeco model is for non-commercial use only (see CREDITS.txt)

Repairs after the review of 1.0.0:

- Jobs: the pick-up counts where the autopilot stops; N during a job no longer deletes the new route; T goes on with the job; the wrong person no longer vanishes at a pick-up; no job is longer than 10 km
- Stars: ordinary stops and corners cost nothing, calm driving wins stars back, and the autopilot earns two stars at most
- Autopilot: a loaded lorry pulls away on sand, nobody on foot holds it up for minutes, it gets out of tight corners, waits at red even a little over the line, and routes go round streets that are too narrow
- Main menu: headlamps sit on the car, and no traffic drives in front of it
- Pune: the plant's boards show from both sides
- Damaged saved data no longer stops the game
- The guides: corrected the graphics setting at the start, the order of a frame, and the note about jobs that got stuck

## 1.0.0 (30 December 2026)

The first public version.

- Two maps: Pune (Chakan to Akurdi) and Bikaner (5 km around Jawahar Nagar)
- 13 vehicles with their own physics, a garage with paint and rims
- Traffic, people and animals that react to the car and its horn
- Paid jobs with stars, tips and ranks
- Speed limits, signals, fines, fuel, damage, pumps and repair shops
- Maps, turn-by-turn directions and an autopilot
- Day and night, shadows, reflections, motion blur, recorded sounds
- Keyboard, mouse and touch controls
- Guides for players and developers, and 47 automatic checks
