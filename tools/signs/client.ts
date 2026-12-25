/** Browser half of build.ts: plans every sign, packs the sprites, paints the pages and sends raw pixels back. */
import { FacadeStyle, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { rng } from '../../src/core/geo.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { BODIES, FACES, Part, shopStamp, type AtlasRect, type SignsFile } from '../../src/world/signs.ts';
import { FABRICS, HOUSE_FABRICS, doorNumber, fabricSprite, valanceSprite, type Item, type Sprite } from './designs.ts';
import { canvas, loadFonts } from './draw.ts';
import { extras } from './extras.ts';
import type { FontDef } from './fonts.ts';
import { planCity } from './plan.ts';
import { roadPicture } from './road-art.ts';
import { screensPage } from './screens-art.ts';
import { DOWNTOWN, SIGN_PAGES } from '../../src/shared/sheets.ts';

interface Slot { s: Sprite; k: number; page: number; x: number; y: number; w: number; h: number; id: number }
const PAGE = 4096, DENS = [0.64, 0.72, 0.85, 1, 1.08], gut = (s: Sprite) => (s.cut ? 2 : 4);

class Skyline {
  private x = [0]; private y = [0]; private w = [PAGE];
  used = 0;
  add(w: number, h: number): [number, number] | null {
    let bi = -1, by = 1e9, bw = 1e9;
    for (let i = 0; i < this.x.length; i++) {
      if (this.x[i]! + w > PAGE) break; let left = w, y = 0, j = i;
      while (left > 0) { y = Math.max(y, this.y[j]!); left -= this.w[j]!; j++; }
      if (y + h > PAGE) continue; if (y < by || (y === by && this.w[i]! < bw)) { by = y; bi = i; bw = this.w[i]!; }
    }
    if (bi < 0) return null; const x = this.x[bi]!;
    this.x.splice(bi, 0, x); this.y.splice(bi, 0, by + h); this.w.splice(bi, 0, w);
    for (let i = bi + 1; i < this.x.length; ) { const over = x + w - this.x[i]!; if (over <= 0) break; if (over >= this.w[i]!) { this.x.splice(i, 1); this.y.splice(i, 1); this.w.splice(i, 1); } else { this.x[i]! += over; this.w[i]! -= over; break; } }
    for (let i = 0; i < this.x.length - 1; ) if (this.y[i] === this.y[i + 1]) { this.w[i]! += this.w[i + 1]!; this.x.splice(i + 1, 1); this.y.splice(i + 1, 1); this.w.splice(i + 1, 1); } else i++;
    this.used += w * h; return [x, by];
  }
}
function pack(slots: Slot[], scale: number, place = false): { pages: number; fill: number } {
  const sz = slots.map((q) => [Math.max(6, Math.round(q.s.w * q.s.ppm * q.k * scale)), Math.max(6, Math.round(q.s.h * q.s.ppm * q.k * scale))] as const), order = slots.map((_, i) => i).sort((a, b) => sz[b]![1] - sz[a]![1] || sz[b]![0] - sz[a]![0] || a - b), pages: Skyline[] = [];
  for (const i of order) {
    const [w, h] = sz[i]!, G = gut(slots[i]!.s); let at: [number, number] | null = null, p = 0;
    for (; p < pages.length; p++) if ((at = pages[p]!.add(w + 2 * G, h + 2 * G))) break;
    if (!at) { pages.push(new Skyline()); at = pages[p]!.add(w + 2 * G, h + 2 * G); if (!at) throw new Error(`sprite too large: ${w}×${h}`); }
    if (place) Object.assign(slots[i]!, { page: p, x: at[0] + G, y: at[1] + G, w, h });
  }
  return { pages: pages.length, fill: pages.reduce((a, q) => a + q.used, 0) / (pages.length * PAGE * PAGE) };
}
const ink = canvas(16, 16);
function paint(q: Slot, out: Uint8ClampedArray): void {
  const { s, w, h } = q, c = ink.canvas, GUT = gut(s); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const W = s.w * s.ppm, H = s.h * s.ppm; ink.save(); ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, w, h); ink.beginPath(); ink.rect(0, 0, w, h); ink.clip(); if (!s.cut) { ink.fillStyle = s.matte; ink.fillRect(0, 0, w, h); }
  ink.scale(w / W, h / H); s.paint(ink, W, H, rng(s.seed)); ink.restore();
  const d = ink.getImageData(0, 0, w, h).data;
  if (s.cut) { // carry the nearest solid colour under the transparent pixels, so filtering never picks up a fringe
    const ok = new Uint8Array(w * h); let any = false; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3]! > 40) { ok[i] = 1; any = true; }
    const m = [1, 3, 5].map((i) => parseInt(s.matte.slice(i, i + 2), 16)), copy = (i: number, j: number) => { d[i * 4] = d[j * 4]!; d[i * 4 + 1] = d[j * 4 + 1]!; d[i * 4 + 2] = d[j * 4 + 2]!; ok[i] = 1; };
    if (any) {
      for (let y = 0; y < h; y++) { for (let x = 1; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i - 1]) copy(i, i - 1); } for (let x = w - 2; x >= 0; x--) { const i = y * w + x; if (!ok[i] && ok[i + 1]) copy(i, i + 1); } }
      for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i - w]) copy(i, i - w); } for (let y = h - 2; y >= 0; y--) for (let x = 0; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i + w]) copy(i, i + w); }
    } else for (let i = 0; i < w * h; i++) { d[i * 4] = m[0]!; d[i * 4 + 1] = m[1]!; d[i * 4 + 2] = m[2]!; }
  }
  for (let y = -GUT; y < h + GUT; y++) for (let x = -GUT; x < w + GUT; x++) { // edges repeat into the gutter
    if (y >= 0 && y < h && x === 0) { out.set(d.subarray(y * w * 4, (y + 1) * w * 4), ((q.y + y) * PAGE + q.x) * 4); x = w - 1; continue; }
    const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4, o = ((q.y + y) * PAGE + q.x + x) * 4; out[o] = d[i]!; out[o + 1] = d[i + 1]!; out[o + 2] = d[i + 2]!; out[o + 3] = s.cut ? 0 : 255;
  }
}

