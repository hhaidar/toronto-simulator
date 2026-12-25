/**
 * What is on the walls: Graffiti Alley from end to end, names and painted-over patches in the other lanes, large paintings on bare side
 * walls that people can see from the street, and tags along the pavements of the livelier quarters. In the lanes also back doors, roller
 * doors, meters, pipes, and what restaurants put out there.
 */
import { CURB_H, WORLD } from '../../../src/shared/geo-ref.ts';
import { FacadeStyle as S } from '../../../src/shared/city-types.ts';
import { BAY, openings, packFloor, readFloor, type GroundFloor, type Opening } from '../../../src/world/backs.ts';
import type { ArtFile, ExtrasFile } from '../../../src/world/extras-types.ts';
import { lineLen, PointGrid, pointAt, project, r2, r3 } from '../streets-geom.ts';
import { loadOsm, wayLine } from '../streets-osm.ts';
import { LANES } from './poles.ts';
import { yawOf, type Site, type Wall } from './site.ts';
import { DOWNTOWN } from '../../../src/shared/sheets.ts';

/** Stretch of a wall that people in a lane or on a pavement see. */
interface Strip { w: Wall; u0: number; u1: number; /** nothing is painted above */ top: number }
const rgb = (hex: string, a = 1): number => (parseInt(hex.slice(1, 3), 16) | (parseInt(hex.slice(3, 5), 16) << 8) | (parseInt(hex.slice(5, 7), 16) << 16) | (Math.round(a * 255) << 24)) >>> 0;
const r1 = (v: number): number => { const q = Math.round(v * 10) / 10; return q === 0 ? 0 : q; };
const COATS = ['#1d2430', '#f2e6cf', '#19505a', '#d9552b', '#e8b32e', '#2b4c9b', '#7a2f6b', '#e9e4da', '#2f6b48', '#b3262d', '#101114', '#7fb7c9', '#e88aa8'], BUFF = ['#8d8a84', '#a39a8b', '#6f7274', '#b7b2a6', '#7b6a5c', '#9aa0a3'];

