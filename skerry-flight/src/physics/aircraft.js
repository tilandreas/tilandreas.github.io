/* A rigid aeroplane: adds up the forces and moments from every part and moves it.
   World axes: +x east, +y up, -z north. Body axes: +x right, +y up, +z aft. */
import { DEG, clamp, smooth, lerp, flapShift, section, Wing } from './aero.js';
import { Prop } from './prop.js';
import { Contact } from './gear.js';
const G = 9.81, out = { cl: 0, cd: 0, cm: 0, f: 1 };

/* rotate v by quaternion q, and back */
export function rot(q, v, o) { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); const r0 = v[0] + w * a + y * c - z * b, r1 = v[1] + w * b + z * a - x * c, r2 = v[2] + w * c + x * b - y * a; o[0] = r0; o[1] = r1; o[2] = r2; return o; }
export function unrot(q, v, o) { const x = -q[0], y = -q[1], z = -q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); const r0 = v[0] + w * a + y * c - z * b, r1 = v[1] + w * b + z * a - x * c, r2 = v[2] + w * c + x * b - y * a; o[0] = r0; o[1] = r1; o[2] = r2; return o; }
/* heading (clockwise from north), pitch up, bank right -> quaternion */
export function attitude(hdg, pitch, bank) {
  const h = -hdg / 2, p = pitch / 2, b = -bank / 2, ch = Math.cos(h), sh = Math.sin(h), cp = Math.cos(p), sp = Math.sin(p), cb = Math.cos(b), sb = Math.sin(b);
  return [ch * sp * cb + sh * cp * sb, sh * cp * cb - ch * sp * sb, ch * cp * sb - sh * sp * cb, ch * cp * cb + sh * sp * sb];
}

export class Aircraft {
  constructor(type, load = {}) {
    this.type = type; this.wing = new Wing(type.wing); this.strips = this.wing.strips;
    this.tail = tailStrips(type.tail); this.fin = finStrips(type.fin);
    this.prop = type.prop ? new Prop(type.prop) : null;
    this.gear = type.contacts.map(c => new Contact(c));
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.om = [0, 0, 0];
    this.F = [0, 0, 0]; this.M = [0, 0, 0]; this.ext = []; // extra forces: tow rope, winch cable
    this.input = { pitch: 0, roll: 0, yaw: 0, throttle: 0, mixture: 1, carbHeat: false, magnetos: 3, starter: false, fuel: 1, flaps: 0, airbrake: 0, brakeL: 0, brakeR: 0, trim: type.trim.start };
    this.surf = { elevator: 0, aileron: 0, rudder: 0, flap: 0, airbrake: 0 };
    this.w = { mid: [0, 0, 0], left: [0, 0, 0], right: [0, 0, 0], tail: [0, 0, 0] };
    this.airspeed = 0; this.qbar = 0; this.alpha = 0; this.beta = 0; this.gearLoad = 0; this.stallFrac = 0; this.agl = 0; this.cl = 0; this.g = 1; this.gs = 0; this.gf = 0; this.rootStall = 0; this.aero = [0, 0, 0]; this.eps = 0; this.epsT = new Float64Array(this.tail.length); this.t = 0; this.buffet = 0; this.damage = null; this.events = [];
    this.setLoad(load);
  }
  /* Masses in the seats and tanks decide weight, balance and inertia. */
  setLoad(l) {
    const t = this.type, items = [[t.empty.mass, 0, t.empty.y, t.empty.z]]; this.load = { ...t.load, ...l };
    for (const [k, s] of Object.entries(t.stations)) { const m = this.load[k] || 0; if (m) items.push([m, 0, s.y, s.z]); }
    let m = 0, y = 0, z = 0; for (const i of items) { m += i[0]; y += i[0] * i[2]; z += i[0] * i[3]; } y /= m; z /= m;
    this.mass = m; this.cg = [0, y, z]; const I = t.empty.inertia; let [ix, iy, iz] = I;
    for (const [a, , b, c] of items) { const dy = b - y, dz = c - z; ix += a * (dy * dy + dz * dz); iy += a * dz * dz; iz += a * dy * dy; }
    this.I = [ix, iy, iz]; // about x (pitch), y (yaw), z (roll)
  }
  place(pos, hdg, pitch, bank, speed, climb = 0) {
    this.pos = [...pos]; this.q = attitude(hdg, pitch, bank); this.om = [0, 0, 0]; const c = Math.cos(climb) * speed; this.vel = [Math.sin(hdg) * c, Math.sin(climb) * speed, -Math.cos(hdg) * c];
    this.gear.forEach(g => g.reset()); this.damage = null; this.events = []; this.ext = []; this.eps = 0; this.epsT.fill(0); this.wing.gamma.fill(0); for (const s of [...this.strips, ...this.tail, ...this.fin]) s.f = 1; this.measure();
  }
  /* Set the motion without disturbing the air around the wings (used when trimming). */
  pose(pos, hdg, pitch, bank, speed, climb) { this.pos = [...pos]; this.q = attitude(hdg, pitch, bank); this.om = [0, 0, 0]; const c = Math.cos(climb) * speed; this.vel = [Math.sin(hdg) * c, Math.sin(climb) * speed, -Math.cos(hdg) * c]; }
  worldPoint(p, o = [0, 0, 0]) { o[0] = p[0] - this.cg[0]; o[1] = p[1] - this.cg[1]; o[2] = p[2] - this.cg[2]; rot(this.q, o, o); o[0] += this.pos[0]; o[1] += this.pos[1]; o[2] += this.pos[2]; return o; }
  velocityAt(p, o = [0, 0, 0]) { const x = p[0] - this.cg[0], y = p[1] - this.cg[1], z = p[2] - this.cg[2], w = this.om; o[0] = w[1] * z - w[2] * y; o[1] = w[2] * x - w[0] * z; o[2] = w[0] * y - w[1] * x; rot(this.q, o, o); o[0] += this.vel[0]; o[1] += this.vel[1]; o[2] += this.vel[2]; return o; }

