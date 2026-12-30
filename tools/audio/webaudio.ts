/**
 * Web Audio without a browser: the nodes that src/audio uses, in plain TypeScript, so that a mix can be rendered and measured
 * in seconds (tools/audio/listen.ts). Blocks of 128 samples, gains and filters per block or per sample as asked for, equal-power
 * panning, delays with feedback, and Chrome's compressor (platform/audio/dynamics_compressor.cc) step by step. Eight walks rendered
 * here and in Chrome's own OfflineAudioContext came out alike: loudness within 0.1 LU, octaves within 1 dB, peaks within 0.5 dB.
 */
const BLOCK = 128;
type Out = { ch: Float32Array[]; silent: boolean };

export class Buffer {
  readonly numberOfChannels: number; readonly length: number; readonly sampleRate: number; private readonly data: Float32Array[];
  constructor(o: { length: number; numberOfChannels?: number; sampleRate: number }, data?: Float32Array[]) { this.length = o.length; this.numberOfChannels = data?.length ?? o.numberOfChannels ?? 1; this.sampleRate = o.sampleRate; this.data = data ?? Array.from({ length: this.numberOfChannels }, () => new Float32Array(o.length)); }
  get duration(): number { return this.length / this.sampleRate; }
  getChannelData(c: number): Float32Array { return this.data[c]!; }
  copyToChannel(x: Float32Array, c: number, at = 0): void { this.data[c]!.set(x.subarray(0, this.length - at), at); }
}

type Kind = 'set' | 'target' | 'linear';
class Param {
  automationRate: 'a-rate' | 'k-rate' = 'a-rate'; readonly values = new Float32Array(BLOCK); /** the values differ within this block */ moving = false;
  private t0 = 0; private v0: number; private goal: number; private tau = 0; private events: { kind: Kind; v: number; t: number; tau: number }[] = [];
  constructor(private readonly ctx: Context, v: number, private readonly min = -3.4e38, private readonly max = 3.4e38) { this.v0 = this.goal = v; }
  get value(): number { return this.at(this.ctx.currentTime); }
  set value(v: number) { this.t0 = this.ctx.currentTime; this.v0 = this.goal = v; this.tau = 0; }
  private put(kind: Kind, v: number, t: number, tau = 0): Param { const e = { kind, v, t: Math.max(t, this.ctx.currentTime), tau }; let i = this.events.length; while (i > 0 && this.events[i - 1]!.t > e.t) i--; this.events.splice(i, 0, e); return this; }
  setValueAtTime(v: number, t: number): Param { return this.put('set', v, t); }
  setTargetAtTime(v: number, t: number, tau: number): Param { return this.put('target', v, t, Math.max(1e-6, tau)); }
  linearRampToValueAtTime(v: number, t: number): Param { return this.put('linear', v, t); }
  cancelScheduledValues(t: number): Param { this.events = this.events.filter((e) => e.t < t); return this; }
  private at(t: number): number {
    while (this.events.length && this.events[0]!.t <= t) { const e = this.events.shift()!, v = e.kind === 'target' ? this.raw(e.t) : e.v; this.v0 = v; this.t0 = e.t; this.goal = e.v; this.tau = e.kind === 'target' ? e.tau : 0; }
    return this.raw(t);
  }
  private raw(t: number): number { const n = this.events[0]; if (n?.kind === 'linear' && n.t > this.t0) return this.v0 + (n.v - this.v0) * Math.min(1, Math.max(0, (t - this.t0) / (n.t - this.t0))); return this.tau ? this.goal + (this.v0 - this.goal) * Math.exp(-Math.max(0, t - this.t0) / this.tau) : this.v0; }
  /** Works out this block; returns the first value. */
  block(): number {
    const t = this.ctx.currentTime, clip = (v: number) => (v < this.min ? this.min : v > this.max ? this.max : v), a = clip(this.at(t)); this.moving = false;
    if (this.automationRate === 'k-rate' || (!this.events.length && (!this.tau || Math.abs(a - this.goal) < 1e-7)) || (this.events.length && this.events[0]!.kind !== 'linear' && this.events[0]!.t > t + BLOCK / this.ctx.sampleRate && !this.tau)) return a;
    this.moving = true; for (let i = 0; i < BLOCK; i++) this.values[i] = clip(this.at(t + i / this.ctx.sampleRate)); return a;
  }
}

