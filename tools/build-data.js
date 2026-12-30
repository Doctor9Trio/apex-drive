// Makes chakan-data.js from OpenStreetMap roads, Overture Maps building outlines and height tiles.
// Run: node tools/build-data.js <osm.json> <height tile folder> <overture buildings.json> <overture places.json> <extension folder> <first data file>
// Everything in the first data file (EKA to Akurdi) is finished by hand, so its roads, heights and buildings are taken unchanged from it.
// New here: the branch from Bharat Mata Chowk along Dehu-Alandi Road and Pristine Greens Road to Silver 9 Apartment.
// The extension folder holds the same downloads for Bharat Mata Chowk to Akurdi, and ak-route.json with the roads to drive.
const fs = require("fs"), path = require("path"), G = require("./geo.js");
const EXT = process.argv[6], OLD = require(path.resolve(process.argv[7])), RT = JSON.parse(fs.readFileSync(EXT + "/ak-route.json")), els = (() => { const m = new Map(); for (const f of [process.argv[2], EXT + "/ak-osm/osm.json"]) for (const e of JSON.parse(fs.readFileSync(f, "utf8")).elements) { const k = e.type + e.id; if (!m.has(k)) m.set(k, e); } return [...m.values()]; })(), H0 = G.heights(process.argv[3]);
const ways = els.filter(e => e.type === "way" && e.tags), wayById = new Map(ways.map(w => [w.id, w]));
const P = g => g.map(p => [G.toX(p.lon), G.toZ(p.lat)]), hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + "s", ...a);

// ---------- the route: EKA plant road, MIDC road, then NH 60 ----------
const pick = l => l.map(id => wayById.get(id));
const NHS = pick([106751327, 1225857622, 106751324, 1030328548, 97699164]), NHN = pick([211598956, 1030328547, 211598944, 211598955, 1271889507]), MS = pick([1117786901]), MN = pick([190718835]), EKA = 219764558;
const isNew = q => q.id !== 858552128 && q.id !== 97699164 && q.id !== 211598956, XS = pick(RT.S.filter(isNew).map(q => q.id)), XN = pick(RT.N.filter(isNew).map(q => q.id));
// The branch, as [way, from node, to node]: out to Silver 9 and back.
const BR = { out: [[1207433402, 5829793557, 7169926914], [1555083122, 7169926914, 14148448682], [1555083123, 14148448682, 2015020347], [616651492, 2015020347, 5829793560], [1525111855, 5829793560, 5829793561], [476093046, 5829793561, 4697434855], [723460979, 4697434855, 6785520102]],
  back: [[723460979, 6785520102, 4697434855], [476093046, 4697434855, 5829793561], [858552126, 5829793561, 4697434857], [1555083124, 4697434857, 5829794052], [858552128, 5829794052, 2215898710]] }; for (const k of ["out", "back"]) BR[k] = BR[k].map(([id, from, to]) => ({ id, from, to }));
const BW = pick([1207433402, 1555083122, 1555083123, 616651492]), BE = pick([1296561855, 858552126, 1555083124, 858552128]), BRIDS = [...new Set([...BR.out, ...BR.back].map(q => q.id)), 1296561855];
const SOUTH = [...MS, ...NHS, ...XS], NORTH = [...XN, ...NHN, ...MN], ENDZ = G.toZ(18.6785);
const JOIN = P(wayById.get(1271889506).geometry).at(-1); // where the MIDC road meets the southbound side
const oldS = [...P(wayById.get(EKA).geometry), ...P(MS[0].geometry).slice(MS[0].nodes.findIndex(n => wayById.get(EKA).nodes.includes(n))), ...NHS.flatMap(w => P(w.geometry)).filter(p => p[1] > JOIN[1] - 1 && p[1] < ENDZ)];
const newS = []; for (const q of RT.S.slice(1)) { const w = wayById.get(q.id), i = w.nodes.indexOf(q.from), j = w.nodes.lastIndexOf(q.to), g = P(w.geometry); for (const p of i <= j ? g.slice(i, j + 1) : g.slice(j, i + 1).reverse()) if (p[1] > ENDZ - 60) newS.push(p); }
// Carriageways as built (Street View, Feb 2026): two lanes and a paved shoulder each way.
const SPECIAL = { [EKA]: { rank: 5, lanes: 2, lw: 3.2, side: .6, grade: .06 }, 1046746801: { rank: 5, lanes: 2, lw: 3.2, side: .6, grade: .06 }, 666585338: { rank: 5, lanes: 2, lw: 3.2, side: 1, grade: .06 } };
for (const w of [...MS, ...MN, ...pick([1271889506, 1271889508])]) SPECIAL[w.id] = { rank: 8, lanes: 2, lw: 3.4, side: 1.6, grade: .05 };
// The road to Akurdi (Street View, Jan 2026).
for (const w of [...XS, ...XN]) { const n = w.tags.name || "", h = w.tags.highway; SPECIAL[w.id] = [860544564, 860544565, 236559537].includes(w.id) ? { rank: 8, lanes: 4, lw: 3.2, side: 1.2, grade: .05 } : [868644022, 868644023].includes(w.id) ? { rank: 8, lanes: 2, lw: 4.4, side: 1.6, grade: .05 } : /Spine/.test(n) && h === "primary" ? { rank: 8, lanes: 3, lw: 3.3, side: 1.5, grade: .05 } : w.tags.oneway === "yes" || w.tags.junction ? { rank: 8, lanes: 2, lw: 3.4, side: 1.6, grade: .05 } : { rank: 8, lanes: 2, lw: 3.4, side: 1.2, grade: .06 }; }
for (const id of [1271889509, 1295747488, 1434020920, 1434020921, 1434020922, 1247522245, 1361371344]) SPECIAL[id] = { rank: 6, lanes: 2, lw: 3.8, side: .6, grade: .06 }; // gaps in the median
for (const w of [...BW, ...BE]) SPECIAL[w.id] = { rank: 7, lanes: 3, lw: 3.2, side: 1.06, grade: .06 }; // three lanes each way (Street View, Feb 2026)
SPECIAL[476093046] = { rank: 5, lanes: 2, lw: 4, side: .6, grade: .07 }; SPECIAL[723460979] = { rank: 5, lanes: 2, lw: 5.8, side: 1, grade: .07 }; for (const id of [1525111855, 1289050011]) SPECIAL[id] = { rank: 6, lanes: 2, lw: 3.8, side: .6, grade: .06 };
// Paved left-turn corners at the big junctions. Two extra points are put on the mapped roads and joined by a curve.
let extra = 9e12; const corner = (id, from, fromNode, df, to, toNode, dt) => {
  const put = (wid, node, dist) => { const w = wayById.get(wid), i0 = node === "end" ? w.nodes.length - 1 : node === "start" ? 0 : w.nodes.findIndex(n => wayById.get(node).nodes.includes(n)), st = dist < 0 ? -1 : 1; let left = Math.abs(dist), i = i0; for (; ;) { const a = w.geometry[i], b = w.geometry[i + st]; if (!b) return w.nodes[i]; const L = hyp(G.toX(b.lon) - G.toX(a.lon), G.toZ(b.lat) - G.toZ(a.lat)); if (L > left) { const t = left / L, q = { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t }, n = extra++; const k = st > 0 ? i + 1 : i; w.nodes.splice(k, 0, n); w.geometry.splice(k, 0, q); return [n, q, w.geometry[st > 0 ? k - 1 : k + 1]]; } left -= L; i += st; } };
  const A = put(from, fromNode, df), C = put(to, toNode, dt), mid = wayById.get(from).geometry[fromNode === "end" ? wayById.get(from).nodes.length - 1 : wayById.get(from).nodes.findIndex(n => wayById.get(to).nodes.includes(n))], g = [], nodes = [A[0]]; for (let i = 0; i <= 4; i++) { const t = i / 4, f = k => (1 - t) ** 2 * A[1][k] + 2 * t * (1 - t) * mid[k] + t * t * C[1][k]; g.push({ lat: f("lat"), lon: f("lon") }); if (i) nodes.push(i === 4 ? C[0] : extra++); }
  const w = { type: "way", id, nodes, geometry: g, tags: { highway: "tertiary_link", oneway: "yes" } }; ways.push(w); wayById.set(id, w); };
