/**
 * three's FBXLoader without a browser: the loader only touches the DOM to create <img> elements for textures,
 * which we never decode, so a three-line shim is enough. Everything leaves this file as plain typed arrays,
 * already in the project's convention: metres, Y up, facing -Z.
 */
import type { Bone, Material, Object3D, SkinnedMesh } from 'three';
import type { Q4, V3 } from './math.ts';

const g = globalThis as Record<string, unknown>;
g.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_v: string) {}, style: {} }) };
g.window ??= g;
g.self ??= g;
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

/** FBX space is centimetres facing +Z; ours is metres facing -Z: a half turn about Y. */
const CM = 0.01;
/** (0,1,0,0) * q, the half turn applied on the left. */
const turnQ = (x: number, y: number, z: number, w: number): Q4 => [z, w, -x, -y];

/** 'Bip01 L Thigh' / 'Bip02_L_Thigh' → 'L_Thigh'; the root itself → 'Root'. */
const boneName = (n: string) => n.replace(/^Bip0\d[_ ]?/, '').replaceAll(' ', '_') || 'Root';

export interface RawAvatar {
  bones: string[]; parent: Int16Array;
  /** bind pose, world space */ bindPos: V3[]; bindRot: Q4[];
  vertexCount: number; positions: Float32Array; normals: Float32Array; uvs: Float32Array;
  joints: Uint16Array; weights: Float32Array;
  indices: Uint32Array; /** per triangle */ material: Uint8Array; materials: string[];
}

export interface RawClip { name: string; frames: number; fps: number; bones: string[]; /** [frame][bone] world space */ pos: V3[][]; rot: Q4[][] }

async function parse(path: string): Promise<Object3D & { animations: import('three').AnimationClip[] }> {
  const warn = console.warn; console.warn = () => {};
  try { return new FBXLoader().parse(await Bun.file(path).arrayBuffer(), '') as never; } finally { console.warn = warn; }
}

export async function loadAvatar(path: string): Promise<RawAvatar> {
  const root = await parse(path);
  root.updateMatrixWorld(true);
  const meshes: SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); });
  if (meshes.length !== 1) throw new Error(`${path}: expected one skinned mesh, found ${meshes.length}`);
  const mesh = meshes[0]!, geo = mesh.geometry, bones = mesh.skeleton.bones as Bone[];
  // rest matrices of the skin: bone world × bind inverse
  const tmp = new THREE.Matrix4(), skin = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]!).multiply(mesh.bindMatrix));
  const P = geo.attributes.position!, N = geo.attributes.normal!, U = geo.attributes.uv!, J = geo.attributes.skinIndex!, W = geo.attributes.skinWeight!;
  const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[];
  const corners = geo.index ? geo.index.count : P.count;
  const triMat = new Uint8Array(corners / 3);
  for (const gr of geo.groups) triMat.fill(gr.materialIndex ?? 0, gr.start / 3, (gr.start + gr.count) / 3);

  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], jn: number[] = [], wt: number[] = [], idx = new Uint32Array(corners);
  const seen = new Map<string, number>(), v = new THREE.Vector3(), a = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let c = 0; c < corners; c++) {
    const i = geo.index ? geo.index.getX(c) : c;
    v.set(0, 0, 0); n.set(0, 0, 0);
    let ws = 0;
    for (let k = 0; k < 4; k++) ws += W.getComponent(i, k);
    const jj: number[] = [], ww: number[] = [];
    for (let k = 0; k < 4; k++) {
      const w = W.getComponent(i, k) / (ws || 1), b = J.getComponent(i, k);
      jj.push(w > 0 ? b : 0); ww.push(w);
      if (w <= 0) continue;
      tmp.copy(skin[b]!);
      a.fromBufferAttribute(P, i).applyMatrix4(tmp); v.addScaledVector(a, w);
      m.fromBufferAttribute(N, i).transformDirection(tmp); n.addScaledVector(m, w);
    }
    n.normalize();
    const rec = [-v.x * CM, v.y * CM, -v.z * CM, -n.x, n.y, -n.z, U.getX(i), U.getY(i)];
    const key = `${rec.map((x, q) => Math.round(x * (q < 3 ? 1e5 : q < 6 ? 200 : 1e5))).join()},${triMat[(c / 3) | 0]},${jj.join()},${ww.map((x) => Math.round(x * 255)).join()}`;
    let id = seen.get(key);
    if (id === undefined) {
      id = seen.size; seen.set(key, id);
      pos.push(rec[0]!, rec[1]!, rec[2]!); nrm.push(rec[3]!, rec[4]!, rec[5]!); uv.push(rec[6]!, rec[7]!); jn.push(...jj); wt.push(...ww);
    }
    idx[c] = id;
  }
  const names = bones.map((b) => boneName(b.name)), at = new Map(bones.map((b, i) => [b as Object3D, i]));
  const q = new THREE.Quaternion(), s = new THREE.Vector3();
  const bindPos: V3[] = [], bindRot: Q4[] = [];
  for (const b of bones) { b.matrixWorld.decompose(v, q, s); bindPos.push([-v.x * CM, v.y * CM, -v.z * CM]); bindRot.push(turnQ(q.x, q.y, q.z, q.w)); }
  return {
    bones: names, parent: Int16Array.from(bones, (b) => (b.parent ? (at.get(b.parent) ?? -1) : -1)), bindPos, bindRot,
    vertexCount: seen.size, positions: Float32Array.from(pos), normals: Float32Array.from(nrm), uvs: Float32Array.from(uv),
    joints: Uint16Array.from(jn), weights: Float32Array.from(wt), indices: idx, material: triMat, materials: mats.map((x) => x.name),
  };
}

export async function loadClip(path: string): Promise<RawClip> {
  const root = await parse(path), clip = root.animations[0]!;
  const nodes: Object3D[] = [];
  root.traverse((o) => { if (/^Bip0\d/.test(o.name) && !/Nub$/.test(o.name)) nodes.push(o); });
  const fps = 30, frames = Math.round(clip.duration * fps) + 1;
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const pos: V3[][] = [], rot: Q4[][] = [];
  for (let f = 0; f < frames; f++) {
    mixer.setTime(Math.min(f / fps, clip.duration - 1e-6));
    root.updateMatrixWorld(true);
    const p: V3[] = [], r: Q4[] = [];
    for (const o of nodes) { o.matrixWorld.decompose(v, q, s); p.push([-v.x * CM, v.y * CM, -v.z * CM]); r.push(turnQ(q.x, q.y, q.z, q.w)); }
    pos.push(p); rot.push(r);
  }
  return { name: path.split('/').pop()!.replace('.fbx', ''), frames, fps, bones: nodes.map((o) => boneName(o.name)), pos, rot };
}
