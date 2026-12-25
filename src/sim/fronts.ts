/**
 * Shop fronts as the crowd sees them: where the door is, which way the street lies, and what goes on outside at each hour.
 * Kinds, opening hours and doors come from src/shared/shops.ts, so queues stand where the light is on.
 */
import type { BuildingsFile } from '../shared/city-types.ts';
import { BARS, busyness, frontOf, shopSeed, shopType, type ShopType } from '../shared/shops.ts';
import { layDoors, type Doors } from './doors.ts';

/** What happens on the pavement in front. */
export const SCENE = { Club: 1, Pub: 2, Cocktail: 3, /** pizza and burgers after midnight */ Late: 4, Dinner: 5, Theatre: 6, Window: 7, Cafe: 8 } as const;
const SCENES: Partial<Record<ShopType, number>> = {
  club: SCENE.Club, pub: SCENE.Pub, sportsbar: SCENE.Pub, cocktail: SCENE.Cocktail, pizza: SCENE.Late, burger: SCENE.Late, counter: SCENE.Late, theatre: SCENE.Theatre,
  bistro: SCENE.Dinner, italian: SCENE.Dinner, sushi: SCENE.Dinner, noodles: SCENE.Dinner, chinese: SCENE.Dinner, cafe: SCENE.Cafe, bakery: SCENE.Cafe, breakfast: SCENE.Cafe, tea: SCENE.Cafe, sweets: SCENE.Cafe,
  fashion: SCENE.Window, streetwear: SCENE.Window, shoes: SCENE.Window, jewelry: SCENE.Window, electronics: SCENE.Window, arcade: SCENE.Window, gifts: SCENE.Window, books: SCENE.Window, gallery: SCENE.Window, furniture: SCENE.Window, cosmetics: SCENE.Window,
};

export interface Fronts {
  n: number; scene: Uint8Array; seed: Uint32Array;
  /** Middle of the door. */ x: Float32Array; z: Float32Array; /** Towards the street, and along the front, to the right as seen from inside. */ nx: Float32Array; nz: Float32Array; tx: Float32Array; tz: Float32Array;
  /** How far the front reaches from the door, against and along t. */ back: Float32Array; ahead: Float32Array;
  /** How busy it is at each full hour, 24 per front; at most 1. */ busy: Float32Array;
  /** Where the shops of each name have their doors, and whether they are bars: whose a patio is says the nearest one of that name. */ named: Map<string, { x: number; z: number; bar: boolean }[]>;
  /** The doors of all shops, also of those where nothing happens outside. */ doors: Doors;
}

/** Before the curtain rises, and for a moment when everybody comes out again. */
const curtain = (h: number): number => (h === 19 ? 1 : h === 18 ? 0.25 : h === 22 ? 0.9 : h === 20 ? 0.12 : 0);

export function layFronts(b: BuildingsFile): Fronts {
  const l = b.shops.flatMap((s) => { const scene = SCENES[shopType(s)], q = b.buildings[s.b]; return scene && q && q.y0 < 1 ? [{ s, scene, f: frontOf(q, s) }] : []; }), n = l.length, a = () => new Float32Array(n);
  const o: Fronts = { n, scene: Uint8Array.from(l, (q) => q.scene), seed: Uint32Array.from(l, (q) => shopSeed(q.s)), x: a(), z: a(), nx: a(), nz: a(), tx: a(), tz: a(), back: a(), ahead: a(), busy: new Float32Array(n * 24), named: new Map(), doors: layDoors(b) };
  for (const s of b.shops) { const q = b.buildings[s.b]; if (!q) continue; const { x, z } = frontOf(q, s).door, one = { x, z, bar: BARS.has(shopType(s)) }, l = o.named.get(s.name); if (l) l.push(one); else o.named.set(s.name, [one]); }
  l.forEach(({ s, scene, f }, i) => {
    const u = (f.door.x - f.x) * f.tx + (f.door.z - f.z) * f.tz; o.x[i] = f.door.x; o.z[i] = f.door.z; o.nx[i] = f.nx; o.nz[i] = f.nz; o.tx[i] = f.tx; o.tz[i] = f.tz; o.back[i] = f.width / 2 + u; o.ahead[i] = f.width / 2 - u;
    for (let h = 0; h < 24; h++) o.busy[i * 24 + h] = scene === SCENE.Theatre ? curtain(h) : busyness(s, h);
  });
  return o;
}
/** Between two full hours. */
export const busyAt = (busy: Float32Array, i: number, hour: number): number => { const h = Math.floor(hour) % 24, a = busy[i * 24 + h]!; return a + (busy[i * 24 + ((h + 1) % 24)]! - a) * (hour - Math.floor(hour)); };
