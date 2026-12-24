/* Where a flight starts. Air starts are trimmed for you, wind included. */
import { DEG, clamp } from './physics/aero.js';
import { trimmed } from './physics/trim.js';
import { Winch, Tow } from './physics/launch.js';
import { START, PARK } from './world/airfield.js';
import { fromRunway, onRunway, RUNWAY } from './world/land.js';

export const STARTS = {
  pa18: [
    ['runway', 'Lined up for take-off', 'Engine running, brakes on'], ['parked', 'Parked at the club house', 'Taxi out yourself'],
    ['downwind', 'Downwind', 'Abeam the field at 800 ft'], ['final', 'Final, 1 nautical mile', 'Trimmed at 65 mph, half flap'], ['short', 'Short final', 'For landing after landing: R puts you back'],
    ['air', 'Airwork at 3,000 ft', 'Stalls, spins, steep turns']],
  puchacz: [
    ['winch', 'Winch launch', '1,080 m of cable on the grass'], ['tow', 'Aerotow', 'Behind the Super Cub to 600 m'], ['break', 'Cable break practice', 'The winch cable breaks when you least expect it'],
    ['downwind', 'Downwind at 200 m', 'Fly the circuit and land'], ['final', 'Final', '900 m out at 110 m'], ['short', 'Short final', 'For landing after landing: R puts you back'],
    ['air', 'Airwork at 1,000 m', 'Stalls, spins, sideslips']]
};
/* The strip you are landing on: across is the offset of its centre line from the asphalt's, in metres (negative is north) */
export const STRIP = { asphalt: { across: 0, s0: 0, s1: RUNWAY.L, name: 'Asphalt' }, grass: { across: -55, s0: -180, s1: 780, name: 'Grass' } };
export function strip(o) { const S = STRIP[o.surface], w = o.rwy === '27', dir = w ? -1 : 1, thr = w ? S.s1 : S.s0; return { ...S, dir, thr, hdg: START[o.rwy].hdg, at: (d, right = 0) => fromRunway(thr + dir * d, S.across + dir * right), rel: (x, z) => { const [s, t] = onRunway(x, z); return { along: (s - thr) * dir, right: (t - S.across) * dir }; }, len: S.s1 - S.s0 }; }