abstract class Node {
  channelCount = 2; channelCountMode: 'max' | 'explicit' | 'clamped-max' = 'max'; channelInterpretation = 'speakers'; protected stamp = -1;
  readonly from: { node: Node; out: number }[][]; readonly outs: Out[]; protected readonly mix: Float32Array[] = [new Float32Array(BLOCK), new Float32Array(BLOCK)]; protected n = 1; protected quiet = true;
  constructor(readonly context: Context, inputs = 1, outputs = 1) { this.from = Array.from({ length: inputs }, () => []); this.outs = Array.from({ length: outputs }, () => ({ ch: [new Float32Array(BLOCK)], silent: true })); }
  connect<T extends Node>(to: T, out = 0, input = 0): T { if (!to.from[input]!.some((c) => c.node === this && c.out === out)) to.from[input]!.push({ node: this, out }); (this.targets ??= new Set()).add(to); return to; }
  private targets: Set<Node> | null = null;
  disconnect(to?: Node): void { for (const t of to ? [to] : (this.targets ?? [])) { for (const l of t.from) for (let i = l.length - 1; i >= 0; i--) if (l[i]!.node === this) l.splice(i, 1); this.targets?.delete(t); } }
  addEventListener(): void { /* nobody listens here */ }
  pull(): void { if (this.stamp === this.context.block) return; this.stamp = this.context.block; this.work(); }
  protected abstract work(): void;
  /** Adds up what is connected to an input. */
  protected gather(input = 0): void {
    const list = this.from[input]!; let n = 1; this.quiet = true; for (const c of list) { c.node.pull(); const o = c.node.outs[c.out]!; if (!o.silent) { this.quiet = false; n = Math.max(n, o.ch.length); } }
    if (this.channelCountMode === 'explicit') n = this.channelCount; else if (this.channelCountMode === 'clamped-max') n = Math.min(n, this.channelCount); this.n = n; const [l, r] = this.mix as [Float32Array, Float32Array]; l.fill(0); if (n > 1) r.fill(0); if (this.quiet) return;
    for (const c of list) { const o = c.node.outs[c.out]!; if (o.silent) continue; const a = o.ch[0]!, b = o.ch[1]; if (n === 1) { if (b) for (let i = 0; i < BLOCK; i++) l[i] = l[i]! + 0.5 * (a[i]! + b[i]!); else for (let i = 0; i < BLOCK; i++) l[i] = l[i]! + a[i]!; } else { const q = b ?? a; for (let i = 0; i < BLOCK; i++) { l[i] = l[i]! + a[i]!; r[i] = r[i]! + q[i]!; } } }
  }
  protected shape(channels: number, out = 0): Float32Array[] { const o = this.outs[out]!; while (o.ch.length < channels) o.ch.push(new Float32Array(BLOCK)); o.ch.length = channels; o.silent = false; return o.ch; }
  protected hush(): void { for (const o of this.outs) { o.silent = true; for (const c of o.ch) c.fill(0); } }
}

