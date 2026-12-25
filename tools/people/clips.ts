/** The clip list, which recordings feed it, and how each is laid onto a body. */
import { rng } from '../../src/core/geo.ts';
import type { RawClip } from './fbx.ts';
import { N, NODES, type Pose, type Rig, clonePose, handFrame, joints } from './rig.ts';
import { type Body, bakeGait, centre, mirror, plantStanding, solveLimb, takePoses } from './motion.ts';
import { type Q4, type V3, add, clamp, cross, dot, lerp3, mul, norm, qbetween, qinv, qmean, qmul, qrot, slerp, sub } from './math.ts';
import { type Loop, averagePose, fromAxes, sitDown, stance, window } from './shape.ts';
import type { Mesh } from './skin.ts';
import { BIKE, CYCLING } from './cycling.ts';
import { PASTIMES } from './pastimes.ts';
import { type Ctx, TIPSY, TORSO, VENUE, clearAbove, clearBody, handleAxis, lapOf, parseTake } from './venue.ts';

export interface Slot { name: string; /** stored frames */ frames: number; stride: number; kind: 'gait' | 'stand' | 'sit' | 'phoneWalk' | 'phoneSit' | 'umbrellaWalk' | 'venue'; /** recordings for women and for men, `name` or `name@from-to` */ f: string[]; m: string[]; /** stored frames per second, else 30 */ fps?: number; /** how much gesturing to look for, and cross-fade length */ lively?: number; fade?: number; phone?: boolean; /** may be flipped left-right per person */ flip?: boolean; /** source is recorded with the prop in the left hand */ mirrored?: boolean; contactSpeed?: number }

