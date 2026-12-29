/**
 * The map on the screen of the car: the streets around it as the plan of the city has them, turned so that ahead is up, with the name of the street on top. It is painted on a small canvas a
 * few times a second and only while somebody sits at the wheel; between two paintings the picture stands still, as on real ones.
 */
import * as pc from 'playcanvas';
import { m4, type V3 } from '../core/geo.ts';
import navSrc from '../render/wgsl/navigator.wgsl' with { type: 'text' };
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import type { Own } from '../sim/own.ts';
import { fetchAround } from '../ui/around.ts';
import { CityMap, type HudMapData, MAP_DAY, MAP_NIGHT, type MapInk } from '../ui/citymap.ts';
import { onBody } from './interior.ts';

/** Where a car shows its map. */
export interface Nav { /** Pose of the pane: middle, right, up, towards the driver, as from `at()` in cockpit.ts. */ m: number[]; w: number; h: number; /** Metres of city across its width. */ span?: number; /** Always light, always dark, or by the time of day. */ skin?: 'day' | 'night' | 'auto'; /** Radius of its corners, metres. */ round?: number; /** Keeps a strip of the height free at the lower edge (0..1), for buttons that belong to the cabin. */ foot?: number }

/** Pixels of a pane from left to right. */ const WIDE = 448;
/** Milliseconds between two paintings. */ const BEAT = 120;
/** Paler and calmer than the plan on the wall: on a road one only glances at it. */
const DAY: MapInk = { ...MAP_DAY, block: '#CFCBBF', paved: '#C6C1B4', yard: '#C6C1B4', street: '#FFFFFF', road: '#FFFFFF', bar: '#E3E1DA', park: '#A9CB93', water: '#8FBFE0', roof: ['#BDB6A6', '#B4AC9B', '#A99F8D', '#9C917E', '#8E8370'], tree: 'rgba(84,128,66,.22)', edge: 'rgba(52,44,32,.25)', shade: 'rgba(0,0,0,.08)' }, NIGHT: MapInk = { ...MAP_NIGHT, block: '#0A1424', paved: '#0C1729', yard: '#0C1729', street: '#31496E', road: '#31496E', park: '#10332F', water: '#061C38', roof: ['#142238', '#172740', '#1B2D49', '#203452', '#263C5C'], tree: 'rgba(70,130,110,.18)', edge: 'rgba(4,10,26,.3)' };

export class Navigator {
  private readonly mat: pc.ShaderMaterial; private readonly mi: pc.MeshInstance; private readonly canvas = document.createElement('canvas'); private readonly g = this.canvas.getContext('2d', { willReadFrequently: false })!; private plan: pc.Texture | null = null;
  private map: CityMap | null = null; private asked = false; private patch: HTMLCanvasElement | null = null; private px = 0; private pz = 0; private ps = 1; private dark = false; private beat = 0; private nav: Nav | null = null; private seen = '';
  private readonly now = [new Float32Array(4), new Float32Array(4), new Float32Array(4)] as const; private readonly was = [new Float32Array(4), new Float32Array(4), new Float32Array(4)] as const; private fresh = true;

