/** Browser half of tools/leaves/preview.ts. */
import * as THREE from 'three';
import { Geo, rng, type V3 } from '../../src/core/geo.ts';
import { Emit, materialTable, type Mat } from '../../src/core/materials.ts';

export interface PreviewItem { geo: Geo; x?: number; y?: number; z?: number; yaw?: number; s?: number }
export interface PreviewView { eye: V3; at: V3; fov?: number }
export interface PreviewScene {
  items: PreviewItem[];
  views: PreviewView[];
  /** Tiles per row. */ cols?: number;
  ground?: 'sidewalk' | 'asphalt' | 'grass' | 'none';
  /** Which emissive channels are lit at night, e.g. a red signal. Default: Always, Night, Interior, Neon, SigRed, SigWalk. */ lit?: number[];
}

/** 1.75 m stand-in person for scale. */
export function dummy(): Geo {
  const id = materialTable().find((m) => m.name === 'plastic.black')!.id, skin = materialTable().find((m) => m.name === 'sandstone')!.id, coat = materialTable().find((m) => m.name === 'concrete.dark')!.id;
  const g = new Geo();
  g.use(id).cylinder([-0.09, 0, 0], [-0.1, 0.86, 0], 0.07, 0.09, 12).cylinder([0.09, 0, 0], [0.1, 0.86, 0], 0.07, 0.09, 12);
  g.ellipsoid([-0.09, 0.04, -0.06], [0.05, 0.045, 0.13], 12, 8).ellipsoid([0.09, 0.04, -0.06], [0.05, 0.045, 0.13], 12, 8);
  g.use(coat).ellipsoid([0, 1.14, 0], [0.2, 0.36, 0.13], 18, 14).cylinder([-0.21, 1.38, 0], [-0.27, 0.84, -0.02], 0.055, 0.045, 10).cylinder([0.21, 1.38, 0], [0.27, 0.84, -0.02], 0.055, 0.045, 10);
  g.use(skin).ellipsoid([0, 1.62, 0], [0.085, 0.13, 0.1], 16, 12).cylinder([0, 1.42, 0], [0, 1.54, 0], 0.055, 0.05, 10);
  return g;
}

const SUN: V3 = [20, 18.2, 15.4];
type RGB = [number, number, number];
function sky(d: V3, night: boolean): RGB {
  const e = Math.max(0, d[1]), t = Math.pow(e, 0.42), k = night ? 0.012 : 1;
  const hz: RGB = [1.25, 1.42, 1.6], zn: RGB = [0.34, 0.62, 1.2];
  return [0, 1, 2].map((i) => (hz[i]! + (zn[i]! - hz[i]!) * t) * k) as RGB;
}

declare global { interface Window { __done?: boolean; __fail?: string; __info?: string } }

