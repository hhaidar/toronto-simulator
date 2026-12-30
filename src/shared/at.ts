import { ask } from './ask.ts';
import { FILES } from './files.ts';
import { ART_PAGE, type Joined, LAND_FINE, LAND_NOW, SHEET, SHEETS, type Sheet, WHOLE } from './sheets.ts';

/** Where the app's files are: next to the page. So dist/ works in any folder of a server. */
let page = typeof document === 'undefined' ? '' : document.baseURI;
/** All of these are baked for one sheet of the map, only the catalogue of paintings is not, where the paintings are the same. Sheets other than downtown have a folder of their own. */
const BAKED = ART_PAGE === 'art' ? /^\/data\/(?!art\.)([a-z]+(?:-\d+)?\.(?:json|png|bin))$/ : /^\/data\/([a-z]+(?:-\d+)?\.(?:json|png|bin))$/;
/** Most files of a map that is put together from others come in two halves (joined.ts). Of these there is one, that of the first part or of the second: the other has nothing of the kind. */
const FIRST = /^\/data\/(metro|murals|market-art|yards(-\d+)?)\./, SECOND = /^\/data\/(woods|meadow)\./;
/** Nothing in these lies near the seam: they were not cut (tools/sheets/join-east.ts), and are the same as on the valley's own map. */
const UNCUT = /^\/data\/(rise|metro|parks|patios|footholds|woods|meadow)\./;
/** Of these either part has its own. */ const EITHER = /^\/data\/(streets|buildings|homes|parking|fences|patios|extras|roadsigns|signs|parks|thicket|footholds)\./;
/** All that is fetched for one file of the map: path, and folder if it is not that of the sheet. Two where a map is put together from others; the heights of the city and of the valley go by different names. */
export const halvesOf = (path: string, s: Sheet = SHEET): (readonly [path: string, folder?: string])[] => (!s.parts ? [[path]] : path === '/data/land.json' ? [[path, SHEETS.city.folder], ['/data/rise.json', SHEETS.valley.folder]] : EITHER.test(path) ? s.parts.map((p) => [path, p.folder] as const) : [[path]]);
const folderOf = (path: string, s: Sheet): string => (s.parts && FIRST.test(path) ? s.parts[0]!.folder : s.parts && SECOND.test(path) ? s.parts[1]!.folder : s.folder);
export const dataPath = (path: string, s: Sheet = SHEET, folder = folderOf(path, s)): string => { const f = folder === SHEETS.toronto.parts[1]!.folder && UNCUT.test(path) ? SHEETS.valley.folder : folder; return f ? path.replace(BAKED, `/data/${f}$1`) : path; };
/** What a file is called in a finished build: a new content has a new name, so a browser may keep what it has for good. */
export const marked = (path: string, mark: string): string => `f/${path.replace(/(\.\w+)$/, `.${mark}$1`)}`;
/** Full address of a file of the app, as in at('/data/streets.json'): first the folder of the sheet, then the mark. Workers learn from theirs which sheet and which land is meant, before anything in them is worked out; it stands behind a #, so that a browser takes the same file for every sheet. */
export const at = (path: string, folder?: string): string => { const p = dataPath(path, SHEET, folder).replace(/^\//, ''), mark = FILES[p]; return new URL((mark ? marked(p, mark) : p) + (!path.startsWith('/workers/') ? '' : SHEET.id !== 'downtown' ? `#sheet=${SHEET.id}${WHOLE ? `&of=${WHOLE.id}` : ''}` : LAND_FINE !== (LAND_NOW === 'fine') ? `#land=${LAND_FINE ? 'fine' : 'old'}` : ''), page).href; };
/** Whether there is such a file; while developing nobody knows, and the answer is yes. */ export const holds = (path: string): boolean => { const p = path.replace(/^\//, ''); return p in FILES || !Object.keys(FILES).length; };
/** The same worker for one part of this map (`parts` in sheets.ts): it builds that by itself, in the metres of the part. */
export const partAt = (path: string, p: Joined): string => at(path).replace(/#.*$/, '') + `#sheet=${p.of}&of=${SHEET.id}`;
/** A worker has no page of its own and is told by whoever starts it. */
export const pageIs = (address: string): void => { page = address; };
/** Path of the small copy of a picture, which stands in until there is time for the large one (render/late.ts). Null when there is none, as while developing. */
export const smallOf = (path: string): string | null => (FILES[`small${path}`] ? `/small${path}` : null);
/** How large a picture is: whoever makes a texture of it does not have to wait until it is here. Null while developing. */
export function sizeOf(path: string): [w: number, h: number] | null { const f = path.replace(/^\//, ''), q = FILES.sizes?.split(',').map((l) => l.split(' ')).find(([p]) => f.startsWith(p!)); return q ? (q[1]!.split('x').map(Number) as [number, number]) : null; }
/** Address of the small copy of a large file of the map (shared/columns.ts). Null when there is none, as while developing. */
export function packedOf(path: string, folder?: string): string | null { const name = `packed${dataPath(path, SHEET, folder).replace(/json$/, 'bin')}`, m = FILES[name]; return m ? new URL(marked(name, m), page).href : null; }
/** Has the browser fetch the map of another sheet for later: whoever goes on into it with a new page finds it in the cache. Only in a finished build, where a name stands for one content. */
export function fetchAhead(folder: string): void {
  const own = new RegExp(`^(packed/)?data/${folder}[a-z]+\\.(json|png|bin)$`); for (const [name, mark] of Object.entries(FILES)) if (own.test(name) && (name.startsWith('packed/') || !FILES[`packed/${name.replace(/json$/, 'bin')}`])) void fetch(new URL(marked(name, mark), page).href, { priority: 'low' } as RequestInit).then((r) => r.blob()).catch(() => {});
}
let lost = (): void => {};
/** Addresses of the pieces that a large picture was cut into (tools/lib/small.ts), row by row; null for a piece of a single colour, which has no file. Null when the picture is not cut, as while developing. */
export function cutOf(path: string): (string | null)[] | null {
  const name = `cut${path}`, m = FILES[name]; if (!m) return null; const own = marked(name, m.slice(0, 8)).replace(/\.\w+$/, ''), has = (k: number): boolean => ((parseInt(m[8 + (k >> 2)]!, 16) >> (k & 3)) & 1) === 1;
  return Array.from({ length: (m.length - 8) * 4 }, (_, k) => (has(k) ? new URL(`${own}/${k}.webp`, page).href : null));
}
/** What to do when a file is gone that belongs to this version. */
export const onLost = (f: () => void): void => { lost = f; };
export const missing = (): void => lost();
/** Fetches a file of the app, for whatever comes long after the first picture: by then a new version may have been published, and the files of the old one are gone. */
export const fetchFile = async (path: string, folder?: string): Promise<Response> => { const r = await ask(at(path, folder)); if (r.status === 404) lost(); return r; };
