/**
 * Trees, lamps, signals, street furniture and transit stops. Positions are the City's asset inventories and OpenStreetMap
 * wherever they exist; each is then nudged onto the pavement, clear of walls, of each other and of the walking lines.
 */
import { northern, northRing } from '../../src/shared/northern.ts';
import { join } from 'node:path';
import { rng } from '../../src/core/geo.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { beyond } from '../../src/shared/core.ts';
import { TreeSpecies, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { GAP, HALF, REACH as TRUCK } from '../../src/shared/food-trucks.ts';
import type { PropId } from '../../src/shared/prop-ids.ts';
import { FURNISHED } from '../../src/models/landmarks/square-seats.ts';
import { landCover } from './region-cover.ts';
import type { Frame } from './region-frame.ts';
import { cityTrees } from './region-trees.ts';
import { city } from './streets-fetch.ts';
import { REACH, type Network } from './streets-graph.ts';
import { areas, type Deck, type Ground } from './streets-ground.ts';
import { islands } from './streets-rail.ts';
import { layout, at } from './streets-paint.ts';
import { wayLine, type Osm } from './streets-osm.ts';
import { flagsOf, raised } from './flags.ts';
import { boards, buildSites, scaffolds, terraces, type Stairs } from './streets-sites.ts';
import { narrow, type Walk } from './streets-walk.ts';
import { EAVES } from '../../src/models/landmarks/grounds.ts';
import { bedded } from '../../src/models/landmarks/beds.ts';
import type { Crosswalk } from './streets-cross.ts';
import { Field, PointGrid, clamp, inter, lineLen, offset, pointAt, polySet, polysToSet, project, resample, setArea, toPolys, union, yawOf, type Line, type Paths } from './streets-geom.ts';
import { DOWNTOWN, downtown } from '../../src/shared/sheets.ts';
import { ringArea } from '../../src/models/landmarks/kit.ts';
import { PLANTED } from '../../src/models/landmarks/uoft-circle-plan.ts';

type Out = Pick<StreetsFile, 'trees' | 'lamps' | 'signals' | 'furniture' | 'stops'> & Required<Pick<StreetsFile, 'flags'>>;
/** Ground that is spoken for: stairs, landmark models; and the shops, to put café tables in front of. */
export interface Setting { stairs: Stairs[]; landmarks: Paths; built?: BuildingsFile }

const SP = TreeSpecies;
/** Species groups: which of our eight stands in, growth ceiling (m) and rate per cm of trunk, crown factor. */
const KIND: [RegExp, number, number, number, number][] = [
  [/pine/i, SP.Pine, 21, 0.03, 0.8], [/spruce|cedar|fir\b|hemlock|yew|juniper|larch|cypress/i, SP.Spruce, 17, 0.032, 0.62],
  [/oak|beech|tulip/i, SP.Oak, 22, 0.024, 1.05], [/honey ?locust|coffee|locust|walnut|heaven|sumac|pagoda|katsura|butternut|hickory/i, SP.HoneyLocust, 17, 0.032, 1.1],
  [/linden|basswood|ginkgo|horsechestnut|buckeye|catalpa|hornbeam|ironwood|mulberry/i, SP.Linden, 18, 0.028, 0.95],
  [/elm|hackberry|zelkova|ash\b|ash,|willow|poplar|aspen|cottonwood/i, SP.Elm, 21, 0.028, 1.1],
  [/birch|serviceberry|pear|lilac|apple|cherry|plum|hawthorn|redbud|dogwood|magnolia|alder|musclewood/i, SP.Birch, 11, 0.05, 0.95],
  [/maple|plane|sycamore|box elder/i, SP.Maple, 20, 0.028, 1.05],
];

export async function place(o: Osm, net: Network, g: Ground, walk: Walk, dk: Deck[], tram: Line[], walks: Crosswalk[], set: Setting): Promise<Out> {
  const out: Out = { trees: [], lamps: [], signals: [], furniture: [], stops: [], flags: [] };
  const roadF = new Field(g.road), landF = new Field(union(g.land, g.boardwalk)), wallF = new Field(g.buildings), poolF = new Field(g.pool), keepF = new Field(union(g.trail, set.landmarks, ...g.sites, ...set.stairs.map((q) => q.body)));
  const deckF = new Field(offset(polysToSet(dk.filter((d) => d.kind !== 'under' && d.kind !== 'bridge').map((d) => d.poly)), 1.2)), /** no tree grows on a bridge either */ treeF = new Field(offset(polysToSet(dk.map((d) => d.poly)), 1.2)), paths = Field.lines(walk.edges.map((e) => { const a = walk.nodes[e.a]!, b = walk.nodes[e.b]!; return [a.x, a.z, b.x, b.z]; }));
  const taken = new PointGrid<number>(5), R = rng(20261222);
  const own = new Field(polysToSet(downtown([{ outer: FURNISHED }]))); // the model of Yonge–Dundas Square brings its own benches and lights
  const inMap = (x: number, z: number, m = REACH - 4) => beyond(x, z) < m;
  const clearOf = (x: number, z: number, r: number): boolean => { for (const q of taken.within(x, z, r + 3)) if (q.d < r + q.v) return false; return true; };
  const claim = (x: number, z: number, r: number) => taken.add(x, z, r);
  /** r = body radius; lane = keep this far from walking lines. */
  const fits = (x: number, z: number, r: number, lane = 0.35, wall = 0.25): boolean =>
    inMap(x, z) && landF.inside(x, z) && !roadF.inside(x, z) && roadF.near(x, z, r + 0.2).d > r + 0.12 && !wallF.inside(x, z) && wallF.near(x, z, r + wall).d > r + wall && !poolF.inside(x, z) && !keepF.inside(x, z) && keepF.near(x, z, r + 0.3).d > r + 0.2 && (r === 0 || paths.near(x, z, r + lane).d >= r + lane) && clearOf(x, z, r);
  /** Closest kerb: point, unit vector from the road onto the pavement. */
  const kerb = (x: number, z: number, max: number): { x: number; z: number; nx: number; nz: number } | null => {
    const k = roadF.near(x, z, max); if (k.d === Infinity) return null;
    const inn = roadF.inside(x, z); let nx = (x - k.x) * (inn ? -1 : 1), nz = (z - k.z) * (inn ? -1 : 1); const l = Math.hypot(nx, nz);
    if (l < 0.02) { const s = roadF.seg, i = k.seg * 4, dx = s[i + 2]! - s[i]!, dz = s[i + 3]! - s[i + 1]!, m = Math.hypot(dx, dz) || 1; nx = -dz / m; nz = dx / m; if (roadF.inside(k.x + nx * 0.1, k.z + nz * 0.1)) { nx = -nx; nz = -nz; } } else { nx /= l; nz /= l; }
    return { x: k.x, z: k.z, nx, nz };
  };
  /** Try a spot near the kerb, sliding along it until it is free. */
  const curbside = (x: number, z: number, d: number, r: number, max = 7, lane = 0.3, further: readonly number[] = []): { x: number; z: number; yaw: number } | null => {
    const k = kerb(x, z, max); if (!k) return null;
    for (const s of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3.2, -3.2, 4.4, -4.4, ...further]) for (const dd of [d, d + 0.25, d - 0.2]) {
      const px = k.x + k.nx * dd - k.nz * s, pz = k.z + k.nz * dd + k.nx * s;
      if (fits(px, pz, r, lane)) return { x: px, z: pz, yaw: yawOf(-k.nx, -k.nz) };
    }
    return null;
  };
  const put = (id: PropId, x: number, z: number, yaw: number, r = 0.3): void => { out.furniture.push([id, x, z, yaw]); if (r > 0) claim(x, z, r); };

  // ---------------------------------------------------------------- crosswalk ends stay clear
  for (const c of walks) { const ax = c.R[0] - c.L[0], az = c.R[1] - c.L[1], l = Math.hypot(ax, az) || 1; claim(c.L[0] - (ax / l) * 1.2, c.L[1] - (az / l) * 1.2, 1.1); claim(c.R[0] + (ax / l) * 1.2, c.R[1] + (az / l) * 1.2, 1.1); }

  const poles = await city('poles');
  const sigPoles = new PointGrid<number>(8); poles.forEach((p, i) => { if (/Signal/.test(p.props.SUBTYPE_DESC ?? '')) for (const q of p.pts!) sigPoles.add(q[0], q[1], i); });

  // ---------------------------------------------------------------- signals: far right and far left for each approach
  net.nodes.forEach((n, ni) => {
    if (!n.signal) return;
    const ends = n.edges.flatMap((ei) => ([0, 1] as const).filter((end) => (end ? net.edges[ei]!.b : net.edges[ei]!.a) === ni && net.mouths[ei]![end]).map((end) => ({ ei, end, m: net.mouths[ei]![end]!, e: net.edges[ei]! })));
    for (const a of ends) {
      if (!(a.end ? a.e.fwd : a.e.back) || a.e.cls === 'pedestrian') continue;
      const tx = -a.m.dx, tz = -a.m.dz, rx = -tz, rz = tx; // travel towards the node, and its right
      const cx = (a.m.L[0] + a.m.R[0]) / 2, cz = (a.m.L[1] + a.m.R[1]) / 2;
      // kerb points on the far side
      const opp = ends.filter((q) => q !== a && q.m.dx * tx + q.m.dz * tz > 0.75);
      let far = 0; for (const q of opp) far = Math.max(far, ((q.m.L[0] + q.m.R[0]) / 2 - cx) * tx + ((q.m.L[1] + q.m.R[1]) / 2 - cz) * tz + 2.2);
      if (!opp.length) { far = net.kind[ni] === 'mid' ? 3 : 6; while (far < 60 && roadF.inside(cx + tx * far, cz + tz * far)) far += 0.5; }
      const half = a.e.width / 2;
      for (const sd of [1, -1]) {
        const wx = cx + tx * far + rx * sd * (half + 0.9), wz = cz + tz * far + rz * sd * (half + 0.9);
        const real = sigPoles.nearest(wx, wz, 6), bx = real?.x ?? wx, bz = real?.z ?? wz;
        const spot = [[bx, bz], [wx, wz]].map(([x, z]) => curbside(x!, z!, 0.75, 0.16, 9, 0.2)).find(Boolean);
        if (!spot) continue;
        out.signals.push([spot.x, spot.z, yawOf(-tx, -tz), ni, a.ei]); claim(spot.x, spot.z, 0.35);
      }
    }
  });
  // pedestrian heads face across each crosswalk
  for (const c of walks) if (c.signal) {
    const ax = c.R[0] - c.L[0], az = c.R[1] - c.L[1], l = Math.hypot(ax, az) || 1;
    for (const [p, s] of [[c.L, -1], [c.R, 1]] as const) { const q = curbside(p[0] + (ax / l) * s * 0.9 + c.dx * 2.1, p[1] + (az / l) * s * 0.9 + c.dz * 2.1, 0.7, 0.12, 4, 0.15); if (q) put('signal_ped', q.x, q.z, yawOf((-ax / l) * s, (-az / l) * s), 0.3); }
  }

  // ---------------------------------------------------------------- street lamps
  const lampAt = new PointGrid<number>(20), parkF = new Field(union(...g.parks.map((p) => p.set)));
  const addLamp = (x: number, z: number, kind: 0 | 1, gap: number, d = 0.7): boolean => {
    if (!inMap(x, z) || deckF.inside(x, z)) return false;
    const c = curbside(x, z, d, 0.14, 5, 0.2); if (!c || lampAt.any(c.x, c.z, gap)) return false;
    out.lamps.push([c.x, c.z, c.yaw, kind]); claim(c.x, c.z, 0.35); lampAt.add(c.x, c.z, kind); return true;
  };
  for (const p of poles) { const s = p.props.SUBTYPE_CODE; if (s === '6006' || s === '6005') for (const q of p.pts!) addLamp(q[0], q[1], 0, 11); }
  // pedestrian lights: where they stand, facing the nearest path
  for (const p of poles) if (p.props.SUBTYPE_CODE === '6004' || p.props.SUBTYPE_CODE === '6006') for (const q of p.pts!) {
    const k = roadF.near(q[0], q[1], 5); if (k.d < 5 || deckF.inside(q[0], q[1]) || lampAt.any(q[0], q[1], 9) || !fits(q[0], q[1], 0.14, 0.25)) continue;
    const w = paths.near(q[0], q[1], 14), yaw = w.d < 14 ? yawOf(w.x - q[0], w.z - q[1]) : 0; lampAt.add(q[0], q[1], 1);
    if (parkF.inside(q[0], q[1])) put('park_lamp', q[0], q[1], yaw, 0.35); else { out.lamps.push([q[0], q[1], yaw, 1]); claim(q[0], q[1], 0.35); }
  }
  // fill streets the inventory leaves dark, alternating sides
  net.edges.forEach((e) => {
    if (e.elevated || e.cls === 'pedestrian') return;
    const L = lineLen(e.pts); let sd = 1;
    for (let s = 16; s < L - 12; s += 17, sd = -sd) { const p = at(e.pts, s, sd * (e.width / 2 + 0.7)); if (!lampAt.any(p.x, p.z, 24) && !lampAt.any(e.pts[0]!, e.pts[1]!, 0)) addLamp(p.x, p.z, 0, 24); }
  });

  // paths through parks and along the harbour that the inventory leaves dark
  for (const e of walk.edges) {
    if (e.kind !== 2) continue; const a = walk.nodes[e.a]!, b = walk.nodes[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; if (L < 2 || !inMap(x, z, 0) || lampAt.any(x, z, 23) || deckF.inside(x, z)) continue;
    const park = parkF.inside(x, z) || (DOWNTOWN && z > 700); if (!park && L < 6) continue; const nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, off = e.width / 2 + 0.35;
    for (const s of [1, -1]) { const px = x + nx * off * s, pz = z + nz * off * s; if (!fits(px, pz, 0.14, 0.25) || own.inside(px, pz)) continue; put('park_lamp', px, pz, yawOf(-nx * s, -nz * s), 0.35); lampAt.add(px, pz, 1); break; }
  }

  // ---------------------------------------------------------------- shelters and stops
  const shelters = await city('shelter'), island = islands(net.edges); // (on a platform with a lane round it they look at the streetcars, not at the cars on the other side)
  for (const s of shelters) { if (/Removed/.test(s.props.STATUS ?? '')) continue; const [x, z] = s.pts![0]!; const c = curbside(x, z, 1.15, 0.8, 9, 0.1) ?? curbside(x, z, 1.0, 0.65, 9, 0); if (c) { const t = island(c.x, c.z); put('transit_shelter', c.x, c.z, t && Math.sin(c.yaw) * (t.x - c.x) + Math.cos(c.yaw) * (t.z - c.z) > 0 ? yawOf(Math.sin(c.yaw), Math.cos(c.yaw)) : c.yaw, 1.7); } }
  const stopSeen = new PointGrid<string>(12), railF = Field.lines(tram);
  for (const n of o.nodes) {
    const t = n.tags; if (!inMap(n.x, n.z, 0)) continue;
    const tram = t.railway === 'tram_stop', bus = t.highway === 'bus_stop'; if (!tram && !bus) continue;
    if (tram && railF.near(n.x, n.z, 9).d > 8.9) continue; // the loops at Union and Queens Quay are underground
    const c = curbside(n.x, n.z, 0.7, 0.12, 16, 0.15, set.stairs.some((q) => q.real && Math.hypot(q.x - n.x, q.z - n.z) < 20) ? [5.8, -5.8, 7.4, -7.4, 9.2, -9.2, 11, -11, 13, -13] : []); if (!c) continue; // (on the other side of the stairs to the subway)
    if ([...stopSeen.within(c.x, c.z, 18)].length) continue;
    const name = stopName(net, n.x, n.z, t.name ?? '');
    const kind = tram || /streetcar|tram/i.test(t.route_ref ?? '') || t.tram === 'yes' || (t.route_ref ?? '').split(/[;,]/).some((r) => /^(3|5)\d\d/.test(r.trim())) ? 'streetcar' : 'bus';
    stopSeen.add(c.x, c.z, name); out.stops.push({ x: c.x, z: c.z, yaw: c.yaw, name, kind }); put('stop_pole', c.x, c.z, c.yaw, 0.3);
  }
  const stations = o.nodes.filter((n) => n.tags.station === 'subway' && n.tags.name);
  for (const [ni, n] of o.nodes.entries()) if (n.tags.railway === 'subway_entrance' && inMap(n.x, n.z, 0)) {
    if (/^-/.test(n.tags.level ?? '') || /^-/.test(n.tags.layer ?? '') || /via PATH/.test(n.tags.name ?? '')) continue; // doors down in the PATH
    let nm = (n.tags.name ?? 'Subway').split(' - ')[0]!, bd = 260; for (const s of stations) { const d = Math.hypot(s.x - n.x, s.z - n.z); if (d < bd) { bd = d; nm = s.tags.name!; } }
    const q = set.stairs.find((v) => v.node === ni); out.stops.push({ x: q?.x ?? n.x, z: q?.z ?? n.z, yaw: q?.yaw ?? 0, name: `${nm} Station`, kind: 'subway' });
  }

  for (const q of set.stairs) if (!q.real) put('subway_entrance', q.x, q.z, q.yaw, 0);
  for (const [id, x, z, yaw] of scaffolds(o, roadF, wallF, (x, z, r, wall) => fits(x, z, r, 0.7, wall))) put(id, x, z, yaw, 1.1);

  // ---------------------------------------------------------------- hydrants, bins, benches, boxes, bikes
  for (const h of await city('hydrant')) { const c = curbside(...h.pts![0]!, 0.65, 0.18, 8, 0.25); if (c) put('hydrant', c.x, c.z, c.yaw, 0.35); }
  for (const b of await city('bin')) { if (/Removed/.test(b.props.STATUS ?? '')) continue; const c = curbside(...b.pts![0]!, 0.75, 0.32, 8, 0.25); if (c) put('bin', c.x, c.z, c.yaw + Math.PI, 0.45); }
  for (const b of await city('newsbox')) { if (/Removed/.test(b.props.STATUS ?? '')) continue; const c = curbside(...b.pts![0]!, 0.7, 0.3, 8, 0.2); if (c) { const n = 2 + Math.floor(R() * 3), dx = Math.cos(c.yaw), dz = -Math.sin(c.yaw); for (let i = 0; i < n; i++) { const x = c.x + dx * (i - (n - 1) / 2) * 0.62, z = c.z + dz * (i - (n - 1) / 2) * 0.62; if (fits(x, z, 0.2, 0.15)) out.furniture.push(['news_box', x, z, c.yaw + Math.PI]); } claim(c.x, c.z, 0.3 + n * 0.3); } }
  for (const b of await city('pillar')) { if (/Removed/.test(b.props.STATUS ?? '')) continue; const c = curbside(...b.pts![0]!, 0.75, 0.3, 8, 0.25); if (c) put('info_kiosk', c.x, c.z, c.yaw + Math.PI / 2, 0.5); }
  for (const b of await city('bench')) { if (/Removed/.test(b.props.STATUS ?? '')) continue; const c = curbside(...b.pts![0]!, 0.85, 0.45, 8, 0.2); if (c) put('bench', c.x, c.z, c.yaw + Math.PI, 0.95); }
  {
    const seen = new PointGrid<number>(4);
    for (const b of await city('bikerack')) {
      if (/Removed/.test(b.props.STATUS ?? '')) continue;
      const [x, z] = b.pts![0]!; if (!inMap(x, z, 0)) continue;
      const c = curbside(x, z, 0.62, 0.22, 6, 0.28); if (!c || seen.any(c.x, c.z, 1.7)) continue; seen.add(c.x, c.z, 1);
      put('bike_ring', c.x, c.z, c.yaw, 0.4);
      if (R() < 0.34) out.furniture.push(['bike_parked', c.x + Math.sin(c.yaw) * -0.14, c.z + Math.cos(c.yaw) * -0.14, c.yaw + Math.PI / 2 + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.16]);
    }
  }
  const node = (want: (t: Record<string, string>) => boolean, f: (x: number, z: number, t: Record<string, string>) => void) => { for (const n of o.nodes) if (want(n.tags) && inMap(n.x, n.z, 0)) f(n.x, n.z, n.tags); };
  const outdoors = (t: Record<string, string>) => t.indoor !== 'yes' && !(Number(t.level?.split(';')[0] ?? 0) !== 0) && !(Number(t.layer ?? 0) < 0);
  /** Free-standing thing at its mapped place, facing the closest walking line. */
  const free = (id: PropId, x: number, z: number, r: number, lane: number, turn = 0): boolean => {
    for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1.8, 1.8], [-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8]] as const) {
      const px = x + dx, pz = z + dz; if (!fits(px, pz, r, lane)) continue;
      const w = paths.near(px, pz, 12); put(id, px, pz, (w.d < 12 && w.d > 0.05 ? yawOf(w.x - px, w.z - pz) : 0) + turn, r + 0.15); return true;
    }
    return false;
  };
  node((t) => t.amenity === 'post_box' && outdoors(t), (x, z) => { const c = curbside(x, z, 0.75, 0.3, 6, 0.25); if (c) put('mailbox', c.x, c.z, c.yaw + Math.PI, 0.45); });
  node((t) => t.amenity === 'vending_machine' && /newspaper/.test(t.vending ?? ''), (x, z) => { const c = curbside(x, z, 0.7, 0.25, 6, 0.25); if (c) put('news_box', c.x, c.z, c.yaw + Math.PI, 0.35); });
  node((t) => t.amenity === 'waste_basket' && outdoors(t), (x, z) => { if (!taken.any(x, z, 1.5)) free('bin', x, z, 0.32, 0.25); });
  node((t) => t.amenity === 'bench' && outdoors(t), (x, z) => { if (!own.inside(x, z)) free('bench', x, z, 0.5, 0.2); });
  for (const w of o.ways) if (w.tags.amenity === 'bench' && outdoors(w.tags)) { const l = wayLine(o, w), L = lineLen(l); for (let s = Math.min(1, L / 2); s < L; s += 2.4) { const p = pointAt(l, s); if (inMap(p.x, p.z, 0)) free('bench', p.x, p.z, 0.5, 0.2); } }
  node((t) => t.leisure === 'picnic_table' || t.tourism === 'picnic_site', (x, z) => { free('picnic_table', x, z, 0.95, 0.2); });
  node((t) => t.man_made === 'flagpole' && !raised(t), (x, z) => { free('flagpole', x, z, 0.12, 0.3); });
  node((t) => t.man_made === 'street_cabinet', (x, z) => { const c = curbside(x, z, 0.8, 0.35, 5, 0.2); if (c) put('utility_box', c.x, c.z, c.yaw + Math.PI, 0.5); else free('utility_box', x, z, 0.35, 0.2); });
  node((t) => t.barrier === 'bollard', (x, z) => { if (fits(x, z, 0.12, 0.5)) put('bollard', x, z, 0, 0.14); });
  node((t) => t.emergency === 'life_ring', (x, z) => { free('lifebuoy', x, z, 0.12, 0.25); });

  // bike share: a dock point every 0.75 m in a row along the kerb, nose to the street
  const share = (x: number, z: number, cap: number) => {
    const c = curbside(x, z, 1.05, 0.3, 8, 0) ?? { x, z, yaw: 0 }; const n = clamp(cap, 7, 15), k = kerb(c.x, c.z, 8); if (!k) return; let made = 0;
    for (let i = 0; i < n * 2 && made < n; i++) { const s = (i & 1 ? -1 : 1) * Math.ceil(i / 2) * 0.76, q = kerb(c.x - k.nz * s, c.z + k.nx * s, 8); if (!q) continue; const px = q.x + q.nx * 1.05, pz = q.z + q.nz * 1.05; if (!fits(px, pz, 0.3, 0.05)) continue; out.furniture.push(['bike_share', px, pz, yawOf(-q.nx, -q.nz)]); made++; }
    for (let i = 0; i < made; i++) { const s = (i & 1 ? -1 : 1) * Math.ceil(i / 2) * 0.76; claim(c.x - k.nz * s, c.z + k.nx * s, 0.5); }
  };
  node((t) => t.amenity === 'bicycle_rental', (x, z, t) => share(x, z, Number(t.capacity) || 11));
  for (const w of o.ways) if (w.tags.amenity === 'bicycle_rental') { const l = wayLine(o, w); let x = 0, z = 0; for (let i = 0; i < l.length; i += 2) { x += l[i]!; z += l[i + 1]!; } x /= l.length / 2; z /= l.length / 2; if (inMap(x, z, 0)) share(x, z, Number(w.tags.capacity) || 11); }

  // signal controller cabinet at every signalised corner
  net.nodes.forEach((n) => { if (!n.signal || !inMap(n.x, n.z, 0) || n.edges.length < 3) return; const a = R() * 6.283; for (let k = 0; k < 8; k++) { const x = n.x + Math.cos(a + k * 0.785) * 19, z = n.z + Math.sin(a + k * 0.785) * 19, c = curbside(x, z, 0.8, 0.35, 8, 0.2); if (c) { put('utility_box', c.x, c.z, c.yaw + Math.PI, 0.5); return; } } });
  // pay stations where people park
  net.edges.forEach((e) => { const L = lineLen(e.pts); for (const s of [1, -1] as const) if (e.parking[s > 0 ? 0 : 1]) for (let d = 28; d < L - 20; d += 62) { const p = at(e.pts, d, s * (e.width / 2 + 0.6)), c = curbside(p.x, p.z, 0.6, 0.14, 3, 0.25); if (c) put('parking_meter', c.x, c.z, c.yaw + Math.PI, 0.3); } });
  // covers in the driving lanes (flush with the road)
  net.edges.forEach((e, ei) => { if (e.elevated || e.cls === 'pedestrian') return; const L = lineLen(e.pts), lay = layout(e), r = rng(ei * 7919 + 5), cs = [...lay.fwd, ...lay.back]; for (let s = 22 + r() * 30; s < L - 18; s += 45 + r() * 45) { const c = cs[Math.floor(r() * cs.length)]! + (r() - 0.5) * 0.5, p = at(e.pts, s, c); if (roadF.inside(p.x, p.z) && inMap(p.x, p.z, 0)) out.furniture.push(['manhole', p.x, p.z, r() * 6.283]); } });

  await trees(o, g, out, { fits, claim, kerb, roadF, wallF, deckF: treeF, paths, inMap, R, poolF, landF });
  scenes(o, net, g, out, { fits, claim, put, curbside, kerb, free, paths, R, inMap, roadF });

  // ---------------------------------------------------------------- building sites and café terraces
  for (const [id, x, z, yaw] of [...buildSites(g.sites, set.built, roadF), ...boards(roadF, wallF)]) if (id !== 'cone' || fits(x, z, 0.2, 0.3)) out.furniture.push([id, x, z, yaw]);
  if (set.built) terraces(await city('cafe'), set.built, { free: (x, z, r, wall) => fits(x, z, r, 0.85, wall), put, R });
  const SIZE: Partial<Record<PropId, number>> = { patio_set: 1, sandwich_board: 0.4, park_lamp: 0.25, scaffold: 1.1 };
  narrow(walk, out.furniture.flatMap(([id, x, z, yaw]): [number, number, number][] => (id === 'food_truck' ? [[x - Math.sin(yaw) * 1.9, z - Math.cos(yaw) * 1.9, 0.7]] : SIZE[id as PropId] ? [[x, z, SIZE[id as PropId]!]] : [])));
  out.flags = flagsOf(o.nodes.filter((n) => inMap(n.x, n.z, 0)), out.furniture.filter((f) => f[0] === 'flagpole').map((f): [number, number] => [f[1], f[2]]), set.built);
  return out;
}

