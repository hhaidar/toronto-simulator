/**
 * Who drives into whom? Looks at every vehicle that the visitor has had to do with (pushed, taken, on its way back into traffic, and for a while after it has got there) in every step of
 * the simulation, and writes down each time it begins to be inside another one or somebody on foot: what both of them were doing, how fast, and how deep it gets.
 */
import { DIMS, VT } from '../../src/sim/index.ts';

export interface Box { x: number; z: number; yaw: number; hl: number; hw: number }
/** How deep two boxes are in each other, m. */
export const lap = (a: Box, b: Box): number => { const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), dx = b.x - a.x, dz = b.z - a.z; let least = 9; for (const [x, z] of [[-as, -ac], [ac, -as], [-bs, -bc], [bc, -bs]] as const) { const g = Math.abs(x * -as + z * -ac) * a.hl + Math.abs(x * ac - z * as) * a.hw + Math.abs(x * -bs + z * -bc) * b.hl + Math.abs(x * bc - z * bs) * b.hw - Math.abs(x * dx + z * dz); least = Math.min(least, g); } return Math.max(0, least); };
/** What is left of a vehicle when so much of its nose and tail is pressed in. */
export const cropped = <T extends Box>(b: T, q: readonly [number, number] | null | undefined): T => { if (!q) return b; const m = (q[1] - q[0]) / 2, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return { ...b, x: b.x - s * m, z: b.z - c * m, hl: b.hl - (q[0] + q[1]) / 2 }; };
const NAME = Object.fromEntries(Object.entries(VT).map(([k, v]) => [v, k.toLowerCase()]));
interface Seen extends Box { id: number; type: number; y: number; v: number; what: string; mine: boolean }
export interface Case { a: string; b: string; deep: number; first: number; from: number; until: number; at: string; people: boolean }

export class Witness {
  readonly cases: Case[] = []; private readonly open = new Map<string, Case>(); /** Until when somebody who is back in traffic is looked at. */ private readonly back = new Map<number, number>(); private last = new Map<number, Seen>(); private readonly before = new Set<string>(); private feet = new Map<number, [number, number]>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private readonly sim: any, /** Deeper than this is a case, m. */ private readonly limit = 0.05) {}
  private what(id: number): string {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = this.sim, o = s.own.list.find((q: any) => q.id === id); if (o) { const T = s.takeover.trips.get(id); return o.mine ? 'the visitor' : o.loose ? 'pushed, slides' : o.driven ? `on its way back, ${T ? (T.phase === 0 ? 'thinks' : `${T.s.toFixed(1)}/${((T.way.n - 1) * 0.35).toFixed(1)} m, ${T.way.dir[Math.min(T.way.n - 1, Math.floor(T.s / 0.35))] > 0 ? 'forwards' : 'backwards'}, tries ${T.tries}${T.round ? ', round' : ''}, waits ${T.wait.toFixed(0)}`) : '?'}` : 'left standing'; }
    if (id >= 0xc0000000) return 'building site'; if (id >= 0x80000000) return 'parked'; const t = s.traffic; for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.id[v] === id) return `traffic${this.back.has(id) ? ' (was away)' : ''}, lateral ${t.latA[v].toFixed(1)}`; return 'traffic';
  }
  /** After every step. */
  look(): void {
    const s = this.sim, V = s.vehicles, now = s.ctx.clock as number, list: Seen[] = [], F = s.folk; for (let i = 0; i < V.count; i++) { const d = DIMS[V.type[i]]!; list.push(cropped({ id: V.id[i], type: V.type[i], x: V.x[i], y: V.y[i], z: V.z[i], yaw: V.yaw[i], hl: d.length / 2, hw: d.width / 2, v: V.speed[i], what: '', mine: false }, s.own.list.find((o: { id: number }) => o.id === V.id[i])?.short)); }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const own = new Set<number>(s.own.list.map((o: any) => o.id)); for (const o of s.own.list) { if (o.from) this.back.set(o.from.id, now + 6); } for (const [id, t] of this.back) if (t < now) this.back.delete(id); const hot = list.filter((q) => own.has(q.id) || this.back.has(q.id)), touched = new Set<string>();
    const note = (key: string, a: Seen, b: string, deep: number, people: boolean): void => { touched.add(key); let c = this.open.get(key); if (!c) { const w = this.last.get(a.id); c = { a: `${NAME[a.type]} (${this.what(a.id)}, ${(w?.v ?? a.v).toFixed(1)} m/s)`, b, deep, first: deep, from: now, until: now, at: `${a.x.toFixed(1)}, ${a.z.toFixed(1)}`, people }; this.open.set(key, c); this.cases.push(c); } c.deep = Math.max(c.deep, deep); c.until = now; };
    for (const a of hot) for (const b of list) { if (a === b || (hot.includes(b) && b.id < a.id) || Math.abs(a.y - b.y) > 2 || Math.abs(a.x - b.x) > 16 || Math.abs(a.z - b.z) > 16 || b.type === VT.Ferry || b.type === VT.Sailboat || b.type === VT.Airliner) continue; const g = lap(a, b); if (g > this.limit) { const from = s.own.list.find((o: any) => o.id === a.id)?.from?.id, w0 = from === undefined || this.last.has(a.id) ? undefined : this.last.get(from), w1 = this.last.get(b.id), was = w0 && w1 ? lap(w0, w1) : 0; if (was > this.limit) this.before.add(`${a.id} ${b.id}`); if (this.before.has(`${a.id} ${b.id}`)) continue; /* (they were like that in traffic, before anybody touched them) */ note(`${a.id} ${b.id}`, a, `${NAME[b.type]} (${this.what(b.id)}, ${b.v.toFixed(1)} m/s${this.last.has(b.id) ? '' : ', was not there before'})`, g, false);  } }
    for (const a of hot) if (Math.abs(a.y) < 1.5) for (let j = 0; j < F.n; j++) if (Math.abs(F.y[j] - a.y) < 1.4 && Math.abs(F.x[j] - a.x) < 8 && Math.abs(F.z[j] - a.z) < 8) { const dx = F.x[j] - a.x, dz = F.z[j] - a.z, S = Math.sin(a.yaw), C = Math.cos(a.yaw), g = Math.min(a.hl - Math.abs(-S * dx - C * dz), a.hw - Math.abs(C * dx - S * dz)); if (g > 0.03) { const w = this.feet.get(F.id[j]); note(`${a.id} p${F.id[j]}`, a, `somebody on foot (${F.speed[j].toFixed(1)} m/s, doing ${F.st[j]}/${F.act[j]}, height ${F.y[j].toFixed(1)}${w ? `, came ${Math.hypot(F.x[j] - w[0], F.z[j] - w[1]).toFixed(2)} m in this step` : ', was not there before'})`, g, true); } }
    for (const [k] of this.open) if (!touched.has(k)) this.open.delete(k); this.last = new Map(list.map((q) => [q.id, q])); this.feet = new Map(); for (let j = 0; j < F.n; j++) this.feet.set(F.id[j], [F.x[j], F.z[j]]);
  }
  tell(): string[] { return this.cases.map((c) => `${c.a} and ${c.b}: ${(c.first * 100).toFixed(0)} cm at first, ${(c.deep * 100).toFixed(0)} cm at most, for ${(c.until - c.from).toFixed(1)} s, at ${c.at}, clock ${c.from.toFixed(1)}`); }
}
