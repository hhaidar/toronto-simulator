/**
 * bun tools/sheets/bake.ts queenspark | north | city | valley | east | toronto [step]     all data of one sheet of the map, in the order in which one step needs what another has made; from that step on, if one is given. Some seven minutes, a quarter of an hour for the northern half.
 * `city` is joined out of downtown and `north`, so `north` comes first; then only what looks at the whole of it is worked out anew. `east` is the valley with the town between it and downtown, `valley` the same without it, for phones.
 * The one map of computers, `toronto`, is `city` and `east` cut to fit each other at the seam, and what lies around both: it comes last, after every change of either, and takes half a minute.
 * Needs the crops of the raw data for that sheet (data/raw, tools/lib/where.ts). Writes to public/data/<sheet>/ and public/textures/signs-<sheet>*.webp and stops at the first step that fails.
 */
import { join } from 'node:path';
import { SHEETS } from '../../src/shared/sheets.ts';

const ROOT = join(import.meta.dir, '../..'), [sheet = '', from] = process.argv.slice(2), STEPS = sheet === 'city' ? ['tools/sheets/join.ts', 'tools/sheets/passages.ts', 'tools/sheets/join-land.ts', 'tools/sheets/join-horizon.ts', 'tram-lines', 'fences', 'lost-walls', 'footholds', 'thicket', 'ways', 'harbour', 'parks', 'town'] : sheet === 'toronto' ? ['tools/art/build.ts', 'tools/sheets/join-east.ts', 'tools/sheets/join-horizon.ts', 'tram-lines', 'harbour', 'ways', 'town', 'around'] : ['buildings', 'streets', 'rise', 'ramp-clear', 'viaduct', 'lane-room', 'bikeshare', 'supports', 'roadsigns', 'parking', 'patios', 'signs', 'tram-room', 'supports', 'roadsigns', 'parking', 'patios', 'yards', 'extras --first', 'fences', 'extras', 'harbour', 'ways', 'town', 'parks', 'bare', 'footholds', 'thicket'];
/** The northern half is only ever shown joined to downtown, and gets its heights there (join-land.ts). */
if (sheet === 'north') STEPS.splice(STEPS.indexOf('rise'), 1);
/** The Don Valley has ground of its own (tools/valley), and no rails, patios of streetcars or gardens seen from above yet. `bun tools/valley/fetch.ts` has to have run once. */
if (sheet === 'valley' || sheet === 'east') STEPS.splice(0, STEPS.length, 'buildings', 'valley/lie', 'valley/skyline', 'streets', 'lane-room', 'valley/guard', 'valley/cover', 'valley/aside', 'valley/boards', 'valley/woods', 'valley/rows', 'valley/settle', 'valley/suburbs', 'valley/trim', 'valley/plan', 'valley/clear', 'benches', 'tram-lines', 'tram-room', 'supports', 'roadsigns', 'parking', 'patios', 'signs', 'extras --first', 'fences', 'valley/courts', 'extras', 'valley/clear --late', 'harbour', 'ways', 'town', 'parks', 'bare', 'footholds', 'thicket', 'valley/meadow');
/** What lies around it comes with the whole, its banners are those of the valley, and the trees of its gardens are only planted here, where no phone has to carry them. */
if (sheet === 'east') { for (const s of ['harbour', 'ways', 'town', 'bare']) STEPS.splice(STEPS.indexOf(s), 1); STEPS.splice(STEPS.indexOf('valley/suburbs') + 1, 0, 'valley/crowns'); await Bun.write(join(ROOT, 'public/data/east/art.json'), Bun.file(join(ROOT, 'public/data/valley/art.json'))); }
if (!(sheet in SHEETS) || sheet === 'downtown') { console.error(`which sheet? ${Object.keys(SHEETS).filter((s) => s !== 'downtown').join(', ')}`); process.exit(1); }
let first = from ? STEPS.indexOf(from) : 0; if (first < 0) { console.error(`steps: ${STEPS.join(', ')}`); process.exit(1); }
// The joined map cuts the streets of `city` at the seam (join-east.ts): whatever began in the middle after that would work on streets with a strip missing.
if (sheet === 'city' && first > 0 && !((await Bun.file(join(ROOT, 'public/data/city/streets.json')).json()) as { nodes: { x: number; z: number }[] }).nodes.some((n) => n.x > 1200 && n.z > 345 && n.z < 435)) { console.log('the streets of `city` have been cut at the seam since: from the beginning'); first = 0; }
for (const step of STEPS.slice(first)) {
  const [name, ...more] = step.split(' '), t = performance.now(), r = Bun.spawnSync(['bun', name === 'signs' ? 'tools/signs/build.ts' : name === 'bare' ? 'tools/sheets/bare.ts' : name!.startsWith('valley/') ? `tools/${name}.ts` : name!.includes('/') ? name! : `tools/data/${name}.ts`, ...more], { cwd: ROOT, env: { ...process.env, SHEET: sheet }, stderr: 'pipe' }), said = `${r.stdout.toString()}\n${r.stderr.toString()}`.trim().split('\n');
  console.log(`${step}: ${((performance.now() - t) / 1000).toFixed(0)} s | ${said.filter((l) => !l.startsWith('Bun v')).at(-1)?.slice(0, 200) ?? ''}`); if (r.exitCode) { console.error(said.slice(-20).join('\n')); process.exit(1); }
}
const ok = Bun.spawnSync(['bun', 'tools/sheets/check.ts', '--data'], { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' }).exitCode; process.exit(ok ?? 1);
