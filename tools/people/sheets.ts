/** Contact sheets for tools/people/view.ts (runs in the browser). */
import { rng } from '../../src/core/geo.ts';
import { start, type Actor, type Gpu, type Tile } from './view-client.ts';

type Opts = Record<string, any>;
type Sheet = (g: Gpu, o: Opts) => { tiles: Tile[]; width: number; height: number; info?: unknown };

/** Lay tiles out in a grid. */
function grid<T>(items: T[], cols: number, w: number, h: number, make: (item: T, i: number) => Omit<Tile, 'x' | 'y' | 'w' | 'h'>): { tiles: Tile[]; width: number; height: number } {
  return { tiles: items.map((it, i) => ({ x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h, ...make(it, i) })), width: Math.min(cols, items.length) * w, height: Math.ceil(items.length / cols) * h };
}
const orbit = (at: number[], yaw: number, pitch: number, d: number): number[] => { const a = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180; return [at[0]! + Math.sin(a) * Math.cos(p) * d, at[1]! + Math.sin(p) * d, at[2]! - Math.cos(a) * Math.cos(p) * d]; };
const pick = (g: Gpu, o: Opts) => g.assets.people.map((_, i) => i).filter((i) => !o.who || (o.who as string[]).some((w) => g.assets.people[i]!.id.includes(w)));

/** Where the bind position of a bone ends up: approximated by the mean of the vertices it dominates. */
function bonePoint(g: Gpu, p: number, clip: string, phase: number, bone: number, offset?: number[]): number[] {
  const m = g.assets.people[p]!, l = m.lods[0]!, c = g.assets.clips.findIndex((q) => q.name === clip), n = g.assets.clips[c]!.frames;
  let x = 0, y = 0, z = 0, k = 0;
  for (let v = 0; v < l.vertexCount; v++) if (l.joints[v * 4] === bone && l.weights[v * 4]! > 127) { x += l.positions[v * 3]!; y += l.positions[v * 3 + 1]!; z += l.positions[v * 3 + 2]!; k++; }
  x /= k; y /= k; z /= k;
  const o = ((m.clipOffset[c]! + (Math.floor(phase * n) % n)) * g.assets.bones + bone) * 12, M = m.matrices;
  return [0, 1, 2].map((r) => M[o + r * 4]! * x + M[o + r * 4 + 1]! * y + M[o + r * 4 + 2]! * z + M[o + r * 4 + 3]! + (offset?.[r] ?? 0));
}

