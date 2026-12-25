/**
 * The sound of recorded walks and what the meters say about it: bun tools/audio/listen.ts <folder of scenes.ts> <folder for results> [scene…] [--wav] [--jobs 4] [--code <other copy of the project>]
 * Plays the walks through src/audio on tools/audio/webaudio.ts, without a browser. --wav also keeps the mix, to look at or to listen to.
 */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AudioFrame } from '../../src/audio/scene.ts';
import type { Venue } from '../../src/audio/venues.ts';
import { rng } from '../../src/core/geo.ts';
import { crest, loudness, octaves, stands, stereo, tones, truePeak } from './measure.ts';
import { FPS, SCENES } from './scenes.ts';
import { Context, install } from './webaudio.ts';

export const RATE = 44100, VOLUME = 0.7;
/** The layers from before there were buses. */ const PARTS = ['steps', 'street', 'town', 'weather', 'wild', 'birds', 'night', 'rotor'];
const num = (v: number, d = 1) => +v.toFixed(d), sorted = (a: number[]) => a.slice().sort((x, y) => x - y);
export interface Report { scene: string; lufs: number; short: number; momentary: number; range: number; peak: number; crest: number; width: number; alike: number; octaves: number[]; tones: string[]; parts: Record<string, { lufs: number; top: number; leads: number }>; squeeze: { most: number; usual: number }; voices: { most: number; usual: number }; js: { usual: number; most: number }; memory: number; /** Footsteps above everything else in their best octave, dB. */ steps: { usual: number; worst: number }; curve: number[]; stems: Record<string, number[]> }

/** Loads the soundscape of a copy of the project, with all its recordings. */
export async function studio(code = join(import.meta.dir, '../..')) {
  install(); const { Bank } = await import(join(code, 'src/audio/bank.ts')), { Soundscape } = await import(join(code, 'src/audio/soundscape.ts')), bank = new Bank((f: string) => Bun.file(join(code, 'public/audio', f)).arrayBuffer(), rng(7), Infinity); console.warn = (...a: unknown[]) => { throw new Error(a.join(' ')); }; await bank.all(); if (bank.tidy.length && !('needed' in bank)) bank.tidy = () => {}; // (the old one forgets what the next run still needs)
  const known = (await import(join(code, 'src/audio/takes.ts'))).TAKES as object; return { /** Knows terraces (an older copy would take them for bars). */ roofs: 'VENUE_REACH' in (await import(join(code, 'src/audio/venues.ts'))), /** Grounds that this copy has steps for. */ has: (ground: string) => `step.${ground}` in known, bank, make: (ctx: Context, seed?: number) => new Soundscape({ context: ctx, bank, seed }) };
}
export type Studio = Awaited<ReturnType<typeof studio>>;
export async function walk(folder: string, scene: string, has: Studio['has'] = () => true, roofs = true): Promise<AudioFrame[]> { const f = (await Bun.file(join(folder, `${scene}.json`)).json()) as AudioFrame[], v = await Bun.file(join(folder, 'venues.json')).json(), same = new Map<string, Venue>(); /* a door stays the same object from frame to frame, as in the city */ for (const q of f) if (!has(q.surface) && q.surface !== 'metal') q.surface = 'concrete'; for (const q of f) { if (!roofs) q.venues = q.venues?.filter((d) => d.kind !== 'roof' && d.kind !== 'patio'); (q as Doors).ajar = q.venues?.map((d) => d.ajar); (q as Doors).far = q.venues?.map((d) => d.extra); } for (const q of f) q.venues = (q.venues ?? v).map((d: Venue) => { const k = `${d.x} ${d.z} ${d.kind}`, own = same.get(k); if (!own) same.set(k, d); return own ?? d; }); return f; }
/** How far each door stands open, and what lies in between, changes from frame to frame. */ interface Doors { ajar?: (number | undefined)[]; far?: (number | undefined)[] }
const swing = (f: AudioFrame & Doors): AudioFrame => { f.ajar?.forEach((a, i) => { f.venues![i]!.ajar = a; f.venues![i]!.extra = f.far![i]; }); return f; };

