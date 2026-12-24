/* Aerofoil sections and the lifting line.
   Every lifting surface is cut into strips. Each strip finds its own airflow, so
   ground effect, stalls that start at the root or one wing, adverse yaw, roll
   damping and spins come out of the geometry instead of being scripted.

   Body axes everywhere: +x right wing, +y up, +z aft (the nose is at -z). */

export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const lerp = (a, b, t) => a + (b - a) * t;

/* How much a hinged trailing edge shifts the zero-lift angle (thin-aerofoil
   theory for flap chord ratio e, reduced as the flow separates over the hinge). */
export function flapShift(e, d) {
  const t = Math.acos(2 * e - 1), tau = 1 - (t - Math.sin(t)) / Math.PI, deg = Math.abs(d) / DEG;
  return tau * Math.max(0.42, 0.85 - 0.0085 * Math.max(0, deg - 12)) * d;
}

/* Fraction of the upper surface with attached flow, steady state.
   1 = clean, 0 = fully stalled. a1 is where separation reaches 30 % chord. */
function attached(a, a1, an, s1, s2) {
  if (a >= 0) return a < a1 ? 1 - 0.3 * Math.exp((a - a1) / s1) : 0.03 + 0.67 * Math.exp((a1 - a) / s2);
  return a > an ? 1 - 0.3 * Math.exp((an - a) / s1) : 0.03 + 0.67 * Math.exp((a - an) / s2);
}

/* Section coefficients.
   af: aerofoil, a: angle of attack, shift: from flapShift, st: strip (st.f holds
   the attached fraction, which follows the angle of attack with a short delay). */
export function section(af, a, shift, st, lag, out) {
  const a0 = af.a0 - shift, cut = 0.45 * shift;
  const fs = attached(a, af.a1 - cut, af.an - cut, af.s1, af.s2);
  st.f += (fs - st.f) * lag;
  const f = clamp(st.f, 0, 1), k = (1 + Math.sqrt(f)) / 2, sa = Math.sin(a), ca = Math.cos(a);
  const abs = Math.abs(a), deep = smooth(24 * DEG, 42 * DEG, abs);
  const att = af.cla * (a - a0);
  let cl = att * k * k, sep = 1 - f;
  cl = cl * (1 - deep) + 1.7 * sa * ca * deep;
  const cdAtt = af.cd0 + af.kcd * (Math.min(Math.max(att, -1.2), 2) - af.cli) ** 2;
  const cdSep = 1.75 * sa * sa + 0.035;
  let cd = cdAtt * (1 - sep) + Math.max(cdSep, cdAtt) * sep + af.cdf * Math.abs(shift) ** 1.6;
  cd = cd * (1 - deep) + (1.7 * sa * sa + 0.03) * deep;
  // Centre of pressure moves back as the flow lets go: 32 % chord just past the stall, 50 % broadside
  const cn = cl * ca + cd * sa;
  out.cl = cl; out.cd = cd; out.f = f;
  out.cm = (af.cm0 - 1.05 * shift) * (1 - sep * 0.75) - cn * sep * (0.07 + 0.17 * smooth(16 * DEG, 45 * DEG, abs));
}

/* A wing: strips from left tip to right tip plus the vortex sheet that couples them. */
export class Wing {
  constructor(w) {
    this.w = w; const n = w.n, edge = [];
    for (let i = 0; i <= n; i++) { // edges bunch up towards the tips
      const t = i / n * 2 - 1, c = -Math.cos((t + 1) / 2 * Math.PI); edge.push((0.45 * t + 0.55 * c) * w.span / 2);
    }
    this.edge = Float64Array.from(edge); this.n = n; this.strips = [];
    this.gamma = new Float64Array(n); this.down = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const y = (edge[i] + edge[i + 1]) / 2, dy = edge[i + 1] - edge[i], s = Math.abs(y) / (w.span / 2), side = Math.sign(y);
      let c = lerp(w.root, w.tip, s); if (w.roundTip) c *= Math.sqrt(1 - clamp((s - w.roundTip) / (1 - w.roundTip), 0, 1) ** 2.2 * 0.75);
      const inc = w.incidence + w.washout * s, G = w.dihedral;
      const le = w.z + s * (w.span / 2) * w.sweepLE;
      this.strips.push({
        y, dy, s, side, c, S: c * dy, f: 1,
        x: y * Math.cos(G), yb: w.y + Math.abs(y) * Math.sin(G), z: le + 0.25 * c,
        // chord axis (leading to trailing edge) and normal, in body axes
        ax: 0, ay: -Math.sin(inc), az: Math.cos(inc),
        nx: -side * Math.sin(G) * Math.cos(inc), ny: Math.cos(G) * Math.cos(inc), nz: Math.sin(inc),
        ail: inside(Math.abs(y) - dy / 2, Math.abs(y) + dy / 2, w.aileron), flap: w.flaps ? inside(Math.abs(y) - dy / 2, Math.abs(y) + dy / 2, w.flaps) : 0,
        brake: w.airbrake ? inside(Math.abs(y) - dy / 2, Math.abs(y) + dy / 2, w.airbrake) : 0,
        body: 1 - (w.bodyLoss || 0) * smooth(w.bodyWidth || 0.4, (w.bodyWidth || 0.4) * 0.4, Math.abs(y))
      });
    }
    for (const s of this.strips) s.self = 0.5 * s.c * w.foil.cla / (Math.PI * s.dy); // how strongly a strip acts on itself: keeps the update stable
    // Free-air influence of each trailing vortex on each strip
    this.free = new Float64Array(n * (n + 1));
    for (let i = 0; i < n; i++) for (let e = 0; e <= n; e++) this.free[i * (n + 1) + e] = 1 / (4 * Math.PI * (this.strips[i].y - edge[e]));
    this.dG = new Float64Array(n + 1);
  }
  /* Downwash at each strip. h[i] is the height of strip i above the ground: close
     to it, the mirror image of the vortices cancels part of the downwash. */
  induced(h, span) {
    const { n, gamma, dG, free, strips, edge, down } = this; dG[0] = gamma[0]; dG[n] = -gamma[n - 1];
    for (let e = 1; e < n; e++) dG[e] = gamma[e] - gamma[e - 1];
    const ground = h && h[n >> 1] < span * 1.3;
    for (let i = 0; i < n; i++) {
      let w = 0; const o = i * (n + 1);
      for (let e = 0; e <= n; e++) w += dG[e] * free[o + e];
      if (ground) { const H = 2 * Math.max(h[i], 0.2); let g = 0; for (let e = 0; e <= n; e++) { const d = strips[i].y - edge[e]; g += dG[e] * d / (d * d + H * H); } w -= g / (4 * Math.PI); }
      down[i] = w;
    }
  }
  /* Downwash behind the wing, at span position y, distance l aft and dz above the
     wake; H is the height above the ground of both together, for the mirror image. */
  wake(y, l, dz, H) {
    const { n, dG, edge } = this; let w = 0;
    for (let e = 0; e <= n; e++) {
      const d = y - edge[e], r2 = d * d + dz * dz + 0.06; w += dG[e] * d / r2 * (1 + l / Math.sqrt(l * l + r2));
      if (H < 40) { const q = d * d + H * H; w -= dG[e] * d / q * (1 + l / Math.sqrt(l * l + q)); }
    }
    return w / (4 * Math.PI);
  }
}
function inside(a, b, [lo, hi]) { return clamp((Math.min(b, hi) - Math.max(a, lo)) / (b - a), 0, 1); }
