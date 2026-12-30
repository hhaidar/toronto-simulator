/**
 * Draws the simulated pedestrians. A compute kernel blends each person's animation frames into a matrix palette; the
 * previous frame's palette is kept so moving limbs get correct motion vectors.
 */
import { atOnce } from '../shared/breathe.ts';
import { footFit, type FootFit } from './foot-fit.ts';
import { earFit, hatFit } from './hat-fit.ts';
import * as pc from 'playcanvas';
import { poseAt, socketGrip, type PeopleAssets, type PeopleLod, type PersonModel } from './people-assets.ts';
import { Arms, type Poser } from './arms.ts';
import { Gestures } from './gestures.ts';
import { markEyes, type Eyes } from './eyes.ts';
import { Bodies } from './bodies.ts';
import { among, styleOf } from './company.ts';
import { onTheJob, workLook } from './crew.ts';
import { Dusting } from './dusting.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { wgslMaterial } from '../render/material.ts';
import { Kernel, kernelOf, KernelPass, storage, upload } from '../render/gpu.ts';
import crowdSrc from '../render/wgsl/crowd.wgsl' with { type: 'text' };
import skinSrc from '../render/wgsl/skin.wgsl' with { type: 'text' };
import '../render/chunks.ts';
import { CAN, SPARE_CLIPS } from '../sim/spare.ts';

export interface PedView { count: number; id: Uint32Array; x: Float32Array; y: Float32Array; z: Float32Array; yaw: Float32Array; speed: Float32Array; action: Uint8Array; dist: Float32Array; look: Float32Array; flags: Uint8Array; /** what somebody is out for, sim/types.ts */ who: Uint8Array; /** whose hand somebody holds */ mate: Int16Array; /** three or four who are out together, and whom they look at, see sim/party.ts */ band: Uint16Array; mind: Int16Array; /** a parcel in both hands */ load: Uint8Array; /** how far a movement has come that has a beginning and an end */ done: Float32Array }
/** Room for the poses that `grip` works with. */ const POSES = Array.from({ length: 4 }, () => new Float32Array(12));

/** An action that only guests of a bar on a roof have (world/roof-bars.ts), 120 beats a minute. */ export const DANCE = 44, DANCES = ['dance_1', 'dance_2', 'dance_3'] as const;
/** Clips for each simulated action (walk, idle, wait, talk, phone, sit, jog). Walks are chosen per person instead. */
const ACTION_CLIPS: string[][] = [[], ['idle_1', 'idle_2', 'idle_3'], ['wait', 'idle_1', 'idle_3'], ['talk_1', 'talk_2'], ['phone_text', 'phone_call', 'phone_text'], ['sit'], ['jog'],
  // at the doors; where a movement is missing the next best one steps in
  ['queue_1', 'queue_2', 'wait', 'idle_1'], ['arms_folded', 'idle_3'], ['smoke', 'talk_1', 'idle_2'], ['lean', 'phone_text'], ['drink', 'talk_2'], ['laugh', 'talk_1'], ['ride'], ['ride_stop', 'ride'], ['board', 'idle_1'],
  // on patios
  ['sit_table', 'sit_talk', 'sit_table', 'sit'], ['sit_high', 'drink'],
  // in the street, busy at a wall or a cabinet
  ['work_counter', 'idle_1']];
/** Of these all are equally good; of the others only the first that exists counts. */ const EQUAL = 7;
/** As a flag of PedState (PFLAG.Drinks), and added to what somebody is out for: then nobody is chosen who abstains (suited() in wardrobe.ts). */ const DRINKS = 64;
const SERVE = 41, CLERK = 43, UMBRELLA = 1, SMOKES = 32, DOG = 4, TIPSY = 8, LEFT = 16, SIT = 5, LEAN = 10, RIDE = 13, CAB = 15, TABLE = 16, STOOL = 17, COURIER = 10, WORKER = 19, /* (their pattern is number 7, which nobody else has: looks.ts) */ OFFICER = 20; // whoever touches a seat, a wall or a bicycle has their true size, others vary a little
const LOD_DIST = [9, 26, 62];
/** Nobody draws at a cigarette without a break: after one loop of the clip the hand stays beside the face, where the loop begins and ends, for the rest of `every` seconds. */
const drag = (t: number, long: number, every: number): number => { const q = t % every; return q < long ? q / long : 1 + 0.1 * Math.sin((q - long) / (every - long) * Math.PI * 2 * Math.max(1, Math.round((every - long) / 6))); };

