/**
 * Small files that are always needed together, sent as one. To ask for a file costs a busy computer as much as to receive it: with two hundred of them the line stood idle for seconds. A bundle
 * is read while it arrives, and each file in it can be used as soon as its bytes are here. The files are there on their own, too, for phones, which take them one by one, and for whoever finds
 * a bundle missing. tools/build.ts makes them; while developing there are none.
 */
import { ask } from './ask.ts';
import { at } from './at.ts';
import { LEAN } from './device.ts';
import { FILES } from './files.ts';
import { DOWNTOWN } from './sheets.ts';

/** What is in which, by the path of the file: signs change with the map, the others hardly ever. Those of the whole city, which a computer shows, are together; the ones of the other sheets (signs-…) go alone: hardly anybody sees them, and whoever is there does without the bundle. */
const KINDS = {
  signs: /^small\/textures\/(?!signs-(?!north\d)|art-)[^/]+$/, plain: /^textures\/(nature\/coat_\d+|grime|screens|flags)\.webp$|^assets\/people\/wear\.webp$/, small: /^small\/(?!textures\/[^/]+$)/,
  women: /^assets\/people\/f\d+\.bin$/, men: /^assets\/people\/m\d+\.bin$/, others: /^assets\/people\/(?![fm]\d+\.)[^/]+\.bin$/,
} as const;
export type Bundle = keyof typeof KINDS;
export const BUNDLES = Object.keys(KINDS) as Bundle[], nameOf = (b: Bundle): string => `bundle/${b}.bin`, belongs = (b: Bundle, file: string): boolean => KINDS[b].test(file);

/** Length of the list, the list ([path, bytes] in the order in which they follow), then the files. */
export function tie(files: readonly (readonly [path: string, bytes: Uint8Array])[]): Uint8Array {
  const list = new TextEncoder().encode(JSON.stringify(files.map(([p, b]) => [p, b.length]))), out = new Uint8Array(4 + list.length + files.reduce((n, [, b]) => n + b.length, 0)); new DataView(out.buffer).setUint32(0, list.length, true);
  let o = 4; for (const b of [list, ...files.map(([, b]) => b)]) { out.set(b, o); o += b.length; } return out;
}
/** Reads a bundle from its pieces, whatever their size: first the list, then every file. */
export function untie(list: (files: [path: string, bytes: number][]) => void, file: (path: string, bytes: Uint8Array<ArrayBuffer>) => void): (piece: Uint8Array) => void {
  let want = 4, part = new Uint8Array(4), have = 0, step = 0, all: [string, number][] = [];
  const full = (): void => {
    if (step === 0) want = new DataView(part.buffer).getUint32(0, true); else { if (step === 1) { all = JSON.parse(new TextDecoder().decode(part)) as [string, number][]; list(all); } else file(all[step - 2]![0], part); want = all[step - 1]?.[1] ?? -1; }
    step++; have = 0; part = new Uint8Array(Math.max(0, want));
  };
  return (piece) => { for (let o = 0; want >= 0 && (o < piece.length || have === want); ) { const n = Math.min(want - have, piece.length - o); part.set(piece.subarray(o, o + n), have); have += n; o += n; if (have === want) full(); } };
}

/** One that is on its way. `rest`: bytes to come, unknown until its list is here. */
interface Open { files: Map<string, { ok(b: Blob | null): void; blob: Promise<Blob | null> }>; taken: Set<string>; listed: Promise<unknown>; rest: number; heard: Set<() => void> }
const open = new Map<Bundle, Open | null>();
/** Whoever wants a file may say so at any time; the line is theirs when this is done. */ let turn: Promise<unknown> = Promise.resolve();
function start(b: Bundle): Open | null {
  const had = open.get(b); if (had !== undefined) return had; if (LEAN || (b === 'signs' && !DOWNTOWN) || !FILES[nameOf(b)]) { open.set(b, null); return null; }
  let listed!: () => void; const o: Open = { files: new Map(), taken: new Set(), listed: new Promise<void>((ok) => { listed = ok; }), rest: Infinity, heard: new Set() }; open.set(b, o);
  const read = untie((list) => { o.rest = list.reduce((n, [, bytes]) => n + bytes, 0); for (const [p] of list) { let ok!: (b: Blob | null) => void; const blob = new Promise<Blob | null>((q) => { ok = q; }); o.files.set(p, { ok, blob }); } listed(); }, (p, bytes) => { o.rest -= bytes.length; o.files.get(p)!.ok(new Blob([bytes])); });
  void (async () => {
    await turn; try { const r = await ask(at(`/${nameOf(b)}`), { priority: 'low' }); if (r.ok) for (const reader = r.body!.getReader(); ; ) { const { done, value } = await reader.read(); if (done) break; read(value); for (const h of o.heard) h(); } else console.warn(`${b}: ${r.status}`); } catch (err) { console.warn(`${b} is fetched file by file:`, err); }
    o.rest = 0; listed(); for (const h of o.heard) h(); for (const f of o.files.values()) f.ok(null); // (whatever has not come by now is asked for on its own)
  })(); return o;
}
/** Asks for these bundles, and for every other one that somebody wants, as soon as `after` is done. */
export function fetchBundles(names: readonly Bundle[], after: Promise<unknown>): void { turn = after; for (const b of names) start(b); }
/** When no more than `bytes` of all of these are still to come. */
export const nearly = (names: readonly Bundle[], bytes: number): Promise<void> => new Promise((ok) => {
  const all = names.map(start).filter((o) => !!o), look = (): void => { if (all.reduce((n, o) => n + o.rest, 0) > bytes) return; for (const o of all) o.heard.delete(look); ok(); }; for (const o of all) o.heard.add(look); look();
});
/** The file from its bundle; null if there is none, and then it has to be asked for on its own. */
export async function unpacked(path: string): Promise<Blob | null> {
  const name = path.replace(/^\//, ''), b = BUNDLES.find((k) => belongs(k, name)), o = b && start(b); if (!o) return null; await o.listed; const f = o.files.get(name), blob = f ? await f.blob : null;
  if (f) { o.taken.add(name); if (o.taken.size === o.files.size) open.set(b, null); } return blob; // (when everything has been used once, nothing is kept)
}