export const SHEETS: Record<string, Sheet> = {
  /** Everyone, from several yaws. */
  people(g, o) {
    const yaws = (o.yaws as number[]) ?? [20], items = pick(g, o).flatMap((p) => yaws.map((y) => ({ p, y })));
    const w = o.w ?? 220, h = o.h ?? 420;
    return grid(items, o.cols ?? Math.floor(2200 / w), w, h, ({ p, y }) => ({
      eye: orbit([0, 0.93, 0], y, o.pitch ?? 6, o.d ?? 6.2), at: [0, 0.93, 0], fov: o.fov ?? 19, mode: o.mode, cull: o.cull,
      actors: [{ person: p, clip: o.clip ?? g.assets.clips[0]!.name, phase: o.phase ?? 0, lod: o.lod ?? 0 }], label: `${g.assets.people[p]!.id} ${g.assets.people[p]!.height.toFixed(2)} m`,
    }));
  },
  /** Every person × LOD × yaw; opts.zoomOut draws them at the size they appear at in the street. */
  lods(g, o) {
    const yaws = (o.yaws as number[]) ?? [0, 120], items = pick(g, o).flatMap((p) => yaws.flatMap((y) => (o.lods ?? [0, 1, 2]).map((l: number) => ({ p, y, l }))));
    const w = o.w ?? 220, h = o.h ?? 420;
    return grid(items, o.cols ?? 6, w, h, ({ p, y, l }) => ({
      eye: orbit([0, o.aty ?? 0.93, 0], y, o.pitch ?? 6, o.d ?? 6.2), at: [0, o.aty ?? 0.93, 0], fov: o.fov ?? 19, mode: o.mode, cull: o.cull,
      actors: [{ person: p, clip: o.clip ?? 'walk_relaxed', phase: o.phase ?? 0, lod: l }], label: `${g.assets.people[p]!.id} LOD${l} ${g.assets.people[p]!.lods[l]!.indexCount / 3} tris`,
    }));
  },
  /** One clip, everyone (or opts.who), several yaws. */
  one(g, o) {
    const items = pick(g, o).flatMap((p) => ((o.yaws as number[]) ?? [30]).flatMap((y) => ((o.phases as number[]) ?? [0]).map((ph) => ({ p, y, ph })))), w = o.w ?? 200, h = o.h ?? 300, clip = o.clip as string;
    return grid(items, o.cols ?? 10, w, h, ({ p, y, ph }) => {
      const at = [0, o.aty ?? 0.93, 0];
      return { eye: orbit(at, y, o.pitch ?? 6, 7), at, fov: o.fov ?? 17, mode: o.mode, cull: o.cull, stage: true, actors: [{ person: p, clip, phase: ph, lod: o.lod ?? 0, prop: o.prop }], label: `${g.assets.people[p]!.id} ${clip}` };
    });
  },
  /** Rows of clips, one per person of opts.who and per yaw; columns of phases. */
  clips(g, o) {
    const who = o.who ? pick(g, o) : [0], yaws = (o.yaws as number[]) ?? [o.yaw ?? 35], names = o.clips ? (o.clips as string[]).flatMap((k) => { const all = g.assets.clips.map((c) => c.name); return all.includes(k) ? [k] : all.filter((n) => n.includes(k)); }) : g.assets.clips.map((c) => c.name);
    const cols = o.cols ?? 10, w = o.w ?? 150, h = o.h ?? 260, items = names.flatMap((n) => who.flatMap((p) => yaws.flatMap((y) => Array.from({ length: cols }, (_, k) => ({ n, p, y, k })))));
    return grid(items, cols * (o.side ?? 1), w, h, ({ n, p, y, k }) => {
      const c = g.assets.clips.find((q) => q.name === n)!, H = g.assets.people[p]!.height, at = [0, o.aty ?? H * 0.5, 0], phase = (o.from ?? 0) + ((o.span ?? 1) * k) / cols;
      return { eye: orbit(at, y, o.pitch ?? 8, 6), at, fov: o.fov ?? 19, mode: o.mode, cull: o.cull, stage: !o.bare, scroll: c.stride * phase, actors: [{ person: p, clip: n, phase, lod: o.lod ?? 0, prop: o.prop ?? (n === 'drink' ? 'glass@glass' : /^ride/.test(n) ? 'helmet@helmet' : undefined) }], label: k ? '' : `${g.assets.people[p]!.id} ${n} ${c.frames}f${c.stride ? ` ${c.stride.toFixed(2)} m` : ''}` };
    });
  },
  /** Legs from the side through one gait cycle, on a ground that scrolls by `stride`: a planted foot must stay on its grid line. */
  steps(g, o) {
    const cols = o.cols ?? 12, w = o.w ?? 160, h = o.h ?? 200, items = pick(g, o).flatMap((p) => ((o.clips as string[]) ?? ['walk_relaxed']).flatMap((n) => Array.from({ length: cols }, (_, k) => ({ p, n, k }))));
    return grid(items, cols, w, h, ({ p, n, k }) => {
      const c = g.assets.clips.find((q) => q.name === n)!, at = [0, o.aty ?? 0.42, 0];
      return { eye: orbit(at, o.yaw ?? 90, o.pitch ?? 4, 8), at, fov: o.fov ?? 7.6, mode: o.mode, cull: o.cull, scroll: c.stride * (k / cols), actors: [{ person: p, clip: n, phase: k / cols, lod: o.lod ?? 0 }], label: k ? `${k}/${cols}` : `${g.assets.people[p]!.id} ${n}` };
    });
  },
  /** Close-ups that follow a palette bone: opts.bone, clips, phases, yaws. */
  close(g, o) {
    const shots = pick(g, o).flatMap((p) => ((o.clips as string[]) ?? [g.assets.clips[0]!.name]).flatMap((c) => ((o.phases as number[]) ?? [0]).flatMap((ph) => ((o.yaws as number[]) ?? [0]).map((y) => ({ p, c, ph, y })))));
    const w = o.w ?? 260, h = o.h ?? 260;
    return grid(shots, o.cols ?? 8, w, h, ({ p, c, ph, y }) => {
      const at = bonePoint(g, p, c, ph, o.bone ?? 0, o.offset);
      return { eye: orbit(at, y, o.pitch ?? 5, o.d ?? 0.8), at, fov: o.fov ?? 20, mode: o.mode, cull: o.cull, stage: true, actors: [{ person: p, clip: c, phase: ph, lod: o.lod ?? 0, prop: o.prop }], label: `${g.assets.people[p]!.id} ${c} ${ph}` };
    });
  },
  /** A busy pavement seen by somebody standing in it, 60° field of view: levels of detail by distance, everybody in some clip. */
  crowd(g, o) {
    const r = rng(o.seed ?? 7), w = o.w ?? 1920, h = o.h ?? 1080, near = o.lod1 ?? 10, far = o.lod2 ?? 30, wide = o.wide ?? 9, long = o.long ?? 55, eye = [0, o.eye ?? 1.62, 0], actors: Actor[] = [], n = g.assets.people.length;
    const any = <T>(l: T[]): T => l[Math.floor(r() * l.length)]!, walks = ['walk_relaxed', 'walk_brisk', 'walk_feminine', 'walk_masculine', 'walk_stroll', 'phone_walk'];
    const free = (x: number, z: number, d: number) => Math.hypot(x, z) > 1.7 && actors.every((a) => Math.hypot(a.x! - x, a.z! - z) > d), last: number[] = [];
    const who = () => { let p = 0; do p = Math.floor(r() * n); while (last.includes(p)); last.push(p); if (last.length > 9) last.shift(); return p; };
    const put = (clip: string, x: number, z: number, yaw: number, person = who()) => { const female = g.assets.people[person]!.tags.includes('female'), c = clip === 'walk_feminine' && !female ? 'walk_masculine' : clip === 'walk_masculine' && female ? 'walk_feminine' : clip, d = Math.hypot(x, z); actors.push({ person, clip: c, phase: r(), x, z, yaw, lod: o.lod ?? (d < near ? 0 : d < far ? 1 : 2) }); };
    for (let k = 0; k < (o.groups ?? 5); k++) { const x = (r() - 0.5) * wide, z = -3 - r() * 24, a = r() * 6.28; if (free(x, z, 2.2)) for (const s of [1, -1]) put(any(['talk_1', 'talk_2', 'idle_2']), x + Math.sin(a) * 0.55 * s, z + Math.cos(a) * 0.55 * s, s > 0 ? a : a + Math.PI); }
    for (let k = 0; k < 4000 && actors.length < (o.n ?? 130); k++) {
      const x = (r() - 0.5) * wide, z = 1 - r() * long; if (!free(x, z, 0.95)) continue;
      if (Math.abs(x) > wide * 0.42 && r() < 0.6) put(any(['wait', 'phone_text', 'phone_call', 'idle_1', 'idle_3']), x, z, x > 0 ? Math.PI / 2 + (r() - 0.5) : -Math.PI / 2 + (r() - 0.5)); else put(r() < 0.03 ? 'jog' : any(walks), x, z, (x > 0) === (r() < 0.85) ? (r() - 0.5) * 0.2 : Math.PI + (r() - 0.5) * 0.2);
    }
    const tris = actors.reduce((s, a) => s + g.assets.people[a.person]!.lods[a.lod!]!.indexCount / 3, 0), count = [0, 1, 2].map((l) => actors.filter((a) => a.lod === l).length);
    return { tiles: [{ x: 0, y: 0, w, h, eye, at: [o.atx ?? 0, 1.5, -6], fov: o.fov ?? 60, actors, label: `${actors.length} people, LOD 0/1/2: ${count.join('/')}, ${Math.round(tris / 1000)}k triangles` }], width: w, height: h };
  },
  faces(g, o) {
    const yaws = (o.yaws as number[]) ?? [0, 40], items = pick(g, o).flatMap((p) => yaws.map((y) => ({ p, y })));
    const w = o.w ?? 260, h = o.h ?? 300;
    return grid(items, o.cols ?? Math.floor(2080 / w), w, h, ({ p, y }) => {
      const H = g.assets.people[p]!.height, at = [o.dx ?? 0, H * (o.at ?? 0.925), o.dz ?? 0];
      return { eye: orbit(at, y, o.pitch ?? 3, o.d ?? 1.6), at, fov: o.fov ?? 13, mode: o.mode, cull: o.cull, actors: [{ person: p, clip: o.clip ?? g.assets.clips[0]!.name, phase: o.phase ?? 0, lod: o.lod ?? 0 }], label: g.assets.people[p]!.id };
    });
  },
};

export async function run(name: string, opts: Opts): Promise<void> {
  const w = window as any;
  try {
    const canvas = document.getElementById('c') as HTMLCanvasElement, g = await start(canvas, '/people/');
    const make = SHEETS[name];
    if (!make) throw new Error(`no sheet ${name}; have ${Object.keys(SHEETS).join(', ')}`);
    const s = make(g, opts), labels = document.getElementById('l')!;
    w.__info = s.info ?? `${s.tiles.length} tiles ${s.width}×${s.height}`;
    w.__draw = async () => {
      await g.draw(s.tiles, s.width, s.height);
      labels.innerHTML = s.tiles.map((t) => (t.label ? `<div style="left:${t.x + 5}px;top:${t.y + 5}px">${t.label}</div>` : '')).join('');
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    };
    w.__size = [s.width, s.height];
  } catch (e) { w.__fail = String((e as Error)?.stack ?? e); }
}
export type { Actor };
