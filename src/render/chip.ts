/**
 * One graphics chip for all cities of a page. While somebody drives from one map into the next, two cities stand at the same time (app/onward.ts). Each used to have a device of its own, and with it a second copy of
 * everything that is the same in both: surfaces, clothes, rooms, programs. Now the window that has the address owns the device and keeps it for as long as the page is open; a city in a frame borrows it.
 *
 * Every city sees the device through a stand-in of its own. It passes everything on, may be changed by whoever wants to look over its shoulder (ahead.ts), and knows what the city has made, so that `destroy` frees
 * exactly that. What lies on the shelf belongs to nobody and stays: the next city takes it from there instead of loading it once more.
 */
import { framed, page } from '../shared/behind.ts';

/** A picture that every city can use. */
export interface Shelved { texture: GPUTexture; /** The large pictures or squares in it, by address; all others are small copies still. */ placed: Set<string> }
interface Bench { device: GPUDevice; adapter: GPUAdapter; shelf: Map<string, Shelved>; put(key: string, texture: GPUTexture, placed: string): Shelved }
type Things = GPUTexture | GPUBuffer | GPUQuerySet;
const KEY = 'cityBench', bench = (): Bench | undefined => (page() as unknown as Record<string, Bench | undefined>)[KEY];

/** The next texture that the engine asks for is this one. */ let given: GPUTexture | undefined;
/** What this city has made and not given back yet. The engine drops some things without a word, so nothing is held here. */ const own = new Map<number, WeakRef<Things>>(), dropped = new FinalizationRegistry<number>((id) => own.delete(id)); let serial = 0;
const ids = new WeakMap<Things, number>();
function mine<T extends Things>(t: T): T {
  const id = ++serial; own.set(id, new WeakRef(t)); dropped.register(t, id); ids.set(t, id); const free = t.destroy.bind(t); t.destroy = () => { own.delete(id); free(); }; return t;
}
function standIn(real: GPUDevice): GPUDevice {
  const o = {} as Record<string, unknown>;
  for (const k in real) { const v = (real as unknown as Record<string, unknown>)[k]; if (typeof v === 'function') o[k] = (v as (...a: unknown[]) => unknown).bind(real); else Object.defineProperty(o, k, { configurable: true, enumerable: false, get: () => (real as unknown as Record<string, unknown>)[k], set: (to: unknown) => { (real as unknown as Record<string, unknown>)[k] = to; } }); }
  o.createTexture = (d: GPUTextureDescriptor): GPUTexture => { const t = given; given = undefined; return t ?? mine(real.createTexture(d)); };
  o.createBuffer = (d: GPUBufferDescriptor): GPUBuffer => mine(real.createBuffer(d)); o.createQuerySet = (d: GPUQuerySetDescriptor): GPUQuerySet => mine(real.createQuerySet(d));
  o.destroy = () => { for (const r of [...own.values()]) r.deref()?.destroy(); own.clear(); }; return o as unknown as GPUDevice;
}

/** Everything on the shelf is made here, by the window that owns it: a single object of a city in a frame would keep all of that city in memory. */
function lay(device: GPUDevice, adapter: GPUAdapter): Bench {
  const shelf = new Map<string, Shelved>(), stays = (): void => {};
  return { device, adapter, shelf, put: (key, texture, placed) => { Object.defineProperty(texture, 'destroy', { value: stays, enumerable: false, configurable: true, writable: true }); const s: Shelved = { texture, placed: new Set(placed ? placed.split('\n') : []) }; shelf.set(key, s); return s; } };
}

/** What this city has made, a little at a time: whoever has gone on into the next one is driving there, and some fourteen thousand pieces at once would hold up a picture. */
export async function freeSlowly(): Promise<void> { let n = 0; for (const r of [...own.values()]) { r.deref()?.destroy(); if (!(++n % 150)) await new Promise((ok) => setTimeout(ok, 12)); } own.clear(); }

/** Before the engine asks for a device: it gets a stand-in, for the borrowed one if there is one. The canvas has to be given the real one. */
export function shareChip(canvas: HTMLCanvasElement): void {
  const gpu = navigator.gpu, ask = gpu.requestAdapter.bind(gpu), ready = framed ? bench() : undefined; let real: GPUDevice | undefined = ready?.device;
  gpu.requestAdapter = async (o) => {
    const adapter = ready?.adapter ?? (await ask(o)); if (!adapter) return adapter;
    return { features: adapter.features, limits: adapter.limits, info: adapter.info, requestDevice: async (d?: GPUDeviceDescriptor) => { if (!real) { real = await adapter.requestDevice(d); if (!framed) Object.defineProperty(window, KEY, { value: lay(real, adapter), enumerable: false, configurable: true }); } return standIn(real); } } as unknown as GPUAdapter;
  };
  const context = canvas.getContext('webgpu'); if (context) { const set = context.configure.bind(context); context.configure = (c) => set({ ...c, device: real! }); }
}
/** The page goes for good: at once, or the next one finds no room. */
export function endChip(): void { if (!framed) bench()?.device.destroy(); }

/** Whether there is a shelf: not while nobody owns the device yet, as in the pages for developers. */
export const shelved = (key: string): Shelved | undefined => bench()?.shelf.get(key);
/** From now on it belongs to all cities. */
export function shelve(key: string, texture: GPUTexture, placed: Iterable<string> = []): Shelved | undefined {
  const b = bench(), id = ids.get(texture); if (!b || id === undefined) return undefined; own.delete(id); return b.put(key, texture, [...placed].join('\n'));
}
/** What `make` makes with its first texture is the one from the shelf. */
export function from<T>(s: Shelved, make: () => T): T { given = s.texture; try { return make(); } finally { given = undefined; } }
