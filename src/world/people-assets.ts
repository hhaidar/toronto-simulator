/**
 * Pedestrian assets: skinned meshes, colour images and pre-baked skinning matrices (see docs/CONTRACTS.md, "people").
 *
 * Files live in public/assets/people: `people.json` (manifest), `<id>.bin` (mesh + motion) and `<id>.webp` (colour,
 * alpha = hair cut-out). Motion is stored as local bone rotations; the turn and shift of every bone that the GPU wants is worked out here.
 *
 * Using the data
 *   frame    clips hold one full loop without repeating frame 0: phase p in 0..1 is frame p * frames, wrapping with modulo.
 *            Blending the matrices of two neighbouring frames linearly is fine, also in the slow clips that are stored at 15 fps.
 *   stride   walking clips: phase = (metres walked / stride) mod 1. The planted foot is then still on the ground. If an
 *            instance is drawn at scale s, use stride * s.
 *   skinning p' = Σ wᵢ · Mᵢ · (p, 1). Matrices are rigid, so normals use the same upper 3x3.
 *   drawing  one-sided, normal back-face culling: hair cards carry their own back faces, so do collars and hems.
 *            Discard where alpha < 0.5. Load images with premultiplyAlpha 'none': colour is valid under transparent texels.
 *   facing   -Z, feet on y = 0, metres. In `sit`, `sit_table` and `sit_talk` the hips are over the origin and the seat is
 *            SEAT_HEIGHT above the ground.
 *   lods     0 up close, 1 from about 10 m, 2 from about 30 m (a front and a back picture on a simple body).
 *   phone    is part of the mesh and only appears in clips that use one (it collapses to nothing elsewhere).
 *   props    see socketGrip(). In umbrella_idle and umbrella_walk the right fist holds a shaft along the grip's +Y; the canopy
 *            belongs about 0.47 * height above the grip. Bags hang straight down from the grip's position in any other clip.
 *            `glass` is the grip for `drink`: +Y runs up the glass, whose rim may be 7 cm higher and 3.3 cm from the axis. `helmet`
 *            places src/models/props/helmet.ts; people whose hair or hat would show through have no such grip.
 *   clips    besides the ones the contract asks for there are umbrella_idle, umbrella_walk and phone_walk. Look clips up by name.
 *            Measures of what belongs to a clip, from the origin and the ground, in front = towards -Z:
 *              lean          a wall 0.30 m behind; the feet reach 0.27 m in front
 *              sit_table     a table top at 0.74 m that begins 0.22 m in front, its underside not below 0.70 m; the toes reach 0.64 m
 *              sit_high      a stool with its seat at 0.75 m and a foot ring at 0.30 m, 0.22 m in radius; a bar top at 1.05 m that
 *                            begins 0.22 m in front, for the right forearm. The knees reach 0.48 m: the front of the bar stands back
 *              work_counter  a counter at 1.05 m that begins 0.22 m in front; the toes reach 0.27 m
 *              smoke         nothing; the right hand is at the lips from 28 to 50 % of the loop
 *              dance_1 to 3  120 beats per minute, 8 beats per loop: the hips are lowest on frames 0, 30, 60 and 90. The arms reach
 *                            0.55 m around the origin in dance_1 and up to 0.74 m in the others
 *              ride          the bicycle of src/models/vehicles/cyclist.ts at the same origin and scale; one loop is one turn of the
 *                            cranks, so rider and bicycle share the distance, without an offset per person
 *              ride_stop     the same bicycle, one foot on the ground, cranks as at the start of `ride`
 *   tags     male/female, adult/child, older, business/casual, winter (dressed for the cold), jacket, hoodie, sport, hijab,
 *            glasses, beanie, cap, party (dressed for a night out), worker (hard hat and vest), staff with one of chef, medical,
 *            security. Staff stands where a venue puts it and has weight 0 among the passers-by, `worker` a small one.
 *            heavy, slim, tall, short, curvy: another figure of somebody else in the list, with the same `name` and the same
 *            picture; they also carry `rare`, which asks for a small weight, so that an unusual figure stays unusual.
 *   sharing  people of one sex have one skeleton up to scale, so many of them move like somebody else (`moves`): one `motion` for all
 *            of these, in memory too. Whoever is another figure without movements of their own (`like` and `moves`) has no file at all.
 */