(async () => {
  const say = (s: string) => console.log(s), t0 = performance.now(), opt = (await (await fetch('/options')).json()) as { maxPages: number; fonts: FontDef[]; only?: number[]; screensOnly?: boolean };
  await loadFonts(opt.fonts, (f) => `/font/${f.file}`); say(`fonts ready ${(performance.now() - t0) | 0} ms`);
  if (!opt.only && DOWNTOWN) { await fetch('/screens', { method: 'POST', body: screensPage((m) => console.error(m)) as BufferSource as Uint8Array<ArrayBuffer> }); if (opt.screensOnly) { await fetch('/done', { method: 'POST' }); return; } }
  const b = (await (await fetch('/buildings')).json()) as BuildingsFile, st = await fetch('/streets').then((r) => (r.status === 200 ? (r.json() as Promise<StreetsFile>) : null)), only = opt.only ? new Set(opt.only) : null;
  const doors = await fetch('/doors').then((r) => (r.status === 200 ? r.text() : '')), plan = planCity(b, st, { doors, ...(only ? { only: (i: number) => only.has(i) } : {}) }); say(`planned ${plan.length} shops ${(performance.now() - t0) | 0} ms`);

  const slots: Slot[] = [], byKey = new Map<string, Slot>();
  const slot = (s: Sprite, k: number): Slot => {
    const hit = s.key ? byKey.get(s.key) : undefined; if (hit) { hit.k = Math.max(hit.k, k); return hit; }
    const q: Slot = { s, k, page: 0, x: 0, y: 0, w: 0, h: 0, id: slots.length }; slots.push(q); if (s.key) byKey.set(s.key, q); return q;
  };
  const xs = new Map([...extras].map(([k, v]) => [k, slot(v.s, 1)])), fab = new Map([...FABRICS, ...HOUSE_FABRICS].map((f) => [f.id, f]));
  const orders = await fetch('/roadsigns').then((r) => (r.status === 200 ? (r.json() as Promise<RoadSignsFile>) : null)), road = (only ? [] : [...(orders?.art ?? []), ...Array.from({ length: 10 }, (_, i) => `digit|${i}`)]).map((id) => { const p = roadPicture(id); return { id, p, q: slot(p.s, 1) }; });
  const cm = (v: number) => Math.round(v * 100), mm = (v: number) => Math.round(v * 1000), F = (f: string) => FACES.indexOf(f as never), B = (f: string) => BODIES.indexOf(f as never), parts: number[][] = [], signs: { shop: number; slot: Slot; style: 'fascia' | 'letters' | 'blade'; lit: boolean }[] = [], LIT = /acrylic|bulb|neon|led|cloud|gilt|lamp/;
  for (const p of plan) {
    const n = p.shop, k = DENS[p.rank]!; let main: { q: Slot; a: number; it: Item & { t: 'cut' | 'box' } } | null = null;
    for (const i of p.items) switch (i.t) {
      case 'box': { const q = slot(i.s, k); parts.push([Part.Box, n, q.id, cm(i.u), cm(i.y), cm(i.w), cm(i.h), mm(i.z), mm(i.d), F(i.face), B(i.body), i.frame]); if (!i.s.key) main ??= { q, a: 0, it: i }; break; }
      case 'cut': { const q = slot(i.s, k); parts.push([Part.Cut, n, q.id, cm(i.u), cm(i.y), cm(i.w), cm(i.h), mm(i.z), mm(i.d), i.n, F(i.face), i.ret === 'light' ? 1 : i.ret === 'metal' ? 2 : 0]); if (!i.face.startsWith('glow') && i.w * i.h > (main?.a ?? 0)) main = { q, a: i.w * i.h, it: i }; break; }
      case 'slab': parts.push([Part.Slab, n, cm(i.u), cm(i.y), cm(i.w), cm(i.h), mm(i.z), mm(i.d), B(i.body), i.prof ? 1 : 0]); break;
      case 'blade': { const q = slot(i.s, k); parts.push([Part.Blade, n, q.id, cm(i.u), cm(i.y), cm(i.w), cm(i.h), mm(i.d), i.shape === 'round' ? 1 : 0, F(i.face), B(i.body), ['arm', 'scroll', 'flange', 'mast'].indexOf(i.hang), cm(i.gap)]); signs.push({ shop: n, slot: q, style: 'blade', lit: LIT.test(i.face) }); break; }
      case 'awning': { const f = fab.get(i.fabric)!, c = slot(fabricSprite(f), 1), e = i.edge === 'straight' ? -1 : slot(valanceSprite(f, i.edge), 1).id, t = i.s ? slot(i.s, k) : null; parts.push([Part.Awning, n, cm(i.u), cm(i.w), cm(i.y), cm(i.drop), cm(i.proj), cm(i.val), c.id, e, ['slope', 'dome', 'retract'].indexOf(i.form), t ? t.id : -1, i.s ? cm(i.s.w) : 0, i.s ? cm(i.s.h) : 0, i.on === 'slope' ? 1 : 0, i.lit ? 1 : 0]); if (t && !main) signs.push({ shop: n, slot: t, style: 'letters', lit: false }); break; }
      case 'canopy': { const t = i.s ? slot(i.s, k) : null; parts.push([Part.Canopy, n, cm(i.u), cm(i.w), cm(i.y), cm(i.proj), cm(i.h), B(i.body), i.rods ? 1 : 0, t ? t.id : -1, i.s ? cm(i.s.w) : 0, i.s ? cm(i.s.h) : 0, F(i.face ?? 'flat')]); if (t) signs.push({ shop: n, slot: t, style: 'letters', lit: i.face === 'led' }); break; }
      case 'marquee': { const a = slot(i.s, k), c = slot(i.side, 1); parts.push([Part.Marquee, n, cm(i.u), cm(i.w), cm(i.y), cm(i.proj), cm(i.h), a.id, c.id, B(i.body)]); signs.push({ shop: n, slot: a, style: 'fascia', lit: true }); break; }
      case 'lamps': parts.push([Part.Lamps, n, cm(i.y), cm(i.reach), i.kind === 'bar' ? 1 : 0, B(i.body), ...i.u.map(cm)]); break;
      case 'vinyl': { const q = i.s ? slot(i.s, k) : xs.get(i.ref!); if (q) parts.push([Part.Vinyl, n, q.id, cm(i.u), cm(i.y), cm(i.w), cm(i.h), F(i.face)]); break; }
    }
    if (main) signs.push({ shop: n, slot: main.q, style: main.it.t === 'box' ? 'fascia' : 'letters', lit: LIT.test(main.it.face) });
  }
  const numbers = plan.filter((p) => p.number).map((p) => { const b1 = b.buildings[b.shops[p.shop]!.b]!; return [p.shop, slot(doorNumber(p.number, b1.style === FacadeStyle.BrickVictorian || b1.style === FacadeStyle.LimestoneClassic || b1.style === FacadeStyle.BrickHouse, p.shop), 1)] as const; });
  // largest scale that still fits the page budget
  const px = slots.reduce((a, q) => a + q.s.w * q.s.h * (q.s.ppm * q.k) ** 2, 0); let lo = 0.4, hi = 1.3; for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (pack(slots, mid).pages <= opt.maxPages) lo = mid; else hi = mid; }
  const got = pack(slots, lo, true); say(`${slots.length} sprites, ${(px / 1e6).toFixed(1)} Mpx at 100 px/m, scale ${lo.toFixed(3)}, ${got.pages} pages, ${(got.fill * 100).toFixed(1)} % filled ${(performance.now() - t0) | 0} ms`);
  const rect = (q: Slot): AtlasRect => ({ page: q.page, x: q.x, y: q.y, w: q.w, h: q.h }), ranks = new Array<number>(b.shops.length).fill(1); for (const p of plan) ranks[p.shop] = p.rank;
  for (let p = 0; p < got.pages; p++) {
    const buf = new Uint8ClampedArray(PAGE * PAGE * 4); for (const q of slots) if (q.page === p) paint(q, buf);
    await fetch(`/page/${p}`, { method: 'POST', body: buf }); say(`painted page ${p} ${(performance.now() - t0) | 0} ms`);
  }
  const file: SignsFile = {
    pages: Array.from({ length: got.pages }, (_, i) => `/textures/${SIGN_PAGES}${i}.webp`), pageSize: PAGE, signs: signs.map((q) => ({ shop: q.shop, ...rect(q.slot), style: q.style, lit: q.lit })), road: Object.fromEntries(road.map(({ id, p, q }) => [id, { ...rect(q), mw: p.w, mh: p.h }])),
    extras: Object.fromEntries([...xs].map(([n, q]) => [n, { ...rect(q), mw: extras.get(n)!.w, mh: extras.get(n)!.h }])), rects: slots.flatMap((q) => [q.page, q.x, q.y, q.w, q.h]), numbers: numbers.flatMap(([n, q]) => [n, q.id, Math.round(q.s.w * 100), Math.round(q.s.h * 100)]), parts, ranks, stamp: shopStamp(b),
  };
  const uses: Record<string, number> = {}, fonts: Record<string, number> = {}, rk = [0, 0, 0, 0, 0], dist: Record<string, number> = {}; for (const p of plan) { uses[p.made.id] = (uses[p.made.id] ?? 0) + 1; fonts[p.made.font] = (fonts[p.made.font] ?? 0) + 1; rk[p.rank]!++; dist[p.district] = (dist[p.district] ?? 0) + 1; }
  const area: Record<string, number> = {}; for (const q of slots) { const k = q.s.key?.split('|')[0] ?? (q.s.cut ? 'letters' : 'boards'); area[k] = (area[k] ?? 0) + (q.w * q.h) / 1e6; }
  await fetch('/done', { method: 'POST', body: JSON.stringify({ file, scale: lo, info: { uses, fonts, ranks: rk, dist, area }, names: plan.map((p) => [p.shop, p.name, p.made.id, p.made.font, p.district, p.rank]) }) });
})().catch((e) => fetch('/failed', { method: 'POST', body: String(e?.stack ?? e) }));
