/**
 * Fire Station 332, 260 Adelaide Street West: pale concrete with sea-green copings, six glazed engine doors to the street and six to the yard behind, so that the engines
 * drive through; a row of windows in deep frames above, a tall ribbed wing without windows on the west side and a low annex at the back. Plan from OpenStreetMap, heights and
 * front from photographs (docs/credits/places-adelaide.md). Plain letters only, no crest. One door stands open, with an engine behind it.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { fireengine } from '../vehicles/fireengine.ts';
import { panelDoor, steelDoor } from './door-kit.ts';
import { flag } from './dress.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { beam, clean, doors, Face, lookFrom, rect, reveal, ringRect, sheet, shift, slab, sweep, text, textWidth } from './kit.ts';
import { GL, L } from './mats.ts';
import { pane, type Street } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -620, OZ = -340, X = (x: number): number => x - OX, Z = (z: number): number => z - OZ, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(X(ax), Z(az), X(bx), Z(bz));
const RIBS = defineMaterial('lm.fs.ribs', { color: [0.55, 0.535, 0.49], rough: 0.92, tex: 'metal_corrugated' }), SMOOTH = defineMaterial('lm.fs.wall', { color: [0.62, 0.6, 0.545], rough: 0.88, tex: 'concrete' }), SILL = defineMaterial('lm.fs.sill', { color: [0.71, 0.69, 0.63], rough: 0.85, tex: 'concrete' }), GREEN = defineMaterial('lm.fs.coping', { color: [0.27, 0.53, 0.45], rough: 0.5 });
const ROOF = defineMaterial('lm.fs.roof', { color: [0.2, 0.195, 0.19], rough: 0.95, tex: 'roof_gravel' }), FRAME = defineMaterial('lm.fs.frame', { color: [0.075, 0.075, 0.08], rough: 0.5 }), WHITE = defineMaterial('lm.fs.white', { color: [0.86, 0.86, 0.84], rough: 0.6 }), BLUE = defineMaterial('lm.fs.blue', { color: [0.05, 0.1, 0.33], rough: 0.5 }), RED = defineMaterial('lm.fs.red', { color: [0.6, 0.05, 0.05], rough: 0.5 }), YELLOW = defineMaterial('lm.fs.yellow', { color: [0.86, 0.62, 0.08], rough: 0.7 });
const APRON = defineMaterial('lm.fs.apron', { color: [0.52, 0.51, 0.48], rough: 0.92, tex: 'concrete' }), JOINT = defineMaterial('lm.fs.joint', { color: [0.3, 0.295, 0.28], rough: 0.95 }), FLOOR = defineMaterial('lm.fs.floor', { color: [0.36, 0.36, 0.35], rough: 0.55, tex: 'concrete' }), INNER = defineMaterial('lm.fs.inner', { color: [0.72, 0.71, 0.67], rough: 0.85 }), TUBES = defineMaterial('lm.fs.tubes', { color: [0.9, 0.9, 0.9], rough: 0.4, emissive: [1, 0.95, 0.86], emit: 5, channel: Emit.Night }), LAMP = defineMaterial('lm.fs.lamp', { color: [0.85, 0.83, 0.76], rough: 0.4, emissive: [1, 0.86, 0.62], emit: 6, channel: Emit.Night });

/** Ground, tops of the hall, of the west wing and of the annex; head of the engine doors. */
const G = 0.15, HALL = 9.7, WING = 13.3, ANNEX = 7.9, HEAD = 4.2;
/** Front of the hall: six doors between seven piers, from its west end to its east end; the third stands open. */
const WEST = -633.4, EAST = -606.4, FRONT = -329.2, BACK = -353.5, PITCH = 4.4, PIER = 0.6, OPEN = 2, IN = 0.45;
const wide = (i: number): V2 => [PIER + i * PITCH, (i + 1) * PITCH];
const ADELAIDE: Street = [-633, -330, -607, -330], NELSON: Street = [-607, -353, -633, -353], TINT = [0.9, 0.95, 0.93] as const, DARK = [0.08, 0.08, 0.085] as const;
const pane1 = pane({ size: [0.95, 0.67], joint: [0.03, 0.03], metal: DARK, tint: TINT, mirror: 0.1, clear: 0.72, tilt: 0.003, street: ADELAIDE }), pane2 = pane({ size: [0.95, 0.67], joint: [0.03, 0.03], metal: DARK, tint: TINT, mirror: 0.1, clear: 0.72, tilt: 0.003, street: NELSON });

