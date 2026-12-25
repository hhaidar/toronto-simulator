/** Ferries, water taxis and sails on the lake: where they are (courses.ts), how they ride the waves, their lights and their wakes. */
import * as pc from 'playcanvas';
import type { EnvState } from '../../shared/env.ts';
import { LAKE_Y } from '../../shared/geo-ref.ts';
import { storage, upload } from '../gpu.ts';
import { rawMesh, wgslMaterial } from '../material.ts';
import { courses, SIZE, type Course, type Kind } from './courses.ts';
import { motorBoat, motorBoatFar } from './craft.ts';
import type { Shell } from './shell.ts';
import { ferry, ferryFar, ferryFolk, schooner, shuttle, taxi, tour, tourFar, tourFolk, yacht } from './vessels.ts';
import type { Wakes } from './wakes.ts';
import type { Sea } from './waves.ts';
import { ATTRS, glowing, LAYOUT, Lights } from './works.ts';
import worksSrc from './works.wgsl' with { type: 'text' };

/** x, y, z on board, size, red, green, blue, strength, seconds between flashes, share lit. The green and red ones change sides when a ferry goes the other way. */
type Lamp = readonly [number, number, number, number, number, number, number, number, number, number];
const side = (x: number, y: number, z: number, k: number): Lamp[] => [[x, y, z, 0.14, 0.05, 1, 0.3, k, 0, 1], [x, y, -z, 0.14, 1, 0.05, 0.03, k, 0, 1]], white = (x: number, y: number, z = 0, k = 40, size = 0.16): Lamp => [x, y, z, size, 1, 0.95, 0.86, k, 0, 1], warm = (x: number, y: number, z: number, k = 20): Lamp => [x, y, z, 0.2, 1, 0.72, 0.42, k, 0, 1];
interface Look { near: () => Shell; far?: () => Shell; /** people out on deck, as long as it is dry */ folk?: () => Shell; /** metres at which the simpler model takes over */ swap: number; reach: number; radius: number; up: number; /** how much of the waves it follows */ ride: number; /** see Wakes.add */ foam: number; wave: number; /** the deck its lamps light at night: from, to, metres fore and aft, how much */ deck: [number, number, number, number]; lamps: Lamp[] }
const LOOKS: Record<Kind, Look> = {
  ferry: { near: ferry, far: ferryFar, folk: ferryFolk, swap: 520, reach: 9000, radius: 22, up: 6, ride: 0.22, foam: 1, wave: 0.0085, deck: [4.5, 7.03, 12.4, 0.55], lamps: [...side(8.6, 9.9, 1.9, 46), white(2.6, 14.3), white(-17.2, 5.9, 0, 22), warm(12.4, 6.85, 3.6), warm(12.4, 6.85, -3.6), warm(-12.4, 6.85, 3.6), warm(-12.4, 6.85, -3.6), [2.6, 13.4, 0, 0.12, 1, 0.05, 0.03, 26, 0, 1]] },
  shuttle: { near: shuttle, swap: 1e9, reach: 5000, radius: 17, up: 5, ride: 0.25, foam: 0.75, wave: 0.010, deck: [1.35, 4.05, 13, 0.4], lamps: [...side(2.2, 9.0, 2.6, 40), white(0, 12.5), warm(7, 4.6, 3.4), warm(-7, 4.6, 3.4), warm(7, 4.6, -3.4), warm(-7, 4.6, -3.4), [0, 11.6, 0, 0.16, 1, 0.55, 0.08, 60, 1.6, 0.45]] },
  tour: { near: tour, far: tourFar, folk: tourFolk, swap: 380, reach: 7000, radius: 14, up: 4, ride: 0.4, foam: 0.8, wave: 0.0075, deck: [4.15, 6.12, 11, 0.42], lamps: [...side(5.6, 6.5, 1.2, 40), white(1.2, 10.3), white(-11.4, 5.4, 0, 18)] },
  taxi: { near: taxi, swap: 1e9, reach: 2600, radius: 6, up: 1.5, ride: 0.75, foam: 1.15, wave: 0.0030, deck: [0.9, 2.73, 4, 0.3], lamps: [...side(2.2, 2.95, 0.6, 30), white(-3.4, 3.5, 0, 26, 0.12)] },
  cruiser: { near: motorBoat, far: motorBoatFar, swap: 240, reach: 2600, radius: 5, up: 1, ride: 0.75, foam: 1.1, wave: 0.0032, deck: [0, 1, 1, 0], lamps: [] },
  sloop: { near: yacht, far: () => yacht(true), swap: 330, reach: 9000, radius: 8, up: 5, ride: 0.7, foam: 0.42, wave: 0.0085, deck: [0, 1, 1, 0], lamps: [] },
  schooner: { near: schooner, far: () => schooner(true), swap: 620, reach: 9000, radius: 25, up: 11, ride: 0.25, foam: 0.7, wave: 0.0190, deck: [1.9, 3.9, 15, 0.2], lamps: [...side(12, 3.4, 3.2, 26), white(-19, 3.6, 0, 20)] },
};
const KINDS = Object.keys(LOOKS) as Kind[], ROWS = 8;
const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

