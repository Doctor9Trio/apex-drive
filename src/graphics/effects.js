// EFFECTS: what the tires leave behind - black marks on the road, smoke when they slide, dust off the road.
(function (root) {
  "use strict";
  root.buildEffects = function (T, scene, car, S) {
    let AT; const fit = () => { const { LF, LR, HALF } = root.CarSim.size; AT = [[LF, -HALF], [LF, HALF], [-LR, -HALF], [-LR, HALF]]; }; fit(); // where the wheels are; again after a change of vehicle
    // ---------- marks: a ring of short strips; the oldest are used again ----------
    const N = 1400, pos = new Float32Array(N * 12), tone = new Float32Array(N * 4), idx = new Uint16Array(N * 6); for (let i = 0; i < N; i++) idx.set([0, 1, 2, 2, 1, 3].map(k => i * 4 + k), i * 6);
    const g = new T.BufferGeometry(), ap = new T.BufferAttribute(pos, 3), at = new T.BufferAttribute(tone, 1); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute("position", ap); g.setAttribute("tone", at);
    const marks = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -34, vertexShader: "attribute float tone; varying float a; void main() { a = tone; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }", fragmentShader: "varying float a; void main() { gl_FragColor = vec4( vec3( .025, .024, .023 ), a ); }" })); marks.frustumCulled = false; marks.renderOrder = 2; marks.visible = false; scene.add(marks);
    const last = [null, null, null, null]; let k = 0;
    // ---------- smoke and dust: soft round puffs that rise, grow and fade ----------
    const M = 220, pp = new Float32Array(M * 3), pl = new Float32Array(M * 2), pc = new Float32Array(M * 3), life = [], pg = new T.BufferGeometry(); for (let i = 0; i < M; i++) life.push({ t: 1, d: 1, v: [0, 0, 0], a: 0 });
    pg.setAttribute("position", new T.BufferAttribute(pp, 3)); pg.setAttribute("look", new T.BufferAttribute(pl, 2)); pg.setAttribute("tint", new T.BufferAttribute(pc, 3));
    const smoke = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 }, day: root.Gfx ? root.Gfx.uniforms.gDay : { value: 1 } }, vertexShader: "attribute vec2 look; attribute vec3 tint; uniform float h; varying float a; varying vec3 c; void main() { a = look.y; c = tint; vec4 p = viewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * p; gl_PointSize = a > 0. ? min( look.x * h * projectionMatrix[1][1] * .5 / max( - p.z, .3 ), 420. ) : 0.; a *= smoothstep( .4, 2.2, - p.z ); }", fragmentShader: "varying float a; varying vec3 c; uniform float day; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot( q, q ); if ( r > 1. || a <= 0. ) discard; gl_FragColor = vec4( c * ( .12 + .88 * day ), a * ( 1. - r ) * ( 1. - r ) ); }" })); smoke.frustumCulled = false; smoke.renderOrder = 4; smoke.visible = false; scene.add(smoke);
    root.Gfx?.ring(smoke);
    let n = 0, live = 0; const due = [0, 0, 0, 0], puff = (x, y, z, vx, vz, size, a, dust) => { const i = n++ % M, q = life[i], r = Math.random; pp.set([x + (r() - .5) * .25, y + .12, z + (r() - .5) * .25], i * 3); pc.set(dust ? [.56, .47, .35] : [.8, .8, .8], i * 3); q.t = 0; q.d = dust ? 1.3 : 1.1 + r() * .5; q.v = [vx * .22 + (r() - .5) * .9, .5 + r() * .7, vz * .22 + (r() - .5) * .9]; q.a = a; q.s = size; };
    const clear = () => { tone.fill(0); at.needsUpdate = true; last.fill(null); };
    // dust where something was hit, by how hard (0 to 1)
    const burst = (x, y, z, power) => { for (let i = 0, m = 3 + Math.round(power * 13); i < m; i++) { const a = Math.random() * 6.283, v = 2 + power * 11 * Math.random(); puff(x + Math.cos(a) * .2, y + Math.random() * .7, z + Math.sin(a) * .2, Math.cos(a) * v, Math.sin(a) * v, .35 + power * .4, .14 + power * .2, true); } };
    return { marks, smoke, clear, burst, fit, update(dt, height) {
      const c = Math.cos(car.a), s = Math.sin(car.a), vx = car.u * c - car.w * s, vz = car.u * s + car.w * c, v = Math.hypot(vx, vz); let lo = 1e9, hi = -1; smoke.material.uniforms.h.value = height;
      for (let i = 0; i < 4; i++) {
        const [f, r] = AT[i], x = car.x + c * f - s * r, z = car.z + s * f + c * r, y = car.wY[i], hard = car.on && car.surface !== "dirt" && car.surface !== "offroad", slide = car.airborne ? 0 : car.wSkid[i], dark = hard && v > 1.5 ? Math.min(.62, Math.max(0, slide - 1.25) * .4) : 0;
        // mark: joined to the end of the one before it
        const p = last[i]; if (dark > .02) { if (!p || Math.hypot(x - p.x, z - p.z) > 3) { last[i] = { x, z, y, a: 0, l: null }; } else { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > .16) { const nx = -dz / d * .085, nz = dx / d * .085, L = [x + nx, y + .012, z + nz], R = [x - nx, y + .012, z - nz], q = p.l || [[p.x + nx, p.y + .012, p.z + nz], [p.x - nx, p.y + .012, p.z - nz]]; pos.set([...q[0], ...q[1], ...L, ...R], k * 12); tone.set([p.a, p.a, dark, dark], k * 4); lo = Math.min(lo, k); hi = Math.max(hi, k); k = (k + 1) % N; last[i] = { x, z, y, a: dark, l: [L, R] }; } } } else last[i] = null;
        const much = car.airborne ? 0 : hard ? Math.max(0, slide - 1.7) * Math.min(1, v / 6) : Math.min(1.2, v / 16 + Math.max(0, slide - 1) * .3) * (v > 3 ? 1 : 0); due[i] += Math.min(1.5, much) * dt * 34; while (due[i] > 1) { due[i]--; puff(x, y, z, vx, vz, hard ? .5 : .6, hard ? Math.min(.34, .12 + much * .1) : .2, !hard); }
      }
      if (hi >= 0) { marks.visible = true; for (const [a, w] of [[ap, 12], [at, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(lo * w, (hi - lo + 1) * w); a.needsUpdate = true; } }
      live = 0; for (let i = 0; i < M; i++) { const q = life[i]; if (q.t >= 1) { pl[i * 2 + 1] = 0; continue; } live++; q.t += dt / q.d; for (let j = 0; j < 3; j++) { pp[i * 3 + j] += q.v[j] * dt; q.v[j] *= 1 - dt * 1.4; } pl[i * 2] = q.s * (1 + q.t * 4.2); pl[i * 2 + 1] = q.t >= 1 ? 0 : q.a * Math.min(1, q.t * 9) * (1 - q.t); }
      if (smoke.visible || live) for (const a of Object.values(pg.attributes)) a.needsUpdate = true; smoke.visible = live > 0;
    } };
  };
})(window);
