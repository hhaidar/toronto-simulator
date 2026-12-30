/**
 * Checks public/data/streets.json against the contract in src/shared/city-types.ts and against common sense.
 *   bun tools/data/streets-validate.ts [file.json] [--all]      exit code 1 and a list of problems if anything is off
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import earcut, { deviation, flatten } from 'earcut';
import type { BuildingsFile, Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { beyond } from '../../src/shared/core.ts';
import { corePaths } from '../lib/core.ts';
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { PROP_IDS } from '../../src/shared/prop-ids.ts';
import { Field, diff, inter, lineLen, offset, polysToSet, polySet, rect, resample, selfCross, setArea, shoelace, union, type Paths } from './streets-geom.ts';
import { realPits } from './streets-sites.ts';
import { checkTracks } from './tracks-check.ts';
import { GAP, HALF } from '../../src/shared/food-trucks.ts';
import { baked } from '../lib/where.ts';

export interface Verdict { errors: string[]; warnings: string[]; stats: Record<string, number | string> }
const FLAT = ['sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool'] as const;
const ALL = ['road', ...FLAT, 'lake'] as const;

/** Where landmark models bring a floor of their own below the ground (`pits`). */
export async function sunk(): Promise<Paths> {
  try { const { LANDMARKS } = await import('../../src/models/landmarks/index.ts'), r = [...LANDMARKS.flatMap((d) => d.pits ?? []), ...realPits()]; return r.length ? union(polySet(r.map((q) => [q]))) : []; } catch { return []; }
}

