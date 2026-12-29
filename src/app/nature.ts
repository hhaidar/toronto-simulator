/** Animals and plants: loads them, keeps them moving. */
import { DEVICE } from '../shared/device.ts';
import { rest } from '../shared/breathe.ts';
import type * as pc from 'playcanvas';
import type { EnvState } from '../shared/env.ts';
import type { Packer } from '../render/bc.ts';
import type { Renderer } from '../render/renderer.ts';
import { at } from '../shared/at.ts';
import { landBase, landNow } from '../shared/rise.ts';
import { LAND_FINE } from '../shared/sheets.ts';
import { hire, inTurn } from '../shared/room.ts';
import type { Wildlife } from '../sim/wildlife.ts';
import type { Ground, PackedBeast } from '../workers/nature.ts';
import { COATS } from '../models/animals/count.ts';
import { Critters, type Hand } from '../world/critters.ts';
import { Flora, type PlantModel } from '../world/flora.ts';
import { Flutter } from '../world/flutter.ts';
import type { GroundData } from '../world/ground.ts';
import { bedsOf } from '../world/tree-beds.ts';
import { emptyPlanters, type Planted, type TreeBed } from '../world/planting.ts';
import { Trunks } from '../world/trunks.ts';
import { Turf } from '../world/turf.ts';
import { loadImages } from './jobs.ts';

const job = <T>(name: string, arg?: unknown, /** what it needs besides, but not at once */ later?: Promise<Ground>): Promise<T> => inTurn(() => new Promise<T>((ok, fail) => {
  const w = hire(at('/workers/nature.js'), { type: 'module' }), end = () => w.terminate();
  w.onmessage = (e: MessageEvent<{ value: T; error?: string }>) => { end(); if (e.data.error) fail(new Error(e.data.error)); else ok(e.data.value); }; w.onerror = (e) => { end(); fail(new Error(`${name} worker: ${e.message}`)); }; w.postMessage({ job: name, arg, page: document.baseURI }); void later?.then((ground) => w.postMessage({ ground }));
}));
/** The city is still a city if one of these fails. */
const spare = async <T>(what: string, p: Promise<T>): Promise<T | null> => { try { return await p; } catch (err) { console.warn(`${what} were left out:`, err); return null; } };

interface NatureParts { beasts: Promise<{ models: PackedBeast[]; coats: ImageBitmap[] } | null>; plants: Promise<PlantModel[] | null>; planted: Promise<Planted | null> }
/** What the world lends to the animals: the lake they swim on and the people who hold the leads. */
interface Lake { surfaceAt(x: number, z: number): number }
interface People { grip(who: number, socket: string, out: [number, number, number]): boolean; readonly giving: readonly { slot: number; share: number }[] }
const wildOf = (sim: object | null): Wildlife | null => (sim as { wild?: Wildlife } | null)?.wild ?? null;

/** Begins before there is any ground, on computers; phones and tablets have no memory for that. */
export function lookRound(seed: number): { planted: Promise<Planted>; laid: (g: Ground) => void } { let laid!: (g: Ground) => void; const p = new Promise<Ground>((ok) => { laid = ok; }), planted = job<Planted>('planting', { seed }, p); planted.catch(() => {}); return { planted, laid }; }

export class Nature {
  critters: Critters | null = null; flora: Flora | null = null; turf: Turf | null = null; flutter: Flutter | null = null;
  /** Where squirrels climb; World fills it while it places the trees. */ readonly trunks: Trunks;
  /** For birds, set by World: height of the roofs, canopies and bridges, and street lamps with something else in their place. */ sky: ((x: number, z: number) => number) | null = null; otherLamp: ((i: number) => boolean) | null = null;
  private readonly parts: NatureParts; private r!: Renderer; private people: People | null = null;
  /** Starts loading in the background: models from workers, coats as pictures, and where everything is planted. */
  constructor(ground: GroundData, seed: number, trees: number, ahead: ReturnType<typeof lookRound> | null = null) {
    this.trunks = new Trunks(trees); this.parts = {
      beasts: spare('animals', Promise.all([job<PackedBeast[]>('animals'), loadImages(Array.from({ length: COATS }, (_, i) => `/textures/nature/coat_${String(i).padStart(2, '0')}.webp`))]).then(([models, coats]) => { if (coats.some((c) => !c)) throw new Error('a coat is missing, run: bun tools/nature/coats.ts'); return { models, coats: coats as ImageBitmap[] }; })),
      // The planting worker rebuilds the whole map for flower beds and individual blades of grass.
      // Phones keep the lawn surfaces, the street trees and the walls of the planters (see build).
      plants: DEVICE === 'phone' ? Promise.resolve(null) : spare('plants', job<PlantModel[]>('plants')),
      planted: DEVICE === 'phone' ? Promise.resolve(null) : spare('plants', (() => { const a = ahead ?? lookRound(seed); a.laid({ beds: bedsOf(ground), land: LAND_FINE && landBase() !== null ? landNow() : null }); return a.planted; })()),
    };
  }
  /** Before the first picture: adds everything to the layers. */
  async build(pack: Packer, r: Renderer, sim: object | null): Promise<void> {
    const { device } = pack, wild = wildOf(sim), [beasts, plants, planted] = await Promise.all([this.parts.beasts, this.parts.plants, this.parts.planted]); this.r = r; if (wild) { wild.bark = this.trunks; wild.sky = this.sky; wild.flocks.otherLamp = this.otherLamp; }
    await rest(); if (beasts && wild) this.critters = new Critters(device, r, beasts.models, pack.pictures('coats', beasts.coats, { wrap: true, aniso: 4 }), wild.state.n); await rest(); if (plants && planted) { this.flora = new Flora(device, r, plants, planted); await rest(); this.flutter = new Flutter(device, r, plants, planted); } else { const bare = emptyPlanters(); if (bare.soil.length) this.flora = new Flora(device, r, [], bare); }
    // blades keep off kerbs and walls with the map that the ground uses, see ground-render.ts
    await rest(); const edges = r.gLayer.meshInstances.map((m) => (m.material as pc.Material).getParameter('edges') as { data?: pc.Texture } | undefined).find((p) => p?.data)?.data; if (planted && edges) this.turf = new Turf(device, r, planted.lawns, edges); else if (DEVICE !== 'phone') console.warn('standing grass was left out');
  }
  update(env: EnvState, dt: number, cam: { x: number; y: number; z: number }, lodScale: number, sim: object | null, lake: Lake | null, people: People | null): void {
    const wild = wildOf(sim), r = this.r; this.people = people; if (this.critters) this.critters.share = this.share; if (wild) this.critters?.update(wild.state, dt, cam, r.planes, lodScale, r.cascades, lake?.surfaceAt ?? null, this.hand); this.flora?.update(env.season, cam, r.planes, lodScale); this.turf?.update(cam, r.planes); this.flutter?.update(env, cam);
  }
  /** How much is drawn of whoever holds a lead, see `Crowd.giving`. */
  private readonly share = (who: number): number => { for (const g of this.people?.giving ?? []) if (g.slot === who) return g.share; return 1; };
  /** Where the hand is that holds a dog's lead; some movements have a fist made for it. */
  private readonly hand: Hand = (who, side, out) => { const p = this.people; return !!p && ((side > 0 && (p.grip(who, 'leash', out) || p.grip(who, 'rightHand', out))) || p.grip(who, 'leftHand', out) || p.grip(who, 'rightHand', out)); };
}