class Gain extends Node {
  readonly gain = new Param(this.context, 1);
  protected work(): void {
    this.gather(); const g = this.gain.block(); if (this.quiet || (!g && !this.gain.moving)) { this.hush(); return; } const o = this.shape(this.n), v = this.gain.values;
    for (let c = 0; c < this.n; c++) { const x = this.mix[c]!, y = o[c]!; if (this.gain.moving) for (let i = 0; i < BLOCK; i++) y[i] = x[i]! * v[i]!; else for (let i = 0; i < BLOCK; i++) y[i] = x[i]! * g; }
  }
}
class Destination extends Node { protected work(): void { this.gather(); if (this.quiet) this.hush(); else { const o = this.shape(2); o[0]!.set(this.mix[0]!); o[1]!.set(this.mix[this.n > 1 ? 1 : 0]!); } } }
class Merger extends Node { constructor(c: Context, n: number) { super(c, n, 1); this.channelCount = 1; this.channelCountMode = 'explicit'; } protected work(): void { let any = false; const n = this.from.length, o = this.shape(n); for (let k = 0; k < n; k++) { this.gather(k); any ||= !this.quiet; o[k]!.set(this.mix[0]!); } if (!any) this.hush(); } }
class Splitter extends Node { constructor(c: Context, n: number) { super(c, 1, n); } protected work(): void { this.gather(); for (let k = 0; k < this.outs.length; k++) { const o = this.shape(1, k); if (this.quiet || k >= this.n) { o[0]!.fill(0); this.outs[k]!.silent = true; } else o[0]!.set(this.mix[k]!); } } }
class Panner extends Node {
  readonly pan = new Param(this.context, 0, -1, 1);
  protected work(): void {
    this.gather(); const p0 = this.pan.block(); if (this.quiet) { this.hush(); return; } const o = this.shape(2), [l, r] = this.mix as [Float32Array, Float32Array], a = o[0]!, b = o[1]!, two = this.n > 1; let gl = 0, gr = 0; const set = (p: number) => { const x = ((two ? (p <= 0 ? p + 1 : p) : (p + 1) / 2) * Math.PI) / 2; gl = Math.cos(x); gr = Math.sin(x); }; set(p0);
    for (let i = 0; i < BLOCK; i++) { const p = this.pan.moving ? this.pan.values[i]! : p0; if (this.pan.moving) set(p); const x = l[i]!; if (!two) { a[i] = x * gl; b[i] = x * gr; } else if (p <= 0) { a[i] = x + r[i]! * gl; b[i] = r[i]! * gr; } else { a[i] = x * gl; b[i] = x * gr + r[i]!; } }
  }
}
class Biquad extends Node {
  type: 'lowpass' | 'highpass' | 'highshelf' | 'lowshelf' | 'peaking' | 'bandpass' = 'lowpass'; readonly frequency = new Param(this.context, 350, 0, this.context.sampleRate / 2); readonly Q = new Param(this.context, 1); readonly gain = new Param(this.context, 0); readonly detune = new Param(this.context, 0);
  private readonly s = new Float64Array(8); private readonly k = new Float64Array(5); private was = '';
  private tune(hz: number): void {
    const q = this.Q.value, g = this.gain.value, key = `${this.type} ${hz} ${q} ${g}`; if (key === this.was) return; this.was = key; const w = (2 * Math.PI * hz) / this.context.sampleRate, c = Math.cos(w), s = Math.sin(w), A = 10 ** (g / 40), k = this.k; let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    if (this.type === 'lowpass' || this.type === 'highpass') { const al = s / (2 * 10 ** (q / 20)), low = this.type === 'lowpass'; b0 = (low ? 1 - c : 1 + c) / 2; b1 = low ? 1 - c : -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; if (low && hz >= this.context.sampleRate / 2) { b0 = a0 = 1; b1 = b2 = a1 = a2 = 0; } }
    else if (this.type === 'highshelf' || this.type === 'lowshelf') { const al = (s / 2) * Math.SQRT2, m = 2 * Math.sqrt(A) * al, t = this.type === 'lowshelf' ? -1 : 1; b0 = A * (A + 1 + t * (A - 1) * c + m); b1 = -2 * t * A * (A - 1 + t * (A + 1) * c); b2 = A * (A + 1 + t * (A - 1) * c - m); a0 = A + 1 - t * (A - 1) * c + m; a1 = 2 * t * (A - 1 - t * (A + 1) * c); a2 = A + 1 - t * (A - 1) * c - m; }
    else if (this.type === 'peaking') { const al = s / (2 * q); b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    else { const al = s / (2 * q); b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    k[0] = b0 / a0; k[1] = b1 / a0; k[2] = b2 / a0; k[3] = a1 / a0; k[4] = a2 / a0;
  }
  protected work(): void {
    this.gather(); const s = this.s, hz = this.frequency.block() * 2 ** (this.detune.value / 1200); if (this.quiet && s.every((v) => Math.abs(v) < 1e-9)) { this.hush(); s.fill(0); return; } this.tune(hz);
    const n = Math.max(this.n, this.outs[0]!.ch.length), o = this.shape(n), k = this.k; for (let c = 0; c < n; c++) { const x = this.mix[c < this.n ? c : 0]!, y = o[c]!, q = c * 4; let x1 = s[q]!, x2 = s[q + 1]!, y1 = s[q + 2]!, y2 = s[q + 3]!; const b0 = k[0]!, b1 = k[1]!, b2 = k[2]!, a1 = k[3]!, a2 = k[4]!; for (let i = 0; i < BLOCK; i++) { const v = x[i]!, w = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = w; y[i] = w; } s[q] = x1; s[q + 1] = x2; s[q + 2] = y1; s[q + 3] = Math.abs(y2) < 1e-20 ? 0 : y2; }
  }
}
class Delay extends Node {
  readonly delayTime: Param; private readonly line: Float32Array[]; private readonly size: number; private w = 0; private loud = -1e9;
  constructor(c: Context, max = 1) { super(c); this.delayTime = new Param(c, 0, 0, max); this.size = Math.ceil(max * c.sampleRate) + 2 * BLOCK + 2; this.line = [new Float32Array(this.size), new Float32Array(this.size)]; }
  protected work(): void {
    const d = this.delayTime.block() * this.context.sampleRate, late = d >= BLOCK && !this.delayTime.moving; if (late) this.read(d); this.gather(); const N = this.size; for (let c = 0; c < 2; c++) { const x = this.mix[c < this.n ? c : 0]!, l = this.line[c]!; for (let i = 0; i < BLOCK; i++) l[(this.w + i) % N] = this.quiet ? 0 : x[i]!; } if (!this.quiet) { this.loud = this.context.block; this.wide = this.n; } if (!late) this.read(d); this.w = (this.w + BLOCK) % N;
  }
  private wide = 1;
  private read(d0: number): void {
    if ((this.context.block - this.loud) * BLOCK > this.size) { this.hush(); return; } const o = this.shape(this.wide), N = this.size, v = this.delayTime.values, m = this.delayTime.moving; for (let c = 0; c < this.wide; c++) { const l = this.line[c]!, y = o[c]!; for (let i = 0; i < BLOCK; i++) { const p = this.w + i - (m ? v[i]! * this.context.sampleRate : d0) + 2 * N, k = Math.floor(p), f = p - k, a = l[k % N]!; y[i] = f ? a + (l[(k + 1) % N]! - a) * f : a; } }
  }
}
class Source extends Node {
  buffer: Buffer | null = null; loop = false; loopStart = 0; loopEnd = 0; readonly playbackRate = new Param(this.context, 1); readonly detune = new Param(this.context, 0); onended: (() => void) | null = null;
  private t0 = Infinity; private t1 = Infinity; private pos = 0; private left = Infinity; private done = false; constructor(c: Context) { super(c, 0, 1); }
  start(when = 0, offset = 0, duration?: number): void { this.t0 = Math.max(when, this.context.currentTime); this.pos = Math.min(offset, this.buffer?.duration ?? 0) * (this.buffer?.sampleRate ?? 1); if (duration !== undefined) this.left = duration * (this.buffer?.sampleRate ?? 1); this.context.playing.add(this); }
  stop(when = 0): void { this.t1 = Math.max(when, this.context.currentTime); }
  private end(): void { if (this.done) return; this.done = true; this.context.playing.delete(this); this.context.ended.push(this); }
  /** Called for every source in every block, so that those nobody listens to also come to their end. */ tick(): void { this.pull(); }
  protected work(): void {
    const b = this.buffer, r = this.context.sampleRate, now = this.context.currentTime; if (!b || this.done || now + BLOCK / r <= this.t0) { this.hush(); return; } if (now >= this.t1) { this.hush(); this.end(); return; }
    const step = (this.playbackRate.block() * 2 ** (this.detune.value / 1200) * b.sampleRate) / r, n = b.numberOfChannels, o = this.shape(n), a = Math.max(0, Math.round((this.t0 - now) * r)), z = Math.min(BLOCK, Math.round((this.t1 - now) * r)), len = b.length, s0 = this.loop && this.loopEnd > this.loopStart ? this.loopStart * b.sampleRate : 0, s1 = this.loop && this.loopEnd > this.loopStart ? Math.min(len, this.loopEnd * b.sampleRate) : len; let p = this.pos, left = this.left;
    for (let c = 0; c < n; c++) { const x = b.getChannelData(c), y = o[c]!; p = this.pos; left = this.left; for (let i = 0; i < BLOCK; i++) { if (i < a || i >= z || left <= 0 || (!this.loop && p >= len)) { y[i] = 0; continue; } if (this.loop) while (p >= s1) p -= s1 - s0; const k = Math.floor(p), f = p - k; let q = k + 1; if (this.loop && q >= s1) q = Math.floor(s0 + q - s1); const u = x[k] ?? 0; y[i] = f < 1e-6 ? u : u + ((x[q] ?? 0) - u) * f; p += step; left -= step; } }
    this.pos = p; this.left = left; if (left <= 0 || (!this.loop && p >= len)) this.end();
  }
}
class Shaper extends Node {
  curve: Float32Array | null = null; oversample: 'none' | '2x' | '4x' = 'none'; private readonly hist = [new Float32Array(BLOCK + 32), new Float32Array(BLOCK + 32)]; private readonly fine = [new Float32Array(4 * BLOCK + 128), new Float32Array(4 * BLOCK + 128)];
  private static readonly UP = Array.from({ length: 4 }, (_, p) => Float64Array.from({ length: 32 }, (_, i) => { const t = i - 15 - p / 4; return (t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos((Math.PI * t) / 16.5)); })); private static readonly DOWN = Float64Array.from({ length: 127 }, (_, i) => { const t = (i - 63) / 4; return ((t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos((Math.PI * (i - 63)) / 64))) / 4; });
  private bend(v: number): number { const c = this.curve!, n = c.length - 1, p = Math.max(0, Math.min(n, ((v + 1) / 2) * n)), k = Math.min(n - 1, Math.floor(p)); return c[k]! + (c[k + 1]! - c[k]!) * (p - k); }
  protected work(): void {
    this.gather(); if (!this.curve || (this.quiet && this.hist.every((h) => h.every((v) => v === 0)))) { if (this.quiet) this.hush(); else { const o = this.shape(this.n); for (let c = 0; c < this.n; c++) o[c]!.set(this.mix[c]!); } return; } const n = Math.max(this.n, this.outs[0]!.ch.length), o = this.shape(n);
    for (let c = 0; c < n; c++) { const x = this.mix[c < this.n ? c : 0]!, y = o[c]!; if (this.oversample === 'none') { for (let i = 0; i < BLOCK; i++) y[i] = this.bend(x[i]!); continue; }
      const h = this.hist[c]!, f = this.fine[c]!; h.copyWithin(0, BLOCK); h.set(x, 32); f.copyWithin(0, 4 * BLOCK); for (let i = 0; i < BLOCK; i++) for (let p = 0; p < 4; p++) { const u = Shaper.UP[p]!; let s = 0; for (let k = 0; k < 32; k++) s += u[k]! * h[i + k + 1]!; f[128 + 4 * i + p] = this.bend(s); } for (let i = 0; i < BLOCK; i++) { let s = 0; for (let k = 0; k < 127; k++) s += Shaper.DOWN[k]! * f[4 * i + k + 1]!; y[i] = s; } }
  }
}
/** Partitioned convolution: small blocks for the beginning of the response, large ones for its tail. */
class Convolver extends Node {
  normalize = true; private ir: { small: [Float64Array, Float64Array][][]; big: [Float64Array, Float64Array][][]; scale: number; n: number; len: number } | null = null; private buf: Buffer | null = null; private loud = -1e9; private q = 0; private readonly B = 4096;
  private small: { x: Float32Array; re: Float64Array[]; im: Float64Array[]; at: number }[] = []; private big: { x: Float32Array; re: Float64Array[]; im: Float64Array[]; at: number; y: Float32Array[]; ready: Float32Array[] }[] = [];
  get buffer(): Buffer | null { return this.buf; }
  set buffer(b: Buffer | null) {
    this.buf = b; if (!b) { this.ir = null; return; } let scale = 1; if (this.normalize) { let p = 0; for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) p += v * v; scale = ((0.00125 / Math.max(0.000125, Math.sqrt(p / (b.numberOfChannels * b.length)))) * 44100) / b.sampleRate; }
    const cut = (x: Float32Array, size: number, from: number, to: number) => { const l: [Float64Array, Float64Array][] = []; for (let a = from; a < Math.min(to, x.length); a += size) { const re = new Float64Array(2 * size), im = new Float64Array(2 * size); for (let i = 0; i < size; i++) re[i] = (x[a + i] ?? 0) * scale; fft(re, im); l.push([re, im]); } return l; }, B = this.B;
    const chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)); this.ir = { small: chans.map((x) => cut(x, BLOCK, 0, 2 * B)), big: chans.map((x) => cut(x, B, 2 * B, 1e9)), scale, n: chans.length, len: b.length };
    this.small = [0, 1].map(() => ({ x: new Float32Array(2 * BLOCK), re: Array.from({ length: (2 * B) / BLOCK }, () => new Float64Array(2 * BLOCK)), im: Array.from({ length: (2 * B) / BLOCK }, () => new Float64Array(2 * BLOCK)), at: 0 })); const nb = Math.max(1, this.ir.big[0]!.length); this.big = [0, 1].map(() => ({ x: new Float32Array(2 * B), re: Array.from({ length: nb }, () => new Float64Array(2 * B)), im: Array.from({ length: nb }, () => new Float64Array(2 * B)), at: 0, y: [new Float32Array(B), new Float32Array(B)], ready: [new Float32Array(B), new Float32Array(B)] })); this.q = 0;
  }
  protected work(): void {
    this.gather(); const h = this.ir; if (!this.quiet) this.loud = this.context.block; if (!h || (this.context.block - this.loud) * BLOCK > h.len + 3 * this.B) { this.hush(); return; } const o = this.shape(2), B = this.B; for (const y of o) y.fill(0);
    for (let c = 0; c < 2; c++) { // left ear, right ear
      const x = this.mix[c < this.n ? c : 0]!, k = c < h.n ? c : 0, s = this.small[c]!, g = this.big[c]!; s.x.copyWithin(0, BLOCK); s.x.set(this.quiet ? ZERO : x, BLOCK); const L = h.small[k]!, m = s.re.length; s.at = (s.at + m - 1) % m; const re = s.re[s.at]!, im = s.im[s.at]!; re.set(s.x); im.fill(0); fft(re, im); add(L, s.re, s.im, s.at, TMP_R.subarray(0, 2 * BLOCK), TMP_I.subarray(0, 2 * BLOCK)); const y = o[c]!; for (let i = 0; i < BLOCK; i++) y[i] = TMP_R[i + BLOCK]! / (2 * BLOCK);
      if (!h.big[k]!.length) continue; g.x.set(this.quiet ? ZERO : x, B + this.q); const r = g.ready[0]!; for (let i = 0; i < BLOCK; i++) y[i] = y[i]! + r[this.q + i]!;
      if (this.q + BLOCK === B) { const t = g.ready[0]!; g.ready[0] = g.y[0]!; g.y[0] = t; const n = g.re.length; g.at = (g.at + n - 1) % n; const a = g.re[g.at]!, b = g.im[g.at]!; a.set(g.x); b.fill(0); fft(a, b); add(h.big[k]!, g.re, g.im, g.at, TMP_R.subarray(0, 2 * B), TMP_I.subarray(0, 2 * B)); for (let i = 0; i < B; i++) g.y[0]![i] = TMP_R[i + B]! / (2 * B); g.x.copyWithin(0, B); }
    }
    this.q = (this.q + BLOCK) % B;
  }
}
const ZERO = new Float32Array(BLOCK), TMP_R = new Float64Array(8192), TMP_I = new Float64Array(8192);
/** Spectrum of the sum over all partitions, back in time (unscaled) in the first argument after them. */
function add(ir: [Float64Array, Float64Array][], re: Float64Array[], im: Float64Array[], at: number, yr: Float64Array, yi: Float64Array): void {
  yr.fill(0); yi.fill(0); const n = yr.length, m = re.length; for (let p = 0; p < ir.length; p++) { const [hr, hi] = ir[p]!, xr = re[(at + p) % m]!, xi = im[(at + p) % m]!; for (let k = 0; k <= n / 2; k++) { yr[k] = yr[k]! + hr[k]! * xr[k]! - hi[k]! * xi[k]!; yi[k] = yi[k]! + hr[k]! * xi[k]! + hi[k]! * xr[k]!; } }
  for (let k = 1; k < n / 2; k++) { yr[n - k] = yr[k]!; yi[n - k] = -yi[k]!; } for (let k = 0; k < n; k++) yi[k] = -yi[k]!; fft(yr, yi);
}
const TWIDDLE = new Map<number, [Float64Array, Float64Array]>();
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length; let w = TWIDDLE.get(n); if (!w) TWIDDLE.set(n, (w = [Float64Array.from({ length: n / 2 }, (_, k) => Math.cos((-2 * Math.PI * k) / n)), Float64Array.from({ length: n / 2 }, (_, k) => Math.sin((-2 * Math.PI * k) / n))])); const [wc, ws] = w;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, d = n / s; for (let i = 0; i < n; i += s) for (let k = 0, q = 0; k < h; k++, q += d) { const c = wc[q]!, e = ws[q]!, a = i + k, p = a + h, x = re[p]! * c - im[p]! * e, y = re[p]! * e + im[p]! * c; re[p] = re[a]! - x; im[p] = im[a]! - y; re[a] = re[a]! + x; im[a] = im[a]! + y; } }
}

