// CAR physics: a tuned four-wheel-drive hatchback that handles like a festival racing game: strong grip, slides that build up
// gently and can be held with the throttle, and front wheels that help to catch the slide. Combined-slip tires, load transfer,
// spring-damper suspension, turbo engine + 5-speed gearbox, ABS + handbrake. And AUTOPILOT.
(function (root) {
  "use strict";
  const { wrap, clamp } = typeof module !== "undefined" ? require("./world.js") : root.World;

  // The vehicle. These start as the standard car (a tuned hatchback, about 185 bhp / 245 Nm, four-wheel drive with more drive at
  // the back); setSpec() works them out again for another one from the garage. One player car exists at a time.
  const G = 9.81, NONE = [];
  let DRIVE_R, M, IZ, LF, LR, L, HALF, TRACK, CG_H, RW, IW, AERO_K, GRIP, OFF, POWER, TALL, SIZE, BRAKE, HIGH, PROBES, BOX;
  // Suspension (front MacPherson / rear torsion beam)
  let KF, KR, CF_B, CF_R, CR_B, CR_R, ARB_F, ARB_R, ROLL_STIFF_F, ROLL_STIFF_R, ROLL_SHARE_F, K_PITCH, C_PITCH, K_ROLL, C_ROLL, K_HEAVE, C_HEAVE, W_POS, STATIC_FZ;
  const HATCH = { M: 1050, LF: 1.05, LR: 1.40, HALF: 0.73, CG_H: 0.52, RW: 0.30, POWER: 1, TALL: 1, CDA: 0.32 * 2.15, GRIP: 1, OFF: 1, DRIVE_R: 0.64, box: null, H: 1.47 };
  function setSpec(o) {
    const s = { ...HATCH, ...o };
    ({ M, LF, LR, HALF, CG_H, RW, POWER, TALL, GRIP, OFF, DRIVE_R } = s);
    L = LF + LR; TRACK = 2 * HALF; SIZE = M / 1050; // springs, brakes and wheels grow with the weight, so every vehicle sits and stops properly
    IZ = 1480 * SIZE * (L / 2.45) * (L / 2.45); IW = 0.85 * SIZE * (RW / 0.3) * (RW / 0.3);
    FINAL = 4.06 * (RW / 0.3) / TALL; AERO_K = 0.5 * 1.225 * s.CDA; BRAKE = 5200 * SIZE * (RW / 0.3); HIGH = s.H * 0.85;
    KF = 24000 * SIZE; KR = 20000 * SIZE; CF_B = 2200 * SIZE; CF_R = 3000 * SIZE; CR_B = 1900 * SIZE; CR_R = 2600 * SIZE; ARB_F = 9500 * SIZE; ARB_R = 6500 * SIZE;
    ROLL_STIFF_F = KF * TRACK * TRACK * 0.5 + ARB_F * TRACK;
    ROLL_STIFF_R = KR * TRACK * TRACK * 0.5 + ARB_R * TRACK;
    ROLL_SHARE_F = ROLL_STIFF_F / (ROLL_STIFF_F + ROLL_STIFF_R);
    K_PITCH = (KF * LF * LF + KR * LR * LR) * 2;
    C_PITCH = ((CF_B + CF_R) * LF * LF + (CR_B + CR_R) * LR * LR);
    K_ROLL = ROLL_STIFF_F + ROLL_STIFF_R;
    C_ROLL = ((CF_B + CF_R) + (CR_B + CR_R)) * HALF * HALF;
    K_HEAVE = 2 * (KF + KR); C_HEAVE = (CF_B + CF_R) + (CR_B + CR_R);
    // The body sits on its springs a little softer than the tyres need: that is what makes it nod and lean so that one sees it. Tall vehicles lean more.
    K_PITCH *= 0.74; C_PITCH *= 0.82; K_ROLL *= s.H > 1.6 ? 0.78 : 0.86; C_ROLL *= 0.86;
    BOX = s.box || [1.8, 2, 0.86]; // nose, tail and half width from the centre of mass
    W_POS = [[LF, -HALF], [LF, HALF], [-LR, -HALF], [-LR, HALF]]; // FL, FR, RL, RR
    STATIC_FZ = [M * G * LR / (2 * L), M * G * LR / (2 * L), M * G * LF / (2 * L), M * G * LF / (2 * L)];
    // The body as circles, for touching walls: along the middle, and one at each corner. box: nose, tail and half width from the centre of mass
    if (!s.box) PROBES = [[1.12, 0, 0.85], [-0.1, 0, 0.86], [-1.3, 0, 0.84], [1.52, -0.58, 0.28], [1.52, 0.58, 0.28], [-1.72, -0.58, 0.28], [-1.72, 0.58, 0.28]];
    else { const [f, b, w] = s.box, n = Math.max(2, Math.ceil((f + b - 2 * w) / (w * 1.4)) + 1), c = 0.28; PROBES = []; for (let i = 0; i < n; i++) PROBES.push([f - w - (f + b - 2 * w) * i / (n - 1), 0, w]); for (const x of [f - c, c - b]) for (const z of [c - w, w - c]) PROBES.push([x, z, c]); }
    api.size = { LF, LR, HALF: s.MARK ?? HALF, RW };
  }

  // ---------- weights and blows ----------
  // In kilograms. The player's vehicle uses its own real weight (a Fortuner 2140, a scooter with rider 180).
  const MASS = { truck: 8000, bus: 8000, car: 1500, auto: 350, bike: 250, scooter: 150, parked: 170, cow: 400, camel: 400, person: 70, child: 32, goat: 35, dog: 22, cat: 15, cone: 5 };
  const SCRAPE = 1.5; // m/s: slower contacts are scrapes, without crash sound, dust or shaking
  // A blow between two bodies: M1 hits M2, closing in at `speed` m/s. J: impulse in kg m/s; du: speed the first one loses; dv: speed the other one gains.
  // Something light (up to a third of the weight) takes 5 to 15 % of the speed and never more: it is thrown, the car drives on.
  const momentum = (M1, M2, speed) => { const e = speed < SCRAPE ? 0 : 0.12, J = (1 + e) * M1 * M2 / (M1 + M2) * speed, light = M2 < M1 * 0.34; let du = J / M1; if (light && speed >= SCRAPE) du = clamp(du, speed * 0.05, speed * 0.15); return { J, du, dv: J / M2, light }; };

  // Drivetrain: turbo petrol torque curve (RPM -> Nm)
  const TORQUE_CURVE = [
    [800, 120], [1500, 175], [2300, 235], [3500, 245],
    [4500, 243], [5400, 232], [6200, 208], [6600, 180], [6850, 0]
  ];
  const GEARS = [-3.55, 0, 3.58, 1.94, 1.35, 1.03, 0.80]; // idx: 0=R, 1=N, 2..6 = 1st..5th
  const DRIVETRAIN_EFF = 0.90; let FINAL = 4.06;
  const IDLE_RPM = 820, MAX_RPM = 6800, FLYWHEEL_K = 10;

  function engineTorque(rpm) {
    if (rpm <= TORQUE_CURVE[0][0]) return TORQUE_CURVE[0][1];
    for (let i = 1; i < TORQUE_CURVE.length; i++) {
      const [r1, t1] = TORQUE_CURVE[i];
      if (rpm <= r1) {
        const [r0, t0] = TORQUE_CURVE[i - 1];
        return t0 + (t1 - t0) * ((rpm - r0) / (r1 - r0));
      }
    }
    return 0;
  }

  const WALK = { mu: 1.2, crr: 0.019, rough: 0.005, kind: "footpath" };
  function surfaceProps(on) {
    if (!on) return { mu: 0.85, crr: 0.055, rough: 0.020, kind: "offroad" };
    const s = (on.surface || "").toLowerCase();
    if (s === "unpaved" || s === "dirt" || s === "gravel" || s === "ground" || s === "mud") {
      return { mu: 0.95, crr: 0.035, rough: 0.014, kind: "dirt" };
    }
    if (s === "concrete" || s === "paving_stones" || s === "cobblestone") {
      return { mu: 1.28, crr: 0.016, rough: 0.0035, kind: "concrete" };
    }
    if (on.rank <= 2 && !on.main && !on.city) return { mu: 1.22, crr: 0.019, rough: 0.007, kind: "lane" };
    return { mu: 1.32, crr: 0.013, rough: 0.003, kind: "asphalt" };
  }

  // Unevenness of the surface at a point, about -1..1: long waves with shorter ones on top
  const waves = (x, z) => 0.5 * Math.sin(x * 0.61 + z * 0.37) * Math.sin(z * 0.53 - x * 0.29)
    + 0.32 * Math.sin(x * 1.9 - z * 1.3 + 1.7) + 0.18 * Math.sin(z * 4.3 + x * 3.1);

  // Tire grip against slip: 1 at the best slip (s = 1), then a gentle fall to 0.85, so a slide never lets go suddenly.
  const TC = 1.35, TB = Math.tan(Math.PI / 2 / TC), grip = s => Math.sin(TC * Math.atan(TB * s));
  const ALPHA_F = 0.145, ALPHA_R = 0.135, KAPPA = 0.12; // slip angle (rad) and slip ratio with the best grip
  const LOCK = 0.62; // furthest the front wheels turn
  const lift = q => q.on ? (q.on.rank || 0) * 0.003 : 0; // roads are drawn slightly above their plan height, bigger roads more

  class Car {
    // x,z = centre of mass, a = heading, u = forward speed, w = sideways speed, r = turn rate
    constructor(world) {
      this.world = world;
      Object.assign(this, {
        x: 0, z: 0, y: 0, a: 0, u: 0, w: 0, r: 0,
        steer: 0, steerL: 0, steerR: 0,
        pitch: 0, roll: 0, bodyPitch: 0, bodyRoll: 0, vPitch: 0, vRoll: 0,
        heave: 0, vHeave: 0, vy: 0, airborne: false,
        odo: 0, ax: 0, ay: 0, on: null, surface: "asphalt",
        hits: 0, knocks: 0, crash: null, bump: 0, slip: 0, slipLong: 0, slipLat: 0,
        thr: 0, brk: 0, hand: false, rev: false,
        // Drivetrain state
        gear: 1, // -1=R, 0=N, 1..5
        rpm: IDLE_RPM, autoGear: true, shiftT: 0, shiftCool: 0,
        clutch: 1,
        // Driver assist indicators
        abs: false, tcs: false, tcsCut: 0,
        // Per-wheel state (FL, FR, RL, RR)
        omega: [0, 0, 0, 0],
        wheelRot: [0, 0, 0, 0],
        wOff: [0, 0, 0, 0],
        wSlip: [0, 0, 0, 0],
        wLat: [0, 0, 0, 0],
        wFz: STATIC_FZ.slice(),
        wMu: [0.98, 0.98, 0.98, 0.98],
        wheelsOn: 4,
        wY: [0, 0, 0, 0], // height of the ground under each wheel
        wSkid: [0, 0, 0, 0], // how much each tire slides: 1 = at its best grip, more = sliding
        // Condition, set by rules.js: share of the power left, pull to one side (rad), and whether the tank is empty
        power: 1, pull: 0, dry: false,
        hazard: null, rough: 0, still: 0, backAsked: false, // the last breaker or pothole that was hit hard, unevenness of the surface, seconds at a standstill
        drift: 0, hold: 0, slide: false, _rg: [0, 0, 0],
        _gv: [0, 0, 0] // how fast the ground under the car rises, pitches and rolls
      });
    }

    place(x, z, a, y = 1e9) {
      Object.assign(this, {
        x, z, a, u: 0, w: 0, r: 0, steer: 0, steerL: 0, steerR: 0,
        vy: 0, airborne: false, ax: 0, ay: 0,
        bodyPitch: 0, bodyRoll: 0, vPitch: 0, vRoll: 0,
        heave: 0, vHeave: 0, bump: 0, slip: 0, slipLong: 0, slipLat: 0,
        gear: 1, rpm: IDLE_RPM, shiftT: 0, shiftCool: 0, clutch: 0,
        abs: false, tcs: false, tcsCut: 0, rev: false, hand: false,
        omega: [0, 0, 0, 0], wSlip: [0, 0, 0, 0], wLat: [0, 0, 0, 0],
        wOff: [0, 0, 0, 0], wFz: STATIC_FZ.slice()
      });
      this.y = this.world.ground(x, z, y).y;
      this.stand(1, 0);
      this.thr = this.brk = this.handForce = 0;
      this._gv = [0, 0, 0]; this._rg = [0, 0, 0]; this.hold = this.drift = 0; this.slide = false; this.wSkid = [0, 0, 0, 0];
    }

    shift(delta) {
      if (delta === 0) return;
      const target = clamp(this.gear + delta, -1, 5);
      if (target === this.gear) return;
      // Prevent slamming into reverse at high forward speed or 1st while reversing fast
      if (target === -1 && this.u > 2.5) return;
      if (target >= 1 && this.u < -2.5) return;
      this.gear = target;
      this.shiftT = 0.14;
      this.shiftCool = 0.35;
    }

    toggleAuto() {
      this.autoGear = !this.autoGear;
      return this.autoGear;
    }

    gearLabel() {
      return this.gear === -1 ? "R" : this.gear === 0 ? "N" : String(this.gear);
    }

    stand(k, dt = 0) {
      const c = Math.cos(this.a), s = Math.sin(this.a);
      const gs = W_POS.map(([fx, rz]) => this.world.ground(this.x + c * fx - s * rz, this.z + s * fx + c * rz, this.y));
      const sp = gs.map(q => q.walk ? WALK : surfaceProps(q.on));
      const bump = this.world.bump, over = this._over ||= [0, 0, 0, 0]; let most = 0; // breakers and potholes under each wheel
      const gy = this.wY = gs.map((q, i) => { const [fx, rz] = W_POS[i], h = bump && q.on ? bump(this.x + c * fx - s * rz, this.z + s * fx + c * rz, this.y) : 0; if (h && !over[i] || Math.abs(h) > 1.6 * Math.abs(over[i])) most = Math.abs(h) > Math.abs(most) ? h : most; over[i] = h; return q.y + lift(q) + h; }); // the wheels stand on the drawn surface
      this.rough = Math.max(sp[0].rough, sp[3].rough); const flying = Math.abs(this.u) > 8.33; if (most && flying && dt) { const k = (Math.abs(this.u) - 6) / 9; this.hazard = { kind: most > 0 ? "breaker" : "pothole", u: Math.abs(this.u), k }; this.vHeave -= clamp(k * (most > 0 ? .35 : .18), 0, .9); this.bump = Math.max(this.bump || 0, Math.min(3, .65 + k * (most > 0 ? .8 : .45))); }
      const ru = sp.map((q, i) => { const [fx, rz] = W_POS[i]; return q.rough * waves(this.x + c * fx - s * rz, this.z + s * fx + c * rz); }); // unevenness, felt by the body only
      const y0 = this.y, p0 = this.pitch, o0 = this.roll, rg = this._rg.slice();
      [(ru[0] + ru[1] + ru[2] + ru[3]) / 4, (ru[0] + ru[1] - ru[2] - ru[3]) / 2 / L, (ru[1] + ru[3] - ru[0] - ru[2]) / 2 / TRACK].forEach((q, i) => { this._rg[i] += (q - rg[i]) * Math.min(1, k * 0.4); });
      this._wheelGroundY = gy;
      const F = (gy[0] + gy[1]) * 0.5, R = (gy[2] + gy[3]) * 0.5;
      const y = F * LR / L + R * LF / L;
      const p = Math.atan2(F - R, L);
      const o = Math.atan2((gy[1] + gy[3] - gy[0] - gy[2]) * 0.5, TRACK);

      if (dt && this.y > y + 0.06) {
        this.airborne = true;
        this.vy -= G * dt;
        const ny = this.y + this.vy * dt;
        if (ny <= y) {
          // Touchdown: convert vertical velocity into suspension compression
          const impact = this.vy;
          this.y = y;
          this.vy = 0;
          this.airborne = false;
          if (impact < -0.4) {
            this.vHeave = clamp(this.vHeave + impact * 0.85, -3.5, 2.0);
            const over = this._over && this._over.some(h => h) && Math.abs(this.u) < 8.33; // rolling slowly over a breaker is felt, not heard
            this.bump = Math.max(this.bump || 0, Math.min(over ? .5 : 4, -impact * 0.8));
          }
        } else {
          this.y = ny;
        }
      } else {
        if (dt && this.airborne && this.vy < -0.4) {
          this.vHeave = clamp(this.vHeave + this.vy * 0.85, -3.5, 2.0);
        }
        this.airborne = false;
        this.vy = 0;
        this.y += (y - this.y) * k;
      }

      this.pitch += (p - this.pitch) * k;
      this.roll += (o - this.roll) * k;

      const cg = this.world.ground(this.x, this.z, this.y);
      this.on = cg.on;
      this.surface = cg.walk ? WALK.kind : surfaceProps(cg.on).kind;
      this.wheelsOn = gs.filter(q => q.on).length;
      for (let i = 0; i < 4; i++) {
        this.wMu[i] = sp[i].mu * GRIP * (sp[i].mu < 1 ? OFF : 1);
        this._wCrr = this._wCrr || [0.015, 0.015, 0.015, 0.015];
        this._wCrr[i] = sp[i].crr;
      }

      // Compute individual visual wheel vertical offset relative to the road-fitted chassis plane
      for (let i = 0; i < 4; i++) {
        const [fx, rz] = W_POS[i];
        const planeY = this.y + fx * Math.sin(this.pitch) + rz * Math.sin(this.roll);
        const rel = this.airborne ? -0.11 : clamp(gy[i] - planeY, -0.13, 0.09);
        this.wOff[i] += (rel - this.wOff[i]) * (dt && this.airborne ? Math.min(1, dt * 14) : 1); // on the ground a tire never leaves the surface
      }

      // The body has weight: when the road under it suddenly rises, tilts or drops, the body stays behind and the springs take it up.
      if (dt) {
        const now = this.airborne ? [0, 0, 0] : [this.y - y0, this.pitch - p0, this.roll - o0].map((q, i) => (q + this._rg[i] - rg[i]) / dt), was = this._gv;
        if (!this.airborne) {
          this.vHeave -= clamp(now[0] - was[0], -1.5, 1.5);
          this.vPitch += clamp(now[1] - was[1], -0.8, 0.8);
          this.vRoll -= clamp(now[2] - was[2], -0.8, 0.8);
        }
        if (now[0] - was[0] > 1.5 && !over.some(h => h)) this.bump = Math.max(this.bump || 0, Math.min(2.2, (now[0] - was[0]) * .5)); // a kerb is heard and felt
        this._gv = now;
      }
    }

    step(dt, inp) {
      if (!(dt > 0)) return;
      const clampedDt = Math.min(dt, 0.1);
      // 250 Hz sub-stepping for crisp tire slip & suspension stability
      const n = Math.max(1, Math.ceil(clampedDt / 0.004));
      const h = clampedDt / n;
      for (let i = 0; i < n; i++) this.sub(h, inp);
    }

    _updateSuspension(dt) {
      // Sprung-mass spring-damper ODE (heave, pitch, roll)
      const ch = this.vHeave < 0 ? C_HEAVE * 0.85 : C_HEAVE * 1.15;
      const aHeave = (-K_HEAVE * this.heave - ch * this.vHeave) / (M * 0.88);
      this.vHeave += aHeave * dt;
      this.heave = clamp(this.heave + this.vHeave * dt, -0.095, 0.07);
      // Progressive bump stop
      if (this.heave <= -0.085 && this.vHeave < 0) this.vHeave *= 0.5;

      // Pitch moment: braking (ax < 0) dives nose (+bodyPitch), accel (ax > 0) squats rear (-bodyPitch)
      const pitchMoment = -M * CG_H * this.ax;
      const aPitch = (pitchMoment - K_PITCH * this.bodyPitch - C_PITCH * this.vPitch) / (IZ * 0.92);
      this.vPitch += aPitch * dt;
      this.bodyPitch = clamp(this.bodyPitch + this.vPitch * dt, -0.08, 0.09);

      // Roll moment: right turn (ay > 0) lifts right side (+bodyRoll)
      const rollMoment = M * CG_H * this.ay;
      const aRoll = (rollMoment - K_ROLL * this.bodyRoll - C_ROLL * this.vRoll) / (M * 0.36);
      this.vRoll += aRoll * dt;
      this.bodyRoll = clamp(this.bodyRoll + this.vRoll * dt, -0.115, 0.115);
    }

    _updateGearboxAndEngine(dt, throttle, wheelAvgOmega) {
      if (this.shiftT > 0) this.shiftT = Math.max(0, this.shiftT - dt);
      if (this.shiftCool > 0) this.shiftCool = Math.max(0, this.shiftCool - dt);

      const gearIdx = this.gear + 1; // 0=R, 1=N, 2..6=1st..5th
      const ratio = GEARS[gearIdx] * FINAL;

      // RPM coupled to driven (front) wheels through gear ratio
      const wheelRpm = Math.abs(wheelAvgOmega * ratio) * 60 / (2 * Math.PI);
      const biteRpm = 900 + throttle * 1500; // setting off: the clutch slips until the wheels catch up with the engine
      const launchSlip = Math.abs(this.gear) === 1 && throttle > 0.05 && wheelRpm < biteRpm;
      const clutchTarget = this.gear === 0 || this.shiftT > 0 ? 0
        : launchSlip ? 0.35 + 0.65 * wheelRpm / biteRpm
          : Math.abs(this.u) < 1.2 && throttle < 0.05 ? 0 : 1;
      this.clutch += (clutchTarget - this.clutch) * Math.min(1, dt * 14);

      const freeRpm = IDLE_RPM + throttle * 4800;
      const targetRpm = clamp(
        launchSlip ? biteRpm : wheelRpm * this.clutch + freeRpm * (1 - this.clutch),
        IDLE_RPM, MAX_RPM + 120
      );
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * FLYWHEEL_K);

      // Automatic shifting logic with throttle-dependent shift points & hysteresis
      if (this.autoGear && this.shiftCool <= 0 && this.gear >= 1) {
        const upRpm = 2650 + throttle * 3250;
        const downRpm = 1700 + throttle * 750;
        if (this.gear < 5 && this.rpm > upRpm && this.u > 2.5 && wheelRpm > upRpm * 0.9) {
          this.gear++;
          this.shiftT = 0.14;
          this.shiftCool = 0.45;
        } else if (this.gear > 1 && wheelRpm < downRpm) {
          this.gear--;
          this.shiftT = 0.10;
          this.shiftCool = 0.35;
        }
      }

      // Compute engine torque (with soft rev limiter & engine braking)
      let engTq = 0;
      const activeRatio = GEARS[this.gear + 1] * FINAL;
      if (this.gear !== 0 && this.shiftT <= 0) {
        const maxTq = engineTorque(this.rpm) * POWER * this.power;
        const revCut = this.rpm > MAX_RPM - 150 ? clamp((MAX_RPM - this.rpm) / 150, 0, 1) : 1;
        if (throttle > 0.02) {
          engTq = throttle * maxTq * revCut;
          // Traction control (gentle cut if front wheels spin excessively)
          if (this.tcsCut > 0) engTq *= (1 - this.tcsCut * 0.8);
        } else if (this.clutch > 0.2) {
          // Engine braking torque proportional to RPM
          const eb = -POWER * (8 + 26 * clamp((this.rpm - IDLE_RPM) / (MAX_RPM - IDLE_RPM), 0, 1));
          engTq = eb * this.clutch;
        }
      }

      return engTq * activeRatio * DRIVETRAIN_EFF * (this.gear === 0 ? 0 : launchSlip ? 0.95 : Math.max(0.25, this.clutch));
    }

    sub(dt, inp) {
      const v = Math.abs(this.u);
      const speedLim = Math.min(0.58, 0.045 + Math.atan(8.2 * L / Math.max(4, v * v)));
      const rawSteer = inp.steerAngle !== undefined
        ? clamp(inp.steerAngle, -speedLim, speedLim)
        : (inp.steer || 0) * speedLim;
      const beta = v > 2.5 ? Math.atan2(this.w, v) : 0; // angle between where the car points and where it goes
      this.drift = this.u > 0 ? beta : 0;
      if (inp.steerAngle !== undefined) { this.hold = 0; this.steer += clamp(rawSteer - this.steer, -1.4 * dt, 1.4 * dt); }
      else {
        // A key is on or off, so the input is eased in, faster when parking than at speed.
        const want = inp.steer || 0, ease = want === 0 || want * this.hold < 0 ? 9 : 3.6 + 2.4 / (1 + v * 0.08);
        this.hold += clamp(want - this.hold, -ease * dt, ease * dt);
        // The front wheels follow the way the car really moves, so they catch a slide by themselves. The driver's input is added
        // on top: full input is the angle with the best grip, at any speed.
        const flow = this.u > 0 ? Math.atan2(this.w + this.r * LF, Math.max(this.u, 3)) * clamp((v - 1) / 4, 0, 1) : 0;
        const room = ALPHA_F * 0.92 + 0.42 * clamp(1 - v / 9, 0, 1);
        const aim = clamp(flow + this.hold * room, -LOCK, LOCK);
        this.steer += clamp(aim - this.steer, -4 * dt, 4 * dt);
      }
      if (this.pull && v > 3) this.steer += this.pull * dt * 4; // a bent axle pulls to one side

      // Ackermann front wheel angles
      const sd = Math.sin(this.steer), cd = Math.cos(this.steer);
      if (Math.abs(this.steer) > 1e-4) {
        this.steerL = Math.atan2(L * sd, L * cd + HALF * sd);
        this.steerR = Math.atan2(L * sd, L * cd - HALF * sd);
      } else {
        this.steerL = this.steerR = 0;
      }

      // Input intent: handle automatic R/1 direction swap seamlessly when nearly stopped
      const wantThr = clamp(inp.throttle || 0, 0, 1);
      const wantRev = !!inp.reverse;
      // Space is the handbrake while steering, and simply a full brake when going straight.
      const turning = inp.steerAngle !== undefined || Math.abs(inp.steer || 0) > 0.1 || this.slide, hand = !!inp.hand && (turning || Math.abs(this.u) < 1);
      let brake = clamp(Math.max(inp.brake || 0, inp.hand && !turning ? 1 : 0), 0, 1);
      let throttle = 0;
      this.rev = false; this.heave = wantRev && !wantThr && Math.abs(this.u) < 0.6 ? Math.min(0.5, (this.heave || 0) + dt * 0.4) : Math.max(0, (this.heave || 0) - dt); // backing out of soft ground: more and more until it rolls

      // Whoever brakes to a stop with the reverse key does not roll straight back into the one behind: it takes another press.
      if (!wantRev) this.backAsked = false; this.still = Math.abs(this.u) < 0.3 ? this.still + dt : 0;
      if (wantRev && !this._wasRev && Math.abs(this.u) < 1 || inp.steerAngle !== undefined || this.u < -0.3) this.backAsked = true; this._wasRev = wantRev;
      if (this.autoGear) {
        if (wantRev && !wantThr) {
          if (this.u > 0.8 || !this.backAsked) {
            brake = Math.max(brake, 0.85);
          } else {
            if (this.gear !== -1) { this.gear = -1; this.shiftT = 0.08; }
            throttle = (0.5 + this.heave) * clamp(((HALF > .45 ? 11 : 1.6) - Math.abs(this.u)) / 2, 0, 1); // up to about 38 km/h; a motorbike is only pushed back
            brake = 0;
            this.rev = true;
          }
        } else if (wantThr) {
          if (this.u < -0.8) {
            brake = Math.max(brake, 0.85);
          } else {
            if (this.gear < 1) { this.gear = 1; this.shiftT = 0.08; }
            throttle = wantThr;
          }
        } else if (this.gear === -1 && this.u >= -0.2) {
          this.gear = 1;
        }
      } else {
        // Manual transmission mode
        if (wantThr && this.gear !== 0) throttle = wantThr;
        if (wantRev) {
          if (this.gear === -1 && this.u <= 0.5) { throttle = Math.max(throttle, 0.85); brake = 0; }
          else brake = Math.max(brake, 0.85);
        }
        this.rev = this.gear === -1;
      }

      if (this.dry) throttle = Math.abs(this.u) < 4.2 ? Math.min(throttle, 0.35) : 0; // the last drops: just enough to roll to a pump
      if (brake > 0.3) throttle = 0; // the brake always wins over the throttle
      // Pedals: a foot needs time to press them, so a short tap is gentle and a long press is full
      this.thr = throttle = this.thr + clamp(throttle - this.thr, -9 * dt, 5 * dt);
      this.brk = brake = this.brk + clamp(brake - this.brk, -7 * dt, (brake > 0.95 ? 8 : 4.5) * dt);
      this.handForce = clamp((this.handForce || 0) + (hand ? 9 : -10) * dt, 0, 1);
      this.hand = hand;

      // Engine + gearbox total drive torque to all four wheels
      const om = this.omega, avgFrontOmega = (om[0] + om[1]) * 0.5 * (1 - DRIVE_R) + (om[2] + om[3]) * 0.5 * DRIVE_R; // middle differential
      const axleDriveTq = this._updateGearboxAndEngine(dt, throttle, avgFrontOmega);

      // Dynamic 4-corner normal loads (weight transfer from ax, ay + suspension heave)
      const heaveDelta = this.airborne ? -M * G : -K_HEAVE * this.heave;
      const dLong = (M * this.ax * CG_H) / L; // +ax loads rear (+), unloads front (-)
      const dLatF = (M * this.ay * CG_H * ROLL_SHARE_F) / TRACK; // +ay (right turn) loads left (+)
      const dLatR = (M * this.ay * CG_H * (1 - ROLL_SHARE_F)) / TRACK;
      const baseF = (M * G * LR / L - dLong + heaveDelta * LR / L) * 0.5;
      const baseR = (M * G * LF / L + dLong + heaveDelta * LF / L) * 0.5;
      this.wFz[0] = this.airborne ? 0 : Math.max(0, baseF + dLatF); // FL (left gets loaded turning right)
      this.wFz[1] = this.airborne ? 0 : Math.max(0, baseF - dLatF); // FR
      this.wFz[2] = this.airborne ? 0 : Math.max(0, baseR + dLatR); // RL
      this.wFz[3] = this.airborne ? 0 : Math.max(0, baseR - dLatR); // RR

      // Brake bias: 68% front, 32% rear. Max total ~9800 Nm (~32 kN force)
      const totalBrakeTq = brake * BRAKE;
      const brakeBiasF = 0.68, brakeBiasR = 0.32;
      let anyAbs = false, maxFrontSpin = 0, maxLongSlip = 0, maxLatSlip = 0;

      // Sum forces & yaw torque from all 4 tires
      let sumFx = 0, sumFy = 0, sumMz = 0;
      const wSteers = [this.steerL, this.steerR, 0, 0];

      // Traction control: stops wheelspin when driving straight, but lets the rear wheels spin to keep a slide going
      const allow = Math.abs(this.drift) > 0.1 || hand ? 0.55 : 0.17;
      for (let i = 0; i < 4; i++) if (throttle > 0.2 && this.gear >= 1) maxFrontSpin = Math.max(maxFrontSpin, (this.omega[i] * RW - this.u) / Math.max(v, 3));
      this.tcs = maxFrontSpin > allow;
      this.tcsCut = clamp(this.tcsCut + (this.tcs ? 14 : -7) * dt, 0, 1);

      const lowSpeedBlend = clamp((v - 1.2) / 2.8, 0, 1);
      for (let i = 0; i < 4; i++) {
        const [fx, rz] = W_POS[i];
        const dSteer = wSteers[i];
        const cw = Math.cos(dSteer), sw = Math.sin(dSteer);
        const fz = this.wFz[i];
        const isFront = i < 2;

        // Wheel-hub velocity in car frame -> wheel frame
        const vxCar = this.u - this.r * rz;
        const vyCar = this.w + this.r * fx;
        const vxW = vxCar * cw + vyCar * sw;
        const vyW = -vxCar * sw + vyCar * cw;

        // Load-sensitive peak grip (higher load slightly lowers mu_eff)
        const loadRatio = fz / STATIC_FZ[i];
        const muEff = this.wMu[i] * (isFront ? 1 : this.slide ? 0.8 : 1.05) * clamp(1.03 - 0.07 * (loadRatio - 1), 0.8, 1.08);
        const peakF = muEff * fz;

        // Longitudinal slip ratio (regularized at very low speed)
        const wheelV = this.omega[i] * RW;
        const denom = Math.max(Math.abs(vxW), Math.abs(wheelV), 1.25);
        const kappa = clamp((wheelV - vxW) / denom, -2, 2);

        // Tire slip angle
        const alpha = Math.atan2(vyW, Math.max(Math.abs(vxW), 1.1));

        // Grip is shared between pushing and turning: a wheel that is locked or spinning has little left to hold the car sideways
        const sk = kappa / KAPPA, sa = Math.tan(clamp(alpha, -1.4, 1.4)) / (isFront ? ALPHA_F : ALPHA_R), slide = Math.hypot(sk, sa);
        const per = slide > 0.01 ? grip(slide) / slide : TC * TB; // force per unit of slip
        const fxW = peakF * per * sk, fyW = -peakF * per * sa;
        this.wSkid[i] = fz > 50 ? slide * lowSpeedBlend : 0;

        // Track slips for audio/telemetry (skip when nearly parked)
        const absK = Math.abs(kappa) * lowSpeedBlend;
        const absA = Math.abs(alpha) * lowSpeedBlend;
        this.wSlip[i] = absK;
        this.wLat[i] = absA;
        if (absK > maxLongSlip) maxLongSlip = absK;
        if (absA > maxLatSlip) maxLatSlip = absA;

        const driveTq = axleDriveTq * 0.5 * (isFront ? 1 - DRIVE_R : DRIVE_R);

        let brkTq = isFront ? totalBrakeTq * brakeBiasF * 0.5 : totalBrakeTq * brakeBiasR * 0.5;
        // Handbrake locks rear wheels directly (bypasses ABS for drifts/handbrake turns)
        const rearHand = this.handForce > 0 && !isFront;
        if (rearHand) brkTq += 1100 * SIZE * (RW / 0.3) * this.handForce;
        else if (brake > 0.1 && v > 2.8 && kappa < -0.11) {
          // ABS modulation prevents lockup while braking hard
          brkTq *= clamp(1 - (-kappa - 0.11) / 0.08, 0.1, 1);
          anyAbs = true;
        }

        // Semi-implicit wheel spin update (brake torque can only oppose & stop spin, never reverse)
        const soft = 1 + dt * RW * RW * peakF * per / (KAPPA * denom * IW); // keeps the wheel's speed from jumping around the right value
        const crr = (this._wCrr ? this._wCrr[i] : 0.015);
        const rollTq = Math.sign(this.omega[i]) * fz * crr * RW;
        {
          this.omega[i] += (driveTq - fxW * RW - rollTq) / IW * dt / soft;
          if (brkTq > 0) {
            this.omega[i] -= Math.sign(this.omega[i]) * Math.min(brkTq / IW * dt / soft, Math.abs(this.omega[i]));
          }
          // Keep wheel speed synced gracefully at crawl when rolling freely
          if (throttle < 0.02 && brake < 0.05 && Math.abs(vxW) < 2.2) {
            this.omega[i] += (vxW / RW - this.omega[i]) * Math.min(1, dt * 18);
          }
        }
        this.wheelRot[i] = (this.wheelRot[i] - this.omega[i] * dt) % (Math.PI * 2);

        // Rotate tire force back into car frame
        const fxC = fxW * cw - fyW * sw;
        const fyC = fxW * sw + fyW * cw;
        sumFx += fxC;
        sumFy += fyC;
        sumMz += fx * fyC - rz * fxC;
      }

      this.abs = anyAbs;
      this.slipLong = maxLongSlip;
      this.slipLat = maxLatSlip;
      this.slip = Math.max(maxLongSlip * 0.65, maxLatSlip);

      // Gravity along road pitch + aerodynamic drag + rolling resistance
      const gravX = -M * G * Math.sin(this.pitch), gravY = -M * G * Math.sin(this.roll) * clamp(Math.abs(this.drift) * 4, 0, 1); // downhill; down a sideways slope only while the tires slide
      const aeroX = -AERO_K * this.u * Math.abs(this.u);
      const totalFx = sumFx + gravX + aeroX + (this.push || 0);

      // Integrate chassis accelerations & velocities
      const prevU = this.u, prevW = this.w;
      const du = (totalFx / M + this.r * this.w) * dt;
      const dw = ((sumFy + gravY) / M - this.r * this.u) * dt;
      // Staying in control: unless the handbrake has started a slide, the car turns exactly as much as it is steered, up to what
      // the tires can hold, and never steps out of line - also at high speed, over bumps and while braking.
      const free = inp.steerAngle === undefined && this.u > 0;
      if (hand && Math.abs(this.hold) > 0.2 && this.u > 6) { this.slide = true; this.slideT = 0.7; }
      else if (!hand && ((this.slideT -= dt) < 0 && Math.abs(this.drift) < 0.09 || this.u < 4)) this.slide = false;
      if (free && !this.airborne) {
        const m = (this.wMu[0] + this.wMu[1] + this.wMu[2] + this.wMu[3]) / 4, k = clamp((v - 2) / 5, 0, 1);
        if (!this.slide) {
          const turn = this.hold * Math.min(v / (5.2 * L / 2.45), m * G * 0.93 / Math.max(v, 1));
          sumMz += (IZ * 9 * (turn - this.r) - sumMz * 0.8) * k;
          sumFy -= M * 5 * (this.w + turn * v * 0.012) * k;
        }
        sumFx -= M * 3.2 * brake * k;
      }
      // Slide help: beyond about 35 degrees the car is turned back gently, and with the wheel released a slide calms down
      const over = Math.abs(this.drift) > 0.6 ? this.drift - 0.6 * Math.sign(this.drift) : 0;
      if (this.u > 0 && inp.steerAngle === undefined) sumMz += IZ * clamp(v / 8, 0, 1) * (over * 16 - (over ? 2.2 : 0) * this.r - 1.6 * (1 - Math.abs(this.hold)) * this.r);
      // Power slide: once the tail is out, throttle and steering into the bend hold it there; more steering means more angle
      const into = this.slide ? -this.drift * Math.sign(this.hold) : 0; // above 0: the nose points into the bend that is being steered
      const power = this.u > 5 && inp.steerAngle === undefined ? clamp((into - 0.15) / 0.12, 0, 1) * clamp((throttle - 0.3) / 0.4, 0, 1) * Math.abs(this.hold) : 0;
      this.push = M * 1.5 * power; // keeps the speed up during a slide
      if (power > 0) sumMz += (IZ * 6 * (this.ay / v + 2.6 * (this.drift + Math.sign(this.hold) * (0.2 + 0.28 * Math.abs(this.hold))) - this.r) - sumMz * 0.75) * power;
      const dr = (sumMz / IZ) * dt;

      // Blend kinematic bicycle motion at very low speed to prevent micro-wobble/jitter when parking
      const uRaw = this.u + du;
      const held = throttle < 0.02 && !wantRev && (brake > 0.05 || hand) && Math.abs(uRaw) < 0.35
        || throttle < 0.02 && !wantRev && Math.abs(uRaw) < 0.12 && Math.abs(Math.sin(this.pitch)) < 0.025;
      if (held) {
        this.u = 0;
        this.w = 0;
        this.r = 0;
        this.omega[0] = this.omega[1] = this.omega[2] = this.omega[3] = 0;
      } else {
        this.u = uRaw;
        const rk = this.u / L * Math.tan(this.steer);
        const wk = rk * LR;
        this.w = (this.w + dw) * lowSpeedBlend + wk * (1 - lowSpeedBlend);
        this.r = (this.r + dr) * lowSpeedBlend + rk * (1 - lowSpeedBlend);
      }

      // Smooth chassis accelerations for weight transfer & suspension feel
      const instAx = (this.u - prevU) / dt - this.r * prevW + G * Math.sin(this.pitch); // what the tyres push, which is what loads the springs
      const instAy = (this.w - prevW) / dt + this.r * prevU + G * Math.sin(this.roll) * clamp(Math.abs(this.drift) * 4, 0, 1);
      this.ax += (clamp(instAx, -16, 14) - this.ax) * Math.min(1, dt * 11);
      this.ay += (clamp(instAy, -16, 16) - this.ay) * Math.min(1, dt * 11);

      // Integrate world position & heading
      const c = Math.cos(this.a), n = Math.sin(this.a);
      this.x += (this.u * c - this.w * n) * dt;
      this.z += (this.u * n + this.w * c) * dt;
      this.a += this.r * dt;
      this.odo += this.u * dt;

      // Collisions, ground contact & spring-damper chassis motion
      this.collide();
      this.strike(dt);
      this.stand(Math.min(1, dt * 45), dt);
      this._updateSuspension(dt);
    }

    // Whoever moves (life.js) is met as a body with a weight of its own, not as a wall. Both sides keep their momentum: p = m v before and after.
    // The bodies move along in every small physics step, so nothing is jumped over at speed.
    strike(dt) {
      const B = this.world.moving; if (!B || !B.length) return;
      const [f, b, hw] = BOX, HL = (f + b) / 2, off = (f - b) / 2;
      for (let q = 0; q < B.length; q++) {
        const o = B[q]; if (o.off) continue; o.x += o.vx * dt; o.z += o.vz * dt;
        const c = Math.cos(this.a), n = Math.sin(this.a), X = o.x - (this.x + c * off), Z = o.z - (this.z + n * off), reach = HL + hw + o.reach;
        if (X * X + Z * Z > reach * reach || this.y > o.y + o.h || this.y + HIGH < o.y) continue;
        const lx = X * c + Z * n, lz = -X * n + Z * c; let nx, nz, pen, px, pz; // nx, nz: from the body to the car
        if (o.r) { // a person or a small animal: a circle against the car's outline
          const ex = clamp(lx, -HL, HL), ez = clamp(lz, -hw, hw), dx = lx - ex, dz = lz - ez, d = Math.hypot(dx, dz); let ux, uz;
          if (d > 1e-6) { if (d >= o.r) continue; pen = o.r - d; ux = -dx / d; uz = -dz / d; } else { const sx = HL - Math.abs(lx), sz = hw - Math.abs(lz); if (sx < sz) { pen = sx + o.r; ux = lx < 0 ? 1 : -1; uz = 0; } else { pen = sz + o.r; ux = 0; uz = lz < 0 ? 1 : -1; } }
          nx = ux * c - uz * n; nz = ux * n + uz * c; px = ex; pz = ez;
        } else { // a vehicle or a big animal: two turned boxes, compared along the sides of both
          const C = Math.cos(o.a), S = Math.sin(o.a), k = Math.abs(c * C + n * S), m = Math.abs(c * S - n * C), D = [HL + o.L * k + o.w * m - Math.abs(lx), hw + o.L * m + o.w * k - Math.abs(lz), o.L + HL * k + hw * m - Math.abs(X * C + Z * S), o.w + HL * m + hw * k - Math.abs(-X * S + Z * C)];
          let i = 0; for (let j = 1; j < 4; j++) if (D[j] < D[i]) i = j; if (D[i] <= 0) continue; pen = D[i]; const ax = i === 0 ? c : i === 1 ? -n : i === 2 ? C : -S, az = i === 0 ? n : i === 1 ? c : i === 2 ? S : C, sg = X * ax + Z * az > 0 ? -1 : 1;
          nx = ax * sg; nz = az * sg; px = clamp(lx, -HL, HL); pz = clamp(lz, -hw, hw);
        }
        const share = o.fixed ? 0 : clamp(M / (M + o.m), 0, 1), stay = pen * (1 - share); this.x += nx * stay; this.z += nz * stay; if (!o.fixed) { const px = nx * (pen - stay), pz = nz * (pen - stay); o.x -= px; o.z -= pz; o.qx -= px; o.qz -= pz; o.moved = true; } // q: how far it was pushed
        let gx = this.u * c - this.w * n, gz = this.u * n + this.w * c; const rx = c * px - n * pz, rz = n * px + c * pz, vn = (gx - this.r * rz - o.vx) * nx + (gz + this.r * rx - o.vz) * nz; if (vn >= 0) continue;
        const hit = momentum(M, o.fixed && o.m > M * .34 ? 1e9 : o.m, -vn); gx += nx * hit.du; gz += nz * hit.du; if (!o.fixed) { o.vx -= nx * hit.dv; o.vz -= nz * hit.dv; }
        const was = this.u; this.u = gx * c + gz * n; this.w = -gx * n + gz * c; if (hit.light && was * this.u < 0) this.u = 0; // something light never throws the car back
        this.r += clamp((rx * nz - rz * nx) * hit.J / IZ, -1.2, 1.2) * (hit.light ? .4 : 1); this.knocks++;
        if (hit.du > .25) { const fx = nx * c + nz * n, fy = -nx * n + nz * c; this.vPitch += clamp(-fx * hit.du * .12, -.8, .8); this.vRoll += clamp(fy * hit.du * .16, -1, 1); }
        this.shock(hit.J, -vn, hit.du, this.x + rx, this.z + rz, o.kind, o.n); if (o.hit) o.hit(-nx, -nz, -vn, hit);
      }
    }
    // Remembers the hardest blow since the last picture, for the sound and the dust. Small scrapes leave no trace.
    shock(J, u, du, x, z, kind, n) { if (u < SCRAPE) return; if (!this.crash || J > this.crash.J) this.crash = { J, u, du, x, z, kind, n }; if (du > .4) this.bump = Math.max(this.bump || 0, du); }

    // Walls, posts, dividers and parked vehicles: these do not give way. The car crumples and slides along them; it hardly springs back.
    collide() {
      const c = Math.cos(this.a), n = Math.sin(this.a);
      for (const [f, rz, RAD] of PROBES) {
        const px = this.x + c * f - n * rz;
        const pz = this.z + n * f + c * rz;
        for (const s of this.world.solidsAt(px, pz) || NONE) {
          if (this.y > s.y1 || this.y + HIGH < s.y0) continue;
          const dx = s.bx - s.ax, dz = s.bz - s.az;
          const t = clamp(((px - s.ax) * dx + (pz - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          const ex = px - s.ax - dx * t, ez = pz - s.az - dz * t;
          const d = Math.hypot(ex, ez);
          if (d >= RAD || d < 1e-6) continue;

          const nx = ex / d, nz = ez / d;
          const pen = RAD - d;
          this.x += nx * pen;
          this.z += nz * pen;

          let gx = this.u * c - this.w * n, gz = this.u * n + this.w * c;
          const vn = gx * nx + gz * nz;
          if (vn < 0) {
            this.hits++;
            const impact = -vn;

            const rest = impact < SCRAPE ? 0 : 0.06; // metal folds: only a trace of the speed comes back
            const jn = -(1 + rest) * vn;
            this.shock(M * jn, impact, impact, px, pz, "wall");
            gx += jn * nx;
            gz += jn * nz;

            // Tangential wall scraping friction
            const tx = -nz, tz = nx;
            const vt = gx * tx + gz * tz;
            const scrape = Math.min(Math.abs(vt), jn * 0.18);
            gx -= Math.sign(vt) * scrape * tx;
            gz -= Math.sign(vt) * scrape * tz;

            this.u = gx * c + gz * n;
            this.w = -gx * n + gz * c;

            // Lever-arm yaw impulse from contact point relative to CG
            const rx = px - this.x, rzW = pz - this.z;
            const torque = rx * (jn * nz) - rzW * (jn * nx);
            this.r += clamp(torque * 0.28, -1.2, 1.2);

            // Feed collision shock into suspension pitch/roll
            const localFx = nx * c + nz * n, localFy = -nx * n + nz * c;
            this.vPitch += clamp(-localFx * impact * 0.12, -0.8, 0.8);
            this.vRoll += clamp(localFy * impact * 0.16, -1.0, 1.0);
          }
        }
      }
    }
  }

  const LOOK = [2, 0.4]; // how far ahead the autopilot aims: metres, and metres for each m/s. Longer cuts tight corners.
  const SIDES = [0, -0.5, 0.5, -1, 1, -1.5, 1.5, -2, 2, -2.6, 2.6, -3.3, 3.3]; // metres beside the line that the autopilot tries to get past somebody; left first
  class Pilot { // follows a line of points smoothly within tire grip limits
    constructor(car, line) {
      this.car = car; this.line = line; this.i = 0; this.done = false; this.tries = 0; this.from = 0;
      this.side = 0; this.block = 0; this.think = 0; this.backs = 0; this.push = 0; this.road = null; this.wall = 1e9; this.crowd = false; // getting past whoever stands in the way
      this.bad = []; this.best = 0; this.lost = this.stay = 0; // sides that led to a wall; how far it has come; seconds it has stood, and seconds it has come no further
      let b = 1e9;
      line.forEach((p, i) => {
        const d = Math.hypot(p.x - car.x, p.z - car.z) + Math.abs(p.y - car.y) * 2;
        if (d < b) { b = d; this.i = i; }
      });
    }
    // The way the car will really take, steered in thought as control() does it: a list of [x, z, heading, metres from here]. side: metres beside the line.
    ahead(side, far) {
      const t = this.car, P = this.line, out = [], look = LOOK[0] + Math.abs(t.u) * LOOK[1]; let x = t.x, z = t.z, a = t.a, i = this.i, s = 0;
      while (s <= far) {
        out.push([x, z, a, s]); const D = p => Math.hypot(p.x - x, p.z - z), h = s < 12 ? 0.7 : 1.5;
        while (i < P.length - 2 && D(P[i + 1]) <= D(P[i])) i++; if (i >= P.length - 2) break;
        let k = i; while (k < P.length - 1 && D(P[k]) < look) k++;
        const [px, pz] = this.beside(k, side), e = Math.atan2(pz - z, px - x) - a, tn = Math.tan(clamp(Math.atan(2 * L * Math.sin(e) / Math.max(3, Math.hypot(px - x, pz - z))), -0.55, 0.55)), b = Math.atan(LR / L * tn);
        x += Math.cos(a + b) * h; z += Math.sin(a + b) * h; a += h * tn / L * Math.cos(b); s += h;
      }
      return out;
    }
    beside(k, side) { const P = this.line, p = P[k]; if (!side) return [p.x, p.z]; const q = P[Math.max(0, k - 1)], n = P[Math.min(P.length - 1, k + 1)], l = Math.hypot(n.x - q.x, n.z - q.z) || 1; return [p.x - (n.z - q.z) / l * side, p.z + (n.x - q.x) / l * side]; }
    // How many metres of that way are free before the car would touch something (hl, hw: half its length and width)? 1e9: it is not in the way.
    // What already stands beside the car counts only if driving on would press harder against it.
    room(x, z, a, hl, hw, margin = 0.15, road = this.road ||= this.ahead(this.side, 14 + Math.abs(this.car.u) * 2.2)) {
      const [f, b, w] = BOX, HL = (f + b) / 2, off = (f - b) / 2, C = Math.cos(a), S = Math.sin(a), reach = HL + w + hl + hw + margin; let first = 0; const near = this.lost > 8 ? 0.2 : 0.06; if (this.lost > 8) margin = 0; // after a long wait it squeezes past what stands close beside it
      for (let n = 0; n < road.length; n++) {
        const q = road[n], c = Math.cos(q[2]), s = Math.sin(q[2]), X = x - q[0] - c * off, Z = z - q[1] - s * off; if (X * X + Z * Z > reach * reach) continue;
        const k = Math.abs(c * C + s * S), m = Math.abs(c * S - s * C);
        const deep = margin + Math.min(HL + hl * k + hw * m - Math.abs(X * c + Z * s), w + hl * m + hw * k - Math.abs(-X * s + Z * c), hl + HL * k + w * m - Math.abs(X * C + Z * S), hw + HL * m + w * k - Math.abs(-X * S + Z * C));
        if (deep > 0 && !n) first = deep + near; else if (deep > first) return Math.max(0, q[3] - 0.7);
      }
      return 1e9;
    }
    // The same for walls, posts and the edge of the street
    walls(road) {
      const W = this.car.world; let y = this.car.y;
      for (const [x, z, a, s] of road) {
        if (!s) continue; const c = Math.cos(a), n = Math.sin(a);
        if (W.ground) { const g = W.ground(x, z, y + 1).y; if (Math.abs(g - y) > 0.5) return s; y = g; }
        if (W.edge && W.edge(x, z) > 0.8) return s;
        for (const [f, w, R] of PROBES) { const px = x + c * f - n * w, pz = z + n * f + c * w; for (const q of W.solidsAt(px, pz) || NONE) { if (y > q.y1 || y + HIGH < q.y0) continue; const dx = q.bx - q.ax, dz = q.bz - q.az, k = clamp(((px - q.ax) * dx + (pz - q.az) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(px - q.ax - dx * k, pz - q.az - dz * k) < R + (s < 1.5 ? 0.03 : 0.15)) return s; } }
      }
      return 1e9;
    }
    // Which way past whoever stands in front? Gives the free metres of the best one and remembers it in side.
    choose() {
      const M = this.car.world.moving || []; let best = -1, side = 0, free = 0, here = 0;
      for (const o of SIDES) {
        const road = this.ahead(o, 13); let r = Math.min(13, o || this.offset > 0.4 ? this.walls(road) : 13); // the line itself is known to be free of walls
        for (const m of M) if (r > 0 && m.kind !== "cone" && Math.abs(m.y - this.car.y) < 3) r = Math.min(r, this.room(m.x, m.z, m.a, m.r || m.L, m.r || m.w, 0.12, road));
        if (o === this.side) here = r; const v = r - Math.abs(o) * (o > 0 ? 1.1 : 0.8) - Math.abs(o - this.side) * 0.6 - (this.bad.includes(o) ? 6 : 0); /* rather to the left, and not again where a wall was */ if (v > best) { best = v; side = o; free = r; }
      }
      if (free > 5 || free > here + 1.5) { this.side = side; this.road = null; } // also when no way is free but this one ends sooner
      this.wall = this.backs < 3 && (this.side || this.offset > 0.4) ? /* after three times it feels its way along */ this.walls(this.ahead(this.side, 13)) : 1e9; return free;
    }
    get stuck() { return this.lost > 40 || this.stay > 150; } // red lights not counted
    control(dt = 1 / 60) {
      this.road = null; const t = this.car, P = this.line, D = p => Math.hypot(p.x - t.x, p.z - t.z);
      while (this.i < P.length - 2 && D(P[this.i + 1]) <= D(P[this.i])) this.i++;
      this.done = this.i >= P.length - 8;
      const a0 = P[this.i], a1 = P[Math.min(P.length - 1, this.i + 1)];
      const sl = Math.hypot(a1.x - a0.x, a1.z - a0.z) || 1;
      this.offset = Math.abs((t.x - a0.x) * (a1.z - a0.z) - (t.z - a0.z) * (a1.x - a0.x)) / sl;
      if (this.tries && this.i > this.from + 8) this.tries = 0; // past the tight spot
      const close = this.tries % 2 === 0 && this.tries > 0, look = (LOOK[0] + Math.abs(t.u) * LOOK[1]) * (close ? 0.5 : 1);
      let k = this.i;
      while (k < P.length - 1 && D(P[k]) < look) k++;
      const [aimX, aimZ] = this.beside(k, this.side), aim = Math.hypot(aimX - t.x, aimZ - t.z), ang = wrap(Math.atan2(aimZ - t.z, aimX - t.x) - t.a);
      let want = 99, far = 0;
      for (let j = this.i; j < P.length - 1 && far < 130; j++) {
        want = Math.min(want, Math.sqrt(Math.max(P[j].v, 1.5) ** 2 + 2 * 2.2 * far)); // never slower than a walk, or a light vehicle stops in the sand
        far += Math.hypot(P[j + 1].x - P[j].x, P[j + 1].z - P[j].z);
      }
      want = Math.min(want, Math.sqrt(2 * 2.2 * Math.max(0, (P.length - 6 - this.i) * 2)), Math.sqrt(2 * 2.6 * Math.max(0, (t.world.gap ?? 1e9) - (this.lost > 20 ? 0.2 : this.lost > 8 ? 0.7 : 2.2) /* closer after a long wait; 0.9 m are always left */)), Math.sqrt(2 * 2.6 * Math.max(0, this.wall - 1))); // and stop behind whoever is in the way
      const S = t.world.signals, slow = t.world.slowFor; if (slow) want = Math.min(want, slow(t.x, t.z, t.a, t.u, 5.2)); // over speed breakers at 19 km/h
      this.waits = false; if (S && S.facing) { const A = S.facing(t.x + Math.cos(t.a) * BOX[0], t.z + Math.sin(t.a) * BOX[0], t.a, t.y, 60), room = S.gap - 0.6; if (A) { const l = S.light(A); if (l !== "green" && room > (Math.abs(t.u) < 1.5 ? -3 : -1.5) /* who stands a little over the line still waits */ && !(l === "amber" && room < t.u * t.u / 6)) { want = Math.min(want, Math.sqrt(4.4 * Math.max(0, room))); this.waits = room < 40; } } }
      // Somebody stands in the way and does not go on, and it is no queue at a red light: go round, or back up a little to make room for that.
      const who = (t.world.gap ?? 1e9) < 9 && t.world.ahead; if (this.i > this.best + 2) { this.best = this.i; this.lost = this.stay = 0; this.backs = 0; if (this.bad.length) this.bad = []; } else if (!this.waits && !(who && who.queue)) { this.stay += dt; this.lost = t.u > 0.8 ? Math.max(0, this.lost - dt * 2) : this.lost + dt; }
      this.backs = Math.max(0, this.backs - dt * 0.07); if (this.side) want = Math.min(want, this.backs > 3 ? 1.5 : 3.5); this.wall -= Math.max(0, t.u) * dt; this.block = (who && !who.queue && who.v < 1 && Math.abs(t.u) < 4 || this.wall < 2.5) && !this.waits ? this.block + dt : Math.max(0, this.block - dt * (Math.abs(t.u) > 0.5 ? 0.5 : 0.1));
      this.crowd = this.block > (this.crowd ? 1 : 3.5); if (this.crowd && t.world.folk < 4) want = Math.min(want, 1.3); // people around the car: on at a walk, and they step aside
      if ((this.think -= dt) < 0 && !(this.back > 0) && (this.block > 0.8 || this.side || this.wall < 1e8)) {
        this.think = 0.3; const free = this.choose();
        if (free <= 5 && this.block > 3 && Math.abs(t.u) < 0.35 && this.backs < 4 && Math.min(t.world.gap ?? 1e9, this.wall) < 4) { this.backs++; if (this.wall < 4 && this.side) { this.bad.push(this.side); this.side = 0; this.road = null; } this.block = 1; this.back = 1.6 + this.backs * 0.4; this.straight = true; }
      }
      // Pressed against something: back up a little with the wheels turned the other way, then try again.
      if (this.back > 0) {
        this.back -= dt * clamp(Math.abs(t.u), 0.4, 1); /* a loaded lorry takes longer over the same distance */ const c = Math.cos(t.a), s = Math.sin(t.a); for (let n = 0; n < 12 && this.i > 0 && D(P[this.i - 1]) < D(P[this.i]); n++) this.i--; // it stands farther back now: aim from there, not across the corner
        if ((t.world.moving || []).some(m => { const X = m.x - t.x, Z = m.z - t.z, F = X * c + Z * s; return F < 0 && F > -LR - 3 && Math.abs(-X * s + Z * c) < 1.2 && Math.abs(m.y - t.y) < 3; })) this.back = 0;
        if (this.straight && (!((t.world.gap ?? 1e9) < 7 || this.wall < 4) || this.walls([[t.x - c * 0.8, t.z - s * 0.8, t.a, 1]]) < 9)) this.back = 0; // the way is free again, or a wall behind
        if (!(this.back > 0)) { this.think = 0; this.held = 0; }
        return { throttle: 0, brake: 0, reverse: t.u > -1.8, steerAngle: close || this.straight ? 0 : clamp(-ang * 1.5, -0.5, 0.5) };
      }
      this.held = !this.done && want > 1 && !this.waits && Math.abs(t.u) < 0.35 ? (this.held || 0) + dt : 0;
      if (this.held > 1.8) { this.held = 0; this.tries++; this.from = this.i; this.back = 2.2 + Math.min(this.tries - 1, 3) * 0.8; this.straight = false; } // the same move again would end the same way: every second time straight back, then close along the line
      const e = want - t.u; this.push = e > 0.8 && t.u < 1.2 && want > 1 ? Math.min(1, this.push + dt * 0.5) : Math.max(0, this.push - dt); // more and more until it rolls: a loaded lorry in the sand
      return {
        throttle: this.done ? 0 : clamp(e * 0.2 + (e > 0 ? this.push : 0), 0, this.push ? 1 : 0.6),
        brake: this.done ? 1 : Math.max(e < -0.3 ? clamp(-e * 0.3, 0, 1) : 0, want < 0.3 && Math.abs(t.u) < 1.5 ? 0.35 : 0), // and stand still, not creep
        steerAngle: Math.atan(2 * L * Math.sin(ang) / Math.max(close ? 1.5 : 3, aim))
      };
    }
  }

  const api = { Car, Pilot, setSpec, MASS, SCRAPE, momentum, get mass() { return M; }, get box() { return BOX; }, get body() { return { LF, LR, PROBES, LOOK, HIGH }; } }; setSpec();
  if (typeof module !== "undefined") module.exports = api; else root.CarSim = api;
})(typeof window !== "undefined" ? window : globalThis);