corner(90001, 211598955, "end", -24, 190718835, "start", 24); corner(90002, 1117786901, "end", -24, 1271889507, "start", 24); corner(90003, EKA, 1117786901, -20, 1117786901, EKA, 20);
// The same at every sharp turn on the way to Akurdi: a point 20 m before and after the turn, joined by a curve on the inside.
{ let cid = 90010; for (const list of [RT.S.slice(1), RT.N, BR.out, BR.back]) { const onBr = list === BR.out || list === BR.back, P = [], M = p => [G.toX(p.lon), G.toZ(p.lat)]; for (const q of list) { const w = wayById.get(q.id), i = w.nodes.indexOf(q.from), j = w.nodes.lastIndexOf(q.to), d = j >= i ? 1 : -1; for (let k = i; k !== j + d; k += d) { const m = M(w.geometry[k]); if (P.length && P.at(-1).n === w.nodes[k]) { P.at(-1).w2 = w; continue; } P.push({ n: w.nodes[k], m, g: w.geometry[k], w, w2: w }); } }
  P.forEach((p, i) => { p.s = i ? P[i - 1].s + hyp(p.m[0] - P[i - 1].m[0], p.m[1] - P[i - 1].m[1]) : 0; }); const at = s => { let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], c = P[i], t = Math.max(0, Math.min(1, (s - a.s) / (c.s - a.s || 1))); return { a, c, g: { lat: a.g.lat + (c.g.lat - a.g.lat) * t, lon: a.g.lon + (c.g.lon - a.g.lon) * t }, m: [a.m[0] + (c.m[0] - a.m[0]) * t, a.m[1] + (c.m[1] - a.m[1]) * t] }; };
  const turns = P.slice(1, -1).map(p => { const A = at(p.s - 14).m, C = at(p.s + 14).m, t = Math.atan2(C[1] - p.m[1], C[0] - p.m[0]) - Math.atan2(p.m[1] - A[1], p.m[0] - A[0]); return { p, t: Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) }; }).filter(t => t.t > .42 && (t.p.m[1] > 3600 || onBr && t.p.m[0] < -400) && t.p.s > 25 && t.p.s < P.at(-1).s - 25).sort((a, c) => c.t - a.t), used = [];
  for (const { p } of turns) { if (used.some(u => Math.abs(u - p.s) < 34)) continue; used.push(p.s); const ins = s => { const e = at(s); if (hyp(e.m[0] - e.a.m[0], e.m[1] - e.a.m[1]) < 2) return [e.a.n, e.a.g]; if (hyp(e.m[0] - e.c.m[0], e.m[1] - e.c.m[1]) < 2) return [e.c.n, e.c.g]; for (const w of [e.a.w2, e.c.w]) { const i = w.nodes.indexOf(e.a.n), j = w.nodes.indexOf(e.c.n); if (Math.abs(i - j) !== 1) continue; const n = extra++, k = Math.max(i, j); w.nodes.splice(k, 0, n); w.geometry.splice(k, 0, e.g); return [n, e.g]; } return null; };
    const A = ins(p.s - 20), C = ins(p.s + 20); if (!A || !C) { console.log("  no corner at", p.m.map(Math.round).join()); continue; } const geom = [], nodes = [A[0]]; for (let i = 0; i <= 5; i++) { const t = i / 5, f = k => (1 - t) ** 2 * A[1][k] + 2 * t * (1 - t) * p.g[k] + t * t * C[1][k]; geom.push({ lat: f("lat"), lon: f("lon") }); if (i) nodes.push(i === 5 ? C[0] : extra++); }
    const w = { type: "way", id: cid, nodes, geometry: geom, tags: { highway: "tertiary_link", oneway: "yes" } }; SPECIAL[cid++] = { rank: 5, lanes: 1, lw: 5, side: 1, grade: .06 }; ways.push(w); wayById.set(w.id, w); } } console.log("  curved corners:", cid - 90010); }