/** Renders a walk; every part or bus also on its own. */
export function render(s: Studio, frames: AudioFrame[]): { mix: Float32Array[]; parts: [string, Float32Array[]][]; voices: number[]; pull: number[]; js: number[]; memory: number } {
  const seconds = frames.length / FPS, voices: number[] = [], pull: number[] = [], js: number[] = []; let memory = 0;
  const run = (part?: string) => {
    const c = new Context(2, 0, RATE), w = s.make(c), rig = w.rig, taps = Object.entries((rig.desk.taps ?? {}) as Record<string, never>); w.setVolume(VOLUME); if (part) for (const p of PARTS) if (p !== part && rig[p]) { rig[p].update = () => {}; if (rig[p].event) rig[p].event = () => {}; }
    const out = c.render(seconds, taps.map(([, n]) => n), FPS, (k) => { const t = performance.now(); w.update(1 / FPS, swing(frames[Math.min(k, frames.length - 1)]!)); if (!part) { js.push(performance.now() - t); voices.push(c.playing.size); pull.push(c.squash[0]?.reduction ?? 0); if (k % FPS === 0) memory = Math.max(memory, s.bank.needed ?? 0); } }); return { out, taps, w };
  };
  const { out, taps, w } = run(), k = (w.rig.desk.monitor as number) ?? 1; // buses are tapped before the volume
  return { mix: out[0]!, voices, pull, js, memory, parts: taps.length ? taps.map(([n], i) => [n, out[i + 1]!.map((x) => x.map((v) => v * k))]) : PARTS.filter((p) => w.rig[p]).map((p) => [p, run(p).out[0]!]) };
}

export function report(scene: string, r: ReturnType<typeof render>): Report {
  const late = (p: Float32Array[]) => p.map((x) => x.subarray(2 * RATE)), mix = late(r.mix), all = loudness(mix, RATE), parts = r.parts.map(([n, x]) => [n, loudness(late(x), RATE)] as const), first = new Map<string, number>(); // (the first two seconds are still rising)
  for (let k = 0; k < all.curve.length; k++) { let best = parts[0]!; for (const p of parts) if (p[1].curve[k]! > best[1].curve[k]!) best = p; first.set(best[0], (first.get(best[0]) ?? 0) + 1); }
  const st = stereo(mix), p = sorted(r.pull), v = sorted(r.voices), j = sorted(r.js.slice(5)), own = r.parts.find(([n]) => n === 'steps')?.[1], feet = own ? stands(late(own), mix, RATE) : { usual: 0, worst: 0 };
  return { scene, lufs: num(all.integrated), short: num(all.short), momentary: num(all.momentary), range: num(all.range), peak: num(truePeak(mix)), crest: num(crest(mix)), width: num(st.width, 2), alike: num(st.alike, 2), octaves: octaves(mix, RATE).map((x) => num(x)), tones: tones(mix, RATE).map(([f, d]) => `${Math.round(f)} Hz +${num(d)}`), memory: num(r.memory / 1e6),
    parts: Object.fromEntries(parts.map(([n, l]) => [n, { lufs: num(l.integrated), top: num(l.momentary), leads: num((100 * (first.get(n) ?? 0)) / all.curve.length, 0) }])), squeeze: { most: num(p[0]!), usual: num(p[p.length >> 1]!) }, voices: { most: v.at(-1)!, usual: v[v.length >> 1]! }, js: { usual: num(j[j.length >> 1]!, 3), most: num(j[Math.floor(j.length * 0.99)]!, 2) }, steps: { usual: num(feet.usual), worst: num(feet.worst) }, curve: all.curve.map((x) => num(x)), stems: Object.fromEntries(parts.map(([n, l]) => [n, l.curve.map((x) => num(x))])) };
}
const f1 = (v: number, w = 6) => v.toFixed(1).padStart(w);
export const line = (r: Report): string => `${r.scene.padEnd(8)}${f1(r.lufs)} LUFS, short ${f1(r.short)}, momentary ${f1(r.momentary)}, range ${f1(r.range, 4)}, peak ${f1(r.peak, 5)} dBTP, crest ${f1(r.crest, 4)}, width ${r.width}, alike ${r.alike}, squeezed ${r.squeeze.usual}/${r.squeeze.most} dB, sources ${r.voices.usual}/${r.voices.most}, js ${r.js.usual}/${r.js.most} ms${r.memory ? `, ${r.memory} MB` : ''}, steps stand out by ${r.steps.usual}/${r.steps.worst} dB
         octaves ${r.octaves.map((v) => v.toFixed(0)).join(' ')}${r.tones.length ? `  tones ${r.tones.slice(0, 4).join(', ')}` : ''}
         ${Object.entries(r.parts).filter(([, p]) => p.lufs > -69).map(([k, p]) => `${k} ${p.lufs}/${p.top}${p.leads ? ` leads ${p.leads}%` : ''}`).join(', ')}`;

