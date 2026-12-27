/**
 * Pictures and measures of the small human things (src/world/limbs.ts), without a graphics chip.
 *   bun tools/people/gestures.ts <out.png> [--kind 1,4] [--who f01,m03 | all] [--clip idle_1] [--at 0.2,0.5,0.8] [--view front|side|face|back] [--left] [--size 300]
 *       one row per person and kind, one picture per moment (shares of the whole movement)
 *       with --ask 1,2,3,4,5 instead of --kind: what others can ask for (src/world/asks.ts), --to 3,1.5,-6: the point they look at, --at: seconds
 *   bun tools/people/gestures.ts --measure [--clip idle_1,walk_relaxed,sit]   how near the hand comes to where it should be, and how deep it gets into the head, for everybody
 */
import sharp from 'sharp';
import { join } from 'node:path';
import { type PeopleAssets, type PersonModel, peopleOf, poseAt, readManifest, readParts } from '../../src/world/people-assets.ts';
import { type Eyes, markEyes } from '../../src/world/eyes.ts';
import { Limbs } from '../../src/world/limbs.ts';
import { ASK, type Asked } from '../../src/world/asks.ts';
import { type Act, HABIT, HABIT_NAMES, LONG } from '../../src/sim/habits.ts';
import { rasterise } from './raster.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? undefined : process.argv[i + 1]; }, has = (k: string): boolean => process.argv.includes(`--${k}`);
const dir = join(import.meta.dir, '../../public/assets/people/'), web = globalThis.fetch; globalThis.fetch = ((u: string) => (u.startsWith('/') ? Promise.resolve(new Response(Bun.file(u))) : web(u))) as typeof fetch;
const place = { dir, at: (p: string) => p }, man = await readManifest(place), A: PeopleAssets = peopleOf(man, await readParts(man, place), place), B = A.bones;
const eyes = new Map<PersonModel, Eyes>(), marks = new Map<PersonModel, ArrayBuffer>(); for (const p of A.people) { const l = p.lods[0]!, buf = new ArrayBuffer(l.vertexCount * 32), e = markEyes(l, buf); if (e) { eyes.set(p, e); marks.set(p, buf); } else console.log('no eyes found:', p.id); }
let who = A.people[0]!, frameNo = 0; const act = (kind: number, side: 0 | 1, t: number): Act => ({ on: true, id: 1, slot: 0, kind, t, long: LONG[kind]!, side, seed: 0.7, w: 1, told: 0, quit: false });
const limbs = new Limbs(A, { person: () => who, pose: (_s, b, out) => poseAt(who.motion, frameNo * B + b, out), placed: new Float32Array(16) }, eyes);