const TOLL = [-90.5, 2491.5]; // middle of the toll plaza roof
const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return hyp(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
const along = L => p => { let m = 1e9; for (let i = 1; i < L.length; i++) m = Math.min(m, segD(p, L[i - 1], L[i])); return m; }, brS = BR.out.flatMap(q => { const w = wayById.get(q.id), i = w.nodes.indexOf(q.from), j = w.nodes.indexOf(q.to), g = P(w.geometry); return i <= j ? g.slice(i, j + 1) : g.slice(j, i + 1).reverse(); }), toOld = along(oldS), toNew = along(newS), toBr = along(brS), toMain = p => Math.min(toOld(p), toNew(p), toBr(p));

// ---------- roads ----------
// rank: higher wins where roads overlap. lanes are per way unless tagged.
const CLS = {
  trunk: { rank: 9, lanes: 2, lw: 3.5, side: 2, grade: 0.045 }, primary: { rank: 7, lanes: 2, lw: 3.5, side: 1, grade: 0.07 },
  trunk_link: { rank: 6, lanes: 1, lw: 4.2, side: 1.6, grade: 0.07 }, primary_link: { rank: 6, lanes: 1, lw: 4.2, side: 1.4, grade: 0.08 },
  secondary: { rank: 5, lanes: 2, lw: 3.4, side: 1, grade: 0.08 }, tertiary: { rank: 5, lanes: 2, lw: 3.3, side: 0.8, grade: 0.08 }, tertiary_link: { rank: 4, lanes: 1, lw: 4, side: 1, grade: 0.09 },
  unclassified: { rank: 3, lanes: 2, lw: 2.9, side: 0.2, grade: 0.12 }, residential: { rank: 3, lanes: 2, lw: 2.8, side: 0.2, grade: 0.13 }, living_street: { rank: 2, lanes: 2, lw: 2.4, side: 0, grade: 0.13 },
  service: { rank: 1, lanes: 1, lw: 3.6, side: 0.2, grade: 0.14 }, track: { rank: 0, lanes: 1, lw: 2.8, side: 0, grade: 0.18 },
};
const roads = [];
for (const w of ways) {
  const c = SPECIAL[w.id] || CLS[w.tags.highway]; if (!c || w.tags.highway === "track" || w.tags.area === "yes" || w.tags.access === "no" && !w.tags.name) continue;
  const g = P(w.geometry); let run = [];
  const flush = () => { if (run.length > 1) {
    const t = w.tags, oneway = t.oneway === "yes" || t.oneway === "-1" || w.tags.junction === "roundabout", big = c.rank >= 4;
    let lanes = +t.lanes || (oneway && c.rank === 5 ? 2 : c.lanes); if (SPECIAL[w.id]) lanes = c.lanes;
    const nodes = run.map(i => w.nodes[i]), pts = run.map(i => g[i]); if (t.oneway === "-1") { nodes.reverse(); pts.reverse(); }
    roads.push({ id: w.id, cls: w.tags.highway, c, name: t.name || t.ref || "", ref: t.ref || "", oneway, lanes, hw: (lanes * (lanes === 1 && !big ? c.lw : c.lw) + c.side) / 2, bridge: !!t.bridge && t.bridge !== "no", layer: c.rank >= 8 && !t.bridge && !t.tunnel ? 0 : +t.layer || (t.bridge && t.bridge !== "no" ? 1 : t.tunnel ? -1 : 0), surface: t.surface || "", nodes, raw: pts });
  } run = []; };
  const lim = c.rank >= 9 ? 480 : c.rank >= 4 ? 470 : 400;
  const lim2 = c.rank >= 5 ? 330 : 240, keepAll = SPECIAL[w.id] && c.rank === 8;
  g.forEach((p, i) => { if (keepAll || toOld(p) < lim || toNew(p) < lim2 || toBr(p) < lim2) run.push(i); else flush(); }); flush();
}
for (const r of roads) if (r.layer > 0 && !r.bridge) r.bridge = true;
log("roads", roads.length);

// Smooth curves through the mapped points, continuous from one way to the next.
const at = new Map(); // node -> [[road, index]]
for (const r of roads) r.nodes.forEach((n, i) => { if (!at.has(n)) at.set(n, []); at.get(n).push([r, i]); });
const unit = v => { const l = hyp(...v) || 1; return [v[0] / l, v[1] / l]; };
function beyond(r, end) { // the point that continues this road past its end
  const i = end ? r.raw.length - 1 : 0, p = r.raw[i], q = r.raw[end ? i - 1 : 1], d = unit([p[0] - q[0], p[1] - q[1]]); let best = null, bs = 0.8;
  for (const [o, k] of at.get(r.nodes[i])) for (const s of [-1, 1]) { const n = o.raw[k + s]; if (!n || (o === r && k === i)) continue;
    const e = unit([n[0] - p[0], n[1] - p[1]]), dot = d[0] * e[0] + d[1] * e[1] + (o.cls === r.cls ? 0.05 : 0); if (dot > bs) { bs = dot; best = n; } }
  return best;
}
const V = []; const vid = new Map(); // height variables; shared junction nodes share one
const newV = (x, z) => { V.push({ x, z }); return V.length - 1; };
for (const r of roads) {
  const n = r.raw.length, tan = r.raw.map((p, i) => {
    const a = r.raw[i - 1] || beyond(r, 0), b = r.raw[i + 1] || beyond(r, 1);
    if (!a) return unit([b[0] - p[0], b[1] - p[1]]); if (!b) return unit([p[0] - a[0], p[1] - a[1]]);
    const A = hyp(p[0] - a[0], p[1] - a[1]) || 1, B = hyp(b[0] - p[0], b[1] - p[1]) || 1;
    return unit([0, 1].map(k => (p[k] - a[k]) / A * B + (b[k] - p[k]) / B * A));
  });
  r.pts = []; r.nodeAt = [];
  const step = r.c.rank >= 4 ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const id = r.nodes[i]; if (!vid.has(id)) vid.set(id, newV(...r.raw[i])); r.nodeAt.push(r.pts.length);
    r.pts.push({ x: r.raw[i][0], z: r.raw[i][1], v: vid.get(id), a: Math.atan2(tan[i][1], tan[i][0]) }); if (i === n - 1) break;
    const p = r.raw[i], q = r.raw[i + 1], L = hyp(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.round(L / step)), m = L * 0.98;
    for (let j = 1; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, f = c => (2 * t3 - 3 * t2 + 1) * p[c] + (t3 - 2 * t2 + t) * m * tan[i][c] + (3 * t2 - 2 * t3) * q[c] + (t3 - t2) * m * tan[i + 1][c];
      const df = c => (6 * t2 - 6 * t) * p[c] + (3 * t2 - 4 * t + 1) * m * tan[i][c] + (6 * t - 6 * t2) * q[c] + (3 * t2 - 2 * t) * m * tan[i + 1][c];
      const x = f(0), z = f(1); r.pts.push({ x, z, v: newV(x, z), a: Math.atan2(df(1), df(0)) }); }
  }
}
log("points", V.length);
// Where two roads run very close together: Mapped centre lines are closer
// together than the real road widths allow, so ease them apart. f runs along the highway from this point.
if (0) { const O = [-1609.5, -1781.38], A = 0.219, c = Math.cos(A), s = Math.sin(A), ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const move = { 1095101711: { hw: 2.9, by: f => -3 * ease((f + 95) / 50) }, 1094713463: { hw: 2.6, lanes: 1, by: f => -3 * ease((105 - f) / 60) }, 1358999348: { by: f => -2.4 * ease((f + 110) / 50) * ease((95 - f) / 50) } }, done = new Set();
  for (const r of roads) { const m = move[r.id]; if (!m) continue; if (m.hw) r.hw = m.hw; if (m.lanes) r.lanes = m.lanes;
    for (const p of r.pts) { const d = m.by((p.x - O[0]) * c + (p.z - O[1]) * s), v = V[p.v]; p.x -= s * d; p.z += c * d; if (!done.has(v)) { done.add(v); v.x -= s * d; v.z += c * d; } }
    r.pts.forEach((p, i) => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)]; p.a = Math.atan2(b.z - a.z, b.x - a.x); }); } }

