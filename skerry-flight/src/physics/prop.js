/* Engine and fixed-pitch propeller. The blades are followed around the disc, so
   P-factor, the side force in a slip, windmilling drag and the twisting
   slipstream all appear by themselves. */
import { DEG, clamp } from './aero.js';
const RAD = 12, AZ = 8;

export class Prop {
  constructor(p) {
    this.p = p; this.omega = 0; this.vi = 0; this.thrust = 0; this.torque = 0; this.running = true;
    this.el = [];
    for (let i = 0; i < RAD; i++) {
      const t = (i + 0.5) / RAD, r = p.radius * (p.hub + (1 - p.hub) * t), x = r / p.radius;
      this.el.push({ r, dr: p.radius * (1 - p.hub) / RAD, c: p.chord * Math.min(1, 0.62 + 1.1 * (x - 0.15)) * (x > 0.7 ? 1 - 1.15 * (x - 0.7) : 1), b: Math.atan(p.pitch / (2 * Math.PI * r)), tip: 2 / Math.PI * Math.acos(Math.exp(-(p.radius - r) / r * 6)) });
    }
    this.cs = Array.from({ length: AZ }, (_, i) => [Math.cos((i + .5) / AZ * 2 * Math.PI), Math.sin((i + .5) / AZ * 2 * Math.PI)]);
    this.F = new Float64Array(3); this.M = new Float64Array(3); this.map = 0; this.power = 0;
  }
  get rpm() { return this.omega * 30 / Math.PI; }

  /* u: air velocity relative to the hub in body axes (z component = through the disc). */
  blades(u, rho, dt) {
    const { p, F, M } = this, W = this.omega, k = p.blades * rho / 2 / AZ;
    F.fill(0); M.fill(0); let Q = 0; const ax = u[2] + this.vi;
    for (const [c, s] of this.cs) for (const e of this.el) {
      // Blade at angle t from the right, turning clockwise seen from the cockpit: tangent = (s, -c)
      const vt = W * e.r - (u[0] * s - u[1] * c), V2 = vt * vt + ax * ax, V = Math.sqrt(V2) + 1e-6, phi = Math.atan2(ax, vt), a = e.b - phi;
      let cl = p.cla * (a - p.a0), cd = p.cd0 + p.cdl * (cl - 0.4) ** 2; const mx = 1.27;
      if (cl > mx) { cd += (cl - mx) * 0.14; cl = mx + (cl - mx) * 0.12; } if (cl < -0.8) { cd += (-0.8 - cl) * 0.12; cl = -0.8 + (cl + 0.8) * 0.12; }
      cl *= e.tip; const mach = V / 340; if (mach > 0.72) cd += (mach - 0.72) ** 2 * 1.6;
      const q = k * V2 * e.c * e.dr, L = q * cl, D = q * cd, cp = Math.cos(phi), sp = Math.sin(phi);
      const T = L * cp - D * sp, H = L * sp + D * cp; // forward along -z, and resisting rotation
      F[2] -= T; F[0] -= H * s; F[1] += H * c; Q += H * e.r;
      // thrust acting at the blade: moment = r x F, F = (0, 0, -T)
      M[0] += -T * e.r * s; M[1] += T * e.r * c;
    }
    this.thrust = -F[2]; this.torque = Q; M[2] = Q; // reaction rolls the aircraft left
    // Momentum theory gives the inflow, with a short lag for the air to respond
    const A = Math.PI * p.radius ** 2, m = Math.max(Math.abs(u[2] + this.vi), 2);
    const target = this.thrust / (2 * rho * A * m); this.vi += (clamp(target, -8, 30) - this.vi) * Math.min(1, dt * 14);
  }
  /* Engine torque from throttle (0..1), and the change in rpm. */
  engine(ctl, rho, dt) {
    const p = this.p, n = Math.max(this.rpm, 1), dens = rho / 1.225;
    const on = this.running && ctl.magnetos > 0 && ctl.mixture > 0.05 && ctl.fuel > 0;
    // Manifold pressure: what the throttle plate lets in against what the engine pumps out
    const N = n / 2700, A = (p.idleArea + (1 - p.idleArea) * ctl.throttle ** 1.6) * 2.24; let m = A / N;
    if (m > 0.53) { const a = A * A + 0.2209 * N * N, b = 0.4982 * N * N, c = 0.2809 * N * N - A * A, d = b * b - 4 * a * c; m = 0.53 + 0.47 * clamp((-b + Math.sqrt(Math.max(d, 0))) / (2 * a), 0, 1); }
    this.map = m * dens;
    const lean = clamp(ctl.mixture * 1.25 * (0.75 + 0.25 / dens), 0, 1), mix = lean > 0.55 ? 1 - (1 - lean) ** 2 * 0.5 : lean / 0.55 * 0.9;
    const curve = 0.99 - 0.05 * (1 - n / 2700) - (n < 900 ? (900 - n) / 900 * 0.35 : 0);
    let gross = on ? p.torque * 1.206 * curve * this.map * mix * (ctl.carbHeat ? 0.92 : 1) * (ctl.magnetos < 3 ? 0.97 : 1) : 0;
    const fric = p.torque * (0.075 + 0.065 * n / 2700) + p.torque * 0.05 * (1 - this.map);
    let q = gross - fric * Math.min(1, n / 60);
    if (ctl.starter && n < 250) q += 90;
    this.power = Math.max(0, gross - fric) * this.omega; this.fuelFlow = on ? (gross * this.omega) * 8.2e-8 : 0; // kg/s
    this.omega = Math.max(0, this.omega + (q - this.torque) / p.inertia * dt);
    if (this.running && this.rpm < 260 && !ctl.starter && this.omega > 0) this.running = false;
    if (ctl.starter && this.rpm > 150 && ctl.magnetos > 0 && ctl.mixture > 0.3) this.running = true;
  }
  /* Slipstream speed and swirl at distance l behind the disc. */
  wash(l, V) { const p = this.p, g = 1 + l / Math.hypot(l, p.radius), v = this.vi * g * (l > 3 ? 0.88 : 1); this.ws = v; this.wr = p.radius * Math.sqrt(clamp((V + this.vi) / Math.max(V + v, 1), 0.4, 1.3)); this.wt = this.torque / (1.225 * Math.PI * p.radius ** 2 * Math.max(V + this.vi, 4) * 0.62 * p.radius); return v; }
}
