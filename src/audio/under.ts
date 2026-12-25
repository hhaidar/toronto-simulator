/**
 * Below the street: the hall, trains out in the tunnel, trains that come in and leave, their doors, the ride. The recordings have names of their own (metro_*); as long as one is
 * missing another stands in, or it stays silent. The city above is shut out on the way down the stairs (Desk.open).
 */
import { falloff, Loop, Place, type Desk, type Shot } from './desk.ts';
import type { Scene } from './scene.ts';
import { TAKES, type SoundName } from './takes.ts';
import { Hoist } from './hoist.ts';

/** A train as one hears it: the point of it that is next to the ears. */
export interface MetroHeard { id: number; x: number; y: number; z: number; /** m/s */ v: number; /** Out in the tunnel, not yet at the platform: 0..1. */ far: number }
export interface MetroSound {
  /** 0 on the pavement, 1 where nothing of the city arrives. */ deep: number; /** In a train: it. */ ride: MetroHeard | null; trains: MetroHeard[]; /** 1 in a station, 0 in the tunnel. */ hall: number;
  /** In the glass cabin of the CN Tower: how fast (share of full speed), how high up (share of the way), how far its doors are shut. */ lift?: { v: number; high: number; shut: number; x: number; y: number; z: number } | undefined;
  /** What trains nearby did in this frame, at the door that is next to the ears. */ events: { kind: string; x: number; y: number; z: number; mine: boolean }[];
}
const have = (n: string): n is SoundName => n in TAKES;
/** The recording, or what stands in for it. */ const pick = (n: string, ...others: string[]): SoundName | null => [n, ...others].find(have) ?? null;
const cuts = (n: SoundName): number => (TAKES[n] as { cuts?: readonly unknown[] }).cuts?.length ?? 0;

/** Rolling of one train: a place that moves with it. */
class Roll { readonly place: Place; readonly in: Loop | null; readonly low: Loop | null; id = -1; constructor(desk: Desk) { this.place = new Place(desk, 'events'); const a = pick('metro_in', 'tramRoll'), b = pick('metro_low', 'trainRoll'); this.in = a && new Loop(desk, a, this.place.input, { tau: 0.12, below: true }); this.low = b && new Loop(desk, b, this.place.input, { tau: 0.3, below: true }); } }