const hall = F(WEST, FRONT, EAST, FRONT), yard = F(-607.3, BACK, -632.4, BACK);
const W_WING = R(-639.1, -353.87, -639.1, -326.5, -635.75, -326.5, -635.75, -335.5, -632.4, -335.5, -632.4, -353.87), E_WING = R(-607.3, -353.87, -607.3, -335.5, -604.1, -335.5, -604.1, -326.4, -600.9, -326.4, -600.8, -353.87), REAR = R(-649.9, -361.15, -649.9, -344.6, -638.95, -344.6, -638.8, -361.15);
/** The edge of the roof of hall and east wing, from the west wing round the front, the east side and the back. */
const EDGE = R(-635.75, -331.2, WEST, -331.2, WEST, FRONT, EAST, FRONT, EAST, -331.2, -604.1, -331.2, -604.1, -326.4, -600.9, -326.4, -600.8, -353.87, -607.3, -353.87, -607.3, BACK, -632.4, BACK);
const coping = (y: number): V2[] => [[0, y - 0.26], [0.06, y - 0.26], [0.06, y], [-0.3, y], [-0.3, y - 0.5]];
const windows = Array.from({ length: 12 }, (_, i): V2[] => rect(PIER + (i * PITCH) / 2 + 0.08, 6.42, PIER + ((i + 1) * PITCH) / 2 - 0.6 + 0.42, 8.02));

/** Engine door of glass in four by six lights, the lowest row solid; what is clear goes to `glass`. */
function sectional(g: Geo, glass: Geo | null, f: Face, u0: number, u1: number, d: number, kind: number, sign: boolean): void {
  const h = HEAD - G, r = h / 6; if (!glass) { g.use(GL.dim); sheet(g, f, rect(u0, G, u1, HEAD), [], d); g.use(FRAME); for (let i = 1; i < 6; i += 2) slab(g, f, u0, G + i * r - 0.05, u1, G + i * r + 0.05, d, d + 0.03, 'lrtb'); return; }
  glass.use(kind); glass.quad(f.p(u0, G + r, d), f.p(u1, G + r, d), f.p(u1, HEAD, d), f.p(u0, HEAD, d), [[0, 0], [4, 0], [4, 5], [0, 5]]);
  g.use(FRAME); slab(g, f, u0, G, u1, G + r, d - 0.03, d + 0.03, 'lr'); for (let i = 1; i < 6; i++) slab(g, f, u0, G + i * r - 0.03, u1, G + i * r + 0.03, d - 0.02, d + 0.025, 'lr'); for (const u of [u0 + 0.04, u1 - 0.04]) slab(g, f, u - 0.04, G, u + 0.04, HEAD, d - 0.05, d + 0.05, 'tb');
  if (sign) { const u = (u0 + u1) / 2, v = G + 2.3, s = 0.24; g.use(YELLOW).quad2(f.p(u, v - s, d + 0.045), f.p(u + s, v, d + 0.045), f.p(u, v + s, d + 0.045), f.p(u - s, v, d + 0.045)); }
}