import { ask } from '../shared/ask.ts';
import { LEAN } from '../shared/device.ts';
import { bend, type Figure, type Joints } from './figures.ts';
import { finer, relax, supple } from './finer.ts';
import { DENSE, openPerson, type Moves } from './people-pack.ts';

export interface PeopleLod { vertexCount: number; indexCount: number; positions: Float32Array; normals: Float32Array; uvs: Float32Array; joints: Uint8Array /*4*/; weights: Uint8Array /*4, sum 255*/; indices: Uint32Array }
export interface PeopleClip { name: string; frames: number; fps: number; loop: boolean; /** metres travelled per loop, 0 if in place */ stride: number }
export interface PersonModel {
  id: string; name: string; height: number; lods: PeopleLod[]; /** layer in the texture arrays */ layer: number;
  /** Size of the finest shape while it is still on its way. Until then the next one stands in its place, as the same object: what is measured on `lods[0]` has to be kept with that object. */ late?: { vertices: number; indices: number };
  /** clip c, frame f, bone b → 8 numbers at ((clipOffset[c] + f) * bones + b) * 8: turn as a quaternion (x, y, z, w; 32767 = 1), shift (x, y, z; 32767 = MOTION_REACH metres), bind-inverse
   *  included in both, then 32767, or 0 for what is folded away. `poseAt` makes a matrix of them, on the GPU `boneAt` in bones.wgsl. Blend the matrices, never these. */ motion: Int16Array;
  /** All of it as 12 floats per bone (3x4 row-major skinning matrix), three times as large and made on first use: for tools. */ readonly matrices: Float32Array;
  /** Where every joint is in the pose the mesh was made in: per node (bone + 1) xyz and orientation xyzw. */ readonly bind: readonly number[];
  clipOffset: number[]; tags: string[]; /* 'male','female','child','business','casual','winter',… */
}
export interface PeopleAssets {
  bones: number; clips: PeopleClip[]; people: PersonModel[]; /** one image per layer, square, same size */ colorUrls: string[]; /** what each is called in people.json and wear.json: a finished build puts a mark into the address */ pictures: string[]; textureSize: number; /** see PeopleManifest */ tiles?: number[];
  /** bone index of right hand / head, to attach umbrella, phone, bag */ sockets: Record<string, number>;
  /** colours of clothes, hair and skin, and who may appear where: world/looks-gpu.ts */ wardrobe?: import('./looks-gpu.ts').Wardrobe;
}

/** The folder of the people in the app. */
export const PEOPLE = '/assets/people/';
/** Height of the seat people sit on in the clips `sit`, `sit_table` and `sit_talk`, metres. */
export const SEAT_HEIGHT = 0.45;

/** people.json */
export interface PeopleManifest {
  version: number; /** palette bones */ boneNames: string[];
  /** Motion nodes: node 0 is the unskinned root, node b + 1 is palette bone b. Parent per node, -1 for the root. */ parents: number[];
  clips: (PeopleClip & { /** the built-in phone is visible */ phone?: boolean })[];
  /** palette bone that carries the phone, -1 if none */ phoneBone: number;
  sockets: Record<string, number>; textureSize: number;
  people: PersonRecord[]; /** Where the pictures stand among those of the whole list, if this is only a part of it. */ tiles?: number[];
}
export interface PersonRecord {
  id: string; name: string; height: number; tags: string[]; bin: string; image: string;
  lods: { vertices: number; indices: number; min: number[]; max: number[] }[];
  /** per node: bind position xyz + orientation xyzw in model space */ bind: number[];
  /** quantisation range of the root translation */ rootMin: number[]; rootMax: number[];
  /** Attachment frames in bind space per socket: position xyz + orientation xyzw (prop -Z forward, +Y up). */ grips: Record<string, number[]>;
  /** Moves like that one, who has the same skeleton: bind, rootMin, rootMax and the grips of the hands are theirs and stand only there; the file holds no motion. */ moves?: string;
  /** Is that one with another figure, bent while loading and then so many times as large: bin, image, name and lods stand only there (an image of their own only for whoever wears something else). */ like?: string; figure?: Figure; times?: number;
  /** Where in the picture the cloth of a dastar lies, pixels: x0, y0, x1, y1; for tools/people/wear.ts. */ cloth?: number[];
  /** What a figure would push through the clothes above it: per level of detail corner, millimetres inwards, corner, … Made by tools/people/beneath.ts. */ tuck?: number[][];
  /** Features of their own for whoever shares a head with others, a few millimetres at most: places on the right half of the face, metres in the bind pose, each with how far it reaches and where it goes
   *  (x, y, z, reach, dx, dy, dz); the left half does the same in the mirror. Made by tools/people/faces.ts. */ face?: number[][];
}

