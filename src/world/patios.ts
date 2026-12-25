/**
 * The patios of restaurants and bars, from public/data/patios.json: decks, rails and planters from May to October, tables set out while it is dry and
 * mild, stacked and covered otherwise, strings of bulbs in the evening. The guests and servers belong to the simulation (src/sim/posts.ts).
 */
import { ask } from '../shared/ask.ts';
import type * as pc from 'playcanvas';
import { toModel } from '../models/props/kit.ts';
import { DECK, PATIO_PIECES, PATIO_PROPS, PATIO_SETS } from '../models/props/patio.ts';
import type { Renderer } from '../render/renderer.ts';
import { at } from '../shared/at.ts';
import type { EnvState } from '../shared/env.ts';
import { patioOpen, patioSeason, type PatiosFile } from '../shared/patios-types.ts';
import { Beads, WARM } from './beads.ts';
import { Knocked, type Also, type Piece } from './knocked.ts';
import { TREE_BIT, type Objects } from './objects.ts';
import { packGeo } from './pack.ts';
import { reliefOf, type Relief } from './relief.ts';

/** What somebody on foot climbs onto; posts and umbrellas are only in the way. */
const CLIMB = new Set(['two', 'four', 'high', 'two_shut', 'four_shut', 'high_shut', 'planter', 'box', 'bar', 'deck', 'picnic', 'chair_blue', 'chair_teal', 'chair_red', 'chair_black']);
export interface PatioHost { objects: Objects; collider: { circle(x: number, z: number, r: number): void; block(shape: Relief, x: number, y: number, z: number, yaw: number): void; mark(): [number, number]; stow(from: [number, number], to: [number, number], away: boolean): void }; /** What gives way to a car. */ knocked?: Knocked | null }

/** So many single pieces there are for sets that lie about, and what kind of thing each is. */
const SPARES: Record<string, number> = { two: 6, four: 6, high: 3, chair: 30, stool: 6 }, PIECE: Record<string, Piece['id']> = { two: 'piece.table', four: 'piece.table', high: 'piece.high', chair: 'piece.chair', stool: 'piece.stool' };
interface Stood { name: string; x: number; z: number; model: number; slot: number; solid: number; from: [number, number]; to: [number, number] }

export class Patios {
  /** Models by when they are there: all season, while it is served, while it is not; heaters only when it is cool and somebody sits there. */
  private readonly sets: number[][] = [[], [], [], []];
  private bulbs: pc.MeshInstance[] = []; private now = '';
  private stow: (away: boolean) => void = () => {}; private away = false;
  private constructor(readonly file: PatiosFile) {}

  /** Null when the city has none. The models are built here, so their materials are in the table before it goes to the GPU. */
  static async load(): Promise<Patios | null> {
    try {
      const r = await ask(at('/data/patios.json')); if (!r.ok) return null; const p = new Patios((await r.json()) as PatiosFile);
      for (const id in PATIO_PROPS) p.models.set(id, toModel(`patio.${id}`, PATIO_PROPS[id]!)); for (const id in PATIO_PIECES) p.pieces.set(id, toModel(`patio.piece.${id}`, PATIO_PIECES[id]!));
      return p;
    } catch (err) { console.warn('the patios were left out:', err); return null; }
  }
  private readonly models = new Map<string, ReturnType<typeof toModel>>(); private readonly pieces = new Map<string, ReturnType<typeof toModel>>();