interface Boat { c: Course; kind: Kind; look: Look; /** 0..1: who stays in first when the weather turns */ rank: number; hue: number; out: boolean; seen: boolean; swing: number; heel: number; flutter: number }
export class Boats {
  readonly parts: pc.MeshInstance[] = [];
  private readonly fleet: Boat[]; private readonly data: Float32Array; private readonly buf: pc.StorageBuffer; private readonly models: Record<Kind, { mi: pc.MeshInstance; list: Uint32Array; buf: pc.StorageBuffer; n: number }[]>;
  private readonly lamps: Float32Array; private readonly glow: { mi: pc.MeshInstance; list: pc.StorageBuffer }; private readonly o = new Float64Array(6); private hour = -1; private shown = false;

  /** `calm`: share of the long waves that gets into this corner of the harbour, 0..1. */
  constructor(device: pc.GraphicsDevice, bind: Record<string, unknown>, private readonly sea: Sea, private readonly wakes: Wakes, private readonly calm: (x: number, z: number) => number) {
    this.fleet = courses().map((c, i) => ({ c, kind: c.kind, look: LOOKS[c.kind], rank: (i * 0.618034 + 0.2) % 1, hue: (i * 0.381966 + 0.13) % 1, out: false, seen: false, swing: 0, heel: 0, flutter: 0 }));
    this.data = new Float32Array(this.fleet.length * ROWS * 4); this.buf = storage(device, this.data);
    const mat = wgslMaterial('Fleet', worksSrc, { attributes: ATTRS, cull: pc.CULLFACE_NONE, defines: { FLEET: true } }); for (const k in bind) mat.setParameter(k, bind[k] as any);
    const model = (s: Shell, n: number, deck: number[]) => { const { v, idx, count } = s.arrays, mi = new pc.MeshInstance(rawMesh(device, v, LAYOUT, count, idx, [-9000, -5, -9000], [9000, 40, 9000]), mat, new pc.GraphNode('Boats')), list = new Uint32Array(n), buf = storage(device, list); mi.cull = false; mi.visible = false; mi.setInstancing(true); mi.instancingCount = 0; mi.setParameter('fleet', this.buf as any); mi.setParameter('pick', buf as any); mi.setParameter('deck', deck); this.parts.push(mi); return { mi, list, buf, n: 0 }; };
    this.models = Object.fromEntries(KINDS.map((k) => { const n = this.fleet.filter((b) => b.kind === k).length, q = LOOKS[k]; return [k, n ? [q.near, q.far, q.folk].flatMap((f) => (f ? [model(f(), n, q.deck)] : [])) : []]; })) as unknown as typeof this.models;
    const L = new Lights(), total = this.fleet.reduce((a, b) => a + b.look.lamps.length, 0); for (let i = 0; i < total; i++) L.add(0, -50, 0, 0, [0, 0, 0], 0); this.lamps = new Float32Array(L.list); this.glow = glowing(device, L, bind.frame); this.parts.push(this.glow.mi); this.glow.mi.visible = false;
  }