/** Somebody who has been asked for a while. */ const asked = (kind: number, t: number, e: Eyes): Asked => { const [x, y, z] = (arg('to') ?? '1.5,2.2,-6').split(',').map(Number) as [number, number, number]; return { on: true, again: true, id: 1, slot: 0, kind: kind as Asked['kind'], want: kind as Asked['kind'], at: [x, y, z], beat: undefined, knee: 0, t, seed: 0.3, arms: 1, head: 1, yaw: Math.max(-1.15, Math.min(1.15, Math.atan2(-x, -(z - e.z)))), pitch: Math.max(-0.75, Math.min(0.6, Math.atan2(y - e.y, Math.hypot(x, z - e.z)))), fresh: false }; };
function skin(p: PersonModel, a: Act | Asked | null, clip: string, sec: number): { pos: Float32Array; lids: number } {
  who = p; const c = A.clips.findIndex((q) => q.name === clip), C = A.clips[c]!; frameNo = p.clipOffset[c]! + (Math.floor(sec * C.fps) % C.frames); const P = new Float32Array(B * 12); for (let b = 0; b < B; b++) poseAt(p.motion, frameNo * B + b, P, b * 12);
  let lids = 0; if (a) { const D = new Float32Array(B * 12), b = limbs.body(p)!; if ('want' in a) limbs.asked(a, b, D, 0); else limbs.bend(a, b, D, 0); lids = limbs.shape.lids; const M = P.slice(); for (let i = 0; i < B; i++) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) P[i * 12 + r * 4 + k] = D[i * 12 + r * 4]! * M[i * 12 + k]! + D[i * 12 + r * 4 + 1]! * M[i * 12 + 4 + k]! + D[i * 12 + r * 4 + 2]! * M[i * 12 + 8 + k]! + (k === 3 ? D[i * 12 + r * 4 + 3]! : 0); }
  const l = p.lods[0]!, pos = new Float32Array(l.vertexCount * 3); for (let v = 0; v < l.vertexCount; v++) for (let k = 0; k < 4; k++) { const w = l.weights[v * 4 + k]! / 255; if (!w) continue; const m = l.joints[v * 4 + k]! * 12, x = l.positions[v * 3]!, y = l.positions[v * 3 + 1]!, z = l.positions[v * 3 + 2]!; for (let r = 0; r < 3; r++) pos[v * 3 + r]! += w * (P[m + r * 4]! * x + P[m + r * 4 + 1]! * y + P[m + r * 4 + 2]! * z + P[m + r * 4 + 3]!); }
  return { pos, lids };
}
const people = (): PersonModel[] => { const w = arg('who'); return w === 'all' ? A.people : (w ?? 'f01,m03').split(',').map((id) => A.people.find((p) => p.id === id)!); };

