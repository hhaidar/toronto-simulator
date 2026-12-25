/** Registry of rooms. Each entry builds a finished Room from the layer metadata. */
import type { LayerMeta } from './layers.ts';
import type { Room } from './scene.ts';
import * as S from './shops.ts';
import * as O from './offices.ts';
import * as H from './homes.ts';
import { showroom } from './showroom.ts';
import { ROOMS as FOOD } from './rooms/food.ts';
import { ROOMS as DINNER } from './rooms/dinner.ts';
import { ROOMS as NIGHT } from './rooms/night.ts';
import { ROOMS as RETAIL } from './rooms/retail.ts';
import { ROOMS as DAILY } from './rooms/daily.ts';
import { ROOMS as PLACES } from './rooms/places.ts';
import { ROOMS as VENUES } from './rooms/venues.ts';
import { ROOMS as PUBS } from './rooms/pubs.ts';
import { ROOMS as VIDEO } from './rooms/videobar.ts';
import { ROOMS as ENTRIES } from './rooms/entries.ts';
import { ROOMS as STAGES } from './rooms/stages.ts';
import { ROOMS as STORES } from './rooms/supermarket.ts';

export type Maker = (meta: Record<string, LayerMeta>) => Room;
export const ROOMS: Record<string, Maker> = {
  cafe: S.cafe, restaurant: S.restaurant, boutique: S.boutique, grocery: S.grocery, pharmacy: S.pharmacy, bank: S.bank, electronics: S.electronics, bar: S.bar,
  openplan: O.openplan, meeting: O.meeting, corner: O.corner, lobby: O.reception, reception: O.reception, living: H.living, bedroom: H.bedroom, kitchen: H.kitchen, study: H.study,
  chairs: (m) => showroom(m, 'chairs'), lamps: (m) => showroom(m, 'lamps'), plants: (m) => showroom(m, 'plants'), clothes: (m) => showroom(m, 'clothes'), small: (m) => showroom(m, 'small'), desk: (m) => showroom(m, 'desk'), soft: (m) => showroom(m, 'soft'),
  ...FOOD, ...DINNER, ...NIGHT, ...RETAIL, ...DAILY, ...PLACES, ...VENUES, ...PUBS, ...VIDEO, ...ENTRIES, ...STAGES, ...STORES,
};