/** One corner of a body, 32 bytes. */ const CORNER = [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_UINT8, asInt: true }, { semantic: pc.SEMANTIC_ATTR11, components: 4, type: pc.TYPE_UINT8, normalize: true }];
export class Crowd {
  readonly prePass: pc.FramePass;
  private peds: pc.StorageBuffer; private vis: pc.StorageBuffer; private pal: [pc.StorageBuffer, pc.StorageBuffer];
  private f: Float32Array; private u: Uint32Array; private V: Uint32Array;
  private kernel: Kernel; private mat: pc.ShaderMaterial; private flip = 0; private count = 0;
  /** Where everybody's motion begins, the motion, and their meshes by level: the people inside shops use them too. */ readonly base: number[] = []; readonly anim: pc.StorageBuffer; readonly meshes: pc.Mesh[][] = [];
  private readonly bodies: Bodies; /** Snow on people. */ readonly dusting = new Dusting();
  private clipOf: number[][] = [];
  /** The clip for getting into a taxi and out of it, or -1. The number after the last clip stands for the same movement on the left side of the car, as in a mirror. */ private board = -1; /** At work with both hands, the head a little down. */ private counter = 0;
  /** Per person: everyday walks, and the brisk one for people in a hurry. */ private walks: number[][] = []; private brisk = 0; private tipsy = -1; private smoke = -1; private readonly tables = new Map<number, readonly number[]>(); private phoneWalk = 0; /** Walking with the phone at the ear; and from here on clips take their time to begin and to end, see SPARE. */ private call = -1; private soft = 1e9; /** Hand in hand, with the other on the left and on the right: walking, standing; and whether these clips hold the hand out by themselves. */ private inHand = [0, 0, 0, 0]; private hangs = false; /** With the lead in the hand: walking, standing. */ private leash: number[] | null = null; private readonly arms: Arms; /** Coughs, yawns, a hand through the hair. */ readonly gestures: Gestures; private readonly eyes = new Map<PersonModel, Eyes>(); private umbrella = [0, 0];
  // per slot, to blend between actions and keep history
  private lastId: Uint32Array; private curClip: Uint8Array; private oldClip: Uint8Array; private mixT: Float32Array; private pickPerson: Uint8Array;
  private lod: Uint8Array;
  /** Slot of everybody by id: when someone leaves, the last in the list takes over their slot, and must stay the same person. */ private readonly slot = new Map<number, number>(); private had = 0;
  /** Per slot nose up and lean to the right in radians, for people on bikes; see skin.wgsl. */ readonly tilt: Float32Array; /** Per slot how far the head of a police officer is turned to the left, radians. */ readonly gaze: Float32Array; /** the police wear jackets */ cool = false; /** Who goes on although the city stands still, by PedState.id, and for how many seconds: the visitor on a bike. −1: nobody. */ goes = -1; by = 0; private tilted = false; private tilts: pc.StorageBuffer; /** Are there clips for riding and for drinking? */ readonly rides: boolean; readonly drinks: boolean; /** Whose hair would go into the wall if they leaned on it. */ private readonly upright: boolean[];
  // the last frame's slots, while this frame's are filled: whoever moved to another slot takes everything along
  private readonly from: Int16Array; private f0: Float32Array; private id0: Uint32Array; private cur0: Uint8Array; private old0: Uint8Array; private mix0: Float32Array; private pick0: Uint8Array;
  /** -1: only those below the street are drawn, because the eye is there too. */ side = 0; stats = { drawn: 0, triangles: 0 }; /** Seconds since the last frame. */ dt = 0; /** Clips in which the right hand hangs at the side with nothing in it. */ private readonly idle: boolean[];