function build(hi: boolean, glass: Geo | null): Geo {
  const g = new Geo();
  // the two wings and the annex, ribbed and blind
  for (const [ring, y, skip] of [[W_WING, WING, -1], [REAR, ANNEX, -1], [E_WING, HALL, 0]] as const) { Face.ring([...ring]).forEach((f, i) => { if (skip === i || (skip === 0 && i === 1)) return; g.use(RIBS); sheet(g, f, rect(0, 0, f.len, y)); }); g.use(ROOF); g.cap([...ring], y - 0.3); if (skip) { g.use(GREEN); sweep(g, [...ring], true, coping(y)); } }
  // hall: its walls above the doors, the recesses at both ends
  const f0 = F(-635.75, -331.2, WEST, -331.2), f1 = F(EAST, -331.2, -604.1, -331.2); for (const f of [f0, f1]) { g.use(RIBS); sheet(g, f, rect(0, G, f.len, HALL)); } for (const f of [F(WEST, -331.2, WEST, FRONT), F(EAST, FRONT, EAST, -331.2), F(-604.1, -331.2, -604.1, -326.4)]) { g.use(f.len > 3 ? RIBS : SMOOTH); sheet(g, f, rect(0, G, f.len, HALL)); }
  g.use(SMOOTH); sheet(g, hall, rect(0, HEAD, hall.len, HALL), hi ? windows : []); sheet(g, yard, rect(0, HEAD + 0.2, yard.len, HALL)); slab(g, yard, 0, 5.4, yard.len, 5.62, 0, 0.14, 'lr'); g.use(ROOF); g.cap(R(-635.75, BACK, -635.75, -331.2, WEST, -331.2, WEST, FRONT, EAST, FRONT, EAST, -331.2, -604.1, -331.2, -604.1, BACK), HALL - 0.3); g.use(GREEN); sweep(g, EDGE, false, coping(HALL));
  // piers and doors, front and back
  const rear = (i: number): V2 => [0.3 + i * 4.13, 0.3 + i * 4.13 + 3.6]; for (let i = 0; i <= 6; i++) { g.use(SMOOTH); slab(g, hall, i * PITCH, 0, i * PITCH + PIER, HEAD, -0.75, 0, 't'); const u = i ? rear(i - 1)[1] : 0; slab(g, yard, u, 0, i < 6 ? rear(i)[0] : yard.len, HEAD + 0.2, -0.9, 0, 't'); }
  for (let i = 0; i < 6; i++) { const [a, b] = wide(i), [c, e] = rear(i); if (i !== OPEN) sectional(g, glass, hall, a, b, -IN, pane1, true); else if (!hi) { g.use(GL.warm); sheet(g, hall, rect(a, G, b, HEAD), [], -IN); } sectional(g, glass, yard, c, e, -0.7, pane2, false); }
  // the soffit over the doors, windows above in deep frames with sloping aprons
  g.use(SMOOTH); g.quad(hall.p(0, HEAD, -0.75), hall.p(hall.len, HEAD, -0.75), hall.p(hall.len, HEAD, 0), hall.p(0, HEAD, 0)); g.quad(yard.p(0, HEAD + 0.2, -0.9), yard.p(yard.len, HEAD + 0.2, -0.9), yard.p(yard.len, HEAD + 0.2, 0), yard.p(0, HEAD + 0.2, 0));
  if (hi) { for (const w of windows) { g.use(SMOOTH); reveal(g, hall, w, 0, -0.3); const u = w[0]![0], v = w[1]![0]; g.use(SILL); g.quad(hall.p(u, 5.86, 0.06), hall.p(v, 5.86, 0.06), hall.p(v, 6.42, 0.34), hall.p(u, 6.42, 0.34)); g.quad(hall.p(u, 6.42, 0.34), hall.p(v, 6.42, 0.34), hall.p(v, 6.42, -0.3), hall.p(u, 6.42, -0.3)); g.quad(hall.p(u, 5.86, 0), hall.p(v, 5.86, 0), hall.p(v, 5.86, 0.06), hall.p(u, 5.86, 0.06)); g.use(FRAME); slab(g, hall, u, 6.42, v, 6.48, -0.3, -0.24, 'lr'); slab(g, hall, u, 7.96, v, 8.02, -0.3, -0.24, 'lr'); } }
  else { g.use(GL.dim); sheet(g, hall, rect(PIER, 6.42, hall.len - 0.2, 8.02), [], 0.02); g.use(SILL); slab(g, hall, PIER, 5.86, hall.len - 0.2, 6.42, 0, 0.28); }
  g.use(SMOOTH); if (hi) for (let i = 0; i <= 12; i++) { const u = PIER - 0.02 + (i * PITCH) / 2 - (i ? 0.1 : 0.04); for (const s of [0, 0.16]) { const q = (v: number, d: number): V3 => hall.p(u + s, v, d); if (s) g.quad(q(5.4, 0), q(5.95, 0.38), q(8.1, 0.38), q(8.1, 0)); else g.quad(q(8.1, 0), q(8.1, 0.38), q(5.95, 0.38), q(5.4, 0)); } g.quad(hall.p(u, 5.95, 0.38), hall.p(u + 0.16, 5.95, 0.38), hall.p(u + 0.16, 8.1, 0.38), hall.p(u, 8.1, 0.38)); g.quad(hall.p(u, 5.4, 0), hall.p(u + 0.16, 5.4, 0), hall.p(u + 0.16, 5.95, 0.38), hall.p(u, 5.95, 0.38)); g.quad(hall.p(u, 8.1, 0.38), hall.p(u + 0.16, 8.1, 0.38), hall.p(u + 0.16, 8.1, 0), hall.p(u, 8.1, 0)); }
  // letters
  const name = (t: string, u: number, w: number, v: number, h: number, weight: number, sx: number, face: number, depth: number): void => { const track = (w / h - textWidth(t, 1, weight, 0, sx)) / (t.replaceAll(' ', '').length - 1); text(g, hall, t, u, v, h, { weight, sx, track, depth: hi ? depth : 0, d: 0.03, face, side: face }); };
  name('FIRE STATION', 2.9, 7.2, 8.68, 0.56, 0.24, 1.15, WHITE, 0.07); if (hi) name('FIRE STATION 332', 10.4, 4.4, 4.76, 0.34, 0.17, 1, BLUE, 0.025);
  // apron with its joints, sloping down to the road
  g.use(APRON); const A = (x: number, z: number, y: number): V3 => [X(x), y, Z(z)]; g.quad(A(-635.75, -315.6, G + 0.012), A(-604.1, -315.6, G + 0.012), A(-604.1, -331.2, G + 0.012), A(-635.75, -331.2, G + 0.012)); for (const [a, b] of [[-640.2, -635.75], [-604.1, -600.95]] as const) g.quad(A(a, -315.6, G + 0.012), A(b, -315.6, G + 0.012), A(b, -326.4, G + 0.012), A(a, -326.4, G + 0.012));
  g.quad(A(-635, -310.45, 0.012), A(-605, -310.45, 0.012), A(-605, -311.05, G + 0.006), A(-635, -311.05, G + 0.006)); if (!hi) return clean(g);
  g.use(JOINT); for (let i = 0; i <= 6; i++) { const x = WEST + PIER / 2 + i * PITCH; g.quad(A(x - 0.012, -315.6, G + 0.018), A(x + 0.012, -315.6, G + 0.018), A(x + 0.012, FRONT, G + 0.018), A(x - 0.012, FRONT, G + 0.018)); } for (const z of [-320.2, -324.8]) g.quad(A(-635.7, z + 0.012, G + 0.018), A(-604.2, z + 0.012, G + 0.018), A(-604.2, z - 0.012, G + 0.018), A(-635.7, z - 0.012, G + 0.018));
  // inside: floor, side walls, ceiling with beams and tubes
  const x0 = -632.4, x1 = -607.3; g.use(FLOOR); g.quad(A(WEST, FRONT, G + 0.016), A(EAST, FRONT, G + 0.016), A(EAST, BACK, G + 0.016), A(WEST, BACK, G + 0.016)); g.use(YELLOW); for (let i = 1; i < 6; i++) { const x = WEST + PIER / 2 + i * PITCH; g.quad(A(x - 0.06, -330.6, G + 0.022), A(x + 0.06, -330.6, G + 0.022), A(x + 0.06, -351.5, G + 0.022), A(x - 0.06, -351.5, G + 0.022)); }
  g.use(INNER); sheet(g, F(x0, -335.5, x0, BACK).back(), rect(0, G, BACK * -1 - 335.5, 4.9)); for (const f of [F(x0, BACK, x0, FRONT - 0.75), F(x1, FRONT - 0.75, x1, BACK)]) sheet(g, f.back(), rect(0, G, f.len, 4.9)); g.quad(A(WEST, BACK, 4.9), A(EAST, BACK, 4.9), A(EAST, FRONT, 4.9), A(WEST, FRONT, 4.9)); for (const f of [hall.back(-0.75), yard.back(-0.9)]) sheet(g, f, rect(0, HEAD, f.len, 4.9));
  for (let i = 1; i < 6; i++) { const x = X(WEST + PIER / 2 + i * PITCH); beam(g, [x, 4.68, Z(FRONT - 0.8)], [x, 4.68, Z(BACK + 0.9)], 0.3, 0.44, [0, 1, 0], false); } g.use(TUBES); for (let i = 0; i < 6; i++) for (const z of [-333, -339, -345, -350.5]) g.box(X(WEST + PIER / 2 + (i + 0.5) * PITCH), 4.78, Z(z), 0.16, 0.08, 2.4, 'Y');
  // what hangs on the east wall: a rail with coats, helmets above; hoses on a shelf
  { const f = F(x1, FRONT - 0.75, x1, BACK).back(); g.use(FRAME); slab(g, f, 6, 1.95, 16, 2.03, 0, 0.07); for (let i = 0; i < 14; i++) { const u = 6.4 + i * 0.7; g.use(i % 3 ? YELLOW : FRAME); slab(g, f, u - 0.21, 0.95, u + 0.21, 1.93, 0.05, 0.24); g.use(i % 4 === 1 ? WHITE : RED); const p = f.p(u, 2.14, 0.18); g.ellipsoid(p, [0.13, 0.1, 0.16], 8, 5); } }
  // entrance in the west recess, side door at the back, doors of the annex
  { const d = f0.sub(0.35, 2, G, 0.02); g.use(FRAME); slab(g, f0, 0.25, G, 2.1, 2.62, 0, 0.012); doors(g, d, 0, d.len, 2.35, 2, { frame: FRAME, glass: GL.dim, pull: L.alu }); g.use(SMOOTH); slab(g, f0, 0, 2.62, f0.len, 2.8, 0, 1.9); } { const f = F(-600.8, -353.87, -607.3, -353.87); if (hi) steelDoor(g, f, 1.17, 2.18, G, 2.28, { leaf: RED, frame: FRAME, pane: 'slot' }); else { g.use(RED); slab(g, f, 1.2, G, 2.15, 2.25, 0, 0.05); } }
  { const f = F(-638.8, -361.15, -649.9, -361.15); if (hi) { panelDoor(g, f, 4.4, 7.3, G, 2.95, FRAME, L.panelGrey, { panes: 3 }); steelDoor(g, f, 7.87, 8.88, G, 2.28, { leaf: FRAME, hinge: 'r', pane: 'slot' }); } else { g.use(FRAME); slab(g, f, 4.4, G, 7.3, 2.95, 0, 0.05); slab(g, f, 7.9, G, 8.85, 2.25, 0, 0.05); } g.use(WHITE); slab(g, f, 0.7, G, 3.1, 2.95, 0, 0.05); if (hi) { g.use(FRAME); for (let v = 0.55; v < 2.9; v += 0.48) slab(g, f, 0.7, v, 3.1, v + 0.012, 0.05, 0.054, 'lr'); slab(g, f, 0.7, G, 3.1, G + 0.07, 0.05, 0.065); slab(g, f, 1.78, 0.98, 2.02, 1.03, 0.05, 0.09); g.use(L.panelGrey); for (const u of [0.6, 3.1]) slab(g, f, u, G, u + 0.1, 3.05, 0, 0.08, 'b'); slab(g, f, 0.7, 2.95, 3.1, 3.05, 0, 0.08, 'lr'); } g.use(FRAME); for (const u of [9.2, 9.35]) slab(g, f, u, G, u + 0.08, 7.2, 0, 0.08); }
  // red hydrants before two piers, a planter, the lamp over the open door, the one on the wing, the pole with its flags
  for (const i of [1, 3]) { const [x, , z] = hall.p(i * PITCH + 0.3, 0, 0.36); g.use(RED); g.cylinder([x, G, z], [x, G + 0.62, z], 0.12, 0.11, 10, false); g.cylinder([x, G, z], [x, G + 0.07, z], 0.18, 0.18, 10, 'top'); g.ellipsoid([x, G + 0.64, z], [0.14, 0.13, 0.14], 10, 6); g.cylinder([x - 0.2, G + 0.48, z], [x + 0.2, G + 0.48, z], 0.055, 0.055, 8); } { const [x, , z] = hall.p(2 * PITCH + 0.3, 0, 0.45); g.use(WHITE); g.lathe(x, z, [[0.12, G], [0.19, G + 0.1], [0.26, G + 0.42], [0.29, G + 0.46], [0.24, G + 0.44]], 14); g.use(GREEN); g.ellipsoid([x, G + 0.56, z], [0.24, 0.2, 0.24], 9, 6); }
  { const u = (wide(OPEN)[0] + wide(OPEN)[1]) / 2, p = hall.p(u, 5.31, 0.2); g.use(FRAME); slab(g, hall, u - 0.07, 5.22, u + 0.07, 5.4, 0, 0.1); g.box(p[0], p[1], p[2] + 0.1, 0.44, 0.12, 0.3); g.use(LAMP); g.box(p[0], p[1] - 0.066, p[2] + 0.1, 0.36, 0.014, 0.22); const w = F(-639.1, -326.5, -635.75, -326.5); g.use(FRAME); slab(g, w, 1.35, 5.1, 1.65, 5.7, 0, 0.2); g.use(LAMP); slab(g, w, 1.39, 5.14, 1.61, 5.4, 0.2, 0.212); }
  { const x = X(-639.5), z = Z(-325.7); g.use(L.alu); g.cylinder([x, G, z], [x, 10.1, z], 0.06, 0.04, 8, 'top'); g.ellipsoid([x, 10.15, z], [0.08, 0.08, 0.08], 8, 5); flag(g, [x, 8.35, z], [1, 0], 1.3, 'canada'); flag(g, [x, 6.7, z], [1, 0], 1.3, 'toronto'); }
  // the lintel shows where the open door has gone
  { const [a, b] = wide(OPEN); g.use(FRAME); slab(g, hall, a, HEAD - 0.12, b, HEAD, -IN - 0.05, -IN + 0.05, 'lr'); for (const u of [a + 0.03, b - 0.03]) slab(g, hall, u - 0.03, G, u + 0.03, HEAD, -IN - 0.05, -IN + 0.05, 'tb'); }
  // on the roofs: plant, vents, the gas pipe, the lattice mast
  const box = (x: number, z: number, y: number, a: number, h: number, c: number, m: number): void => { g.use(m).box(X(x), y + h / 2, Z(z), a, h, c, 'y'); }; for (const [x, z] of [[-613, -335], [-629.4, -335.4]] as const) { box(x, z, HALL - 0.2, 2.4, 1.5, 1.7, L.panelGrey); box(x + 1.9, z + 0.4, HALL - 0.2, 1.5, 0.8, 1.2, L.panelWhite); g.use(FRAME); for (const s of [-0.55, 0.55]) g.cylinder([X(x + s), HALL + 1.3, Z(z)], [X(x + s), HALL + 1.36, Z(z)], 0.42, 0.42, 14, 'top'); } box(-645, -350, ANNEX - 0.2, 2.6, 1.3, 1.8, L.panelWhite); g.use(L.panelGrey); for (const [x, z] of [[-648.4, -359.2], [-641.5, -359]] as const) g.cylinder([X(x), ANNEX - 0.3, Z(z)], [X(x), ANNEX + 0.4, Z(z)], 0.55, 0.55, 14, 'top');
  g.use(YELLOW); g.tube([A(-611.6, -334.2, HALL - 0.15), A(-631, -333.8, HALL - 0.15)], 0.045, 6); g.use(L.panelWhite); for (const [x, z, s] of [[-636, -350.6, 0.8], [-636.4, -348.4, 0.8], [-636, -346.4, 0.8], [-635.6, -344.6, 0.8], [-635, -340.6, 1.4]] as const) { g.cylinder([X(x), WING - 0.3, Z(z)], [X(x), WING + 0.35 * s, Z(z)], 0.1, 0.1, 8, false); g.ellipsoid([X(x), WING + 0.42 * s, Z(z)], [0.26 * s, 0.13 * s, 0.26 * s], 12, 6); }
  { g.use(L.alu); const c: V2 = [X(-637.6), Z(-343)], t = (k: number, y: number): V3 => [c[0] + Math.cos((k * Math.PI * 2) / 3) * 0.2, y, c[1] + Math.sin((k * Math.PI * 2) / 3) * 0.2]; for (let k = 0; k < 3; k++) { g.tube([t(k, WING - 0.3), t(k, WING + 6)], 0.022, 4); for (let i = 0; i < 12; i++) g.tube([t(k, WING + i / 2), t(k + 1, WING + (i + 1) / 2)], 0.01, 3); } }
  return clean(g);
}

