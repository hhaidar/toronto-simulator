/**
 * Fetches the ground heights of the Don Valley sheet once: one GeoTIFF of some 35 MB into data/raw/rise/valley.tif.      bun tools/valley/fetch.ts
 * HRDEM Mosaic, bare ground ("dtm"), Natural Resources Canada, Open Government Licence – Canada: https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
process.env.STANDIN = '1'; const { FRAME: F, STEP, TIFF } = await import('./ground.ts');
if (existsSync(TIFF)) { console.log('it is there already'); process.exit(0); }
const ask = { service: 'WCS', version: '1.1.1', request: 'GetCoverage', identifier: 'dtm', format: 'image/geotiff', BoundingBox: `${F.x0},${F.y0},${F.x1},${F.y1},urn:ogc:def:crs:EPSG::3857`, GridBaseCRS: 'urn:ogc:def:crs:EPSG::3857', GridOffsets: `${STEP},-${STEP}` };
const r = await fetch(`https://datacube.services.geo.ca/wrapper/ogc/elevation-hrdem-mosaic?${Object.entries(ask).map(([k, v]) => `${k}=${v}`).join('&')}`); if (!r.ok || !/tiff/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ground heights: HTTP ${r.status}`);
const b = await r.arrayBuffer(); mkdirSync(dirname(TIFF), { recursive: true }); await Bun.write(TIFF, b); console.log(`${(F.x1 - F.x0) / STEP} x ${(F.y1 - F.y0) / STEP} heights, ${(b.byteLength / 1e6).toFixed(1)} MB`);