  /** Movements that are not on the chip yet, and where they belong. */ private moves: [motion: Int16Array, at: number][] = [];
  constructor(device: pc.GraphicsDevice, r: Renderer, w: WorldBuffers, readonly assets: PeopleAssets, /** colours of everybody, by layer */ readonly pictures: pc.Texture, readonly max: number, /** weight of each person for the current season */ private weights: (winter: boolean, who: number) => number[], /** Without it `embody` has to follow, in stretches. */ now = true) {
    const A = assets, bones = A.bones;
    let total = 0; const motions = new Map<Int16Array, number>(); for (const { motion } of A.people) { if (!motions.has(motion)) { motions.set(motion, total / 16); total += motion.byteLength; } this.base.push(motions.get(motion)!); } // many move alike
    const anim = (this.anim = storage(device, total)); this.moves = [...motions];
    this.peds = storage(device, max * 64); this.vis = storage(device, max * 3 * 4 + 64); this.pal = [storage(device, max * bones * 48), storage(device, max * bones * 48)];
    this.f = new Float32Array(max * 16); this.u = new Uint32Array(this.f.buffer); this.V = new Uint32Array(max * 3);
    this.lastId = new Uint32Array(max).fill(0xffffffff); this.curClip = new Uint8Array(max); this.oldClip = new Uint8Array(max); this.mixT = new Float32Array(max); this.pickPerson = new Uint8Array(max); this.lod = new Uint8Array(max);
    this.gaze = new Float32Array(max); this.tilt = new Float32Array(max * 2); this.tilts = storage(device, max * 8); upload(this.tilts, this.tilt); this.rides = A.clips.some((c) => c.name === 'ride'); this.drinks = A.clips.some((c) => c.name === 'drink'); this.upright = A.people.map((p) => p.tags.includes('tresses'));
    this.from = new Int16Array(max); this.f0 = new Float32Array(max * 16); this.id0 = new Uint32Array(max); this.cur0 = new Uint8Array(max); this.old0 = new Uint8Array(max); this.mix0 = new Float32Array(max); this.pick0 = new Uint8Array(max);
    const crowd = this, poser: Poser = { person: (i) => A.people[this.pickPerson[i]!]!, pose: (i, b, out) => this.pose(i, b, out), get placed() { return crowd.f; } }; this.arms = new Arms(device, max, A, poser); this.gestures = new Gestures(device, A, poser, this.eyes);
    this.kernel = kernelOf(device, 'Skinning', skinSrc).set({ peds: this.peds, anim, tilts: this.tilts, arms: this.arms.buffer });
    this.prePass = new KernelPass(device, 'Skinning', [this.kernel, this.gestures.kernel], () => { if (!this.count) return false; this.kernel.set({ palette: this.pal[this.flip]!, cfg: [bones, this.count, max, A.sockets.leftHand!] }).threads(this.count * bones); this.gestures.prepare(this.pal[this.flip]!); });
const clip = (n: string) => Math.max(0, A.clips.findIndex((c) => c.name === n));
    const has = (n: string) => A.clips.some((c) => c.name === n); this.clipOf = ACTION_CLIPS.map((names, a) => { const l = names.filter(has), q = a === EQUAL ? l.filter((n) => n.startsWith('queue')) : []; return (a < EQUAL || a === TABLE ? l : q.length ? q : l.slice(0, 1)).map(clip); }); for (const a in SPARE_CLIPS) this.clipOf[a as unknown as number] = [clip(SPARE_CLIPS[a]!.find(has) ?? 'idle_1')]; { const l = DANCES.filter(has); this.clipOf[DANCE] = (l.length ? l : ['idle_1']).map(clip); } CAN.rest = has('grass_sit'); this.call = has('call_walk') ? clip('call_walk') : -1; this.soft = has('sit_read') ? clip('sit_read') - 1 : 1e9; this.tipsy = has('walk_tipsy') ? clip('walk_tipsy') : -1; this.smoke = has('smoke') ? clip('smoke') : -1; this.brisk = clip('walk_brisk'); this.board = has('board') ? clip('board') : -1; this.phoneWalk = clip('phone_walk'); this.counter = clip('work_counter'); this.umbrella = [clip('umbrella_walk'), clip('umbrella_idle')]; this.hangs = has('walk_hand_l') && has('walk_hand_r'); if (has('walk_dog') && has('idle_dog')) this.leash = [clip('walk_dog'), clip('idle_dog')]; this.inHand = [['walk_hand_l', 'walk_relaxed'], ['walk_hand_r', 'walk_relaxed'], ['idle_hand_l', 'idle_1'], ['idle_hand_r', 'idle_1']].map((l) => clip(l.find(has) ?? 'idle_1'));
    this.idle = A.clips.map((c) => /^(walk|idle|queue|wait)(?!_hand|_dog)/.test(c.name)); this.walks = A.people.map((p) => ['walk_relaxed', p.tags.includes('female') ? 'walk_feminine' : 'walk_masculine', p.tags.includes('older') ? 'walk_stroll' : 'walk_relaxed'].map(clip));

    this.mat = wgslMaterial('Crowd', crowdSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aJoint: pc.SEMANTIC_ATTR10, aWeight: pc.SEMANTIC_ATTR11 }, cull: pc.CULLFACE_NONE });
    const bind: Record<string, any> = { frame: r.frame.buffer, peds: this.peds, pedVis: this.vis, peopleTex: this.pictures, bones, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, palette: this.pal[0], palettePrev: this.pal[1], wearTex: A.wardrobe!.tex, paintTex: A.wardrobe!.paint };
    for (const k in bind) this.mat.setParameter(k, bind[k]);
    this.bodies = new Bodies(device, A, this.mat, CORNER); if (now) atOnce(this.embody(r));
  }
  /** Bodies and clothes of everybody, for the graphics chip. */
  *embody(r: Renderer): Generator<undefined, void> {
    for (const [motion, at] of this.moves.splice(0)) { upload(this.anim, motion, at * 16); yield; }
    for (const [person, p] of this.assets.people.entries()) { const own: pc.Mesh[] = (this.meshes[person] = []); for (let lod = p.lods.length - 1; lod >= 0; lod--) { yield; own[lod] = !lod && p.late ? own[1]! : this.body(person, lod, p.lods[lod]!); } }
    yield; const views = this.bodies.finish().views; [r.folk, ...r.shadowLayers].forEach((l, i) => l.addMeshInstances(views[i]!, true));
  }
  private body(person: number, lod: number, l: PeopleLod): pc.Mesh {
    const n = l.vertexCount, buf = new ArrayBuffer(n * 32), F = new Float32Array(buf), I = new Int8Array(buf), U = new Uint8Array(buf);
    for (let i = 0; i < n; i++) {
      F.set(l.positions.subarray(i * 3, i * 3 + 3), i * 8); for (let k = 0; k < 3; k++) I[i * 32 + 12 + k] = Math.round(l.normals[i * 3 + k]! * 127);
      F[i * 8 + 4] = l.uvs[i * 2]!; F[i * 8 + 5] = l.uvs[i * 2 + 1]!; for (let k = 0; k < 4; k++) { U[i * 32 + 24 + k] = l.joints[i * 4 + k]!; U[i * 32 + 28 + k] = l.weights[i * 4 + k]!; }
    }
    if (!lod) { const p = this.assets.people[person]!, e = markEyes(l, buf); if (e) this.eyes.set(p, e); } // for blinking; further away than the first level nobody sees it
    return this.bodies.put(person, lod, buf, l.indices);
  }
  /** The finest shapes are here, by the number of the person: they take the place of those that stood in for them. */
  *refine(finest: readonly (readonly [person: number, shape: PeopleLod])[]): Generator<undefined, void> {
    for (const [person, l] of finest) { yield; const p = this.assets.people[person]!; if (!p.late) continue; this.meshes[person]![0] = this.body(person, 0, l); p.lods[0] = l; p.late = undefined; if (this.bare) this.strip(p); }
  }

  /** The pose of everybody in this frame and in the one before: three rows for every bone of every slot. */ get skins(): [pc.StorageBuffer, pc.StorageBuffer] { return [this.pal[this.flip]!, this.pal[1 - this.flip]!]; } private lodScale = 1; private eye = { x: 0, y: 0, z: 0 };
  /** What is needed to draw somebody a second time (world/doorways.ts): their slot, body, level of detail, clothes and size, where they are and were in the last frame (with yaw), and whether their pose of then is unknown; null if they are not here. */
  twin(id: number): { slot: number; person: number; lod: number; look: number; scale: number; now: Float32Array; was: Float32Array; fresh: boolean } | null {
    const i = this.slot.get(id); if (i === undefined || i >= this.count || this.lastId[i] !== id) return null; const o = i * 16, f = this.f, e = this.eye, d = Math.hypot(f[o]! - e.x, f[o + 1]! + 0.9 - e.y, f[o + 2]! - e.z) * this.lodScale, person = this.pickPerson[i]!;
    return { slot: i, person, lod: Math.min(this.assets.people[person]!.lods.length - 1, d < LOD_DIST[0]! ? 0 : d < LOD_DIST[1]! ? 1 : d < LOD_DIST[2]! ? 2 : 3), look: (this.u[o + 15]! & 0x7fffffff) >>> 0, scale: f[o + 8]!, now: f.subarray(o, o + 4), was: f.subarray(o + 4, o + 8), fresh: this.u[o + 15]! >>> 31 === 1 };
  }
  /** Somebody who was not here in the last frame? */ isNew(slot: number): boolean { const w = this.from[slot]!; return w !== slot && !(w >= 0 && this.id0[w] === this.lastId[slot]); }
  /** Does the right hand of a slot hang down, empty? */ handFree(slot: number): boolean { return this.idle[this.curClip[slot]!]! && !this.arms.palm(this.lastId[slot]!, 1, [0, 0, 0]); } /** Arms that reach for something. */ get hands(): Arms { return this.arms; }
  /** Lets go of the bodies, which the graphics chip has. What stays: where shoulders, elbows and hands are to be found in the finest of them, see arms.ts. */
  unload(): void { this.bare = true; for (const p of this.assets.people) this.strip(p); }
  private bare = false;
  private strip(p: PersonModel): void { const f = new Float32Array(0), b = new Uint8Array(0), i = new Uint32Array(0), first = p.lods[0]!; for (const l of new Set(p.lods)) Object.assign(l, { normals: f, uvs: f, indices: i, ...(l === first ? { joints: l.joints.slice(), weights: l.weights.slice() } : { positions: f, joints: b, weights: b }) }); }

  /** Tools that people hold in this frame, see arms.ts. */ get grips(): Arms['grips'] { return this.arms.grips; }
  /** What is being carried now, and where to ask for where it stood, see arms.ts. */ get parcels(): Arms['boxes'] { return this.arms.boxes; } set stood(ask: Arms['stood']) { this.arms.stood = ask; }
  /** Everybody dresses anew, for another season. Trees and snow change just as suddenly then. */
  redress(): void { this.assets.wardrobe!.looks.clear(); this.lastId.fill(0xffffffff); this.slot.clear(); }
  /** A certain body, and colours if wanted, for a certain id: guards in black, a singer. Best before they appear; `person` is a place in assets.people. */ dress(id: number, person: number, wear?: { top?: number; legs?: number; hair?: number; skin?: number }): void { this.assets.wardrobe!.looks.dress(id, person, wear); const i = this.slot.get(id); if (i !== undefined && this.lastId[i] === id) { this.lastId[i] = 0xffffffff; this.slot.delete(id); } }
  /** How warm it is outside, for whoever dresses from now on, see looks.ts; `sun`: may men run without a shirt, see shirtless.ts? */ air(celsius: number, sun = false): void { this.assets.wardrobe!.looks.sun = sun; if (this.assets.wardrobe!.looks.air(celsius)) this.tables.clear(); }
  /** Who somebody new is: nobody who already stands, walks or sits close by. Twins on one bench are noticed at once. */
  private cast(s: PedView, i: number, n: number, winter: boolean): number { const who = s.who[i]! + (s.flags[i]! & DRINKS), id = s.id[i]!; if (s.who[i]! >= SERVE) { const p = this.choose(id, s.look[i]!, winter, s.who[i]!); this.assets.wardrobe!.looks.dress(id, p, s.who[i] === CLERK ? { top: 0x26334a, legs: 0x1c1d20 } : {}); return p; } /* always the same one at the same stand */ return this.assets.wardrobe!.looks.cast(s, i, n, this.lastId, this.pickPerson, this.table(winter, who, s.band[i]!), who === COURIER ? this.choose(s.id[i]!, s.look[i]!, winter, COURIER) : -1); } // a courier who goes into a shop comes out again as the same
  private table(winter: boolean, who: number, band = 0): readonly number[] { const key = (who * 2 + (winter ? 1 : 0)) * 64 + styleOf(band); let w = this.tables.get(key); if (!w) { w = this.assets.wardrobe!.looks.weigh(this.weights(winter, who)); this.tables.set(key, (w = band ? among(w, this.assets.people, band) : w)); } return w; }
  private choose(id: number, look: number, winter: boolean, who: number): number {
    const w = this.table(winter, who); let sum = 0; for (const x of w) sum += x;
    let r = ((((Math.imul(id + 1, 2654435761) >>> 0) / 4294967296) + look) % 1) * sum; for (let i = 0; i < w.length; i++) { r -= w[i]!; if (r <= 0) return i; } return w.length - 1;
  }

  /** What someone's body does right now. */
  private clipFor(s: PedView, i: number, person: number): number {
    if (s.action[i] === CAB && s.flags[i]! & LEFT && this.board >= 0) return this.assets.clips.length; if (s.action[i] === SERVE) return this.counter; const id = s.id[i]!, time = this.gestures.phone(id), a = time ? (s.action[i] ? 4 : -1) : s.action[i]!, held = (s.flags[i]! & UMBRELLA) !== 0, mate = s.mate[i]!; if (mate && a < 3) return this.inHand[(a ? 2 : 0) + (mate < 0 ? 0 : 1)]!; if (this.leash && s.flags[i]! & DOG && a < 3 && !held) return this.leash[a ? 1 : 0]!;
    if (a < 0) return this.phoneWalk; if (a === 0) { if (held) return this.umbrella[0]!; if (s.flags[i]! & TIPSY && this.tipsy >= 0) return this.tipsy; if (this.call >= 0 && id % 40 === 13 && !(s.flags[i]! & (DOG | SMOKES)) && s.who[i] !== COURIER) return this.call; if (id % 9 === 4 && !(s.flags[i]! & DOG) && s.who[i] !== COURIER) return this.phoneWalk; if (s.speed[i]! > 1.62) return this.brisk; const w = this.walks[person]!; return w[id % w.length]!; }
    if (held && a !== 5 && a !== 6 && a < 60) return this.umbrella[1]!; const l = this.clipOf[a === LEAN && this.upright[person] ? 4 : a] ?? this.clipOf[1]!; return l[time ? 0 : id % l.length]!; // (the time is read off the phone, not heard)
  }

  /** Frame pair and fraction of a clip at phase p (0..1). */
  private frames(shown: number, person: number, p: number, slot: number, which: 0 | 1): void {
    const clip = shown < this.assets.clips.length ? shown : this.board, c = this.assets.clips[clip]!, off = this.assets.people[person]!.clipOffset[clip]!, x = c.loop ? (p - Math.floor(p)) * c.frames : Math.max(0, Math.min(1, p)) * (c.frames - 1), a = Math.min(c.frames - 1, Math.floor(x)), b = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1), o = slot * 16;
    this.u[o + 12 + which] = ((off + a) | ((off + b) << 16)) >>> 0; this.f[o + 9 + which] = x - a;
  }
  private phase(clip: number, s: PedView, i: number, time: number, scale: number): number {
    if (clip === this.board || clip >= this.assets.clips.length) return s.done[i]!; const c = this.assets.clips[clip]!; if (c.stride > 0) { const m = s.mate[i]!, look = s.look[m > 0 ? m - 1 : i]!; return s.dist[i]! / (c.stride * (m > 0 ? this.size(look) : scale)) + (s.action[i] === RIDE || s.action[i] === RIDE + 1 ? 0 : look * 7.3) + (m > 0 && !this.hangs ? 0.5 : 0); } // feet on pedals keep their time; two who hold hands walk in step, both outer legs at once, so that the hands between them swing together
    if (clip === this.smoke) return drag(time + s.look[i]! * 977, c.frames / c.fps, 19 + 17 * ((s.look[i]! * 57.3) % 1)); return (time * c.fps) / c.frames + s.look[i]! * 13.7;
  }

  private size(look: number): number { return 0.955 + 0.09 * ((look * 31.7) % 1); }
  /** `other` and `turned` in skin.wgsl. */
  private other(b: number): number { const h = this.assets.sockets.leftHand!; return b < h - 3 || b >= h + 25 ? b : b < h + 7 ? b + 10 : b < h + 17 ? b - 10 : b < h + 21 ? b + 4 : b - 4; }
  private turned(m: Float32Array): void { for (const k of [1, 2, 3, 4, 8]) m[k] = -m[k]!; }
  /** Skinning matrix of a bone in the pose being shown. */
  private pose(slot: number, bone: number, out: Float32Array): Float32Array {
    const B = this.assets.bones, p = this.assets.people[this.pickPerson[slot]!]!, o = slot * 16, f = this.f, u = this.u, q = POSES, blend = f[o + 11]!, mix = (n: number, t: number, left: boolean, to: Float32Array) => { const b = left ? this.other(bone) : bone; poseAt(p.motion, (n & 0xffff) * B + b, to); if (t > 0) { poseAt(p.motion, (n >>> 16) * B + b, q[0]!); for (let k = 0; k < 12; k++) to[k] = to[k]! + (q[0]![k]! - to[k]!) * t; } if (left) this.turned(to); };
    mix(u[o + 12]!, f[o + 9]!, u[o + 14]! >>> 31 === 1, out); if (blend > 0) { mix(u[o + 13]!, f[o + 10]! % 1, (u[o + 14]! & 0x40000000) !== 0, q[1]!); for (let k = 0; k < 12; k++) out[k] = out[k]! + (q[1]![k]! - out[k]!) * blend; } return out;
  }

  update(s: PedView, time: number, dt: number, cam: { x: number; y: number; z: number; yaw?: number }, planes: Float32Array, lodScale: number, casc: { x: number; z: number; r: number }[], winter: boolean): void {
    const n = (this.count = Math.min(s.count, this.max)), f = this.f, u = this.u, A = this.assets; this.flip = 1 - this.flip; this.lodScale = lodScale; this.eye = cam; this.dt = dt;
    this.mat.setParameter('palette', this.pal[this.flip]!); this.mat.setParameter('palettePrev', this.pal[1 - this.flip]!);
    let any = false; for (let i = 0; i < n; i++) { const id = s.id[i]!; this.from[i] = this.lastId[i] === id ? i : this.slot.get(id) ?? -1; if (this.from[i] !== i) any = true; }
    if (any) { this.f0.set(f); this.id0.set(this.lastId); this.cur0.set(this.curClip); this.old0.set(this.oldClip); this.mix0.set(this.mixT); this.pick0.set(this.pickPerson); }
    for (let i = 0; i < n; i++) {
      const o = i * 16, id = s.id[i]!, was = this.from[i]!, other = was !== i, moved = other && was >= 0 && this.id0[was] === id, fresh = other && !moved, step = id === this.goes ? this.by : dt;
      if (other) {
        if (this.slot.get(this.lastId[i]!) === i) this.slot.delete(this.lastId[i]!); this.slot.set(id, i); this.lastId[i] = id;
        if (moved) { this.pickPerson[i] = this.pick0[was]!; this.curClip[i] = this.cur0[was]!; this.oldClip[i] = this.old0[was]!; this.mixT[i] = this.mix0[was]!; for (let k = 0; k < 4; k++) f[o + k] = this.f0[was * 16 + k]!; f[o + 8] = this.f0[was * 16 + 8]!; } else { this.pickPerson[i] = this.cast(s, i, n, winter); this.mixT[i] = 1; }
      }
      const person = this.pickPerson[i]!, P = A.people[person]!, onBike = s.action[i] === RIDE || s.action[i] === RIDE + 1, aim = s.action[i] === SIT || s.action[i] === TABLE || s.action[i] === STOOL || onBike || s.action[i] === LEAN || s.action[i]! >= 60 ? 1 : this.size(s.look[i]!), had = fresh ? aim : f[o + 8]!, scale = had + Math.max(-step * 0.16, Math.min(step * 0.16, aim - had)), want = this.clipFor(s, i, person);
      if (fresh) { this.curClip[i] = want; this.oldClip[i] = want; } else if (want !== this.curClip[i] && this.mixT[i]! >= 1) { this.oldClip[i] = this.curClip[i]!; this.curClip[i] = want; this.mixT[i] = 0; }
      this.mixT[i] = Math.min(1, this.mixT[i]! + step / (this.curClip[i]! >= this.soft || this.oldClip[i]! >= this.soft ? 0.8 : onBike ? 0.5 : 0.28));
      f[o + 4] = fresh ? s.x[i]! : f[o]!; f[o + 5] = fresh ? s.y[i]! : f[o + 1]!; f[o + 6] = fresh ? s.z[i]! : f[o + 2]!; f[o + 7] = fresh ? s.yaw[i]! : f[o + 3]!;
      f[o] = s.x[i]!; f[o + 1] = s.y[i]!; f[o + 2] = s.z[i]!; f[o + 3] = s.yaw[i]!; f[o + 8] = scale;
      this.frames(this.curClip[i]!, person, this.phase(this.curClip[i]!, s, i, time, scale), i, 0);
      if (this.mixT[i]! < 1) this.frames(this.oldClip[i]!, person, this.phase(this.oldClip[i]!, s, i, time, scale), i, 1); else u[o + 13] = u[o + 12]!;
      f[o + 10] = Math.min(0.9999, f[o + 10]! % 1) + this.dusting.of(s, i, id, dt, fresh) + (this.skating.has(id) ? 64 : 0);
      f[o + 11] = 1 - this.mixT[i]!; const N = A.clips.length; u[o + 14] = (this.base[person]! | (this.curClip[i]! < N ? 0 : 0x80000000) | (this.oldClip[i]! < N ? 0 : 0x40000000)) >>> 0;
      if (s.who[i] === OFFICER) { u[o + 15] = ((other ? 0x80000000 : 0) | officerLook(P.layer, P.height, socketGrip(P, 'helmet')?.[11] ?? 0, this.gaze[i]!, this.cool)) >>> 0; continue; }
      u[o + 15] = ((other ? 0x80000000 : 0) | (P.layer << 8) | (s.who[i]! >= SERVE && s.who[i] !== CLERK ? workLook(A.wardrobe!.looks.of(id), P.height) : s.who[i] === COURIER ? onTheJob(A.wardrobe!.looks.of(id), false) : s.who[i] === WORKER ? onTheJob(A.wardrobe!.looks.of(id), true) : A.wardrobe!.looks.of(id))) >>> 0;
    }
    for (let i = n; i < this.had; i++) { if (this.slot.get(this.lastId[i]!) === i) this.slot.delete(this.lastId[i]!); this.lastId[i] = 0xffffffff; } this.had = n;
    this.gestures.update(s, n, dt, cam, u); if (n) upload(this.peds, f, 0, n * 16); this.arms.update(s, n, dt, cam, this.hangs);
    let leans = false; for (let i = 0; i < n * 2; i++) if (this.tilt[i]) { leans = true; break; } if (leans || this.tilted) upload(this.tilts, this.tilt); this.tilted = leans;
    // cull + LOD
    let top = 0; const V = this.V; this.giving.length = 0; this.stats.triangles = this.stats.drawn = 0;
    for (let view = 0; view < 3; view++) {
      const c = view ? casc[view - 1]! : null;
      for (let i = 0; i < n; i++) {
        const o = i * 16, x = f[o]!, y = f[o + 1]! + 0.9, z = f[o + 2]!, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z) * lodScale; let l = 255;
        if (view === 0) { let out = this.side < 0 && y > 0.3; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -1.2) { out = true; break; } if (!out) l = d < LOD_DIST[0]! ? 0 : d < LOD_DIST[1]! ? 1 : d < LOD_DIST[2]! ? 2 : 3; }
        if (l !== 255 && !view && d < 1.7 * lodScale) l = this.before(s, i, cam, l);
        if (view && this.side >= 0 && y > -0.5 && (x - c!.x) ** 2 + (z - c!.z) ** 2 < (c!.r + 2) ** 2 && d < (view === 1 ? 50 : 110)) l = view === 1 ? (d < 14 ? 1 : 2) : 3;
        this.lod[i] = l;
      }
      top = this.bodies.fill(view, n, this.pickPerson, this.lod, V, top, this.stats); if (!view && this.giving.length) for (let k = 0; k < top; k++) { const q = this.giving.find((g) => g.slot === V[k]); if (q) V[k] = (V[k]! | (Math.max(1, Math.min(2046, Math.round(q.share * 2047))) << 20)) >>> 0; } // (as in render/some.ts)
    }
    if (top) upload(this.vis, V, 0, top);
  }

  /** Who is right before the eye in this frame, and how much of them is still drawn, 0..1; mostly nobody. What they carry goes with them, their shadow stays. */
  readonly giving: { slot: number; x: number; z: number; share: number }[] = [];
  /** Gives way from 0.7 m on, measured to the middle of the body, and is gone at 0.35 m, where the picture would cut the head open. */
  private before(s: PedView, i: number, cam: { x: number; y: number; z: number }, l: number): number {
    const a = s.action[i]!; if (a === RIDE || a === RIDE + 1) return l; const o = i * 16, f = this.f, low = a === SIT || a === TABLE || a === STOOL, up = Math.max(0, cam.y - f[o + 1]! - (low ? 1.3 : 1.78) * f[o + 8]!, f[o + 1]! - cam.y), x = f[o]!, z = f[o + 2]!, d = Math.hypot(x - cam.x, z - cam.z, up); if (d > 1.1) return l;
    const share = Math.max(0, Math.min(1, (d - 0.35) / 0.35)); this.giving.push({ slot: i, x, z, share }); return share > 0 ? l : 255;
  }
  /** World position of a prop's grip in the pose being shown, and where its front points if `look` is given. False if this person has no such grip. */
  grip(slot: number, socket: string, out: [number, number, number], look?: [number, number, number]): boolean {
    const A = this.assets, bone = A.sockets[socket], g = socketGrip(A.people[this.pickPerson[slot]!]!, socket); if (bone === undefined || !g) return false; const a = socket === 'helmet' && (this.u[slot * 16 + 15]! & 0x7f804000) === 0x7f804000 ? this.gaze[slot]! : 0; this.held(slot, bone, a ? turnedAbout(g, a) : g, out, look); return true;
  }
  /** Whose feet are not drawn, because they wear skates (src/app/skates.ts). */ readonly skating = new Set<number>();
  /** Where an ankle is and where the toes point; 0 = left. */
  foot(slot: number, side: 0 | 1, out: [number, number, number], look: [number, number, number]): FootFit { const q = footFit(this.assets.people[this.pickPerson[slot]!]!, side); this.held(slot, q.bone, q.g, out, look); return q; }
  /** The same for something thin between the first two fingers of the right hand; `look` points out of the back of the hand. */
  between(slot: number, out: [number, number, number], look: [number, number, number]): void { this.held(slot, this.arms.gapBone, this.arms.gap(this.assets.people[this.pickPerson[slot]!]!), out, look); }
  /** Is this one still on the way into the pose they are in? */ settling(slot: number): boolean { return this.mixT[slot]! < 0.75; }
  /** How far somebody is with this clip, 0..1, or -1 if their body does something else. */
  progress(slot: number, name: string): number { const c = this.curClip[slot]!, q = this.assets.clips[c]; return q?.name === name ? ((this.u[slot * 16 + 12]! & 0xffff) - this.assets.people[this.pickPerson[slot]!]!.clipOffset[c]! + this.f[slot * 16 + 9]!) / q.frames : -1; }
  private held(slot: number, bone: number, g: Float32Array, out: [number, number, number], look?: [number, number, number]): void {
    const o = slot * 16, f = this.f, m = this.pose(slot, bone, POSES[2]!), e = (k: number) => m[k]!;
    const s = f[o + 8]!, yaw = f[o + 3]!, sn = Math.sin(yaw), cs = Math.cos(yaw), sx = Math.sin(this.tilt[slot * 2]!), cx = Math.cos(this.tilt[slot * 2]!), sy = Math.sin(this.tilt[slot * 2 + 1]!), cy = Math.cos(this.tilt[slot * 2 + 1]!);
    const turn = (x: number, y: number, z: number, to: [number, number, number]) => { const q = cx * y - sx * z, w = sx * y + cx * z, X = cy * x + sy * q; to[0] = cs * X + sn * w; to[1] = cy * q - sy * x; to[2] = -sn * X + cs * w; };
    const row = (r: number) => (e(r * 4) * g[3]! + e(r * 4 + 1) * g[7]! + e(r * 4 + 2) * g[11]! + e(r * 4 + 3)) * s; turn(row(0), row(1), row(2), out); out[0] += f[o]!; out[1] += f[o + 1]!; out[2] += f[o + 2]!;
    if (look) { const d = (r: number) => -(e(r * 4) * g[2]! + e(r * 4 + 1) * g[6]! + e(r * 4 + 2) * g[10]!); turn(d(0), d(1), d(2), look); }
  }
  /** Where a place on somebody (in the pose of the mesh, moved by a bone) is in the world, gestures included, and where its front points. For what is worn. */
  worn(slot: number, bone: number, p: ArrayLike<number>, out: [number, number, number], look: [number, number, number]): void {
    const m = this.pose(slot, bone, POSES[2]!), t = this.gestures.turned(slot, bone), o = slot * 16, f = this.f, s = f[o + 8]!, sn = Math.sin(f[o + 3]!), cs = Math.cos(f[o + 3]!); let a = [0, 1, 2].map((r) => m[r * 4]! * p[0]! + m[r * 4 + 1]! * p[1]! + m[r * 4 + 2]! * p[2]! + m[r * 4 + 3]!), d = [0, 1, 2].map((r) => -m[r * 4 + 2]!);
    if (t) { const by = (v: number[], w: number) => [0, 1, 2].map((r) => t[r * 4]! * v[0]! + t[r * 4 + 1]! * v[1]! + t[r * 4 + 2]! * v[2]! + t[r * 4 + 3]! * w); a = by(a, 1); d = by(d, 0); }
    out[0] = f[o]! + (cs * a[0]! + sn * a[2]!) * s; out[1] = f[o + 1]! + a[1]! * s; out[2] = f[o + 2]! + (cs * a[2]! - sn * a[0]!) * s; look[0] = cs * d[0]! + sn * d[2]!; look[1] = d[1]!; look[2] = cs * d[2]! - sn * d[0]!;
  }
  /** How large somebody is drawn, and how tall they are before that. */ sizeOf(slot: number): number { return this.f[slot * 16 + 8]!; } tall(slot: number): number { return this.assets.people[this.pickPerson[slot]!]!.height; } tagsOf(slot: number): string[] { return this.assets.people[this.pickPerson[slot]!]!.tags; }
  /** Half the width of a head at the ears and the height of its crown, see hat-fit.ts. */ earFit(slot: number): readonly [number, number] | null { return earFit(this.assets.people[this.pickPerson[slot]!]!, this.assets.sockets.helmet!); }
  /** How a cap has to be stretched for somebody, see hat-fit.ts. */ hatFit(slot: number): readonly [number, number] | null { return hatFit(this.assets.people[this.pickPerson[slot]!]!, this.assets.sockets.helmet!); }
  personOf(slot: number): number { return this.pickPerson[slot]!; }
}
/** What crowd.wgsl has to know about a police officer: height in cm, how far forward the neck is, cool months, picture, the direction of the head. */
const officerLook = (layer: number, height: number, neck: number, gaze: number, cool: boolean): number => Math.max(0, Math.min(31, Math.round(height * 100) - 155)) | (Math.max(0, Math.min(3, Math.round((neck + 0.01) / 0.02))) << 5) | (cool ? 128 : 0) | (layer << 8) | 0x4000 | (Math.max(0, Math.min(255, Math.round(128 + gaze * 80))) << 15) | 0x7f800000;
/** A grip on the head after the head has turned to the left about the upright through the neck. */
const TURNED = new Float32Array(12);
function turnedAbout(g: Float32Array, a: number): Float32Array { const s = Math.sin(a), c = Math.cos(a), z0 = Math.max(0, Math.min(3, Math.round((g[11]! + 0.01) / 0.02))) * 0.02 - 0.01; for (let k = 0; k < 4; k++) { const x = g[k]!, z = g[8 + k]! - (k === 3 ? z0 : 0); TURNED[k] = c * x + s * z; TURNED[4 + k] = g[4 + k]!; TURNED[8 + k] = c * z - s * x + (k === 3 ? z0 : 0); } return TURNED; }
