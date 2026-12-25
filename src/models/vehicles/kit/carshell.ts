/** Turns a page of side-view / plan-view design curves into the four design surfaces of a road-car body. */
import type { V2 } from '../../../core/geo.ts';
import { Shell, type ShellDef } from './shell.ts';
import { Curve, hump, ramp, smax, smin, soft } from './math.ts';

export interface CarDef {
  /** Overall length; the body is centred on z = 0, nose at -len/2. */ len: number;
  /** Axle positions, tyre radius / width, half track (to tyre centre), wheel-arch radius. */
  zF: number; zR: number; tyreR: number; tyreW: number; track: number; archR: number; /** arch centre above the axle */ archUp?: number;
  /** z → half width at the shoulder. */ half: V2[];
  /** z → height of the shoulder crease / of the window line. */ crease: V2[]; belt: V2[];
  /** Crispness of the crease (m, small = sharp) and lean of the panel above it. */ creaseSoft?: number; lean?: number;
  /** Bottom of the sill and how far it tucks under. */ sill: number; tuck?: number;
  /** Barrel of the doors below the crease, and depth of the lower-door hollow. */ barrel?: number; hollow?: number;
  /** z → step inwards from door to glass, and its softness. */ ledge: V2[]; ledgeSoft: V2[];
  /** Side glass: lean at the belt and additional curvature. */ glass: V2;
  /** Wheel-arch flare amplitude and reach. */ flare: V2;
  /** z → centreline height of hood and (if any) deck. */ lower: V2[]; /** z → crown coefficient (x²). */ crown: V2[];
  /** Windscreen centreline [z0,y0,z1,y1], convexity, plan bow. */ screen: { a: V2; b: V2; sag: number; bow: number };
  roof: V2[]; roofCrown: number;
  /** Backlight for notchbacks: a line of its own, top → bottom, that the roof is blended into; or simply the end of the roof line, which then runs down to the deck and takes on the bow of the glass from z0 to z1. */
  back?: { bow: number } & ({ a: V2; b: V2; sag: number; soft?: number } | { over: V2 });
  /** y → z of nose / tail on the centreline. */ nose: V2[]; tail: V2[];
  /** Plan bow x², x⁴. */ noseBow: V2; tailBow: V2;
  /** Plan corner extents [inboard, lengthwise]. */ cornerF: V2; cornerR: V2;
  /** z → edge extents [inboard, down]. */ edgeIn: V2[]; edgeDown: V2[];
  fan: ShellDef['fan'];
  /** Rounding at cowl, header. */ cowl?: number; header?: number;
  /** Optional extra relief. */ relief?: { side?(z: number, y: number): number; top?(x: number, z: number): number; front?(x: number, y: number): number; rear?(x: number, y: number): number };
}

export interface CarShell { shell: Shell; def: CarDef; creaseY(z: number): number; beltY(z: number): number; screenY(x: number, z: number): number; archY: number }

