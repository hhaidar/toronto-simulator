/** Single places: entrances of the underground walkway, terraces, buskers, strings of bulbs, and what winter brings: lit trees and poles, the rink. */
import { rng } from '../../../src/core/geo.ts';
import { CURB_H } from '../../../src/shared/geo-ref.ts';
import type { ArtFile, ExtrasFile } from '../../../src/world/extras-types.ts';
import { lineLen, pointAt, PointGrid, r2, r3 } from '../streets-geom.ts';
import { yawOf, type Site, type Wall } from './site.ts';
import { DOWNTOWN, downtown } from '../../../src/shared/sheets.ts';
import { VALLEY } from '../../../src/shared/valley.ts';

const LIT = 4;
/** Crossings with a way down to the walkway. */
const CROSSINGS: [string, string][] = [
  ['Bay Street', 'Front Street West'], ['Bay Street', 'Wellington Street West'], ['Bay Street', 'King Street West'], ['Bay Street', 'Adelaide Street West'], ['Bay Street', 'Richmond Street West'], ['Bay Street', 'Queen Street West'], ['Bay Street', 'Dundas Street West'],
  ['York Street', 'Front Street West'], ['York Street', 'Wellington Street West'], ['York Street', 'King Street West'], ['York Street', 'Adelaide Street West'], ['York Street', 'Richmond Street West'], ['University Avenue', 'King Street West'], ['University Avenue', 'Adelaide Street West'], ['Simcoe Street', 'Wellington Street West'], ['Simcoe Street', 'King Street West'],
  ['Yonge Street', 'King Street West'], ['Yonge Street', 'Queen Street West'], ['Yonge Street', 'Dundas Street West'], ['Yonge Street', 'Adelaide Street West'], ['John Street', 'King Street West'], ['John Street', 'Wellington Street West'], ['Victoria Street', 'King Street East'],
];
const BUSKERS: [number, number, string][] = downtown([[-1110, -532, 'Queen and Spadina'], [345, -930, 'Yonge and Dundas'], [300, -560, 'Yonge and Queen'], [-60, 128, 'Union Station'], [-318, 940, 'the harbour'], [560, 60, 'the market'], [-1276, -1120, 'Kensington Avenue'], [-10, -585, 'City Hall'], [-420, 175, 'the way to the tower'], [-560, -170, 'the theatres']]);
const FESTOONS: [string, number, number, number, number][] = downtown([['Kensington Avenue', -1400, -1400, -1150, -1000], ['Baldwin Street', -1420, -1400, -1130, -1100], ['Baldwin Street', -830, -1400, -600, -1100], ['Market Street', 400, -200, 900, 300], ['Augusta Avenue', -1500, -1290, -1300, -1150]]);

