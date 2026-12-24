/* The land as numbers: heights, surfaces and the map tiles.
   World axes: x east, y up, z south, in metres from the middle of EKKL's runway. */
import { SURFACE } from '../physics/gear.js';
export const WEST = -25600, NORTH = -20480, SIZE = 40960, CELL = 20, GRID = 2048, TILE = 5120;

/* The runway as mapped: 699 x 18 m asphalt, 087.9 degrees true. North is minus z. */
export const RUNWAY = (() => { const a = [-348, 7.1], b = [350.7, -18.2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, b, L, W: 18, d, r: [-d[1], d[0]], hdg: Math.atan2(d[0], -d[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; })();
export const VARIATION = 4.7; // degrees east at Kalundborg

/* Position relative to the runway: s along it from the 09 end, t to its right (south). */
export const onRunway = (x, z) => { const X = x - RUNWAY.a[0], Z = z - RUNWAY.a[1]; return [X * RUNWAY.d[0] + Z * RUNWAY.d[1], X * RUNWAY.r[0] + Z * RUNWAY.r[1]]; };
export const fromRunway = (s, t) => [RUNWAY.a[0] + RUNWAY.d[0] * s + RUNWAY.r[0] * t, RUNWAY.a[1] + RUNWAY.d[1] * s + RUNWAY.r[1] * t];

const pt = p => p.map(([x, n]) => [x, -n]); // map coordinates (north up) to world
export const FIELD = pt([[-201, 126], [-205, 108], [-216, 98], [-242, 89], [-340, 103], [-525, 108], [-538, 105], [-545, 93], [-548, 33], [-595, 31], [-623, 27], [-648, 16], [-662, 9], [-683, 11], [-695, 16], [-699, -8], [-697, -21], [-691, -25], [-683, -19], [-669, -6], [-660, -3], [-647, -8], [-634, -20], [-626, -33], [-617, -40], [-605, -45], [-483, -51], [-476, -55], [-447, -84], [-415, -98], [-402, -99], [-354, -100], [-340, -98], [-328, -90], [-329, -83], [-326, -76], [-318, -72], [-189, -58], [-105, -54], [12, -45], [145, -43], [154, -108], [161, -110], [209, -99], [196, -41], [281, -43], [346, -49], [434, -40], [490, -37], [496, -55], [492, -79], [495, -91], [502, -98], [513, -89], [513, -68], [518, -53], [545, -43], [552, -83], [578, -73], [601, -104], [830, 83], [800, 95], [791, 95], [759, 108], [731, 109], [713, 117], [619, 119], [530, 116], [502, 109], [413, 112], [202, 118], [98, 117], [-44, 122], [-129, 123]]);
export const APRON = pt([[737, 39.5], [431.5, -19.8], [431.9, -23.5], [433.7, -39.8], [489.6, -36.7], [545.4, -43.4], [573.9, -23.8], [619, -14.7], [624.7, -13], [652, -7.7], [683, -8.9], [695.6, -6.8], [706, -4.8], [728, 7.3]]);
export const TAXIWAY = pt([[538.3, -27.8], [497, -23.6], [431.9, -23.5], [351.6, -25.3], [342, -9]]);
/* Mown grass strips beside the asphalt, relative to the runway: [s0, s1, t0, t1] */
export const STRIPS = [[-190, 790, -86, -30], [-120, 760, 16, 34]];
export function inside(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }

async function pixels(url) { // PNG to raw bytes, untouched by colour management
  const b = await (await fetch(url)).blob(), im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true, alpha: false }); x.drawImage(im, 0, 0); return { d: x.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height };
}

export class Land {
  constructor(base = 'data/') { this.base = base; this.tiles = new Map(); }
  async load(tick = () => { }) {
    const unpack = p => { const n = p.w * p.h, H = new Float32Array(n), W = new Uint8Array(n); for (let i = 0; i < n; i++) { H[i] = (p.d[i * 4] * 256 + p.d[i * 4 + 1]) / 50 - 20; W[i] = p.d[i * 4 + 2]; } return [H, W]; };
    [[this.H, this.W], [this.OH, this.OW], this.region, this.town, this.single] = await Promise.all([pixels(this.base + 'height.png').then(p => (tick('terrain'), unpack(p))), pixels(this.base + 'outer_height.png').then(unpack), this.json('region.json'), this.json('town.json').then(j => (tick('town'), j)), this.json('single_trees.json').then(j => (tick('trees'), j))]);
    this.index = new Map(this.region.tiles.map(([i, j, t]) => [i + ',' + j, t])); return this;
  }
  async json(n) { const r = await fetch(this.base + n); if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); }

  /* Same bilinear surface as the graphics, so the wheels meet the ground you see */
  height(x, z) {
    const u = (x - WEST) / CELL - 0.5, v = (z - NORTH) / CELL - 0.5; if (u < 0 || v < 0 || u >= GRID - 1 || v >= GRID - 1) return this.outer(x, z);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GRID + i, H = this.H; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + GRID] * (1 - a) + H[k + GRID + 1] * a) * b;
  }
  outer(x, z) { const u = Math.min(510.99, Math.max(0, (x + 81920) / 320 - 0.5)), v = Math.min(510.99, Math.max(0, (z + 81920) / 320 - 0.5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * 512 + i, H = this.OH; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + 512] * (1 - a) + H[k + 513] * a) * b; }
  water(x, z) { const i = ((x - WEST) / CELL) | 0, j = ((z - NORTH) / CELL) | 0; return i >= 0 && j >= 0 && i < GRID && j < GRID ? this.W[j * GRID + i] > 127 : this.outer(x, z) < 0.05; }
  surface(x, z) {
    if (x > -720 && x < 850 && z > -140 && z < 120) {
      const [s, t] = onRunway(x, z); if (s > 0 && s < RUNWAY.L && Math.abs(t) < 9) return SURFACE.asphalt; if (inside(APRON, x, z) || (x > 338 && x < 545 && Math.abs(z - 24.5) < 4) || (x > 338 && x < 354 && z > -16 && z < 26)) return SURFACE.asphalt;
      for (const [a, b, c, d] of STRIPS) if (s > a && s < b && t > c && t < d) return SURFACE.mown; if (inside(FIELD, x, z)) return SURFACE.grass;
    } return SURFACE.field;
  }
  ground(x, z) {
    const s = this.surface(x, z), h = this.height(x, z), e = 4, nx = (this.height(x - e, z) - this.height(x + e, z)) / (2 * e), nz = (this.height(x, z - e) - this.height(x, z + e)) / (2 * e), l = 1 / Math.hypot(nx, 1, nz);
    const bump = s.bump * 0.45 * (Math.sin(x * 2.31 + z * 1.13) + Math.sin(x * 0.71 - z * 1.93) + Math.sin(x * 4.9 + z * 3.7)); return { h: h + bump, n: [nx * l, l, nz * l], surface: s, water: this.water(x, z) && h < 0.6 };
  }
  /* One 5 km map tile: buildings, roads, fields, water. Loaded when you come near. */
  tile(i, j) { const k = i + ',' + j; if (!this.index.has(k)) return null; let t = this.tiles.get(k); if (!t) { t = { i, j, x: WEST + i * TILE, z: NORTH + (j + 1) * TILE, data: null, trees: null }; this.tiles.set(k, t); t.ready = this.json(`t/map_${i}_${j}.json`).then(d => (t.data = d, t)).catch(() => (t.data = {}, t)); if (this.index.get(k)) t.treesReady = pixels(`${this.base}t/trees_${i}_${j}.png`).then(p => { const a = new Uint8Array(p.w * p.h); for (let n = 0; n < a.length; n++) a[n] = p.d[n * 4]; t.trees = a; return t; }).catch(() => null); } return t; }
}
/* Decimetre steps from a tile file back to world coordinates [x, z, x, z, ...] */
export function decode(a, t) { const o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o[i] = t.x + x / 10; o[i + 1] = t.z - y / 10; } return o; }