/** Bytes per vertex in the file: position u16×3, normal i8×3, pad, uv u16×2, joints u8×4, weights u8×4 → stored as separate planes. */
const align = (n: number, a: number) => (n + a - 1) & ~(a - 1);

/** Sizes of the consecutive sections of a person file. Shared by the writer in tools/people. */
export function personLayout(lods: { vertices: number; indices: number }[], frames: number, nodes: number) {
  let at = 0;
  const take = (bytes: number) => { const o = at; at = align(at + bytes, 4); return o; };
  const meshes = lods.map((l) => ({
    positions: take(l.vertices * 6), normals: take(l.vertices * 3), uvs: take(l.vertices * 4),
    joints: take(l.vertices * 4), weights: take(l.vertices * 4), indices: take(l.indices * 2),
  }));
  return { meshes, root: take(frames * 6), rotations: take(frames * nodes * 6), size: at };
}

/** Undoes tools/people/squeeze.ts: root and rotations come one channel after the other, as differences from frame to frame, low bytes first. */
export function unsqueeze(body: ArrayBuffer, L: { root: number; rotations: number; size: number }, frames: number, nodes: number): ArrayBuffer {
  const out = new ArrayBuffer(L.size), src = new Uint8Array(body); new Uint8Array(out).set(src.subarray(0, L.root)); let at = L.root;
  for (const [start, channels] of [[L.root, 3], [L.rotations, nodes * 3]] as const) {
    const n = frames * channels, to = new Uint16Array(out, start, n); let k = at; at += n * 2;
    for (let c = 0; c < channels; c++) { let v = 0; for (let o = c; o < n; o += channels, k++) { const z = src[k]! | (src[k + n]! << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; to[o] = v; } }
  }
  return out;
}

const Q_RANGE = Math.SQRT1_2;
/** Packs a unit quaternion into 3×u16: the two top bits of a and b name the dropped (largest) component. */
export function packQuat(q: ArrayLike<number>, out: Uint16Array, o: number): void {
  let big = 0;
  for (let i = 1; i < 4; i++) if (Math.abs(q[i]!) > Math.abs(q[big]!)) big = i;
  const s = q[big]! < 0 ? -1 : 1;
  for (let i = 0, k = 0; i < 4; i++) {
    if (i === big) continue;
    const v = Math.round(((q[i]! * s) / Q_RANGE * 0.5 + 0.5) * 32767);
    out[o + k] = Math.max(0, Math.min(32767, v)); k++;
  }
  out[o]! |= (big & 1) << 15; out[o + 1]! |= (big >> 1) << 15;
}
export function unpackQuat(src: Uint16Array, o: number, q: Float64Array): void {
  const a = src[o]!, b = src[o + 1]!, c = src[o + 2]!, big = (a >> 15) | ((b >> 15) << 1);
  const x = ((a & 32767) / 32767 * 2 - 1) * Q_RANGE, y = ((b & 32767) / 32767 * 2 - 1) * Q_RANGE, z = ((c & 32767) / 32767 * 2 - 1) * Q_RANGE;
  const w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
  if (big === 0) { q[0] = w; q[1] = x; q[2] = y; q[3] = z; }
  else if (big === 1) { q[0] = x; q[1] = w; q[2] = y; q[3] = z; }
  else if (big === 2) { q[0] = x; q[1] = y; q[2] = w; q[3] = z; }
  else { q[0] = x; q[1] = y; q[2] = z; q[3] = w; }
}

/** Greatest shift of a bone from the bind pose that `motion` can hold, metres. */
export const MOTION_REACH = 4;
/** The 3x4 skinning matrix, by rows, of the bone-in-a-frame number i. */
export function poseAt(motion: Int16Array, i: number, out: Float32Array, at = 0): Float32Array {
  const o = i * 8, u = 1 / 32767, x = motion[o]! * u, y = motion[o + 1]! * u, z = motion[o + 2]! * u, w = motion[o + 3]! * u, s = motion[o + 7]! * u, r = MOTION_REACH * u;
  out[at] = (1 - 2 * (y * y + z * z)) * s; out[at + 1] = 2 * (x * y - z * w) * s; out[at + 2] = 2 * (x * z + y * w) * s; out[at + 3] = motion[o + 4]! * r;
  out[at + 4] = 2 * (x * y + z * w) * s; out[at + 5] = (1 - 2 * (x * x + z * z)) * s; out[at + 6] = 2 * (y * z - x * w) * s; out[at + 7] = motion[o + 5]! * r;
  out[at + 8] = 2 * (x * z - y * w) * s; out[at + 9] = 2 * (y * z + x * w) * s; out[at + 10] = (1 - 2 * (x * x + y * y)) * s; out[at + 11] = motion[o + 6]! * r;
  return out;
}

/** Works out turn and shift of every bone of one person, frame by frame, from local rotations. */
function bakeMotion(m: PeopleManifest, p: PersonRecord, root: Uint16Array, turns: Float32Array, frames: number, clipOffset: readonly number[]): Int16Array {
  const B = m.boneNames.length, nodes = B + 1, out = new Int16Array(frames * B * 8), R = 32767 / MOTION_REACH, par = m.parents, bind = p.bind;
  // constant per node: offset from the parent in the parent's bind frame
  const off = new Float64Array(nodes * 3);
  for (let n = 1; n < nodes; n++) {
    const a = par[n]! * 7, o = n * 7;
    const x = -bind[a + 3]!, y = -bind[a + 4]!, z = -bind[a + 5]!, w = bind[a + 6]!;
    const vx = bind[o]! - bind[a]!, vy = bind[o + 1]! - bind[a + 1]!, vz = bind[o + 2]! - bind[a + 2]!;
    const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
    off[n * 3] = vx + w * tx + y * tz - z * ty; off[n * 3 + 1] = vy + w * ty + z * tx - x * tz; off[n * 3 + 2] = vz + w * tz + x * ty - y * tx;
  }
  const hidden = new Uint8Array(frames);
  if (m.phoneBone >= 0) m.clips.forEach((c, i) => { if (!c.phone) hidden.fill(1, clipOffset[i]!, clipOffset[i]! + c.frames); });
  const W = new Float64Array(nodes * 7);
  for (let f = 0; f < frames; f++) {
    for (let n = 0; n < nodes; n++) {
      const o = n * 7, s = (f * nodes + n) * 4;
      let x = turns[s]!, y = turns[s + 1]!, z = turns[s + 2]!, w = turns[s + 3]!;
      if (n === 0) for (let k = 0; k < 3; k++) W[k] = p.rootMin[k]! + (p.rootMax[k]! - p.rootMin[k]!) * (root[f * 3 + k]! / 65535);
      else {
        const a = par[n]! * 7, ax = W[a + 3]!, ay = W[a + 4]!, az = W[a + 5]!, aw = W[a + 6]!;
        const vx = off[n * 3]!, vy = off[n * 3 + 1]!, vz = off[n * 3 + 2]!;
        const tx = 2 * (ay * vz - az * vy), ty = 2 * (az * vx - ax * vz), tz = 2 * (ax * vy - ay * vx);
        W[o] = W[a]! + vx + aw * tx + ay * tz - az * ty;
        W[o + 1] = W[a + 1]! + vy + aw * ty + az * tx - ax * tz;
        W[o + 2] = W[a + 2]! + vz + aw * tz + ax * ty - ay * tx;
        const nx = aw * x + ax * w + ay * z - az * y, ny = aw * y - ax * z + ay * w + az * x, nz = aw * z + ax * y - ay * x + az * w;
        w = aw * w - ax * x - ay * y - az * z; x = nx; y = ny; z = nz;
      }
      W[o + 3] = x; W[o + 4] = y; W[o + 5] = z; W[o + 6] = w;
      if (n === 0) continue;
      const i = (f * B + n - 1) * 8;
      // a hidden phone is folded into the palm
      if (n - 1 === m.phoneBone && hidden[f]) { out[i + 3] = 32767; out[i + 4] = W[o]! * R; out[i + 5] = W[o + 1]! * R; out[i + 6] = W[o + 2]! * R; continue; }
      // skin = T(pos) · R(q) · R(bind)⁻¹ · T(-bindPos)
      const bx = -bind[o + 3]!, by = -bind[o + 4]!, bz = -bind[o + 5]!, bw = bind[o + 6]!, px = bind[o]!, py = bind[o + 1]!, pz = bind[o + 2]!;
      const sx = w * bx + x * bw + y * bz - z * by, sy = w * by - x * bz + y * bw + z * bx, sz = w * bz + x * by - y * bx + z * bw, sw = w * bw - x * bx - y * by - z * bz;
      const l = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz + sw * sw), X = sx * l, Y = sy * l, Z = sz * l, w1 = sw * l, tx = 2 * (Y * pz - Z * py), ty = 2 * (Z * px - X * pz), tz = 2 * (X * py - Y * px);
      // rounded as whole numbers above zero: Math.round would give -0 now and then, which makes this loop five times as slow
      out[i] = ((X * 32767 + 40000.5) | 0) - 40000; out[i + 1] = ((Y * 32767 + 40000.5) | 0) - 40000; out[i + 2] = ((Z * 32767 + 40000.5) | 0) - 40000; out[i + 3] = ((w1 * 32767 + 40000.5) | 0) - 40000; out[i + 7] = 32767;
      out[i + 4] = (((W[o]! - px - w1 * tx - Y * tz + Z * ty) * R + 40000.5) | 0) - 40000; out[i + 5] = (((W[o + 1]! - py - w1 * ty - Z * tx + X * tz) * R + 40000.5) | 0) - 40000; out[i + 6] = (((W[o + 2]! - pz - w1 * tz - X * ty + Y * tx) * R + 40000.5) | 0) - 40000;
    }
  }
  return out;
}

