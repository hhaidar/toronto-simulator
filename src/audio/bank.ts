/**
 * The recordings: fetched in the background, the most important ones first, long ones when they are wanted, and decoded when somebody wants to hear them. What
 * has been silent for longest is forgotten again when more than BUDGET is decoded; its compressed bytes stay, so it is back
 * within a blink. Nothing is ever copied: loops and takes are played out of the middle of the decoded file.
 */
import { fetchFile } from '../shared/at.ts';
import { lineFree } from '../shared/line.ts';
import { LEAD, TAKES, type SoundName, type TakeInfo } from './takes.ts';

export type { SoundName } from './takes.ts';
/** Samples per second of everything that is mixed. */
export const RATE = 44100;
const INFO: Record<SoundName, TakeInfo> = TAKES;
/** What any street needs; the others follow in the order of the table. */
const FIRST: SoundName[] = ['cityDay', 'step.concrete', 'wash', 'babble', 'voices', 'tyre', 'engine', 'hvac', 'tramRoll', 'gong', 'door', 'wind'];
/** Decoded sound that may lie around, bytes. */
export const BUDGET = 56e6;

interface Sound { bytes: Promise<ArrayBuffer> | null; buffer: AudioBuffer | null; work: Promise<void> | null; failed: boolean; /** Loops that play it. */ held: number; /** When it was last asked for. */ used: number }
/** A sound, or one take of a sound whose takes have files of their own. */ type Key = SoundName | `${SoundName}-${number}`;
/** Where a take lies in its file, seconds. */
export interface Take { buffer: AudioBuffer; from: number; seconds: number }

const fetchTake = async (file: string): Promise<ArrayBuffer> => { const r = await fetchFile(`/audio/${file}`); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); };
/** The first moments of a loop are blended with what was recorded after its end, which is the same music: no seam. */
function seam(b: AudioBuffer, seconds: number): void {
  const a = Math.round(LEAD * b.sampleRate), n = Math.round(seconds * b.sampleRate), f = Math.min(a, b.length - a - n); if (f <= 0) return;
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < f; i++) x[a + i] = (x[a + i]! * i + x[a + n + i]! * (f - i)) / f; }
}

export class Bank {
  private readonly sounds = new Map<Key, Sound>(); /** The takes heard last, newest first. */ private readonly last = new Map<SoundName, number[]>(); private readonly decoders = new Map<number, OfflineAudioContext>(); private told = false; private clock = 0;
  /** Bytes of decoded sound. */ size = 0;
  constructor(private readonly get: (file: string) => Promise<ArrayBuffer> = fetchTake, private readonly rnd: () => number = Math.random, private readonly budget = BUDGET) { void this.fetchAll(); }

  /** How many takes there are of a single sound. */
  count(name: SoundName): number { return INFO[name].cuts?.length ?? 1; }
  /** An endless sound, or null while it is on its way: play it between LEAD and LEAD + its length. */
  loop(name: SoundName): AudioBuffer | null { return this.want(name).buffer; }
  length(name: SoundName): number { return INFO[name].loop ?? 0; }
  /** Any take but those heard lately, of all or of a part of them. With two they take turns, mostly. */
  pick(name: SoundName, from = 0, to = this.count(name)): number {
    const n = to - from; if (n < 2) return from; let l = this.last.get(name); if (!l) this.last.set(name, (l = [])); const free: number[] = []; for (let k = from; k < to; k++) if (!l.includes(k)) free.push(k); if (n === 2 && this.rnd() < 0.2) free.push(from, from + 1);
    const k = free.length ? free[Math.floor(this.rnd() * free.length)]! : from + Math.floor(this.rnd() * n); l.unshift(k); l.length = Math.min(l.length, Math.max(1, n >> 1)); return k;
  }
  /** One of the takes of a single sound, or null while it is on its way. */
  take(name: SoundName, variant: number): Take | null { const cuts = INFO[name].cuts!, k = variant % cuts.length, b = this.want(this.key(name, k)).buffer, c = cuts[k]!; return b && { buffer: b, from: c[0]!, seconds: c[1]! }; }
  /** Resolves when it can be played, or never will be. */
  ready(name: SoundName, variant = 0): Promise<void> { return this.decode(this.key(name, variant % this.count(name))); }
  /** Somebody starts (1) or stops (-1) playing a loop. */
  hold(name: SoundName, by: 1 | -1): void { this.sound(name).held += by; }
  /** Call now and then with the seconds since the last time. */
  tidy(seconds: number): void {
    this.clock += seconds; while (this.size > this.budget) { let old: Sound | null = null; for (const s of this.sounds.values()) if (s.buffer && !s.held && this.clock - s.used > 4 && (!old || s.used < old.used)) old = s; if (!old) return; this.size -= bytesOf(old.buffer!); old.buffer = null; }
  }
  /** Bytes of what somebody wanted to hear lately: this much has to stay. For tests. */
  get needed(): number { let n = 0; for (const s of this.sounds.values()) if (s.buffer && (s.held || (s.used && this.clock - s.used < 4))) n += bytesOf(s.buffer); return n; }
  /** Decodes everything at once: for tests. */
  async all(): Promise<void> { await Promise.all(this.keys().map((k) => this.decode(k))); }

