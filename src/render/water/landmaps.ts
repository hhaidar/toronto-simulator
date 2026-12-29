/**
 * Turns the land-cover picture into maps the shaders can blend, and plants the trees. Runs in a worker, because six million
 * texels would otherwise stop the picture on screen for a moment.
 */
import { ask } from '../../shared/ask.ts';
import { AROUND } from '../../shared/around.ts';
import { BAND, beyondAll, type Piece, PIECES } from '../../shared/core.ts';
import { at } from '../../shared/at.ts';
import { hire } from '../../shared/room.ts';
import type { WaysFile } from './ways.ts';

/** The two maps in harbour.png, one above the other; the plan of the town around the square (town.bin); where the places of its boxes are measured from. */
export const { wide: WIDE, fine: FINE, plan: TOWN, boxes: BOXES } = AROUND;

export interface LandMap {
  w: number; h: number;
  /** Shares of grass, treetops and sand; brightness of everything paved. */ cover: Uint8Array;
  /** Shares of houses, town and open water; street light. For the islands, where the houses are real: crowns, roofs, open water, street light. */ use: Uint8Array; /** its size */ uw: number; uh: number;
}
/** Trees of one square, `first`..`first + count` in the list; box in metres. */
export interface Grove { first: number; count: number; x0: number; z0: number; x1: number; z1: number; top: number; /** bushes and grass, only seen from close by */ low?: boolean }
/** Boxes of one square: from `first` on `many[0]` large buildings, `many[1]` houses, `many[2]` wings and annexes, `many[3]` chimneys, porches, parked cars. */
export interface TownCell { first: number; many: [number, number, number, number]; x0: number; z0: number; x1: number; z1: number; top: number }
export interface Town {
  /** Four words a box, see homes.wgsl. */ boxes: Uint32Array; cells: TownCell[];
  /** Metres inside a street (128 = its edge, 16 a metre), height of the roof (square root of its share of 300 m), crown of a tree, brightness of the roof. */ plan: Uint8Array;
}
export interface LandMaps { town: Town | null; wide: LandMap; fine: LandMap; /** x, z, height, kind (0 broadleaf, 1 willow, 2 conifer, 3 poplar, 4 shrub) + random 0..1 */ trees: Float32Array; groves: Grove[]; /** x, z of street lamps */ lamps: Float32Array }

interface Order { url: string; town: string; plan: readonly number[]; boxes: readonly number[]; wide: readonly number[]; fine: readonly number[]; mapped: number[]; lamps: number[]; /** buildings of the harbour, for their shade */ blocks: number[][]; towers: string; ways: WaysFile | null; hole: number[]; /** only what lies this close to one of these belongs to it, see shared/core.ts */ band: readonly Piece[] | null; grove: number; /** where trees are planted */ planted: readonly number[] }

