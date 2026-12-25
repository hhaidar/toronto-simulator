/**
 * A small synthetic downtown in the StreetsFile schema: signals, all-way stops, one-ways, a streetcar street with a
 * curve, an elevated expressway with a ramp, a mid-block pedestrian signal, a dual carriageway, a dead end, a tiny edge.
 * Used by the tests so the simulation can be exercised without the baked city.
 */
import type { Poly, RoadClass, StreetsFile } from '../../shared/city-types.ts';
import { rng } from '../../core/geo.ts';

interface Street { name: string; at: number; width: number; fwd: number; back: number; cls: RoadClass; tram?: boolean; bike?: boolean; parking?: [boolean, boolean] }

export function makeFixture(seed = 1): StreetsFile {
  const rnd = rng(seed);
  // north-south streets (x), pts run north → south; east-west streets (z), pts run west → east
  const NS: Street[] = [
    { name: 'Spadina Ave', at: -430, width: 17, fwd: 2, back: 2, cls: 'primary' },
    { name: 'John St', at: -290, width: 9.5, fwd: 1, back: 1, cls: 'residential', parking: [true, false] },
    { name: 'Simcoe St', at: -170, width: 11, fwd: 2, back: 0, cls: 'tertiary', bike: true, parking: [false, true] },
    { name: 'Bay St', at: 0, width: 14, fwd: 2, back: 2, cls: 'secondary' },
    { name: 'Yonge St', at: 150, width: 13.2, fwd: 2, back: 2, cls: 'primary' },
    { name: 'Church St', at: 330, width: 12.6, fwd: 1, back: 1, cls: 'secondary', parking: [true, true] },
  ];
  const EW: Street[] = [
    { name: 'Dundas St W', at: -400, width: 13.6, fwd: 2, back: 2, cls: 'primary' },
    { name: 'Richmond St W', at: -260, width: 12.5, fwd: 0, back: 3, cls: 'secondary', bike: true },
    { name: 'Temperance St', at: -190, width: 7, fwd: 1, back: 1, cls: 'residential' },
    { name: 'King St W', at: -60, width: 13.4, fwd: 2, back: 2, cls: 'primary', tram: true },
    { name: 'Front St W', at: 90, width: 17, fwd: 2, back: 2, cls: 'primary' },
    { name: 'Queens Quay W', at: 330, width: 10, fwd: 1, back: 1, cls: 'tertiary', bike: true },
  ];
  const x0 = -560, x1 = 470, z0 = -520, z1 = 430, SW = 5;
  const s: StreetsFile = {
    version: 1, attribution: 'synthetic', nodes: [], edges: [], walkNodes: [], walkEdges: [], road: [], sidewalk: [], plaza: [], grass: [], lot: [],
    lake: [], pool: [], boardwalk: [], decks: [], markings: [], tram: [], rail: [], trees: [], lamps: [], signals: [], furniture: [], stops: [], streetNames: [],
  };
  s.streetNames = [...NS, ...EW].map((r) => r.name);
  const node = (x: number, z: number, signal: boolean) => (s.nodes.push({ x, z, signal, edges: [] }), s.nodes.length - 1);
  const rect = (ax: number, az: number, bx: number, bz: number): Poly => ({ outer: [ax, az, ax, bz, bx, bz, bx, az] });
  const edge = (a: number, b: number, r: Street, pts?: number[], extra: Partial<StreetsFile['edges'][number]> = {}) => {
    const A = s.nodes[a]!, B = s.nodes[b]!;
    s.edges.push({ a, b, pts: pts ?? [A.x, A.z, B.x, B.z], width: r.width, fwd: r.fwd, back: r.back, cls: r.cls, name: r.name, tram: !!r.tram, bike: !!r.bike, parking: r.parking ?? [false, false], ...extra });
    const i = s.edges.length - 1; A.edges.push(i); B.edges.push(i);
    return i;
  };
  const walkNode = (x: number, z: number) => (s.walkNodes.push({ x, z }), s.walkNodes.length - 1);

  // intersections; Temperance only runs between Bay and Yonge, John stops at King
  const has = (i: number, j: number) => {
    if (EW[j]!.name === 'Temperance St') return i === 3 || i === 4;
    if (NS[i]!.name === 'John St') return j <= 3;
    return true;
  };
  const N: number[][] = NS.map(() => []);
  for (let i = 0; i < NS.length; i++) for (let j = 0; j < EW.length; j++) {
    if (!has(i, j)) { N[i]![j] = -1; continue; }
    const minor = EW[j]!.name === 'Temperance St' || (NS[i]!.name === 'John St' && j === 1) || (NS[i]!.name === 'Simcoe St' && j === 5);
    N[i]![j] = node(NS[i]!.at, EW[j]!.at, !minor);
  }
  const E: { ns: number[][]; ew: number[][] } = { ns: NS.map(() => []), ew: EW.map(() => []) };
  for (let i = 0; i < NS.length; i++) {
    const col: number[] = [node(NS[i]!.at, z0, false)];
    for (let j = 0; j < EW.length; j++) if (N[i]![j]! >= 0) col.push(N[i]![j]!);
    if (NS[i]!.name !== 'John St') col.push(node(NS[i]!.at, z1, false));
    for (let k = 1; k < col.length; k++) {
      // a tiny edge: split Church Street just south of one intersection
      if (NS[i]!.name === 'Church St' && k === 3) {
        const m = node(NS[i]!.at, s.nodes[col[k - 1]!]!.z + 3.2, false);
        edge(col[k - 1]!, m, NS[i]!); edge(m, col[k]!, NS[i]!);
      } else edge(col[k - 1]!, col[k]!, NS[i]!);
    }
  }
  for (let j = 0; j < EW.length; j++) {
    const row: number[] = [];
    if (EW[j]!.name !== 'Temperance St') row.push(node(x0, EW[j]!.at, false));
    for (let i = 0; i < NS.length; i++) if (N[i]![j]! >= 0) row.push(N[i]![j]!);
    if (EW[j]!.name !== 'Temperance St') row.push(node(x1, EW[j]!.at, false));
    for (let k = 1; k < row.length; k++) edge(row[k - 1]!, row[k]!, EW[j]!);
  }
  // a dead-end lane off Dundas between Yonge and Church
  // (attached to the Yonge/Dundas–Church/Dundas edge would need a split; hang it off the unsignalised Temperance/Yonge node instead)
  const dead = node(205, -190, false);
  edge(N[4]![2]!, dead, { name: 'O\'Keefe Lane', at: 0, width: 5, fwd: 1, back: 1, cls: 'service' });

  // carriageway
  for (const r of NS) s.road.push(rect(r.at - r.width / 2, z0, r.at + r.width / 2, r.name === 'John St' ? -60 : z1));
  for (const r of EW) s.road.push(rect(r.name === 'Temperance St' ? 0 : x0, r.at - r.width / 2, r.name === 'Temperance St' ? 150 : x1, r.at + r.width / 2));
  s.road.push(rect(150, -192.5, 205, -187.5));
  s.sidewalk.push(rect(x0, z0, x1, z1));

  // corners, sidewalks, crossings
  const corner = new Map<string, number>();
  const cn = (i: number, j: number, sx: number, sz: number) => {
    const k = `${i},${j},${sx},${sz}`;
    let v = corner.get(k);
    if (v === undefined) corner.set(k, (v = walkNode(NS[i]!.at + sx * (NS[i]!.width / 2 + SW / 2), EW[j]!.at + sz * (EW[j]!.width / 2 + SW / 2))));
    return v;
  };
  const walk = (a: number, b: number, kind: 0 | 1 | 2, width: number, nd?: number, ed?: number) => {
    s.walkEdges.push(nd === undefined ? { a, b, kind, width } : { a, b, kind, width, node: nd, edge: ed });
  };
  const edgeAt = (n: number, dx: number, dz: number): number => s.nodes[n]!.edges.find((e) => {
    const E0 = s.edges[e]!, o = E0.a === n ? E0.b : E0.a, B = s.nodes[o]!, A = s.nodes[n]!, L = Math.hypot(B.x - A.x, B.z - A.z);
    return ((B.x - A.x) * dx + (B.z - A.z) * dz) / L > 0.9;
  }) ?? -1;
  for (let i = 0; i < NS.length; i++) for (let j = 0; j < EW.length; j++) {
    const n = N[i]![j]!;
    if (n < 0) continue;
    const sig = s.nodes[n]!.signal;
    // legs: north, south, west, east
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const e = edgeAt(n, dx, dz);
      const a = dx === 0 ? cn(i, j, -1, dz) : cn(i, j, dx, -1), b = dx === 0 ? cn(i, j, 1, dz) : cn(i, j, dx, 1);
      if (e >= 0) walk(a, b, 1, 3.4, sig ? n : -1, e);
      else walk(a, b, 0, 4);
    }
  }
  const blockWalk = (a: number, b: number) => {
    // a node every ~45 m so routes can turn around and people can start mid-block
    const A = s.walkNodes[a]!, B = s.walkNodes[b]!, L = Math.hypot(B.x - A.x, B.z - A.z), k = Math.max(1, Math.round(L / 45));
    let prev = a;
    for (let q = 1; q <= k; q++) {
      const cur = q === k ? b : walkNode(A.x + ((B.x - A.x) * q) / k, A.z + ((B.z - A.z) * q) / k);
      walk(prev, cur, 0, 4); prev = cur;
    }
  };
  for (let i = 0; i < NS.length; i++) for (const sx of [-1, 1]) {
    let prev = -1;
    for (let j = 0; j < EW.length; j++) {
      if (N[i]![j]! < 0) {
        continue;
      }
      if (prev >= 0) blockWalk(cn(i, prev, sx, 1), cn(i, j, sx, -1));
      prev = j;
    }
  }
  for (let j = 0; j < EW.length; j++) for (const sz of [-1, 1]) {
    let prev = -1;
    for (let i = 0; i < NS.length; i++) {
      if (N[i]![j]! < 0) continue;
      if (prev >= 0) blockWalk(cn(prev, j, 1, sz), cn(i, j, -1, sz));
      prev = i;
    }
  }
  // a plaza at Yonge & Dundas and a waterfront promenade
  s.plaza.push(rect(160, -390, 200, -350));
  const pa = walkNode(170, -380), pb = walkNode(190, -360), pc = walkNode(172, -358);
  walk(cn(4, 0, 1, 1), pa, 2, 6); walk(pa, pb, 2, 10); walk(pb, pc, 2, 8); walk(pc, pa, 2, 8);
  let q = walkNode(x0 + 20, 400);
  for (let x = x0 + 80; x < x1; x += 60) { const w = walkNode(x, 400 + Math.sin(x / 90) * 8); walk(q, w, 2, 7); q = w; }
  walk(cn(3, 5, 1, 1), s.walkNodes.findIndex((w) => Math.abs(w.x - 0) < 31 && w.z > 380), 2, 4);

  // streetcar: King, both ways, plus a branch curving from King (eastbound) south onto Church
  const tz = EW[3]!.at, cx = NS[5]!.at;
  s.tram.push([x0, tz + 1.65, x1, tz + 1.65], [x1, tz - 1.65, x0, tz - 1.65]);
  const curve: number[] = [cx - 40, tz + 1.65, cx - 17.65, tz + 1.65];
  for (let a = 1; a <= 10; a++) { const t = (a / 10) * (Math.PI / 2), R = 16; curve.push(cx - 1.65 - R + R * Math.sin(t), tz + 1.65 + R - R * Math.cos(t)); }
  curve.push(cx - 1.65, z1);
  s.tram.push(curve);
  for (const i of [1, 2, 3, 4]) {
    s.stops.push({ x: NS[i]!.at - NS[i]!.width / 2 - 9, z: tz + EW[3]!.width / 2 + 1, yaw: 0, name: `King St W at ${NS[i]!.name}`, kind: 'streetcar' });
    s.stops.push({ x: NS[i]!.at + NS[i]!.width / 2 + 9, z: tz - EW[3]!.width / 2 - 1, yaw: Math.PI, name: `King St W at ${NS[i]!.name}`, kind: 'streetcar' });
  }
  for (const j of [0, 1, 3, 4]) {
    s.stops.push({ x: 7 + 1, z: EW[j]!.at + EW[j]!.width / 2 + 14, yaw: Math.PI / 2, name: `Bay St at ${EW[j]!.name}`, kind: 'bus' });
    s.stops.push({ x: -7 - 1, z: EW[j]!.at - EW[j]!.width / 2 - 14, yaw: -Math.PI / 2, name: `Bay St at ${EW[j]!.name}`, kind: 'bus' });
  }
  s.stops.push({ x: 160, z: -385, yaw: 0, name: 'Dundas', kind: 'subway' }, { x: 9, z: -50, yaw: 0, name: 'King', kind: 'subway' });

  // rail viaduct and the elevated expressway with one off-ramp down to Bay & Queens Quay's south leg
  s.decks.push({ kind: 'rail', poly: rect(x0, 180, x1, 200), top: 5.6, thickness: 1.2 });
  s.rail.push([x0, 186, x1, 186], [x0, 193, x1, 193]);
  const hw: Street = { name: 'Gardiner Expy', at: 0, width: 11.5, fwd: 3, back: 0, cls: 'motorway' };
  const deckY = 9, up = (n: number) => new Array<number>(n).fill(deckY);
  const w0 = node(x0, 246, false), w1 = node(x1, 246, false), v0 = node(x1, 260, false), v1 = node(-40, 260, false), v2 = node(x0, 260, false);
  edge(v0, v1, { ...hw, width: 11 }, undefined, { elev: up(2) }); // westbound runs on the south deck here on purpose: tests must not assume sides
  edge(v1, v2, { ...hw, width: 11 }, undefined, { elev: up(2) });
  edge(w0, w1, hw, undefined, { elev: up(2) });
  const rampEnd = node(-60, 318, false);
  edge(v1, rampEnd, { name: 'Bay St Ramp', at: 0, width: 5, fwd: 1, back: 0, cls: 'motorway' }, [-40, 260, -70, 262, -100, 272, -112, 290, -100, 308, -60, 318], { elev: [9, 8, 6, 3.5, 1.2, 0] });
  // the ramp ends on Queens Quay between Simcoe and Bay: split that edge
  const qq = s.edges.findIndex((e) => e.name === 'Queens Quay W' && s.nodes[e.a]!.x === -170 && s.nodes[e.b]!.x === 0);
  const Q = s.edges[qq]!, mid = node(-45, 330, false), oldB = Q.b;
  s.nodes[oldB]!.edges = s.nodes[oldB]!.edges.filter((e) => e !== qq);
  Q.b = mid; Q.pts = [-170, 330, -45, 330]; s.nodes[mid]!.edges.push(qq);
  const q2 = edge(mid, oldB, { ...EW[5]!, at: 0 }, [-45, 330, 0, 330]);
  for (const w of s.walkEdges) if (w.node === oldB && w.edge === qq) w.edge = q2;
  edge(rampEnd, mid, { name: 'Bay St Ramp', at: 0, width: 5, fwd: 1, back: 0, cls: 'motorway' }, [-60, 318, -52, 321, -45, 330]);
  s.road.push({ outer: [-62, 315, -62, 321, -48, 327, -40, 330, -40, 322] });

  // mid-block pedestrian signal on Front between Bay and Yonge
  const fe = s.edges.findIndex((e) => e.name === 'Front St W' && s.nodes[e.a]!.x === 0);
  const F = s.edges[fe]!, m = node(75, 90, true), fb = F.b;
  s.nodes[fb]!.edges = s.nodes[fb]!.edges.filter((e) => e !== fe);
  F.b = m; F.pts = [0, 90, 75, 90]; s.nodes[m]!.edges.push(fe);
  const f2 = edge(m, fb, EW[4]!, [75, 90, 150, 90]);
  for (const w of s.walkEdges) if (w.node === fb && w.edge === fe) w.edge = f2;
  const near = (x: number, z: number) => { let b = 0, bd = Infinity; s.walkNodes.forEach((w, i) => { const d = Math.hypot(w.x - x, w.z - z); if (d < bd) { bd = d; b = i; } }); return b; };
  const ma = near(75, 79), mb = near(75, 101);
  walk(ma, mb, 1, 4, m, fe);

  // furniture
  for (const r of NS) for (let z = z0 + 12; z < z1; z += 28) {
    if (EW.some((e) => Math.abs(e.at - z) < 16)) continue;
    for (const sx of [-1, 1]) {
      const x = r.at + sx * (r.width / 2 + 0.7);
      s.lamps.push([x, z, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0]);
      if (rnd() < 0.6) s.trees.push([x, z + 12, 8, 2.6, 2]);
      if (rnd() < 0.25) s.furniture.push(['bench', r.at + sx * (r.width / 2 + SW - 0.9), z + 6, sx > 0 ? Math.PI / 2 : -Math.PI / 2]);
      if (rnd() < 0.2) s.furniture.push(['bin', x, z + 4, 0]);
    }
  }
  return s;
}
