/**
 * What people do with their time off: a book on a bench, a picnic on the lawn, a snapshot of the big sign, a shoelace on the way. Where there is room for it (`laySpare`), when
 * there is anybody (`spareNow`) and who does what (`seated`, `onTheWay`). The movements come from tools/people/pastimes.ts, what lies in the hands and on the grass from app/spare.ts.
 */
import { landAt } from '../shared/land.ts';
import type { Ctx } from './ctx.ts';
import { ACT, WHO } from './types.ts';
import { hash2, hypot } from './util.ts';
import { campus, PATH, PULL, type Walk } from './walk.ts';
import { downtown } from '../shared/sheets.ts';

/** Goes on where ACT ends; 60 to 79 are free for this. */
export const SPARE = { /** a book, on a seat */ Read: 60, /** the same on the grass */ GrassRead: 61, /** on the grass, with others */ Grass: 62, /** leaning back on both hands */ Rest: 63, Lie: 64, /** a laptop on the knees */ Type: 65, SitPhone: 66, /** taking a picture */ Photo: 67, Selfie: 68, /** with a map of the city */ Map: 69, /** tying a shoelace */ Shoe: 70, /** stretching before a run */ Lunge: 71, Guitar: 72 } as const;
export const isSpare = (act: number): boolean => act >= 60 && act < 80;
/** Neither on their feet nor about to be: pigeons and dogs need not mind them. */ export const lowDown = (act: number): boolean => (act >= SPARE.Read && act <= SPARE.SitPhone) || act === SPARE.Shoe;
/** Goes on where POST ends. */
export const LEISURE = { Picnic: 40, Lawn: 41, /** a garden chair by the water */ Chair: 42, Table: 43, Stretch: 44, Busker: 45, Listen: 46, /** two in one picture */ Snap: 47 } as const;
/** Something spread out on the grass, nine numbers each: x, z, yaw, slope along its -Z, kind, first post on it, how many, a number of its own, how much higher than the lawn it lies. */
export const RUG = { size: 9, /** with food in the middle */ Picnic: 1, /** for one */ Towel: 2, /** two in the sun */ Pair: 3, /** like Picnic, with somebody stretched out along the +X side */ Side: 4 } as const;
/** The movement for each of them, and what to do instead if the people were built without it. The page sets `CAN.rest` to false if nobody can sit on the ground: then nobody does. */
export const SPARE_CLIPS: Readonly<Record<number, readonly string[]>> = { 60: ['sit_read', 'sit'], 61: ['grass_read'], 62: ['grass_sit'], 63: ['grass_rest'], 64: ['grass_lie'], 65: ['sit_type', 'sit'], 66: ['sit_phone', 'sit'], 67: ['photo', 'phone_text'], 68: ['selfie', 'phone_text'], 69: ['read_map', 'phone_text'], 70: ['laces', 'idle_1'], 71: ['lunge', 'idle_1'], 72: ['guitar', 'idle_1'] };
export const CAN = { rest: true };

/** Lawns where people lie about on a warm day: x, z, radius, how many picnics and how many others there is room for. */
const PARKS: readonly (readonly [number, number, number, number, number])[] = downtown([
  /* Trinity Bellwoods */ [-2543, -735, 330, 24, 26], /* Grange */ [-694, -847, 95, 7, 8], /* Berczy */ [450, 27, 60, 3, 3], /* HTO, both */ [-823, 815, 95, 4, 5], [-1011, 809, 70, 2, 3], /* Sugar Beach */ [928, 728, 90, 3, 7], /* Harbour Square */ [138, 862, 120, 5, 6],
  /* Music Garden */ [-1348, 759, 85, 3, 3], /* St. James */ [728, -221, 95, 6, 7], /* Moss */ [1024, -653, 110, 3, 4], /* Coronation */ [-2316, 787, 270, 8, 10], /* Canoe Landing */ [-1459, 496, 110, 3, 4], /* Alexandra */ [-1680, -928, 110, 4, 6], /* Stanley */ [-2321, -112, 90, 3, 3],
  /* the Quad of Kerr Hall */ [507, -1210, 52, 3, 5],
  /* Little Norway */ [-1740, 923, 85, 3, 3], /* Roundhouse */ [-449, 492, 110, 2, 4], /* Trinity Square */ [163, -803, 60, 1, 2], /* Love Park */ [-112, 694, 50, 1, 2], /* 50 Queens Quay */ [536, 596, 60, 1, 2],
]);
/** Where the case of a street musician stands open (busker_spot in public/data/extras.json: x, z, yaw), as far as somebody plays there: Sankofa Square, Queen at Yonge. */
const BUSKERS: readonly (readonly [number, number, number])[] = downtown([[348, -930, 0.52], [317.7, -568.19, 1.57]]);

