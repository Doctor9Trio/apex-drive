// WORLD: roads, land, barriers, collisions and routes. No graphics, so it can be tested on its own.
(function (root) {
  "use strict";
  const Places = () => typeof module !== "undefined" ? (require("../maps/pune/kuruli.js"), require("../maps/pune/chimbali.js"), require("../maps/pune/moshi.js"), require("../maps/pune/akurdi.js"), require("../maps/pune/silver.js"), require("../maps/pune/places.js")) : root.Places; // the same for NH 60
  const Jn = () => typeof module !== "undefined" ? require("./junctions.js") : root.Junctions;
  const Real = () => typeof module !== "undefined" ? require("../maps/pune/real.js") : root.Real; // the hand-made buildings
  const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), right = a => [-Math.sin(a), Math.cos(a)];
  const SPEED = { 9: 60, 8: 45, 7: 50, 6: 30, 5: 35, 4: 35, 3: 25, 2: 20, 1: 15, 0: 15 };
  const CELL = 4, TX = -7600, TZ = -3904, NX = 2257, NZ = 2777; // fine land grid: 4 m

  function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
  const metres = a => a.map(v => v / 10);
  class Hash {
    constructor(size) { this.s = size; this.m = new Map(); }
    add(x0, z0, x1, z1, it) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let k = Math.floor(z0 / s); k <= Math.floor(z1 / s); k++) { const q = i * 100003 + k, c = this.m.get(q); if (c) c.push(it); else this.m.set(q, [it]); } }
    at(x, z) { return this.m.get(Math.floor(x / this.s) * 100003 + Math.floor(z / this.s)) || []; }
  }

  // The nearest of many points [x, z, x, z, ...] along a road: whole stretches that are farther away than the best so far are skipped. Gives its number.
  const nearestOf = P => { const B = 32, n = P.length / 2, box = []; for (let i = 0; i < n; i += B) { let a = 1e18, b = 1e18, c = -1e18, d = -1e18; for (let k = i; k < Math.min(n, i + B); k++) { a = Math.min(a, P[k * 2]); c = Math.max(c, P[k * 2]); b = Math.min(b, P[k * 2 + 1]); d = Math.max(d, P[k * 2 + 1]); } box.push(a, b, c, d); }
    return (x, z) => { let m = 1e18, best = 0; for (let j = 0, i = 0; i < n; j += 4, i += B) { const u = x < box[j] ? box[j] - x : x > box[j + 2] ? x - box[j + 2] : 0, v = z < box[j + 1] ? box[j + 1] - z : z > box[j + 3] ? z - box[j + 3] : 0; if (u * u + v * v > m) continue; for (let k = i, e = Math.min(n, i + B); k < e; k++) { const p = P[k * 2] - x, q = P[k * 2 + 1] - z, d = p * p + q * q; if (d < m) { m = d; best = k; } } } return best; }; };

  function build(D) {
    const W = { data: D, SPEED, nearestOf };
    // ---------- real ground heights (20 m grid) ----------
    const raw = typeof Buffer !== "undefined" ? Buffer.from(D.dem.d, "base64") : Uint8Array.from(atob(D.dem.d), c => c.charCodeAt(0));
    const dem = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), Q = D.dem;
    W.dem = (x, z) => { const fx = clamp((x - Q.x0) / Q.s, 0, Q.nx - 1.001), fz = clamp((z - Q.z0) / Q.s, 0, Q.nz - 1.001), i = fx | 0, k = fz | 0, u = fx - i, v = fz - k, a = k * Q.nx + i;
      return ((dem[a] * (1 - u) + dem[a + 1] * u) * (1 - v) + (dem[a + Q.nx] * (1 - u) + dem[a + Q.nx + 1] * u) * v) / 10; };

    // ---------- roads ----------
    const segs = new Hash(20);
    W.roads = D.roads.map(r => {
      const pts = []; let s = 0;
      for (let i = 0; i < r.p.length; i += 5) { const p = { x: r.p[i] / 100, z: r.p[i + 1] / 100, y: r.p[i + 2] / 100, a: r.p[i + 3] / 1000, br: r.p[i + 4] }, q = pts.at(-1); if (q) s += hyp(p.x - q.x, p.z - q.z); p.s = s; pts.push(p); }
      const nodes = []; for (let i = 0; i < r.n.length; i += 2) nodes.push([r.n[i], r.n[i + 1]]);
      return { id: r.id, cls: r.c, rank: r.r, name: r.name, one: !!r.one, lanes: r.lanes, hw: r.hw, layer: r.ly, surface: r.s, pts, nodes, len: s };
    });
    Jn().densify(W.roads);
    W.byId = new Map(W.roads.map(r => [r.id, r])); const mains = new Set(D.main), ext = new Set(D.ext), branch = new Set(D.branch);
    const fresh = W.fresh = (x, z) => z > 3500 || x < -310 && x > -2600 && z > 2480; // the later parts: the road to Akurdi and the branch to Silver 9
    for (const r of W.roads) { r.main = mains.has(r.id); r.nh = r.main && r.rank === 9; r.city = ext.has(r.id); r.branch = branch.has(r.id); r.spine = r.city && r.cls === "primary" && /Spine/.test(r.name); // city: Jadhavwadi Road, Spine Road and Akurdi
      // Paved shoulder on the left, a narrow strip on the right. lx(l) = centre of lane l, measured from the middle of the road.
      r.mL = r.nh ? 1.5 : r.main ? 1 : .4; r.mR = r.nh ? .5 : .4; r.lw = (2 * r.hw - r.mL - r.mR) / r.lanes; r.lx = l => -r.hw + r.mL + (l + .5) * r.lw; r.pts.forEach((p, i) => { const q = r.pts[i + 1]; if (!q) return; const m = r.hw + 3; segs.add(Math.min(p.x, q.x) - m, Math.min(p.z, q.z) - m, Math.max(p.x, q.x) + m, Math.max(p.z, q.z) + m, { r, p, q, i }); }); }
    // The route as a chain: every link knows its road, where along the route it begins and which way it is driven.
    const legsOf = l => l.map(([id, i, j]) => { const r = W.byId.get(id); return r && { r, i: r.map[i], j: r.map[j] }; }).filter(Boolean); W.southLegs = legsOf(D.south); W.northLegs = legsOf(D.north);
    // The branch from Bharat Mata Chowk to Silver 9: BO is driven out, BI back. outLegs and backLegs are the whole way from and to EKA.
    { const S = W.byId.get(97699164), N = W.byId.get(211598956), O = legsOf(D.out), B = legsOf(D.back); W.outLegs = [...W.southLegs.slice(0, W.southLegs.findIndex(l => l.r === S)), { r: S, i: W.southLegs.find(l => l.r === S).i, j: S.map[D.chowk[0]] }, ...O]; const n = W.northLegs.findIndex(l => l.r === N); W.backLegs = [...B, { r: N, i: N.map[D.chowk[1]], j: W.northLegs[n].j }, ...W.northLegs.slice(n + 1)]; W.brOut = O; W.brBack = B; }
    const chain = legs => { let t = 0; return legs.map(l => { const a = l.r.pts[l.i].s, b = l.r.pts[l.j].s, o = { r: l.r, s0: t, a, dir: b >= a ? 1 : -1, len: Math.abs(b - a) }; t += o.len; return o; }); };
    W.SC = chain(W.southLegs); W.NC = chain(W.northLegs); W.BO = chain(W.brOut); W.BI = chain(W.brBack); W.chainEnd = c => c.at(-1).s0 + (c.at(-1).len ?? c.at(-1).r.len);
    W.find = (c, s) => { let e = c.at(-1); for (const q of c) if (s < q.s0 + (q.len ?? q.r.len)) { e = q; break; } const d = e.dir || 1, rs = (e.a || 0) + d * (s - e.s0), r = e.r; let lo = 0, hi = r.pts.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (r.pts[m].s <= rs) lo = m; else hi = m; } const p = r.pts[lo], q = r.pts[hi], t = clamp((rs - p.s) / ((q.s - p.s) || 1), 0, 1); return { x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), y: lerp(p.y, q.y, t), k: lerp(p.k || 0, q.k || 0, t) * d, a: p.a + wrap(q.a - p.a) * t + (d < 0 ? Math.PI : 0), br: p.br && q.br, r, s: rs, dir: d }; };
    W.sAt = (c, x, z) => { if (!c.tab) { c.tab = []; for (let s = 0, e = W.chainEnd(c); s <= e; s += 4) { const p = W.find(c, s); c.tab.push(p.x, p.z); } c.near = nearestOf(c.tab); } return c.near(x, z) * 4; };
    W.S1 = W.sAt(W.SC, ...D.join.s); W.N0 = W.sAt(W.NC, ...D.join.n); // the first part (EKA to Bharat Mata Chowk) ends at S1 southbound and starts at N0 northbound
    // Spot beside the MIDC road: where along the southbound road (s), which side, how far from the edge, road height there.
    const lane = []; for (const [c, side] of [[W.SC, "L"], [W.NC, "R"]]) { const E = W.chainEnd(c); for (let s = side === "L" ? 0 : E - 2300; s < (side === "L" ? 2300 : E); s += 3) { const p = W.find(c, s); if (!p.r.nh) lane.push([p, side, s]); } }
    const laneAt = nearestOf(lane.flatMap(l => [l[0].x, l[0].z])), roadAt = (x, z) => { const b = lane[laneAt(x, z)], [p, side, s] = b, q = right(p.a), o = (x - p.x) * q[0] + (z - p.z) * q[1]; if (side === "R" && b.s === undefined) b.s = W.sAt(W.SC, p.x, p.z); return { y: p.y, side: o < 0 ? side : "", e: -o - p.r.hw, s: side === "R" ? b.s : s }; }; W.roadAt = roadAt;
    // Lanes that cross the petrol pump yard are level with it, then climb gently.
    for (const r of W.roads) { if (r.main || r.rank > 3) continue; const f = r.pts.map(p => { if (!(p.z < -2700 && p.z > -2850 && p.x > -360 && p.x < -230)) return false; const o = roadAt(p.x, p.z); if (!Real().hard(o)) return false; p.y = o.y; return true; }); if (!f.includes(true)) continue; for (const dir of [1, -1]) for (let i = dir > 0 ? 1 : r.pts.length - 2; i >= 0 && i < r.pts.length; i += dir) { const p = r.pts[i], q = r.pts[i - dir]; if (!f[i] && (f[i - dir] || q.low)) { const m = q.y + hyp(p.x - q.x, p.z - q.z) * .13; if (p.y > m) { p.y = m; p.low = true; } } } }
    { // the service lane beside the HP station at Chimbali runs level with the highway; lanes that join it slope gently to meet it
      const key = p => Math.round(p.x * 2) + "," + Math.round(p.z * 2), set = new Map(), todo = []; for (const p of W.byId.get(855236350)?.pts || []) { const m = W.find(W.SC, W.sAt(W.SC, p.x, p.z)), d = hyp(m.x - p.x, m.z - p.z), y = m.y + Math.max(0, d - 32) * .06; if (p.y > y) p.y = y; set.set(key(p), p.y); }
      for (let pass = 0; pass < 3; pass++) for (const r of W.roads) { if (r.main || r.rank > 3 && !r.pts.some(p => set.has(key(p))) || r.id === 855236350) continue; const hit = r.pts.map(p => set.has(key(p)) && Math.abs(set.get(key(p)) - p.y) > .02); hit.forEach((h, n) => { if (!h) return; r.pts[n].y = set.get(key(r.pts[n])); for (const d of [1, -1]) for (let j = n + d; j >= 0 && j < r.pts.length; j += d) { const p = r.pts[j], q = r.pts[j - d], m = q.y + hyp(p.x - q.x, p.z - q.z) * .08; if (p.y <= m) break; p.y = m; set.set(key(p), p.y); } }); } }
    // Line to drive along: keep left. lane counts from the left edge.
    W.drivingLine = (legs, lane = 0) => {
      let o = []; const D2 = (a, b) => hyp(a.x - b.x, a.z - b.z);
      // At a corner, join two roads where their lanes come closest, so that the line never doubles back.
      const join = seg => { if (!o.length) { o = seg; return; } let best = [1e9, o.length - 1, 0]; for (let i = o.length - 1, la = 0; i >= 0 && la < 24; i--) { if (i < o.length - 1) la += D2(o[i], o[i + 1]); for (let j = 0, lb = 0; j < seg.length && lb < 24; j++) { if (j) lb += D2(seg[j], seg[j - 1]); const c = D2(o[i], seg[j]) + (la + lb) * .06; if (c < best[0]) best = [c, i, j]; } } o = o.slice(0, best[1] + 1).concat(seg.slice(best[2])); };
      for (const e of legs) { const seg = []; const st = e.j > e.i ? 1 : -1, r = e.r; for (let k = e.i; k !== e.j + st; k += st) { const p = r.pts[k], a = st > 0 ? p.a : p.a + Math.PI, q = right(a);
        const off = r.one ? (r.lanes > 1 ? r.lx(Math.min(lane, r.lanes - 1)) : 0) : -r.hw / 2; const x = p.x + q[0] * off, z = p.z + q[1] * off, l = seg.at(-1); if (l && hyp(l.x - x, l.z - z) < 1) continue; if (l) { const n = Math.round(hyp(l.x - x, l.z - z) / 2); for (let h = 1; h < n; h++) seg.push({ x: lerp(l.x, x, h / n), z: lerp(l.z, z, h / n), y: lerp(l.y, p.y, h / n), v: SPEED[r.rank] / 3.6, r }); } seg.push({ x, z, y: p.y, v: SPEED[r.rank] / 3.6, r }); } if (seg.length) join(seg); }
      const s = [o[0]]; for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i], n = Math.max(1, Math.round(hyp(b.x - a.x, b.z - a.z) / 2)); for (let k = 1; k <= n; k++) s.push({ x: lerp(a.x, b.x, k / n), z: lerp(a.z, b.z, k / n), y: lerp(a.y, b.y, k / n), v: b.v, r: b.r }); }
      for (let n = 0; n < 6; n++) { const c = s.map(p => [p.x, p.z]); for (let i = 1; i < s.length - 1; i++) { s[i].x = (c[i - 1][0] + c[i][0] * 2 + c[i + 1][0]) / 4; s[i].z = (c[i - 1][1] + c[i][1] * 2 + c[i + 1][1]) / 4; } }
      { // hairpins and very sharp corners are driven as a wider curve
        const w = new Float32Array(s.length); for (let i = 4; i < s.length - 4; i++) { const a = s[i - 4], b = s[i], c = s[i + 4], g = Math.abs(wrap(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x))); if (g > 1.05) for (let k = -7; k <= 7; k++) if (s[i + k]) w[i + k] = Math.max(w[i + k], 1 - Math.abs(k) / 8); }
        for (let n = 0; n < 12; n++) { const c = s.map(p => [p.x, p.z]); for (let i = 1; i < s.length - 1; i++) if (w[i]) { s[i].x += ((c[i - 1][0] + c[i + 1][0]) / 2 - c[i][0]) * w[i]; s[i].z += ((c[i - 1][1] + c[i + 1][1]) / 2 - c[i][1]) * w[i]; } } }
      for (let i = 3; i < s.length - 3; i++) { const a = s[i - 3], b = s[i], c = s[i + 3], t = Math.abs(wrap(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x))), R = hyp(c.x - a.x, c.z - a.z) / 2 / Math.max(t, 1e-5); b.v = Math.min(b.v, Math.max(3, Math.sqrt(2.6 * R))); }
      return s; };
    // ---------- junctions: no steps, rounded corners, paved wedges at splits ----------
    Jn().meld(W); W.patches = Jn().patches(W); const patchRoad = { id: 0, name: "", rank: 4, cls: "junction", hw: 3, patch: true };
    let ph; const setPatches = l => { W.patches = l; ph = new Hash(12); for (const p of l) for (const t of p.tris) ph.add(Math.min(t[0][0], t[1][0], t[2][0]), Math.min(t[0][2], t[1][2], t[2][2]), Math.max(t[0][0], t[1][0], t[2][0]), Math.max(t[0][2], t[1][2], t[2][2]), t); }; setPatches(W.patches);
    W.patchAt = (x, z, y = 1e9) => { let b = null; for (const t of ph.at(x, z)) { const v = Jn().inTri(t, x, z); if (v !== null && v < y + 1.1 && (b === null || v > b)) b = v; } return b; };
    { const { surf } = Jn(), roadY = (x, z, y) => { for (const g of segs.at(x, z)) { if (g.r.rank < 1) continue; const v = surf(g, x, z); if (v !== null && Math.abs(v - y) < 1.5) return v; } const v = W.patchAt(x, z); return v !== null && Math.abs(v - y) < 1.5 ? v : null; }; setPatches(W.patches.concat(Jn().holes(W, roadY)));
      // The whole path driven on the way to Akurdi is paved, and further down nothing solid may stand in it.
      W.path = [[W.southLegs, 0], [W.southLegs, 1], [W.northLegs, 0], [W.northLegs, 1]].map(([L, l]) => { const P = W.drivingLine(L, l); P.forEach((p, i) => { p.tight = false; for (let k = -4; k <= 4; k++) if (P[i + k] && P[i + k].v < 8.5) p.tight = true; }); return P.filter(p => p.z > 3500); });
      for (const L of [W.outLegs, W.backLegs]) for (const l of [0, 1]) { const P = W.drivingLine(L, l); P.forEach((p, i) => { p.tight = false; for (let k = -4; k <= 4; k++) if (P[i + k] && P[i + k].v < 8.5) p.tight = true; }); const c = W.find(W.BO, 0); W.path.push(P.filter(p => p.r.branch || hyp(p.x - c.x, p.z - c.z) < 30)); }
      setPatches(W.patches.concat(Jn().apron(W.path, roadY))); }
    const surveyed = (x, z) => z < -2085 && z > -3420 && x > -640 && x < 800; W.surveyed = (x, z) => surveyed(x, z) || Places().inZone(x, z);
    // Is (x,z) on this piece of road? -> { d: how far inside the edge, y, t }
    const on = (g, x, z, extra = 0, ext = 0.12) => { const dx = g.q.x - g.p.x, dz = g.q.z - g.p.z, l2 = dx * dx + dz * dz || 1, t0 = ((x - g.p.x) * dx + (z - g.p.z) * dz) / l2; if (t0 < -ext || t0 > 1 + ext) return null; const t = clamp(t0, 0, 1), d = hyp(x - g.p.x - dx * t, z - g.p.z - dz * t); if (d > g.r.hw + extra) return null; const o = clamp(((x - g.p.x) * -dz + (z - g.p.z) * dx) / Math.sqrt(l2), -g.r.hw, g.r.hw); return { in: g.r.hw - d, y: lerp(g.p.y, g.q.y, t) + o * lerp(g.p.k, g.q.k, t), t }; };
    // Another road at the same level here? Used to leave gaps in kerbs, barriers and paint.
    W.covered = (x, z, y, self, extra = 0) => { let best = null; for (const g of segs.at(x, z)) { if (g.r === self) continue; const o = on(g, x, z, extra, 0); if (o && Math.abs(o.y - y) < 1.3 && (!best || g.r.rank > best.rank)) best = g.r; } if (!best) { const v = W.patchAt(x, z); if (v !== null && Math.abs(v - y) < 1.3) return patchRoad; } return best; };

    // ---------- space every road needs, on every level ----------
    // From just under the surface (or under the beams of a bridge) up to the height a lorry needs. Nothing may stand in it.
    const wide = new Hash(40); for (const r of W.roads) if (r.rank >= 1) r.pts.forEach((p, i) => { const q = r.pts[i + 1]; if (!q) return; const m = r.hw + 13; wide.add(Math.min(p.x, q.x) - m, Math.min(p.z, q.z) - m, Math.max(p.x, q.x) + m, Math.max(p.z, q.z) + m, { r, p, q }); });
    W.near = (x, z, R, f) => { for (const g of wide.at(x, z)) { const dx = g.q.x - g.p.x, dz = g.q.z - g.p.z, t = clamp(((x - g.p.x) * dx + (z - g.p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), gap = hyp(x - g.p.x - dx * t, z - g.p.z - dz * t) - g.r.hw; if (gap < R && f(gap, lerp(g.p.y, g.q.y, t), g.r, g.p.br || g.q.br)) return true; } return false; };
    W.headroom = r => r.rank >= 4 ? 5.2 : r.rank === 3 ? 3 : 2.4;
    // parts: [y0, y1, radius] slices of an object standing at (x,z). True if any slice reaches into the space of any road.
    W.clash = (x, z, parts, spare = 0) => { let R = 0; for (const p of parts) if (p[2] > R) R = p[2]; return W.near(x, z, R + spare, (gap, y, r, br) => { const a = y - (br ? 1.7 : .5), b = y + W.headroom(r); for (const p of parts) if (gap < p[2] + spare && p[1] > a && p[0] < b) return true; return false; }); };

    // ---------- land shaped around the roads ----------
    const N = NX * NZ, h = new Float32Array(N), lo = new Float32Array(N).fill(-1e9), up = new Float32Array(N).fill(1e9), flat = new Float32Array(N).fill(1e9), edge = new Float32Array(N).fill(60), mainEdge = new Float32Array(N).fill(60);
    for (const r of W.roads) for (let i = 0; i < r.pts.length - 1; i++) {
      const p = r.pts[i], q = r.pts[i + 1]; if (p.br || q.br) { if (p.br && q.br || r.layer > 0) continue; } if (r.layer < 0) { /* underpass: cut the land open */ }
      const reach = r.hw + (r.rank >= 4 ? 46 : 22), dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.ceil((Math.min(p.x, q.x) - reach - TX) / CELL)), i1 = Math.min(NX - 1, Math.floor((Math.max(p.x, q.x) + reach - TX) / CELL)), k0 = Math.max(0, Math.ceil((Math.min(p.z, q.z) - reach - TZ) / CELL)), k1 = Math.min(NZ - 1, Math.floor((Math.max(p.z, q.z) + reach - TZ) / CELL));
      for (let k = k0; k <= k1; k++) for (let j = i0; j <= i1; j++) {
        const x = TX + j * CELL, z = TZ + k * CELL, t = clamp(((x - p.x) * dx + (z - p.z) * dz) / l2, 0, 1), e = hyp(x - p.x - dx * t, z - p.z - dz * t) - r.hw; if (e > reach - r.hw) continue;
        const a = k * NX + j, y = lerp(p.y, q.y, t) + clamp(((x - p.x) * -dz + (z - p.z) * dx) / Math.sqrt(l2), -r.hw, r.hw) * lerp(p.k, q.k, t); if (e < edge[a]) edge[a] = e; if (r.main && e < mainEdge[a]) mainEdge[a] = e;
        if (e < 5.8) flat[a] = Math.min(flat[a], y - 0.14); else { /* beside NH 60 and the MIDC road the dirt strips are nearly level; steeper only further out and at the river */ const L = r.main && !(z > 2040 && z < 2400) ? r.nh ? 24 : 13 : 5.8, k = Math.min(e, L) - 5.8, g = Math.max(0, e - L); lo[a] = Math.max(lo[a], y - 0.14 - k * 0.07 - g * 0.5); up[a] = Math.min(up[a], y - 0.14 + k * 0.07 + g * 0.6); }
      }
    }
    for (const P of W.patches) for (let k = Math.max(0, Math.floor((P.box[1] - TZ) / CELL)); k <= Math.min(NZ - 1, Math.ceil((P.box[3] - TZ) / CELL)); k++) for (let i = Math.max(0, Math.floor((P.box[0] - TX) / CELL)); i <= Math.min(NX - 1, Math.ceil((P.box[2] - TX) / CELL)); i++) { const a = k * NX + i, x = TX + i * CELL, z = TZ + k * CELL; let m = 1e9; for (const T of P.tris) for (const v of T) if (v[1] < m && hyp(v[0] - x, v[2] - z) < 6) m = v[1]; if (m < 1e8) flat[a] = Math.min(flat[a], m - .14); if (W.patchAt(x, z) !== null) edge[a] = Math.min(edge[a], -.5); }
    W.water = [];
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const a = k * NX + i; let v = W.dem(TX + i * CELL, TZ + k * CELL); v = Math.min(Math.max(v, lo[a]), up[a]); h[a] = flat[a] < 1e8 ? Math.min(flat[a], up[a]) : v; }
    // Level ground under the real buildings and on the petrol pump.
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const x = TX + i * CELL, z = TZ + k * CELL, a = k * NX + i; if (!surveyed(x, z) || edge[a] < 4.2) continue; const p = Real().padAt(W, x, z, roadAt); if (p) h[a] = p.y; }
    Places().level(W, { CELL, TX, TZ, NX, NZ, h, edge });
    const land = (x, z) => { const fx = (x - TX) / CELL, fz = (z - TZ) / CELL; if (fx < 0 || fz < 0 || fx >= NX - 1 || fz >= NZ - 1) return W.dem(x, z);
      const i = fx | 0, k = fz | 0, u = fx - i, v = fz - k, a = k * NX + i; return u + v <= 1 ? h[a] + (h[a + 1] - h[a]) * u + (h[a + NX] - h[a]) * v : h[a + NX + 1] + (h[a + NX] - h[a + NX + 1]) * (1 - u) + (h[a + 1] - h[a + NX + 1]) * (1 - v); };
    // River bed and water level.
    const wet = D.areas.water.map(metres).concat(Real().water); W.rivers = [];
    for (const l of D.lines.river) { const p = metres(l); W.rivers.push(p); }
    for (const p of wet) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      const inside = [], lv = []; for (let k = Math.max(0, Math.ceil((z0 - TZ) / CELL)); k <= Math.min(NZ - 1, (z1 - TZ) / CELL); k++) for (let i = Math.max(0, Math.ceil((x0 - TX) / CELL)); i <= Math.min(NX - 1, (x1 - TX) / CELL); i++) if (inPoly(p, TX + i * CELL, TZ + k * CELL)) { inside.push(k * NX + i); lv.push(h[k * NX + i]); }
      if (!lv.length) continue; lv.sort((a, b) => a - b); const y = lv[Math.floor(lv.length * 0.08)] - 0.4; for (const a of inside) if (flat[a] > 1e8) h[a] = Math.min(h[a], y - 1.3); W.water.push({ p, y, n: lv.length });
    }
    W.land = land; W.grid = { CELL, TX, TZ, NX, NZ, h, edge, mainEdge };
    W.mainEdge = (x, z) => { const i = Math.round((x - TX) / CELL), k = Math.round((z - TZ) / CELL); return i < 0 || k < 0 || i >= NX || k >= NZ ? 60 : mainEdge[k * NX + i]; };
    W.keep = []; W.kept = (x, z, m = 0) => W.keep.some(k => hyp(k[0] - x, k[1] - z) < k[2] + m); // room kept free for gatehouses, canopies and footbridges
    W.edge = (x, z) => { const i = Math.round((x - TX) / CELL), k = Math.round((z - TZ) / CELL); return i < 0 || k < 0 || i >= NX || k >= NZ ? 60 : edge[k * NX + i]; }; // metres to the nearest road edge

    // The dirt strip beside a road, exactly as it is drawn: from the edge of the road down to the land. Where the road stands on a wall there is none.
    const strip = r => r.city ? 2.2 : r.main ? 2.8 : r.rank >= 3 ? 1.7 : 1;
    const verge = (x, z, y) => { let b = null; for (const g of segs.at(x, z)) { const r = g.r, ow = strip(r), dx = g.q.x - g.p.x, dz = g.q.z - g.p.z, l2 = dx * dx + dz * dz || 1, t0 = ((x - g.p.x) * dx + (z - g.p.z) * dz) / l2; if (t0 < -.12 || t0 > 1.12 || g.p.br && g.q.br) continue; const t = clamp(t0, 0, 1), o = ((x - g.p.x) * -dz + (z - g.p.z) * dx) / Math.sqrt(l2), d = Math.abs(o) - r.hw; if (d < 0 || d > ow) continue;
        const s = Math.sign(o), c = lerp(g.p.y, g.q.y, t), e = c + s * r.hw * lerp(g.p.k, g.q.k, t) + r.rank * .003; if (e > y + 1.1) continue; const L = Math.sqrt(l2), k = s * (r.hw + ow), X = g.p.x + dx * t, Z = g.p.z + dz * t, n0 = -dz / L, n1 = dx / L; if (c - land(X + n0 * s * (r.hw + .5), Z + n1 * s * (r.hw + .5)) > .85) continue; const v = lerp(e, Math.min(c, land(X + n0 * k, Z + n1 * k) + .03), d / ow); if (b === null || v > b) b = v; } return b; };
    // Raised footpaths and kerbs (15 cm)
    let islands = null; const islandAt = (x, z, y) => { if (!islands) return null; for (const q of islands.at(x, z)) if (q.y < y + 1.1 && q.y > y - 2 && inPoly(q.p, x, z)) return q.y; return null; };
    let walks = null; const walkAt = (x, z, y) => { if (!walks) return null; for (const [a, b, sd, w] of walks.at(x, z)) { const dx = b[0] - a[0], dz = b[2] - a[2], L = hyp(dx, dz) || 1, t = ((x - a[0]) * dx + (z - a[2]) * dz) / (L * L); if (t < -.02 || t > 1.02) continue; const o = ((x - a[0]) * -dz + (z - a[2]) * dx) / L * sd; if (o < 0 || o > w) continue; const v = lerp(a[1], b[1], clamp(t, 0, 1)) + .15; if (v < y + 1.1 && v > y - 3) return v; } return null; };
    W.layWalks = () => { walks = new Hash(12); islands = new Hash(12); for (const m of W.medians) for (let i = 1; i < m.p.length; i++) { const { a, b } = m.p[i - 1], { a: d, b: e } = m.p[i], X = [a[0], b[0], e[0], d[0]], Z = [a[2], b[2], e[2], d[2]]; islands.add(Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), { p: [a[0], a[2], b[0], b[2], e[0], e[2], d[0], d[2]], y: (a[1] + b[1] + d[1] + e[1]) / 4 + (m.nh ? .24 : .2) }); } for (const w of W.kerbs) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; walks.add(Math.min(a[0], b[0]) - 2.3, Math.min(a[2], b[2]) - 2.3, Math.max(a[0], b[0]) + 2.3, Math.max(a[2], b[2]) + 2.3, [a, b, w.side, w.type === "walk" ? 2.15 : .26]); } };

    // Surface under a wheel. y = current height, so you stay on the right level of a flyover.
    W.ground = (x, z, y = 1e9) => {
      let best = null, by = -1e9; for (const g of segs.at(x, z)) { const o = on(g, x, z); if (!o || o.y > y + 1.1) continue; const better = y > 1e8 ? o.y > by : best === null || Math.abs(o.y - y) < Math.abs(by - y) - 0.02 || Math.abs(o.y - by) <= 0.02 && g.r.rank > best.r.rank; if (better) { by = o.y; best = g; } }
      if (!best && ph.at(x, z).length) { const v = W.patchAt(x, z, y); if (v !== null) return { y: v, on: patchRoad }; }
      const l = land(x, z); if (best && by > l - 0.6) return { y: by, on: best.r, p: best.p }; const isl = islandAt(x, z, y); if (isl !== null) return { y: isl, on: null, walk: true }; const wk = walkAt(x, z, y); if (wk !== null) return { y: wk, on: null, walk: true }; const pz = W.plaza && W.plaza(x, z); if (pz !== null && pz !== undefined && pz < y + 1.1) return { y: pz, on: W.plazaRoad }; const v = verge(x, z, y); return { y: v !== null && v > l ? v : l, on: null };
    };

    W.hard = (x, z) => surveyed(x, z) && W.mainEdge(x, z) < 45 && Real().hard(roadAt(x, z)) || Places().hard(x, z); // concrete yards: nothing grows there

    // ---------- barriers ----------
    // types: para = concrete bridge parapet with a chain-link fence, para0 = the same without the fence, guard = steel guardrail
    W.walls = []; W.kerbs = []; const p5 = r => r.pts[0].z > 2950 && r.one && !(r.id >= 90010 && r.id < 90100); // only the dual roads at Bharat Mata Chowk have kerbs
    const run = (list, type, r, side, off, test, edge) => { let cur = null; const end = () => { if (cur && cur.p.length > 2) list.push(cur); cur = null; };
      r.pts.forEach((p, i) => { const q = right(p.a), x = p.x + q[0] * off * side, z = p.z + q[1] * off * side, t = test(p, i, x, z, q); if (!t || W.near(x, z, edge ? -0.05 : -0.55, (g, y, o) => Math.abs(y - p.y) < 1 && !(edge && o.id >= 90010 && o.id < 90100)) || edge && W.near(x, z, -1, (g, y, o) => Math.abs(y - p.y) < 1 && o.id >= 90010 && o.id < 90100)) return end(); const y = p.y + p.k * off * side; if (cur && cur.type !== t) { cur.p.push([x, y, z, p.a]); end(); } if (!cur) cur = { type: t, side, road: r, edge, p: [] }; cur.p.push([x, y, z, p.a]); }); end(); };
    for (const r of W.roads) for (const side of [-1, 1]) {
      const inner = r.main && side === 1 && !(r.branch && !r.one), out = (p, q, d) => land(p.x + q[0] * (r.hw + d) * side, p.z + q[1] * (r.hw + d) * side);
      const free = (p, q) => !W.covered(p.x + q[0] * (r.hw + 0.7) * side, p.z + q[1] * (r.hw + 0.7) * side, p.y, r, 0.5) && !W.covered(p.x + q[0] * (r.hw - 0.4) * side, p.z + q[1] * (r.hw - 0.4) * side, p.y, r, 0.3);
      if (r.rank >= 5 || r.layer > 0) run(W.walls, null, r, side, r.hw - 0.22, (p, i, x, z, q) => {
        if (inner && !p.br ? W.covered(p.x + q[0] * (r.hw + 0.25), p.z + q[1] * (r.hw + 0.25), p.y, r) : !free(p, q)) return null; const drop = p.y - out(p, q, 7);
        if (p.br) return inner && !r.spine ? "para0" : "para"; if (r.spine) return inner ? "para" : "guard"; /* Spine Road: low concrete wall with a chain-link fence beside the green strip, steel rail on the left (Street View) */ if (inner) return null;
        if (r.nh) return p.z > 2126 - 70 && p.z < 2315 + 60 ? "guard" : null; if (r.id === 190718835 && p.z > -2690 && p.z < -2240 && !(p.x > -75 && p.x < 150)) return "guard"; if (!r.nh && p.z < -2250 && p.x > 158 && p.x < 338) return "guard"; /* steel guardrails beside the MIDC road (Street View) */
        return drop > 2.6 ? "guard" : null; });
      if (r.city && !r.spine && (side < 0 || r.branch && !r.one)) run(W.kerbs, null, r, side, r.hw, (p, i, x, z, q) => !p.br && free(p, q) ? "walk" : null);
      if (r.rank === 5 && p5(r)) run(W.kerbs, null, r, side, r.hw, (p, i, x, z, q) => !p.br && free(p, q) ? "kerb" : null);
    }
    // No open edge above a drop: wherever the land falls away right beside a road and nothing guards it yet, a wall (big roads) or a steel rail (lanes).
    { const seen = new Hash(6); for (const w of W.walls) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; seen.add(Math.min(a[0], b[0]) - 1.2, Math.min(a[2], b[2]) - 1.2, Math.max(a[0], b[0]) + 1.2, Math.max(a[2], b[2]) + 1.2, [a, b]); }
      const guarded = (x, y, z) => seen.at(x, z).some(([a, b]) => { const dx = b[0] - a[0], dz = b[2] - a[2], u = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.abs(lerp(a[1], b[1], u) - y) < 1.6 && hyp(a[0] + dx * u - x, a[2] + dz * u - z) < 1; });
      for (const r of W.roads) if (r.rank >= 3 && r.rank !== 6) for (const side of [-1, 1]) { const fall = p => { const q = right(p.a), at = d => [p.x + q[0] * (r.hw + d) * side, p.z + q[1] * (r.hw + d) * side]; const c = W.covered(...at(.7), p.y, r, .5); if (c && !(c === patchRoad || c.id >= 90010 && c.id < 90100) || c && W.covered(...at(1.5), p.y, r, .1)) return 0; /* a sliver of paving past the edge does not count as road */ return Math.max(...[.7, 1.5, 2.2].map(d => p.y - land(...at(d)))); }, need = .8;
        const bad = r.pts.map(p => fall(p) > need), wide = bad.map((v, i) => v || bad[i - 1] || bad[i + 1]); run(W.walls, null, r, side, r.hw + (side > 0 ? .4 : .12), (p, i, x, z) => wide[i] && !guarded(x, p.y + p.k * r.hw * side, z) ? r.rank >= 5 ? "para" : "guard" : null, true); } }
    // ---------- the raised median between the two carriageways ----------
    // Each piece: points { a: southbound edge, b: northbound edge, y: heights there, h: heading, w: width }. Wide pieces around the toll plaza only get kerbs.
    W.medians = []; const nPts = W.roads.filter(r => r.main).flatMap(r => r.pts.map((p, i) => ({ r, p, i }))), opp = new Hash(30); // the carriageway the other way, found through a grid
    const southIds = new Set([...D.south, ...D.out].map(l => l[0]).filter(id => { const r = W.byId.get(id); return !(r && r.branch && !r.one); })), TP = D.toll, PLZ = 34; for (const o of nPts) { const n = o.r.pts[o.i + 1]; if (n && !southIds.has(o.r.id) && !(o.r.branch && !o.r.one)) opp.add(Math.min(o.p.x, n.x) - 60, Math.min(o.p.z, n.z) - 60, Math.max(o.p.x, n.x) + 60, Math.max(o.p.z, n.z) + 60, o); }
    for (const r of W.roads) { if (!r.main || !southIds.has(r.id) || r.branch && r.rank < 7) continue; let cur = null; const end = () => { if (cur && cur.p.length > 2) W.medians.push(cur); cur = null; };
      const fine = []; for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1], n = Math.max(1, Math.round((q.s - p.s) / 3)); for (let k = 0; k < n; k++) { const t = k / n; fine.push({ x: lerp(p.x, q.x, t), z: lerp(p.z, q.z, t), y: lerp(p.y, q.y, t) + r.hw * lerp(p.k, q.k, t), a: p.a + wrap(q.a - p.a) * t, br: p.br || q.br }); } }
      for (const p of fine) { let best = null, bd = 60; for (const o of opp.at(p.x, p.z)) { if (Math.cos(o.p.a - p.a) > -.7) continue; const n = o.r.pts[o.i + 1]; if (!n) continue; const dx = n.x - o.p.x, dz = n.z - o.p.z, t = clamp(((p.x - o.p.x) * dx + (p.z - o.p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), x = o.p.x + dx * t, z = o.p.z + dz * t, d = hyp(x - p.x, z - p.z); if (d < bd) { bd = d; best = { x, z, y: lerp(o.p.y, n.y, t) + o.r.hw * lerp(o.p.k, n.k, t), r: o.r, a: o.p.a }; } }
        if (!best) { end(); continue; } const q = right(p.a), u = right(best.a), a = [p.x + q[0] * r.hw, p.y, p.z + q[1] * r.hw], b = [best.x + u[0] * best.r.hw, best.y, best.z + u[1] * best.r.hw], w = hyp(a[0] - b[0], a[2] - b[2]), plaza = r.nh && Math.abs((a[2] + b[2]) / 2 - TP[1]) < PLZ;
        const blocked = p.br || (b[0] - a[0]) * q[0] + (b[2] - a[2]) * q[1] < .5 || [.03, .5, .97].some(t => { for (const g of segs.at(lerp(a[0], b[0], t), lerp(a[2], b[2], t))) { const turn = g.r.city && r.nh; if (g.r.main && !turn || g.r.rank < 2) continue; const o = on(g, lerp(a[0], b[0], t), lerp(a[2], b[2], t), turn ? 7 : .6, turn ? .8 : 0); if (o && Math.abs(o.y - p.y) < 1.5) return true; } return false; });
        if (blocked || plaza || w > (r.nh ? 32 : r.city ? 15 : 8.5)) { end(); continue; } if (!cur) cur = { r, nh: r.nh, city: r.city, p: [] }; cur.p.push({ a, b, h: p.a, w }); } end(); }
    { // The old toll plaza is paved from one carriageway to the other.
      const strip = []; const S = W.roads.filter(r => r.nh), row = z => { let e = -1e9, w = 1e9, y = 0, n = 0; for (const r of S) for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1]; if ((p.z - z) * (q.z - z) > 0) continue; const t = (z - p.z) / ((q.z - p.z) || 1), x = lerp(p.x, q.x, t); y += lerp(p.y, q.y, t); n++; if (southIds.has(r.id)) e = Math.max(e, x - r.hw); else w = Math.min(w, x + r.hw); } return n >= 2 ? [w - .3, e + .3, y / n] : null; };
      for (let z = TP[1] - PLZ; z <= TP[1] + PLZ + .1; z += 4) { const q = row(z); if (q) strip.push([z, ...q]); } W.plazaStrip = strip; W.plazaRoad = { id: 0, name: "Old toll plaza", rank: 4, cls: "service", hw: 10 };
      if (strip.length > 2) { const z0 = strip[0][0], z1 = strip.at(-1)[0]; W.plaza = (x, z) => { if (z < z0 || z > z1) return null; const k = Math.min(strip.length - 2, Math.floor((z - z0) / 4)), t = (z - strip[k][0]) / 4, A = strip[k], C = strip[k + 1]; return x > lerp(A[1], C[1], t) && x < lerp(A[2], C[2], t) ? lerp(A[3], C[3], t) : null; }; } }
    // ---------- buildings ----------
    W.buildings = D.buildings.map((b, i) => { const p = metres(b.slice(2)); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, A = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); A += p[j] * p[k + 1] - p[k] * p[j + 1]; }
      return { i, kind: b[0], floors: b[1], known: !!b[1], p, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: hyp(x1 - x0, z1 - z0) / 2, area: Math.abs(A) / 2, box: [x0, z0, x1, z1] }; });
    W.buildings = W.buildings.filter(b => hyp(b.x - TP[0], b.z - TP[1]) > 17 && hyp(b.x + 424, b.z + 3312) > 9); // the toll roof and the EKA gatehouse are modelled on their own
    // A few outlines overlap the widened roads. Drop those that sit in the carriageway.
    W.buildings = W.buildings.filter(b => { let hit = 0; for (let k = 0; k < b.p.length; k += 2) for (const [x, z] of [[b.p[k], b.p[k + 1]], [(b.p[k] + b.p[(k + 2) % b.p.length]) / 2, (b.p[k + 1] + b.p[(k + 3) % b.p.length]) / 2]]) for (const g of segs.at(x, z)) { const o = g.r.rank >= 2 && on(g, x, z); if (o && o.in > 0.4) hit = Math.max(hit, o.in, g.r.rank >= 5 ? 3 : 0); } return hit < 2.2; });
    // Outlines and roads come from different sources and do not line up exactly: trim walls back to the edge of small lanes.
    { const areaOf = p => { let A = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) A += p[j] * p[k + 1] - p[k] * p[j + 1]; return A / 2; }, GAP = .35; let cut = 0, gone = 0;
      const worst = b => { let w = null, m = b.p.length; for (let k = 0; k < m; k += 2) { const ax = b.p[k], az = b.p[k + 1], bx = b.p[(k + 2) % m], bz = b.p[(k + 3) % m], n = Math.max(1, Math.ceil(hyp(bx - ax, bz - az))); for (let i = 0; i < n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); for (const g of segs.at(x, z)) { if (g.r.rank < 1) continue; const o = on(g, x, z, 0, 0); if (o && o.in > .1 && (!w || o.in > w.in)) w = { in: o.in, g }; } } } return w; };
      W.buildings = W.buildings.filter(b => { const A0 = Math.abs(areaOf(b.p)); let w, n = 0; while ((w = worst(b))) { if (n++ > 14) { gone++; return false; } const { p, q, r } = w.g, L = hyp(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L; let cx = 0, cz = 0, c = b.p.length / 2; for (let k = 0; k < b.p.length; k += 2) { cx += b.p[k] / c; cz += b.p[k + 1] / c; }
          const sd = (cx - p.x) * nx + (cz - p.z) * nz >= 0 ? 1 : -1, D = (x, z) => sd * ((x - p.x) * nx + (z - p.z) * nz) - r.hw - GAP, out = []; for (let k = 0; k < b.p.length; k += 2) { const x = b.p[k], z = b.p[k + 1], X = b.p[(k + 2) % b.p.length], Z = b.p[(k + 3) % b.p.length], d = D(x, z), e = D(X, Z); if (d >= 0) out.push(x, z); if (d >= 0 !== e >= 0) { const t = d / (d - e); out.push(x + (X - x) * t, z + (Z - z) * t); } }
          if (out.length < 6 || Math.abs(areaOf(out)) < Math.max(9, A0 * .45)) { gone++; return false; } b.p = out; cut++; }
        if (n) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); } Object.assign(b, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: hyp(x1 - x0, z1 - z0) / 2, box: [x0, z0, x1, z1], area: Math.abs(areaOf(b.p)) }); } return true; }); W.trimmed = { cut, gone }; }
    // No paved corner where a building really stands.
    { const bx = new Hash(40); for (const b of W.buildings) bx.add(...b.box, b); setPatches(W.patches.filter(P => !P.tris.flat().some(v => bx.at(v[0], v[2]).some(b => inPoly(b.p, v[0], v[2]))))); }
    // Corner of Bharat Mata Chowk, corrected from Street View: open yard with low sheds, a glass-fronted office behind.
    for (const [x, z, set] of [[159, 3210, null], [165, 3251, null], [147, 3223, null], [159, 3187, { kind: 4, floors: 1 }], [167, 3227, { kind: 4, floors: 1 }], [183, 3233, { kind: 4, floors: 1 }], [186, 3256, { kind: 3, floors: 5, glass: true }]]) { const b = W.buildings.find(b => hyp(b.x - x, b.z - z) < 2.5); if (b) set ? Object.assign(b, set) : W.buildings.splice(W.buildings.indexOf(b), 1); }
    Real().buildings(W); Places().buildings(W);
    for (const b of W.buildings) if (b.z < -3300 && hyp(b.x + 424, b.z + 3420) < 260) b.kind = 4; // the EKA plant: factory sheds
    // Buildings under a flyover must stay below its beams.
    W.buildings = W.buildings.filter(b => { b.cap = 1e9; const m = b.p.length, pts = [[b.x, b.z]]; for (let k = 0; k < m; k += 2) { const ax = b.p[k], az = b.p[k + 1], bx = b.p[(k + 2) % m], bz = b.p[(k + 3) % m], n = Math.max(1, Math.ceil(hyp(bx - ax, bz - az) / 3)); for (let i = 0; i < n; i++) pts.push([lerp(ax, bx, i / n), lerp(az, bz, i / n)]); } for (const [x, z] of pts) { const l = land(x, z); W.near(x, z, 1.5, (gap, y) => { if (y > l + 1.5) b.cap = Math.min(b.cap, y - 1.9); return false; }); } return b.cap > 1e8 || b.cap - land(b.x, b.z) > 5; });
    const bh = new Hash(40); for (const b of W.buildings) bh.add(...b.box, b); W.buildingsAt = (x, z) => bh.at(x, z);
    W.inBuilding = (x, z, m = 0) => { for (const [dx, dz] of m ? [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]] : [[0, 0]]) for (const b of bh.at(x + dx, z + dz)) if (inPoly(b.p, x + dx, z + dz)) return b; return null; };

    // ---------- collisions ----------
    const solid = new Hash(12), addSolid = (ax, az, bx, bz, y0, y1) => solid.add(Math.min(ax, bx) - 1.5, Math.min(az, bz) - 1.5, Math.max(ax, bx) + 1.5, Math.max(az, bz) + 1.5, { ax, az, bx, bz, y0, y1 });
    W.addSolid = addSolid;
    for (const b of W.buildings) { b.y0 = 1e9; b.y1 = -1e9; for (let k = 0; k < b.p.length; k += 2) { const y = land(b.p[k], b.p[k + 1]); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } if (W.edge(b.x, b.z) - b.r > 40) continue; for (let k = 0; k < b.p.length; k += 2) { const n = (k + 2) % b.p.length; addSolid(b.p[k], b.p[k + 1], b.p[n], b.p[n + 1], b.y0 - 1, b.y1 + 6); } }
    W.solidsAt = (x, z) => solid.at(x, z);

    // ---------- traffic lights (places from OpenStreetMap, most of them checked in Street View, Feb 2026) ----------
    // Every junction runs its own cycle. Approach: road, driving direction (1 or -1), phase. The stop line is found by walking back from the junction until the road is clear.
    const JN = [
      { name: "Kuruli, MIDC road", at: [802, -2147], ph: [["NH 60", 34], ["MIDC road", 20]], on: [[106751327, 1, 0], [211598955, 1, 0], [1117786901, 1, 1]] },
      { name: "Kuruli, petrol pump", at: null, link: 1247522245, ph: [["NH 60", 40], ["Turning traffic", 10]], on: [[106751327, 1, 0], [211598955, 1, 0]] },
      { name: "Kuruli village", at: null, link: 1434020920, ph: [["NH 60", 36], ["Village road", 14]], on: [[106751327, 1, 0], [211598955, 1, 0], [1184411442, 0, 1]] },
      { name: "Kuruli, Nighoje road", at: null, link: 1434020921, ph: [["NH 60", 36], ["Side road", 14]], on: [[106751327, 1, 0], [211598955, 1, 0], [219764570, 0, 1]] },
      { name: "Chimbali", at: null, link: 1361371344, ph: [["NH 60", 40], ["Turning traffic", 10]], on: [[1225857622, 1, 0], [211598955, 1, 0]] },
      { name: "Moshi", at: null, link: 1434020923, ph: [["NH 60", 36], ["Moshi village road", 16]], on: [[1030328548, 1, 0], [1030328547, 1, 0], [1285454836, 0, 1], [1459249846, 0, 1]] },
      { name: "Bharat Mata Chowk", at: null, meet: [1207433402, 97699164], ph: [["NH 60", 34], ["Dehu-Alandi Road", 24]], on: [[97699164, 1, 0], [211598956, 1, 0], [858552128, 0, 1], [1207433402, 0, 1], [1370248969, 0, 1], [1370248971, 0, 1]] },
      // on the way to Akurdi
      { name: "H.H.B. Chowk", at: [106, 5290], ph: [["NH 60", 32], ["Jadhavwadi Road", 22]], on: [[97699164, 1, 0], [211598956, 1, 0], [97699177, 1, 1]] },
      { name: "Moshi High Street, Spine Road", at: [-2163, 5501], ph: [["Moshi High Street", 28], ["Spine Road", 26]], on: [[1207684172, 1, 0], [858782816, 1, 0], [280739092, 1, 1], [858781685, 1, 0]] },
      { name: "Purnanagar", at: [-4187, 4949], ph: [["Spine Road", 40], ["Purnanagar", 16]], on: [[616283527, 1, 0], [1313447894, 1, 0], [1153960807, 1, 1]] },
      { name: "Krishnanagar Chowk", at: [-5425, 4668], ph: [["Spine Road", 30], ["Chikhali-Akurdi Road", 26]], on: [[236168417, 1, 0], [1359242947, 1, 0], [859535846, 1, 1], [1271648665, 1, 1]] },
      { name: "Kasturi Market", at: [-5521, 5015], ph: [["Chikhali-Akurdi Road", 34], ["Kasturi Market", 16]], on: [[859535844, 1, 0], [859535846, 1, 0], [236237528, 0, 1]] },
      { name: "Thermax Chowk", at: [-5700, 5366], ph: [["Chikhali-Akurdi Road", 26], ["Nigdi-Bhosari Road", 28]], on: [[859535844, 1, 0], [106621383, 1, 0], [191165916, 1, 0], [233840274, 1, 1], [1433308005, 1, 1]] },
      { name: "Akurdi Chowk", at: [-6545, 6550], ph: [["R D Aga Marg", 28], ["Nigdi-Pimpri", 28]], on: [[615881311, 1, 0], [615881312, 1, 0], [233840280, 1, 0], [236559632, 1, 0], [240145857, 1, 1], [813491255, 1, 1]] },
      { name: "Dehu-Alandi Road signal", at: [-455, 3320], ph: [["Dehu-Alandi Road", 34], ["Side roads", 16]], on: [[1207433402, 1, 0], [858552128, 1, 0], [1271444031, 0, 1], [1516080734, 0, 1]] }];
    const AMBER = 3, ALLRED = 2, phases = [], mid = r => { const m = r.len / 2, i = Math.max(1, r.pts.findIndex(p => p.s >= m)), a = r.pts[i - 1], b = r.pts[i], t = (m - a.s) / ((b.s - a.s) || 1); return [lerp(a.x, b.x, t), lerp(a.z, b.z, t)]; };
    const posOn = (r, s) => { const i = clamp(r.pts.findIndex(p => p.s >= s), 1, r.pts.length - 1), a = r.pts[i - 1], b = r.pts[i], t = clamp((s - a.s) / ((b.s - a.s) || 1), 0, 1); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), a: Math.atan2(b.z - a.z, b.x - a.x) }; };
    W.signals = { junctions: JN, phases, approaches: [], state(ph, t) { const P = phases[ph], J = P.j; t = ((t + J.shift) % J.cycle + J.cycle) % J.cycle; let s = 0; for (const [i, q] of J.ph.entries()) { const g = q[1]; if (i === P.k) { if (t < s) return ["red", s - t]; if (t < s + g) return ["green", s + g - t]; if (t < s + g + AMBER) return ["amber", s + g + AMBER - t]; return ["red", s + J.cycle - t]; } s += g + AMBER + ALLRED; } } };
    JN.forEach((J, ji) => { J.cycle = J.ph.reduce((q, p) => q + p[1] + AMBER + ALLRED, 0); J.shift = ji * 13; J.base = phases.length; J.ph.forEach((p, k) => phases.push({ j: J, k, name: p[0] }));
      if (J.link && W.byId.get(J.link)) J.at = mid(W.byId.get(J.link)); if (J.meet) { const r = W.byId.get(97699164), o = W.byId.get(1207433402); let bd = 1e9; if (r && o) for (const p of r.pts) for (const q of o.pts) { const d = hyp(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; J.at = [p.x, p.z]; } } } if (!J.at) return;
      for (const [id, dir, k] of J.on) { const r = W.byId.get(id); if (!r) continue; let near = 0, bd = 1e9; for (let s = 0; s <= r.len; s += 1) { const p = posOn(r, s), d = hyp(p.x - J.at[0], p.z - J.at[1]); if (d < bd) { bd = d; near = s; } } if (bd > 45) continue;
        for (const dr of dir ? [dir] : r.one ? [1] : [1, -1]) { let s = clamp(near, 4, r.len - 4), ok = false; for (let n = 0; n < 70; n++, s -= dr) { if (s < 3 || s > r.len - 3) break; const p = posOn(r, s), q = right(p.a), busy = [-.9, 0, .9].some(o => { const x = p.x + q[0] * r.hw * o, z = p.z + q[1] * r.hw * o; for (const g of segs.at(x, z)) { if (g.r === r || g.r.rank < 3 || Math.abs(Math.cos(Math.atan2(g.q.z - g.p.z, g.q.x - g.p.x) - p.a)) > .9 && g.r.main === r.main) continue; const o2 = on(g, x, z, 2, 0); if (o2 && Math.abs(o2.y - p.y) < 1.3) return true; } return false; }); if (!busy && n > 3) { ok = true; break; } }
          if (!ok) continue; const stop = clamp(s - dr * 6, 2, r.len - 2); if (dr > 0 ? stop < 12 : stop > r.len - 12) { if (r.len < 25) continue; } const p = posOn(r, stop); W.signals.approaches.push({ r, s: stop, dir: dr, ph: J.base + k, j: J, x: p.x, z: p.z, y: p.y, a: p.a + (dr > 0 ? 0 : Math.PI) }); } } });

    // ---------- driving graph (respects one-way streets) ----------
    const G = W.graph = new Map(), link = (a, b, r, i, j) => { if (!G.has(a)) G.set(a, []); G.get(a).push({ to: b, r, i, j, cost: Math.abs(r.pts[j].s - r.pts[i].s) / SPEED[r.rank] }); if (!G.has(b)) G.set(b, []); };
    for (const r of W.roads) if (r.rank > 0) for (let k = 1; k < r.nodes.length; k++) { const [a, i] = r.nodes[k - 1], [b, j] = r.nodes[k]; link(a, b, r, i, j); if (!r.one) link(b, a, r, j, i); }
    W.route = (from, to) => { // quickest legal route between two map nodes
      const best = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
      while (open.size) { let c, m = 1e9; for (const n of open) if (best.get(n) < m) { m = best.get(n); c = n; } if (c === to) break; open.delete(c); for (const e of G.get(c) || []) { const d = m + e.cost; if (d < (best.get(e.to) ?? 1e9)) { best.set(e.to, d); prev.set(e.to, [c, e]); open.add(e.to); } } }
      if (!prev.has(to)) return null; const out = []; for (let n = to; n !== from;) { const [p, e] = prev.get(n); out.unshift(e); n = p; } return out; };
    // On the way to Akurdi the median opens wherever the route turns across it.
    { const pts = new Hash(6); for (const p of W.path.flat()) pts.add(p.x - 1.7, p.z - 1.7, p.x + 1.7, p.z + 1.7, p);
      const hit = p => { const n = Math.ceil(p.w); for (let i = 0; i <= n; i++) { const x = lerp(p.a[0], p.b[0], i / n), z = lerp(p.a[2], p.b[2], i / n); if (pts.at(x, z).some(q => hyp(q.x - x, q.z - z) < 1.7)) return true; } return false; };
      W.walls = W.walls.flatMap(m => { if (!fresh(m.p[0][0], m.p[0][2])) return [m]; const out = []; let cur = []; const end = () => { if (cur.length > 2) out.push({ ...m, p: cur }); cur = []; }; for (const p of m.p) pts.at(p[0], p[2]).some(q => hyp(q.x - p[0], q.z - p[2]) < (m.edge ? (m.side < 0 ? 2 : 1.45) : q.tight ? 2.6 : 1.55) && Math.abs(q.y - p[1]) < 1.5) ? end() : cur.push(p); end(); return out; });
      { // two wall ends a step apart above the same drop are joined
        const E = W.walls.filter(w => w.side > 0 && w.type === "para" && fresh(w.p[0][0], w.p[0][2])), add = []; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) if (E[i].edge || E[j].edge) for (const a of [E[i].p[0], E[i].p.at(-1)]) for (const b of [E[j].p[0], E[j].p.at(-1)]) { const d = hyp(a[0] - b[0], a[2] - b[2]); if (d < .3 || d > 6 || Math.abs(a[1] - b[1]) > .4) continue; let ok = true; for (let t = 0; t <= 1.001; t += .1) { const x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t); if (pts.at(x, z).some(q => hyp(q.x - x, q.z - z) < 1.6 && Math.abs(q.y - a[1]) < 1.5) || W.near(x, z, -.45, (g, y, o) => Math.abs(y - a[1]) < 1 && (g < -1.6 || !(o.id >= 90010 && o.id < 90100)))) ok = false; } if (ok) { const h = Math.atan2(b[2] - a[2], b[0] - a[0]); add.push({ type: "para", side: E[i].side, road: E[i].road, edge: true, p: [[a[0], a[1], a[2], h], [b[0], b[1], b[2], h]] }); } }
        W.walls.push(...add); W.joined = add.length; }
      const c0 = W.find(W.BO, 0), noseAt = [W.SC, W.NC].flatMap(c => { const s = W.sAt(c, c0.x, c0.z); return Array.from({ length: 41 }, (_, i) => W.find(c, s - 40 + i * 2)); }); // the divider of the branch starts clear of both carriageways of the highway
      W.medians = W.medians.flatMap(m => { if (m.p[0].a[2] < 3500 && !m.r.branch) return [m]; const out = []; let cur = []; for (const p of m.p) if (hit(p) || m.r.branch && noseAt.some(n => hyp((p.a[0] + p.b[0]) / 2 - n.x, (p.a[2] + p.b[2]) / 2 - n.z) < 11)) { if (cur.length > 2) out.push({ ...m, p: cur }); cur = []; } else cur.push(p); if (cur.length > 2) out.push({ ...m, p: cur }); return out; }); }
    for (const m of W.medians) for (let i = 1; i < m.p.length; i++) { const p = m.p[i - 1], q = m.p[i], first = i === 1, last = i === m.p.length - 1; for (const k of ["a", "b"]) { const P = p[k], Q2 = q[k], c = k === "a" ? p.b : p.a, d = k === "a" ? q.b : q.a, IN = .1; const s = (v, o, w) => [v[0] + (o[0] - v[0]) * Math.min(.45, IN / w), v[2] + (o[2] - v[2]) * Math.min(.45, IN / w)], e = s(P, c, p.w), f = s(Q2, d, q.w); addSolid(...e, ...f, P[1] - .4, P[1] + 1); if (k === "a" && first) addSolid(...e, ...s(p.b, p.a, p.w), P[1] - .4, P[1] + 1); if (k === "a" && last) addSolid(...f, ...s(q.b, q.a, q.w), P[1] - .4, P[1] + 1); } }
    for (const w of W.walls) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; addSolid(a[0], a[2], b[0], b[2], Math.min(a[1], b[1]) - 0.4, Math.max(a[1], b[1]) + 1); }
    W.layWalks(); return W;
  }
  // ---------- a grid for whoever moves ----------
  // Only the squares next to a point are looked at, so a crowd of a hundred costs no more per head than a crowd of ten.
  class SpatialHash {
    constructor(cell = 8) { this.cell = cell; this.map = new Map(); this.used = []; }
    clear() { for (const l of this.used) l.length = 0; this.used.length = 0; if (this.map.size > 4000) this.map.clear(); }
    insert(e) { const q = Math.floor(e.x / this.cell) * 65536 + Math.floor(e.z / this.cell); let l = this.map.get(q); if (!l) this.map.set(q, l = []); if (!l.length) this.used.push(l); l.push(e); }
    // everybody within r metres of x, z, written into `out` (used again each time, so nothing is thrown away)
    near(x, z, r, out) {
      out.length = 0; const s = this.cell, i1 = Math.floor((x + r) / s), k1 = Math.floor((z + r) / s);
      for (let i = Math.floor((x - r) / s); i <= i1; i++) for (let k = Math.floor((z - r) / s); k <= k1; k++) { const l = this.map.get(i * 65536 + k); if (l) for (let n = 0; n < l.length; n++) { const e = l[n], dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz < r * r) out.push(e); } }
      return out; }
  }

  // ---------- the clock of the world ----------
  // One real minute is one hour in the game unless told otherwise. Whoever cares subscribes:
  //   clock.on("lights", on => ...)   street lamps, windows and headlights: on at 18:30, off at 06:00
  //   clock.on("part", name => ...)   Midnight, Dawn, Sunrise, Morning, Noon, Golden hour, Dusk, Night
  // A new subscriber is told the present state at once.
  const PARTS = [[0, "Midnight"], [4.5, "Dawn"], [6, "Sunrise"], [7.5, "Morning"], [11, "Noon"], [14, "Afternoon"], [16.5, "Golden hour"], [18.5, "Dusk"], [20, "Night"], [23, "Midnight"]], DUSK = 18.5, DAWN = 6;
  class Clock {
    constructor({ hour = 15.2, minutesPerHour = 1, running = true } = {}) { this.hour = hour; this.minutesPerHour = minutesPerHour; this.running = running; this.ears = {}; this.state = { lights: this.lights, part: this.part }; }
    get lights() { return this.hour >= DUSK || this.hour < DAWN; }
    get part() { let n = PARTS[0][1]; for (const [h, p] of PARTS) if (this.hour >= h) n = p; return n; }
    get text() { const m = Math.floor(this.hour * 60 + 1e-6) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
    on(name, f) { (this.ears[name] ||= new Set()).add(f); if (name in this.state) f(this.state[name], this); return () => this.ears[name].delete(f); }
    tick(dt) { if (this.running && dt > 0) this.set(this.hour + dt / 60 / this.minutesPerHour); }
    set(h) { this.hour = (h % 24 + 24) % 24; for (const n of ["lights", "part"]) if (this.state[n] !== this[n]) { this.state[n] = this[n]; for (const f of this.ears[n] || []) f(this.state[n], this); } }
    next() { const h = this.hour >= PARTS[PARTS.length - 1][0] ? 0 : this.hour, l = PARTS.slice(0, -1); this.set((l.find(p => p[0] > h + .01) || l[0])[0] + .02); return this.part; } // on to the next part of the day
  }

  const api = { build, right, wrap, clamp, lerp, inPoly, Hash, SpatialHash, Clock };
  if (typeof module !== "undefined") module.exports = api; else root.World = api;
})(typeof window !== "undefined" ? window : globalThis);
