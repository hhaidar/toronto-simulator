/** The strong man of the square: rests, gets down, does push-ups, gets up, shows his arms or waves, and begins again. Somebody always watches. */
import { PRESS_TOPS, type EncounterPlace } from '../shared/encounter-places.ts';
import { ACT, WHO } from '../sim/types.ts';
import type { Room } from '../sim/peds.ts';
import type { Rand } from '../sim/util.ts';
import type { EncounterBody } from './encounter-body.ts';
import { Actor, Audience, FAR, NEAR, type Eye, type Scene, type Show, type Town, type V3 } from './encounter-people.ts';
import { poseAt } from './people-assets.ts';

const ONE = new Float32Array(12), ease = (t: number): number => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
interface Track { clip: number; t: number }
/** Somebody with a body of their own: plays its clips, one going over into the next. */
class Player extends Actor {
  now: Track; private was: Track | null = null; private mix = 1; private fade = 0.3;
  constructor(id: number, at: number, readonly body: EncounterBody, first: string, t = 0) { super(id); this.at = at; this.now = { clip: this.clip(first), t }; }
  private get clips(): EncounterBody['own']['assets']['clips'] { return this.body.own.assets.clips; } private clip(name: string): number { return Math.max(0, this.clips.findIndex((c) => c.name === name)); }
  get playing(): string { return this.clips[this.now.clip]!.name; } get long(): number { const q = this.clips[this.now.clip]!; return q.frames / q.fps; } get loops(): boolean { return this.clips[this.now.clip]!.loop; }
  go(name: string, fade: number, t = 0): void { this.was = { ...this.now }; this.mix = 0; this.fade = fade; this.now = { clip: this.clip(name), t }; }
  /** Time goes by in the clips. A walk keeps to the ground instead. */
  play(dt: number): void { if (this.was) { this.was.t += dt; if ((this.mix += dt / this.fade) >= 1) { this.mix = 1; this.was = null; } } const c = this.clips[this.now.clip]!; if (c.stride > 0) this.now.t = (this.dist / c.stride) * (c.frames / c.fps); else this.now.t += dt; }
  /** Walks when they move, stands when they do not. */
  stroll(): void { const moving = this.action === ACT.Walk && this.speed > 0.15, name = moving ? 'walk' : 'stand'; if (this.playing !== name) this.go(name, 0.3); }
  /** Two frames of a clip, how far it is from one to the other, and the frame that it is at in the clip. */
  frame({ clip, t }: Track = this.now): [a: number, b: number, u: number, at: number] { const c = this.clips[clip]!, x = c.loop ? (((t * c.fps) % c.frames) + c.frames) % c.frames : Math.max(0, Math.min(c.frames - 1, t * c.fps)), a = Math.min(c.frames - 1, Math.floor(x)), b = c.loop ? (a + 1) % c.frames : Math.min(c.frames - 1, a + 1), o = this.body.own.person.clipOffset[clip]!; return [o + a, o + b, x - a, x]; }
  /** Where the middle of the head is. */
  head(): V3 { const { assets, person } = this.body.own, q = poseAt(person.motion, this.frame()[0] * assets.bones + assets.sockets.head!, ONE), h = person.height * 0.9, x = q[1]! * h + q[3]!, y = q[5]! * h + q[7]!, z = q[9]! * h + q[11]!, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.x + c * x + s * z, this.y + y, this.z - s * x + c * z]; }
  draw(): void {
    if (this.i < 0) return; const { assets, person } = this.body.own, B = assets.bones, out = this.body.place(this.x, this.y, this.z, this.yaw).fill(0), w = this.was ? ease(this.mix) : 1;
    for (const [track, k] of [[this.now, w], [this.was, 1 - w]] as const) { if (!track || k <= 0) continue; const [p, q, u] = this.frame(track); for (const [f, v] of [[p, k * (1 - u)], [q, k * u]] as const) if (v > 0) for (let n = 0; n < B; n++) { poseAt(person.motion, f * B + n, ONE); for (let i = 0; i < 12; i++) out[n * 12 + i]! += ONE[i]! * v; } }
  }
}

export class Strong implements Scene {
  readonly name = 'strong'; over = false; near = 999; readonly man: Player; /** nobody to be seen: side by side from his feet to his hands, so that nobody steps over him while he lies there */ readonly room: Actor[]; readonly todo: [name: string, loops: number][] = []; private left = 1; rounds: number; private idle = 0; private last = ''; leaving = false; private unseen = 0; told = ''; /** his arms reach out, and he lies there at full length */ rooms: Room[] = [];
  readonly show: Show = { see: [0, 1.2, 0], along: 0, applaud: 0, photo: 0.2, wave: 0, beat: 9 }; readonly cast = [];