  /* The controls. The stick is spring-centred on a desk but not in an aeroplane, so
     centre means "hands off": the elevator goes where the airflow and the trim put it,
     and a given push moves it less the faster you fly. */
  controls(dt, qbar) {
    const t = this.type, c = this.input, s = this.surf, k = Math.min(1, dt * 22), e = t.tail.elevator;
    const at = this.tailAlpha || 0, stiff = clamp((t.feel.q0 / Math.max(qbar, 1)) ** t.feel.power, t.feel.min, 1);
    const free = t.trim.kind === 'spring' ? c.trim * t.trim.range * clamp((t.feel.q0 / Math.max(qbar, 1)) ** 0.5, 0.35, 1.3) + e.float * at * 0.5 : e.float * at;
    const up = c.pitch * (c.pitch >= 0 ? e.up : e.down), want = clamp(free * (this.onGround && qbar < 40 ? qbar / 40 : 1) + up * stiff, -e.down, e.up);
    s.elevator += (want - s.elevator) * k;
    s.aileron += (clamp(c.roll, -1, 1) * clamp((t.feel.qa / Math.max(qbar, 1)) ** 0.8, 0.25, 1) - s.aileron) * k;
    s.rudder += (clamp(c.yaw, -1, 1) * clamp((t.feel.qr / Math.max(qbar, 1)) ** 0.8, 0.25, 1) * t.fin.rudder - s.rudder) * k;
    const f = (t.flapSteps || [0])[c.flaps] || 0; s.flap += clamp(f - s.flap, -dt * 0.9, dt * 0.9); s.airbrake += clamp(c.airbrake - s.airbrake, -dt * 2.5, dt * 2.5);
  }

