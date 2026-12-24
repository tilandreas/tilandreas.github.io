/* What the instruments make of it: lag, the slip ball, compass turning errors. */
import { unrot } from './aircraft.js';
const VAR = 4.7 * Math.PI / 180, DIP = Math.tan(70 * Math.PI / 180);
export class Sensors {
  constructor() { this.reset(); }
  reset() { Object.assign(this, { ias: 0, alt: 0, vsi: 0, vario: 0, te: 0, ball: 0, compass: 0, cv: 0, g: 1, h: null, e: 0, first: true }); }
  update(ac, dt) {
    const k = t => Math.min(1, dt / t), q = Math.max(0, ac.air ? ac.air[2] : 0), ias = q * Math.sqrt((ac.rho || 1.225) / 1.225), h = ac.pos[1], v = ac.airspeed; if (this.first) { this.h = h; this.alt = h; this.ias = ias; this.e = h + v * v / 19.62; }
    this.ias += (ias - this.ias) * k(.18); this.alt += (h - this.alt) * k(.25); const w = (h - this.h) / dt; this.h = h; const e = h + v * v / 19.62, we = (e - this.e) / dt; this.e = e; if (dt > 0 && !this.first) { this.vsi += (w - this.vsi) * k(1.6); this.vario += (w - this.vario) * k(1.3); this.te += (Math.max(-12, Math.min(12, we)) - this.te) * k(.9); } this.g += (ac.g - this.g) * k(.1);
    // The ball rolls to the bottom of the apparent gravity; the compass card hangs in it too
    const sx = ac.gs || 0, sy = Math.max(.25, ac.g || 1); this.ball = -(sx / sy) * 6.2; const l = Math.hypot(sx, sy, ac.gf || 0), up = [sx / l, sy / l, -(ac.gf || 0) / l], B = unrot(ac.q, [Math.sin(VAR), -DIP, -Math.cos(VAR)], [0, 0, 0]), d = B[0] * up[0] + B[1] * up[1] + B[2] * up[2], n = [B[0] - up[0] * d, B[1] - up[1] * d, B[2] - up[2] * d], a = Math.atan2(-n[0], -n[2]); // angle of north seen from the nose
    if (this.first) this.compass = a; let er = a - this.compass; er = Math.atan2(Math.sin(er), Math.cos(er)); this.cv += (er * 3.2 - this.cv * 2.0) * dt; this.compass += this.cv * dt; this.first = false;
  }
}