  private key(name: SoundName, k: number): Key { return INFO[name].split ? `${name}-${k}` : name; }
  private keys(names = Object.keys(INFO) as SoundName[]): Key[] { return names.flatMap((n): Key[] => (INFO[n].split ? INFO[n].cuts!.map((_, k): Key => `${n}-${k}`) : [n])); }
  private info(k: Key): TakeInfo & { url: string } { const own = k.match(/^(.+)-(\d+)$/), i = INFO[(own ? own[1] : k) as SoundName]; return { ...i, url: own ? i.file.replace('.ogg', `-${own[2]}.ogg`) : i.file }; }
  private sound(name: Key): Sound { let s = this.sounds.get(name); if (!s) this.sounds.set(name, (s = { bytes: null, buffer: null, work: null, failed: false, held: 0, used: 0 })); return s; }
  private want(name: Key): Sound { const s = this.sound(name); s.used = this.clock; if (!s.buffer) void this.decode(name); return s; }
  private bytes(name: Key): Promise<ArrayBuffer> { const s = this.sound(name); if (!s.bytes) { s.bytes = this.get(this.info(name).url); s.bytes.catch(() => {}); } return s.bytes; }
  private decoder(rate: number): OfflineAudioContext { let d = this.decoders.get(rate); if (!d) this.decoders.set(rate, (d = new OfflineAudioContext(2, 1, rate))); return d; }
  /** What every street needs three at a time, the rest one by one, so that they never get in the way of anything else. What has files of its own, is wanted only at some places, or goes on without end (rain, crickets, a guitar: they fade in anyway) waits until somebody asks. */
  private async fetchAll(): Promise<void> {
    await lineFree('sight'); // (nobody hears anything before there is something to see)
    const get = async (names: IterableIterator<Key>): Promise<void> => { for (const n of names) await this.bytes(n).catch(() => {}); }, first = this.keys(FIRST).values(); await Promise.all([get(first), get(first), get(first)]); await get((Object.keys(INFO) as SoundName[]).filter((n) => !INFO[n].split && !INFO[n].late && !INFO[n].loop).values());
  }
  /** Fetches all takes of a sound that will be wanted soon. */
  prepare(name: SoundName): void { for (const k of this.keys([name])) void this.bytes(k).catch(() => {}); }
  private decode(name: Key): Promise<void> {
    const s = this.sound(name), info = this.info(name); if (s.failed || s.buffer) return Promise.resolve();
    return (s.work ??= (async () => {
      try { // decoding detaches the bytes, hence the copy
        const b = await this.decoder(info.rate ?? RATE).decodeAudioData((await this.bytes(name)).slice(0)); if (info.loop) seam(b, info.loop); s.buffer = b; s.used = this.clock; this.size += bytesOf(b);
      } catch (err) { s.failed = true; if (!this.told) { this.told = true; console.warn(`sound ${name} is missing:`, err); } }
      s.work = null;
    })());
  }
}
const bytesOf = (b: AudioBuffer): number => b.length * b.numberOfChannels * 4;
