/**
 * Signs of Chinatown that hang over the pavement and on the upper floors: a sheet of their own beside the pages of build.ts, and the pieces that carry it.
 *
 *   bun tools/signs/upstairs.ts           paints public/textures/upstairs.webp and hangs the signs
 *   bun tools/signs/upstairs.ts --hang    only hangs them: after every run of build.ts and every new bake of the city
 *
 * Changes public/data/signs.json only by its own page, its own pictures and its own pieces; running it again replaces them. Every sign is checked
 * against the pavement below, trunks, overhead wires and the signs that hang there already; what does not fit is moved, made smaller or left out.
 */
import { BAKED } from '../lib/where.ts';
import { join, resolve } from 'node:path';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { BODIES, FACES, Part, type Body, type Face, type SignsFile } from '../../src/world/signs.ts';
import { CHINESE } from '../data/shops-known.ts';
import { flags, launch, relay } from '../lib/browser.ts';
import { PALS, UPSTAIRS, type Up } from './upstairs-list.ts';
import type { Job } from './upstairs-client.ts';

const ROOT = resolve(import.meta.dir, '../..'), PAGE = 4096, PPM = 128, SHEET = '/textures/upstairs.webp', { f } = flags(), DATA = BAKED;
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, ''), HAN = /[\u3400-\u9fff]/g, zhOf = new Map(CHINESE.split('; ').map((r) => r.split('|')).map(([n, , zh]) => [plain(n!), zh ?? '']));
const inRing = (x: number, z: number, r: readonly number[]): boolean => { let c = false; const n = r.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = r[i * 2]!, zi = r[i * 2 + 1]!, xj = r[j * 2]!, zj = r[j * 2 + 1]!; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };
const read = async <T>(n: string) => (await Bun.file(join(DATA, n)).json()) as T, city = await read<BuildingsFile>('buildings.json'), streets = await read<StreetsFile>('streets.json'), extras = await read<{ wires: number[][] }>('extras.json'), signs = await read<SignsFile>('signs.json');

// ---- whose sign is it, what does it say, how large is it
interface Sign extends Up { zh: string; shop: number; w: number; h: number; id: number }
const wall = (i: number) => { const s = city.shops[i]!, q = city.buildings[s.b]!, o = q.outer, n = o.length / 2, a = s.e, b = (a + 1) % n, x = o[a * 2]!, z = o[a * 2 + 1]!, dx = o[b * 2]! - x, dz = o[b * 2 + 1]! - z, L = Math.hypot(dx, dz) || 1; return { s, q, L, x, z, tx: dx / L, tz: dz / L, nx: -dz / L, nz: dx / L }; };
const here = (i: number): boolean => { const w = wall(i), u = (w.s.u0 + w.s.u1) / 2, x = w.x + w.tx * u, z = w.z + w.tz * u; return x > -1345 && x < -800 && z > -1330 && z < -690 && (Math.abs(x + 1130) < 45 || Math.abs(z + 1020) < 45); };
const list: Sign[] = [], lost: string[] = [];
UPSTAIRS.forEach((u, id) => {
  const key = plain(u.over), all = city.shops.map((s, i) => [s, i] as const).filter(([s, i]) => plain(s.name.replace(HAN, '')).startsWith(key) && here(i)), at = all[0]; if (!at) { lost.push(`${u.over}: no such front`); return; }
  let zh = u.zh ?? ''; if (u.form === 'V' && !zh) { const n = plain(at[0].name.replace(HAN, '')); zh = zhOf.get(n) ?? [...zhOf].find(([k]) => k.startsWith(key))?.[1] ?? (at[0].name.match(HAN) ?? []).join(''); } if (u.form === 'V' && !zh) { lost.push(`${u.over}: no certain Chinese name`); return; }
  zh = zh.replace(/^加拿大(?=.{4,}銀行)/, ''); const n = [...zh].length, h0 = hash(`${u.over}|${u.form}|${u.en ?? ''}`), k = 0.94 + 0.12 * ((h0 >>> 8) % 100) / 100; let w = u.w ?? 0, h = u.h ?? 0;
  if (u.form === 'V') { w ||= n > 7 ? 0.82 : 0.92 * k; h ||= Math.min(5.2, Math.max(1.9, n * w * 0.86 + (u.en ? 0.5 : 0.2))); } else if (u.form === 'H') { w ||= 1.75 * k; h ||= u.zh || (u.en ?? '').includes(' ') ? 0.95 * k : 0.7; } else { w ||= 4; h ||= 0.8; }
  list.push({ ...u, zh, shop: at[1], w, h, id });
});
// ---- places on the sheet: rows of falling height
const jobs: Job[] = []; { let x = 8, y = 8, row = 0; for (const s of [...list].sort((a, b) => b.h - a.h || a.id - b.id)) { const w = Math.round(s.w * PPM), h = Math.round(s.h * PPM); if (x + w + 8 > PAGE) { x = 8; y += row + 10; row = 0; } jobs.push({ s, x, y, w, h, ppm: PPM, seed: hash(`${s.over}|${s.id}`) }); x += w + 10; row = Math.max(row, h); } }
const H = Math.max(...jobs.map((j) => j.y + j.h)) + 8; if (H > PAGE) throw new Error('the sheet is too small');

