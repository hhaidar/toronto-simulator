/** Browser half of tools/preview.ts: draws Geo with stock PlayCanvas PBR so models can be judged on their own. */
import * as pc from 'playcanvas';
import { Geo } from '../src/core/geo.ts';
import { materialTable } from '../src/core/materials.ts';

type Any = any;

function collect(x: Any): Geo[] {
  if (!x) return [];
  if (x instanceof Geo) return [x];
  if (Array.isArray(x)) return x.flatMap(collect);
  if (x.geo) return collect(x.geo);
  if (x.lods) return collect(x.lods[0]);
  if (x.pos && x.idx) return [x as Geo];
  return Object.values(x).flatMap((v) => (typeof v === 'object' ? collect(v) : []));
}

function skyCube(device: pc.GraphicsDevice, night: boolean): pc.Texture {
  const s = 128, faces: HTMLCanvasElement[] = [];
  const dir = [(u: number, v: number) => [1, v, -u], (u: number, v: number) => [-1, v, u], (u: number, v: number) => [u, 1, -v], (u: number, v: number) => [u, -1, v], (u: number, v: number) => [u, v, 1], (u: number, v: number) => [-u, v, -1]];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d')!, im = g.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = dir[f]!((x + 0.5) / s * 2 - 1, 1 - (y + 0.5) / s * 2) as [number, number, number];
      const l = Math.hypot(...d), e = d[1] / l, k = night ? 0.12 : 1;
      const t = Math.pow(Math.max(0, e), 0.45);
      const az = Math.atan2(d[0], d[2]), bl = e < 0.28 && e > 0 && Math.sin(az * 9) + Math.sin(az * 23) * 0.5 > 0.2 + e * 5 ? 0.55 : 1; // hint of skyline for reflections
      const col = e < 0 ? [92, 90, 86] : [225 - 135 * t, 232 - 95 * t, 240 - 30 * t];
      const i = (y * s + x) * 4;
      for (let q = 0; q < 3; q++) im.data[i + q] = col[q]! * k * bl;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); faces.push(c);
  }
  return new pc.Texture(device, { cubemap: true, width: s, height: s, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, levels: [faces] as Any });
}

