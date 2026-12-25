/**
 * bun tools/audio/fetch.ts : gets the recordings from Freesound again that are missing in data/raw/audio.
 * They come out of FSD50K, the Freesound team's own collection (https://zenodo.org/records/4060432). The few recordings
 * from the Internet Archive are on the pages named in sources.ts; save them under the file name given there.
 */
import { join } from 'node:path';
import { SOURCES } from './sources.ts';

const RAW = join(import.meta.dir, '../../data/raw/audio'), FROM = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips';
for (const s of Object.values(SOURCES)) {
  const to = join(RAW, s.file); if (await Bun.file(to).exists()) continue;
  if (!s.file.startsWith('clips/')) { console.log(`by hand: ${s.title}, ${s.url} → ${s.file}`); continue; }
  let r: Response | null = null; for (const part of ['dev', 'eval']) { r = await fetch(`${FROM}/${part}/${s.file.slice(6)}`, { headers: { 'user-agent': 'generic-client/1.0' } }); if (r.ok) break; }
  if (r?.ok) await Bun.write(to, await r.arrayBuffer()); else console.log(`not found: ${s.title}, ${s.url}`);
}
