/**
 * The cars of the subway trains: brushed steel with a red band and black window belts, black faces, red seats along the walls, and open gangways, so that one looks through the whole train.
 * Two models: one with a driver's cab at its -Z end, which turned round is the last car, and one for the four between. Frame and sizes: TRAIN in src/shared/metro.ts, heights from the top of the rail.
 * Windows and gangways are openings: one looks out into the tunnel and in from the platform.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { DECK, TRAIN } from '../../shared/metro.ts';
import { S, surface } from '../../world/metro-surfaces.ts';

const F = DECK, W = TRAIN.half, IN = 1.44, E = TRAIN.pitch / 2, D = TRAIN.door, HEAD = F + TRAIN.doorTop, SILL = F + 0.86, LINTEL = F + 1.84, CEIL = 3.24;
/** Windows lie between the pockets the door leaves slide into. */ const POCKET = 0.82, LEAF = 1.5;
/** Where the wall towards the next car stands; behind it the bellows. */ const PART = E - 0.45, GATE = 0.74, CAB = E - 1.75;
const ledAmber = surface('train.led', { color: [0.2, 0.1, 0.02], rough: 0.5, glow: [1, 0.52, 0.08], power: 3.2 }), ledWhite = surface('train.head', { color: [0.9, 0.9, 0.9], rough: 0.3, glow: [1, 0.97, 0.9], power: 9 }), ledRed = surface('train.tail', { color: [0.4, 0.02, 0.02], rough: 0.3, glow: [1, 0.05, 0.03], power: 4 }), ledDot = surface('train.dot', { color: [0.3, 0.02, 0.02], rough: 0.4, glow: [1, 0.16, 0.06], power: 1.8 });
const dark = surface('train.under', { color: [0.075, 0.072, 0.07], rough: 0.8, pattern: { kind: 'paint', stain: 0.4 } }), bellows = surface('train.bellows', { color: [0.12, 0.12, 0.125], rough: 0.7 }), kick = surface('train.kick', { color: [0.42, 0.43, 0.44], rough: 0.45 }), roof = surface('train.roof', { color: [0.42, 0.43, 0.44], rough: 0.55, metal: 0.5, pattern: { kind: 'paint', stain: 0.35 } }), inner = surface('train.ceiling', { color: [0.9, 0.9, 0.89], rough: 0.4 }), glass = surface('train.glass', { color: [0.02, 0.022, 0.026], rough: 0.05 });
/** For the light (CarBox in render/metro.ts): half sizes, and heights above the floor where the walls end and begin again. */
export const CAR_BOX = { w: W, l: E, under: -0.62, sill: SILL - F, head: LINTEL - F, top: TRAIN.roof - F } as const;
/** The two rows of lamps in a car: from the middle, height above the rail, half their length, width. */
export const CAR_LAMPS = { x: 0.62, y: CEIL - 0.015, l: E - 0.7, width: 0.15 } as const;

/** Upright rectangle at x that looks towards `n` (+1 / -1 along x). */
const wall = (g: Geo, x: number, n: number, z0: number, z1: number, y0: number, y1: number): void => { if (z1 - z0 < 1e-4 || y1 - y0 < 1e-4) return; if (n > 0) g.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]); else g.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]); };
/** A frame round an opening in a wall between x0 and x1. */
const reveal = (g: Geo, xa: number, xb: number, z0: number, z1: number, y0: number, y1: number, sill = true): void => { const a = Math.min(xa, xb), b = Math.max(xa, xb); g.quad([a, y0, z0], [b, y0, z0], [b, y1, z0], [a, y1, z0]); g.quad([b, y0, z1], [a, y0, z1], [a, y1, z1], [b, y1, z1]); g.quad([a, y1, z0], [b, y1, z0], [b, y1, z1], [a, y1, z1]); if (sill) g.quad([a, y0, z1], [b, y0, z1], [b, y0, z0], [a, y0, z0]); };

