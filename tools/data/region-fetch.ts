/**
 * Fetches the open pictures from above that region.ts turns into the ground beyond the modelled square.
 *
 *   bun tools/data/region-fetch.ts        → data/raw/region/, about 1.5 GB; what is there already is not fetched again
 *
 *  - Copernicus Sentinel-2, surface reflectance, 10 m: one clear day in each season. Public copy at https://registry.opendata.aws/sentinel-2-l2a-cogs/, read by windows, no account needed.
 *  - Ontario's air photos of 2023 (SCOOP 2023), 16 cm, red, green, blue and near infrared. Open Government Licence – Ontario. Asked for in small pictures, one after the other.
 *  - City of Toronto, "Topographic Mapping – Physical Location of Trees" (1.2 million trees with their height) and "Forest and Land Cover" (2018, eight classes, from satellite pictures and laser heights). Open Government Licence – Toronto.
 */
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { FAR, MODELLED, NEAR, photoBox, SCENES, seasons, squares, utm, type Box } from './region-frame.ts';

const OUT = join(import.meta.dir, '../../data/raw/region'), UA = { 'user-agent': 'reference-lookup/1.0 (generic client)' }; mkdirSync(OUT, { recursive: true });
const get = async (url: string, headers: Record<string, string> = {}): Promise<Uint8Array> => { for (let n = 0; ; n++) { try { const r = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(180_000) }); if (!r.ok) throw new Error(`${r.status} ${r.statusText}`); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (n > 4) throw e; console.log(`  ${String(e).slice(0, 90)}, trying again`); await Bun.sleep(4000 * (n + 1)); } } };

// ---------------------------------------------------------------- Sentinel-2: tiled GeoTIFFs, 16 bits, deflated with the difference to the left neighbour
async function window(url: string, box: Box): Promise<{ data: Uint16Array; e0: number; n0: number; res: number; w: number; h: number }> {
  const head = await get(url, { range: 'bytes=0-65535' }), v = new DataView(head.buffer), le = v.getUint16(0) === 0x4949; if (v.getUint16(2, le) !== 42) throw new Error('not a plain TIFF');
  const tags = new Map<number, number[]>(), size: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 }, at = v.getUint32(4, le), n = v.getUint16(at, le);
  const far = async (o: number, m: number) => (o + m <= head.length ? new DataView(head.buffer, o, m) : new DataView((await get(url, { range: `bytes=${o}-${o + m - 1}` })).buffer));
  for (let i = 0; i < n; i++) { const q = at + 2 + i * 12, tag = v.getUint16(q, le), type = v.getUint16(q + 2, le), count = v.getUint32(q + 4, le), bytes = (size[type] ?? 1) * count, d = bytes <= 4 ? new DataView(head.buffer, q + 8, 4) : await far(v.getUint32(q + 8, le), bytes), list: number[] = []; for (let k = 0; k < count; k++) list.push(type === 3 ? d.getUint16(k * 2, le) : type === 4 ? d.getUint32(k * 4, le) : type === 12 ? d.getFloat64(k * 8, le) : d.getUint8(k)); tags.set(tag, list); }
  const one = (t: number) => tags.get(t)![0]!, W = one(256), H = one(257), TW = one(322), TH = one(323), offs = tags.get(324)!, lens = tags.get(325)!, [sx, sy] = tags.get(33550)!, [, , , ox, oy] = tags.get(33922)!, bits = one(258), across = Math.ceil(W / TW); if (one(259) !== 8 && one(259) !== 32946) throw new Error(`compression ${one(259)}`);
  const x0 = Math.max(0, Math.floor((box[0] - ox!) / sx!)), y0 = Math.max(0, Math.floor((oy! - box[3]) / sy!)), x1 = Math.min(W, Math.ceil((box[2] - ox!) / sx!)), y1 = Math.min(H, Math.ceil((oy! - box[1]) / sy!)), w = x1 - x0, h = y1 - y0, data = new Uint16Array(w * h);
  for (let ty = Math.floor(y0 / TH); ty * TH < y1; ty++) for (let tx = Math.floor(x0 / TW); tx * TW < x1; tx++) {
    const k = ty * across + tx, raw = inflateSync(await get(url, { range: `bytes=${offs[k]}-${offs[k]! + lens[k]! - 1}` })), px = bits === 16 ? new Uint16Array(raw.buffer, raw.byteOffset, TW * TH) : Uint16Array.from(raw), mask = bits === 16 ? 0xffff : 0xff;
    if ((tags.get(317)?.[0] ?? 1) === 2) for (let j = 0; j < TH; j++) for (let i = 1, o = j * TW + 1; i < TW; i++, o++) px[o] = (px[o]! + px[o - 1]!) & mask;
    for (let j = Math.max(y0, ty * TH); j < Math.min(y1, (ty + 1) * TH); j++) { const a = Math.max(x0, tx * TW), b = Math.min(x1, (tx + 1) * TW); data.set(px.subarray((j - ty * TH) * TW + a - tx * TW, (j - ty * TH) * TW + b - tx * TW), (j - y0) * w + a - x0); }
  }
  return { data, e0: ox! + x0 * sx!, n0: oy! - y0 * sy!, res: sx!, w, h };
}
const frame = ((): Box => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const [e, n] = utm(FAR.x0 + (FAR.w * FAR.cell * i) / 20, FAR.z0 + (FAR.h * FAR.cell * j) / 20); a = Math.min(a, e); c = Math.max(c, e); b = Math.min(b, n); d = Math.max(d, n); } return [a - 300, b - 300, c + 300, d + 300]; })();
for (const s of seasons) for (const band of s === 'summer' ? ['B02', 'B03', 'B04', 'B08'] : ['B02', 'B03', 'B04']) {
  const out = join(OUT, `s2-${s}-${band}`); if (existsSync(out + '.json')) continue; const { path, date } = SCENES[s], r = await window(`https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/17/T/PJ/${path}/${band}.tif`, frame);
  await Bun.write(out + '.bin', new Uint8Array(r.data.buffer)); await Bun.write(out + '.json', JSON.stringify({ e0: r.e0, n0: r.n0, res: r.res, w: r.w, h: r.h, date })); console.log(`Sentinel-2 ${date} ${band}  ${r.w} x ${r.h}`);
}