if (!f.hang) {
  const { default: sharp } = await import('sharp'), { ensureFonts, fontPath, FONTS } = await import('./fonts.ts'), { bundle } = await import('../lib/bundle.ts'); await ensureFonts();
  const js = await bundle(join(import.meta.dir, 'upstairs-client.ts')); if (!js.ok) throw new Error(js.error); const use = FONTS.filter((d) => /^(tcsans|tcserif|tckai|archivo|oswald|mont)$/.test(d.key));
  let give: (b: Uint8Array) => void = () => {}, fail: (e: Error) => void = () => {}; const got = new Promise<Uint8Array>((ok, no) => { give = ok; fail = no; });
  const server = Bun.serve({ port: 0, maxRequestBodySize: 256 << 20, idleTimeout: 0, async fetch(q) {
    const p = decodeURIComponent(new URL(q.url).pathname); if (p === '/') return new Response('<!doctype html><meta charset="utf-8"><script type="module" src="/client.js"></script>', { headers: { 'content-type': 'text/html' } }); if (p === '/client.js') return new Response(js.code, { headers: { 'content-type': 'text/javascript' } });
    if (p === '/options') return Response.json({ jobs, fonts: use, W: PAGE, H }); if (p.startsWith('/font/')) { const d = use.find((x) => x.file === p.slice(6)); return d ? new Response(Bun.file(fontPath(d))) : new Response('', { status: 404 }); }
    if (p === '/sheet') { give(new Uint8Array(await q.arrayBuffer())); return new Response('ok'); } if (p === '/failed') { fail(new Error(await q.text())); return new Response('ok'); } return new Response('', { status: 204 });
  } });
  const { page, close } = await launch({ width: 640, height: 480 }); relay(page, true); let raw: Uint8Array; try { await page.goto(`http://localhost:${server.port}/`); raw = await got; } finally { await close(); server.stop(true); }
  const full = Buffer.alloc(PAGE * PAGE * 4); full.set(raw); // under clear pixels the colour of the letters, so that filtering finds no dark fringe
  for (const j of jobs) if (j.s.form === 'L') { const c = [1, 3, 5].map((i) => parseInt(PALS[j.s.pal].fg.slice(i, i + 2), 16)); for (let y = j.y - 4; y < j.y + j.h + 4; y++) for (let x = j.x - 4; x < j.x + j.w + 4; x++) { const o = (y * PAGE + x) * 4; if (full[o + 3]! < 60) { full[o] = c[0]!; full[o + 1] = c[1]!; full[o + 2] = c[2]!; } } }
  const out = join(ROOT, 'public', SHEET), r = await sharp(full, { raw: { width: PAGE, height: PAGE, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, exact: true, smartSubsample: true, effort: 4 }).toFile(out); console.log(`sheet ${PAGE}×${H} px in use, ${(r.size / 1024).toFixed(0)} KB`);
}

// ---- hang them
const old = signs.pages.indexOf(SHEET); if (old >= 0) { const first = signs.rects!.findIndex((v, i) => i % 5 === 0 && v === old) / 5; signs.parts = signs.parts!.filter((p) => !([Part.Box, Part.Cut, Part.Blade] as number[]).includes(p[0]!) || p[2]! < first); signs.rects = signs.rects!.slice(0, first * 5); signs.pages.splice(old, 1); }
const page = signs.pages.push(SHEET) - 1, rects = signs.rects!, face = (n: Face) => FACES.indexOf(n), body = (n: Body) => BODIES.indexOf(n), cm = (v: number) => Math.round(v * 100);
const wires: number[][] = []; for (const q of extras.wires) for (let i = 3; i + 5 < q.length; i += 3) if (Math.min(q[i]!, q[i + 3]!) < -800 && Math.max(q[i]!, q[i + 3]!) > -1345 && Math.min(q[i + 2]!, q[i + 5]!) < -690 && Math.max(q[i + 2]!, q[i + 5]!) > -1330) wires.push(q.slice(i, i + 6));
const wireAt = (x: number, y0: number, y1: number, z: number, nx: number, nz: number, w: number): number => { let best = 9; for (const q of wires) for (let i = 0; i <= 40; i++) { const t = i / 40, X = q[0]! + (q[3]! - q[0]!) * t, Y = q[1]! + (q[4]! - q[1]!) * t, Z = q[2]! + (q[5]! - q[2]!) * t, d = (X - x) * nx + (Z - z) * nz, s = (X - x) * -nz + (Z - z) * nx; best = Math.min(best, Math.hypot(Math.max(0, -d, d - w), s, Math.max(0, y0 - Y, Y - y1))); if (best < 0.05) return best; } return best; };
/** How high the wall of a front goes: narrow houses can stand on a ground floor that is one long building in the data. */
const roofAt = (i: number, u: number): number => { const { q, x, z, tx, tz, nx, nz } = wall(i), px = x + tx * u - nx * 0.6, pz = z + tz * u - nz * 0.6; let top = q.y1; for (const b of city.buildings) if (b.osm === q.osm && Math.abs(b.y0 - q.y1) < 0.1 && inRing(px, pz, b.outer)) top = Math.max(top, b.y1 - (b.roof ? 1.1 : 0)); return top; };
let hung = 0, small = 0, lower = 0; const report: string[] = [], spare = 0.35;
// what hung on a wall that turned out to be lower comes down with it
signs.parts = signs.parts!.filter((p) => { const flat = p[0] === Part.Box || p[0] === Part.Cut; if ((!flat && p[0] !== Part.Blade) || !here(p[1]!)) return true; const roof = roofAt(p[1]!, p[3]! / 100) * 100 + (flat ? 20 : 60), half = p[6]! / 2; if (p[4]! + half <= roof) return true; lower++; p[4] = Math.floor(roof - half); return p[4]! - half > 280; });
const parts = signs.parts!; const boxes: { x: number; z: number; y0: number; y1: number }[] = []; for (const p of parts) if (p[0] === Part.Blade && here(p[1]!)) { const w = wall(p[1]!), u = p[3]! / 100; boxes.push({ x: w.x + w.tx * u, z: w.z + w.tz * u, y0: (p[4]! - p[6]! / 2) / 100, y1: (p[4]! + p[6]! / 2) / 100 }); }
for (const j of jobs) {
  const s = j.s as Sign, w = wall(s.shop), { q, L } = w, H = roofAt(s.shop, (w.s.u0 + w.s.u1) / 2), top = H - spare, ground = q.groundH, rect = rects.push(page, j.x, j.y, j.w, j.h) / 5 - 1, u0 = w.s.u0, u1 = w.s.u1;
  if (s.instead) { for (let i = parts.length - 1; i >= 0; i--) if (parts[i]![1] === s.shop && ([Part.Box, Part.Cut, Part.Slab] as number[]).includes(parts[i]![0]!) && !(parts[i]![0] !== Part.Slab && parts[i]![2] === rect)) parts.splice(i, 1); }
  if (s.form === 'V' || s.form === 'H') {
    let done = false; const base = Math.max(ground + 0.5, 4.2);
    for (const k of [1, 0.86, 0.72, 0.6]) { const W = s.w * (s.form === 'V' ? Math.max(k, 0.78) : k), HH = s.h * k * (s.form === 'V' ? Math.max(k, 0.78) / k : 1) * (s.form === 'V' && k < 0.78 ? k / 0.78 : 1); if (done) break;
      for (const lift of s.form === 'H' ? [0.1, 1.2, 2.3] : [0, 0.8]) { if (done) break; const y0 = base + lift, y1 = y0 + HH; if (y1 > top) continue;
        for (const u of [u1 - 0.32, u0 + 0.32, (u0 + u1) / 2, u1 - 1.6, u0 + 1.6]) { if (u < 0.25 || u > L - 0.25) continue; const x = w.x + w.tx * u, z = w.z + w.tz * u;
          if (boxes.some((b) => Math.hypot(b.x - x, b.z - z) < (Math.min(b.y1, y1) - Math.max(b.y0, y0) > -0.15 ? 1.5 : 0.2))) continue; if (streets.trees.some((t) => Math.hypot(t[0] - x - w.nx * 1.2, t[1] - z - w.nz * 1.2) < 0.9)) continue; if (wireAt(x, y0, y1, z, w.nx, w.nz, W + 0.2) < 0.3) continue;
          parts.push([Part.Blade, s.shop, rect, cm(u), cm(y0 + HH / 2), cm(W), cm(HH), s.form === 'V' ? 200 : 180, 0, face('acrylic'), body(PALS[s.pal].bg > '#c' ? 'alu' : 'charcoal'), 3, 16]); boxes.push({ x, z, y0, y1 }); if (k < 1) small++; hung++; done = true; break; } } }
    if (!done) report.push(`${s.over} ${s.en ?? s.zh}: no room (house ${H.toFixed(1)} m)`); continue;
  }
  const W = Math.min(s.w, s.form === 'W' && !s.instead ? Math.max(u1 - u0 - 0.3, 2.6) : L - 0.4), HH = s.h * (W / s.w), strip = ground + (H > ground + q.floorH + 1.6 ? q.floorH + 0.12 : 0.55), y = s.instead ? ground + 0.18 : Math.min(s.y ?? strip, H - HH / 2 - 0.25), u = Math.max(W / 2 + 0.1, Math.min(L - W / 2 - 0.1, (u0 + u1) / 2));
  if (y - HH / 2 < 3) { report.push(`${s.over} ${s.en}: wall too low`); continue; }
  if (s.form === 'L') parts.push([Part.Cut, s.shop, rect, cm(u), cm(y), cm(W), cm(HH), 30 + Math.round((s.out ?? 0) * 1000), 60, 2, face('flat'), 0]); else parts.push([Part.Box, s.shop, rect, cm(u), cm(y), cm(W), cm(HH), 40 + Math.round((s.out ?? 0) * 1000), 140, face('acrylic'), body(PALS[s.pal].bg > '#c' ? 'alu' : 'charcoal'), 1]); hung++;
}
await Bun.write(join(DATA, 'signs.json'), JSON.stringify(signs)); console.log(`${hung} signs hung (${small} made smaller), ${signs.parts!.length} pieces in all${lower ? `, ${lower} older ones moved down` : ''}`); for (const r of [...lost, ...report]) console.log('  left out:', r);