/** Sand lies a little higher than the lawns, and so does whoever lies on it: by how much, for post p. */
export function onSand(rugs: Float32Array, p: number): number { for (let o = 0; o < rugs.length; o += RUG.size) if (p >= rugs[o + 5]! && p < rugs[o + 5]! + rugs[o + 6]!) return rugs[o + 8]!; return 0; }

type Put = (x: number, z: number, yaw: number, kind: number, act: number, pull: number, p: number, band: number) => number;
/** Called by Posts, in a worker. `put` gives back the number of the post. */
export function laySpare(w: Walk, seed: number, sights: readonly (readonly [number, number, number, number, number])[], put: Put, band: () => number): Float32Array {
  const s = w.s, rugs: number[] = [], h = (i: number, k: number): number => hash2(i, seed * 47 + k), free = (x: number, z: number, r: number): boolean => !w.net.road.at(x, z) && w.stands(x, z, 0.3) && !w.bump(x, z, r);
  // seats that nobody used so far: garden chairs on the sand, picnic tables
  s.furniture.forEach(([kind, x, z, yaw], i) => {
    if (kind !== 'muskoka_chair' && kind !== 'picnic_table') return; const c = Math.cos(yaw), q = Math.sin(yaw), at = (lx: number, lz: number, turn: number, k: number, act: number, p: number, b: number): number => put(x + lx * c + lz * q, z - lx * q + lz * c, yaw + turn, k, act, PULL.Leisure, p, b);
    if (kind === 'muskoka_chair') { at(0, -0.12, 0, LEISURE.Chair, ACT.Sit, 0.4, band()); return; }
    const b = band(), side = h(i, 1) < 0.5 ? 1 : -1, m = 1 + Math.floor(h(i, 2) * 3.4); for (let k = 0; k <= Math.min(3, m); k++) { const front = k % 2 ? -1 : 1; at((k < 2 ? side : -side) * 0.42, front * 0.69, front > 0 ? 0 : Math.PI, LEISURE.Table, ACT.Table, campus(x, z) ? 0.75 : 0.42, b); }
  });
  // on the grass: far enough from the path to be out of the way, near enough to walk off along it
  const lawns = [...s.grass, ...(s.sand ?? [])].map((p, n) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const o = p.outer; for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]!); x1 = Math.max(x1, o[i]!); z0 = Math.min(z0, o[i + 1]!); z1 = Math.max(z1, o[i + 1]!); } return { rings: [o, ...(p.holes ?? [])], x0, z0, x1, z1, sand: n >= s.grass.length }; });
  PARKS.forEach(([px, pz, R, picnics, others], park) => {
    const mine = lawns.filter((l) => l.x1 > px - R && l.x0 < px + R && l.z1 > pz - R && l.z0 < pz + R && Math.min(l.x1 - l.x0, l.z1 - l.z0) > 3), paths: number[] = []; for (let e = 0; e < w.nE; e++) if (!w.shut[e] && w.kind[e] !== 1 && hypot(w.X[w.A[e]!]! - px, w.Z[w.A[e]!]! - pz) < R + w.len[e]! + 14) paths.push(e);
    const lawn = (x: number, z: number, list = mine): boolean => list.some((l) => { if (x < l.x0 || x > l.x1 || z < l.z0 || z > l.z1) return false; let c = false; for (const r of l.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; });
    const way = (x: number, z: number): number => { let best = 99; for (const e of paths) { const a = w.A[e]!, t = Math.max(0, Math.min(w.len[e]!, (x - w.X[a]!) * w.ux[e]! + (z - w.Z[a]!) * w.uz[e]!)); best = Math.min(best, hypot(w.X[a]! + w.ux[e]! * t - x, w.Z[a]! + w.uz[e]! * t - z)); } return best; };
    const beach = mine.filter((l) => l.sand), sites: [number, number, number][] = []; let last = -1;
    for (let k = 0, tries = 0; k < picnics + others && tries < (picnics + others) * 70; tries++) {
      const picnic = k < picnics, room = picnic ? 2.3 : 1.35, g = h(park, tries * 3 + 1000) * 6.283, d = Math.sqrt(h(park, tries * 3 + 1001)) * R, x = px + Math.cos(g) * d, z = pz + Math.sin(g) * d, u = h(park, tries * 3 + 1002);
      if (!lawn(x, z) || sites.some(([a, b, r]) => hypot(a - x, b - z) < (picnic && r > 2 ? 9 : 6.5)) || !free(x, z, room * 0.75)) continue; const p = way(x, z); if (p < room + 0.6 || p > 12.5) continue;
      let fits = true; for (let q = 0; q < 8 && fits; q++) { const a = x + Math.cos(q * 0.7854) * room, b = z + Math.sin(q * 0.7854) * room; fits = lawn(a, b) && free(a, b, 0.35); } if (!fits) continue;
      // a blanket lies on a slope, but nobody lies down where it is steep; it is turned so that it slopes from end to end and not sideways
      const gx = (landAt(x + 1, z) - landAt(x - 1, z)) / 2, gz = (landAt(x, z + 1) - landAt(x, z - 1)) / 2, steep = hypot(gx, gz); if (steep > 0.09 || Math.abs(landAt(x + 1, z + 1) + landAt(x - 1, z - 1) - 2 * landAt(x, z)) > 0.05) continue;
      const yaw = steep > 0.004 ? Math.atan2(-gx, -gz) : u * 6.283, c = Math.cos(yaw), s1 = Math.sin(yaw), b = band(), id = Math.floor(u * 1e6), at = (lx: number, lz: number, turn: number, kind: number, act: number, chance: number): number => put(x + lx * c + lz * s1, z - lx * s1 + lz * c, yaw + turn, kind, act, PULL.Leisure, chance, b);
      sites.push([x, z, room]); k++; const v = h(id, 1), sand = lawn(x, z, beach), rug = (kind: number, first: number, n: number): void => void rugs.push(x, z, yaw, Math.atan(steep), kind, first, n, u, sand ? 0.036 : 0);
      if (picnic) {
        // round the food, each turned a little so that the legs go past it and past each other; or one of them stretched out along the edge; the fourth sits apart in the grass
        const m = v < 0.36 ? 2 : v < 0.8 ? 3 : 4, flat = m < 4 && h(id, 2) < 0.3, turn = 0.6, chance = 0.66; let first = -1;
        if (flat) { first = at(0.84, 0.08, 0, LEISURE.Picnic, SPARE.Lie, chance); if (m === 2) at(-0.74, 0, -Math.PI / 2 + 0.25, LEISURE.Picnic, SPARE.Grass, chance); else for (const f of [1, -1]) at(-0.42, f * 0.72, (f > 0 ? 0 : Math.PI) + f * 0.5, LEISURE.Picnic, SPARE.Grass, chance); }
        else { const spin = h(id, 3) * 0.5, n = Math.min(3, m); for (let j = 0; j < n; j++) { const a = spin + j * (n === 2 ? 2.7 : 2.094), lx = Math.cos(a) * 0.78, lz = Math.sin(a) * 0.78, p = at(lx, lz, Math.atan2(lx, lz) + turn, LEISURE.Picnic, j === 1 && h(id, 4) < 0.4 ? SPARE.Rest : SPARE.Grass, chance); if (!j) first = p; } if (m === 4) { const a = spin + 1.047, lx = Math.cos(a) * 1.35, lz = Math.sin(a) * 1.35; at(lx, lz, Math.atan2(lx, lz) + Math.PI, LEISURE.Picnic, SPARE.Rest, chance); } }
        rug(flat ? RUG.Side : RUG.Picnic, first, m);
      } else {
        // alone with a book or the sun, or two of them; never the same as the one before
        let t = v < 0.42 ? 0 : v < 0.62 ? 1 : v < 0.8 ? 2 : 3; if (t === last) t = (t + 1) % 4; last = t; const chance = 0.6;
        if (t === 3) { const p = at(-0.42, 0.45, 0.12, LEISURE.Lawn, SPARE.Rest, chance); at(0.42, 0.45, -0.12, LEISURE.Lawn, SPARE.Grass, chance); rug(RUG.Pair, p, 2); } else { const p = at(0, t === 1 ? 0.05 : 0.4, 0, LEISURE.Lawn, t === 0 ? SPARE.GrassRead : t === 1 ? SPARE.Lie : SPARE.Rest, chance); if (t === 1 || sand || h(id, 5) < 0.45) rug(RUG.Towel, p, 1); }
      }
    }
  });
  // before a run, at the side of the path along the water and in the parks
  for (let e = 0; e < w.nE; e++) {
    if (w.shut[e] || w.kind[e] === 1 || w.run[e]! < 0.0029 || w.len[e]! < 9 || h(e, 400) > w.len[e]! * 0.0022) continue; const a = w.A[e]!, t = w.len[e]! * (0.25 + 0.5 * h(e, 401)), side = h(e, 402) < 0.5 ? 1 : -1, off = (side > 0 ? w.hi[e]! : w.lo[e]!) - side * 0.1, x = w.X[a]! + w.ux[e]! * t - w.uz[e]! * off, z = w.Z[a]! + w.uz[e]! * t + w.ux[e]! * off, along = Math.atan2(-w.ux[e]!, -w.uz[e]!), b = band();
    if (!free(x, z, 0.5)) continue; put(x, z, along + (h(e, 403) - 0.5) * 0.5, LEISURE.Stretch, SPARE.Lunge, PULL.Run, 0.8, b); const x2 = x + w.ux[e]! * 1.45, z2 = z + w.uz[e]! * 1.45; if (h(e, 404) < 0.35 && free(x2, z2, 0.4)) put(x2, z2, along + Math.PI + (h(e, 405) - 0.5) * 0.4, LEISURE.Stretch, h(e, 406) < 0.5 ? SPARE.Shoe : ACT.Idle, PULL.Run, 0.8, b);
  }
  // music, and those who stop for it; they are there only while somebody plays, because all of them ask the same number
  BUSKERS.forEach(([x, z, yaw], i) => {
    const c = Math.cos(yaw), q = Math.sin(yaw), b = band(), to = (lx: number, lz: number): [number, number] => [x + lx * c + lz * q, z - lx * q + lz * c]; { const [a, d] = to(-0.02, 0.02); put(a, d, yaw, LEISURE.Busker, SPARE.Guitar, PULL.Leisure, i ? 0.8 : 1, b); } // (on the square there is always somebody)
    [[-1.15, -2.7, 0.55], [0.35, -3.05, 0.42], [1.35, -2.35, 0.3]].forEach(([lx, lz, p], k) => { const [a, d] = to(lx!, lz!); if (free(a, d, 0.3)) put(a, d, yaw + Math.atan2(lx! + 0.02, lz! - 0.02), LEISURE.Listen, k === 1 ? ACT.Idle : h(i, 420 + k) < 0.4 ? SPARE.Photo : ACT.Wait, PULL.Leisure, p!, b); });
  });
  // two with their backs to something famous, on squares and paths: pavements have flower beds
  sights.forEach(([tx, tz, near, far, want], q) => {
    const list: number[] = []; for (let e = 0; e < w.nE; e++) { if (w.kind[e] !== PATH || w.shut[e]) continue; const d = hypot(w.X[w.A[e]!]! - tx, w.Z[w.A[e]!]! - tz); if (d > near && d < far) list.push(e); }
    for (let k = 0, n = 0; k < 40 && n < Math.ceil(want / 6) && list.length; k++) {
      const e = list[Math.floor(h(q, 500 + k) * list.length)]!, a = w.A[e]!, t = w.len[e]! * h(q, 550 + k), off = w.lo[e]! + (w.hi[e]! - w.lo[e]!) * (0.35 + 0.3 * h(q, 600 + k)), x = w.X[a]! + w.ux[e]! * t - w.uz[e]! * off, z = w.Z[a]! + w.uz[e]! * t + w.ux[e]! * off, yaw = Math.atan2(tx - x, tz - z), c = Math.cos(yaw), s1 = Math.sin(yaw), b = band();
      if (!free(x, z, 0.45) || !free(x + 0.46 * c, z - 0.46 * s1, 0.35)) continue; n++; put(x, z, yaw - 0.1, LEISURE.Snap, SPARE.Selfie, PULL.Leisure, 0.4, b); put(x + 0.46 * c + 0.06 * s1, z - 0.46 * s1 + 0.06 * c, yaw + 0.22, LEISURE.Snap, ACT.Idle, PULL.Leisure, 0.4, b);
    }
  });
  return Float32Array.from(rugs);
}

