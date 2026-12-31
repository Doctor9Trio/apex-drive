// Does the autopilot get past somebody who does not move? node tests/check-autopilot.js  (Pune's roads, lorry and hatchback)
globalThis.window = globalThis; const CS = require("../src/core/car.js"), W = require("../src/core/world.js").build(require("../data/chakan-data.js")); require("../src/vehicles/garage.js"); require("../src/vehicles/truckmodel.js");
const road = W.roads.find(r => r.rank >= 5 && r.pts.length > 200), line = road.pts.slice(0, 200).map(p => ({ x: p.x, z: p.z, y: p.y, a: p.a, v: 10 })); let seed = 7, bad = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const say = (ok, text) => { console.log(ok ? "ok   " : "WRONG", text); if (!ok) bad++; };
// One body on the road, f metres ahead of the car and l to the right, turned by a. Gives the seconds until the car is `far` metres on, or 0, and the blows it dealt.
const pass = (v, f, l, a, L, w, far) => {
  W.moving = []; W.gap = 1e9; W.ahead = null; W.folk = 1e9; const c = new CS.Car(W), s = line[10]; c.place(s.x, s.z, s.a, s.y + 0.3); for (let i = 0; i < 30; i++) c.step(1 / 60, { throttle: 0, brake: 1, steer: 0 });
  const P = new CS.Pilot(c, line), C = Math.cos(c.a), S = Math.sin(c.a), x0 = c.x, z0 = c.z; c.auto = P;
  const m = { x: c.x + C * f - S * l, z: c.z + S * f + C * l, y: c.y - 0.3, h: 1.9, a: c.a + a, L, w, r: 0, reach: L + w, m: L > 1.5 ? 1200 : 180, vx: 0, vz: 0, kind: "still", n: 1, qx: 0, qz: 0 }; W.moving = [m];
  for (let t = 0; t < 40; t += 1 / 60) { m.vx = m.vz = 0; const g = P.room(m.x, m.z, m.a, m.L, m.w, 0.15); W.gap = g; W.ahead = g < 1e8 ? { v: 0, queue: false } : null; c.step(1 / 60, P.control(1 / 60)); if (Math.hypot(c.x - x0, c.z - z0) > far) return [t, c.knocks || 0]; }
  return [0, c.knocks || 0];
};
for (const v of ["hatch", "truck"]) {
  CS.setSpec(Garage.spec(v)); const [F, B, H] = CS.box; let stuck = 0;
  for (let n = 0; n < 40; n++) { const L = rnd() < 0.5 ? 2 : 1, w = L > 1 ? 0.8 : 0.35, a = rnd() * 6.28, f = F - 1 - rnd() * (F + B - 1), l = (rnd() < 0.5 ? -1 : 1) * (H + L * Math.abs(Math.sin(a)) + w * Math.abs(Math.cos(a)) + rnd() * 0.3); if (!pass(v, f, l, a, L, w, 9)[0]) stuck++; }
  say(!stuck, `${v}: drives on although somebody stands close beside it, ${40 - stuck} of 40`);
  const [t, hits] = pass(v, F + 8, 0, 0, 2.2, 0.9, 30); say(t > 0 && !hits, `${v}: goes round a parked car ahead, 30 m in ${t.toFixed(0)} s, ${hits} touches`);
}
console.log(bad ? bad + " wrong" : "The autopilot gets past."); if (bad) process.exitCode = 1;