export function places(site: Site, art: ArtFile, out: ExtrasFile): void {
  const { streets, R, claim, fits, walls, wallGrid, solid, paths, pool } = site, pic = (id: string) => art.pictures.findIndex((p) => p.id === id), aspect = (i: number) => art.pictures[i]!.w / art.pictures[i]!.h;
  const thing = (id: string, x: number, y: number, z: number, yaw: number, set = out.things): void => { (set[id] ??= []).push([r2(x), r2(y), r2(z), r2(yaw)]); }, lit = (p: number, x: number, y: number, z: number, yaw: number, w: number): void => { out.papers.push([p, LIT, r3(x), r3(y), r3(z), r2(yaw), r3(w), r3(w / aspect(p))]); };
  const named = streets.edges.filter((e) => e.name && !e.elev);

  // ---- the underground walkway
  const way = pic('path'), wayin = pic('wayin'); let blades = 0, totems = 0;
  for (const [A, B] of CROSSINGS) {
    const ends = (n: string) => new Set(named.filter((e) => e.name === n || (n.endsWith(' West') && e.name === n.replace(' West', ' East'))).flatMap((e) => [e.a, e.b])), a = ends(A), b = ends(B), nodes = [...a].filter((n) => b.has(n)); if (!nodes.length) { console.log(`no crossing of ${A} and ${B}`); continue; }
    const x = nodes.reduce((s, n) => s + streets.nodes[n]!.x, 0) / nodes.length, z = nodes.reduce((s, n) => s + streets.nodes[n]!.z, 0) / nodes.length, near = [...wallGrid.within(x, z, 75)].map((q) => q.v).filter((v, i, l) => l.indexOf(v) === i).map((v) => walls[v]!);
    const cand = near.flatMap((w) => { if (w.L < 6 || w.b.y1 < 16 || !(w.front || w.shops.length)) return []; const far = Math.hypot(w.x0 - x, w.z0 - z) > Math.hypot(w.x0 + w.dx * w.L - x, w.z0 + w.dz * w.L - z), aim = far ? w.L - 4 : 4, piers = w.shops.flatMap((s) => [s.u0, s.u1]).filter((u) => u > 0.8 && u < w.L - 0.8), u = piers.length ? piers.reduce((p, q) => (Math.abs(q - aim) < Math.abs(p - aim) ? q : p)) : aim, px = w.x0 + w.dx * u, pz = w.z0 + w.dz * u, d = Math.hypot(px - x, pz - z); return d > 9 && d < 52 && paths.near(px + w.nx * 2.2, pz + w.nz * 2.2, 5).d < Infinity && solid.ray(px + w.nx * 0.3, pz + w.nz * 0.3, w.nx, w.nz, 2.6) === Infinity ? [{ w, u, px, pz, d }] : []; }).sort((p, q) => p.d - q.d);
    const spots: [number, number][] = [];
    for (const { w, px, pz } of cand) { // one sign per corner, in turn a blade on the wall and a slab beside the door
      if (spots.length >= 3) break; if (spots.some(([a, b]) => Math.hypot(px - a, pz - b) < 16)) continue; let slab = false;
      if (spots.length % 2) for (const o of [1.2, -1.2, 2.2, -2.2, 3.2]) for (const off of [0.75, 1.1]) {
        if (slab) break; const tx = px + w.dx * o + w.nx * off, tz = pz + w.dz * o + w.nz * off; if (!fits(tx, tz, 0.34, { lane: 0.2, wall: 0.02 })) continue;
        thing('path_totem', tx, CURB_H, tz, yawOf(w.dx, w.dz)); claim(tx, tz, 0.5); totems++; slab = true;
        for (const s of [-1, 1]) { const nx = w.dx * s, nz = w.dz * s; lit(way, tx + nx * 0.0775, CURB_H + 2.42, tz + nz * 0.0775, yawOf(nx, nz), 0.5); lit(wayin, tx + nx * 0.0775, CURB_H + 1.98, tz + nz * 0.0775, yawOf(nx, nz), 0.46); }
      }
      if (!slab) { const y = CURB_H + 3.3; thing('path_blade', px, y, pz, yawOf(w.nx, w.nz)); blades++; for (const s of [-1, 1]) lit(way, px + w.nx * 0.68 + w.dx * s * 0.0675, y, pz + w.nz * 0.68 + w.dz * s * 0.0675, yawOf(w.dx * s, w.dz * s), 0.98); }
      spots.push([px, pz]);
    }
  }

  // ---- terraces: a rail on the side of the walkers, heaters at the ends
  const sets = streets.furniture.filter((f) => f[0] === 'patio_set').map(([, x, z]) => ({ x, z, w: null as Wall | null, u: 0, d: 0 })); let rails = 0, heaters = 0;
  for (const s of sets) { let best = 9; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, q = site.wallBeyond(s.x, s.z, Math.cos(a), Math.sin(a), 6); if (q && q.d < best) { best = q.d; s.w = q.w; s.u = (s.x - q.w.x0) * q.w.dx + (s.z - q.w.z0) * q.w.dz; s.d = (s.x - q.w.x0) * q.w.nx + (s.z - q.w.z0) * q.w.nz; } } }
  const byWall = new Map<Wall, typeof sets>(); for (const s of sets) if (s.w) { const l = byWall.get(s.w); if (l) l.push(s); else byWall.set(s.w, [s]); }
  for (const [w, l] of byWall) {
    l.sort((p, q) => p.u - q.u); let i = 0; while (i < l.length) {
      let j = i; while (j + 1 < l.length && l[j + 1]!.u - l[j]!.u < 3.4) j++; const u0 = l[i]!.u - 1.15, u1 = l[j]!.u + 1.15, d = Math.max(...l.slice(i, j + 1).map((s) => s.d)) + 1.16, n = Math.max(1, Math.round((u1 - u0) / 1.5)), at = (u: number, q: number): [number, number] => [w.x0 + w.dx * u + w.nx * q, w.z0 + w.dz * u + w.nz * q];
      const spots = Array.from({ length: n }, (_, k) => at((u0 + u1) / 2 + (k - (n - 1) / 2) * 1.5, d)); if (spots.every(([x, z]) => site.land.inside(x, z) && paths.near(x, z, 0.55).d === Infinity && !site.road.inside(x + w.nx * 0.4, z + w.nz * 0.4))) {
        const doorway = R() < 0.5 ? 0 : n - 1; spots.forEach(([x, z], k) => { if (n > 1 && k === doorway) return; thing('patio_rail', x, CURB_H, z, yawOf(w.nx, w.nz)); if (R() < 0.45 && paths.near(x + w.nx * 0.25, z + w.nz * 0.25, 0.62).d === Infinity) thing('patio_box', x - w.nx * 0.24, CURB_H, z - w.nz * 0.24, yawOf(w.nx, w.nz)); rails++; });
        for (const u of j - i > 1 ? [u0 + 0.15, u1 - 0.15] : [u1 - 0.15]) { const [x, z] = at(u, d - 0.42); if (R() < 0.75 && !solid.inside(x, z) && paths.near(x, z, 0.5).d === Infinity) { thing('patio_heater', x, CURB_H, z, 0); heaters++; } }
      } i = j + 1;
    }
  }

  // ---- art that everybody knows, as near to its real place as the map leaves room
  const art_: [string, number, number, number, number, { lane?: number; wall?: number; kerb?: number }][] = VALLEY ? [] : [['elephants', 178, -49, 3.4, 2.6, { lane: 0.2 }], ['dreaming_head', -89, -327, 1.95, 3.14, { lane: 0.25 }], ['two_forms', -731, -853, 3.9, 0.4, { lane: 0.3 }]]; const shown: string[] = [];
  for (const [id, ax, az, r, yaw, o] of art_) { let done = false; for (let q = 0; q < 26 && !done; q += 0.8) for (let k = 0; k < Math.max(1, q * 4); k++) { const a = (k / Math.max(1, Math.floor(q * 4))) * Math.PI * 2, x = ax + Math.cos(a) * q, z = az + Math.sin(a) * q; if (!fits(x, z, r, o)) continue; thing(id, x, CURB_H, z, yaw); claim(x, z, r + 0.4); shown.push(`${id} ${x.toFixed(0)},${z.toFixed(0)}`); done = true; break; } if (!done) shown.push(`no room for ${id}`); }
  if (!VALLEY) { const herd = ['cow_a', 'cow_b', 'cow_c', 'cow_a', 'cow_b', 'cow_c', 'cow_a']; let n = 0; for (let t = 0; t < 900 && n < herd.length; t++) { const a = R() * 6.28, q = Math.sqrt(R()) * 12, x = -80 + Math.cos(a) * q, z = -71 + Math.sin(a) * q; if (!site.grass.inside(x, z) || paths.near(x, z, 1.7).d < Infinity || !site.clear(x, z, 1.45) || solid.near(x, z, 1.4).d < Infinity) continue; thing(herd[n]!, x, CURB_H, z, R() * 6.28); claim(x, z, 1.5); n++; } shown.push(`${n} cows`); }
  for (const p of streets.pool) { const c = p.outer, m = c.length / 2, x = c.reduce((s, v, i) => s + (i & 1 ? 0 : v), 0) / m, z = c.reduce((s, v, i) => s + (i & 1 ? v : 0), 0) / m; if (Math.hypot(x - 481, z - 29.5) < 5) { (out.things.dog_fountain ??= []).push([r2(x), CURB_H, r2(z), 0.3, r2(Math.max(...c.map((v, i) => (i & 1 ? 0 : Math.hypot(v - x, c[i + 1]! - z)))) / 5.95)]); shown.push(`dogs ${x.toFixed(1)},${z.toFixed(1)} radius ${Math.max(...c.map((v, i) => (i & 1 ? 0 : Math.hypot(v - x, c[i + 1]! - z)))).toFixed(1)}`); } }
  console.log(`art: ${shown.join(', ')}`);

  // ---- buskers: beside the stream of people, looking at it
  for (const [bx, bz, where] of BUSKERS) {
    let best: [number, number, number] | null = null, bd = 60; for (let r = 0; r < 46; r += 1.5) for (let k = 0; k < Math.max(1, r * 3); k++) { const a = (k / Math.max(1, Math.floor(r * 3))) * Math.PI * 2, x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r; if (r >= bd || !fits(x, z, 1.15, { lane: 0.35, wall: 0.15, kerb: 0.5 })) continue; const p = paths.near(x, z, 4); if (p.d > 3.6) continue; let to = 0, td = 9; for (let q = 0; q < 24; q++) { const b = (q / 24) * Math.PI * 2, e = paths.near(x + Math.cos(b) * 1.4, z + Math.sin(b) * 1.4, 5).d; if (e < td) { td = e; to = b; } } bd = r; best = [x, z, yawOf(Math.cos(to), Math.sin(to))]; }
    if (!best) { console.log(`no room for a busker at ${where}`); continue; } thing('busker_spot', best[0], CURB_H, best[1], best[2]); claim(best[0], best[1], 1.2); out.people.buskers.push([r2(best[0]), r2(best[1]), r2(best[2])]);
  }

  // ---- bulbs from house to house
  let strings = 0; for (const [name, x0, z0, x1, z1] of FESTOONS) for (const e of named.filter((q) => q.name === name)) {
    const L = lineLen(e.pts); let side = 1; for (let s = 4 + R() * 3; s < L - 4; s += 7.5) { const p = pointAt(e.pts, s), q = pointAt(e.pts, Math.min(L, s + 5)); side = -side; if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue; const a = site.wallBeyond(p.x, p.z, -p.dz * side, p.dx * side, 13, 5.9), b = site.wallBeyond(q.x, q.z, q.dz * side, -q.dx * side, 13, 5.9); if (!a || !b) continue;
      const y = CURB_H + 5.25, A = [p.x - p.dz * side * (a.d - 0.04), y + R() * 0.2, p.z + p.dx * side * (a.d - 0.04)] as const, B = [q.x + q.dz * side * (b.d - 0.04), y + R() * 0.2, q.z - q.dx * side * (b.d - 0.04)] as const, D = Math.hypot(B[0] - A[0], B[2] - A[2]), sag = 0.035 * D; if (solid.ray(A[0] + ((B[0] - A[0]) / D) * 0.4, A[2] + ((B[2] - A[2]) / D) * 0.4, (B[0] - A[0]) / D, (B[2] - A[2]) / D, D - 0.8) < Infinity) continue;
      out.festoons.push([r2(A[0]), r2(A[1]), r2(A[2]), r2(B[0]), r2(B[1]), r2(B[2]), r2(sag)]); const pts = [0, 0.17, 0.34, 0.5, 0.66, 0.83, 1].flatMap((t) => [r2(A[0] + (B[0] - A[0]) * t), r2(A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t) + 0.03), r2(A[2] + (B[2] - A[2]) * t)]); out.wires.push([2, 1, 1, ...pts]); strings++; }
  }

  // ---- winter
  const segs = new PointGrid<string>(12); for (const e of named) for (let s = 0, L = lineLen(e.pts); s <= L; s += 4) { const p = pointAt(e.pts, s); segs.add(p.x, p.z, e.name); } const streetAt = (x: number, z: number, d: number): string => { let n = '', b = d; for (const q of segs.within(x, z, d)) if (q.d < b) { b = q.d; n = q.v; } return n; };
  const share: Record<string, number> = { 'King Street West': 0.75, 'King Street East': 0.35, 'Front Street East': 0.65, 'Queen Street West': 0.45, 'Yonge Street': 0.6, 'Wellington Street West': 0.2, 'Front Street West': 0.45, 'Bay Street': 0.2, 'Market Street': 1, 'Kensington Avenue': 0.8, 'University Avenue': 0.1, 'Queens Quay West': 0.12, 'Clarence Square': 0.4, 'Baldwin Street': 0.25 };
  for (const [x, z, h, , sp] of streets.trees) { if (sp === 5 || sp === 6 || h > 13.5) continue; const square = DOWNTOWN && x > -92 && x < 60 && z > -705 && z < -560; if (square) { if (R() < 0.8) out.litTrees.push([x, z]); continue; }
    // whole stretches of a street are lit, not single trees
    const n = streetAt(x, z, 14), stretch = rng(Math.floor(x / 70) * 7919 + Math.floor(z / 70) * 104729 + n.length * 31); stretch(); if (stretch() < (share[n] ?? 0) && R() < 0.94) out.litTrees.push([x, z]); }
  const hung = new PointGrid<number>(6); for (const q of out.things.banner_arms ?? []) hung.add(q[0]!, q[2]!, 1);
  for (const [x, z, yaw, kind] of streets.lamps) { if (kind !== 0 || hung.any(x, z, 1)) continue; const n = streetAt(x, z, 17); if (!/^(King|Queen|Yonge|Bay|Front|Dundas|Church|Queens Quay|Wellington)/.test(n) || R() > 0.55) continue; const nx = Math.sin(yaw), nz = Math.cos(yaw), o = 0.12 + 0.72; if (solid.ray(x, z, nx, nz, 1.7) < Infinity) continue; const y = CURB_H + 5; out.flakes.push([r2(x + nx * o), y, r2(z + nz * o), r2(yaw + Math.PI / 2)]); thing('flake_frame', x + nx * o, y, z + nz * o, yaw, out.winter); }

  // the rink: x -41.2 … 13.6, z -629.95 … -599.8; skates are put on between the pavilion in the west and the ice
  const X0 = -41.2, X1 = 13.6, Z0 = -629.95, Z1 = -599.8, inset = 4.2, rr = 9, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, hx = (X1 - X0) / 2 - inset, hz = (Z1 - Z0) / 2 - inset;
  for (const [sx, sz, a0] of [[1, 1, 0], [1, -1, 0.25], [-1, -1, 0.5], [-1, 1, 0.75]] as const) for (let i = 0; i <= 5; i++) { const a = -(a0 + i / 20) * Math.PI * 2 + Math.PI / 2, x = cx + sx * (hx - rr) + Math.cos(a) * rr, z = cz + sz * (hz - rr) + Math.sin(a) * rr; out.people.rink.push([r2(x), r2(z)]); }
  // rubber mats: a lane from the doors of the changing rooms (z -615 … -611) to the ice, and a strip along the ice for the benches
  let mats = 0; for (let k = -10; k <= 9; k++) for (let i = 0; i < 6; i++) { const x = -55.4 + i * 2.4, z = -613 + k * 1.2; if ((i < 5 && Math.abs(k) > 2) || solid.inside(x, z) || pool.inside(x, z)) continue; thing('rink_mat', x, CURB_H, z, 0, out.winter); mats++; }
  const benches = streets.furniture.filter((f) => f[0] === 'bench' && f[1] > -46 && f[1] < 20 && f[2] > -632 && f[2] < -595); for (const [, x, z, yaw] of benches) out.people.benches.push([x, z, r2(yaw)]); // those of the square itself
  for (const [x, z, yaw] of [[-44.6, -623.5, -Math.PI / 2], [-44.6, -605.6, -Math.PI / 2], [-36, -597.2, 0], [-28, -597.2, 0], [-20, -597.2, 0], [-12, -597.2, 0], [2, -597.2, 0], [16.6, -606, Math.PI / 2], [16.6, -612, Math.PI / 2], [16.6, -618, Math.PI / 2]] as const) { if (!site.clear(x, z, 0.45) || solid.inside(x, z) || benches.some(([, a, b]) => Math.hypot(a - x, b - z) < 2.1)) continue; thing('rink_bench', x, CURB_H, z, yaw, out.winter); out.people.benches.push([x, z, r2(yaw)]); claim(x, z, 1); }
  for (const [x, z, yaw] of [[-56.32, -618.3, -Math.PI / 2], [-56.32, -621.4, -Math.PI / 2]] as const) if (!solid.inside(x + 0.2, z)) thing('skate_rack', x, CURB_H, z, yaw, out.winter);
  for (const [x, z] of [[24, -604], [24, -626], [22, -612], [-50, -634]] as const) if (fits(x, z, 1.7, { lane: 0.2 })) { thing('ice_resurfacer', x, CURB_H, z, 0.25, out.winter); claim(x, z, 2); break; }
  for (const [x, z] of [[24, -640], [22, -650], [28, -632], [10, -655], [-30, -655], [0, -660]] as const) if (fits(x, z, 2.9, { lane: 0.2 })) { out.spruce = [x, z, 14.5]; claim(x, z, 3.2); break; }
  console.log(`places: ${blades} blades and ${totems} slabs of the walkway, ${rails} fields of rail and ${heaters} heaters on ${byWall.size} terraces, ${out.people.buskers.length} buskers, ${strings} strings of bulbs, ${out.litTrees.length} lit trees, ${out.flakes.length} snowflakes, ${mats} mats, ${out.people.benches.length} benches at the rink, machine ${JSON.stringify(out.winter.ice_resurfacer?.[0])}, spruce ${JSON.stringify(out.spruce)}`);
}