const ramp = (x: number, a: number, b: number): number => { const t = (x - a) / (b - a); return t < 0 ? 0 : t > 1 ? 1 : t; };
/** Between a and d o'clock, in full from b to c. */ const from = (h: number, a: number, b: number, c: number, d: number): number => ramp(h, a, b) * (1 - ramp(h, c, d));
/** How much of a kind of place is taken now, 0..1; `run`: how many run at this hour. */
export function spareNow(kind: number, c: Ctx, run: number): number {
  const dry = Math.max(0, 1 - 5 * c.rain) * Math.max(0, 1 - 3 * c.wet) * Math.max(0, 1 - 6 * c.snowCover) * (c.snow > 0.02 ? 0 : 1), free = c.weekday === 0 || c.weekday === 6 ? 1.25 : 1, light = 1 - ramp(c.night, 0.25, 0.7);
  if (!CAN.rest && (kind <= LEISURE.Lawn || (kind >= LEISURE.Stretch && kind <= LEISURE.Listen))) return 0;
  switch (kind) {
    case LEISURE.Picnic: return c.day < 121 || c.day > 273 ? 0 : dry * free * light * ramp(c.temp, 14, 19) * from(c.hour, 11, 13, 19.3, 21);
    case LEISURE.Lawn: return c.day < 105 || c.day > 288 ? 0 : dry * free * light * ramp(c.temp, 15, 20) * from(c.hour, 9.5, 12, 18.5, 20.5);
    case LEISURE.Chair: return dry * free * (1 - 0.6 * (1 - light)) * ramp(c.temp, 9, 19) * from(c.hour, 7.5, 11, 20.5, 23);
    case LEISURE.Table: return dry * free * light * ramp(c.temp, 10, 18) * from(c.hour, 10.5, 12, 18.5, 21);
    case LEISURE.Stretch: return dry * run;
    case LEISURE.Busker: case LEISURE.Listen: return dry * ramp(c.temp, 3, 13) * from(c.hour, 11, 12, 21, 22.5);
    case LEISURE.Snap: return dry * light * ramp(c.temp, -6, 12) * from(c.hour, 8.5, 11, 19.5, 21.5);
  }
  return 0;
}
/** What somebody who sits down on a bench or stops for a sight does there, if nobody beside them does it already (`near`). `r`: 0..1. */
export function seated(act: number, sight: boolean, roof: boolean, r: number, c: Ctx, near: (act: number) => boolean): number {
  if (!CAN.rest) return sight ? ACT.Phone : act;
  if (sight) { const a = r < 0.4 && c.night < 0.6 ? SPARE.Photo : r < 0.5 && c.night < 0.4 ? SPARE.Map : r < 0.74 ? ACT.Phone : ACT.Idle; return near(a) ? ACT.Idle : a; }
  if (act !== ACT.Sit) return act; const light = c.night < 0.35, book = light && c.temp > (roof ? -2 : 9) ? (roof ? 0.14 : 0.25) : 0, lap = light && !roof && c.temp > 13 && c.hour > 9 && c.hour < 19 ? 0.06 : 0, a = r < book ? SPARE.Read : r < book + lap ? SPARE.Type : r > 0.7 ? SPARE.SitPhone : ACT.Sit;
  return a !== ACT.Sit && near(a) ? ACT.Sit : a;
}
/** Somebody on their own who stops on the way: now and then for a shoelace, visitors for a picture or to look at the map. Gives what they do and for how long, or null. */
export function onTheWay(r: number, who: number, c: Ctx): readonly [number, number] | null {
  if (!CAN.rest || c.rain > 0.05 || c.snow > 0.05) return null; if (r < 0.035) return c.snowCover < 0.2 ? [SPARE.Shoe, 7.5] : null; if (c.night > 0.5 || (who !== WHO.Leisure && who !== WHO.Any && who !== WHO.Couple)) return null; return r < 0.09 ? [SPARE.Photo, 7] : r < 0.125 ? [SPARE.Map, 14] : null;
}