/** The large parts of a person, which a worker can prepare and hand over. Shapes that were not asked for are missing. */
export interface PersonParts { lods: (PeopleLod | undefined)[]; motion: Int16Array }
/** The shapes, and which of them come first, with the movements. The finest are a third of everything and follow after the first picture. */ const ALL = [0, 1, 2]; export const FIRST = [1, 2], FINEST = [0];
/** Where a finished build keeps the finest shapes. */ export const FINE = 'fine/';

/** Where the clips lie, for whoever has movements of their own. */
export function movesOf(m: PeopleManifest, p: PersonRecord): Moves | null { if (p.moves) return null; let frames = 0; const clips = m.clips.map((c) => { const at = frames; frames += c.frames; return { at, n: c.frames, loop: c.loop }; }); return { frames, nodes: m.boneNames.length + 1, clips }; }
async function decodePerson(m: PeopleManifest, p: PersonRecord, levels: readonly number[], read: (path: string) => Promise<ArrayBuffer>, split: boolean): Promise<PersonParts> {
  const moves = movesOf(m, p), frames = moves?.frames ?? 0, nodes = m.boneNames.length + 1, L = personLayout(p.lods, frames, nodes), coarse = levels.some((k) => k > 0), parts: PersonParts = { lods: p.lods.map(() => undefined), motion: new Int16Array(0) };
  for (const path of split ? [coarse && p.bin, levels.includes(0) && FINE + p.bin] : [p.bin]) {
    if (!path) continue; const fine = path !== p.bin, file = await read(path), h = new Uint8Array(file, 0, 2); let body = file, turns: Float32Array | null = null;
    if (h[0] === 0x1f && h[1] === 0x8b) { const b = await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); if (new DataView(b).getUint32(0, true) === DENSE) ({ body, turns } = openPerson(b, L, p.lods, fine ? FINEST : FIRST, fine ? null : moves)); else body = unsqueeze(b, L, frames, nodes); }
    if (body.byteLength !== (split ? L.rotations : L.size)) throw new Error(`people: ${path} is ${body.byteLength} bytes, expected ${L.size}`);
    for (const k of levels) if (!split || fine === !k) parts.lods[k] = shapeOf(body, L.meshes[k]!, p.lods[k]!);
    if (moves && coarse && !fine) parts.motion = bakeMotion(m, p, new Uint16Array(body, L.root, frames * 3), turns ?? turnsOf(new Uint16Array(body, L.rotations, frames * nodes * 3)), frames, moves.clips.map((c) => c.at));
  }
  return parts;
}
const turnsOf = (rot: Uint16Array): Float32Array => { const out = new Float32Array((rot.length / 3) * 4), q = new Float64Array(4); for (let i = 0; i < rot.length; i += 3) { unpackQuat(rot, i, q); out.set(q, (i / 3) * 4); } return out; };
function shapeOf(buf: ArrayBuffer, s: ReturnType<typeof personLayout>['meshes'][number], l: PersonRecord['lods'][number]): PeopleLod {
    const n = l.vertices;
    const qp = new Uint16Array(buf, s.positions, n * 3), qn = new Int8Array(buf, s.normals, n * 3), qu = new Uint16Array(buf, s.uvs, n * 2);
    const positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), uvs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) positions[i * 3 + a] = l.min[a]! + (l.max[a]! - l.min[a]!) * (qp[i * 3 + a]! / 65535);
      const x = qn[i * 3]!, y = qn[i * 3 + 1]!, z = qn[i * 3 + 2]!, il = 1 / (Math.hypot(x, y, z) || 1);
      normals[i * 3] = x * il; normals[i * 3 + 1] = y * il; normals[i * 3 + 2] = z * il;
      uvs[i * 2] = qu[i * 2]! / 65535; uvs[i * 2 + 1] = qu[i * 2 + 1]! / 65535;
    }
    return {
      vertexCount: n, indexCount: l.indices, positions, normals, uvs,
      joints: new Uint8Array(buf, s.joints, n * 4), weights: new Uint8Array(buf, s.weights, n * 4),
      indices: Uint32Array.from(new Uint16Array(buf, s.indices, l.indices)),
    };
}
/** Moves corners towards the middle of trunk or leg, see `tuck` in PersonRecord. */
function tucked(parts: PersonParts, p: PersonRecord): PersonParts {
  p.tuck?.forEach((list, k) => { const P = parts.lods[k]?.positions; if (P) for (let i = 0; i < list.length; i += 2) { const [nx, nz] = outwards(P, list[i]!, p.height), v = list[i]! * 3, d = list[i + 1]! * 1e-3; P[v]! -= nx * d; P[v + 2]! -= nz * d; } }); return parts;
}
/** Gives the head the features of `face`, on copies: others may be made of the same body. */
function featured(m: PeopleManifest, parts: PersonParts, p: PersonRecord): PersonParts {
  if (!p.face?.length) return parts; const F = p.face, isHead = m.boneNames.map((n) => n === 'head' || n === 'jaw'), low = Math.min(...F.map((q) => q[1]! - 2.6 * q[3]!));
  return { motion: parts.motion, lods: parts.lods.map((l) => {
    if (!l) return l;
    const P = l.positions.slice(), N = l.normals.slice();
    for (let v = 0; v < l.vertexCount; v++) {
      const o = v * 3, x = l.positions[o]!, y = l.positions[o + 1]!, z = l.positions[o + 2]!; if (y < low) continue; let on = 0; for (let k = 0; k < 4; k++) if (isHead[l.joints[v * 4 + k]!]) on += l.weights[v * 4 + k]! / 255; if (on < 0.02) continue;
      const nx = N[o]!, ny = N[o + 1]!, nz = N[o + 2]!; let gx = 0, gy = 0, gz = 0;
      for (const [cx, cy, cz, r, dx, dy, dz] of F as [number, number, number, number, number, number, number][]) for (const s of cx ? [1, -1] : [1]) {
        const ax = x - s * cx, ay = y - cy, az = z - cz, rr = r * r, q = (ax * ax + ay * ay + az * az) / rr; if (q > 7) continue; const e = Math.exp(-q) * on, t = ((s * dx * nx + dy * ny + dz * nz) * e * 2) / rr;
        P[o]! += s * dx * e; P[o + 1]! += dy * e; P[o + 2]! += dz * e; gx += t * ax; gy += t * ay; gz += t * az;
      }
      const X = nx + gx, Y = ny + gy, Z = nz + gz, h = Math.hypot(X, Y, Z) || 1; N[o] = X / h; N[o + 1] = Y / h; N[o + 2] = Z / h;
    }
    return { ...l, positions: P, normals: N }; }) };
}
/** From the middle of the trunk, or below the hips of the leg, to a corner. */
export function outwards(P: Float32Array, v: number, height: number): [number, number] { const x = P[v * 3]!, z = P[v * 3 + 2]!, m = P[v * 3 + 1]! < height * 0.46 ? Math.sign(x) * height * 0.055 : 0, l = Math.hypot(x - m, z) || 1; return [(x - m) / l, z / l]; }
/** Somebody with the figure of `p`, made of the body of the one they are like. */
function another(m: PeopleManifest, p: PersonRecord, { lods }: PersonParts): PersonParts {
  const o = m.people.find((q) => q.id === p.like)!, J: Joints = {}, k = p.times ?? 1; ['root', ...m.boneNames].forEach((n, i) => { J[n] = [o.bind[i * 7]!, o.bind[i * 7 + 1]!, o.bind[i * 7 + 2]!]; });
  const b = bend(J, m.boneNames, p.figure ?? {}); return { motion: new Int16Array(0), lods: lods.map((l, lod) => { if (!l) return l; const { positions, normals } = b.skin(l); for (let i = 0; i < positions.length; i++) positions[i]! *= k; const mine = { ...l, positions, normals }; if (!p.figure?.finer || lod > 1) return mine;
    const flat = m.boneNames.indexOf('phone'), once = finer(mine, (x, y, _, i) => (y < 1.36 || Math.abs(x) > 0.19) && l.joints[i * 4] !== flat); /* (a phone has no curves) */ const ramp = (a: number, c: number, y: number): number => Math.max(0, Math.min(1, (y - a) / (c - a))); // the legs: shins and seat even, knees and thighs a little
    const cloth = relax(lod ? once : finer(once, (x, y) => (y < 1 && Math.abs(x) < 0.3) || (y > 0.96 && y < 1.44)), (x, y) => (Math.abs(x) > 0.235 ? ramp(1.07, 1.12, y) : ramp(0.97, 1.02, y)) * (1 - ramp(1.3, 1.4, y)), lod ? 6 : 24, true); // the hoodie: no rolls
    const front = relax(cloth, (x, y) => ramp(0.98, 1.04, y) * (1 - ramp(1.36, 1.44, y)) * (1 - ramp(0.17, 0.25, Math.abs(x))), lod ? 8 : 36); // it hangs straight down from the chest, with no ledge below it
    const elbow = J.forearmR!, sleeves = supple(front, (x, y, z) => 1 - ramp(0.07, 0.13, Math.hypot(Math.abs(x) - Math.abs(elbow[0]!), y - elbow[1]!, z - elbow[2]!)), lod ? 4 : 14);
    return relax(sleeves, (x, y) => (Math.abs(x) < 0.3 ? ramp(0.1, 0.115, y) * (1 - ramp(0.22, 0.34, y)) + (0.18 + 0.5 * ramp(0.7, 0.82, y)) * ramp(0.22, 0.34, y) * (1 - ramp(0.9, 0.97, y)) : 0), lod ? 5 : 16); }) };
}
function modelOf(m: PeopleManifest, p: PersonRecord, layer: number, { lods: came, motion }: PersonParts): PersonModel {
  const lods = came.map((l, k) => l ?? came[k + 1]!), late = came[0] ? undefined : { vertices: p.lods[0]!.vertices, indices: p.lods[0]!.indices };
  const clipOffset: number[] = []; let frames = 0; for (const c of m.clips) { clipOffset.push(frames); frames += c.frames; }
  let all: Float32Array | undefined; const n = frames * m.boneNames.length;
  return { id: p.id, name: p.name, height: p.height, lods, late, layer, motion, bind: p.bind, clipOffset, tags: p.tags, get matrices() { if (!all) { all = new Float32Array(n * 12); for (let i = 0; i < n; i++) poseAt(motion, i, all, i * 12); } return all; } };
}