// The two carriageways are mapped closer together than they really are in places. Keep a median between them.
{ const ids = new Map(roads.map(r => [r.id, r])), side = list => { const out = []; let s = 0; for (const w of list) { const r = ids.get(w.id); if (!r) continue; r.pts.forEach((p, i) => { if (i) s += hyp(p.x - r.pts[i - 1].x, p.z - r.pts[i - 1].z); out.push({ p, r, s, x: p.x, z: p.z, a: p.a }); }); } return out; };
  const moved = new Map(), ref = new Map(); let most = 0;
  // The old toll plaza: both carriageways swing round its roof (Street View positions: 17 m east, about 14 m west).
  const toll = z => { const d = Math.max(0, Math.abs(z - TOLL[1]) - 16); return d > 105 ? 0 : (1 + Math.cos(d / 105 * Math.PI)) / 2; };
  for (const [SL, NL, WANT] of [[NHS, NHN, 11], [MS, MN, 10.6], [XS, XN, 11], [BW, BE, 12.2]]) { const A = side(SL), B = side(NL);
  const lack = (P, Q) => P.map(q => { let d = 1e9; for (const o of Q) if (Math.cos(o.a - q.a) < 0) d = Math.min(d, hyp(o.x - q.x, o.z - q.z)); return Math.max(0, WANT - d) / 2; });
  for (const [P, D, T] of [[A, lack(A, B), SL === NHS ? 15 : 0], [B, lack(B, A), SL === NHS ? 13 : 0]]) { const M = P.map(q => { let m = 0; P.forEach((o, j) => { if (Math.abs(o.s - q.s) < 45) m = Math.max(m, D[j]); }); return m; });
    const G = P.map(q => { let a = 0, w = 0; P.forEach((o, j) => { const g = Math.abs(o.s - q.s); if (g < 45) { const k = 1 + Math.cos(g / 45 * Math.PI); a += M[j] * k; w += k; } }); return a / w + T * toll(q.z); });
    P.forEach((q, i) => { const dx = Math.sin(q.a) * G[i], dz = -Math.cos(q.a) * G[i]; most = Math.max(most, G[i]); if (!ref.has(q.p)) { ref.set(q.p, 1); q.p.x += dx; q.p.z += dz; if (!moved.has(q.p.v)) { moved.set(q.p.v, [dx, dz]); V[q.p.v].x += dx; V[q.p.v].z += dz; } } }); } }
  for (const r of roads) { // roads that join it follow, easing back over 45 m
    if (ref.has(r.pts[0])) continue; const s = [0]; r.pts.forEach((p, i) => { if (i) s.push(s[i - 1] + hyp(p.x - r.pts[i - 1].x, p.z - r.pts[i - 1].z)); }); const joins = r.nodeAt.filter(i => moved.has(r.pts[i].v)).map(i => [s[i], moved.get(r.pts[i].v)]); if (!joins.length) continue;
    r.pts.forEach((p, i) => { let b = null, bd = 45; for (const [t, m] of joins) if (Math.abs(t - s[i]) < bd) { bd = Math.abs(t - s[i]); b = m; } if (!b) return; const k = (1 + Math.cos(bd / 45 * Math.PI)) / 2; p.x += b[0] * k; p.z += b[1] * k; if (!moved.has(p.v)) { V[p.v].x += b[0] * k; V[p.v].z += b[1] * k; } }); }
  for (const r of roads) r.pts.forEach((p, i) => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)]; if (i && i < r.pts.length - 1 && moved.size) p.a = Math.atan2(b.z - a.z, b.x - a.x); });
  log("median opened by up to", (most * 2).toFixed(1), "m"); }

// ---------- the finished first part stays exactly where it is ----------
const isOld = new Set(); { const byId = new Map(); for (const o of OLD.roads) (byId.get(o.id) || byId.set(o.id, []).get(o.id)).push(o); let whole = 0, part = 0, missing = 0;
  for (const [id, list] of byId) for (const o of list) { const on = []; for (let i = 0; i < o.n.length; i += 2) on.push([o.n[i], o.n[i + 1]]); let hit = null;
    for (const r of roads) if (r.id === id % 5e10) { for (let k = 0; k + on.length <= r.nodes.length; k++) if (on.every((q, i) => q[0] === r.nodes[k + i])) { hit = [r, k]; break; } if (hit) break; }
    if (!hit) { missing++; continue; } const [r, k] = hit; r.id = o.id; const a = r.nodeAt[k], b = r.nodeAt[k + on.length - 1], pts = []; for (let i = 0; i < o.p.length; i += 5) pts.push({ x: o.p[i] / 100, z: o.p[i + 1] / 100, y: o.p[i + 2] / 100, a: o.p[i + 3] / 1000, up: o.p[i + 4] });
    if (pts.length === b - a + 1) pts.forEach((q, i) => { const p = r.pts[a + i], v = V[p.v]; Object.assign(p, { x: q.x, z: q.z, a: q.a, old: q }); Object.assign(v, { x: q.x, z: q.z, fix: q.y }); });
    else { const vs = pts.map((q, i) => { const n = on.findIndex(e => e[1] === i), v = n >= 0 ? r.pts[r.nodeAt[k + n]].v : newV(q.x, q.z); Object.assign(V[v], { x: q.x, z: q.z, fix: q.y }); return { x: q.x, z: q.z, a: q.a, v, old: q }; }); const d = vs.length - (b - a + 1); r.pts.splice(a, b - a + 1, ...vs); r.nodeAt = r.nodeAt.map((n, i) => i < k ? n : i < k + on.length ? a + on[i - k][1] : n + d); }
    r.full = o.hw; r.oldLanes = o.lanes; if (on.length === r.nodes.length) { isOld.add(r); r.old = o; whole++; } else { r.old = o; part++; } }
  for (const r of roads) for (const p of r.pts) if (V[p.v].fix !== undefined) { p.x = V[p.v].x; p.z = V[p.v].z; }
  roads.sort((a, b) => (a.old ? OLD.roads.indexOf(a.old) : 1e9) - (b.old ? OLD.roads.indexOf(b.old) : 1e9)); const seen = new Set(); for (const r of roads) { if (seen.has(r.id)) { if (!r.old) r.id += 5e10; } seen.add(r.id); }
  log("first part kept:", whole, "roads unchanged,", part, "carried on further,", missing, "not found"); }
