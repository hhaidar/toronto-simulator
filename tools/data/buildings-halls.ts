/**
 * What is behind the glass of the ground floor where there is no shop. Most buildings show a plain lobby (or a hotel's, by their use), high ground
 * floors of towers one of the stone halls (src/world/lobbies.ts); the ones people know show what is really there, as far as we have a room like it.
 * Keys are names or OpenStreetMap ids of buildings.json, values are rooms out of ROOM_ORDER (src/shared/rooms.ts), or 'church': stone, stained
 * glass and a portal instead of a lobby. Landmarks with a model of their own keep their rooms in src/models/landmarks/halls.ts.
 */
import { FacadeStyle, type BuildingRec } from '../../src/shared/city-types.ts';
import { ROOM_ORDER } from '../../src/shared/rooms.ts';
import { glazedGround, isHall, roomBehind, TALL } from '../../src/world/lobbies.ts';

const HALL: Record<string, string> = {};
const put = (hall: string, ...of: string[]) => { for (const k of of) HALL[k] = hall; };
// warm Roman travertine and black leather: Mies van der Rohe's TD Centre (w141693951 = 222 Bay), and Pei's banking hall next door
put('travertine', 'Toronto Dominion Bank Tower', 'TD North Tower', 'TD South Tower', 'TD West Tower', 'w141693951', 'TD Banking Pavilion', 'Commerce Court West', 'RBC Centre', 'Bremner Tower', 'Oxford Tower', 'Richmond Adelaide Centre', 'Munich Re Centre', 'Yonge-Richmond Centre');
// white marble and bright ceilings
put('marble', 'First Canadian Place', 'Bay Adelaide Centre West Tower', 'Bay Adelaide Centre East Tower', 'Scotiabank Tower at Bay Adelaide Centre', 'Bay Wellington Tower', 'TD Canada Trust Tower', 'CIBC Square (81 Bay)', 'CIBC Square (141 Bay)', 'TD Terrace', 'TELUS Harbour', 'EY Tower', 'PwC Tower', '16 York', 'Sun Life Financial', 'The Well', 'Ontario Court of Justice Toronto', 'Waterfront Innovation Centre');
// red and dark granite of the eighties
put('granite', 'Scotia Plaza', 'Royal Bank Plaza', 'w27767625', 'w27767624', 'Commerce Court East', 'Commerce Court South', 'Simpson Tower', '95 Wellington Street West', '220 Bay St', 'Exchange Tower', 'Citigroup Place', 'Metro Hall', 'Toronto Courthouse', 'Canadian Broadcasting Centre', 'Simcoe Place');
// gilded coffers, bronze and marble of the years before 1935: banks, the insurance company with its beacon, the customs house
put('bankhall', 'Commerce Court North', 'Bank of Nova Scotia Building', 'Dominion Public Building', 'Canada Life', 'Royal Bank Building', 'Canadian Pacific Building', 'Traders Bank', 'Bank of Toronto', 'Sterling Tower', '1 King West', 'Ontario Heritage Centre');
// painted beams, square columns and chandeliers: the two grand hotels of the railway age
put('grandhotel', 'Fairmont Royal York Hotel', 'The Omni King Edward Hotel');
// arcades of white steel and glass with shops on two floors: Calatrava's between Bay and Yonge, the Eaton Centre, the Atrium
put('galleria', 'CF Toronto Eaton Centre', 'Brookfield Place', 'The Tenor', 'Atrium');
// the department store of 1895: closed since 2025, its windows on Queen, Yonge and Richmond are still dressed
put('cosmetics', 'Simpson’s Department Store');
put('market', 'St. Lawrence Market South', 'North St. Lawrence Market');
put('foyer', 'Four Seasons Centre for the Performing Arts', 'Meridian Hall', 'Roy Thomson Hall');
put('theatre', 'Princess of Wales Theatre', 'Royal Alexandra Theatre', 'Ed Mirvish Theatre', 'Massey Hall', 'TIFF Lightbox', 'St. Lawrence Centre for the Arts');
put('campus', 'Sheldon & Tracy Levy Student Learning Centre', 'TMU Library', 'TMU Podium', 'Daphne Cockwell Health Sciences Complex', 'International Living/Learning Centre', 'Sally Horsfall Eaton Centre for Studies in Community Health', 'Centre for Urban Innovation', 'George Vari Engineering and Computing Centre', 'Rogers Communications Centre', 'Ted Rogers School of Management', 'Health Sciences Building', 'George Brown College St. James Campus', 'Limberlost Place', 'OCAD University', 'Rehabilitation Sciences Building', 'Inclusive Design Institute');
put('hospital', 'Mount Sinai Hospital', 'Sick Kids Hospital - Peter Gilgan Centre for Research and Learning', 'Hospital for Sick Children Patient Support Centre', 'Li Ka Shing Knowledge Institute', 'The Michener Institute', 'Sherbourne Health Centre', 'University of Toronto - Faculty of Dentistry');
put('trophies', 'Hockey Hall of Fame'); put('brewery', 'John Street Roundhouse', 'Amsterdam Brewhouse');
put('concourse', 'Metro Toronto Convention Centre - North Building', 'Metro Toronto Convention Centre - South Building', "Queen's Quay Terminal", 'Skywalk', 'Southcore Financial Centre');
put('gallery', 'Art Gallery of Ontario', 'Harbourfront Centre Main Building', 'The Image Centre', 'The Power Plant', '401 Richmond');
// 151 Front Street West, seven storeys full of computers since the telegraph moved out: a small way in, and windows
put('reception', 'w43804185');
const CHURCH = /\b(church|cathedral|basilica|synagogue)\b/i;