const toDb = (v: number) => (v > 0 ? 20 * Math.log10(v) : -1000), toLin = (d: number) => 10 ** (d / 20);
class Compressor extends Node {
  readonly threshold = new Param(this.context, -24, -100, 0); readonly knee = new Param(this.context, 30, 0, 40); readonly ratio = new Param(this.context, 12, 1, 20); readonly attack = new Param(this.context, 0.003, 0, 1); readonly release = new Param(this.context, 0.25, 0, 1); /** dB, as Chrome's meter shows it. */ reduction = 0;
  private key = ''; private T = 1; private K = 5; private kneeAt = 1; private yKnee = 0; private slope = 1; private make = 1; private det = 1; private g = 1; private worst = -1; private readonly pre: Float32Array[]; private pw = 0; private meter = 0;
  constructor(c: Context) { super(c); this.channelCountMode = 'clamped-max'; this.pre = [new Float32Array(1024), new Float32Array(1024)]; }
  private kneeCurve(x: number, k: number): number { return x < this.T ? x : this.T + (1 - Math.exp(-k * (x - this.T))) / k; }
  private curve(x: number): number { return x < this.kneeAt ? this.kneeCurve(x, this.K) : toLin(this.yKnee + this.slope * (toDb(x) - toDb(this.kneeAt))); }
  private setUp(): void {
    const t = this.threshold.value, k = this.knee.value, r = this.ratio.value, key = `${t} ${k} ${r}`; if (key === this.key) return; this.key = key; this.T = toLin(t); this.slope = 1 / r; this.kneeAt = toLin(t + k); let lo = 0.1, hi = 10000, q = 5;
    for (let i = 0; i < 15; i++) { const x = this.kneeAt, x2 = x * 1.001, m = x < this.T ? 1 : (toDb(this.kneeCurve(x2, q)) - toDb(this.kneeCurve(x, q))) / (toDb(x2) - toDb(x)); if (m < this.slope) hi = q; else lo = q; q = Math.sqrt(lo * hi); } this.K = q; this.yKnee = toDb(this.kneeCurve(this.kneeAt, q)); this.make = (1 / this.curve(1)) ** 0.6;
  }
  protected work(): void {
    this.gather(); this.setUp(); const r = this.context.sampleRate, n = Math.max(this.n, this.outs[0]!.ch.length), att = Math.max(0.001, this.attack.value) * r, rel = this.release.value * r, sat = 0.0025 * r, y1 = rel * 0.09, y2 = rel * 0.16, y3 = rel * 0.42, y4 = rel * 0.98, o = this.shape(n), lag = Math.min(1023, Math.floor(0.006 * r));
    const kA = y1, kB = -1.5788320352845888 * y1 + 2.3305837032074286 * y2 - 0.9141194204840429 * y3 + 0.1623677525612032 * y4, kC = 0.5334142869106424 * y1 - 1.272736789213631 * y2 + 0.9258856042207512 * y3 - 0.18656310191776226 * y4, kD = 0.08783463138207234 * y1 - 0.1694162967925622 * y2 + 0.08588057951595272 * y3 - 0.00429891410546283 * y4, kE = -0.042416883008123074 * y1 + 0.1115693827987602 * y2 - 0.09764676325265872 * y3 + 0.028494263462021576 * y4;
    for (let a = 0; a < BLOCK; a += 32) {
      const want = Math.asin(Math.min(1, this.det)) / (Math.PI / 2); let rate: number, diff = toDb(this.g / want); if (!Number.isFinite(diff)) diff = -1;
      if (want > this.g) { this.worst = -1; const x = 0.25 * (Math.max(-12, Math.min(0, diff)) + 12), f = kA + kB * x + kC * x * x + kD * x ** 3 + kE * x ** 4; rate = toLin(5 / f); }
      else { if (this.worst === -1 || this.worst < diff) this.worst = diff; rate = 1 - (0.25 / Math.max(0.5, this.worst)) ** (1 / att); }
      for (let i = a; i < a + 32; i++) {
        let top = 0; for (let c = 0; c < n; c++) { const v = this.mix[c < this.n ? c : 0]![i]!; this.pre[c]![this.pw] = v; top = Math.max(top, Math.abs(v)); } const cut = top <= 0.0001 ? 1 : this.curve(top) / top, back = toLin(Math.max(2, -toDb(cut)) / sat) - 1; this.det = Math.min(1, this.det + (cut - this.det) * (cut > this.det ? back : 1));
        if (rate < 1) this.g += (want - this.g) * rate; else this.g = Math.min(1, this.g * rate); const w = Math.sin((Math.PI / 2) * this.g), real = toDb(w); this.meter = real < this.meter ? real : this.meter + (real - this.meter) * (1 - Math.exp(-1 / (0.325 * r)));
        const read = (this.pw - lag + 1024) & 1023; for (let c = 0; c < n; c++) o[c]![i] = this.pre[c]![read]! * this.make * w; this.pw = (this.pw + 1) & 1023;
      }
    }
    this.reduction = this.meter;
  }
}