/** An engine as a thing that stands still: wheels, doors and wipers do not move. */
function parked(lod: number): Geo { const s = fireengine(lod), g = new Geo(); for (let i = 0; i < s.idx.length; i += 3) { const v = [0, 1, 2].map((k) => { const j = s.idx[i + k]!; g.use(s.mat[j]!); return g.v([s.pos[j * 3]!, s.pos[j * 3 + 1]!, s.pos[j * 3 + 2]!], [s.nrm[j * 3]!, s.nrm[j * 3 + 1]!, s.nrm[j * 3 + 2]!], s.uv[j * 2]!, s.uv[j * 2 + 1]!); }); g.tri(v[0]!, v[1]!, v[2]!); } return g; }
/** Yellow lines on the road before the west half: keep clear. */
function lines(): Geo { const g = new Geo(); g.use(YELLOW); const p: V2[] = [[X(-637.5), Z(-310.2)], [X(-620), Z(-310.2)], [X(-620), Z(-307.2)], [X(-637.5), Z(-307.2)]], l = (a: V2, b: V2): void => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / d) * 0.07, nz = ((b[0] - a[0]) / d) * 0.07, y = 0.02; g.quad([a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz]); }; for (let i = 0; i < 4; i++) l(p[i]!, p[(i + 1) % 4]!); l(p[0]!, p[2]!); l(p[1]!, p[3]!); return g; }