  forces(dt, env) {
    const t = this.type, { F, M, cg, om, q, surf, wing } = this, V = this.vel; F[0] = F[1] = F[2] = 0; M[0] = M[1] = M[2] = 0;
    const rho = env.rho ? env.rho(this.pos[1]) : 1.225 * Math.exp(-this.pos[1] / 9900); this.rho = rho;
    const add = (px, py, pz, fx, fy, fz) => { const x = px - cg[0], y = py - cg[1], z = pz - cg[2]; F[0] += fx; F[1] += fy; F[2] += fz; M[0] += y * fz - z * fy; M[1] += z * fx - x * fz; M[2] += x * fy - y * fx; };
    // Moving air at the nose, both wingtips and the tail, turned into body axes
    const W = this.w, half = t.wing.span / 2, P = this._p || (this._p = [0, 0, 0]), at = (o, x, y, z) => { this.worldPoint([x, y, z], P); env.wind(P, this.t, o); unrot(q, o, o); };
    at(W.mid, 0, t.wing.y, t.wing.z + 0.4); at(W.left, -half * .8, t.wing.y, t.wing.z + 0.4); at(W.right, half * .8, t.wing.y, t.wing.z + 0.4); at(W.tail, 0, t.tail.y, t.tail.z);
    const vb = unrot(q, V, this._vb || (this._vb = [0, 0, 0])); // velocity of the CG in body axes
    const rel = (o, x, y, z, w) => { const X = x - cg[0], Y = y - cg[1], Z = z - cg[2]; o[0] = w[0] - vb[0] - (om[1] * Z - om[2] * Y); o[1] = w[1] - vb[1] - (om[2] * X - om[0] * Z); o[2] = w[2] - vb[2] - (om[0] * Y - om[1] * X); return o; };
    const u = this._u || (this._u = [0, 0, 0]), air = rel(this.air || (this.air = [0, 0, 0]), 0, cg[1], cg[2], W.mid);
    const V2 = air[0] ** 2 + air[1] ** 2 + air[2] ** 2, Va = Math.sqrt(V2), qbar = rho / 2 * V2; this.airspeed = Va; this.qbar = qbar;
    this.alpha = Math.atan2(air[1], air[2]); this.beta = Va > 1 ? Math.asin(clamp(-air[0] / Va, -1, 1)) : 0; // beta > 0: air from the right
    this.controls(dt, qbar);

    // --- Propeller
    const pr = this.prop; let ws = 0;
    if (pr) {
      const p = t.prop, a = rel(u, 0, p.y, p.z, W.mid); pr.blades(a, rho, dt); pr.engine(this.input, rho, dt); ws = pr.wash(4, Math.max(a[2], 0));
      add(0, p.y, p.z, pr.F[0], pr.F[1], pr.F[2]); M[0] += pr.M[0]; M[1] += pr.M[1]; M[2] += pr.M[2];
      const h = p.inertia * pr.omega; M[0] += om[1] * h; M[1] -= om[0] * h; // gyroscopic: raising the tail swings the nose left
    }
    const wash = (o, x, y, l) => { // add the slipstream to the air at a strip
      if (!pr || Math.abs(ws) < 0.2) return; const v = pr.wash(l, Math.max(air[2], 0)), dx = x - (air[0] / Math.max(Va, 8)) * l * 0.8, dy = y - t.prop.y - (this.alpha * 0.6) * l, r = Math.hypot(dx, dy), k = smooth(pr.wr * 1.25, pr.wr * 0.75, r);
      if (k <= 0) return; o[2] += v * k; const vt = pr.wt * k * Math.min(1, r / 0.5) * (l > 3 ? 0.55 : 0.8) / Math.max(r, 0.15); o[0] += dy * vt; o[1] -= dx * vt;
    };

    // --- Wing
    const n = wing.n, H = this._h || (this._h = new Float64Array(n)), up = rot(q, [0, 1, 0], this._up || (this._up = [0, 1, 0])), rt = rot(q, [1, 0, 0], this._rt || (this._rt = [1, 0, 0]));
    const gh = env.ground(this.pos[0], this.pos[2]).h; this.agl = this.pos[1] - gh; const hw = this.agl + (t.wing.y - cg[1]) * up[1];
    for (let i = 0; i < n; i++) { const s = this.strips[i]; H[i] = Math.max(0.3, hw + s.x * rt[1] + (s.yb - t.wing.y) * up[1]); }
    wing.induced(H, t.wing.span); const lagW = 1 - Math.exp(-dt / (0.9 * t.wing.root / Math.max(Va, 6)));
    const ab = surf.airbrake, abE = smooth(0.12, 1, ab); let rootF = 0, stall = 0, clMean = 0;
    for (let i = 0; i < n; i++) {
      const s = this.strips[i], y8 = clamp(s.y / (half * .8), -1, 1), a = y8 < 0 ? W.left : W.right, k = Math.abs(y8), w = this._w || (this._w = [0, 0, 0]); for (let j = 0; j < 3; j++) w[j] = lerp(W.mid[j], a[j], k);
      rel(u, s.x, s.yb, s.z, w); if (s.s < 0.35) wash(u, s.x, s.yb, 1.6);
      const ua = u[1] * s.ay + u[2] * s.az, un = u[0] * s.nx + u[1] * s.ny + u[2] * s.nz - wing.down[i], v2 = ua * ua + un * un, v = Math.sqrt(v2) + 1e-6, al = Math.atan2(un, ua);
      const def = -Math.abs(surf.aileron) * Math.sign(surf.aileron * s.side || 1) * (surf.aileron * s.side > 0 ? t.wing.ailUp : t.wing.ailDown);
      const shift = s.ail * flapShift(t.wing.ailChord, def) + s.flap * flapShift(t.wing.flapChord || .2, surf.flap);
      const lag = 1 - Math.exp(-dt * v / (2.2 * s.c)); section(t.wing.foil, al, shift, s, lag, out);
      if (s.flap && surf.flap) out.cd += s.flap * t.wing.flapDrag * Math.sin(surf.flap) ** 2;
      if (s.brake && abE) { const b = s.brake * abE; out.cl *= 1 - b * t.wing.brakeLift; out.cd += b * t.wing.brakeDrag; }
      out.cl *= s.body; const qs = rho / 2 * v2 * s.S, L = qs * out.cl / v, D = qs * out.cd / v;
      // lift is square to the local flow, drag along it
      const fa = -un * L + ua * D, fn = ua * L + un * D; add(s.x, s.yb, s.z, s.nx * fn, s.ay * fa + s.ny * fn, s.az * fa + s.nz * fn);
      M[0] += qs * s.c * out.cm; const gT = 0.5 * v * s.c * out.cl; s.gT = gT; stall += (1 - out.f) * s.S; if (s.s < 0.3) rootF += (1 - out.f) * s.S; clMean += out.cl * s.S; s.al = al; s.cl = out.cl;
    }
    for (let i = 0; i < n; i++) { const s = this.strips[i], a = this.strips[Math.max(0, i - 1)], b = this.strips[Math.min(n - 1, i + 1)], sm = 0.16 * (1 - s.f); wing.gamma[i] += (s.gT + sm * (a.gT + b.gT - 2 * s.gT) - wing.gamma[i]) * lagW / (1 + lagW * s.self); }
    this.stallFrac = stall / t.wing.area; this.cl = clMean / t.wing.area; const rootStall = this.rootStall = clamp(rootF / (t.wing.area * 0.3), 0, 1);

    // --- Horizontal tail, in the wing's downwash and the propeller's slipstream
    const lt = t.tail.z - (t.wing.z + t.wing.root * .3), wakeY = t.wing.y + lt * (this.alpha - this.eps), dz = t.tail.y - wakeY, Ht = 2 * Math.max(0.3, hw), lagT = 1 - Math.exp(-dt * Math.max(Va, 5) / lt);
    let ta = 0; this.eps += (wing.wake(0, lt, dz, Ht) / Math.max(Va, 5) - this.eps) * lagT;
    const shed = 1 - 0.38 * rootStall * smooth(1.5, 0.2, Math.abs(dz + 0.25)) - (abE ? t.wing.brakeWake * abE * smooth(1.4, .2, Math.abs(dz)) : 0);
    const T3 = t.tail, inc = T3.incidence + (t.trim.kind === 'stabiliser' ? lerp(t.trim.down, t.trim.up, (this.input.trim + 1) / 2) : 0), ci = Math.cos(inc), si = Math.sin(inc);
    for (let i = 0; i < this.tail.length; i++) {
      const s = this.tail[i]; this.epsT[i] += (wing.wake(s.x, lt, dz, Ht) - this.epsT[i]) * lagT; rel(u, s.x, T3.y, s.z, W.tail); u[1] -= this.epsT[i]; if (shed < 1) { u[2] *= Math.sqrt(shed); u[1] *= Math.sqrt(shed); } wash(u, s.x, T3.y, T3.z - (t.prop?.z || 0));
      const ua = -u[1] * si + u[2] * ci, un = u[1] * ci + u[2] * si, v2 = ua * ua + un * un, v = Math.sqrt(v2) + 1e-6, al = Math.atan2(un, ua); ta += al / this.tail.length;
      section(T3.foil, al, flapShift(T3.elevator.chord, -surf.elevator), s, 1 - Math.exp(-dt * v / (3 * s.c)), out);
      const qs = rho / 2 * v2 * s.S, L = qs * out.cl / v, D = qs * (out.cd + out.cl * out.cl * T3.k) / v, fa = -un * L + ua * D, fn = ua * L + un * D;
      add(s.x, T3.y, s.z, 0, -si * fa + ci * fn, ci * fa + si * fn); M[0] += qs * s.c * out.cm;
    }
    this.tailAlpha = ta;

    // --- Fin and rudder
    for (const s of this.fin) {
      rel(u, 0, s.yb, s.z, W.tail); if (shed < 1 && s.yb < T3.y + .5) u[2] *= Math.sqrt(shed); wash(u, 0, s.yb, s.z - (t.prop?.z || 0));
      const ua = u[2], un = u[0], v2 = ua * ua + un * un, v = Math.sqrt(v2) + 1e-6, al = Math.atan2(un, ua);
      section(t.fin.foil, al, flapShift(t.fin.chordR, -surf.rudder), s, 1 - Math.exp(-dt * v / (3 * s.c)), out);
      const qs = rho / 2 * v2 * s.S, L = qs * out.cl / v, D = qs * (out.cd + out.cl * out.cl * t.fin.k) / v; add(0, s.yb, s.z, ua * L + un * D, 0, -un * L + ua * D);
    }

    // --- Fuselage: drag along the airflow, cross-flow drag, and the pull of a long body to swing broadside
    const B = t.body; for (const b of B.parts) { rel(u, 0, b.y, b.z, b.z > 2 ? W.tail : W.mid); if (pr && b.wash) u[2] += ws * b.wash; const c = Math.hypot(u[0], u[1]), k = rho / 2; add(0, b.y, b.z, k * b.side * c * u[0], k * b.top * c * u[1], k * b.drag * (1 + B.slip * u[0] * u[0] / Math.max(V2, 25)) * Math.abs(u[2]) * u[2]); }
    F[0] += rho / 2 * B.lift[0] * air[2] * air[0]; F[1] += rho / 2 * B.lift[1] * air[2] * air[1]; // a body at an angle also works as a very stubby wing
    M[1] -= rho * B.munk * air[2] * air[0]; M[0] += rho * B.munk * air[2] * air[1];
    if (B.struts) for (const b of B.struts) { rel(u, b.x, b.y, b.z, W.mid); const v = Math.hypot(...u), k = rho / 2 * b.area * v; add(b.x, b.y, b.z, k * u[0], k * u[1], k * u[2]); }

    // --- Stall buffet: a light tremble first, then the tail shaking in the wake
    const bf = (0.2 * smooth(0.045, 0.1, rootStall) + clamp((rootStall - 0.12) * 1.3, 0, 0.8)) * clamp(qbar / 150, 0, 1.5); this.buffet = bf; if (bf > 0) { const r = () => Math.random() - 0.5; M[0] += r() * bf * t.buffet * qbar; M[1] += r() * bf * t.buffet * .4 * qbar; M[2] += r() * bf * t.buffet * 1.2 * qbar; }

    // --- Outside pulls: winch cable or tow rope, given in world axes
    for (const e of this.ext) { const f = unrot(q, e.f, u); add(e.p[0], e.p[1], e.p[2], f[0], f[1], f[2]); }
    this.aero = [F[0], F[1], F[2]];
    this.contactForces(dt, env, add);
  }

