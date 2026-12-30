// ANIMALS: two still shapes for far-off squares (a zebu cow and a camel), and how all the living animals behave.
(function (root) {
  "use strict";
  const hyp = Math.hypot;
  // l: [from x, y, z, thickness, to x, y, z, thickness, colour]. Parts with z > 0 are mirrored to the other side.
  const skin = (T, l, s, blend) => {
    const lo = [1e9, -.02, -1e9], hi = [-1e9, -1e9, 0]; for (const p of l) for (const o of [0, 4]) { lo[0] = Math.min(lo[0], p[o] - p[o + 3]); hi[0] = Math.max(hi[0], p[o] + p[o + 3]); hi[1] = Math.max(hi[1], p[o + 1] + p[o + 3]); hi[2] = Math.max(hi[2], p[o + 2] + p[o + 3]); } lo[2] = -hi[2];
    const O = lo.map(v => v - s * 2), N = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 5), at = (i, j, k) => (k * N[1] + j) * N[0] + i, D = new Float32Array(N[0] * N[1] * N[2]);
    const one = (p, x, y, z) => { const dx = p[4] - p[0], dy = p[5] - p[1], dz = p[6] - p[2], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy + (z - p[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return hyp(x - p[0] - dx * t, y - p[1] - dy * t, z - p[2] - dz * t) - p[3] - (p[7] - p[3]) * t; };
    const f = (x, y, z) => { z = Math.abs(z); let d = 9; for (const p of l) { const e = one(p, x, y, z), k = Math.min(blend, Math.max(p[3], p[7]) * .9), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25; } return d; };
    for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) D[at(i, j, k)] = f(O[0] + i * s, O[1] + j * s, O[2] + k * s);
    const id = new Int32Array(D.length).fill(-1), P = [], C = [], Q = [], I = [], col = l.map(p => p[8]);
    for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { let n = 0, X = 0, Y = 0, Z = 0; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const c = a | b, u = D[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], v = D[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (u < 0 === v < 0) continue; const t = u / (u - v); X += (a & 1) + (b === 1 ? t : 0); Y += (a >> 1 & 1) + (b === 2 ? t : 0); Z += (a >> 2) + (b === 4 ? t : 0); n++; } if (!n) continue;
      const x = O[0] + (i + X / n) * s, y = O[1] + (j + Y / n) * s, z = O[2] + (k + Z / n) * s, e = s * .5, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], m = hyp(...g) || 1; id[at(i, j, k)] = P.length / 3; P.push(x, y, z); Q.push(g[0] / m, g[1] / m, g[2] / m); let b = 0, bd = 9; l.forEach((p, q) => { const d = one(p, x, y, Math.abs(z)); if (d < bd) { bd = d; b = q; } }); const c = col[b], w = .8 + .2 * Math.min(1, y / .5) - .18 * Math.max(0, -g[1] / m); C.push(c[0] * w, c[1] * w, c[2] * w); }
    for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const a = D[at(i, j, k)] < 0; for (const [u, v, w, p, q] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [0, 0, 1], [1, 0, 0]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]]) { if (a === D[at(i + u, j + v, k + w)] < 0) continue; const V = (m, n) => id[at(i - m * p[0] - n * q[0], j - m * p[1] - n * q[1], k - m * p[2] - n * q[2])], A = V(0, 0), B = V(1, 0), E = V(1, 1), F = V(0, 1); a ? I.push(A, B, E, A, E, F) : I.push(A, E, B, A, F, E); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(Q, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g; };
  const W = [1, 1, 1], D = [.72, .68, .64], K = [.13, .11, .1], H = [.42, .38, .33];
  root.animals = T => ({
    cow: skin(T, [[-.6, 1.0, 0, .27, 0, .95, 0, .33, W], [0, .95, 0, .33, .42, 1.0, 0, .3, W], [-.66, 1.08, .1, .17, -.5, 1.05, .1, .17, W], [.36, 1.27, 0, .13, .46, 1.33, 0, .1, W], [.5, 1.05, 0, .21, .9, 1.14, 0, .13, W], [.55, .8, 0, .06, .86, .94, 0, .05, D], [.96, 1.2, 0, .125, 1.24, .94, 0, .08, W], [1.24, .94, 0, .08, 1.3, .88, 0, .07, K], [.93, 1.24, .1, .035, .86, 1.17, .3, .04, D], [.97, 1.3, .07, .032, .93, 1.52, .16, .026, H],
      [.4, .85, .16, .11, .4, .46, .15, .06, W], [.4, .46, .15, .06, .4, .1, .15, .048, D], [.4, .06, .15, .055, .42, .03, .15, .058, K], [-.6, .92, .16, .16, -.7, .5, .16, .065, W], [-.7, .5, .16, .065, -.64, .1, .16, .048, D], [-.64, .06, .16, .055, -.62, .03, .16, .058, K], [-.87, 1.12, 0, .035, -.95, .62, 0, .026, W], [-.95, .6, 0, .04, -.95, .42, 0, .03, K]], .046, .16),
    camel: skin(T, [[-.62, 1.42, 0, .3, .05, 1.4, 0, .37, W], [.05, 1.4, 0, .37, .55, 1.4, 0, .31, W], [-.12, 1.68, 0, .26, -.12, 1.98, 0, .12, D], [.68, 1.38, 0, .21, 1.05, 1.2, 0, .14, W], [1.05, 1.2, 0, .14, 1.36, 1.55, 0, .1, W], [1.36, 1.55, 0, .1, 1.42, 1.98, 0, .09, W], [1.42, 2.06, 0, .11, 1.78, 1.94, 0, .075, W], [1.78, 1.94, 0, .075, 1.84, 1.9, 0, .06, D], [1.38, 2.12, .07, .03, 1.32, 2.2, .1, .028, D],
      [.5, 1.2, .17, .12, .5, .72, .16, .07, W], [.5, .72, .16, .075, .5, .14, .16, .05, D], [.52, .06, .16, .075, .56, .04, .16, .075, H], [-.68, 1.3, .17, .16, -.78, .76, .17, .07, W], [-.78, .76, .17, .07, -.72, .14, .17, .05, D], [-.7, .06, .17, .075, -.66, .04, .17, .075, H], [-.92, 1.42, 0, .035, -1, .95, 0, .035, H]], .055, .2) });

  // ---------- how the living ones behave (their shapes are in life/*.js, their crowd in life.js) ----------
  // mass in kg; pace: walking speed; run: speed when they flee; r: room they take; nose: how far the head sticks out; solid: half length and width
  const KIND = {
    cow: { mass: 400, pace: .7, run: 2.6, r: .72, nose: 1.25, solid: [.85, .42], calm: 1, big: true }, camel: { mass: 400, pace: 1.15, run: 2.6, r: .75, nose: 1.45, solid: [1.05, .5], big: true },
    dog: { mass: 22, pace: 1.3, run: 5, r: .27, nose: .58 }, goat: { mass: 35, pace: .8, run: 3.6, r: .28, nose: .62 }, cat: { mass: 15, pace: .7, run: 3.6, r: .14, nose: 0 }, pigeon: { mass: 1, pace: .25, run: 9, r: .1, nose: 0 } };
  const R = Math.random, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // A pigeon picks about, and flies up when a car or a horn comes near. at: { car, dist, dx, dz, horn, blocked }
  const pigeon = (e, dt, at) => { const u = Math.abs(at.car.u);
    if (!e.up && at.dist < 5.5 + u * .7 && (u > 1.2 || at.horn)) { e.up = .01; e.a = Math.atan2(at.dz, at.dx) + (R() - .5) * 1.4; e.rise = 2 + R() * 1.6; }
    if (e.up) { e.up += dt; e.v = Math.min(KIND.pigeon.run, e.v + dt * 9); e.y += e.rise * dt * Math.min(1, e.up * 2.5); e.x += Math.cos(e.a) * e.v * dt; e.z += Math.sin(e.a) * e.v * dt; e.a += Math.sin(e.n + e.up) * dt * .5; if (e.up > 14) e.gone = true; return; }
    if ((e.rest -= dt) < 0) { e.rest = .6 + R() * 2.6; e.want = R() < .5 ? e.pace : 0; e.to = hyp(e.x - e.home[0], e.z - e.home[1]) > 2.5 ? Math.atan2(e.home[1] - e.z, e.home[0] - e.x) : R() * 6.28; }
    e.v = e.want; e.a += clamp(wrap((e.to || 0) - e.a), -4 * dt, 4 * dt); if (e.v) { const x = e.x + Math.cos(e.a) * e.v * dt, z = e.z + Math.sin(e.a) * e.v * dt; if (!at.blocked(x, z, e.y)) { e.x = x; e.z = z; } } };
  // The head must not go into a wall or a post: the animal stops and turns to the open side; a led one falls in behind. Returns true when it did.
  const nose = (e, was, dt, blocked) => { const len = KIND[e.sort].nose * e.size, hit = a => blocked(e.x + Math.cos(a) * len, e.z + Math.sin(a) * len, e.y); if (!hit(e.a)) { if (e.nosed && R() < dt) e.nosed = 0; return false; }
    if (!e.nosed || !hit(was)) { const l = hit(was + .5), r = hit(was - .5); e.nosed = l === r ? e.nosed || (R() < .5 ? 1 : -1) : l ? -1 : 1; } e.a = hit(was) ? was + e.nosed * 2.6 * dt : was; e.v = 0; e.tuck = 3; e.stay = 0; return true; };
  // What an animal does with its body: the name of a movement in its model
  const clip = (e, has) => e.up ? "fly" : e.v > .12 || e.spin > 1.2 ? e.v > 2.3 && has.run ? "run" : "walk" : KIND[e.sort].big || e.sort === "goat" ? has.eat && e.n & 1 ? "eat" : "idle" : (e.sort === "dog" || e.sort === "cat") && e.stay > 5 && (has.sit || has.lie) ? has.sit ? "sit" : "lie" : e.sort === "pigeon" && has.eat ? "eat" : "idle";
  root.Fauna = { KIND, pigeon, nose, clip };
})(window);