/** Letters of 5 × 7 lamps for the boards. */
const FONT: Record<string, string> = { A: '0111010001100011111110001100011000101110'.slice(0, 35), F: '11111100001000011110100001000010000', I: '01110001000010000100001000010001110', N: '10001110011010110011100011000110001', C: '01110100011000010000100001000101110', H: '10001100011000111111100011000110001', V: '10001100011000110001100010101000100', U: '10001100011000110001100011000101110', G: '01110100011000010111100011000101110' };
FONT.A = '01110100011000111111100011000110001';
/** A word in lamps on a plane: middle of the word, one lamp every `d` metres, seen from -Z. */
export function board(word: string, d: number): Geo {
  const g = new Geo().use(ledAmber), w = word.length * 6 - 1; [...word].forEach((c, i) => { const f = FONT[c]; if (f) for (let k = 0; k < 35; k++) if (f[k] === '1') { const x = ((w - 1) / 2 - i * 6 - (k % 5)) * d, y = (3 - Math.floor(k / 5)) * d, h = d * 0.36; g.quad([x + h, y - h, 0], [x - h, y - h, 0], [x - h, y + h, 0], [x + h, y + h, 0]); } }); return g;
}
/** Where the board on the face of a train hangs: from the middle, height, z in the frame of the first car. */ export const BOARD_AT: V3 = [0, 3.12, -E - 0.128];

