/* Getting a glider into the air: winch and aerotow. Both pull on the hook with a
   real force, so pitching up on the winch, being out of position on tow and
   breaking the weak link follow from the geometry. */
import { clamp, smooth, DEG } from './aero.js';
const G = 9.81, WEAK = 6770; // N, the weak link in the Puchacz flight manual: 677 daN
export const DRIVER = { lead: 0.8 }; // s, how far ahead the winch driver reads the acceleration

export class Winch {
  /* at: [x, y, z] of the winch, breakAt: height in metres for a practice cable break */
  constructor(ac, at, { breakAt = 0, power = 165e3 } = {}) { this.ac = ac; this.at = at; this.T = 0; this.t = 0; this.state = 'slack'; this.breakAt = breakAt; this.power = power; this.h0 = ac.pos[1]; this.f = { p: ac.type.hooks.winch, f: [0, 0, 0] }; ac.ext.push(this.f); this.max = 0; const m = ac.mass * G; this.W = m; this.V = m > 5000 ? 28.6 : 27.2; this.L = 0; this.hook = [0, 0, 0]; this.kill = 0; }
  release(why = 'released') { if (this.state === 'off') return; this.state = 'off'; this.why = why; this.ac.ext = this.ac.ext.filter(e => e !== this.f); this.T = 0; this.ac.events.push({ kind: 'release', why, t: this.ac.t, h: this.ac.pos[1] - this.h0 }); }
  step(dt) {
    if (this.state === 'off') return; const { ac, at } = this, p = ac.worldPoint(ac.type.hooks.winch, this.hook), dx = at[0] - p[0], dy = at[1] - p[1], dz = at[2] - p[2], L = Math.hypot(dx, dy, dz), hor = Math.hypot(dx, dz); this.t += dt; this.angle = Math.atan2(-dy, hor);
    const v = -(ac.vel[0] * dx + ac.vel[1] * dy + ac.vel[2] * dz) / L * -1; this.speed = v; if (this.v0 === undefined) { this.v0 = ac.airspeed; this.acc = 0; } // cable speed on to the drum
    let want; if (this.state === 'slack') { want = 260; if (this.t > 2.2) this.state = 'run'; } else {
      // The driver opens up smoothly, then holds a climbing speed and eases off towards the top
      const ramp = smooth(2.2, 5.4, this.t); this.acc += ((ac.airspeed - this.v0) / dt - this.acc) * Math.min(1, dt / 0.25); want = this.W * ramp * clamp(0.86 + (this.V - ac.airspeed - Math.max(0, this.acc) * DRIVER.lead) * 0.14, 0.10, 1.0) * (1 - 0.72 * smooth(56 * DEG, 78 * DEG, this.angle)); want = Math.min(want, this.power / Math.max(v, 6)); }
    this.v0 = ac.airspeed; this.T += (want - this.T) * Math.min(1, dt / 0.35);
    const w = 0.55, sag = Math.atan2(w * L * Math.cos(this.angle) / 2 + 0.03 * ac.airspeed ** 2 * Math.sin(this.angle) * L / 400, Math.max(this.T, 80)), up = -Math.sin(this.angle + sag), out = Math.cos(this.angle + sag), f = this.f.f; f[0] = this.T * out * dx / hor; f[1] = this.T * up; f[2] = this.T * out * dz / hor;
    const h = ac.pos[1] - this.h0; this.max = Math.max(this.max, h); this.L = L;
    if (this.breakAt && h > this.breakAt) return this.release('cable break'); if (this.T > WEAK * 1.05) return this.release('weak link broke');
    if (this.angle > 80 * DEG || hor < 60) this.release('back-released'); else if (this.t > 9 && ac.groundspeed < 3 && ac.onGround) this.release('stopped');
  }
}

