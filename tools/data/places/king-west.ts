/** King Street West, Entertainment District, CityPlace: what photographs of 2025 and 2026 show. Sources house by house in docs/credits/places-king-west.md. */
import type { District } from './types.ts';

export const KING_WEST: District = {
  name: 'King Street West, Entertainment District, CityPlace',
  known: [],
  gone: [['FMN Cafe', '506 adelaide st w', 'the licence list has Forget Me Not Cafe, same door, under its initials']],
  trades: [
    ['fastfood', 'counter', 'The Carbon Snack Bar'], // pictures of sandwiches and coffee to go in its windows, 11 September 2026
    ['bar', 'pub', 'Ruby Soho'],
  ],
  names: {},
  not: [],
  houses: [], // colours, roofs and cuts of the houses between Spadina Avenue and Bathurst Street: tools/data/king-west.ts
  fronts: [
    { was: 'For Lease', at: [-1754.2, -187.2], gone: true, why: 'north-east corner of King and Bathurst: a white shed over the station site and a yellow fence, photograph of 13 November 2026' },
  ],
  signs: [
    'Ruby Soho | bulb | black | #e2451f | L',
    'The Carbon Snack Bar | box | #b3261e | #ffffff | AN',
    'WVRST | neon | black | #ff2a26 | AE',
    'Chamberlains Pony Bar | gilt | black | #f0c878 | C',
  ],
};
