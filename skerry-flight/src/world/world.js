/* Puts the outdoors together and keeps loading what lies ahead. */
import * as THREE from 'three';
import { Land, TILE, WEST, NORTH, SIZE } from './land.js';
import { uni, setSun, SUN, installHaze } from './glsl.js';
import { Painter, tilePaint, shadeColor } from './paint.js';
import { Terrain } from './terrain.js';
import { Sky, Clouds } from './sky.js';
import { Houses } from './houses.js';
import { Trees } from './trees.js';
import { Town, vol } from './town.js';
import { Airfield } from './airfield.js';
import { Landmarks } from './landmarks.js';
installHaze();

export class World {
  constructor(renderer, scene, quality = 1) { this.r = renderer; this.scene = scene; this.quality = quality; this.land = new Land(); this.done = new Set(); this.hour = 14; }
  async load(tick) {
    const tl = new THREE.TextureLoader(), tex = u => tl.loadAsync(u).then(t => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; });
    const [, base, outer] = await Promise.all([this.land.load(tick), tex('data/ground.webp').then(t => (tick('imagery'), t)), tex('data/outer.webp')]);
    const L = this.land, S = this.scene, boxes = L.single.boxes; this.painter = new Painter(this.r, base, this.quality > 1 ? 2048 : 1024);
    this.terrain = new Terrain(L, this.painter, base, outer); S.add(this.terrain.object); this.sky = new Sky(); S.add(this.sky.object); this.clouds = new Clouds(this.quality > 1 ? 2600 : 1200); S.add(this.clouds.object);
    const town = L.town.area, inTown = (x, z) => town.some(b => x > b[0] && x < b[2] && -z > b[1] && -z < b[3]), nearField = (x, z) => x > 480 && x < 745 && z > -45 && z < 80;
    this.houses = new Houses(L, this.painter, (x, z) => inTown(x, z) || nearField(x, z)); S.add(this.houses.object);
    this.trees = new Trees(L, this.painter, (x, z) => boxes.some(b => x > b[0] && x < b[2] && -z > b[1] && -z < b[3])); this.trees.density = this.quality > 1 ? 1 : .6; if (this.quality < 2) { this.houses.far = 7000; this.houses.near = 1500; } S.add(this.trees.object); this.trees.single(L.single.town); this.trees.single(L.single.field); for (const l of [L.single.town, L.single.field]) { const o = []; for (let i = 0; i < l.length; i += 3) if (l[i + 2] > 25) o.push([l[i] / 10, -l[i + 1] / 10, l[i + 2] / 10, .03 * l[i + 2] + .9]); this.solid(o); } this.solid([...L.town.houses.flatMap(h => [...h.v, ...h.o.flatMap(o => o.v)]), ...L.town.other.flatMap(o => o.v)].map(vol).map(v => [v.x, v.z, v.hw, v.hl, v.a, v.wall, v.rise])); this.solid([[596.8, 27.8, 8.7, 23.1, 1.77, 3.6, 2.2], [640.6, 22.3, 12.1, 13.9, 1.77, 4.3, 2.1], [688.4, 2.7, 5.2, 6.5, 1.73, 3.2, 1.2], [714.6, -6.2, 5.7, 12.6, 2.07, 3.5, 1.3]]);
    this.town = new Town(L, this.painter, S); this.field = new Airfield(L, this.painter, S); this.marks = new Landmarks(L, this.painter, S); this.inTown = inTown;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.hemi = new THREE.HemisphereLight(0xffffff, 0x556040, 1); S.add(this.sun, this.sun.target, this.hemi); this.setTime(this.hour);
    return this;
  }
  setTime(h, vis = 32) {
    this.hour = h; setSun(h, vis); const s = uni.uSunC.value, a = uni.uAmb.value, lum = v => (v.x + v.y + v.z) / 3; this.sun.color.setRGB(s.x / lum(s), s.y / lum(s), s.z / lum(s)); this.sun.intensity = lum(s) * Math.PI; this.hemi.color.setRGB(a.x / lum(a), a.y / lum(a), a.z / lum(a)); this.hemi.groundColor.setRGB(.42, .44, .32); this.hemi.intensity = lum(a) * Math.PI * 1.05;
    const k = v => v; shadeColor.value.set(.40 + .1 * (1 - s.x), .45, .56); this.painter?.invalidate();
  }
  /* Fetch map tiles by distance; hand each to the painter, houses and trees as it arrives */
  stream(x, z, R = 13000) {
    if (this.busy) return; let best = null, bd = R; for (const k of this.land.index.keys()) { if (this.done.has(k)) continue; const [i, j] = k.split(',').map(Number), tx = WEST + i * TILE, tz = NORTH + j * TILE, d = Math.hypot(Math.max(tx - x, 0, x - tx - TILE), Math.max(tz - z, 0, z - tz - TILE)); if (d < bd) { bd = d; best = [i, j, k]; } } if (!best) return; this.done.add(best[2]); this.busy = true;
    const t = this.land.tile(best[0], best[1]); t.ready.then(async () => { if (t.treesReady) await t.treesReady; if (!t.data) t.data = {}; this.painter.add(tilePaint(t)); this.solid(this.houses.addTile(t)); this.trees.addTile(t); this.marks.addTile(t); if (t.i === 3 && t.j === 4) this.town.lamps(t, this.land, this.painter, this.inTown); t.data = null; this.busy = false; });
    return bd;
  }
  /* Anything solid at this point? Trees and houses, looked up in a grid of 32 m squares */
  solid(list, trees) { const G = this.grid || (this.grid = new Map()); for (const o of list) { const k = Math.floor(o[0] / 32) + ',' + Math.floor(o[1] / 32); if (!G.has(k)) G.set(k, []); G.get(k).push(o); } }
  obstacle(x, y, z) {
    const agl = y - this.land.height(x, z); if (agl > 45) return null; const i = Math.floor(x / 32), j = Math.floor(z / 32); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const o of this.grid.get(a + ',' + b) || []) { if (o.length === 4) { if (agl < o[2] * .92 && Math.hypot(x - o[0], z - o[1]) < o[3] * .6) return 'You flew into a tree.'; } else { const c = Math.cos(o[4]), s = Math.sin(o[4]), dx = x - o[0], dz = z - o[1], u = Math.abs(dx * c - dz * s), v = Math.abs(dx * s + dz * c); if (u < o[2] && v < o[3] && agl < o[5] + o[6] * (1 - u / o[2])) return 'You flew into a building.'; } }
    const u = (x - WEST) / 8, v = (z - NORTH) / 8, t = this.land.tiles.get(Math.floor(u / 640) + ',' + Math.floor(v / 640)); if (t && t.trees && !this.trees.skip(x, z)) { const q = t.trees[(v % 640 | 0) * 640 + (u % 640 | 0)]; if (q && agl < (q >> 2) * .85) return 'You flew into a tree.'; } return null;
  }
  update(cam, dt, focus = cam.position, vel = [0, 0, 0]) {
    uni.uTime.value += dt; uni.uCam.value.copy(cam.position); this.stream(focus.x, focus.z); const sp = Math.hypot(vel[0], vel[2]); this.painter.update(cam.position.x, cam.position.z, 1, sp > 5 ? [vel[0] / sp, vel[2] / sp] : [0, 0]); this.terrain.update(); this.houses.update(cam.position); this.trees.update(cam.position, 2); const W = uni.uWind.value; this.town.cull(cam.position, 3300); this.marks.cull(cam.position); this.marks.update(uni.uTime.value, [W.x, W.y], W.length()); this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(SUN.dir, 400);
  }
  /* Everything within r metres loaded and painted (for screenshots and the start of a flight) */
  async settle(cam, r = 6000) { for (let i = 0; i < 400; i++) { this.update(cam, 0); if (!this.busy && this.stream(cam.position.x, cam.position.z, r) === undefined && !this.busy) break; await new Promise(q => setTimeout(q, 15)); } for (let i = 0; i < 60; i++) { uni.uCam.value.copy(cam.position); const a = this.trees.update(cam.position, 8); this.painter.update(cam.position.x, cam.position.z, 4); if (!a) break; } this.painter.invalidate(); this.painter.update(cam.position.x, cam.position.z, 4); this.terrain.update(); }
}
