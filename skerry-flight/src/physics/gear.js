/* Wheels, skids and anything else that can touch the ground.
   Each contact has a spring curve (tyre first, then the bungee or shock absorber),
   damping, and a tyre that has to be pushed sideways before it grips. That gives
   bounces, crosswind drift, ground loops and parking on a slope without tricks. */
import { DEG, clamp } from './aero.js';

/* Grip, rolling resistance, roughness in metres. On anything but a hard surface a small, heavily
   loaded wheel also sinks in: that part is the wheel's own "sink". */
export const SURFACE = {
  asphalt: { mu: 0.8, roll: 0.021, bump: 0.0025, hard: true }, mown: { mu: 0.5, roll: 0.058, bump: 0.010 },
  grass: { mu: 0.45, roll: 0.075, bump: 0.022 }, field: { mu: 0.45, roll: 0.20, bump: 0.045 }, soft: { mu: 0.35, roll: 0.35, bump: 0.05 }
};

export class Contact {
  constructor(c) { this.c = c; this.reset(); }
  reset() { this.load = 0; this.comp = 0; this.zx = 0; this.zy = 0; this.spin = 0; this.steer = 0; this.free = false; this.on = false; this.slip = 0; }
  spring(d) { const c = this.c; let f = d < c.tyre[0] ? d * c.tyre[1] : c.tyre[0] * c.tyre[1] + (d - c.tyre[0]) * c.k; if (d > c.travel) f += (d - c.travel) * c.k * 7; return f; }

  /* Returns the force in world axes in out, or false when clear of the ground.
     p: contact point (world), v: its velocity, fwd/right: wheel directions on the ground plane */
  step(dt, p, v, g, fwd, ctl, out) {
    const c = this.c, d = (g.h - p[1]) * g.n[1];
    if (d <= 0) { if (this.on) { this.zx = this.zy = 0; } this.on = false; this.load = this.comp = 0; this.spin *= 1 - 0.3 * dt; this.slip = 0; return false; }
    const n = g.n, vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    this.on = true; this.comp = d;
    let N = this.spring(d) - vn * (vn < 0 ? c.damp : c.damp * (c.rebound ?? 0.8)) * Math.min(1, d / 0.015); N = Math.max(N, 0); this.load = N;
    // Wheel heading, projected on the ground
    let hx = fwd[0], hz = fwd[2]; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    if (c.castor) this.castor(dt, v, hx, hz, ctl);
    if (this.steer) { const cs = Math.cos(this.steer), sn = Math.sin(this.steer), x = hx; hx = x * cs - hz * sn; hz = x * sn + hz * cs; }
    const vx = v[0] * hx + v[2] * hz, vy = -v[0] * hz + v[2] * hx, sp = Math.hypot(vx, vy); // forward, and to the right
    const s = g.surface, mu = s.mu * (c.mu ?? 1), lim = mu * N; let fx = 0, fy = 0;
    if (c.radius) {
      // Spin-up on touchdown drags the wheel back for an instant: the squeal
      const target = vx / c.radius, dw = target - this.spin; let spinF = 0;
      if (Math.abs(dw) > 3) { spinF = -Math.sign(dw) * lim * 0.8; const dW = lim * 0.8 * c.radius / c.inertia * dt; this.spin += Math.sign(dw) * Math.min(Math.abs(dw), dW); } else this.spin = target;
      const brake = (c.brake || 0) * (ctl.brake[c.side || 0] || 0) * (1 + 0.3 * Math.exp(-Math.abs(vx) / 0.6)), // holds better standing still
         roll = N * (s.roll + (s.hard ? 0 : c.sink || 0) + 0.6 * d * (s.roll > 0.1 ? 1 : 0));
      const L = Math.min(lim, brake + roll);
      // Dahl friction forwards: holds still below the limit, slides at it
      const k = c.k * 1.6; this.zx += (vx - Math.abs(vx) * this.zx * k / Math.max(L, 1)) * dt; this.zx = clamp(this.zx, -L / k, L / k); fx = -this.zx * k + spinF;
      // Sideways: the tyre builds force over its relaxation length
      const ky = N * (c.corner ?? 9) / (c.relax ?? 0.35); this.zy += (vy - Math.abs(vx) / (c.relax ?? 0.35) * this.zy) * dt;
      const room = Math.sqrt(Math.max(lim * lim - fx * fx, lim * lim * 0.05)), zm = room / Math.max(ky, 1); this.zy = clamp(this.zy, -zm, zm);
      fy = -this.zy * ky - vy * c.damp * 0.06 * Math.min(1, N / 500); fy = clamp(fy, -room, room);
      this.slip = sp > 1.5 ? clamp(Math.abs(vy) / 1.2, 0, 1) * (Math.abs(this.zy) >= zm * 0.98 ? 1 : 0.3) + (Math.abs(dw) > 6 ? 1 : 0) : 0;
    } else { // a skid: plain friction in both directions
      const k = c.k, z = Math.max(lim, 1) / k; this.zx += (vx - sp * this.zx / z) * dt; this.zy += (vy - sp * this.zy / z) * dt; const m = Math.hypot(this.zx, this.zy); if (m > z) { this.zx *= z / m; this.zy *= z / m; }
      fx = -this.zx * k; fy = -this.zy * k; this.slip = sp > 1 ? 1 : 0;
    }
    out[0] = n[0] * N + hx * fx - hz * fy; out[1] = n[1] * N; out[2] = n[2] * N + hz * fx + hx * fy;
    return true;
  }
  /* Steerable tailwheel: springs to the rudder, until it is pushed past the detent and swivels freely. */
  castor(dt, v, hx, hz, ctl) {
    const c = this.c, vx = v[0] * hx + v[2] * hz, vy = -v[0] * hz + v[2] * hx, sp = Math.hypot(vx, vy), want = clamp(-ctl.rudder * c.castor.gain, -c.castor.range, c.castor.range);
    const trail = Math.atan2(vy, vx); // where the ground wants it to point
    if (!this.free) { this.steer += (want - this.steer) * Math.min(1, dt * 14); if (sp > 0.3 && Math.abs(trail - this.steer) > c.castor.unlock && Math.abs(trail) < 3) this.free = true; }
    else { let e = trail - this.steer; e = Math.atan2(Math.sin(e), Math.cos(e)); this.steer += e * Math.min(1, dt * Math.min(sp, 6) / 0.09); if (Math.abs(this.steer - want) < 6 * DEG && Math.abs(trail) < 20 * DEG) this.free = false; }
  }
}
