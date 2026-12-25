/** Makes the models of the Exhibition beside the main thread, near and far form of each, and finds the ways of its visitors. Started when somebody gets near while the fair stands, see world/fair.ts. */
import '../shared/awake.ts';
import { materialTable, type Mat } from '../core/materials.ts';
import { MODELS } from '../models/fair/all.ts';
import { idlers, lanes, obstacles, type Lane } from '../models/fair/ways.ts';
import { buffersOf, packGeo, type PackedGeo } from '../world/pack.ts';

/** The question: posts and trunks on the ground of the fair. */ export type FairAsk = readonly (readonly [x: number, z: number, r: number])[];
/** Several answers: first the ways, then one model after the other, in the order of MODELS. */ export type FairMade = { lanes: Lane[]; /** those who stand about: x, z, yaw, what they do */ idle: [number, number, number, number][] } | { id: string; lods: PackedGeo[]; mats: readonly Mat[]; last: boolean } | { error: string };

const scope = self as unknown as { onmessage: (e: MessageEvent<FairAsk>) => void; postMessage(m: FairMade, t?: Transferable[]): void };
scope.onmessage = (e) => {
  try { const round = obstacles(e.data), l = lanes(round); scope.postMessage({ lanes: l, idle: idlers(round, l) }); MODELS.forEach(([id, make], i) => { const lods = [packGeo(make(true)), packGeo(make(false))]; scope.postMessage({ id, lods, mats: materialTable(), last: i === MODELS.length - 1 }, lods.flatMap(buffersOf)); }); }
  catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); }
};
