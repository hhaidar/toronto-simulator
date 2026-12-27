/**
 * Glazed ground floors without shops: which hall or room lies behind which stretch of the wall, and where the doors are. Their records follow those of
 * the shops in the same buffer and have the same shape (front.wgsl); lobby.wgsl draws them.
 *  - A building with a hall of its own (tools/data/buildings-halls.ts), and any tower with a high ground floor, shows that hall along its whole front.
 *  - All others have one lobby, in the longest free stretch, then a room that goes with it, then windows like those upstairs. What it looks like follows
 *    from age and use: apartments, brick factories, small firms and empty shops in the low houses of the shopping streets, stairs between two shops.
 *  - The old department store shows one dressed window beside the other, churches show no lobby at all.
 */
import { FacadeStyle, type BuildingRec } from '../shared/city-types.ts';
import { rowPlaces, type RoomRow } from '../shared/room-row.ts';
import { HALLS, ROOM_ORDER, type RoomsFile } from '../shared/rooms.ts';
import { busyAt, shopRand, type ShopType } from '../shared/shops.ts';
import { SHOP_BYTES, SHOP_FLOOR, type PlacedShop } from './fronts.ts';
import { HALLS as GLASS, ROOM_PANES, type Hall } from '../models/landmarks/halls.ts';
import { DOWNTOWN } from '../shared/sheets.ts';

export interface Lobby { b: BuildingRec; /** number of the wall within its outline */ e: number; /** from where to where on that wall, metres */ u0: number; u1: number; /** a name out of ROOM_ORDER; null = windows */ room: string | null; /** middle of the doors, from u0; -1 = none */ door: number; seed: number; /** behind the glass of a landmark */ pane?: true; /** panes that belong to another hall, see `others` in halls.ts */ others?: Hall['others']; /** the lamps go out at this hour, see `Behind` */ until?: number }