interface Works { process(i: Float32Array[][], o: Float32Array[][], p: Record<string, Float32Array>): boolean }
type Made = { new (o: { processorOptions: unknown }): Works; parameterDescriptors?: { name: string; defaultValue?: number }[] };
/** By sample rate, because their code knows it as a constant. */ const PROCESSORS = new Map<string, Made>();
/** A processor of our own, run right here with the same code that a browser runs in its audio thread. */
class Worklet extends Node {
  readonly parameters = new Map<string, Param>(); readonly port = {}; onprocessorerror: (() => void) | null = null; private readonly run: Works; private readonly v: Record<string, Float32Array> = {}; private live = true; /** Seconds it took to work, all of them together. */ static spent = 0;
  constructor(c: Context, name: string, o: { outputChannelCount?: number[]; processorOptions?: unknown; parameterData?: Record<string, number> } = {}) {
    super(c, 0, 1); const K = PROCESSORS.get(`${c.sampleRate} ${name}`); if (!K) throw new Error(`no processor called ${name}`); for (const d of K.parameterDescriptors ?? []) { const p = new Param(c, o.parameterData?.[d.name] ?? d.defaultValue ?? 0); p.automationRate = 'k-rate'; this.parameters.set(d.name, p); this.v[d.name] = new Float32Array(1); } this.wide = o.outputChannelCount?.[0] ?? 1; this.run = new K({ processorOptions: structuredClone(o.processorOptions) });
  }
  private readonly wide: number;
  protected work(): void { if (!this.live) { this.hush(); return; } for (const [k, p] of this.parameters) this.v[k]![0] = p.block(); const o = this.shape(this.wide), t = performance.now(); for (const c of o) c.fill(0); this.live = this.run.process([], [o], this.v); Worklet.spent += (performance.now() - t) / 1000; }
}
/** How long processors have worked since the last time somebody asked, seconds. */
export function spent(): number { const s = Worklet.spent; Worklet.spent = 0; return s; }