const grips = new WeakMap<PersonModel, Record<string, Float32Array>>();
/**
 * Where a hand-held prop sits: a 3x4 row-major matrix taking prop space (metres, origin at the grip, +Y up the handle,
 * -Z forward) to this person's bind space. World matrix of the prop = instance · matrices[sockets[name]] · grip.
 */
export function socketGrip(person: PersonModel, socket: string): Float32Array | undefined { return grips.get(person)?.[socket]; }

async function get(url: string): Promise<Response> {
  const r = await ask(url);
  if (!r.ok) throw new Error(`people: ${url} → HTTP ${r.status}`);
  return r;
}

/** Where the files are: the folder, and what makes an address of a path. */
export interface PeoplePlace { dir: string; at(path: string): string; /** The file, if it comes in a bundle (shared/bundle.ts). */ bundled?(path: string): Promise<Blob | null>; /** The finest shapes are files of their own. */ split?: boolean }
/** Who there is. */
export const readManifest = async ({ dir, at }: PeoplePlace): Promise<PeopleManifest> => few(complete((await (await get(at(`${dir}people.json`))).json()) as PeopleManifest));
/** Phones have room for fewer figures: some of every kind, chosen so that many share the movements of somebody else in the list. Clothes still come in all colours. */
const FEW = 'f01 f07 f08 f11 f12 f13 f14 f16 w01 w07 w08 w10 m01 m04 m06 m11 m12 m13 m14 g01 g06 g07 g17 g18 c01 c02'.split(' ');
function few(m: PeopleManifest): PeopleManifest {
  if (!LEAN || !FEW.every((id) => m.people.some((p) => p.id === id))) return m; const all = picturesOf(m); m.people = m.people.filter((p) => FEW.includes(p.id)); m.tiles = picturesOf(m).map((p) => all.indexOf(p)); return m;
}
/** Gives everybody what they share with somebody else, see `moves` and `like` in PersonRecord. */
export function complete(m: PeopleManifest): PeopleManifest {
  const by = new Map(m.people.map((p) => [p.id, p])); for (const p of m.people) { const o = p.like && p.moves ? by.get(p.like) : undefined, d = p.moves ? by.get(p.moves) : undefined; if (o) Object.assign(p, { name: p.name ?? o.name, bin: o.bin, image: p.image ?? o.image, lods: o.lods }); if (d) Object.assign(p, { bind: d.bind, rootMin: d.rootMin, rootMax: d.rootMax, grips: { ...d.grips, helmet: undefined, ...p.grips } }); if (d && !p.grips.helmet) delete p.grips.helmet; } return m;
}
/** Whose finest shape cannot wait, because nobody knows its size before it is made: whoever gets more triangles than the one they are like, and that one. */
export const whole = (m: PeopleManifest, p: PersonRecord): boolean => m.people.some((q) => q.figure?.finer && (q === p || q.like === p.id));
/** Fetches and decodes shapes and movements, a third of a second of work, for a worker. `who`: places in the list; whoever is like somebody else has to come together with them. */
export async function readParts(m: PeopleManifest, { dir, at, bundled, split = false }: PeoplePlace, levels: readonly number[] = ALL, who: readonly number[] = m.people.map((_, i) => i), /** hears when the last file has come */ here?: () => void): Promise<PersonParts[]> {
  let open = 0; const read = async (path: string): Promise<ArrayBuffer> => { open++; try { return await ((await bundled?.(dir + path)) ?? (await get(at(dir + path)))).arrayBuffer(); } finally { if (!--open) here?.(); } }, people = who.map((i) => m.people[i]!), of = (p: PersonRecord): readonly number[] => (levels[0] && whole(m, p) ? ALL : levels);
  const own = new Map(await Promise.all(people.filter((p) => !(p.like && p.moves)).map(async (p) => [p.id, await decodePerson(m, p, of(p), read, split)] as const))); return people.map((p) => featured(m, tucked(own.get(p.id) ?? another(m, p, own.get(p.like!)!), p), p));
}
/** Bodies of the same person share a picture. */
export const picturesOf = (m: PeopleManifest): string[] => [...new Set(m.people.map((p) => p.image))];

