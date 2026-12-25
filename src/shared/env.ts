/** The state of the world's sky and weather. One instance is owned by the app and read by everything else. */
import { GEO } from './geo-ref.ts';

export const Season = { Spring: 0, Summer: 1, Autumn: 2, Winter: 3 } as const;
export type SeasonId = (typeof Season)[keyof typeof Season];

export const WEATHER_KINDS = ['clear', 'fair', 'overcast', 'drizzle', 'rain', 'storm', 'fog', 'flurries', 'snow', 'blizzard'] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

/** Characters of an evening sky: clear and gold, orange haze, clouds on fire, pink and violet. */
export const MOODS = ['golden', 'hazy', 'burning', 'violet'] as const;
export type Mood = (typeof MOODS)[number];

export interface EnvState {
  /** Local clock time in hours, 0..24. */ hour: number;
  /** Day of year 1..365 – sets sun path and moon phase. */ day: number;
  /** The date in the calendar, in days since 1970: says which weekday it is and which streets jam, see calendar.ts. Without one every day is an ordinary Tuesday on which nothing happens. */ date?: number;
  season: SeasonId;
  /** Seconds since start, wraps never. Drives all animation. */ time: number;

  // --- weather, every field 0..1 unless noted and already smoothed ---
  /** Cloud cover: 0 clear, 0.35 fair-weather cumulus, 1 solid overcast. */ cloud: number;
  /** How dark, thick and turbulent the cloud base is. */ storm: number;
  /** Rainfall rate. */ rain: number;
  /** Snowfall rate. */ snow: number;
  /** Surface wetness (damp → soaked). */ wet: number;
  /** Standing water. */ puddle: number;
  /** Snow lying on surfaces. */ snowCover: number;
  /** Ground fog / mist. */ fog: number;
  /** Wind speed, m/s. */ wind: number;
  /** Direction the wind blows TOWARDS, world radians: (x,z) = (cos, sin). */ windDir: number;
  /** Lightning illumination this frame. */ flash: number;
  /** Degrees Celsius. */ temperature: number;
  /** Character of the evenings (and mornings); without it the day decides, see render/sky/evening.ts. */ mood?: Mood;
  /** Shuffles which day has which evening; 0 when left out. */ draw?: number;

  // --- derived every frame ---
  /** Unit vector towards the sun / moon, world space. */ sunDir: [number, number, number]; moonDir: [number, number, number];
  /** 0 new … 0.5 full … 1 new. */ moonPhase: number;
  /** 0 in daylight, 1 once street lights matter (sun below about -4 degrees), smooth between. */ night: number;
}

const D = Math.PI / 180;

/** Clock hour of solar noon: 12:18 in standard time, an hour later while daylight saving is in force (mid March - early November). */
export const solarNoon = (day: number) => (day >= 67 && day <= 305 ? 13.3 : 12.3);

/** Sun direction for Toronto (43.65 N) at a local solar hour. Good to a fraction of a degree. */
export function sunDirection(day: number, hour: number): [number, number, number] {
  const decl = 23.44 * D * Math.sin(((360 / 365.24) * (day - 81)) * D);
  const H = (hour - solarNoon(day)) * 15 * D;
  return equatorialToWorld(decl, H);
}

/** Moon: opposite the sun when full, trailing by phase. Artistic but consistent with `moonPhase`. */
export function moonDirection(day: number, hour: number): { dir: [number, number, number]; phase: number } {
  const phase = ((day + hour / 24) / 29.53 + 0.18) % 1;
  const decl = -23.44 * D * Math.sin(((360 / 365.24) * (day - 81)) * D) * 0.85;
  const H = (hour - solarNoon(day)) * 15 * D - phase * 2 * Math.PI;
  return { dir: equatorialToWorld(decl, H), phase };
}

function equatorialToWorld(decl: number, H: number): [number, number, number] {
  const lat = GEO.lat0 * D;
  const up = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const east = -Math.cos(decl) * Math.sin(H);
  const north = Math.cos(lat) * Math.sin(decl) - Math.sin(lat) * Math.cos(decl) * Math.cos(H);
  const b = GEO.gridNorthBearing * D, s = Math.sin(b), c = Math.cos(b);
  return [east * c - north * s, up, -(east * s + north * c)];
}

export const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function deriveEnv(e: EnvState): EnvState {
  e.sunDir = sunDirection(e.day, e.hour);
  const m = moonDirection(e.day, e.hour);
  e.moonDir = m.dir; e.moonPhase = m.phase;
  const dark = 1 - smoothstep(-0.075, 0.07, e.sunDir[1]);
  // heavy overcast brings the lamps on earlier
  e.night = Math.min(1, dark + e.storm * 0.35 * smoothstep(0.5, 0.05, e.sunDir[1]));
  return e;
}
