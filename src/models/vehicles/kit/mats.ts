/** Materials shared by the whole fleet. */
import { defineMaterial, Emit, type EmitChannel, M } from '../../../core/materials.ts';

const livery = (name: string, color: [number, number, number]) => defineMaterial(`vehicle.${name}`, { color, rough: 0.03, body: true });

export const VM = {
  /** Body paint, colour from the instance tint. */
  paint: defineMaterial('vehicle.paint', { color: [1, 1, 1], rough: 0.03, tint: true, body: true }),
  // fixed liveries
  white: livery('white', [0.86, 0.87, 0.87]),
  silver: livery('silver', [0.52, 0.54, 0.56]),
  /** Pale streaks on white doors. */
  ash: livery('ash', [0.68, 0.69, 0.7]),
  charcoal: livery('charcoal', [0.16, 0.17, 0.185]),
  red: livery('red', [0.77, 0.055, 0.08]),
  /** Fire engines: deeper than the red of delivery vans; and their band. */
  engine: livery('engine', [0.56, 0.028, 0.045]),
  band: livery('band', [0.9, 0.52, 0.1]),
  orange: livery('orange', [0.93, 0.36, 0.06]),
  teal: livery('teal', [0.02, 0.47, 0.41]),
  blue: livery('blue', [0.02, 0.27, 0.6]),
  navy: livery('navy', [0.03, 0.07, 0.2]),
  yellow: livery('yellow', [0.97, 0.76, 0.05]),
  green: livery('green', [0.02, 0.47, 0.32]),
  // dark parts
  /** Slots and cavities. A rough metal has no sheen of its own; as a dielectric these came out lighter than black paint in the sun. */
  gap: defineMaterial('vehicle.gap', { color: [0.018, 0.018, 0.02], rough: 0.95, metal: 1, noSnow: true }),
  /** Shut-lines of tinted bodies: the paint colour, much darker, or they would look inked. */
  seam: defineMaterial('vehicle.seam', { color: [0.33, 0.33, 0.33], rough: 0.95, metal: 1, tint: true, noSnow: true }),
  /** Grained plastic: matt, because anything smoother turns light grey under a high sun. */
  trim: M.rubber,
  /** Piano black. */
  gloss: defineMaterial('vehicle.black.gloss', { color: [0.02, 0.02, 0.023], rough: 0.07 }),
  rubber: M.rubber,
  chrome: M.chrome,
  /** The glass of a door mirror. Its normals are set last of all, for the eyes of whoever drives (index.ts). */
  mirror: defineMaterial('vehicle.mirror', { color: [0.9, 0.915, 0.92], rough: 0.012, metal: 1, noSnow: true }),
  steel: M.galvanised,
  alloy: defineMaterial('vehicle.alloy', { color: [0.61, 0.62, 0.64], rough: 0.3, metal: 0.88, coat: 0.5 }),
  alloyDark: defineMaterial('vehicle.alloy.dark', { color: [0.13, 0.135, 0.145], rough: 0.4, metal: 0.7 }),
  /** Wheels and window trim of private cars, which come in several finishes: `finished` in wear.wgsl. */
  rim: defineMaterial('vehicle.rim', { color: [0.61, 0.62, 0.64], rough: 0.3, metal: 0.88, coat: 0.5, choice: 'rim' }),
  rimDark: defineMaterial('vehicle.rim.dark', { color: [0.13, 0.135, 0.145], rough: 0.4, metal: 0.7, choice: 'rim' }),
  bright: defineMaterial('vehicle.bright', { color: [0.86, 0.87, 0.88], rough: 0.08, metal: 1, choice: 'bright' }),
  // glazing
  glass: M.glass,
  /** Glass with a cabin behind it, which the renderer traces: uv.x is the number of the cabin, see cabins.ts. The renderer knows it by its name. */
  cabin: defineMaterial('vehicle.cabin', { color: [0.06, 0.08, 0.09], rough: 0.03, glass: true, noSnow: true }),
  /** Where a door is open: the cabin itself, traced like the one behind the glass, with its true depth. The renderer knows this one by its name too. */
  doorway: defineMaterial('vehicle.doorway', { color: [0.04, 0.04, 0.045], rough: 0.85, noSnow: true }),
  // lamps
  housing: defineMaterial('vehicle.lamp.housing', { color: [0.075, 0.08, 0.09], rough: 0.07, noSnow: true }),
  lens: defineMaterial('vehicle.lamp.clear', { color: [0.72, 0.74, 0.77], rough: 0.12, metal: 0.55, coat: 1, noSnow: true }),
  /** Unlit it is a dark, wet-looking lens; what makes it white is the light. */
  head: defineMaterial('vehicle.lamp.head', { color: [0.55, 0.57, 0.6], rough: 0.06, coat: 1, emissive: [1, 0.96, 0.9], emit: 30, channel: Emit.Head, noSnow: true }),
  red2: defineMaterial('vehicle.lamp.red', { color: [0.36, 0.012, 0.018], rough: 0.12, coat: 1, noSnow: true }),
  tail: defineMaterial('vehicle.lamp.tail', { color: [0.5, 0.02, 0.025], rough: 0.14, coat: 1, emissive: [1, 0.045, 0.03], emit: 10, channel: Emit.Tail, noSnow: true }),
  /** The brake lamp in the middle, up in the rear window: nothing but a brake lamp. */
  stop: defineMaterial('vehicle.lamp.stop', { color: [0.3, 0.012, 0.016], rough: 0.14, coat: 1, emissive: [1, 0.045, 0.03], emit: 10, channel: Emit.Stop, noSnow: true }),
  /** Backing up. */
  back: defineMaterial('vehicle.lamp.back', { color: [0.72, 0.74, 0.77], rough: 0.12, metal: 0.55, coat: 1, emissive: [1, 0.97, 0.92], emit: 10, channel: Emit.Reverse, noSnow: true }),
  blinkL: defineMaterial('vehicle.lamp.left', { color: [0.78, 0.4, 0.1], rough: 0.14, coat: 1, emissive: [1, 0.46, 0.04], emit: 12, channel: Emit.BlinkL, noSnow: true }),
  blinkR: defineMaterial('vehicle.lamp.right', { color: [0.78, 0.4, 0.1], rough: 0.14, coat: 1, emissive: [1, 0.46, 0.04], emit: 12, channel: Emit.BlinkR, noSnow: true }),
  /** Second colour of emergency light bars; red ones use the shared beacon. */
  beaconBlue: defineMaterial('vehicle.beacon.blue', { color: [0.03, 0.07, 0.42], rough: 0.2, coat: 1, emissive: [0.08, 0.2, 1], emit: 24, channel: Emit.Beacon, noSnow: true }),
  /** Dot-matrix destination displays, lit day and night. */
  amber: defineMaterial('vehicle.sign.amber', { color: [0.3, 0.16, 0.03], rough: 0.4, emissive: [1, 0.5, 0.06], emit: 5, channel: Emit.Always, noSnow: true }),
  /** Backlit roof sign of a taxi. LIGHT.Sign is instance bit 6, which on signal heads is the red lens, hence the channel. */
  roofSign: defineMaterial('vehicle.sign.roof', { color: [0.93, 0.92, 0.88], rough: 0.35, coat: 0.6, emissive: [1, 0.9, 0.72], emit: 14, channel: Emit.SigRed, noSnow: true }),
  /** Small blue accessibility markers on low-floor transit vehicles. */
  marker: defineMaterial('vehicle.lamp.blue', { color: [0.05, 0.25, 0.7], rough: 0.2, coat: 1, emissive: [0.05, 0.42, 1], emit: 14, channel: Emit.Head, noSnow: true }),
  // cargo space: its lamp, white panels faintly lit at night by it, cartons
  saloon: defineMaterial('vehicle.cargo.lamp', { color: [0.05, 0.058, 0.062], rough: 0.03, emissive: [1, 0.92, 0.78], emit: 0.3, channel: Emit.Interior, noSnow: true }),
  lining: defineMaterial('vehicle.cargo.wall', { color: [0.74, 0.73, 0.7], rough: 0.55, emissive: [1, 0.93, 0.82], emit: 0.05, channel: Emit.Interior, noSnow: true }),
  card: defineMaterial('vehicle.cargo.carton', { color: [0.6, 0.45, 0.3], rough: 0.92, emissive: [1, 0.75, 0.5], emit: 0.02, channel: Emit.Interior, noSnow: true }),
  /** The inside of a cabin door: grained plastic, and the panel at elbow height. */
  plastic: defineMaterial('vehicle.door.plastic', { color: [0.2, 0.202, 0.21], rough: 0.8, noSnow: true }),
  cloth: defineMaterial('vehicle.door.cloth', { color: [0.42, 0.415, 0.4], rough: 0.95, noSnow: true }),
  // riders: the jacket takes the instance colour
  jacket: defineMaterial('vehicle.rider.jacket', { color: [1, 1, 1], rough: 0.82, tint: true }),
  denim: defineMaterial('vehicle.rider.denim', { color: [0.13, 0.155, 0.21], rough: 0.95 }),
  skin: defineMaterial('vehicle.rider.skin', { color: [0.66, 0.45, 0.35], rough: 0.55 }),
  // lettering
  plate: defineMaterial('vehicle.plate', { color: [0.87, 0.875, 0.88], rough: 0.42, plate: true }),
  ink: defineMaterial('vehicle.ink', { color: [0.07, 0.13, 0.36], rough: 0.5 }),
} as const;