// ---------- every road really ends where it joins the next one ----------
{ const at = new Map(); for (const r of roads) { let s = 0; r.pts.forEach((p, i) => { if (i) s += hyp(p.x - r.pts[i - 1].x, p.z - r.pts[i - 1].z); p.sl = s; }); for (const i of new Set(r.nodeAt)) { const p = r.pts[i]; (at.get(p.v) || at.set(p.v, []).get(p.v)).push([r, p]); } }
  const goal = new Map(); let n = 0; for (const [v, l] of at) { if (new Set(l.map(q => q[0])).size < 2 && l.length < 2) continue; let g; if (V[v].fix !== undefined) g = [V[v].x, V[v].z]; else { const top = Math.max(...l.map(q => q[0].c.rank)), k = l.filter(q => q[0].c.rank === top); g = [k.reduce((s, q) => s + q[1].x, 0) / k.length, k.reduce((s, q) => s + q[1].z, 0) / k.length]; } goal.set(v, g); }
  for (const r of roads) { const J = [...new Set(r.nodeAt)].sort((a, b) => a - b).filter(i => goal.has(r.pts[i].v)).map(i => { const p = r.pts[i], g = goal.get(p.v); return [p.sl, g[0] - p.x, g[1] - p.z]; }); if (!J.some(j => hyp(j[1], j[2]) > .02)) continue; n++; r.pts.forEach(p => { if (p.old) return; let A = null, B = null; for (const j of J) { if (j[0] <= p.sl) A = j; if (j[0] >= p.sl && !B) B = j; } const L = Math.min(45, A && B ? B[0] - A[0] : 45), f = j => { const d = Math.abs(j[0] - p.sl); return L < .01 ? .5 : d >= L ? 0 : (1 + Math.cos(d / L * Math.PI)) / 2; }; let dx = 0, dz = 0; if (A === B) { dx = A[1]; dz = A[2]; } else for (const j of [A, B]) if (j) { dx += j[1] * f(j); dz += j[2] * f(j); } p.nx = p.x + dx; p.nz = p.z + dz; }); }
  for (const r of roads) { let ch = false; for (const p of r.pts) if (p.nx !== undefined) { p.x = p.nx; p.z = p.nz; V[p.v].x = p.x; V[p.v].z = p.z; ch = true; } if (ch) r.pts.forEach((p, i) => { if (p.old) return; const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)]; if (hyp(b.x - a.x, b.z - a.z) > .05) p.a = Math.atan2(b.z - a.z, b.x - a.x); }); }
  log("roads drawn to their joins:", n); }
// ---------- nearby pairs of roads ----------

const cell = 16, grid = new Map(), all = [];
for (const r of roads) r.pts.forEach((p, i) => all.push({ r, p, i }));
for (const q of all) { const k = Math.floor(q.p.x / cell) + "," + Math.floor(q.p.z / cell); (grid.get(k) || grid.set(k, []).get(k)).push(q); }
const around = function* (p) { const a = Math.floor(p.x / cell), b = Math.floor(p.z / cell); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const c = grid.get(i + "," + j); if (c) yield* c; } };
const linked = (a, b) => a.nodes.some(n => b.nodeSet.has(n)); for (const r of roads) r.nodeSet = new Set(r.nodes);
const lateral = (p, o) => { const dx = p.x - o.p.x, dz = p.z - o.p.z; return [Math.abs(-dx * Math.sin(o.p.a) + dz * Math.cos(o.p.a)), Math.abs(dx * Math.cos(o.p.a) + dz * Math.sin(o.p.a))]; };
// Separate roads that run side by side must not overlap: narrow the smaller one to fit.
const linkCache = new Map(), isLinked = (a, b) => { const k = a.id < b.id ? a.id + "_" + b.id : b.id + "_" + a.id; if (!linkCache.has(k)) linkCache.set(k, linked(a, b)); return linkCache.get(k); };
const shrink = new Map();
for (const q of all) for (const o of around(q.p)) {
  if (o.r === q.r || isLinked(o.r, q.r)) continue; if (o.r.layer !== q.r.layer && (q.r.c.rank < 6 || o.r.c.rank < 6)) continue; if (o.r.c.rank < q.r.c.rank) continue;
  if (Math.abs(Math.cos(q.p.a - o.p.a)) < 0.93) continue; const [lat, lon] = lateral(q.p, o); if (lon > 5 || lat < 1 || o.r.layer !== q.r.layer && lat < o.r.hw + 1.9) continue;
  const both = o.r.c.rank === q.r.c.rank, room = both ? lat / 2 - 0.35 : lat - o.r.hw - 0.35;
  if (room < q.r.hw) { const l = shrink.get(q.r) || []; l.push(room); shrink.set(q.r, l); }
}
for (const [r, l] of shrink) { l.sort((a, b) => a - b); const want = l[Math.floor(l.length * 0.15)], full = r.hw; r.hw = Math.max(want, Math.min(full, r.c.rank >= 9 ? 5.6 : r.c.rank >= 4 ? 2.7 : 1.7)); }
for (const r of roads) if (r.old) { r.hw = r.old.hw; r.lanes = r.old.lanes; }
log("narrowed", shrink.size, "roads; NH48 half widths", [...new Set(roads.filter(r => r.cls === "trunk").map(r => r.hw.toFixed(1)))].join(" "));

// ---------- heights ----------
const smoothH = (x, z, s) => { let a = 0, w = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const g = Math.exp(-(i * i + j * j) / 4.5); a += H0(x + i * s, z + j * s) * g; w += g; } return a / w; };
// The old dead end of Dehu-Alandi Road now carries on, so its last 90 m find their own height again.
for (const r of roads) if ([1207433402, 855274685, 1120285491].includes(r.id)) for (const p of r.pts) if (p.x < -100) delete V[p.v].fix;
for (const v of V) { v.n = []; v.dem = smoothH(v.x, v.z, 16); v.y = v.dem; v.pull = 0; v.grade = 1; v.top = 0; if (v.fix !== undefined) v.y = v.fix; }
const FIXED = V.filter(v => v.fix !== undefined), hold = () => { for (const v of FIXED) v.y = v.fix; };
for (const r of roads) { r.pts.forEach((p, i) => { const v = V[p.v]; v.top = Math.max(v.top, r.c.rank);
  const w = r.bridge ? 0 : r.c.rank >= 9 ? 0.012 : r.c.rank >= 4 ? 0.03 : 0.08; v.pull = v.pull ? Math.min(v.pull, w || v.pull) : w;
  if (i) { const q = r.pts[i - 1], L = hyp(p.x - q.x, p.z - q.z) || 0.1, e = { a: p.v, b: q.v, L, g: r.c.grade, rank: r.c.rank }; V[p.v].n.push(e); V[q.v].n.push(e); } }); }
