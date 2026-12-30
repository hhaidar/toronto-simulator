/**
 * bun tools/sheets/check.ts [--data]     does another sheet of the map stay free of what belongs to downtown? Without a page, a second or two; exits with 1 if not.
 * Many tables hold places written by hand in metres of downtown. On another sheet the same x and z are somewhere else, so each of them goes through downtown( ) or DOWNTOWN (src/shared/sheets.ts). Five looks:
 *  1. in the source: every table of places at the top of a file is guarded, or its file is listed in FREE with the reason. A guard that gets lost in a merge, and a new table without one, are both found here.
 *  2. in the program: the tables that can be loaded are full on downtown and empty on the other sheet.
 *  3. rules that compare a coordinate with so many metres ("paths are busy where z > 620"): they were written for one map and hold on no other, so the same line asks for the sheet or for southing( ) (src/shared/southing.ts), or the file is listed in RULES.
 *  4. materials are known by their names all over the program: no two places define one name with two looks, or one landmark wears the stone of another.
 *  5. with --data: nothing in the baked files of the sheets stands on the very spot, to the centimetre, of an entry of one of these tables.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SHEETS } from '../../src/shared/sheets.ts';

const ROOT = resolve(import.meta.dir, '../..'), wrong: string[] = [];
/** Files whose tables need no guard. A folder ends in a slash. */
const FREE: Record<string, string> = {
  'src/shared/lookout.ts': 'the Chester Hill Lookout, asked for only by files of the Don Valley sheet', 'src/shared/riverdale-park.ts': 'the pool, the rinks and the courts of Riverdale Park East, asked for only there too',
  'src/models/landmarks/': 'reached through LANDMARKS, GROUNDS, BEDS, SCREEN_PANELS and OWN_SIGNS, which are guarded (look 2)',
  'src/models/fair/': 'the fair only stands where fairStands() says so, sim/fairdays.ts, and that asks for DOWNTOWN', 'src/world/fair.ts': 'as above', 'src/app/places.ts': 'the places name their sheet', 'src/shared/encounter-places.ts': 'the places name their sheet',
  'src/shared/joints.ts': 'every way over names its two sheets', 'src/shared/spans.ts': 'bridges of the Don Valley, asked for behind VALLEY', 'src/shared/sheets.ts': 'the sheets themselves, each in metres of its own',
  'src/app/tower.ts': 'only with the landmark of the tower', 'src/app/skyguests.ts': 'as above', 'src/shared/cn-deck.ts': 'as above', 'src/shared/meridian.ts': 'in the frame of its landmark', 'src/shared/rail-heights.ts': 'the heights of the railway through downtown, only read for its beds (shared/rail.ts)', 'tools/data/rail-heights.ts': 'a step for downtown only', 'tools/data/land.ts': 'a step for downtown only; the joined map takes its land from tools/sheets/join-land.ts', 'tools/data/canoe-banks.ts': 'a step for downtown only', 'src/shared/canoe-ground.ts': 'through RELIEFS in land.ts', 'src/shared/fort-ground.ts': 'as above', 'src/shared/cow-gates.ts': 'through LANDMARKS and PLACES in sim/walk.ts',
  'src/shared/land.ts': 'through RELIEFS, a DOWNTOWN table', 'src/world/bentway.ts': 'nobody there on other sheets (LINES)', 'src/shared/bentway-ground.ts': 'whoever lays, plants or fills it asks for DOWNTOWN (LINES)', 'src/shared/eateries.ts': 'through EATERIES, OWN_FRONTS and OWN_HOUSES, which are guarded (look 2)', 'src/drive/cabins/openings.ts': 'measures of vehicles', 'src/drive/cabins/works-fit.ts': 'as above', 'tools/data/bentway.ts': 'a step for downtown only', 'src/shared/tower-plans.ts': 'through SHAPES of buildings-shapes.ts', 'src/shared/slips.ts': 'DECK is for its landmark; HEADS is guarded', 'src/world/roof-plans.ts': 'through ROOF_BARS', 'src/world/shirtless.ts': 'QUAY, only asked downtown (LINES)',
  'src/sim/platforms.ts': 'only with the rails of the station, sim/tracks.ts', 'src/sim/greathall.ts': 'in the frame of the station, which is infinitely far away elsewhere (LINES)', 'src/sim/rail-lines.ts': 'lines are found by name in ways.json', 'src/render/water/flights.ts': 'only made downtown, works.ts', 'src/shared/around.ts': 'one entry for every sheet', 'src/render/water/courses.ts': 'courses() is empty elsewhere', 'src/render/water/works.ts': 'only built downtown (LINES)', 'src/render/water/landmaps.ts': 'the frame of the two maps of the lake', 'src/sim/dev/': 'a made-up town for tests',
  'tools/data/streets-tracks.ts': 'by number of the way on the map', 'tools/data/streets-graph.ts': 'by number of the signal', 'tools/data/train-walls.ts': 'by number of the house', 'tools/data/supports.ts': 'a hut outside every other sheet', 'tools/data/streets-rail.ts': 'inside if (DOWNTOWN)', 'tools/data/streets-ground.ts': 'below the expressway only', 'tools/data/harbour.ts': 'in the lake', 'tools/data/buildings-shapes.ts': 'through SHAPES', 'tools/data/buildings-skyline.ts': 'through SKYLINE', 'tools/data/shops-known.ts': 'through businesses() in shops-real.ts', 'tools/data/places/': 'through DISTRICTS', 'tools/data/patios.ts': 'by name of the street', 'tools/data/metro.ts': 'plans of the stations downtown, run for downtown only',
  ...Object.fromEntries('gould-street loblaws-trees stackt-room adelaide adelaide-blocks adelaide-street chinatown cityplace-trees duncan-street exhibition exhibition-buildings kensington king-street king-west market queen-street queen-west tracks-check traffic quay-things'.split(' ').map((n) => [`tools/data/${n}.ts`, 'a step for downtown only, no part of the baking of a sheet'])),
};
/** What must be guarded, whatever it looks like: `file name`. */
const GUARDED = `
src/app/tour.ts SHOTS|src/audio/spots.ts TOWERS|src/audio/town.ts GARDINER UNION|src/models/landmarks/beds.ts BEDS TAKEN|src/models/landmarks/grounds.ts GROUNDS EAVES|src/models/landmarks/index.ts SCREEN_PANELS OWN_SIGNS LANDMARKS|src/models/props/rising-plan.ts RISING
src/shared/land.ts RELIEFS|src/shared/rail.ts STOPS|src/shared/roof-bars.ts ROOF_BARS|src/app/roof-lift.ts WAYS|src/shared/landmark-tables.ts tables|src/shared/slips.ts HEADS|src/world/goth.ts HOME|src/sim/bays.ts GRAND|src/sim/posts.ts SIGHTS|src/sim/spare.ts PARKS BUSKERS|src/sim/walk.ts PLACES|src/world/covers.ts KNOWN POOLS|src/world/cycletrack.ts ENGINES|src/world/planting.ts RAISED MEADOWS WILD|src/world/rooftops.ts PADS|src/world/screens.ts SITES|src/world/underpass.ts STREETS
tools/data/buildings-known.ts SPOTS|tools/data/buildings-pleat.ts TOWERS|tools/data/buildings-repair.ts WALLED FIXES|tools/data/buildings-shapes.ts SHAPES|tools/data/buildings-skyline.ts SKYLINE|tools/data/buildings-towers.ts TOWERS|tools/data/extras/curb.ts BANNERS lively bagged|tools/data/extras/places.ts BUSKERS FESTOONS|tools/data/extras/poles.ts STREETS LANES
tools/data/fences.ts OWN|tools/data/flags.ts ROOFS|tools/data/gone.ts GONE|tools/data/places/all.ts DISTRICTS|tools/data/streets-ground.ts LAWNS|tools/data/streets-sites.ts STORES|tools/data/transit.ts RAIL|tools/data/yards.ts RUBBLE FURNISHED|tools/signs/plan.ts SPOTS|tools/signs/road-names.ts QUARTERS`.trim().split(/[|\n]/).map((l) => l.split(' '));
/** Guarded inside the code: this must stand in the file. */
const LINES: [string, string, number?][] = [
  // the shaders: DOWNTOWN stands in the chunk `common`
  ['src/render/common.ts', 'const DOWNTOWN: bool = ${DOWNTOWN}'], ['src/render/chunks.ts', "registerChunk('common', COMMON)"], ['src/render/fx/index.ts', '${COMMON}'], ['src/render/wgsl/road.wgsl', '{ return DOWNTOWN && p.x', 2], ['src/render/wgsl/road.wgsl', 'if (!DOWNTOWN || p.y < 700.0'], ['src/render/wgsl/sunshadow.wgsl', 'DOWNTOWN && all(abs(p'], ['src/render/wgsl/soot.wgsl', 'if (!DOWNTOWN) { return 1.0; }'], ['src/render/wgsl/common.wgsl', 'if (!DOWNTOWN) { return vec2f(1.0, 0.0); }'], ['src/render/wgsl/ground.wgsl', 'if (!DOWNTOWN || (k != K_BALLAST'], ['src/world/grime-places.ts', 'DOWNTOWN && x > -330'],
  ['src/sim/greathall.ts', 'if (!DOWNTOWN) return Infinity;'], ['src/sim/purpose.ts', 'DOWNTOWN && x < -250'], ['src/sim/walk.ts', 'DOWNTOWN && r[3]'], ['src/world/ground.ts', 'if (!DOWNTOWN || z < -1460) return [h < 0.5'], ['src/render/water/index.ts', 'if (DOWNTOWN && !(VALLEY && x > EAST_X)) return false;'], ['src/render/water/land.ts', 'if (DOWNTOWN) { this.boats = '], ['src/shared/stands.ts', 'DOWNTOWN && ((x > -1000'],
  ['tools/data/streets-place.ts', '(DOWNTOWN && z > 700)'], ['tools/data/extras/places.ts', 'square = DOWNTOWN && x > -92'], ['tools/data/buildings-style.ts', 'if (NORTHERN && (!DOWNTOWN || z < -1460)) return zoneNorth('],
  ['src/world/bentway.ts', 'if (!DOWNTOWN || cam.y < 0) return n;'], ['src/world/ground.ts', 'if (DOWNTOWN) bentway();'], ['src/world/planting.ts', 'if (DOWNTOWN) { for (const p of [...ROW1'], ['src/workers/extras.ts', 'if (DOWNTOWN) for (const [id, x, y, z, yaw] of WINTER)'], ['src/sim/posts.ts', 'if (DOWNTOWN) for (const [x, z, yaw, bench] of PERCHES)'],
  ['src/world/shirtless.ts', 'DOWNTOWN && lakeside('], ['src/render/water/works.ts', 'this.flights = DOWNTOWN ? new Flights('], ['src/render/water/works.ts', 'if (DOWNTOWN) landmarks('], ['tools/data/ways.ts', 'DOWNTOWN && z > 100'], ['tools/data/harbour.ts', 'DOWNTOWN ? bySurvey() : byMap()'], ['src/render/water/works.ts', 'if (DOWNTOWN) add(', 2],
  ['src/render/water/courses.ts', '(all ??= !DOWNTOWN ? []'], ['src/world/lobbies.ts', '(DOWNTOWN ? ROOM_PANES : [])'], ['src/world/lawntrees.ts', 'downtown(STATION_TREES)', 2], ['src/models/landmarks/tower-tops.ts', "if (!DOWNTOWN && SHEET.id !== 'valley') return tower;"], ['src/sim/posts.ts', 'if (DOWNTOWN) Below.places('], ['src/sim/tracks.ts', 'if (!DOWNTOWN ||'],
  ['tools/data/buildings.ts', 'if (DOWNTOWN) drawnByHand('], ['tools/data/shops-real.ts', '[...downtown(KNOWN)'], ['tools/data/shops-real.ts', 'if (!DOWNTOWN) return false;'], ['tools/data/shops-real.ts', "DOWNTOWN ? CHINESE.split('; ') : []"], ['tools/data/streets-place.ts', 'if (DOWNTOWN) { beach('], ['tools/data/streets-place.ts', '(DOWNTOWN ? [[', 3], ['tools/data/streets-place.ts', 'downtown([{ outer: FURNISHED }])'], ['tools/data/streets-rail.ts', 'if (DOWNTOWN) for (const l of LONGER)'], ['tools/data/extras/walls.ts', 'if (!DOWNTOWN) return 0.22'], ['tools/data/extras/walls.ts', "laneName.get('Rush Lane') ?? []"], ['tools/signs/client.ts', '${SIGN_PAGES}'], ['tools/signs/build.ts', '${SIGN_PAGES}', 2],
  ['tools/data/shops-merge.ts', 'listFor(', 2], ['tools/data/bikeshare.ts', 'listFor('], ['tools/data/roadsigns.ts', 'listFor('], ['tools/signs/build.ts', 'listFor('], ['tools/signs/client.ts', '!opt.only && DOWNTOWN'],
];
/** Tables that can be loaded: what they hold on another sheet, if not nothing. */
/** Entries there on the sheet queenspark, 0 if nothing is said, -1: some of its own. */
const LOADED: [string, string, number?][] = [
  ['src/shared/eateries.ts', 'EATERIES'], ['src/shared/eateries.ts', 'OWN_FRONTS'], ['src/shared/eateries.ts', 'OWN_HOUSES'],
  ['src/models/landmarks/index.ts', 'OWN_SIGNS'], ['src/models/landmarks/index.ts', 'SCREEN_PANELS'], ['src/models/landmarks/index.ts', 'LANDMARKS', -1], ['src/models/landmarks/grounds.ts', 'GROUNDS'], ['src/models/landmarks/grounds.ts', 'EAVES'], ['src/models/props/rising-plan.ts', 'RISING'], ['src/shared/land.ts', 'RELIEFS'], ['src/shared/rail.ts', 'STOPS'], ['src/shared/roof-bars.ts', 'ROOF_BARS'], ['src/world/covers.ts', 'POOLS'],
  ['tools/data/buildings-known.ts', 'SPOTS'], ['tools/data/buildings-repair.ts', 'FIXES'], ['tools/data/buildings-skyline.ts', 'SKYLINE'], ['tools/data/buildings-towers.ts', 'TOWERS'], ['tools/data/gone.ts', 'GONE', 1], ['tools/data/places/all.ts', 'DISTRICTS'], ['tools/data/extras/poles.ts', 'LANES'],
];