/** "King Street West at Bay Street": the street the stop stands on, then the cross street (which is all most mapped names give). */
function stopName(net: Network, x: number, z: number, mapped: string): string {
  if (/ (at|@) /.test(mapped)) return mapped.replace(' @ ', ' at ');
  let on = '', bd = 40; for (const e of net.edges) if (!e.elevated && e.name) { const d = project(e.pts, x, z).d - (e.cls === 'pedestrian' ? 0 : e.width / 2); if (d < bd) { bd = d; on = e.name; } }
  const plain = (s: string) => s.replace(/ (East|West|North|South)$/, '');
  const parts = mapped.split(';').map((s) => s.trim()).filter((s) => s && plain(s) !== plain(on)); let cross = parts[0] ?? '';
  if (!cross) { let nd = 140; for (const n of net.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d >= nd) continue; const names = n.edges.map((e) => net.edges[e]!.name); const other = names.find((s) => s && plain(s) !== plain(on)); if (names.includes(on) && other) { nd = d; cross = other; } } }
  return on && cross ? `${on} at ${cross}` : on || cross || 'Stop';
}

interface Kit { fits(x: number, z: number, r: number, lane?: number, wall?: number): boolean; claim(x: number, z: number, r: number): void; R(): number; inMap(x: number, z: number, m?: number): boolean; paths: Field; roadF: Field }

