/* Stick, rudder and levers from whatever you have: joystick and pedals, gamepad,
   mouse, keyboard or fingers. Joystick axes are assigned by moving them. */
import { clamp } from './physics/aero.js';
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('skerry-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('skerry-' + k, JSON.stringify(v)); } catch { } } };
export { store };
export const FUNCTIONS = [['pitch', 'Stick back and forward', 'pull back'], ['roll', 'Stick left and right', 'push right'], ['yaw', 'Rudder', 'press right'], ['lever', 'Throttle / airbrake lever', 'push fully forward'], ['brake', 'Wheel brake', 'press'], ['trim', 'Trim', 'nose up']];

export class Controls {
  constructor(view) {
    this.keys = new Set(); this.view = view; this.k = { pitch: 0, roll: 0, yaw: 0 }; this.touch = { x: 0, y: 0, on: false, yaw: 0, yawOn: false, lever: null, brake: false }; this.mouse = store.get('mouse', false); this.mx = this.my = 0; this.look = [0, 0]; this.lookKeys = [0, 0]; this.zoom = 1; this.bind = store.get('bind', {}); this.curve = store.get('curve', 0.35); this.on = {}; this.enabled = false; this.source = 'keys'; this.prev = new Map(); this.leverMoved = 0;
    addEventListener('keydown', e => { if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const c = e.code; if (HELD.has(c)) { e.preventDefault(); this.keys.add(c); if (/^Arrow/.test(c)) { this.source = 'keys'; } return; } const f = ONCE[c]; if (f && !e.repeat) { e.preventDefault(); this.fire(f, e.shiftKey); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    let drag = null; view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && this.mouse && e.button === 0) return; drag = [e.clientX, e.clientY, e.pointerId]; view.setPointerCapture(e.pointerId); }); view.addEventListener('pointermove', e => { if (drag && e.pointerId === drag[2]) { const k = .0042 / this.zoom; this.look[0] = clamp(this.look[0] - (e.clientX - drag[0]) * k, -2.9, 2.9); this.look[1] = clamp(this.look[1] - (e.clientY - drag[1]) * k, -1.3, 1.35); drag[0] = e.clientX; drag[1] = e.clientY; } else if (this.mouse && e.pointerType === 'mouse') { const h = innerHeight * .36; this.mx = clamp((e.clientX - innerWidth / 2) / h, -1, 1); this.my = clamp((e.clientY - innerHeight / 2) / h, -1, 1); this.source = 'mouse'; } });
    for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { drag = null; }); view.addEventListener('contextmenu', e => e.preventDefault()); view.addEventListener('dblclick', () => { this.look = [0, 0]; this.zoom = 1; });
    view.addEventListener('wheel', e => { if (!this.enabled) return; e.preventDefault(); const d = -Math.sign(e.deltaY); if (this.mouse && !e.shiftKey) { this.leverStep = (this.leverStep || 0) + d * .05; } else this.zoom = clamp(this.zoom * (1 + d * .1), .6, 4); }, { passive: false });
  }
  fire(name, shift) { this.on[name]?.(shift); }
  setMouse(v) { this.mouse = v; store.set('mouse', v); this.source = v ? 'mouse' : 'keys'; }
  pads() { try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected); } catch { return []; } }
  /* axis values as [id, index, value]; analogue buttons count too */
  axes() { const o = []; for (const p of this.pads()) { p.axes.forEach((v, i) => o.push([p.id, 'a' + i, v])); p.buttons.forEach((b, i) => o.push([p.id, 'b' + i, b.value * 2 - 1])); } return o; }
  value(b) { if (!b) return null; for (const p of this.pads()) if (p.id === b.id) { const i = +b.ax.slice(1), v = b.ax[0] === 'a' ? p.axes[i] : p.buttons[i] ? p.buttons[i].value * 2 - 1 : undefined; if (v === undefined) return null; const lo = b.lo ?? -1, hi = b.hi ?? 1; return clamp(((v - lo) / (hi - lo)) * 2 - 1, -1, 1) * (b.inv ? -1 : 1); } return null; }
  /* sensible starting points for sticks nobody has assigned yet */
  auto() { const P = this.pads(); if (!P.length || Object.keys(this.bind).length) return; const p = P.find(q => q.mapping === 'standard'); if (p) { this.bind = { pitch: { id: p.id, ax: 'a1' }, roll: { id: p.id, ax: 'a0' }, yaw: { id: p.id, ax: 'a2' }, brake: { id: p.id, ax: 'b0' } }; return; } const j = P[0], n = j.axes.length; this.bind = { pitch: { id: j.id, ax: 'a1' }, roll: { id: j.id, ax: 'a0' } }; if (n > 5) this.bind.yaw = { id: j.id, ax: 'a5' }; else if (n > 2) this.bind.yaw = { id: j.id, ax: 'a2' }; if (n > 6) this.bind.lever = { id: j.id, ax: 'a6', inv: true }; else if (n > 3) this.bind.lever = { id: j.id, ax: 'a3', inv: true }; }
  shape(v, dz = .025) { const a = Math.abs(v); if (a < dz) return 0; const u = (a - dz) / (1 - dz), c = this.curve; return Math.sign(v) * ((1 - c) * u + c * u * u * u); }

  /* fill in the aircraft's inputs */
  update(ac, dt) {
    this.auto(); const i = ac.input, K = this.keys, ax = (a, b) => (K.has(a) ? 1 : 0) - (K.has(b) ? 1 : 0), T = this.touch, glider = !ac.prop, B = this.bind; let p = this.value(B.pitch), r = this.value(B.roll), y = this.value(B.yaw);
    const kp = ax('ArrowDown', 'ArrowUp'), kr = ax('ArrowRight', 'ArrowLeft'), ky = ax('KeyD', 'KeyA'), slow = K.has('ShiftLeft') || K.has('ShiftRight') ? .4 : 1;
    // Keys move the stick at the speed of a hand, more gently the faster you fly
    const ease = (v, t, on, off) => v + clamp(t - v, -dt * (t ? on : off), dt * (t ? on : off)); this.k.pitch = ease(this.k.pitch, kp * .75 * slow, 1.1, 2.4); this.k.roll = ease(this.k.roll, kr * slow, 1.9, 3.5); this.k.yaw = ease(this.k.yaw, ky * slow, 1.7, 2.6);
    let sp, sr; if (T.on) { sp = T.y; sr = T.x; this.source = 'touch'; } else if (p !== null && r !== null && (this.source === 'pad' || Math.abs(p) > .12 || Math.abs(r) > .12)) { this.source = 'pad'; } if (sp === undefined) { if (this.source === 'pad' && p !== null) { sp = this.shape(p); sr = this.shape(r); } else if (this.mouse && !kp && !kr && Math.abs(this.k.pitch) + Math.abs(this.k.roll) < .02) { sp = this.shape(this.my, .03); sr = this.shape(this.mx, .03); } else { sp = this.k.pitch; sr = this.k.roll; } } if (kp || kr) { sp = this.k.pitch; sr = this.k.roll; }
    i.pitch = clamp(sp, -1, 1); i.roll = clamp(sr, -1, 1); const ys = y !== null ? this.shape(y, .04) : 0; i.yaw = clamp(T.yawOn ? T.yaw : Math.abs(this.k.yaw) > .01 ? this.k.yaw : ys, -1, 1);
    // The left hand: throttle in the Cub, airbrake in the glider (pull to open)
    const step = ax('KeyW', 'KeyS') * dt * .55 + (this.leverStep || 0); this.leverStep = 0; const lv = this.value(B.lever); if (lv !== null) { if (this.lv0 === undefined) this.lv0 = lv; if (Math.abs(lv - this.lv0) > .04) this.leverLive = true; } const live = lv !== null && this.leverLive, lever = (lv + 1) / 2;
    const pad = this.pads().find(q => q.mapping === 'standard'), trg = pad ? (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0) : 0;
    if (glider) { if (live && !step) i.airbrake = 1 - lever; else i.airbrake = clamp(i.airbrake - step * 1.6 - trg * dt, 0, 1); if (T.lever !== null) i.airbrake = 1 - T.lever; } else { if (live && !step) i.throttle = lever; else i.throttle = clamp(i.throttle + step + trg * dt * .6, 0, 1); if (T.lever !== null) i.throttle = T.lever; }
    const tr = this.value(B.trim), dt2 = ax('KeyT', 'KeyG') * dt * .28; if (tr !== null && !dt2) i.trim = tr; else i.trim = clamp(i.trim + dt2, -1, 1);
    this.kb = ease(this.kb || 0, K.has('Space') || T.brake ? 1 : 0, 1.1, 5); // a key squeezes the brake on, it does not slam it
    const bk = this.value(B.brake), b = Math.max(this.kb, bk !== null ? Math.max(0, (bk + 1) / 2 > .08 ? (bk + 1) / 2 : 0) : 0); i.brakeL = clamp(b + (b && i.yaw < -.25 ? .3 : 0) - (b && i.yaw > .25 ? .7 * i.yaw : 0), 0, 1); i.brakeR = clamp(b + (b && i.yaw > .25 ? .3 : 0) + (b && i.yaw < -.25 ? .7 * i.yaw : 0), 0, 1);
    i.starter = K.has('KeyE'); this.lookKeys[0] = ax('KeyJ', 'KeyL') + ax('Numpad4', 'Numpad6'); this.lookKeys[1] = ax('KeyI', 'KeyK') + ax('Numpad8', 'Numpad2');
    for (const q of this.pads()) q.buttons.forEach((b, n) => { const key = q.id + n, was = this.prev.get(key); this.prev.set(key, b.pressed); if (b.pressed && !was) { const f = (q.mapping === 'standard' ? PAD : JOY)[n]; f && this.fire(f); } }); const hat = pad ? [(pad.buttons[14]?.pressed ? 1 : 0) - (pad.buttons[15]?.pressed ? 1 : 0), (pad.buttons[12]?.pressed ? 1 : 0) - (pad.buttons[13]?.pressed ? 1 : 0)] : [0, 0]; for (const j of [0, 1]) this.lookKeys[j] = clamp(this.lookKeys[j] + hat[j], -1, 1);
  }
}
const HELD = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyT', 'KeyG', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'Numpad4', 'Numpad6', 'Numpad8', 'Numpad2']);
const ONCE = { KeyF: 'flaps', KeyV: 'flapsUp', KeyC: 'view', KeyP: 'pause', Escape: 'pause', KeyR: 'restart', KeyH: 'hud', KeyM: 'map', KeyN: 'sound', KeyU: 'mouse', Enter: 'release', KeyB: 'carb', KeyX: 'zoomOut', KeyZ: 'zoomIn', KeyO: 'centre' };
const PAD = { 1: 'release', 2: 'flaps', 3: 'view', 9: 'pause', 8: 'restart', 4: 'flapsUp', 5: 'flaps' }, JOY = { 0: 'release', 1: 'view', 2: 'flapsUp', 3: 'flaps' };