export async function run(mod: { scene: (...a: unknown[]) => PreviewScene | Promise<PreviewScene> }, o: Record<string, string>): Promise<void> {
  try {
    const t0 = performance.now(), sc = await mod.scene(...(o.args ? JSON.parse(o.args) : [])), tBuild = performance.now() - t0;
    if (o.only) sc.views = o.only.split(',').map((i) => sc.views[Number(i)]!);
    const night = o.night === 'true', overcast = o.overcast === 'true';
    const canvas = document.getElementById('c') as HTMLCanvasElement, W = innerWidth, H = innerHeight;
    const R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(W, H, false);
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.autoClear = false;
    // environment only feeds reflections: the diffuse part comes from the sampled sky below
    const CH = THREE.ShaderChunk as unknown as Record<string, string>;
    CH.lights_fragment_maps = CH.lights_fragment_maps!.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');
    CH.normal_fragment_maps = CH.normal_fragment_maps!.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0; mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) );');

    const S = new THREE.Scene();
    const [saz, sel] = (o.sun ?? '40,46').split(',').map(Number) as [number, number];
    const sd: V3 = [Math.sin((saz * Math.PI) / 180) * Math.cos((sel * Math.PI) / 180), Math.sin((sel * Math.PI) / 180), -Math.cos((saz * Math.PI) / 180) * Math.cos((sel * Math.PI) / 180)];

    // equirect sky for reflections and background
    const ew = 512, eh = 256, ed = new Float32Array(ew * eh * 4);
    for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) {
      const el = (y / eh - 0.5) * Math.PI, az = (x / ew) * Math.PI * 2, d: V3 = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
      const c: RGB = d[1] < 0 ? (night ? [0.004, 0.004, 0.004] : [0.95, 0.92, 0.88]) : sky(d, night);
      const roof = 0.1 + 0.16 * Math.abs(Math.sin(az * 5.3) * Math.sin(az * 11.7 + 1)); // skyline in reflections
      const k = d[1] >= 0 && d[1] < roof ? 0.42 : 1, i = (y * ew + x) * 4;
      ed[i] = c[0] * k; ed[i + 1] = c[1] * k; ed[i + 2] = c[2] * k; ed[i + 3] = 1;
    }
    const et = new THREE.DataTexture(ed, ew, eh, THREE.RGBAFormat, THREE.FloatType); et.mapping = THREE.EquirectangularReflectionMapping; et.magFilter = et.minFilter = THREE.LinearFilter; et.wrapS = THREE.RepeatWrapping; et.needsUpdate = true;
    S.environment = new THREE.PMREMGenerator(R).fromEquirectangular(et).texture;

    const load = (u: string, srgb: boolean, rep = true) => new Promise<THREE.Texture | null>((ok) => {
      new THREE.TextureLoader().load(u, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, () => ok(null));
    });
    const atlas = await load(`/textures/${o.season === 'autumn' ? 'leaves_autumn' : 'leaves'}.webp`, true, false);
    const man = await fetch('/textures/manifest.json').then((r) => (r.ok ? r.json() : null)).catch(() => null) as { layers: Record<string, { metres: number; mean: RGB; rough: number }> } | null;
    const table = materialTable(), mats = new Map<number, THREE.Material>(), wantTex = new Set<string>();
    for (const it of sc.items) for (const m of new Set(it.geo.mat)) { const t = table[m]?.tex; if (t) wantTex.add(t); }
    for (const t of ['concrete', 'asphalt', 'grass']) wantTex.add(t);
    const layers = new Map<string, { c: THREE.Texture | null; n: THREE.Texture | null; metres: number; mean: RGB }>();
    await Promise.all([...wantTex].map(async (t) => { const m = man?.layers[t]; layers.set(t, { c: m ? await load(`/textures/pbr/${t}_c.webp`, true) : null, n: m ? await load(`/textures/pbr/${t}_n.webp`, false) : null, metres: m?.metres ?? 1, mean: m?.mean ?? [1, 1, 1] }); }));
    const lin = (c: RGB): RGB => { const k = new THREE.Color().setRGB(...c, THREE.SRGBColorSpace); return [k.r, k.g, k.b]; };
    const litSet = new Set(sc.lit ?? [Emit.Always, Emit.Night, Emit.Interior, Emit.Neon, Emit.SigRed, Emit.SigWalk]);

    const make = (d: Mat | undefined): THREE.Material => {
      if (!d) return new THREE.MeshBasicMaterial({ color: 0xff00ff });
      const m = new THREE.MeshPhysicalMaterial(), c = lin(d.color);
      m.roughness = d.rough; m.metalness = d.metal ?? 0; m.color.setRGB(...c);
      if (d.glass) { m.metalness = 0; m.roughness = 0.03; m.color.setRGB(0.012, 0.016, 0.018); m.ior = 1.9; }
      if (d.coat) { m.clearcoat = d.coat; m.clearcoatRoughness = 0.06; }
      const l = d.tex ? layers.get(d.tex) : undefined;
      if (l?.c) {
        const rep = 1 / (d.texSize ?? l.metres);
        m.map = l.c.clone(); m.map.repeat.set(rep, rep); m.map.needsUpdate = true;
        m.color.setRGB(c[0] / l.mean[0], c[1] / l.mean[1], c[2] / l.mean[2]);
        if (l.n) { m.normalMap = l.n.clone(); m.normalMap.repeat.set(rep, rep); m.normalMap.needsUpdate = true; }
      }
      if (d.atlas === 'leaves' && atlas) { m.map = atlas; m.alphaTest = Number(o.cut ?? 0.5); m.specularIntensity = 0.35; m.envMapIntensity = 0.25; }
      if (d.emissive) {
        const on = litSet.has(d.channel ?? Emit.Always) && (night || (d.channel !== Emit.Night && d.channel !== Emit.Interior && d.channel !== Emit.Neon));
        m.emissive.setRGB(...lin(d.emissive)); m.emissiveIntensity = on ? (d.emit ?? 1) * (night ? 0.06 : 0.6) : 0;
      }
      const leafy = d.translucent !== undefined || d.atlas;
      if (leafy) {
        m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide;
        m.onBeforeCompile = (s) => {
          // bent normals point out of the crown: never flip them, and let some light through from behind
          s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', d.atlas ? 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
            
            .replace('#include <lights_physical_pars_fragment>', CH.lights_physical_pars_fragment!.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );\n reflectedLight.directDiffuse += saturate( - dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseContribution * vec3( 1.25, 1.35, 0.6 ) ) * ${(d.translucent ?? 0).toFixed(3)};`));
        };
      }
      return m;
    };
    const getMat = (id: number) => { let m = mats.get(id); if (!m) mats.set(id, (m = make(table[id]))); return m; };

    let tris = 0; const box = new THREE.Box3(), cache = new Map<Geo, { g: THREE.BufferGeometry; m: THREE.Material[] }>();
    for (const it of sc.items) {
      const g = it.geo; let e = cache.get(g);
      if (!e) {
        g.validate('preview');
        const bg = new THREE.BufferGeometry(), by = new Map<number, number[]>();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
        for (let t = 0; t < g.idx.length; t += 3) { const id = g.mat[g.idx[t]!]!; let l = by.get(id); if (!l) by.set(id, (l = [])); l.push(g.idx[t]!, g.idx[t + 1]!, g.idx[t + 2]!); }
        const idx: number[] = [], ms: THREE.Material[] = []; for (const [id, l] of by) { bg.addGroup(idx.length, l.length, ms.length); for (const i of l) idx.push(i); ms.push(getMat(id)); }
        bg.setIndex(idx); e = { g: bg, m: ms }; cache.set(g, e);
      }
      const mesh = new THREE.Mesh(e.g, e.m); mesh.position.set(it.x ?? 0, it.y ?? 0, it.z ?? 0); mesh.rotation.y = it.yaw ?? 0; mesh.scale.setScalar(it.s ?? 1); mesh.castShadow = mesh.receiveShadow = true;
      S.add(mesh); mesh.updateMatrixWorld(); box.expandByObject(mesh); tris += g.triangleCount;
    }
    if (sc.ground !== 'none') {
      const kind = sc.ground ?? 'sidewalk', l = layers.get(kind === 'sidewalk' ? 'concrete' : kind)!, base: RGB = kind === 'grass' ? [0.27, 0.36, 0.15] : kind === 'asphalt' ? [0.22, 0.22, 0.225] : [0.56, 0.55, 0.53], c = lin(base);
      const gm = new THREE.MeshStandardMaterial({ roughness: 0.92 }); gm.color.setRGB(...c);
      if (l.c) { gm.map = l.c.clone(); gm.map.repeat.set(1 / l.metres, 1 / l.metres); gm.map.needsUpdate = true; gm.color.setRGB(c[0] / l.mean[0], c[1] / l.mean[1], c[2] / l.mean[2]); }
      const E = 400, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-E, 0, E, E, 0, E, E, 0, -E, -E, 0, -E], 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute([-E, E, E, E, E, -E, -E, -E], 2)); pg.setIndex([0, 1, 2, 0, 2, 3]);
      const p = new THREE.Mesh(pg, gm); p.position.y = -0.0015; p.receiveShadow = true; S.add(p);
    }
    const ctr = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2 + 0.5;
    const L = new THREE.DirectionalLight(0xffffff, 1); L.castShadow = true; L.shadow.mapSize.set(4096, 4096); L.shadow.radius = 1; L.target.position.copy(ctr); S.add(L, L.target);
    Object.assign(L.shadow.camera, { left: -rad, right: rad, top: rad, bottom: -rad, near: 0.1, far: rad * 4 }); L.shadow.bias = -0.0004; L.shadow.normalBias = rad * 0.0009; L.shadow.autoUpdate = false;
    const hemi = new THREE.HemisphereLight(0x000000, 0xffffff, night ? 0.012 : 2.2); hemi.groundColor.setRGB(1, 0.97, 0.92); S.add(hemi);

    // background quad
    const bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2);
    const mkQuad = (fs: string, u: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, blending, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: fs }))); return s; };
    const skyU = { inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, k: { value: night ? 0.012 : 1 }, oc: { value: overcast ? 1 : 0 } };
    const skyScene = mkQuad('varying vec2 vUv; uniform mat4 inv; uniform vec3 eye; uniform float k; uniform float oc; void main(){ vec4 p = inv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(p.xyz / p.w - eye); float t = pow(max(d.y, 0.0), 0.42); vec3 c = mix(vec3(1.25,1.42,1.6), vec3(0.34,0.62,1.2), t); c = mix(c, vec3(1.5), oc); if (d.y < 0.0) c = vec3(0.8); gl_FragColor = vec4(c * k, 1.0); }', skyU);

    const cols = sc.cols ?? Math.ceil(Math.sqrt(sc.views.length)), rows = Math.ceil(sc.views.length / cols), tw = Math.floor(W / cols), th = Math.floor(H / rows);
    const rtOpt = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
    const frame = new THREE.WebGLRenderTarget(tw, th, rtOpt), acc = sc.views.map(() => new THREE.WebGLRenderTarget(tw, th, { ...rtOpt, depthBuffer: false }));
    const addU = { t: { value: frame.texture } }, addScene = mkQuad('varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }', addU, THREE.CustomBlending);
    const am = (addScene.children[0] as THREE.Mesh).material as THREE.ShaderMaterial; am.blendSrc = am.blendDst = THREE.OneFactor; am.blendEquation = THREE.AddEquation;
    const cams = sc.views.map((v) => { const c = new THREE.PerspectiveCamera(v.fov ?? 45, tw / th, 0.05, 2000); c.position.set(...v.eye); c.lookAt(...v.at); c.updateMatrixWorld(); return c; });
    for (const a of acc) { R.setRenderTarget(a); R.setClearColor(0, 0); R.clear(); }

    const N = Number(o.samples ?? 96), rnd = rng(5), nSun = overcast || night ? 0 : Math.round(N * 0.4), nSky = N - nSun;
    for (let i = 0; i < N; i++) {
      let d: V3, col: RGB;
      if (i < nSun) {
        const a = rnd() * 6.283, q = 0.012 * Math.sqrt(rnd()); d = [sd[0] + Math.cos(a) * q, sd[1], sd[2] + Math.sin(a) * q];
        col = SUN.map((c) => (c * N) / nSun) as RGB;
      } else {
        const j = i - nSun, y = (j + rnd()) / nSky, a = j * 2.39996323 + rnd() * 0.5, s = Math.sqrt(1 - y * y); d = [s * Math.cos(a), Math.max(0.02, y), s * Math.sin(a)];
        const k = overcast ? ([1.5, 1.5, 1.5] as RGB) : sky(d, night); col = k.map((c) => (c * Math.PI * 2 * N) / nSky) as RGB;
      }
      L.position.set(ctr.x + d[0] * rad * 2, ctr.y + d[1] * rad * 2, ctr.z + d[2] * rad * 2); L.color.setRGB(...col); L.updateMatrixWorld(); L.shadow.needsUpdate = true;
      sc.views.forEach((_, vi) => {
        const c = cams[vi]!; c.setViewOffset(tw, th, rnd() - 0.5, rnd() - 0.5, tw, th); c.updateProjectionMatrix();
        skyU.inv.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); skyU.eye.value.copy(c.position);
        R.setRenderTarget(frame); R.clear(); R.render(skyScene, bgCam); R.render(S, c);
        R.setRenderTarget(acc[vi]!); R.render(addScene, bgCam);
      });
      if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0));
    }
    // tone map each tile to the canvas
    const tmU = { t: { value: null as THREE.Texture | null }, e: { value: (Number(o.exposure ?? 0) || (night ? 9 : 0.27)) / N } };
    const tm = mkQuad('varying vec2 vUv; uniform sampler2D t; uniform float e; vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; } void main(){ vec3 c = texture2D(t, vUv).rgb * e * 1.25; mat3 i = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777); mat3 o = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602); c = clamp(o * rrt(i * c), 0.0, 1.0); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0); }', tmU);
    R.setRenderTarget(null); R.setClearColor(0xffffff, 1); R.clear();
    sc.views.forEach((_, vi) => { tmU.t.value = acc[vi]!.texture; R.setViewport((vi % cols) * tw, H - (Math.floor(vi / cols) + 1) * th, tw - 2, th - 2); R.render(tm, bgCam); });
    window.__info = `${sc.items.length} items, ${tris} tris, built in ${tBuild.toFixed(0)} ms, rendered in ${(performance.now() - t0 - tBuild).toFixed(0)} ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => { window.__done = true; }));
  } catch (e) { window.__fail = String((e as Error)?.stack ?? e); }
}