  constructor(private readonly device: pc.GraphicsDevice, r: Renderer, private readonly data: Promise<HudMapData>) {
    this.mat = wgslMaterial('Navigator', navSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }); this.mat.setParameter('frame', r.frame.buffer as never);
    const mesh = rawMesh(device, new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), [-1, -1, -1], [1, 1, 1]);
    this.mi = new pc.MeshInstance(mesh, this.mat, new pc.GraphNode()); this.mi.cull = false; this.mi.visible = false; r.gLayer.addMeshInstances([this.mi], true);
  }

  /** The plan of the page if there is one, else one of its own. */
  private ask(): void { this.map = CityMap.made; if (this.map || this.asked) return; this.asked = true; void Promise.all([this.data, fetchAround()]).then(([d, a]) => CityMap.build(d, true, a)).then((m) => { this.map = m; }); }
  hide(): void { this.mi.visible = false; this.nav = null; this.fresh = true; }

  /** Every frame at the wheel. `night` 0..1, `street` = where one is. */
  show(nav: Nav, o: Own, night: number, street: string): void {
    if (this.nav !== nav) { this.nav = nav; this.fresh = true; this.seen = ''; const w = WIDE, h = Math.round((WIDE * nav.h) / nav.w); if (this.canvas.width !== w || this.canvas.height !== h || !this.plan) { this.canvas.width = w; this.canvas.height = h; this.plan?.destroy(); this.plan = new pc.Texture(this.device, { name: 'navigator', width: w, height: h, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, flipY: false, anisotropy: 4 }); this.mat.setParameter('plan', this.plan); } }
    const spot = (u: number, v: number): V3 => { const p: V3 = [0, 0, 0]; onBody(o, false, m4.point(nav.m, [u, v, 0.0022]), p); return p; }, a = spot(0, 0), b = spot(nav.w / 2, 0), c = spot(0, nav.h / 2);
    for (let i = 0; i < 3; i++) { this.was[i]!.set(this.now[i]!); const p = i === 0 ? a : i === 1 ? b : c; for (let k = 0; k < 3; k++) this.now[i]![k] = i ? p[k]! - a[k]! : p[k]!; } if (this.fresh || Math.hypot(this.was[0][0]! - a[0], this.was[0][2]! - a[2]) > 4) { for (let i = 0; i < 3; i++) this.was[i]!.set(this.now[i]!); this.fresh = false; }
    const M = this.mat, [O, U, V] = this.now, [o1, u1, v1] = this.was; M.setParameter('nowO', O as never); M.setParameter('nowU', U as never); M.setParameter('nowV', V as never); M.setParameter('wasO', o1 as never); M.setParameter('wasU', u1 as never); M.setParameter('wasV', v1 as never);
    const dark = nav.skin === 'night' || (nav.skin !== 'day' && night > 0.35); M.setParameter('look', [dark ? 0.8 - 0.56 * night : 0.5 - 0.35 * night, (nav.round ?? 0.006) / nav.h, nav.w / nav.h, 0]);
    const t = performance.now(); if (t - this.beat > BEAT) { this.beat = t; this.paint(nav, o, dark, street); } this.mi.visible = this.seen !== '';
  }

  private paint(nav: Nav, o: Own, dark: boolean, street: string): void {
    if (!this.map) { this.ask(); if (!this.map) return; } const what = `${o.x.toFixed(1)},${o.z.toFixed(1)},${o.yaw.toFixed(3)},${dark},${street}`; if (what === this.seen) return;
    const w = this.canvas.width, h = this.canvas.height, span = nav.span ?? 240, s = w / span, ink = dark ? NIGHT : DAY, half = Math.hypot(w, h) / 2 / s + span * 0.35;
    if (!this.patch || this.dark !== dark || this.ps !== s || Math.hypot(o.x - this.px, o.z - this.pz) > span * 0.33) { const c = (this.patch ??= document.createElement('canvas')), n = Math.ceil(half * 2 * s); c.width = c.height = n; this.map.paint(c.getContext('2d')!, o.x - half, o.z - half, n, n, s, 1, ink); this.px = o.x; this.pz = o.z; this.ps = s; this.dark = dark; }
    const g = this.g, c = Math.cos(o.yaw), q = Math.sin(o.yaw), foot = h * (nav.foot ?? 0), cx = w / 2, cy = (h - foot) * 0.64, e = h / 14, P = this.patch, r = P.width / 2; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ink.block; g.fillRect(0, 0, w, h);
    g.setTransform(c, q, -q, c, cx, cy); g.drawImage(P, -r - (o.x - this.px) * s, -r - (o.z - this.pz) * s); g.setTransform(1, 0, 0, 1, 0, 0);
    { // you: an arrow in a pale disc
      g.fillStyle = dark ? 'rgba(90,160,255,.25)' : 'rgba(30,110,230,.18)'; g.beginPath(); g.arc(cx, cy, e * 1.7, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx, cy - e); g.lineTo(cx + e * 0.72, cy + e * 0.8); g.lineTo(cx, cy + e * 0.42); g.lineTo(cx - e * 0.72, cy + e * 0.8); g.closePath(); g.lineJoin = 'round'; g.lineWidth = e * 0.34; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = dark ? '#4C9BFF' : '#1E6EE6'; g.fill();
    }
    if (street) { g.fillStyle = dark ? 'rgba(10,18,34,.86)' : 'rgba(255,255,255,.88)'; g.fillRect(0, 0, w, e * 2.3); const font = (k: number) => { g.font = `600 ${e * 1.35 * k}px "TO Text",system-ui,sans-serif`; }; font(1); const room = w - e * 1.6, long = g.measureText(street).width; if (long > room) font(Math.max(0.62, room / long)); /* (a long name on a narrow screen) */ g.textBaseline = 'middle'; g.fillStyle = dark ? '#EAF0FA' : '#1B2430'; g.fillText(street, e * 0.8, e * 1.2, room); }
    if (foot) { g.fillStyle = dark ? '#0B1220' : '#E9EBEE'; g.fillRect(0, h - foot, w, foot); }
    this.seen = what; this.plan!.setSource(this.canvas); // (uploads it, with its smaller versions)
  }
}