export function carShell(c: CarDef): CarShell {
  const half = new Curve(c.half, 0.16), crease = new Curve(c.crease, 0.2), belt = new Curve(c.belt, 0.2);
  const ledge = new Curve(c.ledge, 0.12), ledgeS = new Curve(c.ledgeSoft, 0.12), lower = new Curve(c.lower, 0.07), crown = new Curve(c.crown, 0.15);
  const roof = new Curve(c.roof, 0.12), nose = new Curve(c.nose, 0.02), tail = new Curve(c.tail, 0.016), eIn = new Curve(c.edgeIn, 0.14), eDn = new Curve(c.edgeDown, 0.14);
  const ck = c.creaseSoft ?? 0.014, lean = c.lean ?? 0.34, barrel = c.barrel ?? 0.1, hollow = c.hollow ?? 0.012, tuck = c.tuck ?? 0.05;
  const archY = c.tyreR + (c.archUp ?? 0.012), rel = c.relief ?? {};
  const wall = c.back && 'a' in c.back ? c.back : undefined, over = c.back && 'over' in c.back ? c.back.over : undefined;
  const line = (s: { a: V2; b: V2; sag: number }) => {
    const dz = s.b[0] - s.a[0], m = (s.b[1] - s.a[1]) / dz;
    // parabola through both ends with the requested convexity, straight beyond them
    return (z: number) => {
      const t = (z - s.a[0]) / dz, q = t < -0.3 ? -0.3 : t > 1.3 ? 1.3 : t;
      return s.a[1] + m * (z - s.a[0]) + 4 * s.sag * q * (1 - q);
    };
  };
  const scr = line(c.screen), bk = wall ? line(wall) : undefined;
  const screenY = (x: number, z: number) => scr(z - c.screen.bow * x * x);

  const reach = c.archR + c.flare[1];
  const flareAt = (z: number, y: number, za: number) => {
    if (z - za > reach || za - z > reach) return 0;
    const dy = y - archY, e = Math.hypot(z - za, dy > 0 ? dy : dy * 0.55) - c.archR;
    return c.flare[0] * (1 - ramp(0, c.flare[1], e));
  };
  let sz = NaN, sy = NaN, sx = 0;
  const side = (z: number, y: number) => {
    if (z === sz && y === sy) return sx;
    const W = half.at(z), yc = crease.at(z), yb = belt.at(z);
    const below = soft(yc - y, 0.05);
    let d = barrel * below * below;
    if (y < c.sill + 0.2) d += tuck * ramp(c.sill + 0.17, c.sill - 0.05, y);
    // hollow above the sill, only between the wheels
    if (hollow && y < yc) {
      const m = ramp(c.zF + c.archR - 0.05, c.zF + c.archR + 0.5, z) * ramp(c.zR - c.archR + 0.05, c.zR - c.archR - 0.5, z);
      d += hollow * m * hump((y - c.sill - 0.24) / 0.2);
    }
    d += lean * soft(y - yc, ck);
    if (y > yb - 0.2) {
      const L = ledge.at(z), k = ledgeS.at(z);
      d += L * ramp(yb - k, yb + k, y);
      const h = soft(y - yb, 0.05);
      d += (c.glass[0] - lean) * h + c.glass[1] * h * h;
    }
    let x = W - d + flareAt(z, y, c.zF) + flareAt(z, y, c.zR);
    if (rel.side) x += rel.side(z, y);
    sz = z; sy = y;
    return (sx = x);
  };
  const kCowl = c.cowl ?? 0.05, kHead = c.header ?? 0.09, kBack = wall?.soft ?? 0.16;
  const top = (x: number, z: number) => {
    const low = lower.at(z) - crown.at(z) * x * x + (rel.top ? rel.top(x, z) : 0);
    const r = over ? ramp(over[0], over[1], z) : 0; // how much of a rear window this is
    let cab = smin(screenY(x, z), roof.at(z + (r && r * c.back!.bow * x * x)) - c.roofCrown * (1 - r) * x * x, kHead);
    if (bk) cab = smin(cab, bk(z + c.back!.bow * x * x), kBack);
    return smax(low, cab, kCowl);
  };
  const bow = (b: V2, x: number) => x * x * (b[0] + b[1] * x * x);
  let ez = NaN, ev: V2 = [0, 0];
  const shell = new Shell({
    side, top,
    front: (x, y) => nose.at(y) + bow(c.noseBow, x) + (rel.front ? rel.front(x, y) : 0),
    rear: (x, y) => tail.at(y) - bow(c.tailBow, x) + (rel.rear ? rel.rear(x, y) : 0),
    cornerF: () => c.cornerF, cornerR: () => c.cornerR,
    edge: (z) => (z === ez ? ev : ((ez = z), (ev = [eIn.at(z), eDn.at(z)]))),
    fan: c.fan,
  });
  return { shell, def: c, creaseY: (z) => crease.at(z), beltY: (z) => belt.at(z), screenY, archY };
}