/* The tow plane flies itself: a point-mass Super Cub with a pilot who holds speed. */
export class Tow {
  constructor(ac, { hdg, side = 1, ground, top = 600, V = 30.8, rope = 45 }) {
    this.ac = ac; this.rope = rope; this.top = top; this.V = V; this.ground = ground; this.side = side; const h = ac.worldPoint(ac.type.hooks.tow); this.hook = [0, 0, 0]; this.hdg = hdg; this.h0 = hdg; this.p = [h[0] + Math.sin(hdg) * (rope + 4.95), 0, h[2] - Math.cos(hdg) * (rope + 4.95)]; this.p[1] = ground(this.p[0], this.p[2]).h + 0.95; this.base = this.p[1]; this.v = 0; this.gam = 0; this.bank = 0; this.pitch = 11 * DEG; this.t = 0; this.state = 'on'; this.f = { p: ac.type.hooks.tow, f: [0, 0, 0] }; ac.ext.push(this.f); this.T = 0; this.m = 640; this.ang = [0, 0];
  }
  release(why = 'released') { if (this.state !== 'on') return; this.state = 'off'; this.why = why; this.ac.ext = this.ac.ext.filter(e => e !== this.f); this.T = 0; this.ac.events.push({ kind: 'release', why, t: this.ac.t, h: this.ac.pos[1] - this.base }); }
  dir() { const c = Math.cos(this.gam); return [Math.sin(this.hdg) * c, Math.sin(this.gam), -Math.cos(this.hdg) * c]; }
  step(dt, env) {
    this.t += dt; const { ac, p } = this, d = this.dir(), gr = this.ground(p[0], p[2]).h + 0.95, h = p[1] - gr; const w = this._w || (this._w = [0, 0, 0]); env.wind(p, this.t, w); const air = Math.max(1, this.v - (w[0] * d[0] + w[2] * d[2]));
    const tail = [p[0] - d[0] * 5, p[1] - d[1] * 5 - .1, p[2] - d[2] * 5]; this.tail = tail; let pull = 0;
    if (this.state === 'on') {
      const a = ac.worldPoint(ac.type.hooks.tow, this.hook), v = ac.velocityAt(ac.type.hooks.tow, this._v || (this._v = [0, 0, 0])), x = tail[0] - a[0], y = tail[1] - a[1], z = tail[2] - a[2], L = Math.hypot(x, y, z), rate = ((d[0] * this.v - v[0]) * x + (d[1] * this.v - v[1]) * y + (d[2] * this.v - v[2]) * z) / L; const s = L - this.rope;
      this.T = s > 0 ? Math.max(0, s * 1900 + rate * 420 * Math.min(1, s / .3)) : 0; this.slack = Math.max(0, -s); const f = this.f.f; f[0] = this.T * x / L; f[1] = this.T * y / L; f[2] = this.T * z / L; pull = this.T * (x * d[0] + y * d[1] + z * d[2]) / L;
      // where the glider sits, seen from the tow plane: up and to the right, in radians
      const sh = Math.sin(this.hdg), ch = Math.cos(this.hdg); this.ang = [Math.asin(clamp((-y) / L, -1, 1)), Math.asin(clamp((-x * ch - z * sh) / L, -1, 1))];
      if (this.T > WEAK * 1.05) this.release('weak link broke'); else if (h > 15 && (this.ang[0] > 32 * DEG || Math.abs(this.ang[1]) > 48 * DEG)) this.release('the tow pilot let you go: you were too far out of position');
    }
    const q = 0.6125 * air * air, drag = q * 16.6 * (0.046 + 0.06 * (this.m * G / Math.max(q * 16.6, 800)) ** 2 * (h > 1 ? 1 : 0.3)), full = 2750 * Math.max(0, 1 - air / 82) * smooth(0, 5, this.t - 2.5); const idle = this.state !== 'on' && this.t - (this.tr ||= this.t) > 3;
    let a = ((idle ? full * .35 : full) - drag - pull - (h < .1 ? 0.06 * this.m * G : 0)) / this.m - G * Math.sin(this.gam); if (this.t < 2.5) { a = 0; this.v = 0; } this.v = Math.max(0, this.v + a * dt);
    // climb: hold the speed with the nose; turn gently once clear of the ground
    let g = 0; if (h > .1 || air > 23.5) g = clamp((air - this.V) * 0.035 + (this._ig = clamp((this._ig || 0.05) + (air - this.V) * .004 * dt, -.05, .14)), h < 3 ? 0.012 : -0.09, 0.13); if (this.state !== 'on') g = idle ? -0.10 : 0; this.gam += (g - this.gam) * Math.min(1, dt / 1.3);
    const agl = p[1] - this.base; let b = 0; if (this.state !== 'on') b = -this.side * 32 * DEG * smooth(0, 1.5, this.t - this.tr) * (this.t - this.tr < 14 ? 1 : 0); else if (agl > 95) { const box = Math.hypot(p[0], p[2]); b = this.side * 17 * DEG * (((this.t / 30) | 0) % 2 || box > 2200 ? 1 : 0.0); }
    this.bank += (b - this.bank) * Math.min(1, dt / 1.6); this.hdg += G * Math.tan(this.bank) / Math.max(this.v, 15) * dt; for (let i = 0; i < 3; i++) p[i] += d[i] * this.v * dt + (h > .3 ? w[i] * dt * (i === 1 ? .5 : 0) : 0); if (h > .3) { const side = -w[0] * d[2] + w[2] * d[0]; p[0] += -d[2] * side * dt * .0; } if (p[1] < gr) p[1] = gr;
    const tp = h < .3 ? (air < 14 ? 11.5 : 2) * DEG : this.gam + 3 * DEG; this.pitch += (tp - this.pitch) * Math.min(1, dt / .6);
  }
}