if (process.argv[2] === '--sizes') { const list = await Promise.all(LOADED.map(async ([f, n]) => ((await import(join(ROOT, f))) as Record<string, { length: number }>)[n]!.length)); console.log(JSON.stringify([list, [...new Set(((await import(join(ROOT, 'src/core/materials.ts'))) as { CLASHES: string[] }).CLASHES)]])); process.exit(0); }

/** Without comments and patterns, as long as before. */
const bare = (s: string): string => s.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, q: string | undefined) => (q ? m : m.replace(/[^\n]/g, ' '))).replace(/([=(,:?]\s*)(\/(?![/*])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/)(?=[gimsuy]*\s*[.,;)])/g, (_, a: string, q: string) => a + ' '.repeat(q.length));
/** From the bracket at i to just behind the one that closes it. */
const end = (s: string, i: number): number => { let d = 0; for (let q = ''; i < s.length; i++) { const c = s[i]!; if (q) { if (c === '\\') i++; else if (c === q) q = ''; } else if (c === '"' || c === "'" || c === '`') q = c; else if ('[({'.includes(c)) d++; else if ('])}'.includes(c) && --d === 0) return i + 1; } return i; };
const PAIR = /\[\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\s*[,\]]|\bx: (-?\d+(?:\.\d+)?), (?:y: -?[\d.]+, )?z: (-?\d+(?:\.\d+)?)/g;
/** Two numbers that may be a place in the town, and no colour, share or size. */
const spot = (a: number, b: number): boolean => Math.abs(a) >= 5 && Math.abs(b) >= 5 && Math.max(Math.abs(a), Math.abs(b)) >= 256 && Math.abs(a) < 4200 && Math.abs(b) < 2200 && (a < 0 || b < 0 || a % 1 !== 0 || b % 1 !== 0);
interface Table { file: string; name: string; guarded: boolean; spots: [number, number][] }
function tables(file: string): Table[] {
  const s = bare(readFileSync(join(ROOT, file), 'utf8')), out: Table[] = [];
  for (const m of s.matchAll(/^(?:export )?const /gm)) { // several may follow one const, with commas
    let i = m.index + m[0].length; for (;;) {
      const n = /^\s*([A-Za-z_]\w*)/.exec(s.slice(i, i + 200)); if (!n) break; let k = i + n[0].length, d = 0; for (; k < s.length; k++) { const c = s[k]!; if ('[({<'.includes(c)) d++; else if ('])}>'.includes(c) && s[k - 1] !== '=') d--; else if (c === '=' && d <= 0 && s[k + 1] !== '>') break; else if (c === ';') break; } if (s[k] !== '=') break;
      const from = k + 1; for (k = from; k < s.length && s[k] !== ';' && s[k] !== ','; ) k = '[({"\'`'.includes(s[k]!) ? ('"\'`'.includes(s[k]!) ? quote(s, k) : end(s, k)) : k + 1;
      const text = s.slice(from, k), spots = [...text.matchAll(PAIR)].map((q): [number, number] => [Number(q[1] ?? q[3]), Number(q[2] ?? q[4])]).filter(([a, b]) => spot(a, b)); out.push({ file, name: n[1]!, guarded: /\b(downtown|onSheet|northern)\b\s*[<(]|\bDOWNTOWN\b|\bSHEET\b/.test(text.slice(0, 70)), spots }); if (s[k] !== ',') break; i = k + 1;
    }
  }
  return out;
}
function quote(s: string, i: number): number { const q = s[i]!; for (i++; i < s.length && s[i] !== q; i++) if (s[i] === '\\') i++; return i + 1; }
const files = (dir: string): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));

const all = [...files('src'), ...files('tools/data'), ...files('tools/signs')].flatMap(tables), free = (f: string): boolean => f in FREE || Object.keys(FREE).some((k) => k.endsWith('/') && f.startsWith(k)); let n = 0;
for (const [file, ...names] of GUARDED) for (const name of names) { n++; const t = all.find((q) => q.file === file && q.name === name) ?? local(file!, name); if (!t) wrong.push(`${file}: there is no ${name} any more; take it off the list in tools/sheets/check.ts, or put it back`); else if (!t.guarded) wrong.push(`${file}: ${name} is not guarded, every sheet reads it: downtown( )`); }
/** A table inside a function. */
function local(file: string, name: string): Table | undefined { const s = bare(readFileSync(join(ROOT, file!), 'utf8')), m = new RegExp(`\\b${name}\\b[^=\\n]*= ([^\\n]{0,70})`).exec(s); return m ? { file, name, guarded: /\b(downtown|DOWNTOWN)\b/.test(m[1]!), spots: [] } : undefined; }
for (const [file, line, times = 1] of LINES) { const s = readFileSync(join(ROOT, file), 'utf8'), c = s.split(line).length - 1; if (c < times) wrong.push(`${file}: "${line}" stands there ${c} times instead of ${times}`); }
for (const t of all) if (t.spots.length && !t.guarded && !free(t.file) && !GUARDED.some(([f, ...l]) => f === t.file && l.includes(t.name))) wrong.push(`${t.file}: ${t.name} looks like a table of places (${t.spots.slice(0, 2).map((q) => q.join(', ')).join(' · ')}) without a guard: downtown( ), or its file into FREE with the reason`);

/** How many lines of a file compare a coordinate with a number of metres without asking for the sheet, and why they may. */
const RULES: Record<string, [lines: number, why: string]> = {
  'src/shared/masts.ts': [1, 'the poles along the parkway, asked for in metres of the valley'], 'src/shared/rail-bends.ts': [1, 'the railway through downtown, behind LAND_FINE'], 'src/shared/the-pint.ts': [1, 'in its own yard'], 'src/sim/demand.ts': [2, 'streets by name'], 'src/sim/rail-lines.ts': [1, 'the line through Union Station, by name'],
  'src/render/water/survey.ts': [1, 'counted from the northern edge of the lake\'s own picture'], 'src/sim/walk.ts': [8, 'streets by name'], 'src/ui/labels.ts': [1, 'pixels of the screen'],
};
const rules = new Map<string, number[]>(); for (const f of files('src')) { if (free(f) || f.includes('/dev/') || /^src\/models\//.test(f) || f === 'src/sim/fairdays.ts') continue; bare(readFileSync(join(ROOT, f), 'utf8')).split('\n').forEach((l, i) => { if (/(?<![\w.*] ?)(?:\w+\.)?[mcp]?[xz][01]?\s*[<>]=?\s*(?!127\b)-?\d{3,}(?!\s*\*)/.test(l.replace(/[xz] ?\* ?[xz] [<>]=? ?\d+/g, '')) && !/\b(DOWNTOWN|VALLEY|southing|NORTHERN|onSheet|inValley)\b/.test(l)) { const q = rules.get(f); if (q) q.push(i + 1); else rules.set(f, [i + 1]); } }); }
for (const [f, l] of rules) if (l.length !== (RULES[f]?.[0] ?? 0)) wrong.push(`${f}: lines ${l.join(', ')} compare a place with a number of metres, on every sheet: ask for the sheet or for southing( ), or add the file to RULES with the reason`);

/** Materials written down with a name and a look: one look for one name. */
const looks = new Map<string, [file: string, look: string]>(); for (const f of files('src')) for (const m of bare(readFileSync(join(ROOT, f), 'utf8')).matchAll(/defineMaterial\('([^']+)', (\{(?:[^{}]|\{[^{}]*\})*\})/g)) { const look = m[2]!.replace(/\s+/g, ' '), was = looks.get(m[1]!); if (was && was[1] !== look) wrong.push(`${f}: the material ${m[1]} looks different in ${was[0]}, and the later one wins for both: give it a name of its own`); looks.set(m[1]!, [f, look]); }

/** Shaders: a place in metres of downtown, in a function that does not ask for DOWNTOWN. Not these: */
const CALM: Record<string, string> = { stationSurf: 'only for stationSquare', groundSurf: 'paving 6, which ground.ts gives downtown only', bentwaySurf: 'as above, paving 7 to 11' };
const shaders = (dir: string): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? shaders(`${dir}/${e.name}`) : e.name.endsWith('.wgsl') && !dir.endsWith('/dev') ? [`${dir}/${e.name}`] : []));
let looked = 0; for (const f of shaders('src')) for (const fn of bare(readFileSync(join(ROOT, f), 'utf8')).split(/^(?=fn )/m)) { looked++; const m = /\bp\.[xy] ?[<>]=? ?-?\d{3,}|(?:p|xz|ro\)?) - vec[23]f\(-?\d{2,}[\d.]*, ?-?\d{2,}|\(vec3f\(-?\d{2,}[\d.]*, [\d.]+, -?\d{3,}[\d.]*\) - ro\)/.exec(fn); if (m && !/\bDOWNTOWN\b/.test(fn) && !((/^fn (\w+)/.exec(fn)?.[1] ?? '') in CALM)) wrong.push(`${f}: ${/^fn (\w+)/.exec(fn)?.[1] ?? 'the beginning'} knows a place (${m[0]}) and does not ask for DOWNTOWN`); }

const sizes = (sheet: string): number[] => { const r = Bun.spawnSync(['bun', import.meta.path, '--sizes'], { env: { ...process.env, SHEET: sheet }, stderr: 'pipe' }); if (r.exitCode) { wrong.push(`the tables do not load for ${sheet || 'downtown'}: ${r.stderr.toString().split('\n').find((l) => /rror/.test(l)) ?? ''}`); return []; } const [list, clash] = JSON.parse(r.stdout.toString()) as [number[], string[]]; for (const c of clash) if (!wrong.some((w) => w.includes(`the material ${c} `))) wrong.push(`the material ${c} is defined twice with two looks on ${sheet || 'downtown'}, and the later one wins for both`); return list; };
const here = sizes(''), there = sizes('queenspark'), both = sizes('city'); LOADED.forEach(([f, name, want = 0], i) => { if (here.length && !here[i]) wrong.push(`${f}: ${name} is empty downtown`); if (both.length && both[i]! < here[i]!) wrong.push(`${f}: ${name} holds ${both[i]} entries on the joined map, fewer than the ${here[i]} of downtown`); if (there.length && (want < 0 ? !there[i] : there[i] !== want)) wrong.push(`${f}: ${name} holds ${there[i]} entries on the sheet queenspark instead of ${want < 0 ? 'some' : want}`); });

/** Files about another sheet than downtown: what they name may well stand in its data. */
const ABOUT: Record<string, RegExp> = { queenspark: /^src\/models\/landmarks\/(uoft|campus|rom|queens-park|legislature)[-.]/ };

if (process.argv.includes('--data')) {
  const key = (x: number, z: number): string => `${x.toFixed(2)},${z.toFixed(2)}`, own = new Map<string, string>(); for (const t of all) for (const [x, z] of t.spots) if (x % 1 && z % 1) own.set(key(x, z), `${t.file} ${t.name}`);
  for (const sheet of Object.values(SHEETS)) if (sheet.folder && !['city', 'north'].includes(sheet.id)) /* (those two are measured like downtown) */ for (const f of existsSync(join(ROOT, 'public/data', sheet.folder)) ? readdirSync(join(ROOT, 'public/data', sheet.folder)) : []) {
    if (!f.endsWith('.json') || f === 'parks.json') continue; const hit = new Map<string, number>(), look = (v: unknown): void => { if (Array.isArray(v)) { for (let i = 0; i + 1 < v.length; i++) if (typeof v[i] === 'number' && typeof v[i + 1] === 'number') { const o = own.get(key(v[i] as number, v[i + 1] as number)); if (o) hit.set(o, (hit.get(o) ?? 0) + 1); } v.forEach((q) => { if (typeof q === 'object') look(q); }); } else if (v && typeof v === 'object') { const q = v as Record<string, unknown>; if (typeof q.x === 'number' && typeof q.z === 'number') { const o = own.get(key(q.x, q.z)); if (o) hit.set(o, (hit.get(o) ?? 0) + 1); } Object.values(q).forEach(look); } };
    look(JSON.parse(readFileSync(join(ROOT, 'public/data', sheet.folder, f), 'utf8'))); for (const [o, c] of hit) if (c > 1 && !ABOUT[sheet.id]?.test(o)) wrong.push(`${sheet.folder}${f}: ${c} spots are those of ${o}`);
  }
}
if (process.argv.includes('--free')) for (const t of all) if (!t.guarded && free(t.file) && !t.file.startsWith('src/models/')) for (const s of Object.values(SHEETS)) { // to look over the reasons in FREE: what of it lies inside another sheet
  const l = s.folder ? t.spots.filter(([x, z]) => x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) : []; if (l.length) console.log(`free  ${s.id}: ${t.file} ${t.name} has ${l.length} there, like ${l.slice(0, 3).map((q) => q.join(', ')).join(' · ')}`);
}
/** Doors, blinds, lit windows and the rooms behind them are drawn by lot from the running number of a wall (numbers.ts): one house of downtown with a wall more or less, and all after it look different on the joined map. */
const listed = async (f: string): Promise<{ osm?: string; outer: number[]; holes?: number[][] }[]> => ((await Bun.file(join(ROOT, 'public/data', f)).json()) as { buildings: { outer: number[] }[] }).buildings;
if (existsSync(join(ROOT, 'public/data/city/buildings.json'))) {
  const [own, joined] = await Promise.all([listed('buildings.json'), listed('city/buildings.json')]), walls = (b: { outer: number[]; holes?: number[][] } | undefined): number => (b ? b.outer.length / 2 + (b.holes ?? []).reduce((s, h) => s + h.length / 2, 0) : 0), at = own.findIndex((b, i) => walls(b) !== walls(joined[i]));
  if (at >= 0) wrong.push(`city/buildings.json: house ${at} (${joined[at]?.osm}) has ${walls(joined[at])} walls, downtown there are ${walls(own[at])}: the ${own.length - at - 1} houses after it get other doors, blinds and lights`);
}
for (const w of wrong) console.log(`WRONG ${w}`); console.log(`${n} tables guarded by name, ${LINES.length} lines, ${all.filter((t) => t.spots.length).length} tables of places in all, ${looks.size} materials, ${looked} functions of shaders${wrong.length ? `; ${wrong.length} things are wrong` : ': all well'}`); process.exit(wrong.length ? 1 : 0);