  contactForces(dt, env, add) {
    const fw = rot(this.q, [0, 0, -1], this._f || (this._f = [0, 0, -1])), v = this._cv || (this._cv = [0, 0, 0]), p = this._cp || (this._cp = [0, 0, 0]), f = this._cf || (this._cf = [0, 0, 0]); let on = 0; this.gearLoad = 0;
    const ctl = { brake: [Math.max(this.input.brakeL, this.input.brakeR), this.input.brakeL, this.input.brakeR], rudder: this.surf.rudder }; // side 0 = both, 1 left, 2 right
    for (const g of this.gear) {
      this.worldPoint(g.c.at, p); const gr = env.ground(p[0], p[2]); if (p[1] > gr.h + 0.05) { if (g.on) g.step(dt, p, v, gr, fw, ctl, f); else if (g.c.radius) g.spin *= 1 - .3 * dt; g.on = false; continue; }
      this.velocityAt(g.c.at, v); const was = g.on;
      if (!g.step(dt, p, v, gr, fw, ctl, f)) continue;
      if (!was) this.events.push({ kind: 'touch', part: g.c.name, sink: -v[1], t: this.t });
      if (g.c.radius) { on++; this.gearLoad += g.load; } else this.scrape = Math.max(this.scrape || 0, g.slip);
      if (g.load > g.c.break) this.break(g.c, g.load); const b = unrot(this.q, f, f); add(g.c.at[0], g.c.at[1] + Math.min(g.comp, .2), g.c.at[2], b[0], b[1], b[2]);
    }
    this.onGround = on > 0; this.wheels = on;
  }
  break(c, load) { if (!this.damage) { this.damage = { part: c.name, load, text: c.fail || `The ${c.name} hit the ground too hard.` }; this.events.push({ kind: 'damage', part: c.name, t: this.t }); } }