  private constructor(private readonly t: Town, private readonly r: Rand, readonly place: EncounterPlace, body: EncounterBody, i: number, room: number[], readonly crowd: Audience) {
    const F = t.folk; this.man = new Player(F.id[i]!, i, body, 'rest', r.range(0, 4)); this.room = room.map((j) => { const a = new Actor(F.id[j]!); a.at = j; return a; }); this.rounds = 4 + r.int(4); if (r.next() < 0.75) this.round();
  }
  static begin(t: Town, r: Rand, p: EncounterPlace, body: EncounterBody, cold: boolean): Strong | null {
    const F = t.folk, a = new Audience(t, r, p.x, p.z, p.yaw, 2.5); if (a.prepare(4 + r.int(cold ? 3 : 5)) < 5 || F.crowded(p.x, p.z, 1.3, F.n)) return null; const i = F.hire(p.x, p.z, p.yaw, 0, 0, WHO.Late); if (i < 0) return null;
    const room: number[] = []; for (const d of [1, 0.5, -0.4, -0.8]) { const j = F.hire(p.x + Math.sin(p.yaw) * d, p.z + Math.cos(p.yaw) * d, p.yaw, 0, 0, WHO.Late); if (j < 0) { for (const k of [i, ...room]) F.dismiss(k); return null; } room.push(j); } const s = new Strong(t, r, p, body, i, room, a); a.fill(); return s;
  }
  /** `loops`: how often a clip is played, or how long if it goes round. */ play(name: string, loops: number, fade: number, t = 0): void { this.man.go(name, fade, t); this.left = loops; }
  private round(): void { const R = this.r; this.todo.push(['down', 1], ['press', 2 + R.int(3)], ['up', 1]); const all = ['flex', 'clap', 'wave', 'thanks', 'flex'].filter((n) => n !== this.last); this.last = all[R.int(all.length)]!; this.todo.push([this.last, 1], [R.next() < 0.7 ? 'rest' : 'stand', 1 + R.int(2)]); }

  step(dt: number, eye: Eye, wet: boolean): void {
    const { t, man, room, show: S } = this; if (!man.find(t) || (this.near < 999 && Math.hypot(man.x - eye.x, man.z - eye.z) > FAR + 40)) { this.end(); return; } for (const q of room) q.find(t);
    if (this.leaving) this.rooms.length = 0; else if (!this.rooms.length) { const p = this.place, own = new Set([man.id, ...room.map((q) => q.id)]); this.rooms = [[0, 1.25], [0.8, 1.1]].map(([d, r]) => ({ x: p.x + Math.sin(p.yaw) * d!, z: p.z + Math.cos(p.yaw) * d!, r: r!, own })); }
    if (dt > 0) { man.play(dt); if (this.leaving) this.away(dt); else if (man.now.t >= man.long * this.left - (man.loops ? 0 : 1 / 30)) this.next(wet); }
    // where his head is, and the beat of the push-ups
    S.see = man.head(); S.see[1] -= 0.05; const n = man.playing, press = n === 'press'; S.beat = 9; if (press) { const at = man.frame()[3], c = man.body.own.assets.clips[man.now.clip]!; for (const b of PRESS_TOPS) for (const w of [-c.frames, 0, c.frames]) { const d = (b + w - at) / c.fps; if (Math.abs(d) < Math.abs(S.beat)) S.beat = d; } }
    S.along = press ? 0.42 : 0; S.applaud = n === 'up' ? 0.62 : n === 'flex' || n === 'clap' || n === 'thanks' ? 0.5 : n === 'rest' ? 0.08 : 0; S.photo = press || n === 'flex' ? 0.34 : 0.16; S.wave = n === 'wave' ? 0.45 : 0; if (n !== this.told) { this.told = n; for (const o of this.crowd.all) o.next = Math.min(o.next, this.r.range(0.15, press ? 3 : 1.4)); }
    man.hide(t); for (const q of room) if (q.i >= 0) q.hide(t); this.near = Math.hypot(man.x - eye.x, man.z - eye.z);
  }
  private next(wet: boolean): void {
    let q = this.todo.shift(); if (!q) { if (this.near < 80 || ++this.idle > 12) this.rounds--; /* as long as nobody is there who could see it, it does not count */ if (this.rounds <= 0 || wet) { if (this.last === 'bye') { this.leave(); return; } this.last = 'bye'; this.todo.push(['wave', 1]); q = ['thanks', 1]; } else { this.round(); q = this.todo.shift()!; } }
    this.play(q[0], q[1], q[0] === 'press' || this.man.playing === 'press' ? 0.12 : 0.36);
  }
  /** He walks off like anybody else and is gone once nobody sees it. */
  private leave(): void { const F = this.t.folk; this.leaving = true; for (const q of this.room) if (q.i >= 0) F.dismiss(q.i); this.room.length = 0; F.release(this.man.i); F.pace[this.man.i] = 1.3; this.crowd.close(); }
  private away(dt: number): void { const m = this.man; m.stroll(); this.unseen = this.t.ctx.hidden(m.x, m.z, NEAR, FAR) ? this.unseen + dt : 0; if (this.unseen > 5) { this.t.folk.dismiss(m.i); this.end(); } }
  private end(): void { if (this.over) return; this.over = true; this.crowd.close(); for (const q of [this.man, ...this.room]) { const j = this.t.folk.find(q.id, q.at); if (j >= 0) this.t.folk.dismiss(j); } this.room.length = 0; }
  draw(): void { if (!this.over) this.man.draw(); }
}