/** `cab`: the car at the head of a train; otherwise one with a gangway at either end. */
export function trainCar(cab: boolean): Geo {
  const g = new Geo(), q = TRAIN.doors, z0 = cab ? -E + 0.55 : -PART, z1 = PART;
  // ---- both side walls: outside in bands, inside lined; doorways and windows are left open
  for (const s of [-1, 1]) {
    const bands: [number, number, number][] = [[0.42, 0.94, dark], [0.94, 1.7, S.trainSilver], [1.7, 1.85, S.trainRed], [1.85, 2.93, S.trainBlack], [2.93, 3.02, S.trainSilver]], holes: [number, number, number, number][] = [...q.map((z): [number, number, number, number] => [z - D, z + D, F - 0.03, HEAD]), ...q.slice(1).map((z, i): [number, number, number, number] => [q[i]! + D + POCKET, z - D - POCKET, SILL, LINTEL])];
    const skin = (x: number, n: number, a: number, b: number, lo: number, hi: number) => { // a wall with holes: strips between all their edges
      const zs = [a, b, ...holes.flatMap((h) => [h[0], h[1]])].filter((v) => v >= a && v <= b).sort((p, r) => p - r); for (let i = 1; i < zs.length; i++) { const u = zs[i - 1]!, v = zs[i]!, m = (u + v) / 2, h = holes.find((k) => m > k[0] && m < k[1]); if (!h) wall(g, x, n, u, v, lo, hi); else { wall(g, x, n, u, v, lo, Math.min(hi, h[2])); wall(g, x, n, u, v, Math.max(lo, h[3]), hi); } }
    };
    for (const [lo, hi, m] of bands) { g.use(m); skin(s * W, s, z0, z1, lo, hi); }
    const a = cab ? -CAB : -PART; g.use(kick); skin(s * IN, -s, a, PART, F, F + 0.16); g.use(S.trainLining); skin(s * IN, -s, a, PART, F + 0.16, F + 1.95);
    for (const h of holes.slice(q.length)) { g.use(S.trainBlack); reveal(g, s * IN, s * W, ...h); g.use(kick); for (const [u, v] of [[h[0] - 0.035, h[0]], [h[1], h[1] + 0.035]] as const) g.box(s * (IN - 0.006), (SILL + LINTEL) / 2, (u + v) / 2, 0.014, LINTEL - SILL + 0.07, v - u); g.box(s * (IN - 0.006), SILL - 0.0175, (h[0] + h[1]) / 2, 0.014, 0.035, h[1] - h[0]).box(s * (IN - 0.006), LINTEL + 0.0175, (h[0] + h[1]) / 2, 0.014, 0.035, h[1] - h[0]); }
    for (const z of q) {
      g.use(kick); reveal(g, s * IN, s * W, z - D, z + D, F, HEAD, false); g.use(S.stainless); g.box(s * (W + 0.02), F - 0.02, z, 0.12, 0.04, D * 2); g.use(S.yellow); g.box(s * (IN - 0.03), F + 0.002, z, 0.09, 0.004, D * 2, 'y');
      // two leaves: they slide into the wall to either side
      for (const w of [-1, 1]) {
        g.beginPart({ kind: 'rigid', pivot: [s, 0, w], radius: D - 0.02 }); const c = z + (w * D) / 2, x = s * LEAF, t = 0.02, gz = 0.24, gl = F + 0.78, gh = F + 1.76;
        for (const n of [-1, 1]) { // pane left open, a steel frame round it; the red band goes on over the doors
          const out = n === s, X = x + n * t, e0 = c - D / 2, e1 = c + D / 2, bits: [number, number, number, number, number][] = [[e0, e1, F + 0.01, 1.7, 0], [e0, e1, 1.7, gl, 1], [e0, c - gz, gl, gh, 2], [c + gz, e1, gl, gh, 2], [e0, e1, gh, HEAD, 2]]; for (const [u, v, lo, hi, k] of bits) { g.use(out ? [S.trainSilver, S.trainRed, S.trainBlack][k]! : S.trainLining); wall(g, X, n, u, v, lo, hi); }
        }
        g.use(S.trainBlack); reveal(g, x - t, x + t, c - gz, c + gz, gl, gh); g.use(dark); g.box(x, F + TRAIN.doorTop / 2, z + w * 0.006, 0.05, TRAIN.doorTop - 0.02, 0.012); g.endPart();
      }
      // over the door: the line as a row of lamps, one for every station
      g.use(S.trainBlack); g.quad(...(s > 0 ? [[IN - 0.004, HEAD + 0.03, z - 0.62], [IN - 0.004, HEAD + 0.03, z + 0.62], [IN - 0.05, HEAD + 0.17, z + 0.62], [IN - 0.05, HEAD + 0.17, z - 0.62]] : [[-IN + 0.004, HEAD + 0.03, z + 0.62], [-IN + 0.004, HEAD + 0.03, z - 0.62], [-IN + 0.05, HEAD + 0.17, z - 0.62], [-IN + 0.05, HEAD + 0.17, z + 0.62]]) as [V3, V3, V3, V3]); g.use(ledDot); for (let k = 0; k < 15; k++) g.box(s * (IN - 0.035), HEAD + 0.1, z - 0.49 + k * 0.07, 0.012, 0.014, 0.014);
    }
    // benches between the doorways: seven shells on a box, a screen at each end with a pole
    for (let i = 1; i < q.length; i++) {
      const a = q[i - 1]! + D + 0.36, b = q[i]! - D - 0.36, n = 7, w = (b - a) / n; g.use(kick); g.box(s * (IN - 0.17), F + 0.2, (a + b) / 2, 0.34, 0.36, b - a, 'y');
      for (let k = 0; k < n; k++) { const z = a + (k + 0.5) * w; g.use(S.seatRed); g.bevelBox(s * (IN - 0.27), F + 0.425, z, 0.46, 0.065, w - 0.035, 0.022); const r = s * (IN - 0.075), t = s * (IN - 0.035); for (const [x, y, d] of [[r, F + 0.6, 0.07], [t, F + 0.8, 0.06]] as const) g.bevelBox(x, y, z, d, 0.24, w - 0.05, 0.02); }
      for (const z of [a - 0.02, b + 0.02]) { g.use(kick); g.box(s * (IN - 0.25), F + 0.46, z, 0.5, 0.86, 0.03); g.use(S.stainless); g.tube([[s * (IN - 0.51), F, z], [s * (IN - 0.51), CEIL, z]], 0.017, 8, false); g.tube([[s * (IN - 0.51), F + 1.55, z], [s * IN, F + 1.55, z]], 0.013, 6, false); }
      g.use(S.stainless); g.tube([[s * 0.72, F + 1.93, a - 0.4], [s * 0.72, F + 1.93, b + 0.4]], 0.016, 8); for (const z of [a - 0.2, (a + b) / 2, b + 0.2]) g.tube([[s * 0.72, F + 1.93, z], [s * 0.72, CEIL + 0.01, z]], 0.011, 6, false);
      g.use(S.trainBlack); for (let z = a + 0.3; z < b; z += 0.62) { g.box(s * 0.72, F + 1.83, z, 0.012, 0.2, 0.03); g.tube([[s * 0.72, F + 1.74, z], [s * 0.72, F + 1.68, z - 0.055], [s * 0.72, F + 1.62, z], [s * 0.72, F + 1.68, z + 0.055], [s * 0.72, F + 1.74, z]], 0.008, 5, false); }
    }
    // the ceiling curves down to the wall; a lamp along the whole car
    const cove: V2[] = [[IN, F + 1.95], [1.37, 3.1], [1.18, 3.2], [0.72, CEIL], [0, CEIL]]; g.use(inner); for (let k = 1; k < cove.length; k++) { const [xa, ya] = cove[k - 1]!, [xb, yb] = cove[k]!, A: V3 = [s * xa, ya, a], B: V3 = [s * xa, ya, PART], C: V3 = [s * xb, yb, PART], Q: V3 = [s * xb, yb, a]; if (s > 0) g.quad(A, B, C, Q); else g.quad(B, A, Q, C); }
    g.use(S.lampTrain); { const { x, y, l, width } = CAR_LAMPS, lo = cab ? -CAB + 0.25 : -l; g.quad([s * x - width / 2, y, lo], [s * x + width / 2, y, lo], [s * x + width / 2, y, l], [s * x - width / 2, y, l]); g.use(kick); for (const e of [-1, 1]) g.box(s * x + (e * (width + 0.02)) / 2, y + 0.004, (lo + l) / 2, 0.02, 0.03, l - lo, 'Y'); }
    // roof
    const top: V2[] = [[W, 3.02], [1.5, 3.28], [1.24, 3.5], [0.7, 3.62], [0, TRAIN.roof]]; g.use(roof); for (let k = 1; k < top.length; k++) { const [xa, ya] = top[k - 1]!, [xb, yb] = top[k]!, A: V3 = [s * xa, ya, z1], B: V3 = [s * xa, ya, z0], C: V3 = [s * xb, yb, z0], Q: V3 = [s * xb, yb, z1]; if (s > 0) g.quad(A, B, C, Q); else g.quad(B, A, Q, C); }
  }
  g.use(S.trainFloor); { const a = cab ? -CAB : -E - 0.02, b = E + 0.02; g.quad([-IN, F, Math.min(PART, b)], [IN, F, Math.min(PART, b)], [IN, F, cab ? a : -PART], [-IN, F, cab ? a : -PART]); for (const [u, v] of cab ? [[PART, b]] : [[PART, b], [a, -PART]]) g.quad([-GATE, F, v!], [GATE, F, v!], [GATE, F, u!], [-GATE, F, u!]); }
  g.use(dark); g.quad([W, 0.62, z0], [W, 0.62, z1], [-W, 0.62, z1], [-W, 0.62, z0]);
  // ---- ends
  const ring: V2[] = [[W, 0.5], [W, 3.02], [1.5, 3.28], [1.24, 3.5], [0.7, 3.62], [0, TRAIN.roof], [-0.7, 3.62], [-1.24, 3.5], [-1.5, 3.28], [-W, 3.02], [-W, 0.5]];
  for (const e of cab ? [1] : [-1, 1]) {
    // a wall with an opening the height of a door, then bellows; the other half belongs to the next car
    const P = e * PART, face = (z: number, n: number, x0: number, x1: number, y0: number, y1: number) => { if (n > 0) g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); else g.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]); }, gh = F + 2.02;
    g.use(S.trainLining); face(P, -e, GATE, IN, F, F + 1.95); face(P, -e, -IN, -GATE, F, F + 1.95); face(P, -e, -1.18, 1.18, gh, CEIL); g.use(S.trainBlack); face(P + e * 0.01, e, GATE, W, 0.62, 3.3); face(P + e * 0.01, e, -W, -GATE, 0.62, 3.3); face(P + e * 0.01, e, -GATE, GATE, gh, 3.5); face(P + e * 0.01, e, -GATE, GATE, 0.62, F);
    const n = 5, len = 0.5; g.use(bellows); for (let k = 0; k < n; k++) for (const [d0, r0, d1, r1] of [[k / n, 0, (k + 0.5) / n, 0.05], [(k + 0.5) / n, 0.05, (k + 1) / n, 0]] as const) for (const s of [-1, 1]) {
      const za = P + e * d0 * len, zb = P + e * d1 * len, xa = s * (GATE + 0.05 - r0), xb = s * (GATE + 0.05 - r1), oa = s * (1.28 + r0), ob = s * (1.28 + r1), flip = s * e > 0, quad = (a: V3, b: V3, c: V3, d: V3, f: boolean) => (f ? g.quad(a, b, c, d) : g.quad(b, a, d, c));
      quad([xa, F, za], [xb, F, zb], [xb, gh, zb], [xa, gh, za], flip); quad([ob, 0.8, zb], [oa, 0.8, za], [oa, 3.36, za], [ob, 3.36, zb], flip); quad([xa, gh - r0, za], [xb, gh - r1, zb], [0, gh - r1, zb], [0, gh - r0, za], flip); quad([ob, 3.36 + r1, zb], [oa, 3.36 + r0, za], [0, 3.36 + r0, za], [0, 3.36 + r1, zb], flip);
    }
  }
  if (cab) {
    // the driver's door, always shut, with a dark pane
    g.use(S.trainLining); g.quad([-IN, F, -CAB], [IN, F, -CAB], [IN, CEIL, -CAB], [-IN, CEIL, -CAB]); g.use(kick); g.box(0, F + 0.99, -CAB + 0.015, 0.78, 1.98, 0.03, 'z'); g.use(glass); g.box(0, F + 1.42, -CAB + 0.034, 0.5, 0.72, 0.012, 'z'); g.use(S.stainless); g.box(0.3, F + 0.98, -CAB + 0.05, 0.03, 0.16, 0.03);
    // the face: the body narrows to a black mask over a red apron
    const at = (z: number, k: number, lift: number): V3[] => ring.map(([x, y]) => [x * k, 0.5 + lift + (y - 0.5 - lift) * (1 - (1 - k) * 0.55), z]), loops = [at(z0, 1, 0), at(-E + 0.12, 0.985, 0), at(-E - 0.05, 0.94, 0.02), at(-E - 0.12, 0.87, 0.05)]; for (let k = 1; k < loops.length; k++) for (let i = 1; i < ring.length; i++) { const A = loops[k - 1]!, B = loops[k]!; g.use(i === 1 || i === ring.length - 1 ? (k === 1 ? S.trainSilver : S.trainRed) : S.trainBlack); g.quad(A[i - 1]!, B[i - 1]!, B[i]!, A[i]!); }
    const f = loops[3]!, z = -E - 0.12, half = f[0]![0], lo = f[0]![1], hi = f[1]![1]; g.use(S.trainRed); g.quad([half, lo, z], [-half, lo, z], [-half, 1.72, z], [half, 1.72, z]); g.use(glass); g.quad([half, 1.72, z], [-half, 1.72, z], [-half, hi, z], [half, hi, z]); g.use(S.trainBlack); for (let i = 2; i < f.length - 2; i++) g.face3(f[1]!, f[i + 1]!, f[i]!); // (the arch over the mask)
    g.use(S.stainless); g.box(0, 1.735, z - 0.006, half * 1.96, 0.03, 0.014); g.use(S.trainBlack); for (const s of [-1, 1]) g.bevelBox(s * 1.0, 1.36, z - 0.02, 0.42, 0.24, 0.05, 0.02); g.use(ledWhite); for (const s of [-1, 1]) g.disc([s * 1.08, 1.37, z - 0.047], [0, 0, -1], 0.075, 16); g.use(ledRed); for (const s of [-1, 1]) g.disc([s * 0.89, 1.37, z - 0.047], [0, 0, -1], 0.045, 12);
    g.use(dark); g.bevelBox(0, 0.52, z + 0.02, 0.5, 0.34, 0.5, 0.05); g.box(0, 0.36, -E + 0.5, 2.3, 0.3, 0.5); g.use(S.trainBlack); g.tube([[-0.5, 1.82, z - 0.02], [-0.05, 2.55, z - 0.03]], 0.012, 6); g.tube([[0.5, 1.82, z - 0.02], [0.05, 2.55, z - 0.03]], 0.012, 6);
  }
  // ---- below the floor: two bogies, and boxes of machinery between them
  for (const b of [-TRAIN.bogie, TRAIN.bogie]) { g.use(dark); for (const s of [-1, 1]) { g.bevelBox(s * 1.02, 0.42, b, 0.16, 0.26, 2.9, 0.04); g.cylinder([s * 0.98, 0.62, b - 0.55], [s * 0.98, 0.36, b - 0.55], 0.12, 0.12, 10); g.cylinder([s * 0.98, 0.62, b + 0.55], [s * 0.98, 0.36, b + 0.55], 0.12, 0.12, 10); } g.box(0, 0.42, b, 1.9, 0.22, 0.4); for (const a of [-1.05, 1.05]) { g.use(dark); g.cylinder([-0.7, 0.38, b + a], [0.7, 0.38, b + a], 0.07, 0.07, 8, false); for (const s of [-1, 1]) { g.use(S.railSide); g.cylinder([s * 0.72, 0.38, b + a], [s * 0.85, 0.38, b + a], 0.38, 0.37, 20); } } }
  g.use(dark); for (const [z, l, h] of [[-4.2, 1.9, 0.42], [-1.6, 2.6, 0.5], [1.7, 2.2, 0.4], [4.4, 2.0, 0.48]] as const) g.bevelBox(0, 0.66 - h / 2, z, 2.5, h, l, 0.03);
  return g;
}