/** Who comes to a room that is no shop: like the customers of which business, from when to when it is lit, and how many in the morning, at noon, in the afternoon, in the evening, late at night. */
interface Life { like: ShopType; open: number; close: number; busy: readonly [number, number, number, number, number]; /** instead of that: how full it is at which hour, straight in between */ curve?: readonly (readonly [number, number])[] }
const life = (like: ShopType, open: number, close: number, ...busy: [number, number, number, number, number]): Life => ({ like, open, close, busy }), OFFICE = life('bureau', 0, 24, 0.8, 0.62, 0.52, 0.14, 0.03), HOME = life('hotel', 0, 24, 0.5, 0.35, 0.45, 0.5, 0.15);
const LIFE: Record<string, Life> = {
  travertine: OFFICE, marble: OFFICE, granite: OFFICE, reception: OFFICE, bankhall: life('bureau', 7, 23, 0.45, 0.65, 0.55, 0.35, 0.05), greathall: life('hotel', 0, 24, 1, 0.8, 1, 0.7, 0.3), galleria: life('fashion', 6.5, 25, 0.5, 1, 0.85, 0.55, 0.05), market: life('market', 6.5, 19, 0.7, 1, 0.7, 0, 0),
  foyer: life('theatre', 9.5, 24, 0.05, 0.2, 0.2, 1, 0.3), campus: life('books', 6.5, 24, 0.7, 0.95, 0.9, 0.5, 0.08), hospital: life('clinic', 0, 24, 0.85, 0.9, 0.7, 0.4, 0.2), aquarium: life('sweets', 8.5, 23, 0.4, 0.95, 1, 0.6, 0), trophies: life('gifts', 9.5, 19, 0.2, 0.8, 0.9, 0.3, 0), brewery: life('pub', 10.5, 24, 0, 0.7, 0.7, 1, 0.5), tavern: life('pub', 11, 25, 0, 0.85, 0.6, 1, 0.45), videobar: life('cocktail', 19, 26, 0, 0, 0, 0.75, 1), concourse: life('fashion', 5.5, 25.5, 1, 0.9, 0.9, 0.5, 0.15),
  hotel: life('hotel', 0, 24, 0.8, 0.6, 0.7, 0.8, 0.4), grandhotel: life('hotel', 0, 24, 0.75, 0.65, 0.8, 1, 0.4), lobby: HOME, lobby_walnut: HOME, lobby_tile: HOME, loft: life('bureau', 6, 24, 0.75, 0.6, 0.6, 0.3, 0.04), stairway: life('hotel', 0, 24, 0.4, 0.25, 0.35, 0.45, 0.12), vacant: life('gallery', 7.5, 18.5, 0.6, 0.5, 0.6, 0, 0), bureau: life('bureau', 8, 19, 0.5, 0.7, 0.6, 0.1, 0), clinic: life('clinic', 8, 19, 0.6, 0.8, 0.7, 0.2, 0), theatre: life('theatre', 10, 24, 0.05, 0.2, 0.25, 1, 0.4), gallery: life('gallery', 9.5, 21, 0.3, 0.8, 0.9, 0.3, 0), bank: life('bank', 8, 20, 0.6, 1, 0.8, 0.1, 0), gym: life('gym', 5.5, 23.5, 1, 0.7, 0.7, 1, 0.2), restaurant: life('bistro', 7, 24, 0.6, 0.9, 0.4, 1, 0.4), bar: life('cocktail', 11, 26, 0, 0.4, 0.5, 1, 0.9),
};
// before the curtain rises everybody comes within an hour, and once more in the interval; at noon there are free concerts on the steps
LIFE.cityroom = { ...life('theatre', 9.5, 24, 0.05, 0.2, 0.2, 1, 0.3), curve: [[9.5, 0], [10, 0.12], [11.6, 0.15], [11.9, 0.75], [12.9, 0.75], [13.3, 0.15], [17.9, 0.12], [18.5, 0.6], [18.9, 1], [19.4, 1], [19.6, 0.15], [20.5, 0.12], [20.65, 1], [21, 1], [21.15, 0.12], [21.9, 0.12], [22.05, 1], [22.5, 0.6], [23, 0.05], [24, 0]] };
LIFE.cinema = { ...life('theatre', 10.5, 25.5, 0.05, 0.3, 0.5, 1, 0.4), curve: [[10.5, 0], [11, 0.2], [13, 0.4], [16, 0.55], [18, 0.85], [19, 1], [21.5, 0.9], [22.5, 0.6], [24, 0.25], [25.5, 0.05]] };
LIFE.storehall = LIFE.supermarket = life('grocery', 7, 23, 0.6, 0.85, 1, 0.8, 0.25); LIFE.pharmacy = life('pharmacy', 8, 22, 0.6, 0.9, 1, 0.6, 0.2);
export const lifeOf = (room: string): Life => LIFE[room] ?? OFFICE;
/** How many people are in there now, 0..1. */
export const lobbyBusy = (room: string, hour: number): number => { const l = lifeOf(room), h = hour + 24 < l.close ? hour + 24 : hour; if (h < l.open || h >= l.close) return 0; if (!l.curve) return busyAt(l.busy, hour); const i = l.curve.findIndex((q) => q[0] > h); if (i < 1) return i ? 0 : l.curve[0]![1]; const [a, p] = l.curve[i - 1]!, [b, q] = l.curve[i]!; return p + ((q - p) * (h - a)) / (b - a); };

/** Windows of a department store, with nobody in them. */
const DRESSED = ['cosmetics', 'boutique', 'jewelry', 'shoes', 'furniture', 'streetwear', 'gifts'];
for (const room of DRESSED) LIFE[room] = life('fashion', 7, 24, 0, 0, 0, 0, 0);
export const isHall = (room: string): boolean => (HALLS as readonly string[]).includes(room), S = FacadeStyle;
/** Stone and lamps of their time for high ground floors whose hall nobody wrote down; neighbours get different ones in tools/data/buildings-halls.ts. */
export const TALL: Partial<Record<number, string[]>> = { [S.GlassCurtain]: ['marble', 'travertine', 'marble', 'granite'], [S.SteelGridDark]: ['travertine'], [S.StoneGrid]: ['marble', 'granite', 'travertine'], [S.GraniteRed]: ['granite'], [S.GoldGlass]: ['granite'], [S.ConcreteSlab]: ['travertine', 'marble'], [S.LimestoneClassic]: ['marble', 'bankhall'], [S.ModernPodium]: ['marble', 'travertine'] };
/** Low houses on a shopping street of which nobody knows the shop: small firms, and some of them to let. */
const SMALL = ['reception', 'vacant', 'bureau', 'gallery', 'clinic', 'reception', 'bureau', 'gallery', 'vacant', 'bureau'];
/** What lies beside the lobby. */
const BESIDE: Record<string, (string | null)[]> = { hotel: ['restaurant', 'bar', 'gym'], lobby: ['gym', null, 'gym'], lobby_walnut: ['gym', null], lobby_tile: [null, 'gym'], loft: ['gallery', null, 'bureau'], gallery: ['gallery'], theatre: ['theatre', 'bar'], bank: ['bank', null] };