// Points you can reach by driving a short way are not "above" or "below" each other.
const reachCache = new Map(), reach = v => { let m = reachCache.get(v); if (m) return m; m = new Map([[v, 0]]); const q = [v];
  while (q.length) { const c = q.shift(), d = m.get(c); for (const e of V[c].n) { const o = e.a === c ? e.b : e.a, l = d + e.L; if (l < (V[v].top >= 6 ? 170 : 75) && l < (m.get(o) ?? 1e9)) { m.set(o, l); q.push(o); } } } reachCache.set(v, m); return m; };
// A deck carries on a little past its mapped end when another road passes right beside it.
const mainIds = new Set([...[...SOUTH, ...NORTH].map(w => w.id), ...BRIDS]), high = new Map(); // point -> level it is raised to
for (const r of roads) if (r.layer > 0) for (const p of r.pts) for (const [v, d] of reach(p.v)) if (d < 22) high.set(v, Math.max(high.get(v) || 0, r.layer));
const level = q => q.r.layer < 0 ? q.r.layer : Math.max(q.r.layer, q.r.c.rank >= 6 ? high.get(q.p.v) || 0 : 0);
const edges = [...new Set(V.flatMap(v => v.n))], clear = [], couple = [], NEED = 6.1;
for (const q of all) for (const o of around(q.p)) {
  if (o.r === q.r) continue; const d = hyp(o.p.x - q.p.x, o.p.z - q.p.z);
  const rd = reach(q.p.v).get(o.p.v), near = rd !== undefined && (rd < 75 || Math.abs(Math.cos(q.p.a - o.p.a)) > 0.95), lq = level(q), lo = level(o);
  if (lq > lo && !near && !(rd !== undefined && rd < 75)) { const side = Math.abs(Math.cos(q.p.a - o.p.a)) > 0.93; if ((side ? lateral(q.p, o)[0] < q.r.hw + o.r.hw - 0.1 && d < q.r.hw + o.r.hw + 1.5 : d < q.r.hw + o.r.hw + 1.5) && (lo < 0 || !(q.r.c.rank >= 8 && o.r.c.rank >= 8))) { clear.push([q.p.v, o.p.v, q.r, o.r]); if (d < q.r.hw + o.r.hw) q.p.up = 1; } }
  else if ((q.r.layer === o.r.layer || near) && q.r.c.rank >= o.r.c.rank && q.p.v !== o.p.v) {
    const [lat, lon] = lateral(o.p, q); if (lon > 5) continue; const par = Math.abs(Math.cos(q.p.a - o.p.a)) > 0.9;
    if (lat < q.r.hw + o.r.hw - 0.4 && near) couple.push([q.p.v, o.p.v, q.r.c.rank === o.r.c.rank ? 0.5 : 0.15]);
    else if (mainIds.has(q.r.id) && mainIds.has(o.r.id) && par && lat < 26) couple.push([q.p.v, o.p.v, 0.5, 0.25]);
    else if (q.r.oneway && o.r.oneway && q.r.c.rank === o.r.c.rank && q.r.c.rank >= 4 && par && lat < 14 && q.r.layer === o.r.layer) couple.push([q.p.v, o.p.v, 0.5, 0.35]); // the two sides of a dual road lie level
  }
}
log("edges", edges.length, "clearance pairs", clear.length, "coupled", couple.length);
// Short bridges over minor roads are low underpasses; big flyovers need full truck clearance.
const len = r => r.len ??= r.pts.reduce((s, p, i) => i ? s + hyp(p.x - r.pts[i - 1].x, p.z - r.pts[i - 1].z) : 0, 0), need = (u, l) => l.id === 1162013465 ? 3.5 /* the low tunnel under Spine Road */ : l.layer < 0 && l.c.rank >= 8 ? 5.6 /* old Mumbai highway under Akurdi Chowk */ : len(u) < 50 && l.c.rank < 7 ? 4.3 : l.c.rank < 5 ? 5.4 : NEED;
let share = 0.85; const push = () => { for (const [a, b, u, l] of clear) { const A = V[a], B = V[b], d = need(u, l) - (A.y - B.y); if (d > 0) { A.y += d * share; B.y -= d * (1 - share); } } };
const N = 1800; for (let it = 0; it < N; it++) {
  for (const v of V) { v.s = 0; v.w = 0; } for (const e of edges) { const A = V[e.a], B = V[e.b], w = (0.4 + e.rank * 0.1) / e.L; A.s += B.y * w; A.w += w; B.s += A.y * w; B.w += w; }
  for (const v of V) if (v.w) { const m = v.s / v.w; v.y += (m - v.y) * 0.5; v.y += (v.dem - v.y) * v.pull * (it < N - 200 ? 1 : 0.3); }
  if (it === N - 700) share = 0.6;
  for (let k = it > N - 700 ? 6 : 1; k > 0; k--) for (let i = 0; i < edges.length; i++) { const e = edges[k & 1 ? i : edges.length - 1 - i], A = V[e.a], B = V[e.b], d = A.y - B.y, m = e.g * e.L * 0.97, o = Math.abs(d) - m; if (o > 0) { const s = Math.sign(d) * o / 2; A.y -= s; B.y += s; } } hold();
  for (const [a, b, k, w] of couple) { const A = V[a], B = V[b], d = B.y - A.y, f = w || 0.8; A.y += d * k * f; B.y -= d * (1 - k) * f; }
  push(); hold();
}
for (const r of roads) for (const p of r.pts) p.y = V[p.v].y;
let worst = 1e9; for (const [a, b] of clear) worst = Math.min(worst, V[a].y - V[b].y);
const steep = edges.map(e => [Math.abs(V[e.a].y - V[e.b].y) / e.L, e]).sort((a, b) => b[0] - a[0]);
{ const bad = new Map(); for (const [a, b, u, l] of clear) { const d = V[a].y - V[b].y; if (d < need(u, l) - 0.4) { const k = `${u.id} ${u.cls} L${u.layer} ${u.name} over ${l.id} ${l.cls} L${l.layer} ${l.name}`; if (d < (bad.get(k) || [99])[0]) bad.set(k, [d, V[a].x | 0, V[a].z | 0]); } }
  for (const [k, d] of [...bad].sort((a, b) => a[1][0] - b[1][0]).slice(0, 25)) console.log("  tight:", d[0].toFixed(1), k, d.slice(1).join(",")); 
  const st = new Map(); for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i], q = r.pts[i - 1], g = Math.abs(p.y - q.y) / (hyp(p.x - q.x, p.z - q.z) || 0.1); if (g > r.c.grade * 1.25 && g > (st.get(r) || [0])[0]) st.set(r, [g, p.x | 0, p.z | 0]); }
  console.log("  too steep:", st.size); for (const [r, d] of [...st].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25)) console.log("  steep:", d[0].toFixed(2), r.id, r.cls, "L" + r.layer, r.name, d.slice(1).join(",")); }
