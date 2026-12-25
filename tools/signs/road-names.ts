/** How the City writes a street on its signs, what the upper panel says in which quarter, and how wide the blade is. No canvas here: the map tools use it too. */
import { downtown } from '../../src/shared/sheets.ts';

const TYPES: Record<string, string> = { Street: 'St', Avenue: 'Ave', Road: 'Rd', Boulevard: 'Blvd', Crescent: 'Cres', Lane: 'Lane', Place: 'Pl', Square: 'Sq', Court: 'Crt', Drive: 'Dr', Terrace: 'Terr', Circle: 'Crcl', Gardens: 'Gdns', Gate: 'Gate', Way: 'Way', Walk: 'Walk', Trail: 'Trl', Mews: 'Mews', Parkway: 'Pkwy' }, DIR: Record<string, string> = { West: 'W', East: 'E', North: 'N', South: 'S' };
/** "Queen Street West" → Queen, St, W. The type stays part of the name where it is not one: "The Esplanade", "Queens Quay West". */
export function splitStreet(name: string): { main: string; type: string; dir: string } {
  const w = name.split(' '); let dir = '', type = ''; if (w.length > 2 && DIR[w.at(-1)!]) dir = DIR[w.pop()!]!; if (w.length > 1 && TYPES[w.at(-1)!] && w.at(-2) !== 'The') type = TYPES[w.pop()!]!; return { main: w.join(' '), type, dir };
}
/** The same street without east and west. */
export const baseName = (name: string): string => name.replace(/ (West|East|North|South)$/, '');

const NARROW = /[iljtfrI.'’,1 ]/g, WIDE = /[mwMWQ]/g;
/** Rough width of a line in units of its capital height. */
const ems = (t: string): number => t.length * 0.86 - (t.match(NARROW)?.length ?? 0) * 0.4 + (t.match(WIDE)?.length ?? 0) * 0.38;
/** The blades come in three lengths; long names are set narrower before they get a longer one. */
export function bladeWidth(name: string): number { const { main, type, dir } = splitStreet(name), cap = 0.121, w = (ems(main) + (type ? ems(type) * 0.72 + 0.42 : 0) + (dir ? ems(dir) + 0.42 : 0)) * cap * 0.8 + 0.12; return w < 0.95 ? 0.91 : w < 1.14 ? 1.07 : 1.22; }

// ---- quarters ------------------------------------------------------------------------------------------------------------------------
type Box = [x0: number, z0: number, x1: number, z1: number];
interface Quarter { /** what the panel is called in road-art.ts */ id: string; box: Box; /** only on these streets */ on?: RegExp; /** share of the older signs with the acorn, 0…1 */ acorn?: number }
/** The first that fits counts. The boxes follow the business improvement areas and the names of quarters that Toronto puts on its signs. */
const QUARTERS: Quarter[] = downtown<Quarter>([
  { id: 'chinatown', box: [-1290, -1420, -1010, -590], on: /^Spadina|^Dundas|^Baldwin|^St\. Andrew|^D'Arcy|^Sullivan|^Grange|^Huron|^Cecil|^Nassau|^Willison|^Phoebe/ }, { id: 'chinatown', box: [-1290, -1060, -760, -980] }, { id: 'chinatown', box: [-1050, -1420, -930, -770], on: /^Huron|^Cecil|^Baldwin|^D'Arcy|^Grange|^Sullivan|^Beverley|^Dundas/ },
  { id: 'kensington', box: [-1460, -1420, -1130, -960], acorn: 0.4 }, { id: 'queenwest', box: [-1460, -620, -345, -480] }, { id: 'baldwin', box: [-800, -1300, -540, -1200], acorn: 0.7 },
  { id: 'yonge', box: [90, -1420, 480, -470] }, { id: 'garden', box: [480, -1420, 1200, -600], acorn: 0.3 },
  { id: 'fashion', box: [-1460, -480, -1140, -60], acorn: 0.6 }, { id: 'wellington', box: [-1460, -60, -1140, 60] }, { id: 'entertainment', box: [-1140, -480, -330, 230], acorn: 0.18 },
  { id: 'financial', box: [-330, -480, 345, 240] }, { id: 'oldtown', box: [345, -480, 1200, 330], acorn: 0.55 }, { id: 'cityplace', box: [-1460, 60, -700, 640] }, { id: 'waterfront', box: [-1460, 560, 1200, 1200] },
]);
export function quarterAt(x: number, z: number, street: string): { id: string; acorn: number } {
  for (const q of QUARTERS) if (x > q.box[0] && z > q.box[1] && x < q.box[2] && z < q.box[3] && (!q.on || q.on.test(street))) return { id: q.id, acorn: q.acorn ?? 0 };
  return { id: 'toronto', acorn: 0.35 };
}

/** Chinese names that the City itself writes on the signs of Chinatown. Streets that are not listed only get the name of the quarter: nothing is made up here. */
export const CHINESE: Record<string, string> = { 'Spadina Avenue': '士巴丹拿道', 'Dundas Street West': '登打士西街', 'Huron Street': '曉倫街', 'Beverley Street': '比華利街', 'Baldwin Street': '寶雲街', 'Cecil Street': '施素街', 'Sullivan Street': '蘇利雲街', 'Grange Road': '固連治路' };