  step(dt, env) {
    this.t += dt; this.forces(dt, env); const { F, M, I, om, q, mass } = this, a = rot(q, F, this._a || (this._a = [0, 0, 0]));
    this.g = this.aero[1] / (mass * G) + (F[1] - this.aero[1]) / (mass * G); this.gs = F[0] / (mass * G); this.gf = -F[2] / (mass * G);
    this.vel[0] += a[0] / mass * dt; this.vel[1] += (a[1] / mass - G) * dt; this.vel[2] += a[2] / mass * dt; for (let i = 0; i < 3; i++) this.pos[i] += this.vel[i] * dt;
    // Euler's equations for the rotation
    const wx = om[0], wy = om[1], wz = om[2]; om[0] += (M[0] - (I[2] - I[1]) * wy * wz) / I[0] * dt; om[1] += (M[1] - (I[0] - I[2]) * wz * wx) / I[1] * dt; om[2] += (M[2] - (I[1] - I[0]) * wx * wy) / I[2] * dt;
    const h = dt / 2, [x, y, z, w] = q, X = om[0] * h, Y = om[1] * h, Z = om[2] * h; q[0] = x + w * X + y * Z - z * Y; q[1] = y + w * Y + z * X - x * Z; q[2] = z + w * Z + x * Y - y * X; q[3] = w - x * X - y * Y - z * Z; const l = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= l;
    this.measure();
  }
  measure() {
    const f = rot(this.q, [0, 0, -1], [0, 0, 0]), r = rot(this.q, [1, 0, 0], [0, 0, 0]), u = rot(this.q, [0, 1, 0], [0, 0, 0]);
    this.heading = (Math.atan2(f[0], -f[2]) + 2 * Math.PI) % (2 * Math.PI); this.pitch = Math.asin(clamp(f[1], -1, 1)); this.bank = Math.atan2(-r[1], u[1]); this.track = (Math.atan2(this.vel[0], -this.vel[2]) + 2 * Math.PI) % (2 * Math.PI);
    this.groundspeed = Math.hypot(this.vel[0], this.vel[2]);
  }
}

function tailStrips(t) { const o = [], n = 4; for (let s = -1; s <= 1; s += 2) for (let i = 0; i < n; i++) { const y = (i + .5) / n * t.span / 2, c = lerp(t.root, t.tip, (i + .5) / n); o.push({ x: s * y, z: t.z, c, S: c * t.span / 2 / n, f: 1 }); } const k = t.area / o.reduce((a, s) => a + s.S, 0); o.forEach(s => s.S *= k); return o; }
function finStrips(t) { const o = [], n = 4; for (let i = 0; i < n; i++) { const u = (i + .5) / n, c = lerp(t.root, t.tip, u); o.push({ yb: lerp(t.y0, t.y1, u), z: t.z + (t.sweep || 0) * u, c, S: c * (t.y1 - t.y0) / n, f: 1 }); } const k = t.area / o.reduce((a, s) => a + s.S, 0); o.forEach(s => s.S *= k); return o; }