const rings = new Map<PersonModel, number[][]>();
if (has('measure')) {
  const clips = (arg('clip') ?? 'idle_1,walk_relaxed,talk_1').split(','), kinds = arg('kind')?.split(',').map(Number) ?? [1, 2, 3, 4, 5, 6, 7, 13, 14]; let bad = 0;
  for (const kind of kinds) {
    const gaps: number[] = [], deep: number[] = [], self: string[] = [];
    for (const p of A.people) for (const clip of clips) for (const side of [1, 0] as const) {
      const l = p.lods[0]! , hands = new Set(Array.from({ length: 7 }, (_, i) => (side ? 20 : 10) + i)), arm = new Set([...hands, side ? 19 : 9, side ? 18 : 8]), H: number[] = [], F: number[] = []; for (let v = 0; v < l.vertexCount; v++) { const j = l.joints[v * 4]!; if ((kind === HABIT.CoughArm || kind === HABIT.Sneeze ? arm : hands).has(j)) H.push(v); else if ((j === 5 || j === 6 || j === 4) && l.weights[v * 4]! > 200) { const n = normalAt(p, l.positions, v), e = eyes.get(p)!; if (n[0] * l.positions[v * 3]! + n[1] * (l.positions[v * 3 + 1]! - e.y) * 0.5 + n[2] * (l.positions[v * 3 + 2]! - e.z - 0.09) > 0.035) F.push(v); } } // not the inside of the mouth, nor the underside of hair
      let worst = 0, near = 9, when = 0; for (let t = 0.1; t < LONG[kind]!; t += LONG[kind]! / 22) {
        const { pos } = skin(p, act(kind, side, t), clip, t), skinWay = new Map<number, [number, number, number]>(); const hx = (F.reduce((q, v) => q + pos[v * 3]!, 0) / F.length), hy = (F.reduce((q, v) => q + pos[v * 3 + 1]!, 0) / F.length), hz = (F.reduce((q, v) => q + pos[v * 3 + 2]!, 0) / F.length); for (const h of H) { if ((pos[h * 3]! - hx) ** 2 + (pos[h * 3 + 1]! - hy) ** 2 + (pos[h * 3 + 2]! - hz) ** 2 > 0.04) continue; let d = 9, f = 0; for (const v of F) { const q = (pos[h * 3]! - pos[v * 3]!) ** 2 + (pos[h * 3 + 1]! - pos[v * 3 + 1]!) ** 2 + (pos[h * 3 + 2]! - pos[v * 3 + 2]!) ** 2; if (q < d) { d = q; f = v; } } d = Math.sqrt(d); near = Math.min(near, d); if (d > 0.045) continue;
          // inside: against the way the skin of the head faces there, turned with the head
          const n = skinWay.get(f) ?? normalAt(p, pos, f), s = (pos[h * 3]! - pos[f * 3]!) * n[0] + (pos[h * 3 + 1]! - pos[f * 3 + 1]!) * n[1] + (pos[h * 3 + 2]! - pos[f * 3 + 2]!) * n[2]; if (-s > worst && -s > d * 0.6) { worst = -s; when = t; } skinWay.set(f, n); } }
      gaps.push(near); deep.push(worst); if (worst > 0.012 || near > 0.02) { bad++; self.push(`${p.id}/${clip}/${side ? 'r' : 'l'} gap ${(near * 1000).toFixed(0)} depth ${(worst * 1000).toFixed(0)} at ${when.toFixed(1)}`); }
    }
    const mean = (a: number[]): string => ((a.reduce((s, x) => s + x, 0) / a.length) * 1000).toFixed(1), most = (a: number[]): string => (Math.max(...a) * 1000).toFixed(1); console.log(`${HABIT_NAMES[kind]!.padEnd(22)} nearest ${mean(gaps)} mm (at most ${most(gaps)}), into the head ${mean(deep)} mm (at most ${most(deep)})${self.length ? `; look at ${self.length}: ${self.slice(0, 6).join(', ')}` : ''}`);
  }
  process.exit(bad ? 1 : 0);
}
function normalAt(p: PersonModel, pos: Float32Array, v: number): [number, number, number] { // of the skin around a vertex, from the triangles as they stand now
  let ring = rings.get(p); if (!ring) { const l = p.lods[0]!; rings.set(p, (ring = Array.from({ length: l.vertexCount }, () => []))); for (let i = 0; i < l.indexCount; i += 3) for (let k = 0; k < 3; k++) ring[l.indices[i + k]!]!.push(i); }
  const l = p.lods[0]!, n: [number, number, number] = [0, 0, 0]; for (const i of ring[v]!) { const [a, b, c] = [l.indices[i]! * 3, l.indices[i + 1]! * 3, l.indices[i + 2]! * 3], u = [0, 1, 2].map((k) => pos[b + k]! - pos[a + k]!), w = [0, 1, 2].map((k) => pos[c + k]! - pos[a + k]!); n[0] += u[1]! * w[2]! - u[2]! * w[1]!; n[1] += u[2]! * w[0]! - u[0]! * w[2]!; n[2] += u[0]! * w[1]! - u[1]! * w[0]!; } const s = Math.hypot(...n) || 1; return [n[0] / s, n[1] / s, n[2] / s];
}

