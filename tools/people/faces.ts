/**
 * Features of their own for people who share a head with others: bun tools/people/faces.ts [folder] [--only w26,p4]   (writes `face` into people.json; no other file changes, any number of times)
 *
 * The library has fewer heads than the city has people, and colours alone do not make another person of a face. So jaw, chin, cheeks, nose, brow, eyes and mouth move by one to four
 * millimetres, as they differ between ordinary people; the page does it while loading (`featured` in people-assets.ts), after everything else, so eyelids, glasses and caps are measured on the
 * face as it is then. The first of each head keeps it as it is in the library.
 */
import { loadPeople, type PersonModel } from '../../src/world/people-assets.ts';
import { markEyes } from '../../src/world/eyes.ts';
import { MORE, ROSTER } from './roster.ts';

/** Millimetres on a head of ordinary size. jaw: its corners outwards; chin: forwards and down (the whole lower face becomes longer); cheeks: the bones outwards; nose: width of the nostrils, tip forwards and up; bridge: forwards; brow: forwards and up; eyes: apart and up; mouth: wider, lips forwards. */
export interface Look { jaw?: number; chin?: [number, number]; cheeks?: number; nose?: [number, number, number]; bridge?: number; brow?: [number, number]; eyes?: [number, number]; mouth?: [number, number] }
/** Each unlike the others and unlike the head as it is; nothing here is larger than the difference between two siblings. */
export const LOOKS: Look[] = [
  { jaw: -3, chin: [0.5, 3.5], cheeks: 1, nose: [-1.3, 1, -1.5], bridge: 1, brow: [0.6, 1.4], eyes: [-0.7, 0.4], mouth: [-1.4, -0.4] },
  { jaw: 3.4, chin: [-0.6, -2.6], cheeks: 1.8, nose: [1.4, -1.2, 1.4], bridge: -1, brow: [-0.6, -1], eyes: [0.9, -0.3], mouth: [1.6, 0.7] },
  { jaw: 1.6, chin: [2, 2.4], cheeks: -2, nose: [0.4, 2, -0.4], bridge: 1.6, brow: [1.3, -1.2], eyes: [0.3, 0.8], mouth: [0.9, -0.7] },
  { jaw: -1.6, chin: [-1.4, -1.4], cheeks: 2.6, nose: [-0.6, -1.6, 1.8], bridge: -1.2, brow: [-0.8, 1.2], eyes: [0.8, 0.5], mouth: [-0.6, 1] },
];
/** Who shares a head, by the file it comes from; those made of other bodies stand under what they wear in people.json. */
const HEADS: [string, string][] = [['p1', 'b7'], ['p2', 'b8'], ['p3', 'b9'], ['p4', 'b10'], ['s1', 'b1'], ['s2', 'b2'], ['s3', 'b3'], ['e1', 'b4'], ['e2', 'b5'], ['e3', 'b6'], ['k1', 'b11'], ['k2', 'b12'], ['k3', 'b13']];