const breathe = (s: string) => [1, 2, 3].map((k) => `${s}_idle_breathe_0${k}`);
const WAITF = ['f_idle_breathe_01', 'f_idle_breathe_02', 'f_idle_breathe_03'], WAITM = ['m_idle_breathe_01', 'm_idle_breathe_02', 'm_idle_breathe_03'], CHAIRF = ['f_sit_chair_breathe_01'], CHAIRM = ['m_sit_chair_breathe_01'];
export const SLOTS: Slot[] = [
  { name: 'walk_relaxed', frames: 36, stride: 1.38, kind: 'gait', flip: true, f: ['f_walk_neutral_01', 'f_walk_self-assured', 'f_walk_neutral'], m: ['m_walk_neutral_02', 'm_walk_cool_01', 'm_walk_neutral_01'] },
  { name: 'walk_brisk', frames: 31, stride: 1.58, kind: 'gait', flip: true, f: ['f_walk_fast_01', 'f_walk_neutral_02', 'f_walk_fast_03'], m: ['m_walk_fast_01', 'm_walk_neutral', 'm_walk_fast_02'] },
  { name: 'walk_feminine', frames: 35, stride: 1.42, kind: 'gait', flip: true, f: ['f_walk_self-assured', 'f_walk_neutral_01'], m: ['m_walk_neutral_02', 'm_walk_neutral'] },
  { name: 'walk_masculine', frames: 34, stride: 1.46, kind: 'gait', flip: true, f: ['f_walk_neutral', 'f_walk_neutral_02'], m: ['m_walk_cool_02', 'm_walk_neutral'] },
  { name: 'walk_stroll', frames: 40, stride: 1.15, kind: 'gait', flip: true, f: ['f_walk_stroll_01', 'f_walk_slow_02', 'f_walk_neutral_03'], m: ['m_walk_slow_01', 'm_walk_neutral_01'] },
  { name: 'jog', frames: 23, stride: 1.95, kind: 'gait', flip: true, contactSpeed: 1.1, f: ['f_run_slow_01', 'f_run_neutral_01'], m: ['m_run_slow_01', 'm_run_slow_02'] },
  { name: 'idle_1', frames: 150, stride: 0, kind: 'stand', flip: true, lively: 0, f: breathe('f'), m: breathe('m') },
  { name: 'idle_2', frames: 150, stride: 0, kind: 'stand', flip: true, lively: 0.08, f: ['f_idle_neutral_01', 'f_idle_neutral_02', 'f_idle_neutral_03', 'f_idle_neutral_08'], m: ['m_idle_neutral_01', 'm_idle_neutral_02', 'm_idle_neutral_05', 'm_idle_neutral_09'] },
  { name: 'idle_3', frames: 150, stride: 0, kind: 'stand', flip: true, lively: 0.12, f: ['f_idle_neutral_04', 'f_idle_neutral_05', 'f_idle_neutral_09'], m: ['m_idle_neutral_03', 'm_idle_neutral_04', 'm_idle_neutral_07'] },
  { name: 'wait', frames: 210, stride: 0, kind: 'stand', flip: true, lively: 0.6, f: ['f_idle_look_around_01', 'f_idle_look_around_02', 'f_idle_look_around_03', 'f_idle_waiting_01'], m: ['m_idle_look_around_01', 'm_idle_look_around_03', 'm_idle_waiting_01', 'm_idle_waiting_02'] },
  { name: 'talk_1', frames: 180, stride: 0, kind: 'stand', flip: true, lively: 0.5, f: ['f_gestic_talk_neutral_01', 'f_gestic_talk_neutral_02', 'f_gestic_talk_relaxed_01'], m: ['m_gestic_talk_neutral_01', 'm_gestic_talk_neutral_02', 'm_gestic_talk_neutral_03'] },
  { name: 'talk_2', frames: 180, stride: 0, kind: 'stand', flip: true, lively: 0.8, f: ['f_gestic_talk_excited_01', 'f_gestic_talk_excited_02', 'f_gestic_talk_self-assured_01', 'f_gestic_talk_relaxed_02'], m: ['m_gestic_talk_excited_01', 'm_gestic_talk_relaxed_01', 'm_gestic_talk_relaxed_02'] },
  { name: 'phone_text', frames: 150, stride: 0, kind: 'stand', phone: true, lively: 0.1, f: ['f_cell_phone_textmessage'], m: ['m_cell_phone_textmessage'] },
  { name: 'phone_call', frames: 150, stride: 0, kind: 'stand', phone: true, lively: 0.1, f: ['f_cell_phone_talk_01'], m: ['m_cell_phone_talk_01', 'm_cell_phone_listen_01'] },
  { name: 'sit', frames: 150, stride: 0, kind: 'sit', flip: true, lively: 0.2, f: ['f_sit_chair_breathe_01', 'f_sit_chair_idle_neutral_01', 'f_sit_chair_idle_look_around', 'f_sit_chair_idle_waiting_01'], m: ['m_sit_chair_breathe_01', 'm_sit_chair_idle_waiting_01', 'm_sit_chair_idle_look_around', 'm_sit_chair_idle_waiting_02'] },
  { name: 'umbrella_idle', frames: 90, stride: 0, kind: 'stand', mirrored: true, lively: 0, f: ['f_umbrella_idle_01', 'f_umbrella_idle_02'], m: ['m_umbrella_idle_01', 'm_umbrella_idle_02'] },
  { name: 'umbrella_walk', frames: 36, stride: 1.38, kind: 'umbrellaWalk', mirrored: true, f: ['f_umbrella_idle_01', 'f_umbrella_idle_02'], m: ['m_umbrella_idle_01', 'm_umbrella_idle_02'] },
  { name: 'phone_walk', frames: 36, stride: 1.38, kind: 'phoneWalk', phone: true, f: ['f_cell_phone_textmessage'], m: ['m_cell_phone_textmessage'] },
  // bars, clubs, shops, queues: made in venue.ts; what moves slowly is stored at half the rate
  { name: 'queue_1', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_idle_waiting_01@10-420', 'f_idle_nervous_01'], m: ['m_idle_waiting_01@10-280', 'm_idle_waiting_02'] },
  { name: 'queue_2', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_idle_nervous_01', 'f_idle_waiting_01@480-940'], m: ['m_idle_nervous_01', 'm_idle_waiting_01@300-1100'] },
  { name: 'arms_folded', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_idle_look_around_01', 'f_gestic_listen_relaxed_01', 'f_idle_neutral_04'], m: ['m_idle_look_around_01', 'm_gestic_listen_relaxed_01', 'm_idle_neutral_03'] },
  { name: 'lean', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_idle_breathe_02', 'f_idle_neutral_02', 'f_idle_neutral_05'], m: ['m_idle_breathe_02', 'm_idle_neutral_02', 'm_idle_neutral_04'] },
  { name: 'smoke', frames: 90, fps: 15, stride: 0, kind: 'venue', f: ['f_gestic_thoughtful_01@66-188'], m: ['m_gestic_thoughtful_01@84-288'] },
  { name: 'drink', frames: 90, fps: 15, stride: 0, kind: 'venue', f: ['f_drink_drinking'], m: ['m_drink_drinking'] },
  { name: 'laugh', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_gestic_laugh_loud', 'f_gestic_laugh_low'], m: ['m_gestic_laugh_loud', 'm_gestic_laugh_low'] },
  { name: 'dance_1', frames: 120, stride: 0, kind: 'venue', flip: true, f: ['f_dancing_neutral@60-690'], m: ['m_dancing_neutral@90-470'] },
  { name: 'dance_2', frames: 120, stride: 0, kind: 'venue', flip: true, f: ['f_dancing_affective@55-256'], m: ['m_dancing_cool@300-600'] },
  { name: 'dance_3', frames: 120, stride: 0, kind: 'venue', flip: true, f: ['f_dancing_affective@570-712'], m: ['m_dancing_aggressive@50-430'] },
  { name: 'sit_table', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_sit_table_idle_neutral_01', 'f_sit_table_idle_neutral_02', 'f_sit_table_idle_waiting_01', 'f_sit_table_breathe_01'], m: ['m_sit_table_idle_neutral_01', 'm_sit_table_idle_neutral_02', 'm_sit_table_idle_waiting_01', 'm_sit_table_breathe_01'] },
  { name: 'sit_talk', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_sit_chair_breathe_01', 'f_gestic_talk_neutral_03@54-267', 'f_gestic_talk_self-assured_01@30-236'], m: ['m_sit_chair_breathe_01', 'm_gestic_talk_neutral_05@613-860', 'm_gestic_talk_excited_02@129-377'] },
  { name: 'sit_high', frames: 75, fps: 15, stride: 0, kind: 'venue', f: ['f_sit_table_idle_neutral_01', 'f_sit_table_idle_neutral_02', 'f_sit_table_breathe_01'], m: ['m_sit_table_idle_neutral_01', 'm_sit_table_idle_neutral_02', 'm_sit_table_breathe_01'] },
  { name: 'work_counter', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_work_table@520-760', 'm_work_table@48-292'], m: ['m_work_table@48-292', 'f_work_table@520-760'] },
  { name: 'walk_tipsy', frames: 40, stride: TIPSY, kind: 'venue', flip: true, f: ['f_walk_drunk', 'f_walk_neutral_01', 'f_walk_self-assured', 'f_walk_neutral'], m: ['m_walk_drunk', 'm_walk_neutral_02', 'm_walk_cool_01', 'm_walk_neutral_01'] },
  // on a bicycle: made in cycling.ts; one loop of `ride` is one turn of the cranks
  { name: 'ride', frames: 30, stride: BIKE.turn, kind: 'venue', f: ['f_idle_breathe_01'], m: ['m_idle_breathe_01'] },
  { name: 'ride_stop', frames: 75, fps: 15, stride: 0, kind: 'venue', f: ['f_idle_breathe_01', 'f_idle_look_around_01', 'f_idle_look_around_02'], m: ['m_idle_breathe_01', 'm_idle_look_around_01', 'm_idle_look_around_03'] },
];
/** The files hold the clips in the order in which they were added, so that nobody's clip numbers change; the list above is sorted by theme, and its order decides which recordings somebody gets. */
const ADDED = ['ride', 'ride_stop', 'queue_1', 'queue_2', 'arms_folded', 'smoke', 'lean', 'drink', 'laugh', 'walk_tipsy', 'dance_1', 'dance_2', 'dance_3', 'sit_table', 'sit_talk', 'sit_high', 'work_counter'];
export const FILED: Slot[] = [...SLOTS.slice(0, 18), ...ADDED.map((n) => SLOTS.find((s) => s.name === n)!), ...SLOTS.slice(18 + ADDED.length)];
/** Time to spare, made in pastimes.ts. Not part of a build: later.ts appends these to finished people, behind all the clips that are there, so that numbers stay whoever builds first. What moves slowly is stored with 5 or 6 pictures a second; the page blends between them. */
export const LATER: Slot[] = [
  { name: 'call_walk', frames: 36, stride: 1.38, kind: 'phoneWalk', phone: true, f: ['f_cell_phone_talk_01'], m: ['m_cell_phone_talk_01', 'm_cell_phone_listen_01'] },
  { name: 'sit_phone', frames: 25, fps: 5, stride: 0, kind: 'phoneSit', phone: true, f: ['f_cell_phone_textmessage'], m: ['m_cell_phone_textmessage'] },
  { name: 'photo', frames: 25, fps: 5, stride: 0, kind: 'venue', phone: true, f: WAITF, m: WAITM },
  { name: 'selfie', frames: 25, fps: 5, stride: 0, kind: 'venue', phone: true, f: WAITF, m: WAITM },
  { name: 'read_map', frames: 36, fps: 6, stride: 0, kind: 'venue', f: WAITF, m: WAITM },
  { name: 'sit_read', frames: 36, fps: 6, stride: 0, kind: 'venue', flip: true, f: CHAIRF, m: CHAIRM },
  { name: 'sit_type', frames: 60, fps: 15, stride: 0, kind: 'venue', flip: true, f: CHAIRF, m: CHAIRM },
  { name: 'grass_sit', frames: 75, fps: 15, stride: 0, kind: 'venue', flip: true, f: ['f_sit_chair_breathe_01', 'f_gestic_talk_neutral_03@54-267', 'f_gestic_talk_self-assured_01@30-236'], m: ['m_sit_chair_breathe_01', 'm_gestic_talk_neutral_05@613-860', 'm_gestic_talk_excited_02@129-377'] },
  { name: 'grass_read', frames: 36, fps: 6, stride: 0, kind: 'venue', flip: true, f: CHAIRF, m: CHAIRM },
  { name: 'grass_rest', frames: 30, fps: 5, stride: 0, kind: 'venue', flip: true, f: CHAIRF, m: CHAIRM },
  { name: 'grass_lie', frames: 25, fps: 5, stride: 0, kind: 'venue', flip: true, f: WAITF, m: WAITM },
  { name: 'lunge', frames: 25, fps: 5, stride: 0, kind: 'venue', flip: true, f: WAITF, m: WAITM },
  { name: 'laces', frames: 45, fps: 15, stride: 0, kind: 'venue', flip: true, f: WAITF, m: WAITM },
  { name: 'guitar', frames: 60, fps: 15, stride: 0, kind: 'venue', f: WAITF, m: WAITM },
];
const EVERY = [...SLOTS, ...LATER];
export const FPS = 30;
export const sources = (): string[] => [...new Set(EVERY.flatMap((s) => [...s.f, ...s.m]).map((t) => parseTake(t).name))];

const MAKERS = { ...VENUE, ...CYCLING, ...PASTIMES };
/** Thigh + shin of the two mocap skeletons. */
const LEG = { f: 0.826, m: 0.796 };
const ARM_R = NODES.map((_, i) => i).filter((i) => /^(clavicle|upperArm|forearm|hand|thumb|thumbTip|index|indexTip|fingers|fingersTip)R$/.test(NODES[i]!.name));

export interface Baked { poses: Pose[]; source: string; note: string }

/**
 * Every clip for one body. `take(name)` returns a parsed recording, `seat` measures the height of the seat under a pose. `hem` is the first, simpler
 * measure, which coats and skirts can fool: the clip `sit` was shipped with it and stays as it was for everybody whom it puts right to 17 mm.
 * `handle` is the direction of an umbrella shaft in the bind space of the right hand, `look` the skin and where its lips are.
 * `figure` is for those whose body was reshaped: arms hang further away, the trunk leans back, hands stay clear of a wider body in the old clips too.
 */
export async function bakeClips(body: Body, sex: 'f' | 'm', seed: number, take: (name: string) => Promise<RawClip>, seat: (p: Pose, radius?: number) => number, hem: (p: Pose) => number, seatHeight: number, look: { mesh: Mesh; mouth: V3 }, figure?: { spread: number; back: number }, /** only these, for somebody who moves like another and is posed just to see what shows, and for later.ts; without it all clips of a build */ some?: readonly string[]): Promise<{ clips: Record<string, Baked>; handle: V3 }> {
  const rig = body.rig, leg = Math.hypot(...rig.offset[N.calfL!]!) + Math.hypot(...rig.offset[N.footL!]!), out: Record<string, Baked> = {};
  const posture = rng(seed * 7919 + 17), lean = (posture() - 0.5) * 0.05 - (figure?.back ?? 0), chin = (posture() - 0.45) * 0.09, arms = 0.02 + posture() * 0.05, away = figure?.spread ?? 0;
  const clear = (c: Pick<Ctx, 'body' | 'mesh'>, poses: Pose[], sitting = false) => { if (!figure) return; if (sitting) clearAbove(c as Ctx, poses, lapOf(c as Ctx, averagePose(poses)), undefined, 0.006); clearBody(c as Ctx, poses, undefined, 0.006, sitting ? TORSO : undefined); };
  let shaft = { axis: handleAxis(rig), dir: [0, 1, 0] as V3 };
  for (const [i, s] of EVERY.entries()) {
    if (some ? !some.includes(s.name) : i >= SLOTS.length) continue;
    const rand = rng(seed * 1009 + i * 31 + 5), list = sex === 'f' ? s.f : s.m, first = (seed + Math.floor(rand() * 7)) % list.length, flip = s.mirrored || (s.flip && rand() < 0.5);
    const read = async (name: string) => { const clip = await take(name), p = takePoses(clip, leg / LEG[name[0] as 'f' | 'm']); return { clip, src: flip ? p.map((q) => mirror(rig, q)) : p }; };
    if (s.kind === 'venue') {
      const slow = FPS / (s.fps ?? FPS), m = await MAKERS[s.name]!({ body, ...look, sex, rand, lean, chin, arms: arms + away, seat, seatHeight, looks: figure ? 4 : 0, read: async (n) => (await read(n)).src }, s.frames * slow, list);
      out[s.name] = { poses: m.poses.filter((_, f) => f % slow === 0), source: m.source + (flip ? ' mirrored' : ''), note: m.note }; continue;
    }
    if (s.kind === 'gait') {
      const name = list[first]!, { clip, src } = await read(name), g = bakeGait(body, src, clip.fps, s.frames, s.stride, { contactSpeed: s.contactSpeed, flight: s.name === 'jog' });
      const poses = g.poses.map((p) => stance(p, lean * 0.5, chin * 0.5, arms + away)); clear({ body, ...look }, poses);
      out[s.name] = { poses, source: name, note: `k ${g.report.kx.toFixed(2)} stance ${g.report.stance.L.toFixed(2)}/${g.report.stance.R.toFixed(2)} sink ${(g.report.sink * 100).toFixed(1)} cm lift ${(g.report.lift * 100).toFixed(1)}` };
      continue;
    }
    if (s.kind === 'umbrellaWalk') { const poses = layerUmbrella(rig, out.walk_relaxed!.poses, averagePose(out.umbrella_idle!.poses), shaft); clear({ body, ...look }, poses); out[s.name] = { poses, source: 'umbrella_idle on walk_relaxed', note: '' }; continue; }
    if (s.kind === 'phoneSit') {
      const { src } = await read(list[first]!), hold = window(src, 90, 0, rand, 24, usable(rig, s.name, src)) ?? window(src, 90, 0, rand)!, slow = FPS / (s.fps ?? FPS), under = out.sit!.poses, poses = layerPhone(Array.from({ length: s.frames }, (_, f) => under[(f * slow) % under.length]!), averagePose(hold.poses)); clear({ body, ...look }, poses, true);
      out[s.name] = { poses, source: `${list[first]} on sit`, note: '' }; continue;
    }
    if (s.kind === 'phoneWalk') {
      const { src } = await read(list[first]!), hold = window(src, 90, 0, rand, 24, usable(rig, s.name, src)) ?? window(src, 90, 0, rand)!;
      const poses = layerPhone(out.walk_relaxed!.poses, averagePose(hold.poses)); clear({ body, ...look }, poses);
      out[s.name] = { poses, source: `${list[first]} on walk_relaxed`, note: '' }; continue;
    }
    // the first take, starting with this person's own, that has a stretch without disturbing moves
    let w: Loop | undefined, name = '', share = 1;
    for (let k = 0; k < list.length && !w; k++) { name = list[(first + k) % list.length]!; const { src } = await read(name), ok = usable(rig, s.name, src); share = ok ? ok.filter(Boolean).length / ok.length : 1; w = window(src, s.frames, s.lively ?? 0, rand, s.fade, ok); }
    if (!w) { name = list[first]!; w = window((await read(name)).src, s.frames, s.lively ?? 0, rand, s.fade)!; share = 0; }
    let poses = w.poses;
    if (s.kind === 'sit') { const m = averagePose(poses), first = !figure && Math.abs(hem(m) - seat(m)) < 0.017; poses = sitDown(body, poses, first ? hem : seat, seatHeight, first ? 0.045 : undefined, figure ? 4 : 0); }
    else poses = centre(plantStanding(body, poses).map((p) => stance(p, lean, s.phone ? 0 : chin, arms * 0.6 + away)));
    clear({ body, ...look }, poses, s.kind === 'sit');
    if (s.name === 'umbrella_idle') shaft = holdUmbrella(rig, poses);
    out[s.name] = { poses, source: `${name}${flip ? ' mirrored' : ''} @${w.start}`, note: `gap ${w.gap.toFixed(2)} rad energy ${(w.energy * 30).toFixed(2)} rad/s usable ${Math.round(share * 100)}%` };
  }
  for (const s of EVERY) if (s.phone && out[s.name]) placePhone(rig, out[s.name]!.poses, /call/.test(s.name) ? 'call' : /photo|selfie/.test(s.name) ? 'photo' : 'text');
  return { clips: out, handle: shaft.axis };
}

/** What a frame must look like to be part of a loop: idling arms hang, a caller's hand is at the ear, a sitter sits up. */
function usable(rig: Rig, slot: string, src: Pose[]): boolean[] | undefined {
  const at = (n: string) => N[n]!, up = (p: Pose) => qrot(qmul(p.rot[at('spine2')]!, qinv(rig.bindRot[at('spine2')]!)), [0, 1, 0]), js = src.map((p) => joints(rig, p)), size = rig.bindPos[at('head')]![1];
  if (/^idle/.test(slot)) return js.map((j) => (['L', 'R'] as const).every((s) => j[at(`hand${s}`)]![1] < j[at(`forearm${s}`)]![1] - 0.06 * size));
  if (slot === 'phone_call' || slot === 'call_walk') return src.map((p, f) => { const j = js[f]!, h = qmul(p.rot[at('head')]!, qinv(rig.bindRot[at('head')]!)), ear = add(j[at('head')]!, qrot(h, mul([0.09, 0.04, -0.01], size / 1.55))), palm = j[at('phone')]!; return Math.hypot(...sub(ear, palm)) < 0.115 * size; });
  if (/^phone|^sit_phone/.test(slot)) return js.map((j) => { const y = j[at('handR')]![1] / size; return y > 0.66 && y < 0.95 && j[at('handR')]![2] < j[at('spine2')]![2] - 0.12; });
  // slumping sideways or checking a watch is fine once, not every five seconds
  if (slot === 'sit') return src.map((p, f) => { const u = up(p); return Math.abs(u[0]) < 0.13 && u[2] > -0.34 && (['L', 'R'] as const).every((s) => js[f]![at(`hand${s}`)]![1] < js[f]![at('spine1')]![1] + 0.05 * size); });
  return undefined;
}

/** Right arm, neck and head of a held pose carried by a walking torso. */
function layerPhone(legs: Pose[], hold: Pose): Pose[] {
  const S = N.spine2!, mean = averagePose(legs).rot[S]!, set = [...ARM_R, N.neck!, N.head!, N.jaw!];
  return legs.map((p) => {
    const o = clonePose(p), torso = slerp(mean, p.rot[S]!, 0.65), d = qmul(torso, qinv(hold.rot[S]!));
    for (const i of set) o.rot[i] = qmul(d, hold.rot[i]!);
    o.rot[N.clavicleR!] = qmul(qmul(p.rot[S]!, qinv(hold.rot[S]!)), hold.rot[N.clavicleR!]!);
    return o;
  });
}
interface Shaft { /** in the bind space of the right hand */ axis: V3; /** in the world */ dir: V3 }
const FIST = NODES.map((_, i) => i).filter((i) => /^(hand|thumb|thumbTip|index|indexTip|fingers|fingersTip)R$/.test(NODES[i]!.name));
const handDelta = (rig: Rig, p: Pose): Q4 => qmul(p.rot[N.handR!]!, qinv(rig.bindRot[N.handR!]!));

/** Lifts the right fist to chest height and straightens the wrist so that an umbrella stands over the head. Changes the poses. */
function holdUmbrella(rig: Rig, poses: Pose[]): Shaft {
  const mean = averagePose(poses), j = joints(rig, mean), top = rig.bindPos[N.head!]![1], hand = j[N.handR!]!, up = Math.max(0, 0.785 * top - hand[1]), aim: V3 = [clamp(hand[0], 0.125 * top, 0.145 * top) - hand[0], up, Math.min(hand[2], -0.13 * top) - hand[2]];
  const grip = add(add(hand, aim), qrot(handDelta(rig, mean), sub(handFrame(rig.bindPos, 'R').palm, rig.bindPos[N.handR!]!))), head = j[N.head!]!;
  const dir = norm([(head[0] - grip[0]) * 0.6, 0.54 * top, (head[2] - grip[2]) * 0.8]), was = qrot(handDelta(rig, mean), handleAxis(rig)), full = qbetween(was, dir), angle = 2 * Math.acos(Math.min(1, Math.abs(full[3])));
  const turn = slerp([0, 0, 0, 1], full, Math.min(0.6, 0.4 / Math.max(1e-3, angle))); // the wrist gives 0.4 rad at most, the rest is the angle of the shaft in the fist
  for (const p of poses) {
    const q = joints(rig, p); solveLimb(rig, p, q, ['upperArmR', 'forearmR', 'handR'], add(q[N.handR!]!, aim));
    for (const i of FIST) p.rot[i] = qmul(turn, p.rot[i]!);
  }
  return { dir, axis: qrot(qinv(handDelta(rig, averagePose(poses))), dir) };
}
/** The arm of the standing hold on a walking body; the shaft hardly sways. */
function layerUmbrella(rig: Rig, legs: Pose[], hold: Pose, shaft: Shaft): Pose[] {
  const S = N.spine2!, mean = averagePose(legs).rot[S]!;
  return legs.map((p) => {
    const o = clonePose(p), d = qmul(slerp(mean, p.rot[S]!, 0.6), qinv(hold.rot[S]!));
    for (const i of ARM_R) o.rot[i] = qmul(d, hold.rot[i]!);
    const now = qrot(handDelta(rig, o), shaft.axis), fix = qbetween(now, norm(lerp3(shaft.dir, now, 0.25)));
    for (const i of FIST) o.rot[i] = qmul(fix, o.rot[i]!);
    return o;
  });
}

/** Turns the phone towards the eyes (texting), upright as well (pictures), or lays it along the cheek (calling). One constant grip per clip. */
function placePhone(rig: Rig, poses: Pose[], how: 'text' | 'call' | 'photo'): void {
  const P = N.phone!, H = N.handR!, eye = add(rig.bindPos[N.head!]!, mul([0, 0.075, -0.09], rig.bindPos[N.head!]![1] / 1.55)), headB = rig.bindPos[N.head!]!;
  const wish = poses.map((p) => {
    const j = joints(rig, p), h = qmul(p.rot[H]!, qinv(rig.bindRot[H]!)), base = qmul(h, rig.bindRot[P]!), hd = qmul(p.rot[N.head!]!, qinv(rig.bindRot[N.head!]!));
    const e = add(j[N.head!]!, qrot(hd, sub(eye, headB))), y0 = qrot(base, [0, 1, 0]), z0 = qrot(base, [0, 0, 1]);
    let z: V3, y: V3;
    if (how === 'photo') { z = norm(sub(e, j[P]!)); y = [0, 1, 0]; }
    else if (how === 'call') { const side = qrot(hd, [1, 0, 0]); z = norm(add(mul(norm(sub(e, j[P]!)), 0.0), mul(side, -1))); y = norm(add(qrot(hd, [0, 0.86, 0.5]), mul(y0, 0.35))); }
    else { z = norm(add(mul(z0, 0.55), norm(sub(e, j[P]!)))); y = y0; }
    y = norm(sub(y, mul(z, dot(y, z)))); const x = cross(y, z);
    const q = fromAxes(x, y, z);
    return qmul(qinv(p.rot[H]!), q);
  });
  const q = qmean(wish);
  for (const p of poses) p.rot[P] = qmul(p.rot[H]!, q);
}
