// Measures every vehicle in the game's own physics on a flat, empty road. The garage shows these figures: copy them into TEST in src/ui/menu.js.
// Run: node tools/measure-vehicles.js [vehicle]
globalThis.window = globalThis; const fs = require("fs"), CS = require("../src/core/car.js"); require("../src/vehicles/garage.js"); require("../src/vehicles/truckmodel.js");
const road = { rank: 7, cls: "primary", hw: 50, surface: "asphalt" }, W = { ground: () => ({ y: 0, on: road }), solidsAt: () => [], inBuilding: () => false, moving: [], edge: () => -5, near: () => [], walls: [] }, H = 1 / 60;
for (const id of process.argv[2] ? [process.argv[2]] : Garage.order) {
  if (!Garage.cars[id].make) eval(fs.readFileSync(__dirname + "/../assets/cars/" + id + ".js", "utf8"));
  const spec = Garage.spec(id); CS.setSpec(spec); const c = new CS.Car(W), roll = v => { c.place(0, 0, 0, .1); c.u = v / 3.6; c.omega = c.omega.map(() => c.u / spec.RW); };
  c.place(0, 0, 0, .1); for (let i = 0; i < 30; i++) c.step(H, { hand: true }); let t60 = 0, t100 = 0, top = 0; for (let t = 0; t < 70; t += H) { c.step(H, { throttle: 1, steer: 0 }); if (!t60 && c.u * 3.6 >= 60) t60 = t; if (!t100 && c.u * 3.6 >= 100) t100 = t; top = Math.max(top, c.u * 3.6); }
  roll(60); const x0 = c.x; for (let i = 0; i < 600 && c.u > .2; i++) c.step(H, { brake: .85, reverse: true }); const stop = c.x - x0;
  roll(40); let g = 0; for (let i = 0; i < 120; i++) { c.step(H, { throttle: .35, steer: 1 }); g = Math.max(g, Math.abs(c.u * c.r) / 9.81); }
  console.log(`${id.padEnd(11)} 0-60 ${t60.toFixed(1)} s   0-100 ${t100 ? t100.toFixed(1) + " s" : "never"}   top ${top.toFixed(0)} km/h   60 to 0 in ${stop.toFixed(1)} m   corner ${g.toFixed(2)} g`);
}