/** First corner of the wall a lobby stands in, and its direction, left to right from the street. */
export function wallOf(l: Lobby): { x: number; z: number; tx: number; tz: number } { const r = l.b.outer, j = ((l.e + 1) * 2) % r.length, x = r[l.e * 2]!, z = r[l.e * 2 + 1]!, dx = r[j]! - x, dz = r[j + 1]! - z, d = Math.hypot(dx, dz) || 1; return { x, z, tx: dx / d, tz: dz / d }; }
/** Height of its floor over the city's zero. */
export const floorOf = (l: Lobby): number => (l.pane ? l.b.y0 : SHOP_FLOOR);
/** Is the ground floor glazed where there is no shop? */
export const glazedGround = (b: BuildingRec): boolean => b.tier === 0 && b.y0 < 1 && b.groundH > 3.2 && b.style !== S.Blank && b.style !== S.BrickHouse && b.style !== S.Mechanical && b.hall !== 'church';
const brick = (b: BuildingRec): boolean => b.style === S.BrickVictorian || b.style === S.BrickWarehouse;
export function roomBehind(b: BuildingRec): string {
  const r = (salt: number) => shopRand(b.seed, salt), pick = (l: readonly string[], salt: number) => l[Math.floor(r(salt) * l.length)]!; if (b.hall) return b.hall; if (b.use === 2) return 'hotel'; if (b.use === 1) return pick(['lobby', 'lobby_walnut', 'lobby_tile'], 501);
  if (b.use === 3 && b.y1 < 16) return pick(SMALL, 506); if (b.use !== 4 && (b.style === S.BrickWarehouse || (b.style === S.BrickVictorian && b.y1 > 9))) return 'loft';
  const tall = b.groundH > 5.2 && b.y1 > 24 ? TALL[b.style] : undefined; return tall ? pick(tall, 502) : 'reception';
}

