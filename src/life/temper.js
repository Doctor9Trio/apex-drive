// TEMPER: what the player's horn does to everybody who hears it. No graphics and no sound, so it can be tested on its own (check-temper.js).
//   Horn   - the button: how long it is held, how often it was pressed in the last five seconds, and where it points (the hornEvent)
//   reach  - how strongly somebody at a point hears it: a cone ahead of the car, and a small circle all round
//   feel   - the irritationMeter (0 to 100) of one driver or walker: fills when a car that cannot move anyway keeps hooting, empties in the quiet
//   tantrum- what somebody at the end of their patience does, for how long, and how long they then keep the peace
(function (root) {
  "use strict";
  const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, R = Math.random;
  const RULE = {
    window: 5, free: 2, perHonk: 9, perSecond: 12, longAfter: .7, // the first two hoots in five seconds annoy nobody; one second of blowing counts after 0.7 s
    onOpenRoad: .15, quiet: 2, decay: 6, decayGreen: 20,          // points a second, once the horn has been silent for two seconds, or at once when the light turns green
    level1: 40, level2: 75, leave1: 30, leave2: 55,
    cone: Math.cos(55 * Math.PI / 180), round: 6, roundJam: 12, blow: .6, crawl: .6, folk: 26, cars: 55, // metres: all round (in a jam also the ones behind), for people and animals, at most for vehicles
    atOnce: 2, rest: 30 };

  class Horn {
    constructor() { this.on = false; this.hold = 0; this.quiet = 99; this.times = []; this.now = 0; this.seq = 0; this.x = this.z = this.u = 0; this.dx = 1; this.dz = 0; this.fresh = false; this.polite = false; this.dt = 0; this.long = 0; this.jam = false; }
    // polite: hooted by the autopilot; it asks for room but makes nobody angry
    press(on, polite = false) { if (on === this.on) return; this.on = on; this.polite = polite; if (on) { this.hold = this.long = 0; this.seq++; this.fresh = true; if (!polite) this.times.push(this.now); } }
    get playerHonkSpamCount() { return this.times.length; }
    // The hornEvent of this moment: position, forward vector, how long it has been held and how often it was pressed.
    get hornEvent() { return { x: this.x, z: this.z, dx: this.dx, dz: this.dz, duration: this.hold, frequency: this.times.length / RULE.window, active: this.on }; }
    tick(dt, car) { this.now += dt; this.dt = dt; this.x = car.x; this.z = car.z; this.u = Math.abs(car.u); this.dx = Math.cos(car.a); this.dz = Math.sin(car.a); if (this.on) { this.hold += dt; this.quiet = 0; if (!this.polite && (this.long += dt) > RULE.blow) { this.long -= RULE.blow; this.times.push(this.now); } /* leaning on the horn counts as hooting again and again */ } else this.quiet += dt; while (this.times.length && this.now - this.times[0] > RULE.window) this.times.shift(); }
    // Call when everybody has heard it: one press counts once.
    done() { this.fresh = false; }
    // Points of anger this frame, for somebody who stands right next to it.
    get anger() { if (this.polite) return 0; return (this.fresh && this.times.length > RULE.free ? RULE.perHonk : 0) + (this.on && this.hold > RULE.longAfter ? RULE.perSecond : 0) * this.dt; }
  }
  // 0: does not hear it as meant for them; up to 1: right in front of the bumper
  const reach = (h, x, z, vehicle) => { const X = x - h.x, Z = z - h.z, d = hyp(X, Z), far = vehicle ? Math.min(RULE.cars, 26 + 1.2 * h.u) : RULE.folk; if (d > far) return 0; if (d > (h.jam ? RULE.roundJam : RULE.round) && (X * h.dx + Z * h.dz) / d < RULE.cone) return 0; return clamp(1 - .7 * (d - 5) / (far - 5), .3, 1); };

  const calm = e => { e.irritationMeter = 0; e.hot = .6 + R() * .8; e.level = 0; e.tantrumState = ""; e.tantrumT = 0; e.peace = 0; e.grudge = 0; e.sawGreen = false; e.late = .3 + R() * .9; return e; };
  // stuck: the player cannot go on anyway (red light, jam). Returns 1 or 2 when a new level has just been reached.
  const feel = (e, dt, h, near, stuck, green) => {
    const g = near > 0 ? h.anger * near * e.hot * (stuck === true ? 1 : stuck || RULE.onOpenRoad) : 0, was = e.level;
    // the light turns green, but somebody is still boiling: some take that anger along onto the road
    if (green && !e.sawGreen && was === 2 && R() < .6) { e.grudge = 6 + R() * 3; e.peace = Math.min(e.peace, 1 + R() * 2); } e.sawGreen = green; if (e.grudge > 0) e.grudge -= dt;
    if (g > 0) e.irritationMeter = Math.min(100, e.irritationMeter + g); else if (e.grudge > 0) ; else if (green && !h.on) e.irritationMeter = Math.max(0, e.irritationMeter - RULE.decayGreen * dt); else if (h.quiet > RULE.quiet) e.irritationMeter = Math.max(0, e.irritationMeter - RULE.decay * dt);
    if (e.peace > 0) e.peace -= dt; const m = e.irritationMeter;
    e.level = m >= RULE.level2 || was === 2 && m > RULE.leave2 ? 2 : m >= RULE.level1 || was > 0 && m > RULE.leave1 ? 1 : 0;
    return e.level > was ? e.level : 0; };
  // What now? c: { walks, ahead, moving (m/s of this one), gap (metres to the player), light ("red", "green" or "") }
  const tantrum = (e, c) => { const k = R(); let t = "wave", s = 2 + R() * 2;
    if (c.walks) t = k < .5 ? "wave" : "shout";
    else if (c.ahead && c.moving > 5.5 && c.gap > 6 && k < .7) { t = "brakecheck"; s = 1.3; }
    else if (c.ahead && c.moving > 1.5 && k < .8) { t = "block"; s = 4 + R() * 2; }
    else if (c.ahead && k < .5) { t = "refuse"; s = 5 + R(); } // stays where it is, also for a moment after the light has turned green
    else if (k < .75) t = "shout";
    e.tantrumState = t; e.tantrumT = s; return t; };
  const cool = (e, dt) => { if (!e.tantrumState) return false; if ((e.tantrumT -= dt) > 0) return false; e.tantrumState = ""; e.peace = RULE.rest; e.irritationMeter = Math.min(e.irritationMeter, RULE.leave2 - 1); return true; };
  // What an angry person says. There are no recordings of voices, so it is shown as a line of text near them.
  const WORDS = { bikaner: ["अरे भाई, लाल बत्ती है!", "हॉर्न बजाने से बत्ती हरी नहीं होगी!", "इतनी जल्दी है तो उड़ के जा!", "कान फाड़ेगा क्या?", "रुक जा भाई, रुक जा!"], pune: ["अरे भाऊ, लाल सिग्नल आहे!", "हॉर्न वाजवून सिग्नल सुटत नाही!", "एवढी घाई आहे का?", "कान फोडणार का आता?", "थांब ना जरा!"] }, JAM = { bikaner: ["आगे जाम है, दिखता नहीं क्या?", "कहाँ जाऊँ, ऊपर से निकलूँ?", "बस कर भाई!"], pune: ["पुढे जाम आहे, दिसत नाही का?", "कुठे जाऊ, वरून जाऊ का?", "बस कर ना भाऊ!"] };
  const words = (pune, red) => { const l = (red ? WORDS : JAM)[pune ? "pune" : "bikaner"]; return l[Math.floor(R() * l.length)]; };
  const api = { RULE, Horn, reach, calm, feel, tantrum, cool, words }; if (typeof module !== "undefined") module.exports = api; else root.Temper = api;
})(typeof window !== "undefined" ? window : globalThis);
