// Sound of the driving game, made from real recordings (assets/sounds/*.js, authors in CREDITS.txt).
// const audio = Sound.make({ kind: "diesel", map: "bikaner" });
// audio.wake() on the first key or click, then audio.update(car, dt, scene) each frame.
// Never more than MAX voices sound at once, the car's own engine, tyres and the murmur of the place included. Whatever is too far away to be heard is not
// started. When all voices are taken, a louder or closer sound takes the place of the oldest one that matters less.
// The recordings load by themselves after wake(). Until then, or if anything is missing, the game is silent and goes on.
(function (root) {
  "use strict";
  const packs = {}, BASE = ((document.currentScript && document.currentScript.src) || "").replace(/src\/audio\/[^/]*$/, "");
  const PACKS = ["core", "street", "animals", "desert"];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.random() * l.length | 0];

  // Engines: recordings from low to high revs, what the engine turns at the game's 820 and 6800 rpm, loudness, brightness, horn and its pitch.
  const KINDS = {
    diesel: { l: ["dies0", "dies1", "dies2"], lo: 800, hi: 4300, g: 1.05, b: .8, horn: ["hornCar", .94] },
    petrol: { l: ["petr0", "petr1", "petr2"], lo: 760, hi: 6000, g: .9, b: 1, horn: ["hornCar", 1] },
    sport: { l: ["v8_0", "petr1", "v8_2"], lo: 860, hi: 6900, g: 1.2, b: 1.35, horn: ["hornCar", 1.07] },
    vintage: { l: ["old0", "old1", "dies2"], lo: 850, hi: 3900, g: 1, b: .8, horn: ["hornCar", .84] },
    bike: { l: ["bike0", "bike1", "bike2"], lo: 960, hi: 5400, g: 1.1, b: 1.1, horn: ["hornAuto", .9] },
    scooter: { l: ["scoo0", "scoo1"], lo: 1500, hi: 6000, g: .9, b: 1.1, horn: ["hornAuto", 1.16] },
    auto: { l: ["auto0", "auto1"], lo: 1150, hi: 4500, g: 1.05, b: 1.1, horn: ["hornAuto", 1] }
  };
  // Engines of the others on the road: recording, its revs standing still, revs added per m/s within a gear, loudness.
  const OTHERS = { bike: [["bike1", 1200, 130, .8], ["scoo1", 2300, 260, .6], ["bike2", 1900, 190, .7]], car: [["petr1", 1000, 95, .7], ["dies1", 950, 80, .8], ["dies2", 1100, 90, .8]], auto: [["auto1", 1700, 190, .85]], truck: [["dies1", 720, 70, 1.25], ["dies2", 760, 74, 1.2]], bus: [["dies1", 680, 66, 1.2]] };
  // Calls: recordings, shortest and longest pause in seconds, loudness, how far they carry in metres.
  const CALLS = { cow: [["cow", "cow2"], 12, 40, .8, 60], camel: [["camel", "camel2", "camel3"], 10, 34, .85, 70], dog: [["dog", "dog2"], 7, 28, .75, 70], goat: [["goat", "goat2", "goat3"], 6, 22, .6, 45], cat: [["cat", "cat2"], 10, 35, .4, 22], pigeon: [["pigeon"], 6, 20, .35, 25], peacock: [["peacock"], 12, 40, .7, 110] };
  const MAX = 12, VOICES = 4, RANGE = 95, FAINT = .012; // all voices; engines of the others among them; how far those carry; what is quieter than FAINT is not played

  const SILENT = { wake() {}, update() {}, thud() {}, crash() {}, horn() {}, hush() {}, chime() {}, at() {}, kind() {}, volume: 1, muted: false, toggle() { return this.muted = !this.muted, !this.muted; } };

  function make(opt) {
    opt = opt || {};
    let K = KINDS[opt.kind] || KINDS.petrol, volume = opt.volume === undefined ? 1 : opt.volume; const pune = /pune|chakan/i.test(opt.map || ""), AC = root.AudioContext || root.webkitAudioContext;
    if (!AC && !opt.ctx) return Object.assign({}, SILENT);
    let ctx = opt.ctx || null, muted = false, hushed = false, hushT = 0, dead = false, out, eng, engLP, live = 0;
    const buf = {}, info = {}, loops = {}, last = new WeakMap(), voices = [], timers = new Map(), me = { x: 0, y: 0, z: 0, a: 0 };
    let now = 0, wobble = 0, wobbleTo = 0, wobbleT = 0, load = 0, dip = 0, gear = null, hornOn = null, wantHorn = false, thudT = -1, callT = 0, farT = 5, honkT = 4, trainT = rnd(25, 80);

    // ---- mixing desk: everything -> out -> limiter -> last safety against clipping
    const node = (type, set) => { const n = ctx["create" + type](); for (const k in set) if (n[k] && n[k].setValueAtTime) n[k].value = set[k]; else n[k] = set[k]; return n; };
    const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
    const to = (p, v, tau) => { const w = last.get(p); if (w !== undefined && Math.abs(w - v) <= Math.abs(w) * .004 + 1e-5) return; last.set(p, v); p.setTargetAtTime(v, ctx.currentTime, tau); }; // only when it really changes
    const build = () => {
      out = node("Gain", { gain: muted ? 0 : volume });
      const lim = node("DynamicsCompressor", { threshold: -12, knee: 9, ratio: 10, attack: .004, release: .22 }), after = node("Gain", { gain: .62 }), safe = node("WaveShaper", {}); // .62 takes back the compressor's built-in make-up gain
      const n = 1025, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); cv[i] = a < .7 ? x : Math.sign(x) * (.7 + .25 * Math.tanh((a - .7) / .25)); } safe.curve = cv;
      chain(out, lim, after, safe, ctx.destination);
      eng = node("Gain", { gain: 0 }); engLP = node("BiquadFilter", { type: "lowpass", frequency: 900, Q: .4 }); chain(engLP, eng, out);
    };

    // ---- recordings
    const bytes = s => { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a.buffer; };
    const decode = ab => new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
    const rest = () => new Promise(r => opt.ctx ? r() : root.requestIdleCallback ? root.requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)); // one recording at a time, in the pauses between frames
    const script = p => new Promise((ok, no) => { const s = document.createElement("script"); s.src = BASE + "assets/sounds/" + p + ".js"; s.async = true; s.onload = () => { s.remove(); ok(); }; s.onerror = no; document.head.appendChild(s); });
    let loading = null;
    const loadAll = () => loading = loading || (async () => {
      for (const p of PACKS) {
        try { await (packs[p] = packs[p] || script(p)); } catch (e) { continue; } // the file is missing: go on without
        const S = root.SOUNDS || {};
        for (const n of Object.keys(S)) if (!info[n]) {
          await rest(); if (dead) return; const q = S[n];
          try { if (!q.d) { const ab = bytes(q.b); q.b = ""; await rest(); q.d = await decode(ab); } info[n] = q; buf[n] = q.d; live++; } catch (e) { /* this one stays silent */ }
        }
      }
    })();
    const player = (n, rate) => { const s = ctx.createBufferSource(), l = info[n].l; s.buffer = buf[n]; if (l) { s.loop = true; s.loopStart = l[0]; s.loopEnd = l[0] + l[1]; } s.playbackRate.value = rate || 1; return s; };
    // ---- voices: every sound that is playing is either a loop of the car and the place, or an entry in `cast`
    const cast = [], busy = () => { let n = cast.length + (hornOn ? 1 : 0); for (const k in loops) n++; return n; };
    const drop = v => { const i = cast.indexOf(v); if (i >= 0) cast.splice(i, 1); v.end(); };
    // Room for one more of this loudness? If need be, the oldest of those that are quieter gives way.
    const room = loud => { if (busy() < MAX) return true; let v = null; for (const w of cast) if (w.loud < loud && (!v || w.t < v.t)) v = w; if (!v) return false; drop(v); return true; };
    const run = (n, dest) => { const s = player(n), g = node("Gain", { gain: 0 }); chain(s, g, dest); s.start(0, info[n].l[0] + Math.random() * info[n].l[1] * .98); return { s, node: g, g: g.gain, r: s.playbackRate, idle: 0 }; };

    // ---- a place in space: right of the listener is +x, ahead is -z, as the audio system's own fixed listener has it
    const local = (x, y, z) => { const dx = x - me.x, dz = z - me.z, c = Math.cos(me.a), s = Math.sin(me.a); return [dz * c - dx * s, (y || 0) - me.y, -(dx * c + dz * s)]; };
    const panner = (ref, roll) => node("Panner", { panningModel: "equalpower", distanceModel: "inverse", refDistance: ref, rolloffFactor: roll, maxDistance: 1e4 });
    const place = (p, q, tau) => { if (p.positionX) { if (tau) { to(p.positionX, q[0], tau); to(p.positionY, q[1], tau); to(p.positionZ, q[2], tau); } else { p.positionX.value = q[0]; p.positionY.value = q[1]; p.positionZ.value = q[2]; } } else p.setPosition(q[0], q[1], q[2]); };
    const loudness = (vol, d, ref = 7, roll = 1.25) => vol * ref / (ref + roll * Math.max(0, d - ref));
    // One recording, once. q: where (listener's own directions), or null for the car itself. more: { from: seconds into the recording, band: only this pitch range }
    const shot = (n, q, vol, rate, secs, more) => {
      if (!ctx || !buf[n] || muted || !(vol > .002)) return false; const t = ctx.currentTime, d = q ? Math.hypot(q[0], q[1], q[2]) : 0, loud = q ? loudness(vol, d) : vol + .5; if (loud < FAINT || !room(loud)) return false;
      const s = player(n, rate), g = node("Gain", { gain: vol }), all = [s, g]; let end = g;
      if (more && more.band) { end = node("BiquadFilter", { type: "bandpass", frequency: more.band, Q: 1.1 }); g.connect(end); all.push(end); }
      if (q) { const f = node("BiquadFilter", { type: "lowpass", frequency: clamp(15000 / (1 + d / 28), 900, 15000), Q: .3 }), p = panner(7, 1.25); place(p, q); s.connect(f); f.connect(g); chain(end, p, out); all.push(f, p); } else { s.connect(g); end.connect(out); }
      if (info[n].l) { secs = secs || .5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + secs); g.gain.linearRampToValueAtTime(0, t + secs + .06); s.start(t, info[n].l[0] + (more && more.from || 0)); s.stop(t + secs + .08); } else s.start(t, n === "bump" || n === "crash" ? .085 : 0);
      const v = { loud, t, end() { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .006); s.stop(t + .04); } }; cast.push(v); s.onended = () => { const i = cast.indexOf(v); if (i >= 0) cast.splice(i, 1); for (const m of all) m.disconnect(); }; return true;
    };

    // ---- engines of the others
    const newVoice = (o, d) => {
      const set = OTHERS[o.kind], h = typeof o.id === "number" ? o.id : [...String(o.id)].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7), e = set[Math.abs(h) % set.length]; const loud = loudness(e[3], d, 5, 1.3); if (!buf[e[0]] || !room(loud)) return;
      const s = player(e[0]), g = node("Gain", { gain: 0 }), f = node("BiquadFilter", { type: "lowpass", frequency: 5000, Q: .3 }), p = panner(5, 1.3); place(p, local(o.x, o.y, o.z)); chain(s, f, g, p, out); s.start(0, info[e[0]].l[0] + Math.random() * info[e[0]].l[1]);
      const w = { id: o.id, s, g, f, p, e, d, vr: 0, trim: .94 + (Math.abs(h) % 13) / 100, off: 0, loud, t: ctx.currentTime, end() { const i = voices.indexOf(w), t = ctx.currentTime; if (i >= 0) voices.splice(i, 1); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .01); s.stop(t + .06); } };
      s.onended = () => { for (const m of [s, f, g, p]) m.disconnect(); }; voices.push(w); cast.push(w);
    };
    const traffic = (list, dt) => {
      const near = []; for (const o of list) if (OTHERS[o.kind]) { const d = Math.hypot(o.x - me.x, (o.y || 0) - me.y, o.z - me.z); if (d < RANGE && (Math.abs(o.v || 0) > .4 || d < 14)) near.push([d * (voices.some(w => w.id === o.id && !w.off) ? .8 : 1), o, d]); } // who sounds already keeps the place against one hardly nearer
      near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, VOICES); const seen = new Set();
      for (const [, o, d] of near) {
        seen.add(o.id); let w = voices.find(q => q.id === o.id); if (!w) { if (voices.length < VOICES) newVoice(o, d); continue; } w.off = 0; w.loud = loudness(w.e[3], d, 5, 1.3);
        const v = Math.abs(o.v || 0), raw = clamp((d - w.d) / Math.max(dt, .008), -45, 45); w.d = d; w.vr += (raw - w.vr) * Math.min(1, dt * 6);
        const top = [5, 10, 16, 24, 99], i = top.findIndex(q => v < q), rev = (w.e[1] + w.e[2] * v * [1, .62, .44, .33, .26][i]) * w.trim, edge = clamp((RANGE - d) / 30, 0, 1);
        to(w.s.playbackRate, clamp(rev / info[w.e[0]].rpm * 343 / (343 + w.vr), .4, 2.6), .07); to(w.g.gain, w.e[3] * (.4 + .6 * Math.min(1, v / 11)) * edge, .12); to(w.f.frequency, clamp(6500 / (1 + d / 30), 1200, 6500), .1); place(w.p, local(o.x, o.y, o.z), .04);
      }
      for (let i = voices.length; i--;) { const w = voices[i]; if (seen.has(w.id)) continue; if (!w.off) to(w.g.gain, 0, .08); if ((w.off += dt) > .4) drop(w); }
    };

    // ---- animals, steps and things far away
    const around = (r0, r1) => { const a = Math.random() * 6.283, r = rnd(r0, r1); return [Math.cos(a) * r, 3, Math.sin(a) * r]; };
    const honk = o => { const q = local(o.x, o.y, o.z), r = rnd(.94, 1.06), s = Math.random() < .5 ? rnd(.12, .25) : rnd(.35, .8); return o.kind === "truck" || o.kind === "bus" ? shot("busHorn", q, 1.1, r * .96) : o.kind === "car" ? shot("hornCar", q, .8, r * .97, s) : o.kind === "auto" ? Math.random() < .5 ? shot("beep", q, .8, r) : shot("hornAuto", q, .7, r, s) : shot("hornAuto", q, .55, r * 1.12, s * .7); };
    // What the street answers to a horn: an angry hoot, a bark, a low moo, a shout. There are no recordings of words, so a shout is a burst of the
    // market's murmur at the pitch of a voice, two or three syllables long; the words themselves are shown on the screen.
    const answer = c => { const q = local(c.x, c.y, c.z); if (c.type === "honk") { honk(c); if (c.more) for (let i = 1; i <= c.more; i++) later.push([now + i * rnd(.24, .36), () => honk(c)]); } else if (c.type === "bark") { const n = c.more || 2; for (let i = 0; i < n; i++) later.push([now + i * rnd(.3, .45), () => shot(pick(CALLS.dog[0]), q, .95, rnd(1, 1.15))]); } else if (c.type === "moo") shot(pick(CALLS[c.kind] ? CALLS[c.kind][0] : CALLS.cow[0]), q, .9, rnd(.94, 1.05)); else if (c.type === "shout" && buf.market) { const V = c.voice === "woman" ? [1.3, 1500] : [.98, 950], L = info.market.l; let t = 0; for (let i = 0, n = 2 + Math.floor(Math.random() * 2); i < n; i++) { const s = rnd(.13, .26), up = 1 + i * .06; later.push([now + t, () => shot("market", q, 2.4, V[0] * up, s, { from: Math.random() * (L[1] - 1), band: V[1] * up })]); t += s + rnd(.02, .07); } } };
    const later = [], nature = (list, dt, v, town, desert) => {
      callT -= dt;
      for (const o of list) {
        if (o.kind === "person") {
          // Two who stand and talk: there is no recording of speech, so short pieces of the market's murmur are used, filtered to the pitch of a voice.
          if (o.talk && o.v < .3) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d > 20 || !buf.market || v > 9) continue; const t = timers.get(o.id); if (t === undefined || now > t) { const V = o.voice === "woman" ? [1.16, 1250] : o.voice === "child" ? [1.38, 1700] : [.86, 760], secs = rnd(.14, .42), L = info.market.l; timers.set(o.id, now + secs + (Math.random() < .3 ? rnd(.8, 2.6) : rnd(.03, .16))); if (t !== undefined) shot("market", local(o.x, o.y + 1.5, o.z), 1.1, V[0] * rnd(.93, 1.09), secs, { from: Math.random() * L[1] * .9, band: V[1] * rnd(.85, 1.2) }); } continue; }
          if (!(o.v > .3) || o.v > 5) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d > 9 || v > 4) continue;
          const t = timers.get(o.id); if (t === undefined || now > t) { timers.set(o.id, now + clamp(.74 / o.v, .28, .9)); if (t !== undefined) shot(Math.random() < .5 ? "step" : "step2", local(o.x, o.y, o.z), .3, rnd(.9, 1.15)); } continue;
        }
        const c = CALLS[o.kind]; if (!c) continue; let t = timers.get(o.id); if (t === undefined) { timers.set(o.id, t = now + rnd(.15, 1) * c[1]); }
        if (now < t) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d > c[4] || callT > 0) { timers.set(o.id, now + rnd(1, 4)); continue; }
        timers.set(o.id, now + rnd(c[1], c[2]) * (o.kind === "dog" && d < 16 && v > 5 ? .3 : 1)); /* dogs answer a car that rushes past */ if (shot(pick(c[0]), local(o.x, o.y, o.z), c[3], rnd(.92, 1.08))) callT = rnd(1.2, 3);
      }
      if (timers.size > 400) { const ids = new Set(list.map(o => o.id)); for (const k of timers.keys()) if (!ids.has(k)) timers.delete(k); }
      if ((honkT -= dt) < 0) { honkT = rnd(4, 14) / (.35 + town); const l = list.filter(o => OTHERS[o.kind] && Math.hypot(o.x - me.x, o.z - me.z) < 70); if (l.length) honk(pick(l)); }
      if ((farT -= dt) < 0) {
        farT = rnd(5, 15); const r = Math.random(), green = 1 - Math.max(town, desert);
        if (r < town * .5) { const k = Math.random(); k < .3 ? shot("busHorn", around(60, 110), 3, rnd(.92, 1.06)) : k < .6 ? shot("beep", around(40, 90), .7, rnd(.9, 1.1)) : k < .8 ? shot("hornCar", around(50, 100), .7, rnd(.86, 1.05), rnd(.2, .7)) : shot("hornAuto", around(40, 90), .6, rnd(.9, 1.2), rnd(.15, .5)); }
        else if (r < town * .6) shot("bell", around(50, 90), 4, rnd(.94, 1.04)); else if (r < town * .67) shot("hawker", around(30, 60), .6, rnd(.96, 1.03));
        else if (v < 16) { const k = Math.random(); if (k < .4) shot(pick(["crow", "crow2"]), around(20, 55), .5, rnd(.95, 1.06)); else if (k < .75 - desert * .3) shot("sparrow", around(10, 30), .4 * (1 - desert * .6), rnd(.95, 1.08)); else if (k < .85) shot("pigeon", around(10, 25), .3 * town, rnd(.95, 1.04)); else if (green + desert * .5 > .4) shot("peacock", around(70, 140), .8, rnd(.95, 1.04)); }
      }
      if ((trainT -= dt) < 0) { trainT = rnd(80, 200); const q = pune ? null : local(2560, 3, 640); if (q && Math.hypot(...q) < 450) shot("train", q, 8, rnd(.97, 1.02)); else if (q && Math.hypot(...q) < 1500) shot("train", q.map(v => v / Math.hypot(...q) * 260), 3, rnd(.97, 1.02)); }
    };

    // A loop of the car or the place runs only while it can be heard; it always gets a voice.
    let step = 0; const lvl = (n, g, r, tau) => { let q = loops[n]; if (!q) { if (g < .004 || !buf[n]) return; if (!room(9)) return; q = loops[n] = run(n, K.l.includes(n) ? engLP : out); }
      to(q.g, g < .004 ? 0 : g, tau || .08); if (r) to(q.r, r, .06); q.idle = g < .004 ? q.idle + step : 0; if (q.idle > .3 + (tau || .08) * 4) { q.s.stop(); q.s.disconnect(); q.node.disconnect(); delete loops[n]; } };
    let acc = 0;
    const self = {
      get muted() { return muted; },
      get count() { return busy(); },        // voices sounding now, never above max
      max: MAX,
      get ready() { return live; },          // number of recordings in place
      loaded: () => loadAll(),
      wake() {
        if (dead) return;
        try { if (!ctx) { ctx = new AC({ latencyHint: "interactive" }); } if (!out) build(); hushed = false; clearTimeout(hushT); if (!opt.ctx) { if (ctx.state !== "running") { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, .04); if (!loading) setTimeout(loadAll, 250); } }
        catch (e) { dead = true; ctx = null; out = null; }
      },
      update(c, dt, sc) {
        if (dead || !out || hushed || (!opt.ctx && ctx.state !== "running") || !c) return;
        acc += dt > 0 ? Math.min(dt, .1) : 1 / 60; if (acc < .015) return; dt = acc; acc = 0; now += dt; step = dt; // physics steps shorter than a frame are put together
        try {
          sc = sc || {}; const v = Math.abs(c.u) || 0, thr = clamp(Math.abs(c.thr) || 0, 0, 1), air = !!c.airborne, off = sc.off !== undefined ? !!sc.off : !c.on, town = clamp(sc.town === undefined ? .5 : sc.town, 0, 1), desert = clamp(sc.desert || 0, 0, 1);
          me.x = sc.x === undefined ? c.x || 0 : sc.x; me.y = sc.y === undefined ? c.y || 0 : sc.y; me.z = sc.z === undefined ? c.z || 0 : sc.z; me.a = sc.a === undefined ? c.a || 0 : sc.a;
          // own engine
          const x = clamp((c.rpm - 820) / 5980, 0, 1.05) || 0; load += (thr - load) * Math.min(1, dt * (thr > load ? 14 : 7));
          if (gear !== null && c.gear !== undefined && c.gear !== gear) dip = .17; gear = c.gear === undefined ? null : c.gear; dip = Math.max(0, dip - dt);
          if ((wobbleT -= dt) < 0) { wobbleT = rnd(.05, .16); wobbleTo = rnd(-1, 1); } wobble += (wobbleTo - wobble) * Math.min(1, dt * 11);
          const rev = (K.lo + (K.hi - K.lo) * x) * (1 + wobble * mix(.013, .004, Math.min(1, x * 4))), L = K.l.filter(n => buf[n]);
          for (let i = 0; i < L.length; i++) { // equal-power cross-fade between neighbours on a scale of octaves
            const n = L[i], f = Math.log(rev), at = k => Math.log(info[L[k]].rpm); let g = 1; if (i > 0 && f < at(i)) g = Math.sin(clamp((f - at(i - 1)) / (at(i) - at(i - 1)), 0, 1) * Math.PI / 2); if (i < L.length - 1 && f > at(i)) g = Math.cos(clamp((f - at(i)) / (at(i + 1) - at(i)), 0, 1) * Math.PI / 2);
            lvl(n, g, rev / info[n].rpm, .035);
          }
          to(eng.gain, K.g * (.42 + .1 * x + load * (.2 + .29 * x)) * (dip > 0 ? .45 : 1) * (1 + wobble * .05), dip > 0 ? .02 : .05); to(engLP.frequency, clamp(K.b * (700 + 1500 * x + load * (1500 + 4600 * x)) * (dip > 0 ? .7 : 1), 400, 14000), .05);
          // tyres, ground, wind
          const slip = air ? 0 : clamp((Math.max(c.slipLat || 0, (c.slipLong || 0) * .7) - .16) * 2.6, 0, 1) * Math.min(1, v / 5), scr = off ? 0 : slip;
          lvl("skid", scr * .5, .86 + v * .007 + wobble * .01, .04); lvl("skid2", scr * scr * .4, .9 + slip * .14 + v * .003, .04);
          lvl("road", air || off ? 0 : Math.pow(Math.min(v, 45) / 30, 1.15) * .33, .75 + v * .011, .1); lvl("sand", air || !off ? 0 : Math.min(1, v / 14) * .55 + slip * .3, .7 + v * .017, .1);
          lvl("rush", v > 15 ? Math.min(.75, Math.pow((v - 15) / 26, 1.35) * .6) : 0, .85 + v * .008, .2);
          // place
          const quiet = 1 - .5 * Math.min(1, v / 24), wild = desert * (1 - town);
          const beds = [["street", town * (pune ? .22 : .38)], ["traffic", town * town * (pune ? .32 : .14)], ["market", town * town * (pune ? .12 : .35)], ["desert", .08 + .6 * wild], ["garden", (1 - town) * (1 - desert) * .42]].sort((p, q) => q[1] - p[1]); const late = sc.night || 0;
          beds.forEach(([n, g], i) => lvl(n, i < 2 ? g * quiet * (1 - late * .6) : 0, 0, .8)); // the two loudest are enough to tell where one is; the streets are quieter at night
          const list = sc.sources || []; traffic(list, dt); nature(list, dt, v, town, desert); if (wantHorn && !hornOn) self.horn(true);
          if (sc.calls && sc.calls.length) { for (const c of sc.calls) if (later.length < 14) answer(c); sc.calls.length = 0; } for (let i = later.length; i--;) if (now >= later[i][0]) { const f = later[i][1]; later.splice(i, 1); f(); }
        } catch (e) { if (!self.error) { self.error = e; if (root.console) console.warn("sound:", e); } }
      },
      // two soft notes when a trip is done, three when it was paid
      chime(paid) { if (!out || hushed || muted) return; const t0 = ctx.currentTime + .05; (paid ? [659, 831, 988] : [659, 831]).forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * .11; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g).connect(out); o.start(t); o.stop(t + .75); o.onended = () => g.disconnect(); }); },
      thud(m) {
        if (!out || hushed || muted || !(m > 0) || ctx.currentTime - thudT < .11) return; thudT = ctx.currentTime;
        shot("bump", null, clamp(m / 7, .08, .9), rnd(.85, 1.1)); if (m > 2.5) shot("crash", null, clamp((m - 1.5) / 11, .08, .75), rnd(.9, 1.1));
      },
      // A blow: J is the momentum that changed hands (kg m/s), u the closing speed. 30 000 is a jeep into a wall at 50 km/h.
      crash({ J, u, kind, x, y, z }) {
        if (!out || hushed || muted || ctx.currentTime - thudT < .11) return; thudT = ctx.currentTime; const k = clamp(Math.sqrt(J / 30000), .05, 1), soft = /person|cow|camel|dog|goat|cat/.test(kind), q = x === undefined ? null : local(x, y === undefined ? me.y : y, z);
        shot("bump", null, clamp(k * 1.1, .08, .95), kind === "cone" ? 1.7 : soft ? rnd(.7, .8) : rnd(.95, 1.1) - k * .15); if (!soft && kind !== "cone" && J > 1500) shot("crash", null, clamp(k, .1, .85), rnd(1, 1.12) - k * .18);
        if (kind === "dog" || kind === "goat" || kind === "cow" || kind === "camel" || kind === "cat") { const c = CALLS[kind]; shot(pick(c[0]), q, c[3], rnd(1, 1.12)); }
      },
      horn(on) {
        wantHorn = !!on; if (!out) return; const t = ctx.currentTime;
        if (on && !hornOn && !hushed && !muted && buf[K.horn[0]] && room(9)) { const s = player(K.horn[0], K.horn[1]), g = node("Gain", { gain: 0 }); chain(s, g, out); s.start(t, info[K.horn[0]].l[0]); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95, t + .018); hornOn = { s, g }; }
        else if (!on && hornOn) { const { s, g } = hornOn; hornOn = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .018); s.stop(t + .15); s.onended = () => { s.disconnect(); g.disconnect(); }; }
      },
      at(n, x, y, z, vol, rate) { if (!out || hushed) return false; const l = [n, n + "2", n + "3"].filter(k => buf[k]); return l.length ? shot(buf[n] && l.length < 2 ? n : pick(l), local(x, y, z), vol === undefined ? 1 : vol, rate || 1) : false; },
      hush(on) {
        if (!ctx || !out) return; on = !!on; clearTimeout(hushT);
        if (on) { self.horn(false); hushed = true; const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, .02); hushT = setTimeout(() => { if (hushed && ctx.suspend) ctx.suspend().catch(() => {}); }, 110); } else self.wake();
      },
      // another vehicle: its engine starts, the old one stops
      kind(k) { const N = KINDS[k] || KINDS.petrol; if (N === K) return; self.horn(false); for (const n of K.l) { const q = loops[n]; if (q) { q.g.setTargetAtTime(0, ctx.currentTime, .03); q.s.stop(ctx.currentTime + .15); delete loops[n]; } } K = N; gear = null; },
      get volume() { return volume; }, set volume(v) { volume = clamp(v, 0, 1); if (volume > 0) muted = false; if (out && !hushed) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, .03); } },
      toggle() { muted = !muted; if (muted) self.horn(false); self.wake(); return !muted; }
    };
    if (opt.ctx) { self.wake(); self.loops = loops; self.voices = voices; self.out = out; }
    return self;
  }
  root.Sound = { make, KINDS: Object.keys(KINDS) };
})(window);