const W = Number(arg('size') ?? 300), H = Math.round(W * (arg('view') === 'eyes' ? 0.42 : 1.15)), asks = arg('ask')?.split(',').map(Number), kinds = asks ?? (arg('kind') ?? '1').split(',').map(Number), ats = (arg('at') ?? '0.15,0.3,0.5,0.7,0.9').split(',').map(Number), clipOf = (kind: number): string => arg('clip') ?? (asks && (kind === ASK.PhoneUp || kind === ASK.Selfie) ? 'phone_text' : 'idle_1'), view = arg('view') ?? 'front', tiles: { input: Buffer; left: number; top: number }[] = [], pics = new Map<string, { data: Buffer; w: number }>();
const yaw = { eyes: 0, front: 0.45, side: 1.35, face: 0, back: 2.7, left: -0.45 }[view] ?? Number(view); let row = 0;
for (const p of people()) {
  const url = A.colorUrls[p.layer]!; if (!pics.has(url)) { const { data, info } = await sharp(url).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); pics.set(url, { data, w: info.width }); } const tex = pics.get(url)!;
  for (const kind of kinds) { ats.forEach((at, col) => {
    const clip = clipOf(kind), l = p.lods[0]!, a = asks ? asked(kind, at, eyes.get(p)!) : kind ? act(kind, has('left') ? 0 : 1, at * LONG[kind]!) : null, { pos, lids } = skin(p, a, clip, asks ? at : at * (LONG[kind] || 1)), shut = kind ? lids : at, U = new Uint8Array(marks.get(p)!), I = new Int8Array(marks.get(p)!), c = Math.cos(yaw), s = Math.sin(yaw), e = eyes.get(p)!;
    const right = [-c, 0, -s], up = [0, 1, 0], look = [-s, 0, c], sit = clip.startsWith('sit') ? 0.42 : 0, mid = view === 'eyes' ? [0, e.y, 0] : view === 'face' ? [0, e.y - 0.02, 0] : [0, e.y - 0.17 - sit, -0.05], half = view === 'eyes' ? 0.055 : view === 'face' ? 0.12 : p.height * Number(arg('half') ?? 0.2), ppm = W / 2 / half;
    const texel = (t: number, b0: number, b1: number): number => { const b2 = 1 - b0 - b1, i = l.indices[t * 3]!, j = l.indices[t * 3 + 1]!, k = l.indices[t * 3 + 2]!; let u = l.uvs[i * 2]! * b0 + l.uvs[j * 2]! * b1 + l.uvs[k * 2]! * b2, v = l.uvs[i * 2 + 1]! * b0 + l.uvs[j * 2 + 1]! * b1 + l.uvs[k * 2 + 1]! * b2; const m = (I[i * 32 + 15]! * b0 + I[j * 32 + 15]! * b1 + I[k * 32 + 15]! * b2) / 127, edge = 0.8 - 0.51 * shut; if (m > 0 && shut > 0.02 && (m > edge || m < 0.12 + 0.15 * shut)) { u = (U[i * 32 + 25]! | ((U[i * 32 + 26]! & 15) << 8)) / 4095; v = ((U[i * 32 + 26]! >> 4) | (U[i * 32 + 27]! << 4)) / 4095; } return ((Math.min(tex.w - 1, Math.floor((v - Math.floor(v)) * tex.w)) * tex.w + Math.min(tex.w - 1, Math.floor((u - Math.floor(u)) * tex.w))) * 4); };
    const r = rasterise(pos, l.indices, right, up, look, mid, ppm, W, H, (t, b0, b1) => tex.data[texel(t, b0, b1) + 3]! > 127), px = Buffer.alloc(W * H * 3, 120), L = [0.35 * c + 0.4 * s, 0.6, -0.72 * c];
    for (let o = 0; o < W * H; o++) { const t = r.tri[o]!; if (t < 0) continue; const i = l.indices[t * 3]! * 3, j = l.indices[t * 3 + 1]! * 3, k = l.indices[t * 3 + 2]! * 3, ux = pos[j]! - pos[i]!, uy = pos[j + 1]! - pos[i + 1]!, uz = pos[j + 2]! - pos[i + 2]!, vx = pos[k]! - pos[i]!, vy = pos[k + 1]! - pos[i + 1]!, vz = pos[k + 2]! - pos[i + 2]!; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const n = Math.hypot(nx, ny, nz) || 1; if (nx * look[0]! + nz * look[2]! > 0) { nx = -nx; ny = -ny; nz = -nz; } const shade = 0.55 + 0.75 * Math.max(0, (nx * L[0]! + ny * L[1]! + nz * L[2]!) / n), q = texel(t, r.b0[o]!, r.b1[o]!); for (let k2 = 0; k2 < 3; k2++) px[o * 3 + k2] = Math.min(255, tex.data[q + k2]! * shade); }
    tiles.push({ input: px, left: col * W, top: row * H });
  }); row++; }
}
await sharp({ create: { width: W * ats.length, height: H * row, channels: 3, background: '#777' } }).composite(tiles.map((t) => ({ ...t, raw: { width: W, height: H, channels: 3 as const } }))).png().toFile(process.argv[2]!); console.log(`${row} rows, ${ats.length} moments: ${process.argv[2]}`);