/** The worker itself, see src/workers/land.ts. */
export function work(): void {
  const enum C { Water, Grass, Wood, Meadow, Sand, Paved, Road, Homes, Town, Works, Rail, Path, Marsh, Lawn, Roof, Tarmac }
  // grass, treetops, sand, brightness · houses, town, water, street light
  const LOOK: number[][] = []; LOOK[C.Water] = [0, 0, 0, 0, 0, 0, 1, 0]; LOOK[C.Grass] = [1, 0, 0, 0, 0, 0, 0, 0]; LOOK[C.Wood] = [0.25, 0.75, 0, 0, 0, 0, 0, 0]; LOOK[C.Meadow] = [0.72, 0.22, 0.06, 0.01, 0, 0, 0, 0]; LOOK[C.Sand] = [0.03, 0, 0.97, 0, 0, 0, 0, 0];
  LOOK[C.Paved] = [0, 0, 0, 0.2, 0, 0, 0, 0.3]; LOOK[C.Road] = [0, 0, 0, 0.088, 0, 0, 0, 0.8]; LOOK[C.Homes] = [0.4, 0.35, 0, 0.03, 1, 0, 0, 0.2]; LOOK[C.Town] = [0.05, 0.06, 0, 0.14, 0, 1, 0, 0.45]; LOOK[C.Works] = [0.2, 0.02, 0.05, 0.16, 0, 0.06, 0, 0.12];
  LOOK[C.Rail] = [0.08, 0, 0, 0.1, 0, 0, 0, 0.12]; LOOK[C.Path] = [0.12, 0, 0.1, 0.21, 0, 0, 0, 0.12]; LOOK[C.Marsh] = [0.75, 0.05, 0, 0.012, 0, 0, 0.12, 0]; LOOK[C.Lawn] = [1, 0, 0, 0, 0, 0, 0, 0]; LOOK[C.Roof] = [0, 0, 0, 0.19, 0, 0, 0, 0.1]; LOOK[C.Tarmac] = [0, 0, 0, 0.082, 0, 0, 0, 0.03];
  const rnd = (a: number, b: number, c: number) => { let x = Math.imul(a ^ Math.imul(b, 0x9e3779b1) ^ Math.imul(c, 0x5bd1e995), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  const soft = (x: number, z: number, s: number) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (rnd(i, j, s) * (1 - u) + rnd(i + 1, j, s) * u) * (1 - v) + (rnd(i, j + 1, s) * (1 - u) + rnd(i + 1, j + 1, s) * u) * v; };
  const enum K { House, Shop, Block, Hall, Shed, Chimney, Unit, Porch, Car, Cabin }
  const enum Roof { Flat, Gable, Hip, Lean }
  /** Unpacks town.bin; the order of its numbers is written down in tools/data/town.ts. */
  const unpack = async (url: string, corner: readonly number[]) => {
    const r = await ask(url); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`); const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [magic, version, n, lines, steps, first] = new Uint32Array(buf, 0, 6) as unknown as [number, number, number, number, number, number]; if (magic !== 0x4e574f54) throw new Error(`${url}: not a town`);
    let o = version > 1 ? 24 : 20; const near = version > 1 ? first : n, bytes = (m: number) => { const b = new Uint8Array(buf, o, m); o += m; return b; }, words = (m: number) => { const lo = bytes(m), hi = bytes(m), w = new Uint16Array(m); for (let i = 0; i < m; i++) w[i] = lo[i]! | (hi[i]! << 8); return w; }, signed = (m: number) => new Int16Array(words(m).buffer);
    const wide = version > 2, x = signed(n), z = signed(n), place = (v: Int16Array, i: number, from: number): number => (wide ? (v[i]! & 65535) / (i < near ? 5 : 2.5) + (i < near ? corner[from]! : corner[from + 3]!) : v[i]! / (i < near ? 5 : 2.5));
    return { n, /** metres; what lies far out comes last and in steps twice as long. On the widest map both are counted from the corners in `boxes`, and so are the streets. */ px: (i: number) => place(x, i, 0), pz: (i: number) => place(z, i, 1), first: (v: number, k: 0 | 1) => (wide ? (v & 65535) + corner[k]! * 4 : v), x, z, hu: words(n), hv: words(n), a: bytes(n), eaves: words(n), rise: bytes(n), flags: bytes(n), lines, road: bytes(lines), points: bytes(lines), steps: signed(steps) };
  };
  self.onmessage = async (e: MessageEvent) => {
    const { url, wide, fine, mapped, lamps, hole, band, grove, planted, plan: P, boxes: Q } = e.data as Order, raw = await unpack(e.data.town, Q).catch((err) => { console.warn('no houses around the square:', err); return null; });
    const bmp = await createImageBitmap(await (await ask(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), W = bmp.width, g = new OffscreenCanvas(W, bmp.height).getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0); bmp.close();
    const maps = [wide, fine].map((m, k) => {
      const w = m[3]!, h = m[4]!, top = k ? wide[4]! : 0, px = g.getImageData(0, top, w, h).data, cls = new Uint8Array(w * h), dry = new Uint8Array(w * h); for (let i = 0; i < cls.length; i++) { const v = px[i * 4]!; cls[i] = v >> 4; dry[i] = v & 4 ? 0 : 1; }
      if (raw && !k) for (let i = 0; i < raw.n; i++) { // whatever the map calls it: where small houses stand there are gardens
        if (raw.flags[i]! >> 4 & 7 || raw.hu[i]! * raw.hv[i]! > 9000) continue; const u = (raw.px(i) - m[0]!) / m[2]!, v = (raw.pz(i) - m[1]!) / m[2]!; for (let b = Math.max(0, Math.floor(v - 1.4)); b <= Math.min(h - 1, v + 1.4); b++) for (let a = Math.max(0, Math.floor(u - 1.4)); a <= Math.min(w - 1, u + 1.4); a++) if (cls[b * w + a] === C.Town) cls[b * w + a] = C.Homes; }
      const hw = k ? w : w >> 1, hh = k ? h : h >> 1, cover = new Uint8Array(w * h * 4), use = new Uint8Array(hw * hh * 4), a = new Uint32Array(16), b = LOOK.map((l) => l.slice(4).map((v) => v * 63.75)), sum = [0, 0, 0, 0];
      LOOK.forEach((l, i) => { a[i] = (Math.round(l[0]! * 255) | (Math.round(l[1]! * 255) << 8) | (Math.round(l[2]! * 255) << 16) | (Math.round(l[3]! * 255) << 24)) >>> 0; }); const c32 = new Uint32Array(cover.buffer); for (let i = 0; i < cls.length; i++) c32[i] = a[cls[i]!]!;
      if (k) for (let i = 0; i < cls.length; i++) { const c = cls[i]!; use[i * 4 + 1] = c === C.Roof ? 255 : 0; use[i * 4 + 2] = c === C.Water ? 255 : 0; use[i * 4 + 3] = LOOK[c]![7]! * 36; }
      else for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { const o = j * 2 * w + i * 2, p = b[cls[o]!]!, q = b[cls[o + 1]!]!, r = b[cls[o + w]!]!, s = b[cls[o + w + 1]!]!, t = (j * hw + i) * 4; for (let c = 0; c < 4; c++) { sum[c] = p[c]! + q[c]! + r[c]! + s[c]!; use[t + c] = sum[c]! + 0.5; } }
      return { w, h, cover, use, uw: hw, uh: hh, cls, dry, x0: m[0]!, z0: m[1]!, cell: m[2]! };
    });
    const verge: number[] = [];
    // ---- the town around the square ----
    const [PX, PZ, PC, PW, PH] = P as unknown as [number, number, number, number, number], plan = new Uint8Array(raw ? PW * PH * 4 : 0), inBox = (b: readonly number[], x: number, z: number) => x > b[0]! && x < b[2]! && z > b[1]! && z < b[3]!, near60 = (x: number, z: number): boolean => beyondAll(band!, x, z) < 60, inHole = (x: number, z: number): boolean => inBox(hole, x, z) && (!band || near60(x, z)), townBox = raw ? [PX + 8, PZ + 8, PX + PW * PC - 8, PZ + PH * PC - 8] : [0, 0, 0, 0];
    const look = (x: number, z: number, c: number) => plan[(Math.floor((z - PZ) / PC) * PW + Math.floor((x - PX) / PC)) * 4 + c]!, bx: number[] = [], bw: number[] = [], level: number[] = [], shade = [0.05, 0.036, 0.062, 0.085, 0.105, 0.135, 0.07, 0.08], tar = [0.05, 0.085, 0.12, 0.17, 0.25, 0.34, 0.46, 0.2];
    /** `lod`: 0 large, 1 houses, 2 wings, 3 only from close by. */
    const box = (x: number, z: number, hu: number, hv: number, a: number, eaves: number, rise: number, roof: Roof, front: number, kind: K, tone: number, seed: number, lod: number) => {
      bx.push(x, z, Math.hypot(hu, hv), eaves + rise); level.push(lod);
      const far = x < PX || z < PZ || x > PX + PW * PC || z > PZ + PH * PC ? 3 : 0;
      bw.push((((Math.round((x - Q[far]!) * Q[far + 2]!) & 0xffff) | (Math.round((z - Q[far + 1]!) * Q[far + 2]!) << 16)) >>> 0), (Math.min(4095, Math.round(hu * 20)) | (Math.min(4095, Math.round(hv * 20)) << 12) | ((Math.round((a / Math.PI) * 256) & 255) << 24)) >>> 0, (Math.min(4095, Math.round(eaves * 10)) | (Math.min(127, Math.round(rise * 10)) << 12) | (roof << 19) | (front << 21) | (kind << 23) | (tone << 27) | (far ? 1 << 31 : 0)) >>> 0, ((seed & 0xffff) | ((level.length * 0x9e35) << 16)) >>> 0);
    };
    /** Height as the plan stores it. */
    const tall = (h: number) => Math.min(255, Math.sqrt(Math.max(h, 0) / 300) * 255);
    if (raw) {
      const mass = (r: ArrayLike<number>, unit: number, top: number) => { // an outline of any shape
        let a = 1e9, b = -1e9; const cr: number[] = [], h = tall(top); for (let i = 1; i < r.length; i += 2) { a = Math.min(a, r[i]! * unit); b = Math.max(b, r[i]! * unit); }
        for (let j = Math.max(0, Math.floor((a - PZ) / PC)); j <= Math.min(PH - 1, (b - PZ) / PC); j++) { const z = PZ + (j + 0.5) * PC; cr.length = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const z0 = r[i + 1]! * unit, z1 = r[k + 1]! * unit; if (z0 > z !== z1 > z) cr.push((r[i]! + ((z - z0) * (r[k]! - r[i]!)) / (z1 - z0)) * unit); } cr.sort((p, q) => p - q); for (let q = 0; q + 1 < cr.length; q += 2) for (let i = Math.max(0, Math.ceil((cr[q]! - PX) / PC - 0.5)); i <= Math.min(PW - 1, Math.floor((cr[q + 1]! - PX) / PC - 0.5)); i++) { const o = (j * PW + i) * 4; plan[o + 1] = Math.max(plan[o + 1]!, h); plan[o + 3] = Math.max(plan[o + 3]!, 40); } }
      };
      for (const b of e.data.blocks as number[][]) { const r = [b[2]!, b[3]!]; for (let i = 4; i < b.length; i += 2) r.push(b[2]! + b[i]!, b[3]! + b[i + 1]!); mass(r, 0.1, b[1]! / 10); }
      await ask(e.data.towers).then((q) => q.json()).then((f: { blocks: { outer: number[]; y1: number }[] }) => { for (const b of f.blocks) mass(b.outer, 1, b.y1); }).catch(() => {}); // the shade of the towers, which somebody else draws
      const stamp = (x: number, z: number, hu: number, hv: number, a: number, top: number, bright: number) => {
        const c = Math.cos(a), s = Math.sin(a), ex = Math.abs(c) * hu + Math.abs(s) * hv + PC * 0.5, ez = Math.abs(s) * hu + Math.abs(c) * hv + PC * 0.5, i0 = Math.max(0, Math.floor((x - ex - PX) / PC)), i1 = Math.min(PW - 1, Math.floor((x + ex - PX) / PC)), j0 = Math.max(0, Math.floor((z - ez - PZ) / PC)), j1 = Math.min(PH - 1, Math.floor((z + ez - PZ) / PC));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = PX + (i + 0.5) * PC - x, dz = PZ + (j + 0.5) * PC - z, f = Math.max(0, Math.min(1, (hu - Math.abs(dx * c + dz * s)) / PC + 0.5)) * Math.max(0, Math.min(1, (hv - Math.abs(dz * c - dx * s)) / PC + 0.5)); if (f <= 0) continue; const o = (j * PW + i) * 4; plan[o + 1] = Math.max(plan[o + 1]!, tall(top) * f); plan[o + 3] = Math.max(plan[o + 3]!, bright * 255 * f); }
      };
      const ways = (e.data as Order).ways; if (ways) { // their shade; no tree may stand where they run
        const { unit } = ways; for (const d of ways.decks) mass(d.slice(1), unit, d[0]! * unit);
        const run = (l: number[], at: number, half: (y: number) => number) => { let x = 0, z = 0, y = 0; for (let i = at; i < l.length; i += 4) { const px = x, pz = z, py = y; x += l[i]! * unit; z += l[i + 1]! * unit; y += l[i + 2]! * unit; if (i === at) continue; const dx = x - px, dz = z - pz, L = Math.hypot(dx, dz), n = Math.ceil(L / 60) || 1, h = Math.max(0.45, (y + py) / 2); for (let k = 0; k < n; k++) stamp(px + (dx * (k + 0.5)) / n, pz + (dz * (k + 0.5)) / n, L / n / 2 + 0.8, half(h), Math.atan2(dz, dx), h, 0.09); } };
        for (const l of ways.rail) run(l, 0, (y) => (y > 1 ? 5.4 : 3.6)); for (const l of ways.road) run(l, 1, () => l[0]! * 1.8 + 1.8);
      }
      const lay = (ax: number, az: number, dx: number, dz: number, half: number, lane: boolean) => {
        const reach = half + 8, l2 = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach - PX) / PC)), i1 = Math.min(PW - 1, Math.floor((Math.max(ax, ax + dx) + reach - PX) / PC)), j0 = Math.max(0, Math.floor((Math.min(az, az + dz) - reach - PZ) / PC)), j1 = Math.min(PH - 1, Math.floor((Math.max(az, az + dz) + reach - PZ) / PC));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = PX + (i + 0.5) * PC - ax, z = PZ + (j + 0.5) * PC - az, t = Math.max(0, Math.min(1, (x * dx + z * dz) / l2)); let v = half - Math.hypot(x - dx * t, z - dz * t); if (lane && v < 0) v *= 3; const o = (j * PW + i) * 4, b = 128 + v * 16; if (b > plan[o]!) plan[o] = Math.min(255, b); }
      };
      const roads: { half: number; kind: number; p: Float32Array }[] = []; for (let r = 0, o = 0; r < raw.lines; r++) { const m = raw.points[r]!, p = new Float32Array(m * 2); let x = 0, z = 0; for (let i = 0; i < m; i++, o += 2) { x = i ? x + raw.steps[o]! : raw.first(raw.steps[o]!, 0); z = i ? z + raw.steps[o + 1]! : raw.first(raw.steps[o + 1]!, 1); p[i * 2] = x / 4; p[i * 2 + 1] = z / 4; } roads.push({ half: (raw.road[r]! >> 2) / 4, kind: raw.road[r]! & 3, p }); }
      for (const { half, kind, p } of roads) for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, n = Math.ceil(Math.hypot(dx, dz) / 50) || 1; for (let k = 0; k < n; k++) lay(ax + (dx * k) / n, az + (dz * k) / n, dx / n, dz / n, half, kind === 2); }
      let seed = 0;
      for (let i = 0; i < raw.n; i++) {
        const x = raw.px(i), z = raw.pz(i), hu = raw.hu[i]! / 10, hv = raw.hv[i]! / 10, a = (raw.a[i]! / 256) * Math.PI, eaves = raw.eaves[i]! / 10, rise = raw.rise[i]! / 20, f = raw.flags[i]!, roof = f & 3, front = (f >> 2) & 3, kind = (f >> 4) & 7, first = !(f & 128); if (first) seed = Math.floor(rnd(raw.x[i]!, raw.z[i]!, 40) * 65536);
        const own = (k: number) => rnd(raw.x[i]!, raw.z[i]!, k), pitched = roof === Roof.Gable || roof === Roof.Hip, area = hu * hv * 4, small = !first && area < 45, pick = Math.floor((kind === K.House && first ? own(41) : rnd(seed, 1, 41)) ** (pitched ? 1.3 : kind === K.House ? 1 : 0.75) * 7.99), tone = roof === Roof.Lean ? 0 : pick;
        box(x, z, hu, hv, a, eaves, rise, roof, front, roof === Roof.Lean ? K.Porch : kind, tone, seed, small ? 2 : area > 420 || eaves > 11 ? 0 : 1); if (!inBox(townBox, x, z)) continue; stamp(x, z, hu, hv, a, eaves + rise * 0.55, (pitched ? shade : tar)[tone]!);
        const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): [number, number] => [x + u * c - v * s, z + u * s + v * c], fu = front === 0 ? 1 : front === 1 ? -1 : 0, fv = front === 2 ? 1 : front === 3 ? -1 : 0, deep = fu ? hu : hv, wide = fu ? hv : hu;
        if (kind === K.House && area > 26 && eaves > 3.6) {
          if (pitched) { // chimney by the party wall
            if (own(42) < 0.75) { const u = (own(43) - 0.5) * 1.1 * hu, v = (own(44) < 0.5 ? -1 : 1) * Math.max(0, hv - 0.45); box(...at(u, v), 0.42, 0.3, a, eaves + rise + 0.5 + 0.7 * own(45), 0, Roof.Flat, 0, K.Chimney, 1, seed, 3); }
            const across = roof === Roof.Hip || fv !== 0; // the main roof slopes towards the street: bays with a gable of their own break it up
            if (across && first && own(46) < 0.8) { const span = roof === Roof.Hip ? Math.min(hu, hv) : hv, pitch = rise / Math.max(span, 0.5), n = Math.max(1, Math.round((wide * 2) / 5.8)), one = (wide * 2) / n, hw = Math.min(1.65, one * 0.3), up = hw * (1 + 0.35 * own(47)), len = Math.min(deep, (up + 0.25) / Math.max(pitch, 0.2) / 2 + 0.2), side = own(48) < 0.5 ? -0.2 : 0.2;
              for (let k = 0; k < Math.min(n, 9); k++) { const t = -wide + (k + 0.5 + (k & 1 ? -side : side)) * one, d = deep - len + 0.35, [px, pz] = fu ? at(fu * d, t) : at(t, fv * d); box(px, pz, len, hw, fu ? a : a + Math.PI / 2 >= Math.PI ? a - Math.PI / 2 : a + Math.PI / 2, eaves + 0.15, up, Roof.Gable, fu ? (fu > 0 ? 0 : 1) : a + Math.PI / 2 >= Math.PI ? (fv > 0 ? 1 : 0) : (fv > 0 ? 0 : 1), K.House, tone, seed, 3); } }
          }
          if (eaves > 4.4 && own(49) < 0.55) { const d = deep + 0.95, w = wide * (0.72 + 0.2 * own(50)), [px, pz] = fu ? at(fu * d, 0) : at(0, fv * d); if (inBox(townBox, px, pz) && look(px, pz, 0) < 112) box(px, pz, fu ? 0.95 : w, fu ? w : 0.95, a, 2.7, 0.55, Roof.Lean, front, K.Porch, 0, seed, 3); }
        } else if (roof === Roof.Flat && area > 110 && kind !== K.House && kind !== K.Shed) {
          if (kind === K.Block && eaves > 13 && area > 220) box(...at((own(42) - 0.5) * hu * 0.5, (own(43) - 0.5) * hv * 0.5), Math.min(hu * 0.4, 9), Math.min(hv * 0.4, 6), a, eaves + 3.4, 0, Roof.Flat, 0, K.Unit, 3, seed, 2);
          for (let k = 0, n = Math.min(7, 1 + Math.floor(area / 420)); k < n; k++) box(...at((own(60 + k) - 0.5) * 1.6 * Math.max(0, hu - 1.6), (own(70 + k) - 0.5) * 1.6 * Math.max(0, hv - 1.6)), 0.7 + 1.2 * own(80 + k), 0.6 + 0.8 * own(90 + k), a, eaves + 0.8 + 1.3 * own(100 + k), 0, Roof.Flat, 0, K.Unit, 4, seed + k, 3);
        }
      }
      // ---- along the streets: parked cars and trees ----
      for (const [r, { half, kind, p }] of roads.entries()) {
        if (kind === 2 || half > 7.6) continue; const busy = kind === 1, both = rnd(r, 1, 51) < 0.35 || busy, keen = busy ? 0.3 : 0.35 + 0.5 * rnd(r, 2, 51); let run = 0;
        for (let i = 2; i < p.length; i += 2) {
          const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l; let a = Math.atan2(uz, ux); if (a < 0) a += Math.PI; if (a >= Math.PI) a -= Math.PI;
          for (let k = Math.ceil(run / 5.9); k * 5.9 < run + l; k++) for (const side of [-1, 1]) {
            const t = k * 5.9 - run, h = (n: number) => rnd(r * 31 + k, side, n), px = ax + ux * t - uz * side * (half - 1.15), pz = az + uz * t + ux * side * (half - 1.15); if (!inBox(townBox, px, pz) || inHole(px, pz)) continue;
            if (half > 3 && (both || side === (r & 1 ? 1 : -1)) && h(52) < keen && look(px, pz, 0) < 128 + 1.7 * 16) { const big = h(53) < 0.35, hue = Math.floor(h(54) * 65536), j = (h(55) - 0.5) * 0.7, cx = px + ux * j, cz = pz + uz * j; box(cx, cz, big ? 2.35 : 2.2, 0.92, a, big ? 1.05 : 0.88, 0, Roof.Flat, 0, K.Car, 0, hue, 3); box(cx - ux * 0.2, cz - uz * 0.2, big ? 1.55 : 1.15, 0.78, a, big ? 1.72 : 1.42, 0, Roof.Flat, 0, K.Cabin, 0, hue, 3); }
            if (k & 1 && h(56) < (busy ? 0.16 : 0.62)) { const q = half + 1.7 + 1.5 * h(57), tx = ax + ux * (t + 2.5 * h(58)) - uz * side * q, tz = az + uz * (t + 2.5 * h(58)) + ux * side * q; verge.push(tx, tz, busy ? 6 + 3 * h(59) : 8.5 + 6.5 * h(59), h(60)); }
          }
          run += l;
        }
      }
    }
    // ---- trees ----
    const [far, near] = maps as [(typeof maps)[0], (typeof maps)[0]], at = (m: typeof far, x: number, z: number) => { const i = Math.floor((x - m.x0) / m.cell), j = Math.floor((z - m.z0) / m.cell); const o = j * m.w + i; return i < 0 || j < 0 || i >= m.w || j >= m.h ? -1 : m.dry[o] ? m.cls[o]! : C.Water; };
    const list: number[] = [], spots = new Set<number>(), spot = (x: number, z: number) => Math.floor(x / 5) * 65536 + Math.floor(z / 5), add = (x: number, z: number, h: number, kind: number, r: number) => { list.push(x, z, h, kind + Math.min(r, 0.999)); };
    for (let i = 0; i < mapped.length; i += 2) { const x = mapped[i]! / 10, z = mapped[i + 1]! / 10, r = rnd(mapped[i]!, mapped[i + 1]!, 1), k = rnd(mapped[i]!, mapped[i + 1]!, 2); if (inBox(townBox, x, z) && look(x, z, 1) > 8) continue; add(x, z, 8 + 7 * r, k < 0.08 ? 2 : k < 0.2 ? 1 : k < 0.27 ? 3 : 0, rnd(mapped[i]!, mapped[i + 1]!, 3)); for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) spots.add(spot(x + a!, z + b!)); }
    const plant = (m: typeof far, step: number, box: number[], skip: (x: number, z: number) => boolean) => {
      for (let j = Math.floor(box[1]! / step); j < box[3]! / step; j++) for (let i = Math.floor(box[0]! / step); i < box[2]! / step; i++) {
        const x = (i + 0.12 + 0.76 * rnd(i, j, 11)) * step, z = (j + 0.12 + 0.76 * rnd(i, j, 12)) * step, c = at(m, x, z); if (c <= 0 || c === C.Sand || c === C.Lawn || c === C.Road || c === C.Rail || c === C.Roof || c === C.Paved || c === C.Path || c === C.Tarmac) continue; if (skip(x, z)) continue;
        const here = inBox(townBox, x, z), town = m === far && here; if (here && (town ? !clear(x, z, 2.2) : look(x, z, 1) > 8)) continue;
        const p = rnd(i, j, 13), r = rnd(i, j, 14), t = rnd(i, j, 15), clump = soft(x / 46, z / 46, 21); let h = 0, kind = 0;
        if (c === C.Wood) { if (p > 0.93) continue; h = 9.5 + 5 * soft(x / 60, z / 60, 5) + 4 * r; kind = t < 0.07 ? 2 : t < 0.2 ? 3 : 0; }
        else if (c === C.Grass) { if (p > (clump > 0.6 ? 0.42 : 0.05)) continue; h = 7.5 + 8 * r; kind = t < 0.1 ? 2 : t < 0.34 ? 1 : t < 0.42 ? 3 : 0; }
        else if (c === C.Meadow) { if (p > 0.16 + 0.35 * clump) continue; h = r > 0.86 ? 6 + 4 * t : 1.6 + 2.6 * r; kind = h > 5 ? 3 : 4; }
        else if (c === C.Marsh) { if (p > 0.07) continue; h = 3 + 6 * r; kind = h > 5 ? 1 : 4; }
        else if (c === C.Homes) { if (p > (m === near ? 0.36 : town ? 0.4 : 0.13)) continue; h = town ? 5.5 + 9 * r * r + 2 * t : 7.5 + 7.5 * r; kind = t < 0.1 ? 2 : 0; }
        else if (c === C.Town) { if (p > (town ? 0.05 : 0.022)) continue; h = 6 + 5 * r; } else { if (p > 0.012) continue; h = 4 + 6 * r; }
        if (spots.has(spot(x, z))) continue; const room = kind === 4 ? 1 : 2.6; // no crown through a wall, no trunk on a road
        let ok = true; for (const [a, b] of [[room, 0], [-room, 0], [0, room], [0, -room]]) { const n = at(m, x + a!, z + b!); if (n === C.Roof || n === C.Road || n === C.Water) ok = false; } if (!ok && !(c === C.Wood && m === far)) continue;
        add(x, z, h, kind, rnd(i, j, 16));
      }
    };
    const fineBox = [near.x0, near.z0, near.x0 + near.w * near.cell, near.z0 + near.h * near.cell], clear = (x: number, z: number, r: number) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (look(x + a!, z + b!, 1) > 8 || look(x + a! * 0.5, z + b! * 0.5, 0) > 124) return false; return true; };
    plant(near, 7, fineBox, (x, z) => inHole(x, z)); plant(far, 10, planted as number[], (x, z) => inBox(fineBox, x, z) || inHole(x, z));
    if (raw) for (let i = 0; i < verge.length; i += 4) { const x = verge[i]!, z = verge[i + 1]!, r = verge[i + 3]!; if (inHole(x, z) || inBox(fineBox, x, z) || !inBox(townBox, x, z) || !clear(x, z, 1.2)) continue; add(x, z, verge[i + 2]!, r < 0.06 ? 2 : 0, (r * 7.3) % 1); }
    // ---- lamps: the ones on the map, and one every forty metres along lanes that have none ----
    const posts: number[] = [], lit = new Set<number>(), cell = (x: number, z: number) => Math.floor(x / 36) * 65536 + Math.floor(z / 36), post = (x: number, z: number) => { posts.push(x, z); lit.add(cell(x, z)); };
    for (let i = 0; i < lamps.length; i += 2) post(lamps[i]! / 10, lamps[i + 1]! / 10);
    for (let j = 0; j < near.h; j += 2) for (let i = 0; i < near.w; i += 2) { if (near.cls[j * near.w + i] !== C.Road || !near.dry[j * near.w + i]) continue; const x = near.x0 + (i + 0.5) * near.cell, z = near.z0 + (j + 0.5) * near.cell, u = x / 36 - Math.floor(x / 36), v = z / 36 - Math.floor(z / 36); if (Math.abs(u - 0.5) > 0.28 || Math.abs(v - 0.5) > 0.28 || lit.has(cell(x, z)) || inHole(x, z)) continue; post(x, z); }
    const pool = near.use, pw = near.uw, ph = near.uh, pc_ = near.cell;
    for (let q = 0; q < posts.length; q += 2) { const u = (posts[q]! - near.x0) / pc_, v = (posts[q + 1]! - near.z0) / pc_, R = 10; for (let j = Math.max(0, Math.floor(v - R)); j <= Math.min(ph - 1, v + R); j++) for (let i = Math.max(0, Math.floor(u - R)); i <= Math.min(pw - 1, u + R); i++) { const d2 = ((i + 0.5 - u) ** 2 + (j + 0.5 - v) ** 2) * pc_ * pc_, o = (j * pw + i) * 4 + 3; pool[o] = Math.min(255, pool[o]! + 235 / (1 + d2 / 30) ** 1.5); } }
    // ---- crowns, for the shade under them ----
    const broad = [0.37, 0.44, 0.2, 0.19, 0.6]; for (let q = 0; q < list.length; q += 4) { const u = (list[q]! - near.x0) / near.cell, v = (list[q + 1]! - near.z0) / near.cell; if (u < 0 || v < 0 || u >= near.w || v >= near.h) continue; const R = (broad[Math.floor(list[q + 3]!)]! * list[q + 2]!) / near.cell; for (let j = Math.max(0, Math.floor(v - R)); j <= Math.min(near.h - 1, v + R); j++) for (let i = Math.max(0, Math.floor(u - R)); i <= Math.min(near.w - 1, u + R); i++) { const d = Math.hypot(i + 0.5 - u, j + 0.5 - v), o = (j * near.w + i) * 4; pool[o] = Math.max(pool[o]!, 255 * Math.min(1, Math.max(0, R + 0.5 - d))); } }
    if (raw) for (let q = 0; q < list.length; q += 4) { const x = list[q]!, z = list[q + 1]!; if (!inBox(townBox, x, z)) continue; const u = (x - PX) / PC, v = (z - PZ) / PC, R = (broad[Math.floor(list[q + 3]!)]! * list[q + 2]!) / PC; for (let j = Math.floor(v - R); j <= v + R; j++) for (let i = Math.floor(u - R); i <= u + R; i++) { const o = (j * PW + i) * 4 + 2; plan[o] = Math.max(plan[o]!, 255 * Math.min(1, Math.max(0, R + 0.5 - Math.hypot(i + 0.5 - u, j + 0.5 - v)))); } }
    const n = list.length / 4, bins = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const k = Math.floor(list[i * 4]! / grove) * 4096 + Math.floor(list[i * 4 + 1]! / grove); let b = bins.get(k); if (!b) bins.set(k, (b = [])); b.push(i); }
    const trees = new Float32Array(n * 4), groves: Grove[] = []; let o = 0;
    for (const b of bins.values()) { const q: Grove = { first: o, count: b.length, x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, top: 0 }; for (const i of b) { const x = list[i * 4]!, z = list[i * 4 + 1]!, h = list[i * 4 + 2]!; trees.set([x, z, h, list[i * 4 + 3]!], o++ * 4); q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x); q.z0 = Math.min(q.z0, z); q.z1 = Math.max(q.z1, z); q.top = Math.max(q.top, h); } groves.push(q); }
    // ---- boxes, sorted by square and by how far away they still matter ----
    let town: Town | null = null;
    if (raw) {
      const N = level.length, side = 256, L = 4, cols = Math.ceil(65536 / Q[5]! / side), key = new Uint32Array(N), start = new Uint32Array(cols * cols * L + 1); for (let i = 0; i < N; i++) { key[i] = (Math.floor((bx[i * 4 + 1]! - Q[4]!) / side) * cols + Math.floor((bx[i * 4]! - Q[3]!) / side)) * L + level[i]!; start[key[i]! + 1]!++; } for (let i = 1; i < start.length; i++) start[i]! += start[i - 1]!;
      const boxes = new Uint32Array(N * 4), at = start.slice(), cells: TownCell[] = [], by = new Map<number, TownCell>(); for (let k = 0; k < cols * cols; k++) { const a = start[k * L]!, m = [0, 1, 2, 3].map((l) => start[k * L + l + 1]! - start[k * L + l]!) as TownCell['many']; if (start[k * L + L]! > a) { const c: TownCell = { first: a, many: m, x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, top: 0 }; cells.push(c); by.set(k, c); } }
      for (let i = 0; i < N; i++) { const o = at[key[i]!]!++ * 4, x = bx[i * 4]!, z = bx[i * 4 + 1]!, r = bx[i * 4 + 2]!, c = by.get(Math.floor(key[i]! / L))!; for (let k = 0; k < 4; k++) boxes[o + k] = bw[i * 4 + k]!; c.x0 = Math.min(c.x0, x - r); c.x1 = Math.max(c.x1, x + r); c.z0 = Math.min(c.z0, z - r); c.z1 = Math.max(c.z1, z + r); c.top = Math.max(c.top, bx[i * 4 + 3]!); }
      town = { boxes, cells, plan };
    }
    const out = maps.map(({ w, h, cover, use, uw, uh }) => ({ w, h, cover, use, uw, uh })); (self as unknown as Worker).postMessage({ town, wide: out[0], fine: out[1], trees, groves, lamps: new Float32Array(posts) }, [trees.buffer, ...(town ? [town.boxes.buffer, town.plan.buffer] : []), ...out.flatMap((m) => [m.cover.buffer, m.use.buffer])] as Transferable[]);
  };
}

/** `mapped`, `lamps`: trees and street lamps known to the map, in decimetres. `hole`: x0, z0, x1, z1 of the square that has trees of its own. */
export function loadLandMaps(url: string, mapped: number[], lamps: number[], blocks: number[][], ways: WaysFile | null, hole: number[], grove: number): Promise<LandMaps> {
  const w = hire(at('/workers/land.js'), { type: 'module' }); // (a file, and not an address made for a piece of text: to get one of those the page has to wait for the browser, which took up to 300 ms while everything else was loading)
  return new Promise<LandMaps>((done, fail) => { w.onmessage = (e) => done(e.data as LandMaps); w.onerror = (e) => fail(new Error(`land maps: ${e.message}`)); w.postMessage({ url, town: at('/data/town.bin'), plan: TOWN, boxes: BOXES, wide: WIDE, fine: FINE, mapped, lamps, blocks, towers: at('/data/horizon.json'), ways, hole, band: BAND ? PIECES : null, grove, planted: AROUND.trees } satisfies Order); }).finally(() => w.terminate());
}