export function begin(kind, ac, o, G) { // G: {land, air, env}
  const cub = ac.type.id === 'pa18', st = START[o.rwy], T = strip(o), H = (x, z) => G.land.height(x, z), i = ac.input; Object.assign(i, { pitch: 0, roll: 0, yaw: 0, throttle: 0, airbrake: 0, flaps: 0, brakeL: 0, brakeR: 0, carbHeat: false, mixture: 1, magnetos: 3, fuel: .75, trim: ac.type.trim.start }); ac.surf.flap = 0; ac.surf.airbrake = 0; ac.t = 0; const out = { text: '', launch: null };
  const stand = (x, z, hdg) => { ac.place([x, H(x, z) + 3, z], hdg, cub ? 12.4 * DEG : -.5 * DEG, 0, 0); let lo = 1e9; for (const g of ac.gear) { const p = ac.worldPoint(g.c.at); lo = Math.min(lo, p[1] - H(p[0], p[2])); } ac.pos[1] -= lo + .02; if (ac.prop) { ac.prop.running = true; ac.prop.omega = 68; ac.prop.vi = 2; } G.air.groundH = H(x, z); i.brakeL = i.brakeR = 1; for (let k = 0; k < 420; k++) { if (!cub) level(ac); ac.step(1 / 300, G.env); } i.brakeL = i.brakeR = 0; ac.events = []; };
  const fly = (x, y, z, track, V, q = {}) => { // established in the air on a given track
    const r = trimmed(ac, { speed: V, climb: q.climb ?? 0, throttle: q.throttle ?? null, flaps: q.flaps || 0, airbrake: q.airbrake || 0, height: y, heading: track }, G.env), w = G.air.wind([x, y, z], 0, [0, 0, 0]); G.air.groundH = H(x, z); const across = w[0] * Math.cos(track) + w[2] * Math.sin(track), wca = -Math.asin(clamp(across / V, -.6, .6)), h = track + wca; ac.pose([x, y, z], h, r.climb + r.alpha, 0, V, r.climb); for (let k = 0; k < 3; k++) ac.vel[k] += w[k]; if (q.throttle === undefined && ac.prop) i.throttle = r.throttle; ac.measure(); ac.events = []; return r; };
  const M = 1 / 2.23694, side = o.side === 'right' ? 1 : -1;
  if (kind === 'runway') { const [x, z] = T.at(20); stand(x, z, st.hdg); i.flaps = 1; ac.surf.flap = 25 * DEG; i.trim = .1; out.text = 'Throttle up smoothly, right rudder to keep straight, tail up at 25 mph, fly off at 45 to 50.'; out.hold = true; }
  if (kind === 'parked') { stand(PARK.pos[0], PARK.pos[1], PARK.hdg); out.text = 'Taxi west along the apron and the taxiway to the runway. S-turn to see past the nose.'; out.hold = true; }
  if (kind === 'winch' || kind === 'break') { const [x, z] = st.grass, w = st.winch, hdg = Math.atan2(w[0] - x, -(w[1] - z)); stand(x, z, hdg); i.trim = .05; const cap = G.winch[o.rwy]; out.launch = () => new Winch(ac, cap, { breakAt: kind === 'break' ? 25 + Math.random() ** 1.5 * 260 : 0 }); out.wing = true; out.text = kind === 'break' ? 'Expect a cable break at any height. Nose down first, speed back, then decide: land ahead or a short circuit.' : 'Wings level, stick slightly forward. Let it rotate gently, hold 95 to 105 km/h, ease forward near the top and release.'; }
  if (kind === 'tow') { const [x, z] = st.tow; stand(x, z, st.hdg); i.trim = 0; out.launch = () => new Tow(ac, { hdg: st.hdg, side, ground: (a, b) => ({ h: H(a, b) }) }); out.wing = true; out.text = 'Keep the wings level and the tow plane on the horizon. In turns, point your nose at its outside wingtip. Release at 600 m.'; }
  if (kind === 'downwind') { const d = cub ? 1050 : 620, [x, z] = T.at(cub ? 250 : 260, side * d), y = H(x, z) + (cub ? 244 : 200), V = cub ? 85 * M : 95 / 3.6; fly(x, y, z, st.hdg + Math.PI, V, {}); out.text = cub ? `Abeam the threshold at 800 ft. Carb heat, power back, ${side < 0 ? 'left' : 'right'} turns.` : `Abeam the reference point at 200 m. Keep 95 km/h, ${side < 0 ? 'left' : 'right'} turns, airbrakes on final.`; }
  if (kind === 'final' || kind === 'short') { const s = kind === 'short', d = cub ? (s ? 620 : 1852) : (s ? 420 : 900), h = cub ? (s ? 36 : 112) : (s ? 48 : 110), [x, z] = T.at(-d), y = H(...T.at(60)) + h, V = cub ? 65 * M : 95 / 3.6; fly(x, y, z, st.hdg, V, cub ? { climb: -Math.atan2(h, d + 130), flaps: 1 } : { airbrake: .5 }); out.text = cub ? 'Trimmed at 65 mph with half flap. Full flap when you are sure of the field, then hold it off to three points.' : 'Half airbrake, 95 km/h. Aim short of the strip, round out at 5 m, hold off until it settles.'; }
  if (kind === 'air') { const y = cub ? 915 : 1000, [x, z] = T.at(300, side * 2200); fly(x, y, z, st.hdg, cub ? 90 * M : 95 / 3.6); out.text = cub ? '3,000 ft over open country north of the field. Clearing turns first.' : '1,000 m near the field. Finish spins above 300 m.'; }
  return out;
}
/* A helper at the wingtip while the glider stands still or starts to roll */
export function level(ac) { const v = ac.airspeed || 0, k = clamp(1 - (ac.groundspeed || 0) / 4.5, 0, 1); if (!ac.onGround || k <= 0) return; ac.om[2] += (ac.bank * 14 - ac.om[2] * 5) * k / 300 * 1; }
