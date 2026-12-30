// GRASS for both maps: real blades instead of pictures of grass, planted in square beds around the car.
//   each bed is one InstancedMesh with a bounding box, so beds outside the camera's view (or behind houses) are not drawn at all
//   near      22 blades to a tuft, bent, moving in the wind
//   further   12, then 7 wider blades to a tuft, and fewer tufts: each has a rank, and those with a high rank shrink away first
//   the edge  the tufts grow out of the ground, so nothing pops up
// Grass.field({ T, scene, spot }): spot(x, z, h, out) says whether a tuft stands there; it fills out = [y, width, height, red, green, blue].
(function (root) {
  "use strict";
  const STEP = .8, N = 28, SQ = STEP * N, KEEP = .4, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  // One tuft inside a circle of half a metre, one metre high; `parts`: 2 for a bent blade, 1 for a plain one
  const tuft = (T, blades, parts, wide, seed) => { const P = [], C = [], D = [], I = [], r = root.Tex.rng(seed), v = (x, y, z, c, nx, nz) => { P.push(x, y, z); C.push(c, c, c * .94); const l = Math.hypot(nx, 1, nz); D.push(nx / l, 1 / l, nz / l); return P.length / 3 - 1; };
    for (let i = 0; i < blades; i++) { const a = i * 2.39996 + r(), q = Math.sqrt((i + .5) / blades) * .5, x = Math.cos(a) * q, z = Math.sin(a) * q, t = r() * 6.283, h = .5 + r() * .5, w = wide * (.7 + r() * .6), ux = Math.cos(t) * w, uz = Math.sin(t) * w, lean = .12 + r() * .3, dx = -Math.sin(t) * lean, dz = Math.cos(t) * lean, k = .85 + r() * .3, n = [dx * .9, dz * .9];
      const p = v(x - ux, 0, z - uz, .42 * k, ...n), s = v(x + ux, 0, z + uz, .42 * k, ...n); let e = p, f = s; if (parts > 1) { e = v(x + dx * .32 - ux * .72, h * .56, z + dz * .32 - uz * .72, .88 * k, ...n); f = v(x + dx * .32 + ux * .72, h * .56, z + dz * .32 + uz * .72, .88 * k, ...n); I.push(p, s, f, p, f, e); } I.push(e, f, v(x + dx, h, z + dz, 1.3 * k, ...n)); }
    return { P: new T.Float32BufferAttribute(P, 3), C: new T.Float32BufferAttribute(C, 3), D: new T.Float32BufferAttribute(D, 3), I: new T.Uint16BufferAttribute(I, 1), n: I.length / 3 }; };
  const material = (T, R) => { const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .9, envMapIntensity: .7 }); m.name = "grass"; m.onBeforeCompile = s => { s.uniforms.gR = R;
      s.vertexShader = "uniform float gTime, gR; attribute float rank;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
{ vec2 ip = instanceMatrix[ 3 ].xz; float gd = distance( ip, cameraPosition.xz ) / gR, up = position.y * position.y; float keep = mix( 1., ${KEEP.toFixed(2)}, smoothstep( .22, .7, gd ) ), s = clamp( ( keep - rank ) * 9. + 1., 0., 1. ) * ( 1. - smoothstep( .68, .98, gd ) );
transformed.y *= s; transformed.xz *= s * ( 1. + .8 * gd ); transformed.xz += up * s * ( .16 * sin( gTime * 1.7 + ip.x * .31 + ip.y * .22 ) + .05 * sin( gTime * 4.3 + ip.y * 1.7 + position.x * 9. ) ) * vec2( .9, .4 ); }`);
      s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;"); }; return m; };

  const field = ({ T, scene, spot }) => {
    const R = { value: 80 }, mat = material(T, R), group = new T.Group(), kinds = [tuft(T, 22, 2, .024, 5), tuft(T, 12, 1, .05, 6), tuft(T, 7, 1, .1, 7)], beds = new Map(), out = [0, 0, 0, 0, 0, 0], o = new T.Object3D(); group.name = "grass";  scene.add(group);
    // a warm-up shape, so that the shader is compiled behind the loading screen
    const mesh = (n, m, c, k) => { const q = new T.InstancedMesh(undefined, mat, 0); q.instanceMatrix = new T.InstancedBufferAttribute(m, 16); q.instanceColor = new T.InstancedBufferAttribute(c, 3); q.count = n; q.name = "grass"; q.receiveShadow = true; q.castShadow = false; q.layers.set(0); const rank = new T.InstancedBufferAttribute(k, 1); q.shapes = kinds.map(s => { const g = new T.BufferGeometry(); g.setAttribute("position", s.P); g.setAttribute("normal", s.D); g.setAttribute("color", s.C); g.setAttribute("rank", rank); g.setIndex(s.I); return g; }); q.geometry = q.shapes[0]; return q; };
    // Works a bed out line by line, so that it can be spread over several pictures.
    function* plant(b) { const L = []; let lo = 1e9, hi = -1e9;
      for (let i = b.i * N; i < b.i * N + N; i++) { for (let k = b.k * N; k < b.k * N + N; k++) { const h = hash(i, k), x = (i + hash(k, i)) * STEP, z = (k + h) * STEP; if (!spot(x, z, hash(k + 7, i + 3), out)) continue; L.push([hash(i + 5, k + 11), x, z, h * 40, ...out]); lo = Math.min(lo, out[0]); hi = Math.max(hi, out[0] + out[2]); } yield; }
      const n = L.length; if (!n) return; L.sort((p, q) => p[0] - q[0]); const m = new Float32Array(n * 16), c = new Float32Array(n * 3), rank = new Float32Array(n); L.forEach((t, j) => { o.position.set(t[1], t[4], t[2]); o.rotation.y = t[3]; o.scale.set(t[5], t[6], t[5]); o.updateMatrix(); m.set(o.matrix.elements, j * 16); c.set([t[7], t[8], t[9]], j * 3); rank[j] = j / n; });
      const q = b.mesh = mesh(n, m, c, rank); b.n = n; q.boundingBox = new T.Box3(new T.Vector3(b.x - .8, lo - .1, b.z - .8), new T.Vector3(b.x + SQ + .8, hi + .1, b.z + SQ + .8)); q.boundingSphere = q.boundingBox.getBoundingSphere(new T.Sphere()); group.add(q); }
    const away = (b, x, z) => Math.hypot(Math.max(b.x - x, 0, x - b.x - SQ), Math.max(b.z - z, 0, z - b.z - SQ));
    const fit = (b, d) => { const q = b.mesh; if (!q) return; const u = Math.max(0, d - 14) / R.value, s = Math.max(0, Math.min(1, (u - .22) / .48)), keep = 1 - (1 - KEEP) * s * s * (3 - 2 * s), g = q.shapes[d < R.value * .16 ? 0 : d < R.value * .42 ? 1 : 2]; if (q.geometry !== g) q.geometry = g; q.count = Math.min(b.n, Math.ceil(b.n * (keep + .112))); };
    const drop = b => { if (b.mesh) { b.mesh.removeFromParent(); for (const g of b.mesh.shapes) g.dispose(); b.mesh.dispose(); b.mesh = null; } };
    let lx = 1e9, lz = 1e9, todo = [], job = null; const stat = group.userData.stat = { beds: 0, worst: 0 };
    const update = (x, z) => { const r = R.value, moved = Math.hypot(x - lx, z - lz), jump = moved > 60;
      if (moved > 3) { lx = x; lz = z; todo = []; for (let i = Math.floor((x - r) / SQ); i <= (x + r) / SQ; i++) for (let k = Math.floor((z - r) / SQ); k <= (z + r) / SQ; k++) { const key = i * 100003 + k; let b = beds.get(key); if (!b) { b = { i, k, x: i * SQ, z: k * SQ, mesh: null, n: 0, made: false }; if (away(b, x, z) > r) continue; beds.set(key, b); } if (!b.made) todo.push(b); }
        for (const [key, b] of beds) { const d = b.d = away(b, x, z); if (d > r + 50) { drop(b); beds.delete(key); if (job && job.b === b) job = null; } else fit(b, d); } todo.sort((p, q) => q.d - p.d); stat.beds = beds.size; }
      const t0 = performance.now(), time = jump ? 60 : 1.4; while (performance.now() - t0 < time) { if (!job) { const b = todo.pop(); if (!b) break; if (b.made || !beds.has(b.i * 100003 + b.k)) continue; job = { b, run: plant(b) }; } if (job.run.next().done) { job.b.made = true; fit(job.b, job.b.d); job = null; } } stat.worst = Math.max(stat.worst * .99, performance.now() - t0); };
    const clear = () => { for (const b of beds.values()) drop(b); beds.clear(); todo = []; job = null; lx = lz = 1e9; };
    return { group, material: mat, update, stat, set(r, on) { if (r !== R.value) { R.value = r; clear(); } group.visible = on; } }; };
  root.Grass = { field };
})(window);