type RGB = [number, number, number];
const lens = (name: string, color: RGB, o: { emissive?: RGB; emit?: number; channel?: EmitChannel; metal?: number } = {}) => defineMaterial(`vehicle.fine.${name}`, { color, rough: 0.04, coat: 1, noSnow: true, optic: true, ...o });
const RED: RGB = [1, 0.045, 0.03], AMBER: RGB = [1, 0.46, 0.04];
/** Only on the vehicle that the visitor drives (fine.ts): lenses with something behind them, and what one sees of brakes and tyres from close by. */
export const FM = {
  tail: lens('tail', [0.4, 0.01, 0.016], { emissive: RED, emit: 10, channel: Emit.Tail }), stop: lens('stop', [0.34, 0.009, 0.014], { emissive: RED, emit: 10, channel: Emit.Stop }),
  back: lens('back', [0.74, 0.76, 0.78], { emissive: [1, 0.97, 0.92], emit: 10, channel: Emit.Reverse }), head: lens('head', [0.72, 0.74, 0.77], { emissive: [1, 0.96, 0.9], emit: 30, channel: Emit.Head }),
  blinkL: lens('left', [0.7, 0.37, 0.1], { emissive: AMBER, emit: 12, channel: Emit.BlinkL }), blinkR: lens('right', [0.7, 0.37, 0.1], { emissive: AMBER, emit: 12, channel: Emit.BlinkR }),
  /** What is between the lamps: red over ribs, or clear over a dark housing. */ red: lens('red', [0.3, 0.008, 0.014]), clear: lens('clear', [0.17, 0.175, 0.185]), /** side markers in front */ amber: lens('amber', [0.62, 0.22, 0.02]), /** fog lamps, which nobody has switched on */ fog: lens('fog', [0.7, 0.72, 0.75]),
  /** The lamp over the plate. */ white: defineMaterial('vehicle.fine.white', { color: [0.7, 0.7, 0.68], rough: 0.2, coat: 1, emissive: [1, 0.95, 0.86], emit: 5, channel: Emit.Head, noSnow: true }), /** the plate below it */ plate: defineMaterial('vehicle.fine.plate', { color: [0.87, 0.875, 0.88], rough: 0.42, plate: true, emissive: [1, 0.94, 0.84], emit: 0.14, channel: Emit.Head }), /** inside of an exhaust */ soot: defineMaterial('vehicle.fine.soot', { color: [0.1, 0.09, 0.085], rough: 0.9, noSnow: true }),
  /** Raised figures on a tyre, and its tread where it is worn clean. */ letter: defineMaterial('vehicle.fine.letter', { color: [0.075, 0.075, 0.078], rough: 0.7, noSnow: true }), tread: defineMaterial('vehicle.fine.tread', { color: [0.055, 0.055, 0.057], rough: 0.92 }),
  /** Cast iron and turned steel. */ iron: defineMaterial('vehicle.fine.iron', { color: [0.2, 0.2, 0.21], rough: 0.55, metal: 0.8, noSnow: true }), disc: defineMaterial('vehicle.fine.disc', { color: [0.55, 0.555, 0.565], rough: 0.32, metal: 1, noSnow: true }),
} as const;