/** Widths of the closed rooms; halls are as wide as their building. */
const WIDTH: Record<string, number> = { lobby: 7.6, lobby_walnut: 7.8, lobby_tile: 7.8, loft: 7.6, vacant: 6.8, gallery: 7.2, bank: 7 }, BAY = 2.6;
/** The middle of the bay in the middle of a stretch: there the doors are. The same bays as in `lobbyFront` (lobby.wgsl). */
const middle = (w: number): number => { const n = Math.max(1, Math.round(w / BAY)); return ((Math.floor(n / 2) + 0.5) * w) / n; };
export function planLobbies(b: BuildingRec, shopsAt: (e: number) => readonly PlacedShop[] | undefined): Map<number, Lobby[]> {
  const out = new Map<number, Lobby[]>(), n = b.outer.length / 2, free: [e: number, u0: number, u1: number][] = [];
  for (const e of b.frontage) {
    const j = (e + 1) % n, L = Math.hypot(b.outer[j * 2]! - b.outer[e * 2]!, b.outer[j * 2 + 1]! - b.outer[e * 2 + 1]!); let u = 0;
    for (const { s } of [...(shopsAt(e) ?? [])].sort((a, c) => a.s.u0 - c.s.u0)) { if (s.u0 - u > 1.1) free.push([e, u, s.u0]); u = Math.max(u, s.u1); } if (L - u > 1.1) free.push([e, u, L]);
  }
  if (!free.length) return out;
  const main = roomBehind(b), dressed = DRESSED.includes(main), long = free.reduce((a, c) => (c[2] - c[1] > a[2] - a[1] ? c : a)), put = (e: number, u0: number, u1: number, room: string | null, door: number) => { const l = out.get(e), q: Lobby = { b, e, u0, u1, room, door, seed: Math.floor(shopRand(b.seed, 511 + e * 97 + Math.round(u0 * 8)) * 0xffffffff) >>> 0 }; if (l) l.push(q); else out.set(e, [q]); };
  for (const g of free) {
    const [e, u0, u1] = g, w = u1 - u0;
    if (isHall(main)) { put(e, u0, u1, main, w > 3 ? middle(w) : -1); continue; } // doors in the middle of every side
    if (dressed) { // the way in is in the middle of a long side; there three bays are doors
      const nb = Math.max(1, Math.round(w / BAY)), bay = w / nb, n = Math.max(1, Math.round(nb / 3)), from = Math.floor(shopRand(b.seed, 505 + e) * DRESSED.length);
      for (let i = 0; i < n; i++) { const p = Math.round((i * nb) / n), q = Math.round(((i + 1) * nb) / n), l = (q - p) * bay; put(e, u0 + p * bay, u0 + q * bay, DRESSED[(from + i * 3) % DRESSED.length]!, w > 20 && i === n >> 1 ? middle(l) : -1); } continue;
    }
    if (w < 3.6) { put(e, u0, u1, brick(b) ? 'stairway' : main, w > 1.7 ? middle(w) : -1); continue; } // the way up to the floors above, between two shops
    if (g !== long) { put(e, u0, u1, main === 'gallery' || main === 'theatre' ? main : null, -1); continue; }
    const size = WIDTH[main] ?? 7.4; if (w < size * 1.35) { put(e, u0, u1, main, middle(w)); continue; }
    // the lobby near the middle, on whole bays; its neighbour on the longer side, windows beyond
    const nb = Math.round(w / BAY), bay = w / nb, k = Math.max(2, Math.round(size / bay)), a = Math.round((nb - k) * (0.3 + 0.4 * shopRand(b.seed, 503))), x0 = u0 + a * bay, x1 = x0 + k * bay, more = BESIDE[main] ?? [null], next = more[Math.floor(shopRand(b.seed, 504) * more.length)]!, right = nb - k - a >= a;
    put(e, x0, x1, main, middle(k * bay));
    for (const [p, q, side] of [[u0, x0, !right], [x1, u1, right]] as const) { const l = q - p; if (l < 1) continue; const m = Math.min(l, 3 * bay); if (!side || !next || l < 2 * bay - 0.01) put(e, p, q, null, -1); else if (right) { put(e, p, p + m, next, -1); if (l - m > 1) put(e, p + m, q, null, -1); } else { put(e, q - m, q, next, -1); if (l - m > 1) put(e, p, q - m, null, -1); } }
  }
  for (const l of out.values()) l.sort((a, c) => a.u0 - c.u0); return out;
}

/** Rooms behind the glass of landmarks (`rooms` in src/models/landmarks/halls.ts): each on a wall of its own that nobody draws, for the records, the pictures with depth and the people. */
export const paneLobbies = (): Lobby[] => (DOWNTOWN ? ROOM_PANES : []).map(({ hall, of: [room, u0, u1, door, until] }, i) => {
  const h: Hall = GLASS[hall], trim = h.trim.map((v) => Math.round(v * 255)) as [number, number, number], seed = 7001 + i * 131;
  const b: BuildingRec = { outer: [...h.from, ...h.to], y0: h.floor, y1: h.ceil, floorH: h.ceil, groundH: h.ceil, bayW: 3, style: S.LimestoneClassic, wall: trim, glass: trim, trim, balcony: 0, roof: 0, use: 4, tier: 0, seed, frontage: [0] };
  return { b, e: 0, u0, u1, room, door: door === undefined ? -1 : door - u0, seed, pane: true, others: h.others, until };
});
/** People inside are drawn into one picture for all windows. Would somebody with their feet at (x, y, z) in this hall show through panes that belong to another one? */
export function strays(l: Lobby, x: number, y: number, z: number, eye: { x: number; y: number; z: number }): boolean {
  if (!l.others) return false; const [u0, u1, top] = l.others, w = wallOf(l), along = (px: number, pz: number): number => (px - w.x) * w.tx + (pz - w.z) * w.tz, before = (px: number, pz: number): number => (pz - w.z) * w.tx - (px - w.x) * w.tz;
  const D = before(eye.x, eye.z), t = D / (D - before(x, z)); if (D <= 0) return false; const e = along(eye.x, eye.z), u = e + (along(x, z) - e) * t, half = 0.45 * t; return u + half > u0 && u - half < u1 && eye.y + (y - eye.y) * t < top;
}