log("lowest bridge clearance (deck top to road)", worst.toFixed(2), "| steepest", steep[0][0].toFixed(3), "| NH steepest", Math.max(...steep.filter(s => s[1].rank === 9).map(s => s[0])).toFixed(3), "| roads over 15%:", steep.filter(s => s[0] > 0.15).length);

// ---------- buildings and everything else ----------
const inBox = (p, m = 0) => p[0] > -8000 + m && p[0] < 2600 - m && p[1] > -4200 + m && p[1] < 7600 - m;
const area = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
const dm = p => p.flatMap(q => [Math.round(q[0] * 10), Math.round(q[1] * 10)]);
const open = g => { const p = P(g); if (p.length > 2 && hyp(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.05) p.pop(); return p; };
const rings = r => { // join the pieces of a multipolygon's outer edge
  const parts = r.members.filter(m => m.role === "outer" && m.geometry).map(m => P(m.geometry)), out = [];
  while (parts.length) { let c = parts.pop(), grew = true; while (grew) { grew = false; for (let i = 0; i < parts.length; i++) { const e = c.at(-1), a = parts[i][0], b = parts[i].at(-1);
    if (hyp(e[0] - a[0], e[1] - a[1]) < 0.1) { c = c.concat(parts.splice(i, 1)[0].slice(1)); grew = true; break; } if (hyp(e[0] - b[0], e[1] - b[1]) < 0.1) { c = c.concat(parts.splice(i, 1)[0].reverse().slice(1)); grew = true; break; } } }
    if (c.length > 3) out.push(c); } return out; };
const KIND = { apartments: 1, residential: 1, house: 2, terrace: 2, commercial: 3, retail: 3, office: 3, industrial: 4, warehouse: 4, roof: 5, school: 6, hospital: 6, college: 6 };
const buildings = []; let tagged = 0;
const addB = (p, t) => { if (p.length < 3 || !inBox(p[0], 60)) return; const A = area(p); if (Math.abs(A) < 9) return; if (A < 0) p.reverse();
  const lv = parseFloat(t["building:levels"]) || (parseFloat(t.height) ? Math.round(parseFloat(t.height) / 3.1) : 0); if (lv) tagged++; buildings.push([KIND[t.building] || 0, lv, ...dm(p)]); };
// Overture Maps joins OpenStreetMap's outlines with Google Open Buildings, which fill the gaps along this road.
const kindTags = f => { const c = f.p.class || f.p.subtype || ""; return { building: { commercial: "commercial", retail: "retail", industrial: "industrial", warehouse: "warehouse", apartments: "apartments", house: "house", school: "school", hospital: "hospital", roof: "roof" }[c] || "yes", "building:levels": f.p.num_floors, height: f.p.height }; };
buildings.push(...OLD.buildings); const seenB = new Set(OLD.buildings.map(b => { let x = 0, z = 0, n = (b.length - 2) / 2; for (let i = 2; i < b.length; i += 2) { x += b[i]; z += b[i + 1]; } return Math.round(x / n / 40) + "," + Math.round(z / n / 40); }));
let far = 0; for (const f of JSON.parse(fs.readFileSync(EXT + "/ak-ov/overture.json", "utf8"))) for (const g of f.g) { if (g.length < 4 || f.p.is_underground) continue; let p = g.map(q => [G.toX(q[0]), G.toZ(q[1])]); if (hyp(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < .4) p.pop();
  for (let n = 1; n;) { n = 0; for (let i = 0; i < p.length && p.length > 4; i++) { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; if (segD(p[i], a, b) < .35) { p.splice(i, 1); n = 1; i--; } } }
  const A = Math.abs(area(p)), d = toBr(p[0]); if (d > (A > 500 ? 700 : A > 150 ? 330 : 200) || A < (d > 120 ? 30 : 9) || p[0][0] > -150 || p[0][1] > 3800) { far++; continue; }
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length * 10, cz = p.reduce((s, q) => s + q[1], 0) / p.length * 10, k = Math.round(cx / 40) + "," + Math.round(cz / 40); if (seenB.has(k)) { far++; continue; } seenB.add(k); addB(p, kindTags(f)); }
const placesOut = [...OLD.places]; for (const f of JSON.parse(fs.readFileSync(EXT + "/ak-ov/places.json", "utf8"))) { const q = f.g[0] && f.g[0][0]; if (!q || !f.p["@name"]) continue; const p = [G.toX(q[0]), G.toZ(q[1])], d = toBr(p); if (p[0] > -300 || d > 95 || !inBox(p) || (f.p.confidence ?? 0) < .55) continue; const cat = f.p.basic_category || (f.p.categories && String(f.p.categories).match(/primary":"([^"]+)/) || [])[1] || ""; placesOut.push([Math.round(p[0] * 10), Math.round(p[1] * 10), String(f.p["@name"]).slice(0, 60), cat, Math.round((f.p.confidence ?? 0) * 100)]); }
log("outlines left out as too far or too small", far, "| business names near the road", placesOut.length);
const areas = { water: [], park: [], pitch: [], wood: [], pool: [], industrial: [], residential: [], farm: [] };
const kindOf = t => t.natural === "water" || t.waterway === "riverbank" ? "water" : t.leisure === "park" || t.leisure === "garden" || t.landuse === "grass" ? "park" : t.leisure === "pitch" ? "pitch" : t.natural === "wood" || t.landuse === "forest" || t.natural === "scrub" ? "wood" : t.leisure === "swimming_pool" ? "pool" : t.landuse === "industrial" ? "industrial" : t.landuse === "farmland" || t.landuse === "orchard" ? "farm" : null;
for (const e of els) { if (!e.tags) continue; const k = kindOf(e.tags); if (!k) continue; for (const g of e.type === "way" ? [open(e.geometry)] : e.type === "relation" ? rings(e) : []) if (g.length > 2 && g.some(p => inBox(p) && toMain(p) < 1500)) areas[k].push(dm(g)); }
const lines = { river: [], stream: [], wall: [], power: [], trees: [] };
for (const w of ways) { const t = w.tags, k = t.waterway === "river" ? "river" : t.waterway ? "stream" : t.barrier === "wall" || t.barrier === "retaining_wall" ? "wall" : t.power === "line" ? "power" : t.natural === "tree_row" ? "trees" : null; if (k) { const p = P(w.geometry).filter(q => inBox(q) && toMain(q) < (k === "power" || k === "river" ? 2500 : 600)); if (p.length > 1) lines[k].push(dm(p)); } }
const nodesOut = { tree: [], bus: [], signal: [], fuel: [], place: [] };
for (const e of els) { const t = e.tags; if (!t) continue; const q = e.type === "node" ? [G.toX(e.lon), G.toZ(e.lat)] : e.type === "way" ? P(e.geometry)[0] : null; if (!q || !inBox(q) || toMain(q) > 600) continue; const c = q.map(v => Math.round(v * 10));
  if (t.natural === "tree") nodesOut.tree.push(...c); if (t.highway === "bus_stop") nodesOut.bus.push([...c, t.name || ""]); if (t.highway === "traffic_signals") nodesOut.signal.push(...c); if (t.amenity === "fuel") nodesOut.fuel.push([...c]);
  if (t.name && (t.shop || t.amenity || t.office || t.tourism) && toMain(q) < 420) nodesOut.place.push([...c, t.name, t.shop || t.amenity || t.office || t.tourism]); }
log("buildings", buildings.length, "with mapped floors", tagged, "| water", areas.water.length, "| named places", nodesOut.place.length);

// Ground heights on a 20 m grid (decimetres).
const X0 = -9400, Z0 = -5400, S = 20, NX = 641, NZ = 721, dem = new Int16Array(NX * NZ);
for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) dem[k * NX + i] = Math.round(smoothH(X0 + i * S, Z0 + k * S, 11) * 10);
// The two driving directions, as [road, first point, last point]. The plant road is two-way, so northbound uses it backwards.
function legs() {
  const R = id => { const l = roads.filter(r => r.id === id); if (l.length !== 1) console.log("  route road", id, "has", l.length, "pieces"); return l[0]; };
  const idx = (id, other) => { const r = R(id), o = new Set(wayById.get(other).nodes), i = r.nodes.findIndex(n => o.has(n)); if (i < 0) console.log("  no shared node", id, other); return r.nodeAt[i]; }; // where this road meets another
  const at2 = (id, node) => { const r = R(id), i = r.nodes.indexOf(node); if (i < 0) console.log("  node not on", id); return r.nodeAt[i]; }, way = q => { const r = R(q.id), i = r.nodes.indexOf(q.from), j = r.nodes.lastIndexOf(q.to); return [q.id, r.nodeAt[i], r.nodeAt[j]]; };
  const last = id => R(id).pts.length - 1, all = id => [id, 0, last(id)], GATE = 1046746801, gate = R(GATE), g0 = idx(GATE, EKA), g1 = g0 === 0 ? last(GATE) : 0;
  return { south: [[GATE, g1, g0], [EKA, idx(EKA, GATE), idx(EKA, 1117786901)], [1117786901, idx(1117786901, EKA), idx(1117786901, 1271889506)], all(1271889506), [106751327, idx(106751327, 1271889506), last(106751327)], ...[1225857622, 106751324, 1030328548].map(all), [97699164, 0, at2(97699164, RT.S[1].to)], ...RT.S.slice(2).map(way)], out: BR.out.map(way), back: BR.back.map(way), chowk: [at2(97699164, 5829793557), at2(211598956, 2215898710)],
    north: [...RT.N.slice(0, -1).map(way), [211598956, at2(211598956, RT.N.at(-1).from), last(211598956)], ...[1030328547, 211598944].map(all), [211598955, 0, idx(211598955, 190718835)], [190718835, idx(190718835, 211598955), idx(190718835, 666585338)], all(666585338), [EKA, idx(EKA, 666585338), idx(EKA, GATE)], [GATE, g0, g1]] }; }
{ // this lane was folded back over itself where it meets the main road
  const r = roads.find(r => r.id === 476093082); if (r && r.pts.length === 17) { const a = r.pts[13], b = r.pts[16]; for (const [i, t] of [[14, .3], [15, .65]]) { const p = r.pts[i] = { ...r.pts[i], x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t }; p.a = Math.atan2(b.z - a.z, b.x - a.x); } a.a = r.pts[14].a; } }
const out = {
  source: "Map data (c) OpenStreetMap contributors, Overture Maps Foundation and Google Open Buildings, ODbL. Heights: AWS Terrain Tiles (SRTM and others).",
  origin: [18.7093, 73.8475], toll: TOLL.map(v => +v.toFixed(1)), dem: { x0: X0, z0: Z0, s: S, nx: NX, nz: NZ, d: Buffer.from(dem.buffer).toString("base64") },
  join: OLD.join || { s: [OLD.roads.find(r => r.id === 97699164).p.at(-5) / 100, OLD.roads.find(r => r.id === 97699164).p.at(-4) / 100], n: [OLD.roads.find(r => r.id === 211598956).p[0] / 100, OLD.roads.find(r => r.id === 211598956).p[1] / 100] }, ext: [...[...XS, ...XN].map(w => w.id), ...BRIDS], main: [...[...SOUTH, ...NORTH].map(w => w.id), ...BRIDS], branch: BRIDS, ...legs(),
  // p = [x, z, y (cm), heading (milliradians), on a bridge?, ...]; n = [node id, point index, ...]
  roads: roads.map(r => ({ id: r.id, c: r.cls, r: r.c.rank, name: r.name, one: r.oneway ? 1 : 0, lanes: r.lanes, hw: +r.hw.toFixed(2), br: r.bridge ? 1 : 0, ly: r.layer, s: r.surface, p: r.pts.flatMap(p => [Math.round(p.x * 100), Math.round(p.z * 100), Math.round(p.y * 100), Math.round(p.a * 1000), p.old ? p.old.up : r.bridge || p.up ? 1 : 0]), n: r.nodes.flatMap((n, i) => [n, r.nodeAt[i]]) })),
  buildings, areas, lines, nodes: nodesOut, places: placesOut,
};
const text = "// Generated by build-data.js. " + out.source + "\nvar PUNE = " + JSON.stringify(out) + ";\nif (typeof module !== \"undefined\") module.exports = PUNE;\n";
fs.writeFileSync(path.join(__dirname, "../data/chakan-data.js"), text); log("wrote chakan-data.js", (text.length / 1e6).toFixed(1), "MB");