/** Loads every person. `base` is the folder that holds people.json, with or without a trailing slash. */
export async function loadPeople(base = 'assets/people/'): Promise<PeopleAssets> {
  const place: PeoplePlace = { dir: base.endsWith('/') ? base : `${base}/`, at: (p) => p }, m = await readManifest(place); return peopleOf(m, await readParts(m, place), place);
}
/** Puts the parts together, in the order of the manifest. */
export function peopleOf(m: PeopleManifest, parts: PersonParts[], { dir, at }: PeoplePlace): PeopleAssets {
  m.people.forEach((p, i) => { if (p.moves) parts[i]!.motion = parts[m.people.findIndex((q) => q.id === p.moves)]!.motion; });
  const images = picturesOf(m), people = m.people.map((p, i) => {
    const person = modelOf(m, p, images.indexOf(p.image), parts[i]!), g: Record<string, Float32Array> = {};
    for (const [k, v] of Object.entries(p.grips)) {
      const [px, py, pz, x, y, z, w] = v as [number, number, number, number, number, number, number];
      g[k] = Float32Array.of(
        1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), px,
        2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), py,
        2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), pz);
    }
    grips.set(person, g);
    return person;
  });
  return {
    bones: m.boneNames.length, people, textureSize: m.textureSize, sockets: m.sockets,
    clips: m.clips.map(({ name, frames, fps, loop, stride }) => ({ name, frames, fps, loop, stride })),
    colorUrls: images.map((i) => at(dir + i)), pictures: images, tiles: m.tiles,
  };
}