const inside: [number, number][] = [[0, -337.2], [OPEN, -335.3], [4, -337.6]], bay = (i: number): number => WEST + PIER / 2 + (i + 0.5) * PITCH;
function make(): LandmarkBuild {
  const glass = new Geo(), geo = build(true, glass), far = build(false, null), lights: PropLight[] = [];
  for (const i of [0.5, 2.5, 4.5]) for (const z of [-335, -347]) lights.push({ pos: [X(bay(i)), 4.4, Z(z)], color: [1, 0.94, 0.84], intensity: 42, range: 12 });
  lights.push({ pos: hall.p(PIER + (OPEN + 0.42) * PITCH, 4.95, 0.5), color: [1, 0.86, 0.62], intensity: 46, range: 11, dir: [0, -0.95, 0.3], cone: 1.2 }, { pos: [X(-637.6), 5.2, Z(-326)], color: [1, 0.86, 0.62], intensity: 24, range: 10, dir: [0, -0.9, 0.42], cone: 1.2 });
  const solid = [W_WING, E_WING, REAR].map((r) => shift([...r], OX, OZ)), wall = (x0: number, z0: number, x1: number, z1: number): void => { solid.push(ringRect(x0, z0, x1, z1)); };
  for (let i = 0; i < 6; i++) { const [a, b] = wide(i); wall(WEST + a - PIER, FRONT - 0.75, WEST + a, FRONT); if (i !== OPEN) wall(WEST + a, FRONT - 0.55, WEST + b, FRONT - 0.35); } wall(EAST - PIER, FRONT - 0.75, EAST, FRONT); wall(-635.75, -335.5, WEST, -331.2); wall(EAST, -335.5, -604.1, -331.2); wall(-632.4, BACK, -607.3, BACK + 0.9); for (const [i, z] of inside) wall(bay(i) - 1.3, z - 4.8, bay(i) + 1.3, z + 4.75);
  return {
    geo, far, panes: glass, lights, solid, loose: [[-639.5, -325.7, 0.1], ...[1, 3].map((i) => [WEST + i * PITCH + 0.3, FRONT + 0.36, 0.2] as const), [WEST + 2 * PITCH + 0.3, FRONT + 0.45, 0.28]],
    buildings: [rec([WEST + 0.4, FRONT - 1.1, WEST + 0.4, FRONT - 0.3, EAST - 0.2, FRONT - 0.3, EAST - 0.2, FRONT - 1.1], 6.2, 8.3, FacadeStyle.GlassCurtain, { skin: PANES, floorH: 2.1, groundH: 2.1, bayW: 1.1, glass: [44, 50, 54], use: 1 })],
    pieces: [{ id: 'fs.engine', lods: [parked(0), parked(1), parked(2)], lodDist: [16, 48], maxDist: 150, at: inside.map(([i, z]) => [X(bay(i)), G + 0.016, Z(z), Math.PI] as const) }, { id: 'fs.lines', lods: [lines()], maxDist: 140, at: [[0, 0, 0, 0]] }],
  };
}

export const fire332: LandmarkDef = {
  id: 'fire-332', name: 'Fire Station 332', blurb: 'Concrete fire station with doors on both sides: the engines drive in from the yard and out onto Adelaide Street.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-639.6, -354.3, -600.4, -326), ringRect(-650.3, -361.6, -639.3, -344.2)], bare: [ringRect(-640.2, -331, -600.9, -311)], view: lookFrom(-616, -300, -620, -329), build: make,
};
