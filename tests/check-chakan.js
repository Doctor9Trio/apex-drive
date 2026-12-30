// Checks the Chakan to Moshi map and drives it. Run: node tests/check-chakan.js
// The drives do not depend on each other, so they run at the same time, each in its own process.
const PART = process.argv[2], TESTS = ["map", "s0", "n0", "s1", "n1", "o0", "o1", "b0", "b1", "turns"];
if (!PART) { const { spawn } = require("child_process"); let left = TESTS.length, fail = []; for (const p of TESTS) { let o = ""; const c = spawn(process.execPath, [__filename, p]); c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d); c.on("close", code => { const [text, problems] = o.split("PROBLEMS:\n"); process.stdout.write(text); if (code) fail.push(problems || "- " + p + " stopped"); if (!--left) { console.log(fail.length ? "PROBLEMS:\n" + fail.join("") : "All checks passed."); process.exitCode = fail.length ? 1 : 0; } }); } }
else {
const World = require("../src/core/world.js"), { Car, Pilot } = require("../src/core/car.js"), D = require("../data/chakan-data.js");
const t0 = Date.now(), W = World.build(D), bad = [], ms = Date.now() - t0;
if (PART === "map") console.log(`built in ${ms} ms: ${W.roads.length} roads (${(W.roads.reduce((s, r) => s + r.len, 0) / 1000).toFixed(0)} km), ${W.buildings.length} buildings, ${W.walls.length} barriers, water ${W.water.map(w => w.n + "@" + w.y.toFixed(0))}`);
// Land must stay below the road surface, except where the road is on a bridge or passes under one.
if (PART === "map") { const poke = {}; let np = 0; for (const r of W.roads) if (r.rank >= 1) for (const p of r.pts) { if (p.br) continue; for (const o of [-0.95, 0, 0.95]) { const q = World.right(p.a), d = W.land(p.x + q[0] * r.hw * o, p.z + q[1] * r.hw * o) - p.y; if (d > 0.02) { np++; const k = r.rank; if (!(poke[k] && poke[k][0] > d)) poke[k] = [+d.toFixed(2), r.id, r.name, p.x | 0, p.z | 0]; } } }
console.log("land above road at", np, "spots; worst by rank", JSON.stringify(poke));
// Gap under each bridge.
let low = [99]; for (const r of W.roads) for (const p of r.pts) if (p.br) { const g = W.ground(p.x, p.z, p.y - 2.2); if (g.on && g.on !== r && p.y - g.y < low[0] && p.y - g.y > 1.5) low = [+(p.y - g.y).toFixed(2), r.name || r.id, "over", g.on.name || g.on.id]; } console.log("lowest underpass", low.join(" ")); }
const drive = (name, legs, lane) => { if (!legs || !legs.length) return bad.push(name + ": no route"); const line = W.drivingLine(legs, lane), c = new Car(W), n = line.findIndex((p, i) => i > 8); c.place(line[n].x, line[n].z, Math.atan2(line[n + 3].z - line[n].z, line[n + 3].x - line[n].x), line[n].y + 0.5);
  const P = new Pilot(c, line); let t = 0, off = 0, offAt = "", worst = 0, wa = "", top = 0, jump = 0, ja = "", last = c.y, hits = {}; const len = (line.length * 2 / 1000).toFixed(1);
  let slow = 0; while (!P.done && t < 2400 && slow < 40) { slow = Math.abs(c.u) < .4 ? slow + 1 / 60 : 0; /* stuck for 40 s: stop */ const h = c.hits; c.step(1 / 60, P.control()); t += 1 / 60; if (c.wheelsOn < 4) { off += 1 / 60; offAt = offAt || `${c.x | 0},${c.z | 0}`; } if (P.offset > worst) { worst = P.offset; wa = `${c.x | 0},${c.z | 0}`; } top = Math.max(top, c.u * 3.6); const dy = Math.abs(c.y - last); if (dy > jump) { jump = dy; ja = `${c.x | 0},${c.z | 0}`; } last = c.y; if (c.hits > h) { const k = `${Math.round(c.x / 20) * 20},${Math.round(c.z / 20) * 20}`; hits[k] = (hits[k] || 0) + 1; } }
  console.log(`${name}: ${len} km in ${(t / 60).toFixed(1)} min, top ${top.toFixed(0)} km/h, wheels off road ${off.toFixed(1)} s ${offAt}, off line ${worst.toFixed(1)} m ${wa}, biggest height step ${(jump * 100).toFixed(1)} cm ${ja}, hits ${JSON.stringify(hits)}`);
  if (name.startsWith("turn")) return; // for information: these need tight three-point style turns
  if (!P.done) bad.push(name + ": did not finish"); if (c.hits) bad.push(name + ": hit something"); if (off > 0.5) bad.push(name + ": left the road"); if (jump > 0.12) bad.push(name + ": bump in the road"); };
if (/^[sn]\d$/.test(PART)) { const l = +PART[1], s = PART[0] === "s"; drive(`${s ? "south" : "north"} lane ${l + 1}`, s ? W.southLegs : W.northLegs, l); }
// Find the furthest point where you can legally turn round.
const uturn = (A, B) => { const na = A.map(l => l.r.nodes.at(-1)[0]), nb = B.map(l => l.r.nodes[0][0]); for (let i = na.length - 1; i > na.length / 2; i--) for (let j = 0; j < nb.length / 2; j++) { const q = W.route(na[i], nb[j]); if (q) { const m = q.reduce((s, e) => s + Math.abs(e.r.pts[e.j].s - e.r.pts[e.i].s), 0); if (m < 4000) return q; } } return null; };
// To Silver 9 and back: the part from Kuruli onwards is the same road as above, so these start and end near Moshi.
if (/^[ob]\d$/.test(PART)) { const o = PART[0] === "o", L = o ? W.outLegs : W.backLegs, i = L.findIndex(l => l.r.branch), k = L.length - 1 - [...L].reverse().findIndex(l => l.r.branch); drive(`${o ? "to" : "from"} Silver 9 lane ${+PART[1] + 1}`, o ? L.slice(Math.max(0, i - 3)) : L.slice(0, k + 4), +PART[1]); }
const first = l => l[0].r.nodes[0][0], end = l => l.at(-1).r.nodes.at(-1)[0];
if (PART === "turns") drive("turn round at the south end", uturn(W.southLegs, W.northLegs), 0); if (PART === "turns") drive("turn round at the north end", uturn(W.northLegs, W.southLegs), 0);
if (PART === "map") { // overlapping roads at slightly different heights would look and feel like steps
  const st = new Map(); for (const r of W.roads) if (r.rank >= 4) for (const p of r.pts) for (const o of [-0.8, 0, 0.8]) { const q = World.right(p.a), x = p.x + q[0] * r.hw * o, z = p.z + q[1] * r.hw * o, c = W.covered(x, z, p.y, r); if (!c || c.rank < 4) continue; const g = W.ground(x, z, p.y + 5); if (!g.on) continue; const d = Math.abs(g.y - p.y); if (d > 0.12 && d < 1.3) { const k = r.id + " " + (r.name || r.cls) + " / " + g.on.id + " " + (g.on.name || g.on.cls); if (!(st.get(k) > d)) st.set(k, d); } }
  console.log("steps between overlapping roads:", st.size, [...st].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, d]) => k + " " + d.toFixed(2)).join("; ")); }
if (bad.length) console.log("PROBLEMS:\n- " + bad.join("\n- ")); process.exitCode = bad.length ? 1 : 0;
}
