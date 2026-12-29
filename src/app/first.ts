/**
 * What the city is built from, before anything else is on the line: all workers and all numbers they work with. The page only fetches it; whoever needs a file finds it in the browser's cache
 * or waits for the same one. In a finished build index.html asks for these files even before main.js has been read, which takes most of a second (tools/build.ts).
 */
import { askInTurn } from '../shared/ask.ts';
import { at, halvesOf, packedOf } from '../shared/at.ts';
import { fetchBundles, nearly } from '../shared/bundle.ts';
import { HALVES, unseen } from '../shared/halves.ts';
import { hold } from '../shared/line.ts';
import { DOWNTOWN, SHEET } from '../shared/sheets.ts';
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
 * Three lists, one after the other: the plan of the streets and houses, which the start screen draws and phones ask for as well as soon as main.js is here; what is so small that it makes no difference, such as the
 * picture on the start screen; then the map, in the order in which the city is put together. `ready`: a city that only has to be opened needs neither the workers that build one nor what only they read.
 */
export const firstFiles = (ready: boolean, yards: readonly string[] = ALL_YARDS, /** The whole city has a plan of its own, which the start screen shows first of all (ui/around.ts). */ whole = SHEET.id === 'toronto', /** The visitor sees the map of the city first, with its lawns and squares. */ map = true): [plan: Entry[], small: Entry[], map: Entry[]] => [
  plain([ready ? '/ready/streets/base.bin' : '/data/streets.json', '/data/buildings.json']), plain([...(ready && map ? ['/ready/streets/areas.bin'] : []), ...(whole ? ['/data/around.json'] : []), '/textures/rooms/rooms.json', '/textures/manifest.json', '/assets/people/people.json', '/assets/people/wear.json', '/data/parks.json', '/data/art.json', ...MARKET, '/assets/places/cityhall.avif']),
  ready ? [...workers('raise', 'open', 'build', 'gardens'), ...plain(['/workers/extras.js', '/workers/nature.js', '/workers/land.js', '/ready/fleet/base.bin', '/ready/city/base.bin', '/ready/valley/base.bin', LAND_PATH, '/data/metro.json', '/data/homes.json', '/data/fences.json', '/data/patios.json', '/data/parking.json', '/data/extras.json', '/data/horizon.json',
    '/ready/signs/base.bin', '/ready/ways/ways.bin', '/data/harbour.json', '/data/ways.json', '/data/harbour.png', '/data/town.bin', '/ready/city/far.bin'])]
    : [...workers('site', 'build', 'gardens'), ...plain(['/workers/extras.js', '/workers/land.js', '/workers/nature.js', '/data/homes.json', '/data/parking.json', '/data/horizon.json', LAND_PATH, '/data/metro.json', ...yards, ...['extras', 'signs', 'roadsigns', 'patios', 'fences', 'harbour', 'ways'].map((n) => `/data/${n}.json`), '/data/town.bin', '/data/harbour.png', ...WILD])],
];
/** The rest of what the first picture needs: the small copies of the pictures and the few that have none. Without them the page cannot go on building. */ const PICTURES = ['small', 'plain'] as const;
/** So many of the map are on their way at a time: fewer leave the line idle while a question travels, more are all late together. */ const ABREAST = 6;
/**
 * Not on phones: they would hold all of it twice for a moment. Most hosts share the line among all that is asked for, whatever its order, and three large files beside the map would make it late by
 * seconds. So the map comes a few files at a time, and the pictures are asked for when four of them are missing: that much is on its way while the question travels, and the line never falls idle. People are the
 * largest part and come last, asked for by their worker while there is still a moment's worth of pictures to come. `x`, `z`: where the visitor will stand; `map`: they look at the map before.
 */
export function fetchFirst({ x, z }: { x: number; z: number }, map = true): void {
  const urls = (list: readonly Entry[]): string[] => list.flatMap(([p, more = '']) => (p.startsWith('/ready/') ? [new URL(readyAt(p), document.baseURI).href] : halvesOf(p).map(([q, folder]) => (packedOf(q, folder) ?? at(q, folder)).split('#')[0] + more)));
  const [plan, small, city] = firstFiles(READY, ALL_YARDS, SHEET.id === 'toronto', map).map(urls) as [string[], string[], string[]], far = HALVES.at(-1)!; if (READY && far.part && !unseen(far, { x, y: 0, z })) city.push(...urls(plain([`/ready/${far.part.of}/far.bin`, ...WILD]))); if (PLANTED) city.push(...squaresAround(x, z, SIGHT).filter(hasPlants).map((k) => new URL(plantFile(k), document.baseURI).href));
  let missing = plan.length + small.length + city.length, soon!: () => void; const almost = new Promise<void>((ok) => { soon = ok; }), one = (): void => { if (--missing <= 4) soon(); };
  const sooner = askInTurn([...plan, ...small], 99, one), rest = sooner.then(() => askInTurn(city, ABREAST, one)); fetchBundles(PICTURES, almost); hold(sooner, rest, nearly(PICTURES, 1.5e6));
}
