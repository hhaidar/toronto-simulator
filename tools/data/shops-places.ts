/**
 * Cuts downtown Toronto out of the places of Overture Maps and writes data/raw/businesses/places/overture-downtown.json, which shops-source.ts reads.
 *   bun tools/data/shops-places.ts <release, as 2026-12-16.0> <folder with the parquet reader>
 *
 * The whole world is 13 GB; only the four pieces that touch our square are fetched, about 12 MB. The reader is not a dependency of the project:
 *   mkdir /tmp/pq && cd /tmp/pq && bun init -y && bun add hyparquet hyparquet-compressors
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { worldBBox } from '../../src/shared/geo-ref.ts';
import { LISTS, PLACES, type Place } from './shops-source.ts';

interface Raw { id: string; bbox: { xmin: number; ymin: number }; confidence: number; operating_status: string | null; names?: { primary?: string }; brand?: { names?: { primary?: string } } | null; addresses?: { freeform?: string }[] | null; taxonomy?: { primary?: string; hierarchy?: string[] } | null; sources: { property: string; dataset: string; license: string; update_time: string }[] }
/** Trades with a door to the street. Law firms, agencies, contractors and the like sit upstairs and are left out. */
const WANTED = /^(food_and_drink|shopping|lifestyle_services|lodging|sports_and_recreation|arts_and_entertainment)$/, ALSO = /dental|dentist|optomet|eye_care|walk_in|chiropract|physical_therapy|acupunct|naturopath|veterinar|pharmacy|^bank$|bank_or_credit|credit_union|currency_exchange|installment_loans|printing_service|laundry|dry_cleaning|post_office|shipping_center|coworking|sewing|key_and_lock|car_rental|luggage_storage|travel_agent|passport_and_visa|language_school|cooking_school|library|child_care|shoe_repair/;

const [release = '', reader = ''] = process.argv.slice(2); if (!release || !reader) { console.log('usage: bun tools/data/shops-places.ts <release> <folder of the parquet reader>'); process.exit(1); }
const S3 = 'https://overturemaps-us-west-2.s3.amazonaws.com/', load = (m: string) => import(Bun.resolveSync(m, resolve(reader))) as Promise<Record<string, any>>, { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } = await load('hyparquet'), { compressors } = await load('hyparquet-compressors');
const [south, west, north, east] = worldBBox(60), index = await (await fetch(`${S3}?list-type=2&prefix=release/${release}/theme=places/`)).text(), files = [...index.matchAll(/<Key>([^<]+\.parquet)<\/Key>/g)].map((m) => m[1]!), out: Place[] = [];
for (const f of files) {
  const file = await asyncBufferFromUrl({ url: S3 + f }), metadata = await parquetMetadataAsync(file); let start = 0;
  for (const g of metadata.row_groups) {
    const rows = Number(g.num_rows), stat = (name: string, end: 'min_value' | 'max_value'): number => Number(g.columns.find((c: any) => c.meta_data.path_in_schema.join('.') === `bbox.${name}`)?.meta_data.statistics?.[end]), from = start; start += rows;
    if (stat('xmin', 'min_value') > east || stat('xmax', 'max_value') < west || stat('ymin', 'min_value') > north || stat('ymax', 'max_value') < south) continue;
    for (const r of (await parquetReadObjects({ file, metadata, compressors, rowStart: from, rowEnd: from + rows })) as Raw[]) {
      const { xmin: lon, ymin: lat } = r.bbox; if (lon < west || lon > east || lat < south || lat > north) continue;
      const cat = r.taxonomy?.primary ?? '', name = r.names?.primary?.trim(), src = r.sources.find((s) => s.property === ''); if (!name || !src || !(WANTED.test(r.taxonomy?.hierarchy?.[0] ?? '') || ALSO.test(cat))) continue;
      out.push({ id: r.id, name, cat, ...(r.brand?.names?.primary ? { brand: r.brand.names.primary } : {}), list: src.dataset, address: r.addresses?.[0]?.freeform ?? '', lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6, sure: Math.round(r.confidence * 100) / 100, seen: String(src.update_time).slice(0, 10), ...(r.operating_status?.endsWith('closed') ? { closed: true } : {}) });
    }
  }
  console.log(f.slice(-60, -20), out.length);
}
out.sort((a, b) => (a.id < b.id ? -1 : 1)); const to = join(LISTS, PLACES); mkdirSync(dirname(to), { recursive: true }); await Bun.write(to, JSON.stringify(out)); console.log(`${out.length} places → ${to}`);