export async function trees(o: Osm, g: Pick<Ground, 'parks' | 'grass'>, out: Pick<Out, 'trees'>, k: Kit & { kerb(x: number, z: number, max: number): { x: number; z: number; nx: number; nz: number } | null; wallF: Field; deckF: Field; poolF: Field; landF: Field }): Promise<void> {
  const seen = new PointGrid<number>(6), eaves = new Field(polySet(EAVES.map((r) => [r])));
  const add = (x: number, z: number, name: string, dbh: number, pit: boolean, park: boolean): boolean => {
    if (!k.inMap(x, z) || k.deckF.inside(x, z)) return false;
    const [, sp, top, rate, cw] = KIND.find((q) => q[0].test(name)) ?? KIND[KIND.length - 1]!;
    const d = clamp(dbh || 9, 5, 95);
    let h = (1.6 + top * (1 - Math.exp(-rate * d))) * (pit ? 0.88 : 1) * (0.93 + k.R() * 0.14), cr = 0.5 * (1.1 + 0.185 * d) * cw * (0.92 + k.R() * 0.16);
    h = clamp(h, 3, 24); cr = clamp(cr, 0.9, sp === SP.Pine || sp === SP.Spruce ? 3.6 : 7.5); cr = Math.min(cr, h * 0.48);
    // out of the road and off the walls; the inventory is a few metres off in places
    const bed = bedded(x, z); let px = bed?.[0] ?? x, pz = bed?.[1] ?? z;
    const bad = () => !bed && !k.fits(px, pz, 0.28, 0.12, 0.7); // (the planters of University Avenue keep everything out but the trees in them)
    if (bed) { /* it stands well */ } else if (k.roadF.inside(px, pz) || k.roadF.near(px, pz, 0.9).d < 0.75) { const c = k.kerb(px, pz, 7); if (!c) return false; px = c.x + c.nx * 0.95; pz = c.z + c.nz * 0.95; }
    if (bad()) {
      let ok = false; const c = k.kerb(px, pz, 14);
      if (c && k.roadF.near(px, pz, 6).d < 6) for (const s of [0, 1, -1, 2, -2, 3, -3, 4.5, -4.5]) { for (const off of [0.95, 1.25, 0.8]) { px = c.x + c.nx * off - c.nz * s; pz = c.z + c.nz * off + c.nx * s; if (!bad()) { ok = true; break; } } if (ok) break; }
      if (!ok) for (const [dx, dz] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]] as const) { px = x + dx; pz = z + dz; if (!bad()) { ok = true; break; } }
      if (!ok) return false;
    }
    if (eaves.inside(px, pz)) return false;
    const wall = k.wallF.near(px, pz, 8).d; cr = Math.min(cr, Math.max(1, Math.min(wall + 0.6, eaves.near(px, pz, 8).d + 0.25)));
    if (seen.any(px, pz, park ? 2.6 : Math.max(2.8, cr * 0.75))) return false;
    seen.add(px, pz, cr); k.claim(px, pz, 0.4); out.trees.push([px, pz, h, cr, sp]); return true;
  };
  const inv = (await city('trees')).slice().sort((a, b) => Number(b.props.TREE_SIZE_DBH ?? 0) - Number(a.props.TREE_SIZE_DBH ?? 0) || Number(a.props._id) - Number(b.props._id));
  for (const t of inv) { const [x, z] = t.pts![0]!; if (/stump|shrub/i.test(t.props.SPECIES_COMMON_NAME ?? '')) continue; add(x, z, t.props.SPECIES_COMMON_NAME ?? 'maple', Number(t.props.TREE_SIZE_DBH ?? 0), /Pit|Container/.test(t.props.GROWING_ENVIRONMENT_TYPE ?? ''), false); }
  const guess = ['maple', 'honey locust', 'linden', 'oak', 'elm', 'maple', 'honey locust', 'birch', 'maple', 'pine'];
  /** The new beds round King's College Circle were planted with flowering cherries, still young; the old trees there were drawn from aerial pictures. */ const young = new Field(polysToSet(northern<readonly number[]>(PLANTED, northRing).map((outer) => ({ outer: [...outer] }))));
  for (const n of o.nodes) if (n.tags.natural === 'tree') { const t = n.tags; if (t.source !== 'Bing' && young.inside(n.x, n.z)) { add(n.x, n.z, 'cherry', 12 + k.R() * 6, false, true); continue; } const nm = t.species ?? t['species:en'] ?? t.genus ?? t.taxon ?? '', latin: Record<string, string> = { Acer: 'maple', Quercus: 'oak', Gleditsia: 'honey locust', Tilia: 'linden', Ulmus: 'elm', Pinus: 'pine', Picea: 'spruce', Thuja: 'cedar', Betula: 'birch', Ginkgo: 'ginkgo', Platanus: 'plane', Fraxinus: 'ash', Celtis: 'hackberry' }; const key = Object.keys(latin).find((q) => nm.includes(q)); add(n.x, n.z, key ? latin[key]! : t.leaf_type === 'needleleaved' ? 'spruce' : nm || guess[Math.floor(k.R() * guess.length)]!, Number(t.diameter_crown) * 4.5 || 14 + k.R() * 22, false, true); }
  // Parks the inventories leave empty get more trees, but only below crowns that the City's land cover of 2018 shows: lawns and playing fields stay open. The single trees of its survey are left to yards.ts, which puts them where they stand
  const raw = join(import.meta.dir, '../../data/raw/region'), box: Frame = { x0: WORLD.minX - REACH, z0: WORLD.minZ - REACH, cell: 1, w: WORLD.maxX - WORLD.minX + 2 * REACH, h: WORLD.maxZ - WORLD.minZ + 2 * REACH }, cover = landCover(raw, box), crown = (x: number, z: number): boolean => { const i = Math.floor(x - box.x0), j = Math.floor(z - box.z0); return i >= 0 && j >= 0 && i < box.w && j < box.h && cover[j * box.w + i] === 1; };
  const fields = new Field(union(...areas(o, (t) => t.leisure === 'pitch').map((a) => a.set))), known = new PointGrid<number>(12), survey = await cityTrees(raw); for (let i = 0; i < survey.length; i += 3) if (survey[i + 2]! >= 3 && k.inMap(survey[i]!, survey[i + 1]!)) known.add(survey[i]!, survey[i + 1]!, survey[i + 2]!);
  for (const p of g.parks) {
    if (/beach|square|promenade|plaza|deck|love park|canada square|ontario square/i.test(p.tags.name ?? '')) continue;
    const lawn = inter(offset(p.set, -2), g.grass); if (setArea(lawn) < 250) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of toPolys(p.set)) for (let i = 0; i < q.outer.length; i += 2) { x0 = Math.min(x0, q.outer[i]!); x1 = Math.max(x1, q.outer[i]!); z0 = Math.min(z0, q.outer[i + 1]!); z1 = Math.max(z1, q.outer[i + 1]!); }
    const pf = new Field(p.set), lf = new Field(lawn), below = (x: number, z: number): boolean => crown(x, z) && lf.inside(x, z) && !fields.inside(x, z); let crowns = 0, have = 0; for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) if (below(x, z)) crowns += 4;
    for (const t of out.trees) if (pf.inside(t[0], t[1])) have++; for (const q of known.within((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2)) if (pf.inside(q.x, q.z) && !seen.any(q.x, q.z, 3.6)) have++;
    const want = Math.min(260, Math.round(crowns / 105)); if (have >= want * 0.6) continue;
    for (let i = 0; i < want * 14 && have < want; i++) { const x = x0 + k.R() * (x1 - x0), z = z0 + k.R() * (z1 - z0); if (below(x, z) && !known.any(x, z, 3.6) && !seen.any(x, z, 5.2) && add(x, z, guess[Math.floor(k.R() * guess.length)]!, 16 + k.R() * k.R() * 50, false, true)) have++; }
  }
}