  /** Who is out: ferries in any weather, one of them even in winter; sails only by day, and fewer when it rains. */
  private sails(b: Boat, e: EnvState): boolean {
    const summer = e.season !== 3, day = e.night < 0.35; switch (b.kind) {
      case 'shuttle': return true; case 'ferry': return summer || b === this.fleet[2]; case 'tour': return summer && e.storm < 0.6; case 'taxi': return summer && e.storm < 0.8;
      case 'schooner': return summer && e.night < 0.5 && e.storm < 0.5 && e.rain < 0.4; default: return summer && day && e.storm < 0.5 && e.wind < 14 && e.snow < 0.05 && b.rank < (e.rain > 0.2 ? 0.3 : 1) * (e.season === 1 ? 1 : 0.72);
    }
  }

  update(env: EnvState, dt: number, cam: { x: number; y: number; z: number }, P: ArrayLike<number>, seen: boolean): void {
    const { wakes, sea, data: D, o, fleet } = this; wakes.clear(); if (!seen) { if (this.shown) { for (const p of this.parts) p.visible = false; for (const b of fleet) b.seen = false; wakes.flush(); this.shown = false; } return; } this.shown = true;
    const time = env.time, first = this.hour < 0 || Math.abs(wrap(((env.hour - this.hour) / 24) * 2 * Math.PI)) > 0.1; this.hour = env.hour; for (const k of KINDS) for (const m of this.models[k]) m.n = 0;
    const lit = env.night > 0.02, dry = env.rain < 0.12 && env.snow < 0.08 && env.temperature > -6; let lamp = 0; const U = env.wind, ease = (s: number) => 1 - Math.exp(-Math.min(dt, 0.2) / s);
    fleet.forEach((b, i) => {
      const { look: q, c } = b, lampAt = lamp; lamp += q.lamps.length * 12; c.at(time, o); const x = o[0]!, z = o[1]!, yaw = o[2]!, v = o[3]!, arc = o[4]!, turn = o[5]!, dx = x - cam.x, dz = z - cam.z, dy = LAKE_Y + q.up - cam.y, d2 = dx * dx + dy * dy + dz * dz;
      let near = d2 < q.reach * q.reach; if (near) for (let k = 0; k < 20; k += 4) if (P[k]! * x + P[k + 1]! * (LAKE_Y + q.up) + P[k + 2]! * z + P[k + 3]! < -q.radius) { near = false; break; }
      const want = this.sails(b, env); if (want !== b.out && (first || !near || d2 > 9e6)) b.out = want; // nobody appears or vanishes while being looked at
      if (!b.out) { b.seen = false; if (lit) this.lamps.fill(0, lampAt, lamp); return; }
      const [long, wide] = SIZE[b.kind], ch = Math.cos(yaw), sh = Math.sin(yaw), way = 0.06; c.at(time - way, o); const ahead = (x - o[0]!) * ch + (z - o[1]!) * sh < -1e-5 ? -1 : 1;
      if (d2 < 1.6e7) wakes.add(c, time, x, z, ch * ahead, sh * ahead, arc, v, long, wide, q.foam, q.wave);
      if (!near) { b.seen = false; if (lit) this.lamps.fill(0, lampAt, lamp); return; }
      // the hull lies on the water at four points
      let up = 0, pitch = 0, roll = 0; const share = q.ride * this.calm(x, z);
      if (d2 < 8e5) { const l = long * 0.36, w = wide * 0.42, at = (a: number, s: number) => sea.heightAt(x + ch * a - sh * s, z + sh * a + ch * s), bow = at(l, 0), stern = at(-l, 0), port = at(0, -w), star = at(0, w); up = ((bow + stern + port + star) / 4) * share; pitch = Math.atan2(bow - stern, 2 * l) * share; roll = Math.atan2(port - star, 2 * w) * share * 0.8; }
      else { const t = time * 1.1 + i * 2.4; roll = Math.sin(t) * 0.012 * q.ride; pitch = Math.sin(t * 1.31 + 1) * 0.008 * q.ride; }
      if (b.kind === 'taxi' || b.kind === 'cruiser') { const f = v / 7; pitch += 0.075 * f * f; up += 0.1 * f * f; roll += Math.atan((v * turn) / 9.8) * 1.2; }
      if (b.kind === 'sloop' || b.kind === 'schooner') {
        const rel = wrap(yaw - env.windDir), off = Math.PI - Math.abs(rel), lee = Math.sin(-rel), sgn = lee > 0 ? 1 : -1, big = b.kind === 'schooner'; if (!b.seen) { b.swing = sgn * clamp(0.5 * (off - 0.5), 0.1, 1.3); b.heel = 0; }
        b.swing += (sgn * clamp(0.5 * (off - 0.5), 0.1, 1.3) - b.swing) * ease(big ? 1.6 : 0.8); b.flutter += ((off < 0.62 ? 1 : 0) - b.flutter) * ease(0.5); const press = sgn * (big ? 0.2 : 0.42) * (1 - Math.exp(-((U / 7.5) ** 2) * 1.2)) * (0.3 + 0.7 * Math.sin(Math.min(off, Math.PI * 0.62))) * (1 - b.flutter); b.heel += (press - b.heel) * (b.seen ? ease(1.4) : 1); roll += b.heel;
      }
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cb = Math.cos(roll), sb = Math.sin(roll), k = i * ROWS * 4, y = LAKE_Y + up, row = (a: number, m: number, n: number, r: number, s: number) => { D[a] = m; D[a + 1] = n; D[a + 2] = r; D[a + 3] = s; };
      if (b.seen) D.copyWithin(k + 12, k, k + 12); row(k, ch * cp, -ch * sp * cb - sh * sb, ch * sp * sb - sh * cb, x); row(k + 4, sp, cp * cb, -cp * sb, y); row(k + 8, sh * cp, -sh * sp * cb + ch * sb, sh * sp * sb + ch * cb, z); if (!b.seen) D.copyWithin(k + 12, k, k + 12); b.seen = true;
      row(k + 24, b.swing, clamp(b.swing / 0.12, -1, 1) * (0.55 + 0.45 * smooth(1, 5, U)) * (1 - b.flutter) + b.flutter * 0.45 * Math.sin(time * 11 + i), (b.rank * 7.3) % 1, b.hue);
      const m = this.models[b.kind], far = q.far && d2 > q.swap * q.swap, u = m[far ? 1 : 0]!; u.list[u.n++] = i; if (q.folk && !far && dry) { const w = m[m.length - 1]!; w.list[w.n++] = i; }
      if (lit) q.lamps.forEach((l, j) => { const lz = j < 2 ? l[2]! * ahead : l[2]!, lx = l[0]! * (b.kind === 'ferry' && j < 2 ? ahead : 1), ly = l[1]!, a = lampAt + j * 12, L = this.lamps; L[a] = D[k]! * lx + D[k + 1]! * ly + D[k + 2]! * lz + D[k + 3]!; L[a + 1] = D[k + 4]! * lx + D[k + 5]! * ly + D[k + 6]! * lz + D[k + 7]!; L[a + 2] = D[k + 8]! * lx + D[k + 9]! * ly + D[k + 10]! * lz + D[k + 11]!; L[a + 3] = l[3]!; L[a + 4] = l[4]! * l[7]!; L[a + 5] = l[5]! * l[7]!; L[a + 6] = l[6]! * l[7]!; L[a + 7] = 0; L[a + 8] = l[8]!; L[a + 9] = l[9]!; L[a + 10] = i * 0.37; L[a + 11] = 0; });
    });
    for (const k of KINDS) for (const m of this.models[k]) { m.mi.visible = m.n > 0; m.mi.instancingCount = m.n; if (m.n) upload(m.buf, m.list, 0, m.n); }
    this.glow.mi.visible = lit; if (lit) { this.glow.mi.setParameter('clock', time % 8400); upload(this.glow.list, this.lamps); } upload(this.buf, D); wakes.flush();
  }
}