/** Whether a scene comes to what scenes.ts asks for. */
const kept = (r: Report): string => { const w = SCENES[r.scene]?.want, say = (what: string, is: number, [lo, hi]: readonly [number, number]) => `${what} ${is} LUFS, wanted ${lo} to ${hi}: ${is >= lo && is <= hi ? 'yes' : 'NO'}`; return w ? `\n         ${[w.all && say('all', r.lufs, w.all), w.music && say('music', r.parts.music?.lufs ?? -99, w.music)].filter(Boolean).join('; ')}` : ''; };

export async function wav(file: string, ch: Float32Array[], rate: number): Promise<void> {
  const n = ch[0]!.length, c = ch.length, body = new Float32Array(n * c); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) body[i * c + k] = ch[k]![i]!; const h = new DataView(new ArrayBuffer(44)), w = (o: number, s: string) => [...s].forEach((q, i) => h.setUint8(o + i, q.charCodeAt(0)));
  w(0, 'RIFF'); h.setUint32(4, 36 + body.byteLength, true); w(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 3, true); h.setUint16(22, c, true); h.setUint32(24, rate, true); h.setUint32(28, rate * 4 * c, true); h.setUint16(32, 4 * c, true); h.setUint16(34, 32, true); w(36, 'data'); h.setUint32(40, body.byteLength, true); await Bun.write(file, new Blob([h.buffer as ArrayBuffer, body]));
}

if (import.meta.main) {
  const a = process.argv.slice(2), opt = (k: string) => { const i = a.indexOf(k); return i < 0 ? undefined : a.splice(i, 2)[1]; }, at = opt('--code'), code = at && resolve(at), jobs = +(opt('--jobs') ?? 4), keep = a.includes('--wav'), child = a.includes('--child'), [frames = '', out = '', ...only] = a.filter((q) => !q.startsWith('--')), names = only.length ? only : Object.keys(SCENES); mkdirSync(out, { recursive: true });
  if (!child && names.length > 1) { // one process per scene, a few at a time
    const queue = names.slice(), said: Record<string, string> = {}; await Promise.all(Array.from({ length: jobs }, async () => { for (let n = queue.shift(); n; n = queue.shift()) { const p = Bun.spawn([process.execPath, import.meta.path, frames, out, n, '--child', ...(keep ? ['--wav'] : []), ...(code ? ['--code', code] : [])], { stdout: 'pipe', stderr: 'inherit' }); said[n] = (await new Response(p.stdout).text()).trimEnd(); } })); for (const n of names) console.log(said[n]);
  } else { const s = await studio(code); for (const n of names) { const r = render(s, await walk(frames, n, s.has, s.roofs)), rep = report(n, r); if (keep) await wav(join(out, `${n}.wav`), r.mix, RATE); await Bun.write(join(out, `${n}.json`), JSON.stringify(rep)); console.log(line(rep) + kept(rep)); } }
  process.exit(0);
}
