/**
 * The icon set. One 32-unit grid, one 2-unit line with round ends, one cloud reused in every sky so the weather reads as a family.
 */
import type { WeatherKind } from '../shared/env.ts';
import type { MoveMode } from './api.ts';

const n = (v: number) => String(Math.round(v * 100) / 100);
const wrap = (body: string) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const path = (d: string) => `<path d="${d}"/>`;

/** Radial strokes from r0 to r1 around a centre. */
function rays(cx: number, cy: number, r0: number, r1: number, from: number, step: number, count: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = ((from + i * step) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    d += `M${n(cx + c * r0)} ${n(cy + s * r0)}L${n(cx + c * r1)} ${n(cy + s * r1)}`;
  }
  return d;
}
/** Six-armed crystal; `barb` > 0 adds a chevron to every arm. */
function flake(cx: number, cy: number, r: number, barb = 0): string {
  let d = '';
  for (let i = 0; i < 3; i++) {
    const a = ((i * 60 + 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    d += `M${n(cx - c * r)} ${n(cy - s * r)}L${n(cx + c * r)} ${n(cy + s * r)}`;
  }
  if (barb) for (let i = 0; i < 6; i++) {
    const a = ((i * 60 + 90) * Math.PI) / 180, at = r - barb * 1.25, x = cx + Math.cos(a) * at, y = cy + Math.sin(a) * at;
    const p = a + Math.PI / 3.3, q = a - Math.PI / 3.3;
    d += `M${n(x + Math.cos(p) * barb)} ${n(y + Math.sin(p) * barb)}L${n(x)} ${n(y)}L${n(x + Math.cos(q) * barb)} ${n(y + Math.sin(q) * barb)}`;
  }
  return d;
}

const CLOUD = 'M9.4 24h13.2a5.2 5.2 0 0 0 .9-10.3 7.8 7.8 0 0 0-14.9-1.5A6 6 0 0 0 9.4 24z';
const HIGH = 'M10 19h12.2a4.5 4.5 0 0 0 .7-8.9A6.7 6.7 0 0 0 10.1 8.9 5.1 5.1 0 0 0 10 19z';
const HIGH_OPEN = 'M11.6 19H10a5.1 5.1 0 0 1 .1-10.1A6.7 6.7 0 0 1 22.9 10.1a4.5 4.5 0 0 1-.7 8.9h-.9';

const SUN = `<g class="th-day"><circle cx="16" cy="16" r="5.3"/>${path(rays(16, 16, 9, 12, 0, 45, 8))}</g>`;
const MOON = `<g class="th-night">${path('M24.6 19.3A9.6 9.6 0 1 1 12.7 7.4a7.6 7.6 0 0 0 11.9 11.9z')}</g>`;

export const WEATHER_ICON: Record<WeatherKind | 'auto', string> = {
  auto: wrap(path('M24.6 13.6A9 9 0 0 0 8.8 10.7M8.6 6v5h5M7.4 18.4a9 9 0 0 0 15.8 2.9M23.4 26v-5h-5')),
  clear: wrap(SUN + MOON),
  fair: wrap(`<g class="th-day">${path('M8.3 16.2a4.9 4.9 0 1 1 8.3-5')}${path(rays(12.3, 12.6, 8, 10.4, 180, 45, 4))}</g><g class="th-night">${path('M9.7 17A7.2 7.2 0 0 1 8.9 5.4a5.7 5.7 0 0 0 7 5.4')}</g>${path('M14 26.5h9.6a4.2 4.2 0 0 0 .7-8.3 6.2 6.2 0 0 0-11.9-1.1A4.8 4.8 0 0 0 14 26.5z')}`),
  overcast: wrap(path('M7.6 26h11.6a4.6 4.6 0 0 0 .8-9.1A6.9 6.9 0 0 0 6.8 15.6 5.3 5.3 0 0 0 7.6 26z') + path('M14.4 7.4a6 6 0 0 1 10.9 2.9 4.4 4.4 0 0 1-.5 8.7')),
  drizzle: wrap(path(HIGH) + path('M11.4 23.4l-.5 1.4M16.4 26.4l-.5 1.4M21.4 23.4l-.5 1.4')),
  rain: wrap(path(HIGH) + path('M11.8 23l-1.9 5.4M17 23l-1.9 5.4M22.2 23l-1.9 5.4')),
  storm: wrap(path(HIGH_OPEN) + '<path d="M17.7 14.6l-5.4 8h3.7l-1.6 6.6 6.4-8.7H17z" fill="currentColor" stroke-width="1.2"/>'),
  fog: wrap(path('M9 8.5h15M5 14h3.5M13 14h14M5 19.5h15M24.5 19.5H27M9 25h14')),
  flurries: wrap(path(HIGH) + `<g stroke-width="1.6">${path(flake(11.6, 25.6, 2.5))}${path(flake(20.6, 25.6, 2.5))}</g>`),
  snow: wrap(path(flake(16, 16, 11.4, 3.6))),
  blizzard: wrap(path('M4 12.4h10.2a3.6 3.6 0 1 0-3.3-5M4 18.6h18.4a3.9 3.9 0 1 1-3.6 5.5M4 24.8h8.4') + `<g stroke-width="1.6">${path(flake(25.2, 9.6, 3))}</g>`),
};

export const MODE_ICON: Record<MoveMode, string> = {
  walk: wrap('<circle cx="17.4" cy="6" r="2.3"/>' + path('M16.2 11.8l-2 7.6 4.6 3.6 1.3 5.6M14.2 19.4l-1.4 4.4-3.5 4.6M16.2 11.8l3.6 4 3.6.8M16.2 11.8l-4.4 2.4-1.3 4.2')),
  fly: wrap(path('M3.6 14.4c3.9-3.7 9.2-3.2 12.4 4.2 3.2-7.4 8.5-7.9 12.4-4.2')),
  drive: wrap('<circle cx="16" cy="16" r="10.4"/><circle cx="16" cy="16" r="2.6"/>' + path('M5.8 14.2c4-1.2 6.4-.9 7.8.6M26.2 14.2c-4-1.2-6.4-.9-7.8.6M16 18.600v7.6')),
  tour: wrap('<circle cx="8" cy="25" r="2.6"/><circle cx="24" cy="7" r="2.6"/>' + path('M11 25h8.6a4.5 4.5 0 0 0 0-9h-7.2a4.5 4.5 0 0 1 0-9h8.6')),
};

export const ICON = {
  map: wrap(path('M4.5 8.6l7.5-3 8 3 7.5-3v17.8l-7.5 3-8-3-7.5 3zM12 5.6v17.8M20 8.6v17.8')),
  photo: wrap(path('M5 10.5h5.2l2-3.5h7.6l2 3.5H27V25H5z') + '<circle cx="16" cy="17.2" r="4.3"/>'),
  sound: wrap(path('M5 12.5v7h4.5l6 5v-17l-6 5zM20 12.3a5.2 5.2 0 0 1 0 7.4M23.3 8.8a10.2 10.2 0 0 1 0 14.4')),
  mute: wrap(path('M5 12.5v7h4.5l6 5v-17l-6 5zM20.5 12.7l6.6 6.6M27.1 12.7l-6.6 6.6')),
  rise: wrap(path('M5 23.5h22M10 23.5a6 6 0 0 1 12 0M16 13.5V6M12.5 9.3L16 5.8l3.5 3.5')),
  set: wrap(path('M5 23.5h22M10 23.5a6 6 0 0 1 12 0M16 5.8v7.7M12.5 10.2l3.5 3.5 3.5-3.5')),
  arrow: wrap(path('M5 16h21M18.5 8.5L26 16l-7.5 7.5')),
  // for fingers
  recenter: wrap('<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2"/>' + path('M16 3v6M16 23v6M3 16h6M23 16h6')),
  menu: wrap(path('M6.5 9.5h19M6.5 16h19M6.5 22.5h19')),
  close: wrap(path('M8.5 8.5l15 15M23.5 8.5l-15 15')),
  jump: wrap(path('M9 27h14M16 21.5V6M9.6 12.2L16 5.8l6.4 6.4')),
  climb: wrap(path('M4.5 27h12V16.5h11M8.5 21V6M3.6 10.8L8.5 5.8l4.9 5')),
  leap: wrap(path('M4 11.5h11.5V27M23 6v15M17.4 15.6l5.6 5.6 5.6-5.6')),
  car: wrap(path('M4.500 21v-4.400l3-1.200 2.300-5.300a2.500 2.500 0 0 1 2.300-1.500h7.800a2.500 2.500 0 0 1 2.300 1.500l2.300 5.300 3 1.200V21zM7.500 15.400h17M7.500 21v3M24.500 21v3')),
  bike: wrap('<circle cx="8.300" cy="20.500" r="4.800"/><circle cx="23.700" cy="20.500" r="4.800"/>' + path('M8.300 20.500l4.200-8.500h7.400l3.800 8.500M12.500 12l4 8.500H8.300M16.500 20.500l3.400-8.500-1-3.500h3.300M10.400 11.800h4')),
  out: wrap(path('M17.500 6H7.500v20h10M13 16h13.500M21.500 11l5 5-5 5')),
  view: wrap('<circle cx="16" cy="16" r="3.600"/>' + path('M4 16s4.500-7.600 12-7.600S28 16 28 16s-4.500 7.600-12 7.600S4 16 4 16z')),
  horn: wrap(path('M5 13v6h4.200l9.300 5V8l-9.300 5zM22.500 12.700a4.800 4.800 0 0 1 0 6.600M25.500 9.500a9.300 9.300 0 0 1 0 13')),
  lift: wrap('<rect x="8" y="4.5" width="16" height="23" rx="1.5"/>' + path('M12.6 14L16 10.2l3.4 3.8M12.6 18.4l3.4 3.8 3.4-3.8')),
  up: wrap(path('M16 25.5V7M8.6 14.2L16 6.8l7.4 7.4')),
  down: wrap(path('M16 6.5V25M8.6 17.8L16 25.2l7.4-7.4')),
  stick: wrap('<circle cx="16" cy="16" r="11.4"/><circle cx="18.6" cy="12.6" r="4.4" fill="currentColor" stroke="none"/>'),
  look: wrap('<circle cx="16" cy="16" r="4.4" fill="currentColor" stroke="none"/>' + path('M8.6 11L3.6 16l5 5M23.4 11l5 5-5 5')),
  pinch: wrap(path('M13.4 18.6L5.5 26.5M5.5 20v6.5H12M18.6 13.4l7.9-7.9M20 5.5h6.5V12')),
  full: wrap(path('M5.5 12V5.5H12M20 5.5h6.5V12M26.5 20v6.5H20M12 26.5H5.5V20')),
  // for the plan
  plus: wrap(path('M16 7v18M7 16h18')),
  minus: wrap(path('M7 16h18')),
  search: wrap('<circle cx="14" cy="14" r="8.2"/>' + path('M20.2 20.2L27 27')),
  /** Straight up runs the street grid, the dotted needle shows true north. */ north: wrap('<path d="M16 27.5V9" stroke-width="1.8"/><path d="M16 3.6l4.2 7.6h-8.4z" fill="currentColor" stroke-width="1.4"/><path d="M16 27.5l6.3-21" stroke-width="1.6" stroke-dasharray=".1 3.6"/>'),
  die: wrap('<rect x="5.6" y="5.6" width="20.8" height="20.8" rx="4.4"/><g fill="currentColor" stroke="none"><circle cx="11.4" cy="11.4" r="1.9"/><circle cx="20.6" cy="11.4" r="1.9"/><circle cx="16" cy="16" r="1.9"/><circle cx="11.4" cy="20.6" r="1.9"/><circle cx="20.6" cy="20.6" r="1.9"/></g>'),
  back: wrap(path('M6.4 12.2A10.6 10.6 0 1 1 5.6 18M6 5.6v6.8h6.8M16 10.6V16.6l4.2 2.6')),
  sight: wrap(path('M16 28V13.4M16 13.4c-3.4 0-5.4-1.5-5.4-4.1S13 4.6 16 4.6s5.4 2.1 5.4 4.7-2 4.1-5.4 4.1M10.8 28h10.4')),
  street: wrap(path('M11.4 5L6 27M20.6 5L26 27M16 6.5v3M16 14v3.6M16 22.4V26')),
  corner: wrap(path('M12 4.6v7.4H4.6M20 4.6v7.4h7.4M12 27.4V20H4.6M20 27.4V20h7.4')),
  station: wrap(path('M9.5 5.5h13a2.6 2.6 0 0 1 2.6 2.6v11.4a2.6 2.6 0 0 1-2.6 2.6h-13a2.6 2.6 0 0 1-2.6-2.6V8.1a2.6 2.6 0 0 1 2.6-2.6zM6.9 14.6h18.2M11.4 22.4l-3 5M20.6 22.4l3 5M11.6 18.4h.1M20.4 18.4h.1')),
  building: wrap(path('M7 27.4V8.2L18 4.6v22.8M18 12.4l7 2.4v12.6M4.4 27.4h23.2M11 12.6h3M11 17.2h3M11 21.8h3')),
  park: wrap(path('M16 19.4a7.4 7.4 0 1 0 0-14.8 7.4 7.4 0 0 0 0 14.8zM16 27.6V12.4M16 17.6l3.6-3.4M10.6 27.6h10.8')),
  shop: wrap(path('M6.6 14.4V27h18.8V14.4M5 11.4L7.6 5h16.8L27 11.4a3.6 3.6 0 0 1-7.2.6 3.8 3.8 0 0 1-7.6 0 3.6 3.6 0 0 1-7.2-.6zM13 27v-7h6v7')),
  sky: wrap('<circle cx="12.6" cy="12.6" r="4.2"/>' + path(rays(12.6, 12.6, 7.2, 9.4, 135, 45, 6)) + path('M14.6 27h9.2a4.1 4.1 0 0 0 .7-8.1 6 6 0 0 0-11.5-1.1A4.7 4.7 0 0 0 14.6 27z')),
  hide: wrap(path('M4 16s4.4-7.6 12-7.6S28 16 28 16s-4.4 7.6-12 7.6S4 16 4 16zM6 26L26 6')),
  keys: wrap('<rect x="3.6" y="8.6" width="24.8" height="15" rx="2.8"/>' + path('M8.4 13.4h.1M12.6 13.4h.1M16.8 13.4h.1M21 13.4h.1M23.6 18.4h.1M8.4 18.4h.1M12.4 18.8h7.4')),
  /** Behind the scenes: the board that is clapped before one. */ stage: wrap(path('M5 13.400h22v13H5zM5 13.400L4 9l21.500-5 1 4.400zM10.600 12.100l1.600-5M16.800 10.700l1.600-5M22.800 9.300l1.600-4.900')),
  /** One behind the other, and none of them moves. */ jam: wrap(path('M3.800 13.400v-3.200l2-3.800h6.400l2 3.800v3.200zM17.800 13.400v-3.200l2-3.800h6.400l2 3.800v3.200zM10.800 26v-3.200l2-3.800h6.400l2 3.800V26zM3.800 10.200h10.400M17.800 10.200h10.400M10.800 22.800h10.400M5.800 13.400v1.800M12.200 13.400v1.800M19.800 13.400v1.800M26.200 13.400v1.800M12.800 26v1.800M19.200 26v1.800')),
  link: wrap(path('M13.400 18.600a5 5 0 0 0 7.200.4l4.400-4.400a5 5 0 0 0-7.100-7.100l-2 2M18.600 13.400a5 5 0 0 0-7.200-.4L7 17.400a5 5 0 0 0 7.100 7.100l2-2')),
  done: wrap(path('M6.500 17l6.500 6.500L26 9')),
  help: wrap('<circle cx="16" cy="16" r="11.4"/>' + path('M12.7 12.9a3.4 3.4 0 1 1 5.1 3c-1.2.7-1.8 1.4-1.8 2.7M16 22.4v.1')),
};

/** One for each of the special events, by its id (app/backstage.ts). */
export const SHOW_ICON: Readonly<Record<string, string>> = {
  star: wrap(path('M16.0 5.6L18.9 12.8L26.7 13.3L20.7 18.3L22.6 25.9L16.0 21.7L9.4 25.9L11.3 18.3L5.3 13.3L13.1 12.8z')),
  premier: wrap(path('M7.6 11.6h16.8l-2 5.200H9.600zM12.400 16.800l1 10.200h5.200l1-10.200M9.400 27h13.200M16 11.600V8') + '<circle cx="16" cy="6" r="2"/>'),
  mayor: wrap(path('M13.200 4.600C7.800 10.400 7 19.200 9.200 27h2.800c-2-7.600-1.400-15.600 2.200-21.600zM19.400 8.600c4.600 4.800 5.400 12 3.600 18.400h-2.600c1.600-6.200 1-12.600-2-17.400zM13.600 23.600a2.800 2.800 0 0 1 4.800 0zM16 23.600V27M5 27h22')),
  strong: wrap(path('M11.400 16h9.200M8 9.600v12.800M11.400 11.400v9.200M24 9.600v12.800M20.600 11.400v9.200M4.800 13.400v5.200M27.200 13.400v5.200')),
  chair: wrap(path('M9.200 9.800l5.400 9.800 9.400-1.600M14.600 19.600l-1.800 7.400M24 18l2.600 6.600M12.200 15.200l9.200-1.600M12.600 4.400v2.800M18 3.600v4.400M23.400 4.400v2.800')),
  darwin: wrap('<circle cx="16" cy="14.600" r="8"/><circle cx="6.200" cy="14" r="2.600"/><circle cx="25.800" cy="14" r="2.600"/>' + path('M11.400 19.600c0-2.700 2-3.700 4.600-3.700s4.600 1 4.600 3.700M13 12.600v.1M19 12.600v.1M10.600 21l-2.600 6.400h16L21.400 21')),
  dk: wrap(path('M10 9.600h12l-1.400 17.600h-9.200zM8.600 9.600h14.800M17 9.600l2.200-6h3.400M10.800 16.600h10.400')),
  raccoon: wrap(path('M6.600 12.600L6 5.600l5.400 3a12.800 12.800 0 0 1 9.200 0l5.400-3-.6 7C27 19 22 26.400 16 26.400S5 19 6.600 12.600zM7.200 15.600c2-2.600 5.400-2.800 7.200-.6l-1 3.400c-2.400 1.400-5 .6-6.200-2.800zM24.800 15.600c-2-2.600-5.400-2.800-7.200-.6l1 3.400c2.400 1.400 5 .6 6.200-2.800zM16 22.200v.1')),
  fair: wrap('<circle cx="16" cy="13.600" r="9.400"/><circle cx="16" cy="13.600" r="1.800"/>' + path('M16 13.6L25.4 13.6M16 13.6L22.6 20.2M16 13.6L16.0 23.0M16 13.6L9.4 20.2M16 13.6L6.6 13.6M16 13.6L9.4 7.0M16 13.6L16.0 4.2M16 13.6L22.6 7.0') + path('M14.800 15.400L10.600 28M17.200 15.400L21.400 28M8.400 28h15.200')),
  helicopter: wrap(path('M4.600 6.600h19.600M14.400 6.600v4M8 15.200c0-2.900 2.800-4.600 6.400-4.600 5.200 0 8.600 3.400 8.600 7.600 0 1.400-1 2.200-2.400 2.200h-6.200C10.600 20.400 8 18.200 8 15.200zM8.400 13.400H3.600M3.600 10.600v5.200M15.600 10.700v5.700h7M12.400 20.400v4M18.600 20.400v4M9 24.600h13.400')),
};