// ---------------------------------------------------------------- Ontario's air photos: colour out of the tiles that are ready anyway, infrared out of the photos themselves (slow)
const TILES = 'https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/LIO_Imagery/Ontario_Imagery_Web_Map_Service/MapServer/export', PHOTOS = 'https://ws.geoservices.lrc.gov.on.ca/arcgis5/rest/services/AerialImagery/GEO_Imagery_Data_Service_2023to2027/ImageServer/exportImage';
for (const [kind, name] of [['near', 'rgb'], ['far', 'rgb'], ['near', 'nir']] as const) {
  const dir = join(OUT, `photo-${kind}`); mkdirSync(dir, { recursive: true });
  for (const [i, j] of squares(kind, kind === 'near' ? NEAR : FAR)) {
    const f = join(dir, `${i}_${j}-${name}.jpg`); if (existsSync(f)) continue; const b = photoBox(kind, i, j), q = `bbox=${b.box.join(',')}&bboxSR=3857&imageSR=3857&size=${b.w},${b.h}&format=jpg&f=image`;
    const t0 = performance.now(), d = await get(name === 'rgb' ? `${TILES}?${q}` : `${PHOTOS}?${q}&bandIds=3&compressionQuality=90&interpolation=RSP_BilinearInterpolation`); if (d[0] !== 0xff || d[1] !== 0xd8) throw new Error(`no picture: ${new TextDecoder().decode(d.slice(0, 300))}`);
    await Bun.write(f, d); console.log(`photo ${kind} ${i}_${j} ${name}  ${b.w} x ${b.h}  ${(d.length / 1024).toFixed(0)} KB  ${((performance.now() - t0) / 1000).toFixed(1)} s`); await Bun.sleep(1200);
  }
}

// the modelled square once more, sharper: infrared, red and green tell a lawn from paving, and in April there are no leaves in the way (streets-yards.ts)
{ const dir = join(OUT, 'photo-square'); mkdirSync(dir, { recursive: true }); for (const [i, j] of squares('square', MODELLED)) {
  const f = join(dir, `${i}_${j}.png`); if (existsSync(f)) continue; const b = photoBox('square', i, j), t0 = performance.now(), d = await get(`${PHOTOS}?bbox=${b.box.join(',')}&bboxSR=3857&imageSR=3857&size=${b.w},${b.h}&format=png&f=image&bandIds=3,0,1&interpolation=RSP_BilinearInterpolation`); if (d[0] !== 0x89 || d[1] !== 0x50) throw new Error(`no picture: ${new TextDecoder().decode(d.slice(0, 300))}`);
  await Bun.write(f, d); console.log(`photo square ${i}_${j}  ${b.w} x ${b.h}  ${(d.length / 1024).toFixed(0)} KB  ${((performance.now() - t0) / 1000).toFixed(1)} s`); await Bun.sleep(1500);
} }

// ---------------------------------------------------------------- the City's trees and land cover
const CITY = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset';
for (const { zip, dir, part, url } of [
  { zip: 'trees.zip', dir: 'trees', part: 'TOPO_TREE_WGS84.shp', url: `${CITY}/84f16008-8040-40ba-844d-c1d3863b80f6/resource/16f63d08-22e3-4957-a6b9-f78bf2af46da/download/tree_wgs84.zip` }, // (its table of heights is read out of the archive)
  { zip: 'landcover/landcover2018_gdb.zip', dir: 'landcover', part: 'LandCover2018.gdb/a00000034.*', url: `${CITY}/61642048-56bb-4050-b7c3-f569fcf94527/resource/69419e11-2dfa-4bcc-bed0-43a9dd2d0973/download/landcover2018_gdb.zip` },
]) {
  const file = join(OUT, zip), into = join(OUT, dir); mkdirSync(into, { recursive: true });
  if (!existsSync(file)) { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${zip}: ${r.status} ${r.statusText}`); await Bun.write(file + '.part', r); renameSync(file + '.part', file); console.log(`${zip}  ${(Bun.file(file).size / 1048576).toFixed(0)} MB`); }
  if (existsSync(join(into, part.replace('*', 'gdbtable')))) continue; const p = Bun.spawnSync(['unzip', '-q', '-o', file, part, '-d', into]); if (p.exitCode !== 0) throw new Error(`unzip ${zip}: ${p.stderr.toString()}`); console.log(`${zip} unpacked`);
}