export function validate(f: StreetsFile, buildings?: BuildingsFile, few = 6, pits: Paths = []): Verdict {
  const errors: string[] = [], warnings: string[] = [], count = new Map<string, number>();
  /** Report the first few of each kind, count the rest. */
  const note = (list: string[], kind: string, m: string) => { const c = (count.get(kind) ?? 0) + 1; count.set(kind, c); if (c <= few) list.push(`${kind}: ${m}`); else if (c === few + 1) list.push(`${kind}: …more (--all lists them)`); };
  const bad = (kind: string, m: string) => note(errors, kind, m), soft = (kind: string, m: string) => note(warnings, kind, m);
  const fin = (a: number[]) => a.every(Number.isFinite), p0 = (x: number, z: number) => `${x.toFixed(1)}, ${z.toFixed(1)}`;
  if (f.version !== 1) bad('schema', 'version must be 1');
  if (!f.attribution) bad('schema', 'attribution missing');
  if ('yards' in f) bad('schema', 'the ground between the houses (yards.bin) was written into the streets: everything on it would be there twice');
  for (const k of ['nodes', 'edges', 'walkNodes', 'walkEdges', ...ALL, 'decks', 'markings', 'tram', 'rail', 'trees', 'lamps', 'signals', 'furniture', 'stops', 'streetNames'] as const) if (!Array.isArray(f[k])) { bad('schema', `${k} missing`); return { errors, warnings, stats: {} }; }

  // ---------------------------------------------------------------- polygons
  let verts = 0, tris = 0;
  const poly = (p: Poly, id: string) => {
    [p.outer, ...(p.holes ?? [])].forEach((r, k) => {
      const n = r.length / 2; verts += n;
      if (r.length % 2 || n < 3) return bad('ring', `${id} ring ${k} has ${n} vertices`);
      if (!fin(r)) return bad('ring', `${id} ring ${k} has non-finite numbers`);
      const a = shoelace(r);
      if (k === 0 ? a >= 0 : a <= 0) bad('winding', `${id} ring ${k} at ${p0(r[0]!, r[1]!)}`);
      for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; if (r[i] === r[j] && r[i + 1] === r[j + 1]) { bad('zero edge', `${id} ring ${k} at ${p0(r[i]!, r[i + 1]!)}`); break; } }
      const x = selfCross(r); if (x) bad('self-crossing', `${id} ring ${k} near ${p0(...x)}`);
      if (r.some((v) => Math.abs(v * 100 - Math.round(v * 100)) > 1e-4)) bad('decimals', `${id} ring ${k}`);
    });
    const { vertices, holes } = flatten([p.outer, ...(p.holes ?? [])].map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2]!, r[i * 2 + 1]!])));
    const t = earcut(vertices, holes, 2), dev = deviation(vertices, holes, 2, t), area = Math.abs(shoelace(p.outer)) - (p.holes ?? []).reduce((s, h) => s + Math.abs(shoelace(h)), 0);
    tris += t.length / 3;
    if (dev * area > 0.5 && dev > 1e-3) bad('earcut', `${id} at ${p0(p.outer[0]!, p.outer[1]!)} is off by ${(dev * area).toFixed(2)} m²`);
  };
  // borders are rounded to centimetres, so neighbours may disagree by one: only what is wider than 5 cm counts
  const wide = (a: Paths): Paths => offset(a, -0.025, 'miter');
  const sets = {} as Record<(typeof ALL)[number], Paths>, area: Record<string, number> = {};
  for (const k of ALL) {
    f[k].forEach((p, i) => poly(p, `${k}[${i}]`));
    sets[k] = polysToSet(f[k]);
    const sum = f[k].reduce((s, p) => s - shoelace(p.outer) - (p.holes ?? []).reduce((q, h) => q + shoelace(h), 0), 0);
    area[k] = setArea(sets[k]);
    if (Math.abs(sum - area[k]!) > 1 + area[k]! * 1e-5) bad('overlap', `${k} overlaps itself by ${(sum - area[k]!).toFixed(1)} m²`);
  }
  for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) { const x = wide(inter(sets[ALL[i]!], sets[ALL[j]!])), a = setArea(x); if (a > 0.2) { const q = x[0]![0]!; bad('overlap', `${ALL[i]} and ${ALL[j]} share ${a.toFixed(1)} m², e.g. at ${p0(q.x / 100, q.y / 100)}`); } }
  const gaps = wide(diff(corePaths(0), ...ALL.map((k) => sets[k]), polysToSet(f.decks.filter((d) => d.kind === 'cut').map((d) => d.poly)), pits)), hole = setArea(gaps);
  if (hole > 0.5 * Math.max(1, Math.round(WORLD.sizeX / WORLD.sizeZ))) { // (half a square metre for each square of the map)
    const q = gaps[0]![0]!; bad('gap', `${hole.toFixed(1)} m² of the square has no surface, e.g. at ${p0(q.x / 100, q.y / 100)}`); }
  f.decks.forEach((d, i) => { poly(d.poly, `decks[${i}] ${d.kind}`); const low = d.kind === 'cut' || d.kind === 'under' || d.kind === 'bridge'; if (!low && !(d.top > 2 && d.top < 20 && d.thickness > 0.3)) bad('deck', `${i} top ${d.top} thickness ${d.thickness}`); if (!low && !['expressway', 'rail', 'footbridge'].includes(d.kind)) bad('deck', `${i} kind ${d.kind}`); });

  const road = new Field(sets.road), lots = new Field(sets.lot), wet = new Field(union(sets.lake, sets.pool)), N = f.nodes.length, E = f.edges.length;
  // ---------------------------------------------------------------- road graph
  f.nodes.forEach((n, i) => {
    if (!fin([n.x, n.z])) bad('node', `${i} not finite`);
    for (const e of n.edges) if (!f.edges[e]) bad('node', `${i} lists edge ${e}`); else if (f.edges[e]!.a !== i && f.edges[e]!.b !== i) bad('node', `${i} lists edge ${e} which does not touch it`);
    if (!n.edges.length) bad('node', `${i} has no edges`);
  });
  /** Ground is drawn up to 60 m past the sheet. On the other sheets a street runs along that rim (Mount Pleasant Road beside Queen's Park): only what has ground to lie on is asked whether it lies on it. Downtown is asked everywhere. */
  const RIM = 56, drawn = (x: number, z: number): boolean => beyond(x, z) < RIM;
  const CLS = ['motorway', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'pedestrian'], out: number[][] = f.nodes.map(() => []), inn: number[][] = f.nodes.map(() => []), any: number[][] = f.nodes.map(() => []);
  f.edges.forEach((e, i) => {
    const id = `${i} ${e.name}`, A = f.nodes[e.a], B = f.nodes[e.b], n = e.pts.length;
    if (!A || !B) return bad('edge', `${id} nodes ${e.a}, ${e.b}`);
    if (!A.edges.includes(i) || !B.edges.includes(i)) bad('edge', `${id} missing from its node`);
    if (n < 4 || n % 2 || !fin(e.pts)) return bad('edge', `${id} pts`);
    const slack = (end: 0 | 1) => (e.elev && (VALLEY || Math.abs(e.elev[end ? e.elev.length - 1 : 0]!) > 1) ? 9 : 0.03); /* up there every road ends in its own lanes, beside the others */ if (Math.hypot(e.pts[0]! - A.x, e.pts[1]! - A.z) > slack(0) || Math.hypot(e.pts[n - 2]! - B.x, e.pts[n - 1]! - B.z) > slack(1)) bad('edge', `${id} does not start and end at its nodes`);
    if (!CLS.includes(e.cls)) bad('edge', `${id} class ${e.cls}`);
    if (!Number.isInteger(e.fwd) || !Number.isInteger(e.back) || e.fwd < 0 || e.back < 0 || e.fwd + e.back < 1) bad('edge', `${id} lanes ${e.fwd}/${e.back}`);
    if (!(e.width >= 3 && e.width <= 32)) bad('edge', `${id} width ${e.width}`);
    if (e.cls !== 'pedestrian' && e.width / (e.fwd + e.back) < 2.5) bad('edge', `${id} has ${e.fwd + e.back} lanes on ${e.width} m`);
    if (e.elev && (e.elev.length !== n / 2 || !fin(e.elev))) bad('edge', `${id} elev has ${e.elev.length} values for ${n / 2} points`);
    for (let k = 2; k < n; k += 2) if (Math.hypot(e.pts[k]! - e.pts[k - 2]!, e.pts[k + 1]! - e.pts[k - 1]!) < 0.02) bad('edge', `${id} has a doubled point at ${p0(e.pts[k]!, e.pts[k + 1]!)}`);
    // hairpins
    for (let k = 2; k < n - 2; k += 2) { const ax = e.pts[k]! - e.pts[k - 2]!, az = e.pts[k + 1]! - e.pts[k - 1]!, bx = e.pts[k + 2]! - e.pts[k]!, bz = e.pts[k + 3]! - e.pts[k + 1]!, c = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); if (c < (k === 2 || k === n - 4 ? -0.35 : 0.2)) soft('kink', /* the turn at a junction mouth may be square */ `${id} turns sharply at ${p0(e.pts[k]!, e.pts[k + 1]!)}`); }
    if (e.cls === 'pedestrian') return;
    any[e.a]!.push(e.b); any[e.b]!.push(e.a); if (e.fwd) { out[e.a]!.push(e.b); inn[e.b]!.push(e.a); } if (e.back) { out[e.b]!.push(e.a); inn[e.a]!.push(e.b); }
    if (e.elev) { let last = 0; for (let k = 1; k < n / 2; k++) { const l = Math.hypot(e.pts[k * 2]! - e.pts[k * 2 - 2]!, e.pts[k * 2 + 1]! - e.pts[k * 2 - 1]!); last = Math.max(last, Math.abs(e.elev[k]! - e.elev[k - 1]!) / (l || 1)); } if (last > 0.13) soft('grade', `${id} climbs at ${(last * 100).toFixed(0)} %`); }
    else {
      const q = resample(e.pts, 2); let off = 0, off2 = 0, c = DOWNTOWN ? q.length / 2 : 0; const h = Math.max(1, e.width / 2 - 1.2);
      for (let k = 0; k < q.length; k += 2) if (DOWNTOWN ? Math.abs(q[k]!) < 1e5 : drawn(q[k]!, q[k + 1]!)) { if (!DOWNTOWN) c++; if (!road.inside(q[k]!, q[k + 1]!)) off++; const a = Math.max(0, k - 2), b = Math.min(q.length - 2, k + 2), dx = q[b]! - q[a]!, dz = q[b + 1]! - q[a + 1]!, l = Math.hypot(dx, dz) || 1; for (const s of [h, -h]) if (!road.inside(q[k]! - (dz / l) * s, q[k + 1]! + (dx / l) * s)) off2++; }
      if (off > Math.max(1, c * 0.06)) bad('off road', `${id} has ${off} of ${c} samples outside the carriageway near ${p0(e.pts[2]!, e.pts[3]!)}`);
      if (off2 > c * 0.24) soft('narrow', `${id} is said to be ${e.width} m wide but its outer lanes leave the road ${Math.round((off2 / c) * 50)} % of the way (${p0(e.pts[2]!, e.pts[3]!)})`);
    }
  });
  const flood = (g: number[][], s: number) => { const seen = new Uint8Array(N); seen[s] = 1; const st = [s]; while (st.length) for (const w of g[st.pop()!]!) if (!seen[w]) { seen[w] = 1; st.push(w); } return seen; };
  const drive = f.nodes.map((_, i) => i).filter((i) => any[i]!.length), start = drive.reduce((b, i) => (any[i]!.length > any[b]!.length ? i : b), drive[0] ?? 0);
  if (drive.length) {
    const seen = flood(any, start), lost = drive.filter((i) => !seen[i]); if (lost.length) bad('connectivity', `${lost.length} road nodes are cut off, e.g. ${lost[0]} at ${p0(f.nodes[lost[0]!]!.x, f.nodes[lost[0]!]!.z)}`);
    // everybody can get from the core or an entry to every node, and from every node to the core or an exit
    const edgeOf = (i: number) => { const { x, z } = f.nodes[i]!; return beyond(x, z) > -40; }, rim = drive.filter((i) => any[i]!.length === 1 && edgeOf(i));
    const from = [start, ...rim.filter((i) => out[i]!.length)].map((i) => flood(out, i)), to = [start, ...rim.filter((i) => inn[i]!.length)].map((i) => flood(inn, i));
    for (const i of drive) { const n = f.nodes[i]!; if (!from.some((q) => q[i])) soft('flow', `node ${i} at ${p0(n.x, n.z)} can never be reached`); if (!to.some((q) => q[i])) soft('flow', `node ${i} at ${p0(n.x, n.z)} leads nowhere`); }
  }

  // ---------------------------------------------------------------- pedestrian graph
  const W = f.walkNodes.length, adj: number[][] = f.walkNodes.map(() => []); let walkLen = 0, wedge = 0;
  const walls = buildings ? new Field(polySet(buildings.buildings.filter((b) => b.y0 < 2.4 && b.tier !== 1).map((b) => [b.outer, ...(b.holes ?? [])]))) : null; let inWall = 0;
  f.walkEdges.forEach((e, i) => {
    const a = f.walkNodes[e.a], b = f.walkNodes[e.b];
    if (!a || !b || e.a === e.b) return bad('walk', `edge ${i} nodes ${e.a}, ${e.b}`);
    adj[e.a]!.push(e.b); adj[e.b]!.push(e.a); const l = Math.hypot(a.x - b.x, a.z - b.z); walkLen += l; if (l < 0.05) wedge++;
    if (![0, 1, 2].includes(e.kind) || !(e.width > 0.5 && e.width < 12)) bad('walk', `edge ${i} kind ${e.kind} width ${e.width}`);
    if (e.kind === 1) {
      if (e.node === undefined || e.edge === undefined || !f.edges[e.edge] || (e.node !== -1 && !f.nodes[e.node])) bad('crossing', `${i} refers to node ${e.node}, edge ${e.edge}`);
      else if (e.node >= 0) { if (!f.nodes[e.node]!.signal) bad('crossing', `${i} node ${e.node} has no signal`); if (!f.nodes[e.node]!.edges.includes(e.edge)) bad('crossing', `${i} edge ${e.edge} does not meet node ${e.node}`); }
      if (l > 45) soft('crossing', `${i} is ${l.toFixed(0)} m long at ${p0(a.x, a.z)}`);
    } else {
      const n = Math.max(2, Math.ceil(l / 1.5)); let wet2 = 0; for (let k = 0; k <= n; k++) if (wet.inside(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) wet2++;
      if (wet2) bad('walk', `edge ${i} runs through water at ${p0(a.x, a.z)}`);
      if (walls && walls.crosses(a.x, a.z, b.x, b.z)) { inWall++; soft('walk wall', `edge ${i} meets a building at ${p0(a.x, a.z)}`); }
    }
  });
  if (wedge) soft('walk', `${wedge} edges are shorter than 5 cm`);
  if (W) { const seen = new Uint8Array(W), st = [0]; seen[0] = 1; let c = 1; while (st.length) for (const w of adj[st.pop()!]!) if (!seen[w]) { seen[w] = 1; c++; st.push(w); } if (c !== W && !VALLEY) bad('connectivity', `${W - c} of ${W} walk nodes are cut off`); } // (the valley and the edge of the band part the sidewalks there)
  const crossed = new Set(f.walkEdges.filter((e) => e.kind === 1 && e.node! >= 0).map((e) => e.node)); f.nodes.forEach((n, i) => { if (n.signal && !crossed.has(i) && beyond(n.x, n.z) < -80) soft('crosswalks', `signalised node ${i} at ${p0(n.x, n.z)} has no crossing`); });

  // ---------------------------------------------------------------- paint
  f.markings.forEach((m, i) => {
    if (![0, 1, 2, 3, 4, 5, 6, 7].includes(m.t) || !fin(m.p)) return bad('paint', `${i} type ${m.t}`);
    if (m.t <= 1) { if (m.p.length < 4) bad('paint', `${i} has ${m.p.length / 2} points`); const q = resample(m.p, 3); const on = m.y ? lots : road; let off = 0; for (let k = 0; k < q.length; k += 2) if (!on.inside(q[k]!, q[k + 1]!)) off++; if (off > 1 && off > (q.length / 2) * 0.12) soft('paint off road', `line ${i} at ${p0(m.p[0]!, m.p[1]!)}`); }
    else if (m.t <= 3) { if (m.p.length !== 8) bad('paint', `${i} quad has ${m.p.length / 2} corners`); else if (shoelace(m.p) >= 0) bad('paint', `${i} quad is wound the wrong way`); }
    else { if (m.p.length !== 4 || Math.abs(Math.hypot(m.p[2]!, m.p[3]!) - 1) > 0.02) bad('paint', `${i} symbol direction`); if (!road.inside(m.p[0]!, m.p[1]!)) soft('paint off road', `symbol ${i} at ${p0(m.p[0]!, m.p[1]!)}`); }
  });

  // ---------------------------------------------------------------- placements
  const ids = new Set<string>(PROP_IDS), lanes = Field.lines(f.walkEdges.map((e) => [f.walkNodes[e.a]!.x, f.walkNodes[e.a]!.z, f.walkNodes[e.b]!.x, f.walkNodes[e.b]!.z])), M = 64;
  const spot = (kind: string, x: number, z: number, body: number, allowRoad = false) => {
    if (!fin([x, z])) return bad(kind, 'not finite');
    if (beyond(x, z) > M) bad(kind, `outside the world at ${p0(x, z)}`);
    if (!allowRoad && road.inside(x, z)) bad(kind, `in the road at ${p0(x, z)}`);
    if (wet.inside(x, z)) bad(kind, `in the water at ${p0(x, z)}`);
    if (walls?.inside(x, z)) soft(`${kind} in wall`, p0(x, z));
    if (body && !allowRoad) { const d = lanes.near(x, z, body).d; if (d < body) soft(`${kind} on walk line`, `${p0(x, z)} (${d.toFixed(2)} m)`); }
  };
  for (const [x, z, h, r, s] of f.trees) { spot('tree', x, z, 0.2); if (!(h >= 2 && h <= 30 && r >= 0.5 && r <= 10 && Number.isInteger(s) && s >= 0 && s <= 7)) bad('tree', `size ${h}/${r} species ${s}`); }
  for (const [x, z, , k] of f.lamps) { spot('lamp', x, z, 0.1); if (k !== 0 && k !== 1) bad('lamp', `kind ${k}`); }
  for (const [x, z, , n, e] of f.signals) { spot('signal', x, z, 0.1); if (!f.nodes[n]?.signal) bad('signal', `node ${n} is not signalised`); if (!f.edges[e] || !f.nodes[n]?.edges.includes(e)) bad('signal', `edge ${e} does not meet node ${n}`); }
  for (const [k, x, z, yaw] of f.furniture) { if (!ids.has(k)) bad('furniture', `unknown id ${k}`); if (!Number.isFinite(yaw)) bad('furniture', `${k} yaw`); const station = /^bike_(share|ebike|dock|kiosk|map|smart)$/.test(k); /* some stand in a parking lane, see bikeshare.ts */ const truck = k === 'food_truck'; /* at the kerb, with its window over the pavement */ spot(k, x, z, station || truck || ['manhole', 'pigeon', 'gull', 'muskoka_chair'].includes(k) ? 0 : 0.12, station || truck || k === 'manhole'); if (truck && (!road.inside(x, z) || road.inside(x - Math.sin(yaw) * (HALF + GAP + 0.6), z - Math.cos(yaw) * (HALF + GAP + 0.6)))) bad('food_truck', `not at the kerb at ${p0(x, z)}`); if (k === 'manhole' && !road.inside(x, z)) bad('manhole', `not in the road at ${p0(x, z)}`); }
  for (const t of f.stops) if (!t.name || !['streetcar', 'bus', 'subway'].includes(t.kind) || !fin([t.x, t.z, t.yaw])) bad('stop', JSON.stringify(t));

  // ---------------------------------------------------------------- tracks (the map squares beyond this one have ends that nobody has looked at; a building over the railway opens up only in supports.ts)
  const tracks = checkTracks(f, buildings); for (const q of tracks.faults) (!DOWNTOWN || (q.kind === 'rail' && q.what === 'through a building') ? soft : bad)(`${q.kind} ${q.what}`, `${p0(q.x, q.z)} ${q.note}`);

  const names = new Set(f.edges.map((e) => e.name).filter(Boolean)); for (const n of f.streetNames) if (!names.has(n)) bad('streetNames', n);
  const km = (g: (e: StreetsFile['edges'][number]) => boolean) => Math.round(f.edges.filter(g).reduce((s, e) => s + lineLen(e.pts), 0) / 10) / 100;
  return { errors, warnings, stats: {
    roadNodes: N, signals: f.nodes.filter((n) => n.signal).length, roadEdges: E, roadKm: km((e) => e.cls !== 'pedestrian' && !e.elev), elevatedKm: km((e) => !!e.elev), walkNodes: W, walkEdges: f.walkEdges.length, walkKm: Math.round(walkLen / 10) / 100, crossings: f.walkEdges.filter((e) => e.kind === 1).length,
    polygons: ALL.reduce((s, k) => s + f[k].length, 0) + f.decks.length, vertices: verts, triangles: tris, roadHa: Math.round(area.road! / 100) / 100, grassHa: Math.round(setArea(inter(sets.grass, corePaths(0))) / 100) / 100, plazaHa: Math.round(area.plaza! / 100) / 100,
    markings: f.markings.length, tramKm: Math.round(f.tram.reduce((s, l) => s + lineLen(l), 0) / 10) / 100, railKm: Math.round(f.rail.reduce((s, l) => s + lineLen(l), 0) / 10) / 100, trees: f.trees.length, lamps: f.lamps.length, signalPoles: f.signals.length, furniture: f.furniture.length, stops: f.stops.length, streetNames: f.streetNames.length, walkEdgesTouchingWalls: inWall, ...tracks.stats,
  } };
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, '../..'), args = process.argv.slice(2), all = args.includes('--all'), path = resolve(args.find((a) => /\.json$/.test(a)) ?? baked('streets.json')), bp = baked('buildings.json');
  const file = JSON.parse(readFileSync(path, 'utf8')) as StreetsFile, mesh = VALLEY ? await import('../valley/mesh.ts') : null, v = validate(file, existsSync(bp) ? (JSON.parse(readFileSync(bp, 'utf8')) as BuildingsFile) : undefined, all ? 9999 : 6, mesh ? union(await mesh.valleyMask(), mesh.levelRoads(file)) : await sunk()), mb = statSync(path).size / 1048576;
  if (mb > 12) v.errors.push(`file is ${mb.toFixed(2)} MB, the limit is 12`);
  console.log(v.stats, `${mb.toFixed(2)} MB`);
  for (const w of v.warnings) console.log('  warning', w);
  for (const e of v.errors) console.log('  ERROR', e);
  console.log(v.errors.length ? `${v.errors.length} problems` : 'streets.json is valid');
  process.exit(v.errors.length ? 1 : 0);
}
