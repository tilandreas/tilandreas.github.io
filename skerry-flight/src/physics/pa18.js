/* Piper PA-18-150 Super Cub.
   Positions in metres from the wing leading edge (z aft, the type certificate datum)
   and the propeller shaft (y up). Published: span 35 ft 2.5 in, area 178.5 sq ft,
   gross 1750 lb, wheel tread 72.5 in, main wheels +2 in, C.G. +14 to +20 in at gross
   (+10.5 to +20 up to 1300 lb), propeller 74 in x 56 in, elevator 25 up / 15 down. */
import { DEG } from './aero.js';
export const PA18 = {
  id: 'pa18', name: 'Piper PA-18-150 Super Cub',
  wing: {
    span: 10.73, area: 16.58, root: 1.6, tip: 1.6, roundTip: 0.86, n: 24, y: 0.74, z: 0, sweepLE: 0, incidence: 1.6 * DEG, washout: -2.0 * DEG, dihedral: 1.0 * DEG,
    foil: { cla: 5.85, a0: -4.7 * DEG, cd0: 0.0098, kcd: 0.0055, cli: 0.35, cm0: -0.07, a1: 16.8 * DEG, an: -12 * DEG, s1: 2.6 * DEG, s2: 3.1 * DEG, cdf: 0.05 },
    aileron: [2.75, 5.05], ailChord: 0.2, ailUp: 18 * DEG, ailDown: 18 * DEG, flaps: [0.45, 2.7], flapChord: 0.2, flapDrag: 0.17, bodyLoss: 0.25, bodyWidth: 0.45
  },
  flapSteps: [0, 25 * DEG, 50 * DEG], flapNames: ['Up', 'Half', 'Full'],
  tail: { area: 2.62, span: 2.9, root: 0.98, tip: 0.62, y: 0.2, z: 4.42, incidence: 0, k: 0.108, foil: { cla: 3.5, a0: 0, cd0: 0.012, kcd: 0.004, cli: 0, cm0: 0, a1: 17 * DEG, an: -17 * DEG, s1: 3 * DEG, s2: 6 * DEG, cdf: 0.03 }, elevator: { up: 25 * DEG, down: 15 * DEG, chord: 0.5, float: 0.3 } },
  fin: { area: 1.06, y0: 0.12, y1: 1.38, root: 1.0, tip: 0.6, z: 4.62, sweep: 0.12, k: 0.16, chordR: 0.58, rudder: 25 * DEG, foil: { cla: 2.9, a0: 0, cd0: 0.012, kcd: 0.004, cli: 0, cm0: 0, a1: 19 * DEG, an: -19 * DEG, s1: 3 * DEG, s2: 7 * DEG, cdf: 0.03 } },
  trim: { kind: 'stabiliser', down: 1.6 * DEG, up: -7.2 * DEG, start: 0.0 },
  body: {
    munk: 2.5, slip: 12, lift: [2.6, 0.9], parts: [{ y: 0, z: -0.95, side: 0.62, top: 0.62, drag: 0.10, wash: 1 }, { y: 0.1, z: 0.5, side: 2.7, top: 1.2, drag: 0.178, wash: 0.75 }, { y: 0.02, z: 2.8, side: 2.1, top: 1.6, drag: 0.03, wash: 0.5 }],
    struts: [{ x: -1.35, y: 0.18, z: 0.4, area: 0.028 }, { x: 1.35, y: 0.18, z: 0.4, area: 0.028 }, { x: -0.8, y: -0.95, z: 0.08, area: 0.062 }, { x: 0.8, y: -0.95, z: 0.08, area: 0.062 }, { x: 0, y: -0.25, z: 4.95, area: 0.012 }]
  },
  prop: { y: 0, z: -1.5, radius: 0.94, hub: 0.17, pitch: 1.422, blades: 2, chord: 0.158, cla: 5.6, a0: -4.3 * DEG, cd0: 0.0155, cdl: 0.021, torque: 395.7, inertia: 2.9, idleArea: 0.021 },
  empty: { mass: 443, y: -0.02, z: 0.29, inertia: [790, 1680, 1090] },
  stations: { pilot: { y: 0.02, z: 0.36 }, rear: { y: 0.05, z: 1.04 }, fuel: { y: 0.8, z: 0.61 }, baggage: { y: 0.0, z: 1.5 } },
  load: { pilot: 85, rear: 0, fuel: 60, baggage: 5 },
  contacts: [
    { name: 'left main wheel', at: [-0.92, -1.285, 0.05], side: 1, radius: 0.215, inertia: 0.13, tyre: [0.034, 92e3], k: 44e3, travel: 0.2, damp: 1700, rebound: 1.1, brake: 700, corner: 8.5, relax: 0.3, break: 21000, fail: 'The landing gear collapsed.' },
    { name: 'right main wheel', at: [0.92, -1.285, 0.05], side: 2, radius: 0.215, inertia: 0.13, tyre: [0.034, 92e3], k: 44e3, travel: 0.2, damp: 1700, rebound: 1.1, brake: 700, corner: 8.5, relax: 0.3, break: 21000, fail: 'The landing gear collapsed.' },
    { name: 'tailwheel', at: [0, -0.165, 5.05], radius: 0.1, inertia: 0.006, tyre: [0.008, 80e3], k: 24e3, travel: 0.13, damp: 520, corner: 6, relax: 0.12, sink: 0.035, castor: { gain: 0.85, range: 22 * DEG, unlock: 34 * DEG }, break: 11000, fail: 'The tailwheel broke off.' },
    { name: 'left wingtip', at: [-5.3, 0.78, 0.7], tyre: [0.01, 16e3], k: 16e3, travel: 0.3, damp: 500, mu: 0.8, break: 5200, fail: 'The left wing hit the ground.' },
    { name: 'right wingtip', at: [5.3, 0.78, 0.7], tyre: [0.01, 16e3], k: 16e3, travel: 0.3, damp: 500, mu: 0.8, break: 5200, fail: 'The right wing hit the ground.' },
    { name: 'propeller', at: [0, -0.93, -1.5], tyre: [0.01, 40e3], k: 40e3, travel: 0.2, damp: 500, mu: 1, break: 700, fail: 'The propeller hit the ground.' },
    { name: 'nose', at: [0, -0.42, -1.4], tyre: [0.01, 60e3], k: 60e3, travel: 0.2, damp: 900, mu: 1, break: 9000, fail: 'The nose hit the ground.' },
    { name: 'cabin roof', at: [0, 0.98, 0.7], tyre: [0.01, 60e3], k: 60e3, travel: 0.2, damp: 900, mu: 1, break: 5000, fail: 'The aeroplane turned over.' }
  ],
  feel: { q0: 760, power: 1.0, min: 0.16, qa: 800, qr: 800 }, buffet: 0.35,
  eye: [0, 0.50, 0.24], limits: { vne: 153, vno: 121, vfe: 85, vs: 47, vs0: 43, unit: 'mph' }
};
