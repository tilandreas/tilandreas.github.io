/* Finds steady flight: the attitude, trim and power (or glide angle) that hold a given speed. */
import { clamp, DEG } from './aero.js';
import { rot } from './aircraft.js';
const G = 9.81, still = (p, t, o) => { o[0] = o[1] = o[2] = 0; };

/* Give throttle to get the climb angle, or climb to get the throttle. When the
   trimmer runs out of travel, the rest is reported as stick. */
export function trimmed(ac, { speed, climb = 0, throttle = null, airbrake = 0, flaps = 0, height = 500, heading = 0, pos = null }, env) {
  const c = ac.input, t = ac.type, s = ac.surf, p = pos || [0, height, 0], air = { ...env, wind: still };
  Object.assign(c, { pitch: 0, roll: 0, yaw: 0, airbrake, flaps, brakeL: 0, brakeR: 0 }); s.flap = (t.flapSteps || [0])[flaps]; s.airbrake = airbrake; s.elevator = s.aileron = s.rudder = 0;
  const free = !ac.prop || throttle !== null; // solve for the climb angle rather than the power
  ac.place(p, heading, climb + 3 * DEG, 0, speed, climb); if (ac.prop) { ac.prop.running = true; ac.prop.omega = 220; ac.prop.vi = 3; }
  const x = [4 * DEG, clamp(c.trim, -1, 1), free ? climb : throttle ?? 0.6]; if (!ac.prop) x[2] = climb || -0.04;
  const run = (v, n) => {
    const gam = free ? v[2] : climb; ac.pose(p, heading, gam + v[0], 0, speed, gam); c.trim = clamp(v[1], -1, 1); c.pitch = clamp((v[1] - c.trim) * 0.5, -1, 1); if (ac.prop) c.throttle = free ? (throttle ?? 0) : clamp(v[2], 0, 1);
    for (let i = 0; i < n; i++) ac.forces(1 / 40, air);
    const f = rot(ac.q, ac.F, [0, 0, 0]), w = ac.mass * G, a = f[0] * Math.sin(heading) - f[2] * Math.cos(heading), cg = Math.cos(gam), sg = Math.sin(gam); f[1] -= w;
    return [(a * cg + f[1] * sg) / w, (f[1] * cg - a * sg) / w, ac.M[0] / w];
  };
  let r = run(x, 200); const h = [0.004, 0.03, free ? 0.004 : 0.03], cap = [0.06, 0.6, free ? 0.08 : 0.3];
  for (let k = 0; k < 25 && Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]) > 3e-4; k++) {
    const J = h.map((d, j) => { const y = [...x]; y[j] += d; return run(y, 70).map((v, i) => (v - r[i]) / d); }), d = solve(J, r);
    for (let j = 0; j < 3; j++) x[j] -= clamp(d[j], -cap[j], cap[j]); r = run(x, 110);
  }
  return { alpha: x[0], trim: c.trim, stick: c.pitch, throttle: c.throttle, climb: free ? x[2] : climb, rpm: ac.prop?.rpm, residual: Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]) };
}
function solve(J, r) { // J[j][i] = d r_i / d x_j
  const a = [0, 1, 2].map(i => [J[0][i], J[1][i], J[2][i]]), det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(a) || 1e-9;
  return [0, 1, 2].map(k => det(a.map((row, i) => row.map((v, j) => (j === k ? r[i] : v)))) / D);
}