export async function paintWalls(site: Site, art: ArtFile, out: ExtrasFile): Promise<void> {
  const { R, walls, claim, solid } = site, pics = new Map(art.pictures.map((p, i) => [p.id, i])), list = (k: string) => art.pictures.flatMap((p, i) => (p.id.startsWith(k) ? [i] : [])), murals = list('mural_'), pieces = list('piece_'), throws = list('throw_'), tags = list('tag_'), wallNo = new Map<Wall, number>(); void pics;
  const no = (w: Wall): number => { let k = wallNo.get(w); if (k === undefined) { k = out.walls.push([r2(w.x0), r2(w.z0), Math.round(Math.atan2(w.dz, w.dx) * 1e3) / 1e3]) - 1; wallNo.set(w, k); } return k; };
  const print = (w: Wall, pic: number, u: number, y: number, W: number, H: number, o: { coat?: number; hue?: number; layer?: number } = {}): void => { let c = 0; if (o.coat) { c = out.coats.indexOf(o.coat) + 1; if (!c) c = out.coats.push(o.coat); } const q = [pic, no(w), r2(u), r2(y), r2(W), r2(H), o.layer ?? 0, c, r1(o.hue ?? 0)]; while (!q.at(-1)) q.pop(); out.prints.push(q); };
  const aspect = (i: number) => art.pictures[i]!.w / art.pictures[i]!.h, any = <T>(a: readonly T[]): T => a[Math.floor(R() * a.length)]!;
  /** A picture comes up again only after all the others of its kind. */
  const deck = (a: number[]): (() => number) => { let d: number[] = [], last = -1; return () => { if (!d.length) d = [...a].sort(() => R() - 0.5); let i = d.findIndex((v) => v !== last); if (i < 0) i = 0; last = d.splice(i, 1)[0]!; return last; }; };
  const nextMural = deck(murals), nextPiece = deck(pieces), nextThrow = deck(throws), nextTag = deck(tags);
  const thing = (id: string, w: Wall, u: number, y: number, off = 0, size = 1): void => { (out.things[id] ??= []).push([r2(w.x0 + w.dx * u + w.nx * off), r2(y), r2(w.z0 + w.dz * u + w.nz * off), r2(yawOf(w.nx, w.nz)), ...(size === 1 ? [] : [r2(size)])]); };

  // The shader gives plain ground floors windows, doors and grilles (src/world/backs.ts). Nothing hangs before them, and where a door or a painting of ours goes the wall is bare.
  const floors = new Map<Wall, { g: GroundFloor; holes: Opening[]; changed: boolean } | null>();
  const floor = (w: Wall) => { let f = floors.get(w); if (f === undefined) { const g = readFloor(w.b, w.L, w.word); f = g ? { g, holes: openings(w.b, g), changed: false } : null; floors.set(w, f); } return f; };
  const shut = (w: Wall, u0: number, u1: number): void => { const f = floor(w); if (!f) return; let any = false; for (const o of f.holes) if (u1 > o.u0 + 0.04 && u0 < o.u1 - 0.04) { f.g.bays[o.bay % f.g.bays.length] = BAY.Bare; any = true; } if (any) { f.changed = true; f.holes = openings(w.b, f.g); } };
  const open = (w: Wall, u0: number, u1: number, y0: number, y1: number, doors = true): boolean => !!floor(w)?.holes.some((o) => (doors || o.kind !== BAY.Door) && u1 > o.u0 && u0 < o.u1 && y1 > o.y0 && y0 < o.y1);

  /** Walls on both sides of a line, as far as they are bare and close. */
  const strips = (line: number[], reach: number): Strip[] => {
    const seen = new Map<Wall, number[]>(), L = lineLen(line); for (let s = 0.5; s < L; s += 0.8) { const c = pointAt(line, s); if (c.x < WORLD.minX || c.x > WORLD.maxX || c.z < WORLD.minZ || c.z > WORLD.maxZ) continue; for (const sd of [-1, 1]) { const q = site.wallBeyond(c.x, c.z, -c.dz * sd, c.dx * sd, reach); if (!q || q.w.shops.length || q.w.front || q.w.b.y1 < 2.6) continue; const l = seen.get(q.w); if (l) l.push(q.u); else seen.set(q.w, [q.u]); } }
    return [...seen].flatMap(([w, us]) => { us.sort((a, b) => a - b); const o: Strip[] = []; let a = us[0]!, b = a; const put = () => { const u0 = Math.max(0.12, a - 0.6), u1 = Math.min(w.L - 0.12, b + 0.6); if (u1 - u0 > 1.1) o.push({ w, u0, u1, top: Math.min(w.b.y1 - 0.35, Math.max(2.4, w.b.groundH - 0.06)) }); }; for (const u of us) { if (u - b > 2.2) { put(); a = u; } b = u; } put(); return o; });
  };
  const doorAt: { x: number; z: number }[] = [], doorway = new Map<Wall, [number, number][]>(); let sprayed = 0;
  /** Height of the ground at the foot of a wall: many lanes are road from wall to wall. */
  const foot = (w: Wall, u: number): number => (site.road.inside(w.x0 + w.dx * u + w.nx * 0.3, w.z0 + w.dz * u + w.nz * 0.3) ? 0 : CURB_H);
  /** Would a door hide part of what is painted here? */
  const behindDoor = (w: Wall, u0: number, u1: number): boolean => (doorway.get(w) ?? []).some(([a, b]) => u1 > a && u0 < b);
  /** A name on the metal of a door, `off` metres before the wall. */
  const spray = (w: Wall, u: number, y: number, off: number, p: number, wide: number): void => { out.papers.push([p, 5, r3(w.x0 + w.dx * u + w.nx * off), r3(y), r3(w.z0 + w.dz * u + w.nz * off), r2(yawOf(w.nx, w.nz)), r3(wide), r3(wide / aspect(p)), 0, r2((R() - 0.5) * 0.12), Math.round((R() - 0.5) * 40) / 10]); sprayed++; };
  /** A back door or roller door; needs a flat place in front of it. */
  const door = (s: Strip, u: number, wide: boolean): boolean => { const h = wide ? 1.5 : 0.55; if (u - h < s.u0 || u + h > s.u1 || s.top < 2.3) return false; const x = s.w.x0 + s.w.dx * u, z = s.w.z0 + s.w.dz * u; if (solid.inside(x + s.w.nx * 0.5, z + s.w.nz * 0.5) || !site.clear(x + s.w.nx * 0.5, z + s.w.nz * 0.5, h * 0.8)) return false; const g = foot(s.w, u); thing(wide ? 'roller_door' : 'back_door', s.w, u, g); doorAt.push({ x, z }); { const q: [number, number] = [u - (wide ? 1.42 : 0.56), u + (wide ? 1.42 : 0.56)], l = doorway.get(s.w); if (l) l.push(q); else doorway.set(s.w, [q]); shut(s.w, ...q); } if (wide) { if (R() < 0.62) { const p = nextThrow(), q = Math.min(2.3, 1.8 * aspect(p), 1.5 + R() * 0.8); spray(s.w, u + (R() - 0.5) * (2.45 - q), g + 0.32 + q / aspect(p) / 2 + R() * 0.45, 0.041, p, q); } for (let i = R() * 2.4; i > 1; i--) { const q = 0.45 + R() * 0.45; spray(s.w, u + (R() - 0.5) * (2.4 - q), g + 0.55 + R() * 1.5, 0.042 + i * 0.0015, nextTag(), q); } } else for (let i = R() * 2.1; i > 1; i--) spray(s.w, u - 0.06 + (R() - 0.5) * 0.1, g + 0.75 + R() * 0.95, 0.0385, nextTag(), 0.4 + R() * 0.28); claim(x + s.w.nx * 0.6, z + s.w.nz * 0.6, h); return true; };

  /** What waits behind the houses: [model, metres along the wall, how far its middle stands from the wall]. */
  const LOTS: [string, number, number][][] = [[['dumpster', 0, 0.68]], [['dumpster', 0, 0.68], ['cardboard', 1.6, 0.42]], [['cart', -0.7, 0.42], ['cart', 0, 0.42], ['cart', 0.7, 0.42]], [['cart', -0.4, 0.42], ['cart', 0.32, 0.42], ['bags_b', 1.35, 0.42]], [['milk_crates', 0, 0.33], ['cardboard', 0.95, 0.42]], [['pallets', 0, 0.62]], [['bags_a', 0, 0.5]], [['produce_boxes', 0, 0.4], ['milk_crates', 0.95, 0.33]], [['dumpster', -0.95, 0.68], ['bags_a', 1.0, 0.5]]], count: Record<string, number> = {}, HALF: Record<string, number> = { dumpster: 0.98, cart: 0.3, cardboard: 0.55, bags_a: 0.8, bags_b: 0.6, milk_crates: 0.42, pallets: 0.62, produce_boxes: 0.6 };
  const backyard = (s: Strip, line: number[], every: number): void => {
    for (let u = s.u0 + 1 + R() * every * 0.6; u < s.u1 - 1; ) {
      const lot = any(LOTS), ok = lot.every(([id, o, off]) => { const h = HALF[id]!, v = u + o; if (v - h < s.u0 || v + h > s.u1 || open(s.w, v - h + 0.05, v + h - 0.05, 0.2, 1.05)) return false; for (const e of [-h, 0, h]) { const x = s.w.x0 + s.w.dx * (v + e) + s.w.nx * off, z = s.w.z0 + s.w.dz * (v + e) + s.w.nz * off, p = project(line, x + s.w.nx * off, z + s.w.nz * off); if (p.d < 1.75 || solid.inside(x, z) || solid.ray(x, z, s.w.nx, s.w.nz, off + 0.2) < Infinity || !site.clear(x, z, 0.25) || site.crossing.any(x, z, 2) || (site.road.inside(x, z) && site.paths.near(x, z, 0.5).d < Infinity)) return false; } return true; });
      if (!ok) { u += 1.1; continue; } let far = 0; for (const [id, o, off] of lot) { const v = u + o, x = s.w.x0 + s.w.dx * v, z = s.w.z0 + s.w.dz * v, y = site.road.inside(x + s.w.nx * off, z + s.w.nz * off) ? 0 : CURB_H; (out.things[id] ??= []).push([r2(x + s.w.nx * off), y, r2(z + s.w.nz * off), r2(yawOf(s.w.nx, s.w.nz) + (R() - 0.5) * (id === 'dumpster' ? 0.05 : 0.2))]); for (const e of [-0.5, 0.5]) claim(x + s.w.nx * off + s.w.dx * e * HALF[id]!, z + s.w.nz * off + s.w.dz * e * HALF[id]!, off * 0.95); count[id] = (count[id] ?? 0) + 1; far = Math.max(far, o + HALF[id]!); } u += far + every * (0.35 + R());
    }
  };

  // ---- Graffiti Alley: wall to wall
  const done = new Set<Wall>(), laneName = new Map(LANES.map((l) => [l.name, l.line])); let big = 0, small = 0;
  for (const s of strips(laneName.get('Rush Lane') ?? [], 7.5)) { // (only downtown has it)
    done.add(s.w); shut(s.w, s.u0 - 0.3, s.u1 + 0.3); let u = s.u0 - 0.2, first = true; const H = Math.min(s.top, 4.4);
    while (u < s.u1 - 0.8) {
      const rest = s.u1 - u, k = R();
      if (!first && k < 0.2 && rest > 3 && door(s, u + 0.75, false)) { print(s.w, -1, u, 0.14, 1.6, H * 0.9, { coat: rgb(any(COATS), 0.95) }); u += 1.45; first = true; continue; } first = false;
      if (rest > 4.6 && k < 0.66) { const h = Math.min(H - 0.16, 3 + R() * 1.1), w = Math.min(rest + 0.15, h * 2 * (0.88 + 0.22 * R())); print(s.w, nextMural(), u, 0.16, w, h, { layer: 1 }); if (H - h > 0.6) print(s.w, -1, u - 0.1, h - 0.2, w + 0.2, H - h, { coat: rgb(any(COATS), 0.9) }); u += w + 0.02; big++; }
      else if (rest > 3) { const p = nextPiece(), w = Math.min(rest + 0.1, 4.2 + 2.2 * R()), h = Math.min(H - 0.35, w / aspect(p)), y = 0.3 + (H - 0.35 - h) * 0.3; print(s.w, -1, u - 0.15, 0.13, w + 0.3, Math.min(H, h + 1.15), { coat: rgb(any(COATS), 0.97) }); print(s.w, p, u, y, w, h, { layer: 1, hue: R() < 0.55 ? (R() - 0.5) * 4.4 : 0 }); u += w + 0.02; big++; }
      else { const w = Math.min(rest + 0.1, 1.7 + R() * 1.2); print(s.w, -1, u - 0.12, 0.13, w + 0.24, Math.min(H, 2.4 + R()), { coat: rgb(any(COATS), 0.96) }); if (w > 1.5) { const p = nextThrow(), h = w * 0.94 / aspect(p); print(s.w, p, u + 0.03 * w, 0.75 + R() * 0.4, w * 0.94, h, { layer: 1, hue: (R() - 0.5) * 3 }); } u += w; }
    }
    for (let q = s.u0 + R() * 2; q < s.u1 - 1; q += 1.2 + R() * 3.2) { const p = nextTag(), w = 0.55 + R() * 0.75, a = Math.min(q, s.u1 - w); if (R() < 0.62 && !behindDoor(s.w, a, a + w)) print(s.w, p, Math.min(q, s.u1 - w), 0.35 + (R() < 0.6 ? R() * 0.5 : 1 + R() * 1.1), w, w / aspect(p), { layer: 2 }); small++; }
    for (let q = s.u0 + 3 + R() * 9; q < s.u1 - 1; q += 19 + R() * 9) if (s.top > 3.4) thing('wall_lamp', s.w, q, CURB_H + Math.min(3.75, s.top - 0.35));
    backyard(s, laneName.get('Rush Lane')!, 11);
  }

  // ---- the other lanes
  const osm = await loadOsm(), lanes: number[][] = []; for (const w of osm.ways.values()) if (w.tags.highway === 'service' && w.tags.service === 'alley') { const l = wayLine(osm, w); if (lineLen(l) > 14) lanes.push(l); }
  /** Where walls get tagged at all: the bank towers have guards. */
  const rough = (x: number, z: number): number => { if (!DOWNTOWN) return 0.22; if (z > 330 || (x > -330 && x < 290 && z > -640)) return 0; const q = (cx: number, cz: number, rx: number, rz: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2); return Math.min(1, 0.22 + q(-1180, -520, 420, 130) + q(-1290, -1130, 260, 230) + 0.7 * q(-1000, -1000, 330, 160) + 0.6 * q(720, -560, 330, 260) + 0.45 * q(330, -900, 150, 330)); };
  let laneWalls = 0; const kit = ['gas_meter', 'vent_hood', 'downpipe', 'wall_lamp', 'wall_ac', 'conduit'];
  for (const l of lanes) for (const s of strips(l, 7)) {
    if (done.has(s.w)) continue; done.add(s.w); laneWalls++; const x = s.w.x0 + s.w.dx * s.u0, z = s.w.z0 + s.w.dz * s.u0, g = rough(x, z), len = s.u1 - s.u0;
    for (let u = s.u0 + 1 + R() * 6; u < s.u1 - 1; u += 6 + R() * 9) door(s, u, R() < 0.34); for (let u = s.u0 + 0.4 + R() * 4; u < s.u1 - 0.5; u += 3 + R() * 6) { const f = floor(s.w); if (f) u = Math.min(s.u1 - 0.3, Math.max(u, Math.ceil(u / f.g.w) * f.g.w)); /* pipes run between the windows */ if (open(s.w, u - 0.24, u + 0.24, 0, 3.4)) continue; const id = any(kit), px = s.w.x0 + s.w.dx * u + s.w.nx * 0.4, pz = s.w.z0 + s.w.dz * u + s.w.nz * 0.4; if (!site.clear(px, pz, 0.3)) continue; claim(px, pz, 0.3); thing(id, s.w, u, foot(s.w, u) + (id === 'wall_lamp' || id === 'wall_ac' ? 2.75 : 0)); }
    if (!g) { backyard(s, l, 22); continue; }
    for (let u = s.u0 + R() * 5; u < s.u1 - 1.2; u += (3.5 + R() * 8) / (0.35 + g)) { const w = Math.min(s.u1 - u, 0.9 + R() * 2.6); if (R() < 0.55 && !open(s.w, u, u + w, 0.14, 2.6)) print(s.w, -1, u, 0.14 + R() * 0.5, w, 0.7 + R() * 1.5, { coat: rgb(any(BUFF), any([0.85, 0.9, 0.95])) }); }
    if (g > 0.55 && len > 5 && R() < 0.42) { const p = R() < 0.4 ? nextMural() : nextPiece(), w = Math.min(len - 0.6, 4.6 + R() * 2.4), h = Math.min(s.top - 0.25, w / aspect(p)); let at = -1; for (let t = 0; t < 9 && at < 0; t++) { const u = s.u0 + 0.3 + R() * (len - 0.6 - w); if (!behindDoor(s.w, u, u + w)) at = u; } if (at >= 0) shut(s.w, at, at + w); if (at >= 0) print(s.w, p, at, 0.22, w, h, { layer: 1, hue: aspect(p) > 2.2 && R() < 0.5 ? (R() - 0.5) * 4 : 0, ...(aspect(p) > 2.2 ? { coat: rgb(any(COATS), 0.92) } : {}) }); if (at >= 0) big++; }
    for (let u = s.u0 + R() * 6; u < s.u1 - 1.4; u += (4 + R() * 11) / (0.25 + g)) { const p = nextThrow(), w = Math.min(s.u1 - u, 1.3 + R() * 1.1); if (w > 1.1 && !behindDoor(s.w, u, u + w) && !open(s.w, u, u + w, 0.4, 2.8)) print(s.w, p, u, 0.45 + R() * 0.7, w, w / aspect(p), { layer: 2, hue: (R() - 0.5) * 3 }); small++; }
    for (let u = s.u0 + R() * 3; u < s.u1 - 0.8; u += (1.6 + R() * 5) / (0.25 + g)) { const p = nextTag(), w = 0.45 + R() * 0.85, a = Math.min(u, s.u1 - w); if (!behindDoor(s.w, a, a + w) && !open(s.w, a, a + w, 0.45, 2.7, false)) print(s.w, p, a, 0.5 + R() * 1.35, w, w / aspect(p), { layer: 3 }); small++; }
    backyard(s, l, 15);
  }

  // ---- large paintings on side walls: the more pavement sees them, the better
  const eyes = new PointGrid<number>(20), W = site.streets.walkNodes; for (const e of site.streets.walkEdges) { if (e.kind === 1) continue; const a = W[e.a]!, b = W[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 3; t < L; t += 9) eyes.add(a.x + ((b.x - a.x) * t) / L, a.z + ((b.z - a.z) * t) / L, 1); }
  const theirs = new Set(site.brought), good = new Set<number>([S.BrickVictorian, S.BrickHouse, S.Blank, S.ModernPodium, S.LimestoneClassic, S.ConcreteSlab]), spots: { w: Wall; score: number; x: number; z: number }[] = [];
  for (const w of walls) {
    if (theirs.has(w.b)) { done.add(w); continue; } // museums, courts and theatres keep their walls clean
    if (w.front || w.shops.length || done.has(w) || w.L < 8 || w.b.y1 < 5.2 || w.b.y1 > 34 || !good.has(w.b.style)) continue; const x = w.x0 + w.dx * w.L / 2, z = w.z0 + w.dz * w.L / 2; if (x < WORLD.minX + 20 || x > WORLD.maxX - 20 || z < WORLD.minZ + 20 || z > 420 || (x > -330 && x < 280 && z > -560)) continue;
    let score = 0; for (const e of eyes.within(x, z, 58)) { const dx = e.x - x, dz = e.z - z, c = (dx * w.nx + dz * w.nz) / e.d; if (c < 0.24 || e.d < 4) continue; if (solid.ray(x + w.nx * 0.3, z + w.nz * 0.3, dx / e.d, dz / e.d, e.d - 0.5) === Infinity) score += c * Math.min(1, 26 / e.d); } if (score > 1.6) spots.push({ w, score, x, z });
  }
  spots.sort((a, b) => b.score * (0.6 + rough(b.x, b.z)) - a.score * (0.6 + rough(a.x, a.z))); const taken: { x: number; z: number }[] = []; let large = 0;
  for (const s of spots) { if (large >= 46 || taken.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 62)) continue; taken.push(s); done.add(s.w); large++; const p = nextMural(), room = s.w.b.y1 - 0.9, w = Math.min(s.w.L - 0.5, room * 2, 15), h = w / 2, y = Math.min(room - h, 0.35 + R() * 0.5); shut(s.w, (s.w.L - w) / 2 - 0.5, (s.w.L + w) / 2 + 0.5); print(s.w, p, (s.w.L - w) / 2, Math.max(0.2, y), w, h, { layer: 1 }); if (s.w.L - w > 0.8 || room - h > 1) print(s.w, -1, Math.max(0.1, (s.w.L - w) / 2 - 0.5), 0.15, Math.min(s.w.L - 0.2, w + 1), Math.min(room, h + Math.max(0.2, y) + 0.4), { coat: rgb(any(COATS), 0.93) }); }

  // ---- tags along the pavements, on blank ground floors only
  let along = 0; for (const w of walls) { if (w.shops.length || done.has(w) || w.L < 2.5 || w.front || w.b.style === S.GlassCurtain || w.b.style === S.GlassCondo) continue; const x = w.x0 + w.dx * w.L / 2, z = w.z0 + w.dz * w.L / 2, g = rough(x, z); if (g < 0.3 || !site.paths.near(x + w.nx * 2, z + w.nz * 2, 9 + w.L / 2).seg && site.paths.near(x + w.nx * 2, z + w.nz * 2, 9).d === Infinity) continue; if (solid.ray(x + w.nx * 0.3, z + w.nz * 0.3, w.nx, w.nz, 3) < Infinity) continue; for (let u = R() * 9; u < w.L - 1.2; u += (5 + R() * 13) / g) { const t = R() < 0.24, p = t ? nextThrow() : nextTag(), ww = t ? 1.4 + R() * 0.8 : 0.45 + R() * 0.7; if (u + ww > w.L - 0.1) break; if (open(w, u, u + ww, 0.4, 2.8, t)) continue; if (R() < 0.35 && !open(w, u - 0.3, u + ww + 0.4, 0.3, 2.4)) print(w, -1, Math.max(0, u - 0.3), 0.3, ww + 0.7, 1.1 + R(), { coat: rgb(any(BUFF), 0.9) }); print(w, p, u, 0.55 + R() * 0.8, ww, ww / aspect(p), { layer: 1, hue: t ? (R() - 0.5) * 3 : 0 }); along++; } }
  out.floors = [...floors].flatMap(([w, f]) => (f?.changed ? [[r2(w.x0), r2(w.z0), Math.round(Math.atan2(w.dz, w.dx) * 1e3) / 1e3, packFloor(f.g)]] : []));
  console.log(`walls: ${out.floors.length} ground floors give way to doors and paintings; ${out.prints.length} prints on ${out.walls.length} walls: ${big} paintings and names, ${small} throw-ups and tags in lanes (${laneWalls} lane walls of ${lanes.length} lanes), ${large} large paintings of ${spots.length} good places, ${along} tags along pavements; ${doorAt.length} back doors with ${sprayed} names; behind the houses: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`large paintings at ${taken.map((t) => `${t.x.toFixed(0)},${t.z.toFixed(0)}`).join('  ')}`);
}