type SceneKit = Kit & { kerb(x: number, z: number, max: number): { x: number; z: number; nx: number; nz: number } | null; put(id: PropId, x: number, z: number, yaw: number, r?: number): void; curbside(x: number, z: number, d: number, r: number, max?: number, lane?: number): { x: number; z: number; yaw: number } | null; free(id: PropId, x: number, z: number, r: number, lane: number, turn?: number): boolean };

/** The bits people remember: hot-dog carts by City Hall, Muskoka chairs at Sugar Beach, yellow umbrellas at HTO. */
function scenes(o: Osm, net: Network, g: Ground, out: Out, k: SceneKit): void {
  const sand = areas(o, (t) => t.natural === 'sand' || t.natural === 'beach' || t.surface === 'sand');
  const beach = (x: number, z: number, r: number, id: 'umbrella_pink' | 'umbrella_yellow', n: number) => {
    const s = sand.filter((a) => { const p = a.set[0]?.[0]; return p && Math.hypot(p.x / 100 - x, p.y / 100 - z) < r; }); if (!s.length) return;
    const set = union(...s.map((a) => a.set)), f = new Field(set), spots = new PointGrid<number>(6); let made = 0;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of set) for (const q of p) { x0 = Math.min(x0, q.x / 100); x1 = Math.max(x1, q.x / 100); z0 = Math.min(z0, q.y / 100); z1 = Math.max(z1, q.y / 100); }
    for (let i = 0; i < 4000 && made < n; i++) {
      const px = x0 + k.R() * (x1 - x0), pz = z0 + k.R() * (z1 - z0); if (!f.inside(px, pz) || f.near(px, pz, 1.4).d < 1.4 || spots.any(px, pz, 5.4) || !k.fits(px, pz, 0.15, 0.5)) continue;
      spots.add(px, pz, 1); k.put(id, px, pz, 0, 0.3); made++;
      // two or three chairs in the shade, looking at the lake
      const c = 2 + (k.R() < 0.4 ? 1 : 0), base = Math.PI + (k.R() - 0.5) * 0.5;
      for (let q = 0; q < c; q++) { const a = (q - (c - 1) / 2) * 1.05, cx = px + a, cz = pz + 0.75 + k.R() * 0.3; if (f.inside(cx, cz) && k.fits(cx, cz, 0.35, 0.2)) k.put('muskoka_chair', cx, cz, base + (k.R() - 0.5) * 0.3, 0.42); }
    }
  };
  if (DOWNTOWN) { beach(980, 720, 130, 'umbrella_pink', 36); beach(-860, 800, 130, 'umbrella_yellow', 16); beach(-1020, 790, 120, 'umbrella_yellow', 12); }

  // hot-dog carts: Queen Street in front of Nathan Phillips Square, City Hall on Bay, Front at Union, Yonge-Dundas, and a few corners
  for (const [x, z] of (DOWNTOWN ? [[-78, -550], [-12, -550], [48, -640], [48, -704], [-45, 128], [30, 128], [330, -925], [380, -975], [-600, 120], [276, -560], [165, -300]] as const : [])) { const c = k.curbside(x, z, 1.0, 0.8, 16, 0.05); if (c) k.put('hotdog_cart', c.x, c.z, c.yaw + Math.PI, 1.3); }
  // Food trucks stand at the kerb with the window towards the pavement (shared/food-trucks.ts). In the lay-by before Nathan Phillips Square it looks at City Hall; the others stand in parking lanes that are wide enough for them beside the traffic: the ballpark, the hospitals, Sugar Beach. (Bay Street and Front Street by the tower have none: cars drive along the kerb there, see drive-clear.ts.) The best places come first.
  for (const [x, z] of (DOWNTOWN ? [[-51, -547.4], [-23, -547.3], [-37, -547.3], [-65, -547.4], [22, -547.1], [-576.8, 418], [961, 660.5], [-237.4, -1326.5], [-267.4, -1182]] as const : [])) {
    const q = k.kerb(x, z, 6); if (!q) continue; const things: [number, number, number][] = [...out.furniture.filter((f) => !/^(manhole|pigeon|gull)$/.test(f[0])).map(([id, a, b]): [number, number, number] => [a, b, id === 'hydrant' ? 1 : 0]), ...out.lamps.map(([a, b]): [number, number, number] => [a, b, 0]), ...out.signals.map(([a, b]): [number, number, number] => [a, b, 0]), ...out.trees.map(([a, b]): [number, number, number] => [a, b, 0])];
    for (const s of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 2.8, -2.8, 3.5, -3.5, 4.5, -4.5]) {
      const c = k.kerb(q.x - q.nz * s - q.nx * 0.4, q.z + q.nx * s - q.nz * 0.4, 3); if (!c) continue; const off = HALF + GAP, cx = c.x - c.nx * off, cz = c.z - c.nz * off;
      let ok = true; for (let u = TRUCK[0]; ok && u <= TRUCK[1]; u += 0.5) { const e = k.kerb(cx - c.nz * u, cz + c.nx * u, 4); ok = !!e && Math.abs(Math.hypot(e.x - cx + c.nz * u, e.z - cz - c.nx * u) - off) < 0.22; } // the kerb is straight all along it
      // u along the truck, v from the kerb onto the pavement: no post in the awning, the bin or the board, nothing where people wait, and hydrants stay free
      if (!ok || things.some(([a, b, h]) => { const u = -(a - c.x) * c.nz + (b - c.z) * c.nx, v = (a - c.x) * c.nx + (b - c.z) * c.nz; return (u > TRUCK[0] - h * 2.2 && u < TRUCK[1] + 0.5 + h * 2.2 && v > -2.6 && v < 1.15 + h * 2) || (Math.abs(u) < 2 && v > 0 && v < 2.2); })) continue;
      k.put('food_truck', cx, cz, yawOf(c.nx, c.nz), 0); for (const u of [-3.4, -1.2, 1.2, 3.4]) k.claim(c.x + c.nx * 0.9 - c.nz * u, c.z + c.nz * 0.9 + c.nx * u, 1.1); break;
    }
  }

  // quayside: mooring bollards every 9 m, 0.6 m in from the edge
  for (const w of toPolys(g.land)) for (const ring of [w.outer, ...(w.holes ?? [])]) { const q = resample([...ring, ring[0]!, ring[1]!], 9); const lake = new Field(g.lake); for (let i = 0; i < q.length - 2; i += 2) { const n = lake.near(q[i]!, q[i + 1]!, 0.6); if (n.d > 0.6 || !k.inMap(q[i]!, q[i + 1]!, 0)) continue; const dx = q[i + 2]! - q[i]!, dz = q[i + 3]! - q[i + 1]!, l = Math.hypot(dx, dz) || 1; for (const s of [1, -1]) { const x = q[i]! - (dz / l) * 0.6 * s, z = q[i + 1]! + (dx / l) * 0.6 * s; if (!lake.inside(x, z) && k.fits(x, z, 0.2, 0.5)) { k.put('bollard_dock', x, z, 0, 0.3); break; } } } break; }

  // planters around paved squares
  for (const p of toPolys(g.plaza, 900)) { if (!DOWNTOWN && Math.abs(ringArea(p.outer)) > 20000) continue; /* the circle has beds of its own */ const q = resample([...p.outer, p.outer[0]!, p.outer[1]!], 11); for (let i = 0; i < q.length - 2; i += 2) { const dx = q[i + 2]! - q[i]!, dz = q[i + 3]! - q[i + 1]!, l = Math.hypot(dx, dz) || 1; if (k.R() < 0.45) continue; const x = q[i]! + (dz / l) * 1.6, z = q[i + 1]! - (dx / l) * 1.6; if (k.fits(x, z, 0.6, 0.35, 0.8)) k.put('planter', x, z, yawOf(dz / l, -dx / l), 0.75); } }

  // pigeons where the crumbs are, gulls on the quays
  for (const [x, z, n] of (DOWNTOWN ? [[-40, -620, 26], [357, -950, 18], [-23, 150, 14], [489, 25, 12], [714, -236, 12]] as const : [])) for (let i = 0; i < n; i++) { const a = k.R() * 6.283, r = 2 + k.R() * 14, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (k.fits(px, pz, 0.05, 0)) out.furniture.push(['pigeon', px, pz, k.R() * 6.283]); }
  const lake = new Field(g.lake); let gulls = 0; for (let i = 0; i < 3000 && gulls < 60; i++) { const x = WORLD.minX + k.R() * WORLD.sizeX, z = 700 + k.R() * 320; if (!lake.inside(x, z) && lake.near(x, z, 5).d < 5 && k.fits(x, z, 0.08, 0)) { out.furniture.push(['gull', x, z, k.R() * 6.283]); gulls++; } }
}
