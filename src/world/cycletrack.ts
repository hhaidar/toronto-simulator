/**
 * Kerbs and posts of the cycle tracks. Where the City has built a track, a row of precast kerbs with a flexible post between
 * them stands just inside the painted line; its other cycle lanes are paint only. Everything follows the lines in streets.json.
 */
import { m4, type V2 } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { toModel, type PropSpec } from '../models/props/kit.ts';
import { P } from '../models/props/mats.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { downtown } from '../shared/sheets.ts';

/** Streets listed as cycle tracks in the City's cycling network (open data); Bay, Beverley, Yonge and the rest are listed as painted lanes. */
const TRACK = /^((Adelaide|Richmond) Street (East|West)|University Avenue|Blue Jays Way|Gerrard Street East|(Lower )?(Sherbourne|Simcoe) Street|Peter Street|Shuter Street|The Esplanade|Wellington Street West|York Street)$/;
/** Where streetcars share a street with bicycles, from Parliament Street over the Don, there is paint only: kerbs would stand in the outer lane. */
const PAINTED = 'Gerrard Street East';
/** Built with a low kerb that bicycles can ride over, without posts. */
const NO_POSTS = 'Sherbourne Street';
/** Metres: one kerb and one post, from the line into the lane, free at the start and at the end of a block, around crossings and stops. */
const EVERY = 5, INSIDE = 0.17, FREE = [6, 7] as const, CROSSING = 3.4, STOP = 15;
/** World boxes x0, z0, x1, z1 where fire engines drive out over the track: nothing stands there, neither kerb nor post. */
const ENGINES: readonly (readonly [number, number, number, number])[] = downtown([[-645, -320, -595, -300]]); // Fire Station 332, Adelaide Street West

const band = defineMaterial('track.band', { color: [0.6, 0.63, 0.66], rough: 0.24, metal: 0.35, noSnow: true });
const kerb: PropSpec = {
  lodDist: [16], maxDist: 210, solid: 0,
  build(k) {
    const side: V2[] = [[-0.12, 0], [0.12, 0], [0.105, 0.085], [0.07, 0.125], [-0.07, 0.125], [-0.105, 0.085]];
    k.mat(P.concrete).prism('z', side, -0.62, 0.62, { caps: false, crease: 50 });
    for (const a of [0, Math.PI]) k.at(m4.rotY(a), (q) => { q.mat(P.concrete).prism('z', side, 0.62, 0.9, { scale: 0.42, crease: 50 }); if (q.near) q.mat(band).at(m4.mul(m4.translate(0, 0.102, 0.745), m4.rotX(-Math.PI / 2 + 0.25)), (f) => f.rect(-0.045, -0.05, 0.09, 0.1, 0.004)); });
    if (k.near) for (const z of [-0.42, 0.42]) k.mat(P.wornIron).cyl([0, 0.12, z], [0, 0.128, z], 0.022, 0.02, 10, 'top');
  },
};
const post: PropSpec = {
  lodDist: [13, 40], maxDist: 170, solid: 0,
  build(k) {
    k.mat(P.rubber).turn(0, 0, [[0.105, 0], [0.1, 0.02], [0.06, 0.034], [0.046, 0.06]], 16);
    k.mat(P.white).turn(0, 0, [[0.04, 0.05], [0.038, 0.78], [0.032, 0.806], [0.016, 0.82], [0, 0.823]], 14);
    for (const y of [0.52, 0.65]) k.mat(band).turn(0, 0, [[k.pick(0.0405, 0.041, 0.047), y], [k.pick(0.0405, 0.041, 0.047), y + 0.078]], 14);
  },
};
export const trackModels = () => ({ kerb: toModel('track.kerb', kerb), post: toModel('track.post', post) });

export interface TrackPiece { kind: 'kerb' | 'post'; x: number; z: number; yaw: number; /** radians, for posts that a car has run over */ pitch: number }

export function cycleTrack(s: StreetsFile): TrackPiece[] {
  const out: TrackPiece[] = [], rand = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  const roads = s.edges.filter((e) => e.bike && TRACK.test(e.name) && !(e.tram && e.name === PAINTED)), cross = s.walkEdges.filter((e) => e.kind === 1).map((e) => [s.walkNodes[e.a]!, s.walkNodes[e.b]!] as const);
  const free = (x: number, z: number) => !ENGINES.some((b) => x > b[0] && z > b[1] && x < b[2] && z < b[3]) && !s.stops.some((q) => q.kind !== 'subway' && Math.hypot(q.x - x, q.z - z) < STOP) && !cross.some(([a, b]) => Math.abs(a.x - x) < 40 && Math.abs(a.z - z) < 40 && off(x, z, a.x, a.z, b.x, b.z) < CROSSING);
  for (const m of s.markings) {
    if (m.t !== 0 || m.w !== 0.15 || m.dash) continue; // the inner line of a cycle lane
    const p = m.p, c = (p.length >> 2) * 2, mx = (p[c - 2]! + p[c]!) / 2, mz = (p[c - 1]! + p[c + 1]!) / 2; let road = null, nx = 0, nz = 0, best = 0.5;
    for (const e of roads) for (let i = 0; i + 3 < e.pts.length; i += 2) {
      const ax = e.pts[i]!, az = e.pts[i + 1]!, dx = e.pts[i + 2]! - ax, dz = e.pts[i + 3]! - az, l = Math.hypot(dx, dz) || 1, t = ((mx - ax) * dx + (mz - az) * dz) / l; if (t < 0 || t > l) continue;
      const d = ((mx - ax) * -dz + (mz - az) * dx) / l, q = Math.abs(Math.abs(d) - (e.width / 2 - 1.7)); if (q < best) { best = q; road = e; nx = (-dz / l) * Math.sign(d); nz = (dx / l) * Math.sign(d); } // towards the kerb
    }
    if (!road) continue;
    let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
    const n = Math.floor((L - FREE[0] - FREE[1]) / EVERY), s0 = (L - n * EVERY) / 2; if (n < 1) continue;
    const put = (kind: TrackPiece['kind'], u: number) => {
      let i = 2, l = 0; for (; i < p.length; i += 2) { l = Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); if (u <= l || i + 2 >= p.length) break; u -= l; }
      const dx = (p[i]! - p[i - 2]!) / l, dz = (p[i + 1]! - p[i - 1]!) / l, sd = -dz * nx + dx * nz > 0 ? 1 : -1, x = p[i - 2]! + dx * u - dz * sd * INSIDE, z = p[i - 1]! + dz * u + dx * sd * INSIDE; if (!free(x, z)) return;
      const r = rand(x, z); if (kind === 'post' && r < 0.05) return; // gone
      out.push({ kind, x, z, yaw: Math.atan2(-dx, -dz) + (kind === 'post' ? r * 6.283 : (r - 0.5) * 0.02), pitch: kind === 'post' && r > 0.94 ? 0.12 + (r - 0.94) * 7 : 0 });
    };
    for (let k = 0; k < n; k++) { put('kerb', s0 + (k + 0.5) * EVERY); if (k && road.name !== NO_POSTS) put('post', s0 + k * EVERY); }
  }
  return out;
}
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
