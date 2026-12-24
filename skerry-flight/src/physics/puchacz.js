/* PZL-Bielsko SZD-50-3 Puchacz.
   Positions in metres from the wing root leading edge (z aft, the type certificate
   datum) and the middle of the fuselage (y up). From the data sheets: span 16.67 m,
   area 18.16 m2, length 8.38 m, root chord 1.58 m, mean chord 1.178 m starting 0.185 m
   ahead of the datum (so the wing sweeps forward), C.G. 0.092 to 0.333 m, empty C.G.
   0.610 to 0.635 m, ailerons 34 up / 17 down, elevator 32 up / 24 down, rudder 41. */
import { DEG } from './aero.js';
export const PUCHACZ = {
  id: 'puchacz', name: 'SZD-50-3 Puchacz',
  wing: {
    span: 16.67, area: 18.16, root: 1.58, tip: 0.6, n: 28, y: 0.12, z: 0, sweepLE: -0.0523, incidence: 3.2 * DEG, washout: -1.0 * DEG, dihedral: 3.2 * DEG,
    foil: { cla: 6.15, a0: -4.1 * DEG, cd0: 0.0075, kcd: 0.0020, cli: 0.48, cm0: -0.08, a1: 12.6 * DEG, an: -11 * DEG, s1: 2.0 * DEG, s2: 1.9 * DEG, cdf: 0.05 },
    aileron: [4.7, 8.05], ailChord: 0.2, ailUp: 34 * DEG, ailDown: 17 * DEG, airbrake: [2.55, 3.95], brakeLift: 0.72, brakeDrag: 0.50, brakeWake: 0.10, bodyLoss: 0.2, bodyWidth: 0.42
  },
  tail: { area: 2.1, span: 3.3, root: 0.82, tip: 0.55, y: 0.5, z: 5.05, incidence: -0.1 * DEG, k: 0.075, foil: { cla: 4.1, a0: 0, cd0: 0.0085, kcd: 0.004, cli: 0, cm0: 0, a1: 17 * DEG, an: -17 * DEG, s1: 2.5 * DEG, s2: 5 * DEG, cdf: 0.03 }, elevator: { up: 32 * DEG, down: 24 * DEG, chord: 0.42, float: 0.25 } },
  fin: { area: 1.65, y0: -0.1, y1: 1.42, root: 1.35, tip: 0.8, z: 5.0, sweep: 0.22, k: 0.17, chordR: 0.42, rudder: 41 * DEG, foil: { cla: 2.9, a0: 0, cd0: 0.0085, kcd: 0.004, cli: 0, cm0: 0, a1: 18 * DEG, an: -18 * DEG, s1: 3 * DEG, s2: 6 * DEG, cdf: 0.03 } },
  trim: { kind: 'spring', range: 11 * DEG, start: 0.15 },
  body: { munk: 2.3, slip: 30, lift: [2.0, 0.8], parts: [{ y: -0.08, z: -1.4, side: 1.6, top: 1.35, drag: 0.017 }, { y: 0, z: 0.9, side: 1.0, top: 0.9, drag: 0.009 }, { y: 0.05, z: 3.4, side: 0.85, top: 0.65, drag: 0.008 }], struts: [{ x: 0, y: -0.7, z: 0.47, area: 0.007 }, { x: 0, y: -0.7, z: -1.85, area: 0.004 }] },
  empty: { mass: 372, y: 0.02, z: 0.622, inertia: [800, 3350, 2650] },
  stations: { pilot: { y: -0.2, z: -1.2 }, rear: { y: -0.1, z: -0.12 } }, load: { pilot: 85, rear: 80 },
  contacts: [
    { name: 'main wheel', at: [0, -0.88, 0.47], side: 0, radius: 0.175, inertia: 0.09, tyre: [0.03, 130e3], k: 78e3, travel: 0.13, damp: 3300, rebound: 1.1, brake: 560, corner: 9, relax: 0.25, sink: 0.11, break: 30000, fail: 'The main wheel was pushed up through the fuselage.' },
    { name: 'nose wheel', at: [0, -0.80, -1.85], radius: 0.13, inertia: 0.02, tyre: [0.02, 110e3], k: 100e3, travel: 0.06, damp: 1500, corner: 8, relax: 0.2, sink: 0.11, break: 13000, fail: 'The nose wheel collapsed.' },
    { name: 'tail skid', at: [0, -0.2, 5.15], tyre: [0.01, 45e3], k: 45e3, travel: 0.06, damp: 700, mu: 0.7, break: 8000, fail: 'The tail hit the ground too hard.' },
    { name: 'left wingtip', at: [-8.2, 0.50, 0.0], tyre: [0.02, 5e3], k: 5e3, travel: 0.4, damp: 180, mu: 0.55, break: 3600, fail: 'The left wingtip dug in.' },
    { name: 'right wingtip', at: [8.2, 0.50, 0.0], tyre: [0.02, 5e3], k: 5e3, travel: 0.4, damp: 180, mu: 0.55, break: 3600, fail: 'The right wingtip dug in.' },
    { name: 'nose', at: [0, -0.35, -2.6], tyre: [0.01, 80e3], k: 80e3, travel: 0.1, damp: 1200, mu: 0.9, break: 9000, fail: 'The nose hit the ground.' },
    { name: 'canopy', at: [0, 0.62, -0.8], tyre: [0.01, 50e3], k: 50e3, travel: 0.1, damp: 900, mu: 1, break: 3000, fail: 'The glider turned over.' }
  ],
  feel: { q0: 720, power: 1.0, min: 0.16, qa: 700, qr: 760 }, buffet: 0.4,
  hooks: { winch: [0, -0.6, -0.42], tow: [0, -0.35, -2.5] },
  eye: [0, 0.42, -1.18], limits: { vne: 215, va: 150, vra: 160, vwinch: 110, vtow: 150, vs: 60, unit: 'km/h' }
};