export class Under {
  private readonly hall: Loop | null; private readonly ride: Loop | null; private readonly rumble: Loop | null; /** The ventilation of a car, all there is to hear while it stands. */ private readonly fan: Loop | null; private readonly rolls: Roll[]; private was = -1; private bells: AudioBuffer | null = null; private readonly hoist: Hoist; private readonly draught: Loop | null;
  constructor(private readonly desk: Desk) {
    const bed = (n: SoundName | null, tau: number) => n && new Loop(desk, n, desk.bus.events, { tau, below: true }); this.hall = bed(pick('metro_hall', 'station'), 1); this.ride = bed(pick('metro_ride', 'tramRoll'), 0.2); this.rumble = have('metro_ride') ? null : bed(pick('trainRoll'), 0.25); this.fan = bed(pick('hvac'), 0.6); this.rolls = [new Roll(desk), new Roll(desk)]; this.hoist = new Hoist(desk); this.draught = bed(pick('windHigh', 'wind'), 0.5);
  }
  /** Every control step. */
  update(s: Scene): void {
    const m = s.f.metro, deep = m?.deep ?? 0; this.desk.open = (1 - deep) ** 2.2; if (!deep && this.was === 0) return; this.was = deep; const own = have('metro_hall') ? 1 : 0.6;
    this.hall?.set(m?.lift ? 0 : deep * own * (m?.ride ? 0.05 : 0.16 + 0.12 * (m?.hall ?? 0)));
    // the lift in the tower: its motor far above, the air of the shaft along the glass, more of it the higher and the faster
    const l = m?.lift; this.hoist.set(l ? l.shut * (0.012 + 0.05 * l.v ** 0.8) : 0, 0.55 + 0.45 * (l?.v ?? 0)); this.draught?.set(l ? l.shut * (0.015 + 0.15 * l.v ** 1.6 * (0.5 + 0.5 * l.high)) : 0, 0.8 + 0.25 * (l?.v ?? 0));
    // inside: the wheels, louder and higher with the speed
    const r = m?.ride, v = r ? r.v / 15 : 0, up = have('metro_ride') ? 1 : 0.8; this.ride?.set(r ? up * (0.015 + 0.62 * v ** 1.2) : 0, 0.62 + 0.5 * v); this.rumble?.set(r ? 0.03 + 0.55 * v : 0, 0.7 + 0.35 * v); this.fan?.set(r ? 0.2 : l ? 0.13 : 0, 0.86);
    // outside: up to two trains, each from where it is; out of the tunnel only the rumble arrives
    const near = (m?.trains ?? []).slice(0, 2), left = near.filter((t) => !this.rolls.some((q) => q.id === t.id)); for (const q of this.rolls) {
      let t = near.find((e) => e.id === q.id); if (!t) { q.id = -1; const n = left.shift(); if (n) { q.id = n.id; t = n; } } if (!t || r) { q.in?.set(0); q.low?.set(0); if (!t) q.place.to(0, 0, 4000, 0.5, 0.1); continue; }
      const w = Math.min(1.2, t.v / 14), h = s.head.at(t.x, t.z, t.y), a = falloff(h.d, 7), out = 1 - t.far; q.place.to(1, h.pan, Math.min(h.tone, 700 + 9000 * out), 0.55 + 0.5 * t.far, 0.06); q.in?.set(0.75 * a * w ** 1.1 * (0.12 + 0.88 * out), 0.7 + 0.42 * w, a); q.low?.set(0.7 * falloff(h.d, 45) * w * (0.35 + 0.65 * t.far), 0.72 + 0.3 * w, 0.6);
    }
  }
  /** Every frame: doors cannot wait for the next step. */
  event(kind: string, x: number, y: number, z: number, mine: boolean, s: Scene): void {
    const d = this.desk, h = s.head, doors = pick('metro_doors'), at = (n: SoundName, gain: number, o: Partial<Shot> = {}): void => { h.at(x, z, y); if (h.d > 90) return; d.shot(n, { ...o, gain: gain * (mine ? 1 : falloff(h.d, 6)), pan: h.pan * 0.8, dark: Math.min(o.dark ?? 16000, h.tone), echo: mine ? 0.12 : 0.5, below: true, late: 0.4 }); };
    if (kind === 'bell' || kind === 'liftopen' || kind === 'liftclose') { h.at(x, z, y); if (h.d < 40) this.hoist.play(kind, mine ? 1 : falloff(h.d, 5), h.pan * 0.7, h.tone); return; }
    if (kind === 'chime') { if (doors) at(doors, 0.5, { variant: 0 }); else this.notes(x, y, z, mine, s); }
    else if (kind === 'open') { if (doors && cuts(doors) > 1) at(doors, 0.5, { variant: 1 }); else at('door', 0.36, { variant: 1, part: [0, 1.5] }); }
    else if (kind === 'close') { if (doors && cuts(doors) > 2) at(doors, 0.5, { variant: 2 }); else at('door', 0.3, { variant: 2, part: [0, 1.7] }); }
    else if (kind === 'arrive') { const b = pick('metro_brake', 'brakes'); if (b) at(b, b === 'brakes' ? 0.16 : 0.45, { after: 3 }); }
    else if (kind === 'horn') at('horn', 0.6, { rate: 0.8 });
  }
  /** Three falling notes, a soft bell each: ours, until there is a recording. */
  private notes(x: number, y: number, z: number, mine: boolean, s: Scene): void {
    const d = this.desk, c = d.ctx, h = s.head.at(x, z, y); if (h.d > 60) return; const r = c.sampleRate; if (!this.bells) { const b = (this.bells = c.createBuffer(1, Math.ceil(r * 1.8), r)), o = b.getChannelData(0); [659.3, 523.3, 392].forEach((hz, i) => { for (let k = Math.ceil(i * 0.38 * r), n = 0; k < o.length && n < r; k++, n++) { const t = n / r, w = 2 * Math.PI * hz * t; o[k]! += Math.min(1, t / 0.006) * (Math.sin(w) * Math.exp(-t * 6) + 0.2 * Math.sin(2 * w) * Math.exp(-t * 14)) * Math.min(1, (1 - t) * 20); } }); }
    const q = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), e = c.createGain(); q.buffer = this.bells; g.gain.value = 0.14 * (mine ? 1 : falloff(h.d, 6)); p.pan.value = h.pan * 0.7; e.gain.value = 0.5; q.connect(g).connect(p).connect(d.bus.events); g.connect(e).connect(d.echo); q.onended = () => { for (const n of [q, g, p, e]) n.disconnect(); }; q.start(d.now + 0.02);
  }
}
