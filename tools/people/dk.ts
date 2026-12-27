/**
 * How DK looks (src/world/dk.ts): the body of g06 broader than he was and with legs that taper, and its picture painted over: black hoodie with a pocket, grey sweatpants whose ribbed cuffs lie on the shoes,
 * black and white sneakers of nobody's brand, brown hair faded at the sides and a short beard. An invented character. His colours are final: wear.json names no cloth to dye.
 *
 *   bun tools/people/dk.ts
 *
 * Reads the finished people, writes dk.webp and enters him in people.json and wear.json; may run again. He shares mesh and movements with g06.
 */
import sharp from 'sharp';
import { rim } from '../../src/world/dk.ts';
import { loadPeople, type PeopleManifest } from '../../src/world/people-assets.ts';

const dir = new URL('../../public/assets/people/', import.meta.url), S = 1024, FROM = 'g06', ID = 'dk', file = (n: string): string => new URL(n, dir).pathname;
const p = (await loadPeople(dir.href)).people.find((q) => q.id === FROM)!, { data } = await sharp(file(`${FROM}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
// where on the body every spot of the picture lies
const at = new Float32Array(S * S * 3).fill(NaN), /** also used by the throat: there two places share a spot, and skin comes first */ throat = new Uint8Array(S * S);
for (const l of p.lods) for (let t = 0; t < l.indexCount; t += 3) {
  const v = [0, 1, 2].map((k) => l.indices[t + k]!), [a, b, c] = v.map((i) => [l.uvs[i * 2]! * S, l.uvs[i * 2 + 1]! * S] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]], area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-6) continue;
  for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - 1)); y <= Math.min(S - 1, Math.max(a[1], b[1], c[1]) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - 1)); x <= Math.min(S - 1, Math.max(a[0], b[0], c[0]) + 1); x++) {
    const X = x + 0.5, Y = y + 0.5, u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / area, w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / area; if (u < -0.08 || w < -0.08 || u + w > 1.08) continue;
    if (v.every((i) => l.positions[i * 3 + 1]! > 1.5 && l.positions[i * 3 + 1]! < 1.6 && Math.abs(l.positions[i * 3]!) < 0.055)) throat[y * S + x] = 1; if (at[(y * S + x) * 3] === at[(y * S + x) * 3]) continue; for (let k = 0; k < 3; k++) at[(y * S + x) * 3 + k] = l.positions[v[0]! * 3 + k]! * (1 - u - w) + l.positions[v[1]! * 3 + k]! * u + l.positions[v[2]! * 3 + k]! * w;
  }
}
// the same for his own body, which is smoother in front: seams and pocket are drawn by this one
const own = new Float32Array(S * S * 3).fill(NaN), his = (await loadPeople(dir.href)).people.find((q) => q.id === ID)?.lods[0];
if (his) for (let t = 0; t < his.indexCount; t += 3) {
  const v = [0, 1, 2].map((k) => his.indices[t + k]!) as [number, number, number], [a, b, c] = v.map((i) => [his.uvs[i * 2]! * S, his.uvs[i * 2 + 1]! * S]) as [number[], number[], number[]], area = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (c[0]! - a[0]!) * (b[1]! - a[1]!); if (Math.abs(area) < 1e-6) continue;
  for (let y = Math.max(0, Math.floor(Math.min(a[1]!, b[1]!, c[1]!) - 1)); y <= Math.min(S - 1, Math.max(a[1]!, b[1]!, c[1]!) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0]!, b[0]!, c[0]!) - 1)); x <= Math.min(S - 1, Math.max(a[0]!, b[0]!, c[0]!) + 1); x++) {
    const X = x + 0.5, Y = y + 0.5, u = ((X - a[0]!) * (c[1]! - a[1]!) - (c[0]! - a[0]!) * (Y - a[1]!)) / area, w = ((b[0]! - a[0]!) * (Y - a[1]!) - (X - a[0]!) * (b[1]! - a[1]!)) / area; if (u < -0.2 || w < -0.2 || u + w > 1.2) continue; const o = (y * S + x) * 3, inside = u >= 0 && w >= 0 && u + w <= 1; if (!inside && own[o] === own[o]) continue; for (let k = 0; k < 3; k++) own[o + k] = his.positions[v[0] * 3 + k]! * (1 - u - w) + his.positions[v[1] * 3 + k]! * u + his.positions[v[2] * 3 + k]! * w;
  }
}
const soft = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); }, line = (d: number, w: number): number => 1 - soft(w * 0.5, w, Math.abs(d)), noise = (i: number): number => { const h = Math.sin(i * 12.9898) * 43758.5453; return h - Math.floor(h); };
// the sheet of colours says what is top, trousers and hair
const order = [...new Set((JSON.parse(await Bun.file(file('people.json')).text()) as PeopleManifest).people.filter((q) => q.id !== ID).flatMap((q) => q.image ?? []))].indexOf(`${FROM}.webp`), sheet = await sharp(file('wear.webp')).removeAlpha().extract({ left: (order % 8) * 256, top: Math.floor(order / 8) * 256, width: 256, height: 256 }).raw().toBuffer(), part = (i: number, k: number): boolean => sheet[((Math.floor(i / S) >> 2) * 256 + ((i % S) >> 2)) * 3 + k]! > 110;
const joint = (b: number): number[] => [0, 1, 2].map((k) => p.bind[(b + 1) * 7 + k]!), wrist = joint(20), elbow = joint(19), long = Math.hypot(...elbow.map((v, k) => v - wrist[k]!)), up = (x: number, y: number, z: number): number => [Math.abs(x), y, z].reduce((s, v, k) => s + (v - wrist[k]!) * (elbow[k]! - wrist[k]!), 0) / long;
/** Middle of the head, for the cap. */ const HAT = [0, 1.704, -0.015] as const;
const CLOTH = [20, 20, 20], GREY = [134, 136, 140], BROWN = [84, 59, 41], BEARD = [68, 48, 34], SKIN = [204, 158, 131], STUBBLE = [104, 76, 57], /** skin above, hoodie below; the collar in dk.ts hides the edge */ THROAT = 1.51, /** the cuffs are models of their own */ HEM = 0.12, RIB = 0.12;
/** Where the shoes are in the picture. */ const shoes = (i: number): boolean => { const u = i % S, v = Math.floor(i / S); return (u > 435 && u < 668 && v > 266 && v < 446) || (u > 618 && u < 834 && v > 775 && v < 928); };
/** Clouds between 0 and 1, and soft ridges across `q`, displaced by `w`. */ const cloud = (x: number, y: number, z: number): number => { const h = (a: number, b: number, c: number): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }, [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)], s = (t: number): number => t * t * (3 - 2 * t), [a, b, c] = [s(x - i), s(y - j), s(z - k)]; let r = 0; for (let n = 0; n < 8; n++) r += h(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2)) * (n & 1 ? a : 1 - a) * (n & 2 ? b : 1 - b) * (n & 4 ? c : 1 - c); return r; }, ridge = (q: number, w: number): number => (0.5 + 0.5 * Math.sin((q + w * 0.35) * Math.PI * 2)) ** 1.4;
const count = { top: 0, legs: 0, shoe: 0, hair: 0, beard: 0, cut: 0 }, set = (o: number, c: readonly number[], f: number, a = 1): void => { for (let k = 0; k < 3; k++) data[o + k] = Math.max(0, Math.min(255, data[o + k]! * (1 - a) + c[k]! * f * a)); };
for (let i = 0; i < S * S; i++) {
  const o = i * 4, [x, y, z] = [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!]; if (x !== x) continue; const lum = (data[o]! + data[o + 1]! + data[o + 2]!) / 3, side = Math.abs(x), fleshy = data[o]! > data[o + 2]! * 1.4, hands = side > 0.35 && (up(x, y, z) < -0.05 || (up(x, y, z) < -0.012 && fleshy)), knitted = !fleshy && lum > 70 && !part(i, 2);
  const round = Math.atan2(side, HAT[2] - z), nape = round > 2.05 && y > 1.535 && side < 0.12;
  if (y > 1.5 && side < 0.2 && (nape || y > THROAT + 0.03 * soft(0.048, 0.07, side))) {
    if (y - HAT[1] > rim(round) + 0.004 && (part(i, 2) || lum < 90 || nape)) { count.cut++; set(o, BROWN, 0.8); data[o + 3] = 0; continue; } // the cap is there, and he has too much hair for it
    const warm = data[o]! - data[o + 2]!; if (y < 1.57 && (knitted || part(i, 0) || (lum < 60 && !part(i, 2)))) { set(o, SKIN, nape ? 0.8 : 0.92); continue; } if ((part(i, 2) && lum < 135) || (nape && y > 1.6)) { count.hair++; const fade = soft(1.612, 1.69, y); set(o, BROWN, 0.5 + Math.min(110, lum) / 130); set(o, STUBBLE, 0.8 + 0.3 * noise(i), 0.6 * (1 - fade)); continue; }
    // beard: below a line from the corner of the mouth up to the ear, above the throat; it thins out on the way up to the sideburns
    const cheek = 1.592 + Math.max(0, z + 0.115) * 0.66 + 0.005 * Math.sin(z * 210), burn = z > -0.062 && z < -0.012 ? 1.7 : cheek, low = 1.527 + (z + 0.12) * 0.3, mouth = z < -0.1 ? 1 - soft(0.75, 1.1, Math.hypot(side / 0.0245, (y - 1.5905) / 0.0072)) : 0; let d = soft(low, low + 0.016, y) * (1 - soft(burn - 0.022, burn + 0.012, y)) * (1 - soft(-0.02, -0.008, z));
    d = Math.max(d, z < -0.1 ? (1 - soft(0.03, 0.047, side)) * soft(1.575, 1.585, y) * (1 - soft(1.61, 1.619, y + side * 0.22)) * (1 - 0.35 * (1 - soft(0.002, 0.008, side))) : 0) * (1 - 0.75 * soft(1.6, 1.69, y)); d *= 1 - mouth; if (d > 0.02 && y < 1.71 && warm > 0) { count.beard++; const hairs = 0.55 * noise(Math.floor(i / S) * 3 + ((i % S) >> 2)) + 0.45 * noise(i); set(o, BEARD, 0.72 + 0.55 * hairs, Math.min(0.94, d * (0.8 + 0.3 * noise(i + 7)))); } if (mouth > 0) { const part = Math.exp(-(((y - 1.5935 + 0.0012 * Math.cos(side * 190)) / 0.0011) ** 2)), below = soft(1.5865, 1.5905, y); set(o, [136, 88, 74], (0.62 + lum / 700 + 0.05 * noise(i)) * (1 - 0.6 * part) * (0.86 + 0.14 * below), 0.92 * mouth); }
  } else if (!hands && y > 0.82 && ((y > 1.4 && side < 0.2) || part(i, 0) || (side > 0.35 && up(x, y, z) < 0.1) || (y > 0.9 && y < 1.5 && side < 0.34 && !part(i, 1) && !(fleshy && lum > 90 && y > 1.4)) || (knitted && y > 1.02))) {
    // black fleece: soft folds where a hoodie has them (above the hem, from the armpits, round the elbows), the nap of the cloth, ribs at cuffs and hem, a pocket in front
    count.top++; const arm = side > 0.235 && up(x, y, z) < long * 2.1, along = up(x, y, z), warp = (cloud(x * 9, y * 7, z * 9) - 0.5) * 0.09, fold = arm ? ridge(along * 9 + warp * 8, cloud(x * 14, y * 14, z * 14 + 5) * 3 + Math.atan2(z, side) * 2) * (0.04 + 0.22 * Math.exp(-(((along - long) / 0.06) ** 2)) + 0.2 * Math.exp(-(((along - 0.085) / 0.04) ** 2))) : ridge(y * 8 + warp * 8 + side * (y > 1.2 ? -7 : 3.5), cloud(x * 6 + 3, y * 9, z * 6) * 3) * 0.35 * (1 - soft(0.955, 1.01, y)), rib = (arm && along < 0.055) || y < 0.945;
    let f = 1 + fold * (rib ? 0.1 : 0.4) + (cloud(x * 4, y * 4, z * 4) - 0.5) * (arm ? 0.1 : 0.03) + (noise(i) - 0.5) * 0.2; if (rib) f *= 0.86 + 0.26 * Math.sin((arm ? z + y : Math.atan2(z, x) * 0.16) * 900);
    const X = own[i * 3]! === own[i * 3]! ? Math.abs(own[i * 3]!) : side, H = own[i * 3 + 1]! === own[i * 3 + 1]! ? own[i * 3 + 1]! : y;
    if (z < 0 && side < 0.2 && !arm) { const slope = 0.095 + (1.115 - H) * 0.42, inside = H > 0.965 && H < 1.115; f *= 1 - 0.4 * Math.max(X < 0.095 ? line(H - 1.115, 0.005) : 0, inside ? line(X - slope, 0.006) : 0); } f *= 1 - 0.45 * line(y - 0.947, 0.006) * (arm ? 0 : 1); set(o, CLOTH, Math.max(0.35, f));
  } else if (y < 1.02 && side < 0.3 && !hands) {
    const cloth = !shoes(i); if (!cloth) { count.shoe++; set(o, [26, 26, 26], 0.9); data[o + 3] = 0; continue; } /* he wears running shoes, models of their own (dk.ts) */ if (cloth && y < HEM) { count.cut++; set(o, GREY, 0.8); data[o + 3] = 0; continue; } // the trousers end above the shoe
    { count.legs++; set(o, GREY, (y < RIB ? 0.96 + 0.08 * Math.sin(Math.atan2(z, side - 0.115) * 46) - 0.22 * line(y - RIB, 0.005) - 0.2 * (1 - soft(HEM, HEM + 0.007, y)) : 0.78 + Math.min(0.42, lum / 160)) * (0.96 + 0.08 * noise(i))); }
  }
}
for (let i = 0; i < S * S; i++) if (throat[i] && Math.max(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!) < 36) { set(i * 4, SKIN, 0.86 + 0.06 * noise(i)); data[i * 4 + 3] = 255; }
// colours run a little over the edges of every piece, or the old sweater would shine through at the seams
const known = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) known[i] = at[i * 3] === at[i * 3] ? 1 : 0;
for (let pass = 0; pass < 8; pass++) { const add: number[] = []; for (let i = S; i < S * S - S; i++) if (!known[i]) for (const n of [i - 1, i + 1, i - S, i + S]) if (known[n]) { for (let k = 0; k < 3; k++) data[i * 4 + k] = data[n * 4 + k]!; add.push(i); break; } for (const i of add) known[i] = 1; }
await sharp(data, { raw: { width: S, height: S, channels: 4 } }).webp({ quality: 90, alphaQuality: 100, exact: true, smartSubsample: true } as object).toFile(file(`${ID}.webp`));

const m = JSON.parse(await Bun.file(file('people.json')).text()) as PeopleManifest & { tiles?: number[] }, worn = JSON.parse(await Bun.file(file('wear.json')).text()) as Record<string, unknown>, src = m.people.find((q) => q.id === FROM)! as unknown as Record<string, unknown>;
m.people = m.people.filter((q) => q.id !== ID); delete m.tiles; const by = new Map(m.people.map((q) => [q.id, q])), images = [...new Set(m.people.map((q) => q.image ?? by.get(q.like!)!.image))];
m.people.push({ id: ID, height: src.height, tags: ['male', 'adult', 'casual', 'cameo'], like: FROM, moves: src.moves, times: 1, image: `${ID}.webp`, figure: { hips: [0.01, 0.012, 0.014], belly: [0.015, 0.012, 0.014], chest: [0.056, 0.052, 0.04], shoulders: [0.03, 0.044, 0.032], neck: [0.011, 0.017, 0.013], thigh: [0.014, 0.016, 0.014, 0.002], calf: [-0.012, -0.009, -0.014, -0.007], hem: 2.7, cuff: [-0.02, -0.021, -0.022, -0.017], arm: [1.44, 1.24], finer: true }, grips: { helmet: [...HAT, 0, 0, 0, 1] } } as never);
m.tiles = [...images.map((_, i) => i), images.indexOf(`${FROM}.webp`)]; worn[`${ID}.webp`] = { ...(worn[`${FROM}.webp`] as object), top: { kind: 'none', mean: [0, 0, 0] }, legs: { kind: 'none', mean: [0, 0, 0] }, hair: null };
await Bun.write(file('people.json'), JSON.stringify(m)); await Bun.write(file('wear.json'), JSON.stringify(worn)); console.log({ ...count, order, images: images.length, tiles: m.tiles.length });
