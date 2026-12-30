// SQUARES: only the part of the map around the car exists. The map is cut into squares; each one is built in small steps when the car comes
// near, and taken off the graphics card and out of memory again when it is far behind.
//   within `near` metres   the full square
//   within `far` metres    a light copy, without small parts
//   beyond                 nothing (land and hills are drawn by the map itself)
// Squares in the direction of travel are built first. What lies behind the camera is not drawn, but it stays: the driver may turn round at any moment.
// Squares.make({ T, scene, size, cells, build, tend }): cells: list of { i, k, ... }; build(cell, light): a generator that returns { g: group, ... };
// tend(home): sets the detail inside a finished square, called when it appears.
(function (root) {
  "use strict";
  const { hypot: hyp, max, min } = Math, STAY = 140, AHEAD = 5; // metres a square is kept beyond its distance; seconds to look ahead
  const make = ({ T, scene, size, cells, build, tend }) => {
    let R1 = 600, R2 = 2600, px = 1e9, pz = 1e9, vx = 0, vz = 0, at = 0, lx = 1e9, lz = 1e9, todo = [], job = null, ready = [], warmed = null, hurry = 0; const stat = { near: 0, far: 0, worst: 0, built: 0, dropped: 0, get waiting() { return todo.length + (job ? 1 : 0) + ready.length; } };
    const dist = (c, x, z) => hyp(max(c.i * size - x, 0, x - c.i * size - size), max(c.k * size - z, 0, z - c.k * size - size));
    const free = h => { h.g.removeFromParent(); const seen = new Set(); h.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); /* its shape is shared with other squares */ else if (o.geometry && !o.geometry.userData.shared && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } }); stat.dropped++; };
    const drop = (c, k) => { if (!c[k]) return; free(c[k]); c[k] = null; stat[k]--; }, see = c => { if (c.far) c.far.g.visible = !c.near; };
    const wanted = (c, k) => k === "near" ? c.d < R1 + STAY : c.d < R2 + STAY * 2;
    const show = ({ c, k, home }) => { if (c[k] || !wanted(c, k)) { free(home); return; } c[k] = home; stat[k]++; stat.built++; tend(home); scene.add(home.g); see(c); };
    const plan = (x, z) => { const s = hyp(vx, vz), t = s > 2 ? min(AHEAD, 260 / s) : 0, ax = x + vx * t, az = z + vz * t; todo = [];
      for (const c of cells) { const d = c.d = dist(c, x, z), e = min(d, dist(c, ax, az)); if (c.near && d > R1 + STAY && c.far) drop(c, "near"); if (c.far && d > R2 + STAY * 2) drop(c, "far"); see(c);
        const busy = k => job && job.c === c && job.k === k || ready.some(f => f.c === c && f.k === k); if (!c.near && e < R1 && !busy("near")) todo.push([e, c, "near"]); if (!c.far && e < R2 && !busy("far")) todo.push([e < R1 ? e + R1 : e, c, "far"]); }
      todo.sort((a, b) => b[0] - a[0]); };
    // A finished square goes to the graphics card in portions, a few each picture, before it is shown: sent at once it would hold up the picture.
    const warm = renderer => { if (!warmed) warmed = { s: new T.Scene(), c: new T.Camera(), m: new T.MeshBasicMaterial(), rt: new T.WebGLRenderTarget(1, 1) }; if (!ready.length) return; let left = performance.now() < hurry ? 60000 : 16000; const { s } = warmed, done = [];
      while (left > 0 && ready.length) { const { list } = ready[0]; if (!list.length) { done.push(ready.shift()); continue; } const g = list.pop(), o = new T.Mesh(g, warmed.m); o.frustumCulled = false; s.add(o); left -= g.attributes.position.count + 1500; }
      if (s.children.length) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(warmed.rt); renderer.render(s, warmed.c); renderer.setRenderTarget(was); s.clear(); } done.forEach(show); };
    // One small step of the next square. True once that square is finished; false if there is nothing to do.
    const step = () => { if (!job) { const w = todo.pop(); if (!w) return false; job = { c: w[1], k: w[2], run: build(w[1], w[2] === "far") }; } const o = job.run.next(); if (!o.done) return null; const { c, k } = job, home = o.value, list = []; job = null; home.g.traverse(q => { if (q.isMesh && !q.isInstancedMesh && !q.geometry.userData.shared) list.push(q.geometry); }); ready.push({ c, k, home, list }); return true; };
    const work = time => { const t0 = performance.now(); while (ready.length < 4 && performance.now() - t0 < time) if (step() === false) break; stat.worst = max(stat.worst, performance.now() - t0); };
    // Everything within r metres, now: behind the loading screen, or after a jump to another place
    const finish = r => { while (job || todo.length && todo[todo.length - 1][0] < r) if (step() === false) break; ready.splice(0).forEach(show); };
    const update = (x, z) => { const now = performance.now(), dt = (now - at) / 1000, moved = hyp(x - px, z - pz), jump = moved > 60; at = now; if (jump) vx = vz = 0; else if (dt > .004 && dt < .5) { const k = min(1, dt * 2.5); vx += ((x - px) / dt - vx) * k; vz += ((z - pz) / dt - vz) * k; } px = x; pz = z;
      if (hyp(x - lx, z - lz) > 18) { lx = x; lz = z; plan(x, z); } if (jump) { finish(300); hurry = now + 4000; } else work(now < hurry ? 8 : 2.5); };
    return { update, warm, finish, build, stat, cells, homes: () => { const l = []; for (const c of cells) { if (c.near) l.push(c.near); if (c.far) l.push(c.far); } return l; }, set(near, far) { R1 = near; R2 = far; lx = 1e9; } }; };
  root.Squares = { make };
})(window);
