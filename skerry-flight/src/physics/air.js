/* The moving air: wind that fades towards the ground, gusts, turbulence and thermals.
   It is sampled at the nose, both wingtips and the tail, so one wing really can be in
   lift while the other is not, and the wind gradient tips a low wing on final. */
import { clamp, smooth, DEG } from './aero.js';
const P = new Uint8Array(512), R = new Float32Array(512); { let s = 7919; const r = () => (s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) { P[i] = p[i & 255]; R[i] = r() * 2 - 1; } }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, z) { // smooth value noise, about -1..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = fade(x - i), v = fade(y - j), w = fade(z - k), a = P[i & 255] + (j & 255), b = P[(i + 1) & 255] + (j & 255), k0 = k & 255, k1 = (k + 1) & 255;
  const l = (p, q, t) => p + (q - p) * t, g = (h, m) => R[P[P[h & 511] + m & 511]];
  return l(l(l(g(a, k0), g(b, k0), u), l(g(a + 1, k0), g(b + 1, k0), u), v), l(l(g(a, k1), g(b, k1), u), l(g(a + 1, k1), g(b + 1, k1), u), v), w);
}
const LOG10 = Math.log(10 / 0.07);

export class Air {
  /* from: degrees true, speed and gusts in knots at 10 m, turbulence 0..1, thermals 0..1, base in metres */
  constructor(o = {}) { this.set(o); this.groundH = 0; this.near = []; this.clock = 0; }
  set({ from = 270, speed = 0, gust = 0, turbulence = 0, thermals = 0, base = 1100, seed = 1, land = null }) {
    this.from = from; this.speed = speed; this.u10 = speed * 0.5144; this.gust = Math.max(0, gust - speed) * 0.5144; this.turb = turbulence; this.th = thermals; this.base = base;
    const a = from * DEG; this.dx = -Math.sin(a); this.dz = Math.cos(a); this.list = [];
    if (thermals > 0) { let s = seed * 9301 + 49297; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 400 && this.list.length < 60; i++) { const x = (r() - .5) * 26000, z = (r() - .5) * 26000; if (land && !land(x, z)) continue; if (this.list.some(q => Math.hypot(q.x - x, q.z - z) < 1500)) continue; this.list.push({ x, z, r: 110 + r() * 90, w: (1.3 + r() * 2.4) * (0.5 + thermals), top: base * (0.85 + r() * 0.2), ph: r() * 900 }); } }
  }
  /* Choose the thermals near the aircraft; call a few times a second. */
  focus(x, z, t) { this.near = this.list.map(q => ({ q, d: Math.hypot(this.cx(q, 400, t) - x, this.cz(q, 400, t) - z) })).filter(a => a.d < 2500).sort((a, b) => a.d - b.d).slice(0, 4).map(a => a.q); }
  life(q, t) { const p = ((t + q.ph) % 1100) / 1100; return smooth(0, 0.18, p) * smooth(1, 0.8, p); }
  cx(q, h, t) { return q.x + this.dx * this.u10 * (h / 2.4 + ((t + q.ph) % 1100) * 0.35); } // leaning and drifting with the wind
  cz(q, h, t) { return q.z + this.dz * this.u10 * (h / 2.4 + ((t + q.ph) % 1100) * 0.35); }

  wind(p, t, o) {
    const h = Math.max(p[1] - this.groundH, 0); let ux = 0, uy = 0, uz = 0;
    if (this.u10 > 0) {
      const f = Math.min(Math.log((h + 0.07) / 0.07) / LOG10, 1.75), veer = 14 * DEG * smooth(40, 600, h); // stronger and veering with height
      let u = this.u10 * f; if (this.gust) { const s = (p[0] * this.dx + p[2] * this.dz) / 260 - t * this.u10 / 260, g = noise(s * 1.7, t * 0.05, 3.3) * 0.7 + noise(s * 5, t * .13, 8.8) * 0.45; u += this.gust * Math.max(f, .2) * clamp(g * 1.2 + 0.25, -0.5, 1.15); }
      const c = Math.cos(veer), s = Math.sin(veer); ux = u * (this.dx * c - this.dz * s); uz = u * (this.dz * c + this.dx * s);
    }
    if (this.turb > 0) {
      const mech = 0.10 * this.u10 * smooth(700, 0, h) + 0.25 + 0.35 * this.th, A = this.turb * 1.5 * mech, x = p[0] - this.dx * this.u10 * t, z = p[2] - this.dz * this.u10 * t, near = smooth(0, 25, h) * 0.85 + 0.15;
      for (const [L, k] of [[190, 0.8], [62, 0.62], [21, 0.42], [8, 0.2]]) { const X = x / L, Y = p[1] / L + t * 0.02, Z = z / L; ux += A * k * noise(X, Y, Z); uz += A * k * noise(X + 31.4, Y + 7.7, Z + 11.9); uy += A * k * near * 0.9 * noise(X + 71.3, Y + 23.1, Z + 47.2); }
    }
    if (this.list.length) { let w = -0.22 * this.th * smooth(20, 250, h); for (const q of this.near) { const d = Math.hypot(p[0] - this.cx(q, h, t), p[2] - this.cz(q, h, t)) / (q.r * (0.75 + 0.5 * Math.min(h / 900, 1))); if (d < 3) { const e = d * d; w += q.w * this.life(q, t) * ((1 - 0.35 * e) * Math.exp(-e)) * smooth(10, 280, h) * smooth(q.top + 60, q.top - 160, h); } } uy += w; }
    o[0] = ux; o[1] = uy; o[2] = uz; return o;
  }
}
