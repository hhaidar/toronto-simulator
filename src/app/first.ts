/**
 * What the city is built from, before anything else is on the line: all workers and all numbers they work with. The page only fetches it; whoever needs a file finds it in the browser's cache
 * or waits for the same one. In a finished build index.html asks for these files even before main.js has been read, which takes most of a second (tools/build.ts).
 */
import { askInTurn } from '../shared/ask.ts';
import { at, halvesOf, packedOf } from '../shared/at.ts';
import { fetchBundle, nearly } from '../shared/bundle.ts';
import { HALVES, unseen } from '../shared/halves.ts';
import { hold, peopleCame } from '../shared/line.ts';
import { DOWNTOWN, SHEET, SHEETS } from '../shared/sheets.ts';
import { VALLEY } from '../shared/valley.ts';
import { LAND_PATH } from '../shared/rise.ts';
import { SIGHT } from '../world/greens.ts';
import { hasPlants, plantFile, PLANTED, READY, readyAt } from '../world/ready.ts';
import { squaresAround } from '../world/plant-squares.ts';
import { ALL_YARDS } from '../world/yards.ts';

/** Path, and what follows it in the address. '/ready/<folder>/<file>': what tools/build.ts has made of the city for everybody (world/ready.ts). */
type Entry = readonly [path: string, more?: string]; const plain = (l: readonly string[]): Entry[] => l.map((f) => [f] as const);
/** How the workers of a computer are called, see app/jobs.ts. */ const COMPUTER = '?device=computer'; const workers = (...l: string[]): Entry[] => l.map((n) => [`/workers/${n}.js`, COMPUTER] as const);
/** The painted walls of Kensington Market. */ const MARKET = DOWNTOWN ? ['/data/murals.json', '/data/market-art.json'] : [];
/** Everything that grows wild in the Don Valley: needed only at the end, but large enough to be waited for if it is asked for last. */ const WILD = VALLEY ? ['/data/woods.bin'] : [];
/** Asked for by the page itself, beside main.js. The list of the rooms is small, but the programs for the graphics chip cannot be compiled without it, and that takes longest of all. Nothing large may be here: it would share the line with main.js, and until that is here nothing begins. */
export const EARLY = ['/textures/rooms/rooms.json'] as const;
/**
 * Lists, one after the other: the plan of the streets and houses, which the start screen draws and phones ask for as well as soon as main.js is here; what is so small that it makes no difference, such as the
 * picture on the start screen; then the map, in the order in which the city is put together: of one that lies ready first what everything stands on, then what stands on it with the lanes and footpaths, and last, after the people,
 * what surrounds it. `ready`: a city that only has to be opened needs neither the workers that build one nor what only they read.
 */
export const firstFiles = (ready: boolean, yards: readonly string[] = ALL_YARDS, /** The whole city has a plan of its own, which the start screen shows first of all (ui/around.ts). */ whole = SHEET.id === 'toronto', /** The visitor sees the map of the city first, with its lawns and squares. */ map = true): [plan: Entry[], small: Entry[], ...map: Entry[][]] => [
  plain([ready ? '/ready/streets/base.bin' : '/data/streets.json', '/data/buildings.json', ...(ready ? [LAND_PATH] : [])]), plain([...(whole ? ['/data/around.json'] : []), '/textures/rooms/rooms.json', '/textures/manifest.json', '/assets/people/people.json', '/assets/people/wear.json', '/data/parks.json', '/data/art.json', ...MARKET, '/assets/places/cityhall.avif']),
  ...(ready ? [
    [...workers('raise', 'open', 'build', 'gardens'), ...plain(['/workers/extras.js', '/workers/nature.js', '/workers/land.js', '/data/metro.json', '/data/horizon.json', '/data/parking.json', ...SHEETS.toronto.parts.map((p) => `/ready/${p.of}/base.bin`)])],
    plain(['/ready/fleet/base.bin', '/ready/signs/base.bin', '/data/extras.json', '/data/homes.json', '/data/fences.json', '/data/patios.json', ...(map ? ['/ready/streets/areas.bin'] : []), '/data/harbour.json', '/data/ways.json', '/data/town.bin', '/data/harbour.png', '/ready/ways/ways.bin']),
    plain(['/ready/city/far.bin']),
  ] : [[...workers('site', 'build', 'gardens'), ...plain(['/workers/extras.js', '/workers/land.js', '/workers/nature.js', '/data/homes.json', '/data/parking.json', '/data/horizon.json', LAND_PATH, '/data/metro.json', ...yards, ...['extras', 'signs', 'roadsigns', 'patios', 'fences', 'harbour', 'ways'].map((n) => `/data/${n}.json`), '/data/town.bin', '/data/harbour.png', ...WILD])]]),
];
/** So many of the map are on their way at a time: fewer leave the line idle while a question travels, more are all late together. */ const ABREAST = 6;
/** Bytes: when no more of a list is still to come, the next one is asked for. */ const NEXT = 6e5; /** Nobody waits longer than this for the people to come, ms. */ const LONG = 12_000;
/**
 * Not on phones: they would hold all of it twice for a moment. Most hosts share the line among all that is asked for, whatever its order, and three large files beside the map would make it late by
 * seconds. So it comes a few files at a time, and one list after the other; whoever asks for something himself waits for his turn (shared/line.ts). The next list is asked for when little of the last is still to come: then the line never falls idle while the question travels.
 * After the lanes come the few pictures that clothes are cut from, then the people, asked for by their workers, then what surrounds the city, and last the small copies of all other pictures: the city is put together
 * without them, and they are only waited for when it is done. `x`, `z`: where the visitor will stand; `map`: they look at the map before.
 */
export function fetchFirst({ x, z }: { x: number; z: number }, map = true): void {
  const urls = (list: readonly Entry[]): string[] => list.flatMap(([p, more = '']) => (p.startsWith('/ready/') ? [new URL(readyAt(p), document.baseURI).href] : halvesOf(p).map(([q, folder]) => (packedOf(q, folder) ?? at(q, folder)).split('#')[0] + more)));
  const [plan, small, base, city = [], around = []] = firstFiles(READY, ALL_YARDS, SHEET.id === 'toronto', map).map(urls) as [string[], string[], string[], string[]?, string[]?], far = HALVES.at(-1)!;
  if (READY && far.part && !unseen(far, { x, y: 0, z })) around.push(...urls(plain([`/ready/${far.part.of}/far.bin`, ...WILD]))); if (PLANTED) around.push(...squaresAround(x, z, SIGHT).filter(hasPlants).map((k) => new URL(plantFile(k), document.baseURI).href));
  /** Asks for these, `most` at a time, `after` something else. Settles when next to nothing of them is still to come. */
  const list = (l: string[], most: number, after: Promise<unknown> = Promise.resolve()): Promise<void> => new Promise((ok) => { const rest = new Map(l.map((u) => [u, Infinity])), look = (): void => { let n = 0; for (const b of rest.values()) n += b; if (n <= NEXT) ok(); }; void after.then(() => { look(); return askInTurn(l, most, (u, n) => { rest.set(u, n); look(); }); }).then(() => ok()); });
  const sooner = list([...plan, ...small], 99), stands = list(base, READY ? 99 : ABREAST, sooner), rest = list(city, ABREAST, stands); fetchBundle('plain', rest); const clothes = nearly(['plain'], NEXT), people = Promise.race([peopleCame, clothes.then(() => new Promise((ok) => setTimeout(ok, LONG)))]), last = list(around, ABREAST, people);
  fetchBundle('small', last); hold({ plan: sooner, stands, map: rest, clothes, people, around: last });
}
