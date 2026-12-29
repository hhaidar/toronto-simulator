/** GPU copy of the material registry (MatRec in inst.wgsl / hit.wgsl). */
import { materialTable, TEX_LAYERS, type Mat } from '../core/materials.ts';
import { hallIndex } from '../models/landmarks/halls.ts';
import { STONE, stoneIndex } from '../models/landmarks/stone.ts';
import { PIER, pierIndex } from './viaduct-lines.ts';

const lin = (c: number) => Math.pow(Math.max(0, c), 2.2);
const ATLAS = { signs: 1, leaves: 2, spray: 3 } as const;

/** Drawn two-sided with alpha test instead of plain opaque. */
export const isCutout = (m: Mat) => !!m.atlas || !!m.translucent;
/** Vehicle glass with people behind it: cabin.wgsl. */
export const isCabin = (m: Mat) => m.name === 'vehicle.cabin';
/** Carved stone from tools/landmarks/sculpt: its normals say in their fourth number how deep in a fold a place lies; dirt gathers there, and little light comes in. */
export const isCarved = (m: Mat) => m.name.startsWith('carved.');
/** The same where a door stands open. */
export const isDoorway = (m: Mat) => m.name === 'vehicle.doorway';
/** Glass of a landmark with a hall behind it: hall.wgsl. */
export const isHall = (m: Mat) => hallIndex(m.name) >= 0;

/** Rooms one walks about in: no rain gets there. */
export const isIndoors = (m: Mat) => m.name.startsWith('lm.cd.') || m.name.startsWith('cockpit.');
/** The same for halls whose lamps burn as brightly at night: the Great Hall of Union Station. */
export const isHallway = (m: Mat) => m.name.startsWith('lm.in.');

/** Number of materials the GPU knows. Anything defined later would read past the table. */
export let uploadedMats = Infinity;
/** The table has room for so many, 288 KB; the city with its subway and all landmarks takes about 4065. What does not fit leaves the streets without wires, bins and gardens (extras.ts), so keep some to spare. Models that a worker is still building when it goes to the GPU bring materials that nobody knows yet, and those are written into the same buffer later. */
export const MAT_ROWS = 6144;
export function buildMatTable(): ArrayBuffer {
  const t = materialTable(), b = new ArrayBuffer(Math.max(MAT_ROWS, t.length) * 48); uploadedMats = t.length; const f = new Float32Array(b), i = new Int32Array(b), u = new Uint32Array(b);
  t.forEach((m, k) => {
    const o = k * 12, e = m.emissive ?? [0, 0, 0], g = m.emissive ? (m.emit ?? 1) : 0;
    f.set([lin(m.color[0]), lin(m.color[1]), lin(m.color[2]), m.rough, lin(e[0]) * g, lin(e[1]) * g, lin(e[2]) * g, m.metal ?? 0], o);
    i[o + 8] = m.tex ? TEX_LAYERS.indexOf(m.tex) : -1; f[o + 9] = m.texSize ?? 0;
    u[o + 10] = (m.tint ? 1 : 0) | (m.glass ? 2 : 0) | (m.coat ? 4 : 0) | (m.translucent ? 8 : 0) | (m.noSnow ? 16 : 0) | (isIndoors(m) ? 32 : 0) | (isHallway(m) ? 64 : 0) | (isCarved(m) ? 128 : 0) | ((m.channel ?? 0) << 8) | ((m.atlas ? ATLAS[m.atlas] : 0) << 12) | (m.optic ? 0x4000 : 0) | (m.choice === 'rim' ? 0x8000 : m.choice ? 0x10000 : 0);
    f[o + 11] = isHall(m) ? -1 - hallIndex(m.name) : stoneIndex(m.name) >= 0 ? STONE - stoneIndex(m.name) : pierIndex(m.name) >= 0 ? PIER - pierIndex(m.name) : m.body ? -1 : m.plate ? -2 : (m.wind ?? 0);
  });
  return b;
}