  /** Single chairs and tables for the few sets that a car has run into. Among the things that move, before Objects.finish(). */
  spares(obj: Objects, knocked: Knocked): void {
    for (const [look, m] of this.pieces) { const n = SPARES[look] ?? 0, first = obj.reserve(n), id = obj.addModel(m.id, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow: 40 }); for (let k = 0; k < n; k++) obj.floats[(first + k) * 16 + 1] = -100; obj.setDynamic(id, first, 0); knocked.pool(PIECE[look]!, look, id, first, n, packGeo(m.lods[1]!)); }
    this.pieces.clear();
  }

  /** Call before Objects.reserve(). */
  place(w: PatioHost, device: pc.GraphicsDevice, r: Renderer): void {
    const obj = w.objects, knocked = w.knocked, stood: Stood[] = [], ids = new Map<string, number>(), reliefs = new Map<string, Relief>(), from = w.collider.mark();
    [this.file.things, this.file.open, this.file.shut].forEach((set, when) => {
      for (const name in set) {
        const m = this.models.get(name); if (!m) continue; const s = name === 'heater' ? 3 : when, key = `${name}.${s}`;
        let id = ids.get(key); if (id === undefined) { id = obj.addModel(`${m.id}.${s}`, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow: name === 'deck' ? 0 : 40 }); ids.set(key, id); this.sets[s]!.push(id); }
        let shape = reliefs.get(name); if (!shape && CLIMB.has(name)) reliefs.set(name, (shape = reliefOf(packGeo(m.lods[Math.min(1, m.lods.length - 1)]!))));
        for (const [x, y, z, yaw] of set[name]! as [number, number, number, number][]) {
          const start = w.collider.mark(), slot = obj.place(id, { x, y, z, yaw, seed: (Math.abs(x * 7.31 + z * 3.17) % 1) || 0.5, ...(/^um_(?!shut)/.test(name) && { bits: TREE_BIT }) }); // umbrellas sway a little
          // (what is solid follows the season's arrangement: chairs stand in the same place whether they are stacked or not)
          if (name === 'deck') { knocked?.deck(x, y, z, yaw, DECK.long, DECK.wide, id); continue; } if (when !== 2) { if (shape && name !== 'rail') w.collider.block(shape, x, y, z, yaw); else if (name === 'rail') for (const o of [-0.5, 0, 0.5]) w.collider.circle(x + Math.cos(yaw) * o, z - Math.sin(yaw) * o, 0.1); else if (m.solid) w.collider.circle(x, z, m.solid); }
          if (knocked) stood.push({ name, x, z, model: id, slot, solid: shape ? 0 : m.solid, from: start, to: w.collider.mark() });
        }
      }
    });
    if (knocked) this.loose(knocked, stood);
    const to = w.collider.mark(); this.stow = (away) => w.collider.stow(from, to, away);
    const bulbs = new Beads(0.021, 46); for (const [x0, y0, z0, x1, y1, z1, sag] of this.file.festoons as [number, number, number, number, number, number, number][]) bulbs.string([x0, y0, z0], [x1, y1, z1], sag, 0.42, WARM);
    this.bulbs = bulbs.attach(device, r); this.models.clear();
  }

  /** Tells what can be knocked over. A table, the same one stacked and its umbrella stand in one place and go together. */
  private loose(knocked: Knocked, all: readonly Stood[]): void {
    for (const [id, m] of this.models) if (Knocked.knows(m.id)) knocked.learn(m.id, packGeo(m.lods[Math.min(1, m.lods.length - 1)]!)); knocked.learn('piece.stack', packGeo(this.models.get('two_shut')!.lods[1]!)); knocked.learn('piece.shade', packGeo(this.models.get('um_cream')!.lods[1]!));
    const at = new Map<string, Stood[]>(); for (const q of all) { const key = `${q.x},${q.z}`, l = at.get(key); if (l) l.push(q); else at.set(key, [q]); }
    for (const l of at.values()) {
      const table = l.find((q) => q.name in PATIO_SETS), shade = l.filter((q) => q.name.startsWith('um_')), also = (list: readonly Stood[], as?: Also['as']): Also[] => list.map((q) => ({ model: q.model, slot: q.slot, ...(as ? { as } : {}) }));
      if (table) { const set = PATIO_SETS[table.name]!.map((q): Piece => ({ id: PIECE[q.look]!, look: q.look, x: q.x, z: q.z, yaw: q.yaw })); knocked.add(`patio.${table.name}`, table.model, table.slot, table.solid, table.from, table.to, [...also(l.filter((q) => q.name === `${table.name}_shut`), 'piece.stack'), ...also(shade, 'piece.shade')], set); continue; }
      const open = shade.find((q) => !q.name.startsWith('um_shut')); if (open) knocked.add(`patio.${open.name}`, open.model, open.slot, open.solid, open.from, open.to, also(shade.filter((q) => q !== open))); for (const q of l) if (!shade.includes(q)) knocked.add(`patio.${q.name}`, q.model, q.slot, q.solid, q.from, q.to);
    }
  }

  update(env: EnvState, objects: Objects): void {
    const season = patioSeason(env.season, env.day), open = season && patioOpen(env.hour, env.rain, env.wet, env.temperature), cool = season && env.temperature < 16, lit = season && env.night > 0.05 && env.rain < 0.3, key = `${season}${open}${cool}${lit}`;
    if (key === this.now) return; this.now = key;
    if (this.away === season) this.stow((this.away = !season));
    [season, open, season && !open, cool && open].forEach((on, i) => { for (const m of this.sets[i]!) objects.setHidden(m, !on); });
    for (const s of this.bulbs) s.visible = lit;
  }
}