const MIRROR = 1 << 12, WINDOWS = 1 << 28, HOMES = 1 << 29, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Rooms that keep their lamps low. */ const DIM: ReadonlySet<string> = new Set(['tavern']);
/** The records of the lobbies. Fields that only shops use stay empty. */
export function lobbyRecords(list: readonly Lobby[], rooms: RoomsFile | null): ArrayBuffer {
  const out = new ArrayBuffer(list.length * SHOP_BYTES), f = new Float32Array(out), u = new Uint32Array(out), order = rooms?.order ?? ROOM_ORDER;
  list.forEach((l, i) => {
    const o = i * (SHOP_BYTES / 4), facts = l.room ? rooms?.rooms[l.room] : undefined, t = l.until ? { open: 6.5, close: l.until } : lifeOf(l.room ?? 'reception'), [r, g, c] = l.b.trim, metal = l.b.style <= S.SteelGridDark || l.b.style === S.ModernPodium;
    // a hall begins where its way in comes to lie behind the doors; closed rooms show their middle where the front is narrower
    const turned = l.room && facts?.mirror !== false && shopRand(l.b.seed, 521) < 0.5, wide = facts?.room[0] ?? 10, way = facts?.way === undefined ? undefined : turned ? wide - facts.way : facts.way, at = l.door < 0 || way === undefined ? shopRand(l.b.seed, 520 + l.e) : (way - l.u0 - l.door) / wide, part = l.room && isHall(l.room) ? at - Math.floor(at) : 0.5;
    f[o] = l.u0; f[o + 1] = l.u1; f[o + 2] = l.door; f[o + 3] = 1.9; u[o + 4] = (Math.max(0, order.indexOf(l.room ?? 'openplan')) | (turned ? MIRROR : 0) | (l.room ? 0 : WINDOWS) | (l.b.use === 1 || l.b.use === 2 ? HOMES : 0)) >>> 0; u[o + 5] = l.seed;
    u[o + 6] = Math.round(t.open * 8) | (Math.round(Math.min(t.close, 31) * 8) << 8) | ((l.room && DIM.has(l.room) ? 0 : Math.round(90 + 60 * shopRand(l.b.seed, 522))) << 16); u[o + 7] = 0; u[o + 8] = ((r & 255) | ((g & 255) << 8) | ((c & 255) << 16) | ((metal ? 24 : 34) << 24) | (metal ? 0x80000000 : 0)) >>> 0;
    u[o + 14] = (Math.round(clamp(part, 0, 1) * 255) << 24) >>> 0;
  });
  return out;
}
/** A place in the room → the places of its copies along the wall, from u0; row = the rooms side by side behind this front, if there are several (roomRow). The way back is in `lobbyRoom` (lobby.wgsl). */
export function lobbyPlaces(l: Lobby, size: readonly [number, number, number], open: boolean, part: number, mirror: boolean, x: number, row: RoomRow | null = null): number[] {
  if (row) return rowPlaces(row, size[0], mirror, x); const W = l.u1 - l.u0, rx = mirror ? size[0] - x : x; if (!open) return [W > size[0] ? (rx * W) / size[0] : rx - (size[0] - W) * part];
  const at: number[] = [], first = Math.floor(l.u0 / size[0] + part) - 1; for (let k = first; ; k++) { const u = (k + rx / size[0] - part) * size[0] - l.u0; if (u > W) return at; if (u > 0) at.push(u); }
}