export interface Marks { half: number; eyeY: number; eyeZ: number; noseY: number; noseZ: number; chinY: number; mouthY: number; scale: number }
/** Where eyes, nose and chin are. */
export function marksOf(p: PersonModel): Marks | null {
  const l = p.lods[0]!, e = markEyes(l, new ArrayBuffer(l.vertexCount * 32)); if (!e) return null; const at = (v: number): [number, number, number] => [l.positions[v * 3]!, l.positions[v * 3 + 1]!, l.positions[v * 3 + 2]!], k = e.half / 0.0315, all = Array.from({ length: l.vertexCount }, (_, v) => at(v));
  let nose = [0, 0, 9]; for (const q of all) if (Math.abs(q[0]) < 0.012 && q[1] < e.y - 0.015 * k && q[1] > e.y - 0.06 * k && q[2] < nose[2]!) nose = q;
  let chinY = 9; for (const q of all) if (Math.abs(q[0]) < 0.014 && q[1] < nose[1]! - 0.03 * k && q[1] > nose[1]! - 0.09 * k && q[2] < nose[2]! + 0.034 * k && q[1] < chinY) chinY = q[1]; if (chinY > 5) chinY = nose[1]! - 0.062 * k;
  return { half: e.half, eyeY: e.y, eyeZ: e.z, noseY: nose[1]!, noseZ: nose[2]!, chinY, mouthY: nose[1]! - 0.45 * (nose[1]! - chinY), scale: Math.max(0.9, Math.min(1.1, k)) };
}
/** The look as moves of places on this face. */
export function movesOf(m: Marks, f: Look): number[][] {
  const mm = 1e-3 * m.scale, s = m.scale, z = m.noseZ, out: number[][] = [], add = (x: number, y: number, Z: number, r: number, dx = 0, dy = 0, dz = 0): void => { if (dx || dy || dz) out.push([x * s, y, Z, r * s, dx * mm, dy * mm, dz * mm].map((q) => Math.round(q * 1e5) / 1e5)); };
  if (f.jaw) add(0.052, m.mouthY - 0.004, z + 0.068 * s, 0.034, f.jaw); if (f.cheeks) add(0.055, m.eyeY - 0.024 * s, z + 0.046 * s, 0.024, f.cheeks);
  if (f.chin) { add(0, m.chinY + 0.006, z + 0.02 * s, 0.026, 0, 0, -f.chin[0]); add(0.026, m.chinY - 0.004, z + 0.04 * s, 0.042, 0, -f.chin[1] * 0.62); }
  if (f.nose) { add(0.0125, m.noseY - 0.003 * s, z + 0.016 * s, 0.0095, f.nose[0]); add(0, m.noseY, z + 0.002, 0.014, 0, f.nose[2], -f.nose[1]); } if (f.bridge) add(0, (m.noseY + m.eyeY) / 2 + 0.006 * s, z + 0.012 * s, 0.015, 0, 0, -f.bridge);
  if (f.brow) add(0.028, m.eyeY + 0.02 * s, m.eyeZ - 0.002, 0.016, 0, f.brow[1], -f.brow[0]); if (f.eyes) add(m.half / s, m.eyeY, m.eyeZ + 0.006, 0.021, f.eyes[0], f.eyes[1]); if (f.mouth) { add(0.023, m.mouthY, z + 0.02 * s, 0.014, f.mouth[0]); add(0, m.mouthY, z + 0.01 * s, 0.015, 0, 0, -f.mouth[1]); }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1]!.split(',') : null, dir = (args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only') ?? 'public/assets/people').replace(/\/?$/, '/'); const odd = args.find((a) => a.startsWith('--') && a !== '--only'); if (odd) throw new Error(`unknown option ${odd}`);
  globalThis.fetch = (async (u: string) => { const f = Bun.file(String(u)), ok = await f.exists(); return new Response(ok ? await f.arrayBuffer() : null, { status: ok ? 200 : 404 }); }) as unknown as typeof fetch;
  const file = `${dir}people.json`, list = (await Bun.file(file).json()) as { people: { id: string; face?: number[][] }[] }; for (const p of list.people) if (!only || only.includes(p.id)) delete p.face; await Bun.write(file, JSON.stringify(list)); // measured on the head as it is
  const A = await loadPeople(dir), from = new Map(HEADS), all = [...ROSTER, ...MORE], headOf = (id: string): string | undefined => { const r = all.find((q) => q.id === (from.get(id) ?? id)); return r && (r.head ?? r.avatar); }, seen = new Map<string, number>();
  for (const p of A.people) {
    const head = headOf(p.id); if (!head || p.tags.includes('child')) continue; const n = seen.get(head) ?? 0; seen.set(head, n + 1); if (!n || (only && !only.includes(p.id))) continue; const m = marksOf(p); if (!m) { console.log(p.id, head, 'no eyes found: stays as it is'); continue; }
    const first = [...head].reduce((t, c) => t + c.charCodeAt(0), 0), k = (first + n - 1) % LOOKS.length, look = LOOKS[k]!; list.people.find((q) => q.id === p.id)!.face = movesOf(m, look); console.log(p.id.padEnd(4), head.padEnd(20), `look ${k}`, Object.entries(m).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' '));
  }
  await Bun.write(file, JSON.stringify(list));
}