let decoding = 0;
/** Stands in for OfflineAudioContext. `render` runs it. */
export class Context {
  block = 0; readonly destination: Node; readonly playing = new Set<Source>(); readonly ended: Source[] = []; state = 'running'; /** Everything that compresses. */ readonly squash: Compressor[] = [];
  readonly audioWorklet = { addModule: async (url: string): Promise<void> => { const text = await (await fetch(url)).text(); new Function('sampleRate', 'registerProcessor', 'AudioWorkletProcessor', text)(this.sampleRate, (name: string, k: Made) => PROCESSORS.set(`${this.sampleRate} ${name}`, k), class { readonly port = {}; }); } };
  constructor(_channels: number, _length: number, readonly sampleRate: number) { this.destination = new Destination(this); }
  get currentTime(): number { return (this.block * BLOCK) / this.sampleRate; }
  createGain(): Gain { return new Gain(this); } createStereoPanner(): Panner { return new Panner(this); } createBiquadFilter(): Biquad { return new Biquad(this); } createDelay(max?: number): Delay { return new Delay(this, max); }
  createChannelMerger(n = 6): Merger { return new Merger(this, n); } createChannelSplitter(n = 6): Splitter { return new Splitter(this, n); } createWaveShaper(): Shaper { return new Shaper(this); } createConvolver(): Convolver { return new Convolver(this); }
  createDynamicsCompressor(): Compressor { const c = new Compressor(this); this.squash.push(c); return c; } createBufferSource(): Source { return new Source(this); } createBuffer(n: number, length: number, sampleRate: number): Buffer { return new Buffer({ length, numberOfChannels: n, sampleRate }); }
  async decodeAudioData(bytes: ArrayBuffer): Promise<Buffer> {
    const u = new Uint8Array(bytes); let n = 2; for (let i = 0; i < 200; i++) if (String.fromCharCode(...u.subarray(i, i + 8)) === 'OpusHead') { n = u[i + 9]!; break; }
    while (decoding >= 4) await Bun.sleep(5); decoding++;
    try { // a machine short of buffers cuts ffmpeg off in the middle: never go on with half a recording
      for (let k = 0; ; k++) {
        const p = Bun.spawn(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', String(n), '-ar', String(this.sampleRate), '-'], { stdin: new Blob([bytes]), stdout: 'pipe', stderr: 'ignore' }), all = await new Response(p.stdout).arrayBuffer(), raw = new Float32Array(all, 0, all.byteLength >> 2), length = Math.floor(raw.length / n);
        if ((await p.exited) === 0 && length) return new Buffer({ length, sampleRate: this.sampleRate }, Array.from({ length: n }, (_, c) => Float32Array.from({ length }, (_, i) => raw[i * n + c]!)));
        if (k >= 4) throw new Error('ffmpeg could not decode it'); await Bun.sleep(200 * 2 ** k);
      }
    } finally { decoding--; }
  }
  /** Renders so many seconds; `taps` are recorded next to the destination. `each` is called before every step of 1/fps seconds. */
  render(seconds: number, taps: Node[], fps: number, each: (k: number) => void): Float32Array[][] {
    const n = Math.ceil((seconds * this.sampleRate) / BLOCK), ears = [this.destination, ...taps], out = ears.map(() => [new Float32Array(n * BLOCK), new Float32Array(n * BLOCK)]); let k = 0;
    for (let b = 0; b < n; b++) {
      if (this.currentTime >= k / fps - 1e-9) each(k++); for (const s of this.playing) s.tick(); ears.forEach((e, i) => { e.pull(); const o = e.outs[0]!; if (!o.silent) { out[i]![0]!.set(o.ch[0]!, b * BLOCK); out[i]![1]!.set(o.ch[1] ?? o.ch[0]!, b * BLOCK); } });
      this.block++; for (const s of this.ended.splice(0)) s.onended?.();
    }
    return out;
  }
}
/** Puts these classes where src/audio looks for them. */
export function install(): void { Object.assign(globalThis, { AudioBuffer: Buffer, OfflineAudioContext: Context, AudioWorkletNode: Worklet, AudioContext: class { /* never made here */ } }); }