export function giveHalls(list: BuildingRec[], log: (s: string) => void = () => {}): void {
  let n = 0; const used = new Set<string>();
  for (const b of list) {
    if (b.y0 > 1) continue; const k = b.osm && HALL[b.osm] ? b.osm : b.name && HALL[b.name] ? b.name : ''; if (k) { b.hall = HALL[k]!; used.add(k); n++; }
    else if (b.use === 4 && b.style === FacadeStyle.LimestoneClassic && b.name && CHURCH.test(b.name)) { b.hall = 'church'; n++; } else delete b.hall;
  }
  const lost = Object.keys(HALL).filter((k) => !used.has(k)), odd = [...new Set(Object.values(HALL))].filter((h) => !ROOM_ORDER.includes(h));
  log(`halls: ${n} buildings${lost.length ? `; not found: ${lost.join(', ')}` : ''}${odd.length ? `; unknown rooms: ${odd.join(', ')}` : ''}`);
}

/** As far as one sees, from one pavement, that two buildings have the same hall. */
const SIGHT = 90;
/**
 * High ground floors whose hall nobody wrote down get one by chance (roomBehind), and by chance the same white marble stood on both sides of Front Street. Where a neighbour within
 * sight has the same hall, this one takes another that suits its walls, the one that repeats least. The halls written down above stay as they are.
 */
export function spreadHalls(list: BuildingRec[], log: (s: string) => void = () => {}): void {
  interface House { parts: BuildingRec[]; at: number[]; room: string; choice: readonly string[] | null; /** metres of glass to the street */ glass: number }
  const houses = new Map<string, House>();
  list.forEach((b, i) => {
    if (!glazedGround(b) || !b.frontage.length) return; const room = roomBehind(b); if (!isHall(room)) return; const key = b.osm ?? `#${i}`, n = b.outer.length / 2; let h = houses.get(key); if (!h) houses.set(key, (h = { parts: [], at: [], room, choice: null, glass: 0 })); h.parts.push(b); let glass = 0;
    for (const e of b.frontage) { const j = (e + 1) % n, x = b.outer[e * 2]!, z = b.outer[e * 2 + 1]!, dx = b.outer[j * 2]! - x, dz = b.outer[j * 2 + 1]! - z, l = Math.hypot(dx, dz), m = Math.max(1, Math.round(l / 8)); glass += l; for (let k = 0; k < m; k++) h.at.push(x + (dx * (k + 0.5)) / m, z + (dz * (k + 0.5)) / m); }
    if (!b.hall && glass > h.glass) { h.choice = [...new Set(TALL[b.style])]; h.glass = glass; } if (b.hall) { h.choice = null; h.glass = Infinity; h.room = b.hall; }
  });
  const all = [...houses.values()], near = all.map((a, i) => all.flatMap((b, j) => { if (i === j) return []; let d = SIGHT; for (let p = 0; p < a.at.length; p += 2) for (let q = 0; q < b.at.length; q += 2) d = Math.min(d, Math.hypot(a.at[p]! - b.at[q]!, a.at[p + 1]! - b.at[q + 1]!)); return d < SIGHT ? [[b, 1 - d / SIGHT] as const] : []; })), twins = () => all.reduce((n, a, i) => n + near[i]!.filter(([b]) => b.room === a.room).length, 0) / 2, before = twins();
  const free = all.map((h, i) => ({ h, i })).filter((q) => (q.h.choice?.length ?? 0) > 1).sort((a, b) => b.h.glass - a.h.glass || a.i - b.i), same = (i: number, room: string) => near[i]!.reduce((n, [b, w]) => n + (b.room === room ? w : 0), 0); let changed = new Set<House>();
  for (let pass = 0, busy = true; busy && pass < 12; pass++) { busy = false; for (const { h, i } of free) { const now = same(i, h.room); let best = h.room, least = now - 0.02; for (const r of h.choice!) { const s = same(i, r); if (s < least) { least = s; best = r; } } if (best !== h.room) { h.room = best; changed.add(h); busy = true; } } }
  changed = new Set([...changed].filter((h) => h.parts.some((b) => roomBehind(b) !== h.room))); for (const h of changed) for (const b of h.parts) b.hall = h.room;
  log(`halls next to the same hall: ${before} pairs of buildings before, ${twins()} now; ${changed.size} of ${free.length} buildings changed`);
}
