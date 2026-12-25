/**
 * Paints the coats of all animals, 512 × 512 each: colour, and roughness in alpha. Fur and feathers are drawn by code
 * (src/models/animals/paint.ts), no photographs. Run it again after any change to src/models/animals:  bun tools/nature/coats.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { COATS } from '../../src/models/animals/count.ts';
import { ANIMALS } from '../../src/models/animals/index.ts';
import { PAGE } from '../../src/models/animals/flesh.ts';

const out = join(import.meta.dir, '../../public/textures/nature'); mkdirSync(out, { recursive: true });
let k = 0, bytes = 0;
for (const make of ANIMALS) {
  const c = make(); for (let i = 0; i < c.coats; i++) { const f = join(out, `coat_${String(k++).padStart(2, '0')}.webp`), r = await sharp(Buffer.from(c.flesh.coat(i)), { raw: { width: PAGE, height: PAGE, channels: 4 } }).webp({ quality: 90, alphaQuality: 70, effort: 6, smartSubsample: true }).toFile(f); bytes += r.size; }
  console.log(c.id.padEnd(9), c.coats, 'coats', `${(c.flesh.full * 100).toFixed(0)} % of the page`);
}
if (k !== COATS) throw new Error(`COATS in src/models/animals/count.ts must be ${k}`);
console.log(k, 'pictures,', (bytes / 1024).toFixed(0), 'KB');
