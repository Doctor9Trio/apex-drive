// Helpers for turning real map data (latitude, longitude, height tiles) into metres.
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const LAT0 = 18.7093, LON0 = 73.8475, RAD = Math.PI / 180;
const KX = 111320 * Math.cos(LAT0 * RAD) * 1.00054, KZ = 110574 + 1.11 * LAT0 * LAT0 * 0.33;
const toX = lon => (lon - LON0) * KX, toZ = lat => -(lat - LAT0) * KZ;       // x = east, z = south
const toLon = x => LON0 + x / KX, toLat = z => LAT0 - z / KZ;
function png(file) { // minimal reader for 8-bit RGB / RGBA tiles
  const b = fs.readFileSync(file); let p = 8, w, h, ch, id = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString("latin1", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (t === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12]) throw Error("unsupported png"); ch = { 2: 3, 6: 4 }[d[9]]; }
    if (t === "IDAT") id.push(d); p += 12 + n;
  }
  const raw = zlib.inflateSync(Buffer.concat(id)), s = w * ch, out = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (s + 1)]; for (let x = 0; x < s; x++) {
    const v = raw[y * (s + 1) + 1 + x], a = x >= ch ? out[y * s + x - ch] : 0, u = y ? out[(y - 1) * s + x] : 0, c = y && x >= ch ? out[(y - 1) * s + x - ch] : 0;
    let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1; else if (f === 4) { const e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
    out[y * s + x] = v + q; } }
  return { w, h, ch, d: out };
}
function heights(dir) { // -> function(x, z) = ground height in metres
  const T = {}, N = 2 ** 14; for (const f of fs.readdirSync(dir)) { const m = f.match(/^14_(\d+)_(\d+)\.png$/); if (m) T[m[1] + "," + m[2]] = png(path.join(dir, f)); }
  const at = (px, py) => { const t = T[(px >> 8) + "," + (py >> 8)]; if (!t) return NaN; const o = ((py & 255) * 256 + (px & 255)) * t.ch; return t.d[o] * 256 + t.d[o + 1] + t.d[o + 2] / 256 - 32768; };
  return (x, z) => {
    const r = toLat(z) * RAD, fx = (toLon(x) + 180) / 360 * N * 256 - 0.5, fy = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N * 256 - 0.5;
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
module.exports = { toX, toZ, toLat, toLon, heights };