export async function run(mod: Record<string, Any>, o: Record<string, string>) {
  const w = window as Any;
  try {
    let x: Any = o.export ? mod[o.export] : (mod.default ?? Object.values(mod).find((v) => typeof v === 'function' || v instanceof Geo));
    if (x === undefined) throw new Error(`export ${o.export} not found; have ${Object.keys(mod).join(', ')}`);
    if (typeof x === 'function') x = await x(...(o.args ? JSON.parse(o.args) : []));
    const geos = collect(await x);
    if (!geos.length) throw new Error('no Geo produced');
    const night = o.night === 'true';

    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, preserveDrawingBuffer: true } } as Any);
    app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW); app.setCanvasResolution(pc.RESOLUTION_AUTO);
    app.start();
    const env = pc.EnvLighting.generateLightingSource(skyCube(app.graphicsDevice, night));
    app.scene.envAtlas = pc.EnvLighting.generateAtlas(env);
    app.scene.exposure = 1;
    app.scene.skyboxIntensity = night ? 0.4 : 1;

    const root = new pc.Entity(); app.root.addChild(root);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let cursor = 0, tris = 0, verts = 0;
    const table = materialTable(), mats = new Map<number, pc.StandardMaterial>();
    const tint = (o.tint ?? '0.5,0.04,0.05').split(',').map(Number);
    const getMat = (id: number) => {
      let m = mats.get(id); if (m) return m;
      const d = table[id]; m = new pc.StandardMaterial();
      if (!d) { m.diffuse.set(1, 0, 1); m.update(); mats.set(id, m); return m; }
      const c = d.tint ? d.color.map((v, i) => v * tint[i]!) : d.color;
      m.diffuse.set(c[0]!, c[1]!, c[2]!); m.gloss = 1 - d.rough; m.metalness = d.metal ?? 0; m.useMetalness = true;
      if (d.glass) { m.metalness = 0.75; m.diffuse.set(0.32, 0.36, 0.4); m.gloss = 0.97; }
      if (d.coat) { m.clearCoat = d.coat; m.clearCoatGloss = 0.95; }
      if (d.emissive) { m.emissive.set(...d.emissive); m.emissiveIntensity = Math.min(4, (d.emit ?? 1) * (night || !d.channel ? 0.4 : 0.06)); }
      if (d.translucent || d.atlas) m.cull = pc.CULLFACE_NONE;
      m.update(); mats.set(id, m); return m;
    };
    geos.forEach((g, gi) => {
      g.validate(`#${gi}`);
      const b = g.bounds(), dx = geos.length > 1 ? cursor - b.min[0] : 0;
      cursor += b.max[0] - b.min[0] + Math.max(0.4, (b.max[0] - b.min[0]) * 0.25);
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k]!, b.min[k]! + (k ? 0 : dx)); max[k] = Math.max(max[k]!, b.max[k]! + (k ? 0 : dx)); }
      tris += g.triangleCount; verts += g.vertexCount;
      const byMat = new Map<number, number[]>();
      for (let t = 0; t < g.idx.length; t += 3) { const id = g.mat[g.idx[t]!]!; let l = byMat.get(id); if (!l) byMat.set(id, (l = [])); l.push(g.idx[t]!, g.idx[t + 1]!, g.idx[t + 2]!); }
      const node = new pc.Entity(); node.setLocalPosition(dx, 0, 0); root.addChild(node);
      const mis: pc.MeshInstance[] = [];
      for (const [id, idx] of byMat) {
        const remap = new Map<number, number>(), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
        for (const i of idx) { let j = remap.get(i); if (j === undefined) { j = remap.size; remap.set(i, j); P.push(g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!); N.push(g.nrm[i * 3]!, g.nrm[i * 3 + 1]!, g.nrm[i * 3 + 2]!); U.push(g.uv[i * 2]!, g.uv[i * 2 + 1]!); } I.push(j); }
        const mesh = new pc.Mesh(app.graphicsDevice); mesh.setPositions(P); mesh.setNormals(N); mesh.setUvs(0, U); mesh.setIndices(I); mesh.update(o.wire === 'true' ? pc.PRIMITIVE_LINES : pc.PRIMITIVE_TRIANGLES);
        mis.push(new pc.MeshInstance(mesh, getMat(id), node));
      }
      node.addComponent('render', { meshInstances: mis, castShadows: true, receiveShadows: true });
    });
    const size = Math.hypot(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!);
    const ctr = o.target ? o.target.split(',').map(Number) : [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2);
    if (o.noground !== 'true') {
      const gm = new pc.StandardMaterial(); gm.diffuse.set(0.36, 0.36, 0.36); gm.gloss = 0.2; gm.update();
      const p = new pc.Entity(); p.addComponent('render', { type: 'plane', material: gm }); p.setLocalScale(size * 12, 1, size * 12); p.setLocalPosition(ctr[0]!, min[1]! - 0.001, ctr[2]!); app.root.addChild(p);
    }
    const sun = new pc.Entity(); sun.addComponent('light', { type: 'directional', color: new pc.Color(1, 0.95, 0.86), intensity: night ? 0.08 : 1.9, castShadows: true, shadowDistance: size * 6, shadowResolution: 4096, normalOffsetBias: 0.03, shadowBias: 0.15, shadowType: pc.SHADOW_PCF5_32F });
    sun.setEulerAngles(48, 145, 0); app.root.addChild(sun);

    const views = (o.views ?? '35,18;0,5;90,5;145,22').split(';').map((s) => s.split(',').map(Number));
    const cols = Math.ceil(Math.sqrt(views.length)), rows = Math.ceil(views.length / cols), fov = Number(o.fov ?? 30);
    const base = Number(o.dist ?? 0) || (size * 0.56) / Math.tan((fov * Math.PI) / 360);
    views.forEach(([yaw = 0, pitch = 10, zoom = 1], i) => {
      const cam = new pc.Entity(), a = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180, d = base / zoom;
      cam.addComponent('camera', { clearColor: new pc.Color(night ? 0.03 : 0.62, night ? 0.035 : 0.68, night ? 0.05 : 0.74), fov, nearClip: Math.max(0.02, d / 500), farClip: d * 60, priority: i, toneMapping: pc.TONEMAP_ACES2, gammaCorrection: pc.GAMMA_SRGB, rect: new pc.Vec4((i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows, 1 / cols - 0.002, 1 / rows - 0.003) });
      cam.setPosition(ctr[0]! + Math.sin(a) * Math.cos(p) * d, ctr[1]! + Math.sin(p) * d, ctr[2]! - Math.cos(a) * Math.cos(p) * d);
      cam.lookAt(new pc.Vec3(ctr[0], ctr[1], ctr[2])); app.root.addChild(cam);
    });
    w.__info = `${geos.length} mesh(es), ${tris} tris, ${verts} verts, bounds [${min.map((v) => v.toFixed(2))}]..[${max.map((v) => v.toFixed(2))}], materials: ${[...mats.keys()].map((i) => table[i]?.name ?? i).join(', ')}`;
    let n = 0; app.on('frameend', () => { if (++n > 6) w.__done = true; });
  } catch (e: Any) { w.__fail = String(e?.stack ?? e); }
}
