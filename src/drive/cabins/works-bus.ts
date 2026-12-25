/** The bus of the city: the desk goes round its driver, full of round buttons; behind the shield lies a long hall of blue seats and yellow poles. */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import { VT } from '../../sim/types.ts';
import type { Room } from '../cabins.ts';
import { at, board, C, mix } from '../cockpit.ts';
import { bolt, column, display, flank, framed, gauge, grab, hood, type Hull, hull, instrument, K, keys, label, lampUnit, louvre, lying, type M, mirror, on, peg, pipe, plane, print, push, revScale, ring, rimOf, rockers, seat, soft, speaker, speedScale, tiled, turned } from './works-kit.ts';
import { settle } from './greenhouse.ts';
import { BUS as GLASS } from './openings.ts';
import { cdt } from '../../models/vehicles/kit/cdt.ts';
import { clipboard, cup, fan, holders, valve } from './works-things.ts';

/** Upper edge of the windows. */ const TOP = 2.36;
/** Where the floor makes room for the wheels. */ const WHEELS = [[-3.8, -2.64], [2.58, 3.4]] as const;
const busDials = (c: Cabin): V3[] => { const y = c.screen[2] + 0.35, z = c.screen[3] - 0.055; return [[-c.hip[0] - 0.105, y, z], [-c.hip[0] + 0.105, y, z]]; };
/** Round buttons in rows, each with its colour and a word underneath. */
const buttons = (g: Geo, m: M, cols: number, rows: number, du: number, dv: number, r: number, colours: readonly number[], words: readonly string[] = []): void => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const u = (i - (cols - 1) / 2) * du, v = ((rows - 1) / 2 - j) * dv, n = j * cols + i; push(g, on(m, u, v), r, colours[n % colours.length]!, C.satin); if (words[n]) label(g, m, words[n]!, u, v - r * 1.75, 0.0056, K.legend, 0.0008); } };
/** A bar that stands off the wall in the middle. */
const bow = (a: V3, b: V3, off: number): V3[] => [a, [a[0] + off * 0.8, a[1] + 0.03, a[2]], [a[0] + off, a[1] + 0.08, a[2]], [b[0] + off, b[1] - 0.08, b[2]], [b[0] + off * 0.8, b[1] - 0.03, b[2]], b];
/** A piece of a side wall, facing inwards. */
function sheet(g: Geo, s: number, x: number, y0: number, y1: number, z0: number, z1: number, material: number): void { g.use(material); if (s < 0) g.quad([-x, y0, z1], [-x, y0, z0], [-x, y1, z0], [-x, y1, z1]); else g.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]); }

type P2 = [number, number];
/** The panes of one wall that lie between two places: along the bus, height, distance from the middle. */
const panes = (s: number, z0: number, z1: number): V3[][] => (s < 0 ? GLASS.left : GLASS.right).map((l) => Array.from({ length: l.length / 3 }, (_, i): V3 => [l[i * 3]! / 1000, l[i * 3 + 1]! / 1000, l[i * 3 + 2]! / 1000])).filter((l) => { const m = l.reduce((a, p) => a + p[0], 0) / l.length; return m > z0 && m < z1; });
/** The front corner of the bus: here the side walls end, and lean inwards as the body does. */ const NOSE = -5.6, lean = (x: number, y: number, z: number): number => x - 0.045 * Math.max(0, y - 1.4) * Math.max(0, Math.min(1, (-5.35 - z) / 0.25));
/** A side wall with its windows: flat, and around every pane a deep frame that runs out to the rubber of the glass. */
function side(g: Geo, s: number, x: number, [z0, z1, y0, y1]: readonly [number, number, number, number], material: number): void {
  const first = g.vertexCount, xy: P2[] = [[z0, y0], [z1, y0], [z1, y1], [z0, y1], ...(z0 < NOSE && y0 < 1.3 ? [[z0, 1.4] as P2] : [])], segs: P2[] = xy.map((_, i) => [i, (i + 1) % xy.length]), holes: P2[][] = [];
  for (const l of panes(s, z0, z1)) {
    const n = l.length, mz = l.reduce((a, p) => a + p[0], 0) / n, my = l.reduce((a, p) => a + p[1], 0) / n, wz = Math.max(...l.map((p) => Math.abs(p[0] - mz))), wy = Math.max(...l.map((p) => Math.abs(p[1] - my))), ring = (out: number, at: (p: V3) => number): V3[] => { const q = l.map((p): V3 => { const y = Math.max(y0 + 0.004, Math.min(y1 - 0.004, my + (p[1] - my) * (1 + out / wy))), z = mz + (p[0] - mz) * (1 + out / wz); return [s * at([z, y, p[2]]), y, z]; }); return [...q, q[0]!]; };
    const flip = (l.reduce((a, p, i) => { const b = l[(i + 1) % n]!; return a + p[0] * b[1] - b[0] * p[1]; }, 0) > 0) === s > 0, rows = [ring(-0.016, (p) => p[2] - 0.008), ring(0.002, (p) => p[2] - 0.01), ring(0.008, (p) => lean(x, p[1], p[0]))] as const; g.use(C.gap).loft([rows[0], rows[1]], { flip }); g.use(material).loft([rows[1], rows[2]], { flip });
    const at = xy.length, h = rows[2].slice(0, -1).map((p): P2 => [p[2], p[1]]); holes.push(h); h.forEach((p, i) => { xy.push(p); segs.push([at + i, at + ((i + 1) % n)]); });
  }
  const inside = (l: readonly P2[], u: number, v: number): boolean => { let k = false; l.forEach(([a, b], i) => { const [c, d] = l[(i + 1) % l.length]!; if (b > v !== d > v && u < ((c - a) * (v - b)) / (d - b) + a) k = !k; }); return k; };
  g.use(material); const v = xy.map(([z, y]) => g.v([s * lean(x, y, z), y, z], [-s, 0, 0], z, y)); const T = cdt(xy.flat(), segs.flat()); for (let i = 0; i < T.length; i += 3) { const a = T[i]!, b = T[i + 1]!, c = T[i + 2]!, u = (xy[a]![0] + xy[b]![0] + xy[c]![0]) / 3, w = (xy[a]![1] + xy[b]![1] + xy[c]![1]) / 3; if (holes.some((h) => inside(h, u, w))) continue; const turn = (xy[b]![0] - xy[a]![0]) * (xy[c]![1] - xy[a]![1]) - (xy[c]![0] - xy[a]![0]) * (xy[b]![1] - xy[a]![1]) > 0; if (turn === s > 0) g.tri(v[a]!, v[b]!, v[c]!); else g.tri(v[a]!, v[c]!, v[b]!); }
  settle(g, first);
}
/** Around the windscreen: rubber, a lip, and a broad frame that meets the side walls, the ceiling and the desk. */
function surround(g: Geo, x: number, z1: number, y0: number, y1: number): void {
  const first = g.vertexCount, d = GLASS.screen, half = Array.from({ length: d.length / 6 }, (_, i) => ({ p: [d[i * 6]! / 1000, d[i * 6 + 1]! / 1000, d[i * 6 + 2]! / 1000] as V3, n: [d[i * 6 + 3]! / 100, d[i * 6 + 4]! / 100, d[i * 6 + 5]! / 100] as V3 })), all = [...half, ...[...half].reverse().slice(1, -1).map(({ p, n }) => ({ p: [-p[0], p[1], p[2]] as V3, n: [-n[0], n[1], n[2]] as V3 }))], n = all.length;
  const out = all.map((q, i) => { const a = all[(i + n - 1) % n]!.p, b = all[(i + 1) % n]!.p, t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], c: V3 = [q.n[1] * t[2] - q.n[2] * t[1], q.n[2] * t[0] - q.n[0] * t[2], q.n[0] * t[1] - q.n[1] * t[0]], l = Math.hypot(...c), k = (c[1] * (q.p[1] - (y0 + y1) / 2) + c[0] * q.p[0] < 0 ? -1 : 1) / l; return [c[0] * k, c[1] * k, c[2] * k] as V3; });
  const ring = (o: number, deep: number): V3[] => all.map(({ p, n: m }, i): V3 => [p[0] + out[i]![0] * o - m[0] * deep, p[1] + out[i]![1] * o - m[1] * deep, p[2] + out[i]![2] * o - m[2] * deep]), r0 = ring(-0.012, 0.006), r1 = ring(0.004, 0.012), r2 = ring(0.02, 0.032), row = (l: V3[]): V3[] => [...l, l[0]!];
  const kind = out.map((o) => (Math.abs(o[1]) > 0.75 ? 'y' : 'x')), to = (i: number): V3 => { const p = r2[i]!; return kind[i] === 'x' ? [Math.sign(p[0]) * lean(x, p[1], z1), p[1], z1] : [Math.max(-1.12, Math.min(1.12, p[0])), out[i]![1] > 0 ? y1 : y0, p[2] + 0.03]; }, a: V3[] = [], b: V3[] = [];
  for (let k = 0; k <= n; k++) { const i = k % n, j = (i + 1) % n; a.push(r2[i]!); b.push(to(i)); if (k < n && kind[i] !== kind[j]) { const v = kind[i] === 'y' ? i : j, w = kind[i] === 'y' ? j : i, e = out[v]![1] > 0 ? y1 : y0, c: V3 = [Math.sign(r2[w]![0]) * lean(x, e, z1), e, z1]; a.push(r2[i]!, r2[j]!); b.push(c, c); } }
  g.use(C.gap).loft([row(r0), row(r1)], {}); g.use(K.ash).loft([row(r1), row(r2)], {}); g.loft([a, b], {}); settle(g, first);
}

function bus(c: Cabin): Geo { const g = new Geo(), h = hull(c); desk(g, h, busDials(c) as [V3, V3], plane(c)); booth(g, h); front(g, h); hall(g, h); return g; }

/** Everything the driver works with. */
function desk(g: Geo, h: Hull, [a, b]: [V3, V3], wheel: M): void {
  const { hx, dy, dz, W, floor } = h, rev = revScale(VT.Bus);
  soft(g, at(-0.6, (dy + floor) / 2, dz - 0.27), 1.28, dy - floor, 0.52, 0.05, K.coal); soft(g, at(-0.6, dy - 0.012, dz - 0.26), 1.3, 0.04, 0.54, 0.016, C.soft); for (const x of [-1.1, -0.44]) for (let i = 0; i < 9; i++) soft(g, at(x + i * 0.045, dy + 0.0095, dz - 0.42), 0.03, 0.006, 0.1, 0.002, C.gap);
  { // the instruments stand on a foot of their own, high enough to be seen over the rim
    const m = instrument([-hx, a[1], a[2]]); soft(g, at(-hx, dy + 0.11, dz - 0.19), 0.42, 0.24, 0.24, 0.04, K.coal); hood(g, { x: -hx, y: dy + 0.225, z: dz + 0.002, half: 0.212, high: 0.225, square: 0.24, long: 0.26, drop: 0.07, deep: 0.075, m: K.coal });
    gauge(g, a, 0.061, { top: rev.top / 100, step: 5, between: 5, red: rev.red / 100, figures: 0.0095, name: 'RPM' }); gauge(g, b, 0.061, { top: speedScale(VT.Bus), step: 20, between: 4, figures: 0.0095, name: 'KM/H' }); for (const [t, v, hand] of [['AIR 1', 0.034, 0.76], ['AIR 2', -0.026, 0.71]] as const) gauge(g, on(m, 0, v, 0.002), 0.0265, { top: 10, step: 2, between: 2, low: 4, figures: 0, hand, name: t });
    for (let i = 0; i < 12; i++) board(g, m, -0.17 + i * 0.0292, 0.075, -0.154 + i * 0.0292, 0.0835, i === 2 || i === 10 ? K.green : i === 4 ? K.amber : i === 7 ? C.route : C.face, 0.002); board(g, m, -0.17, -0.094, 0.17, -0.072, K.lcd, 0.002); label(g, m, 'DOORS CLOSED', -0.08, -0.083, 0.0105, C.soft, 0.003); label(g, m, '14:02  -3 C', 0.1, -0.083, 0.0105, C.soft, 0.003);
  }
  { // the two wings of the desk: buttons in rows
    const l = at(-hx - 0.4, dy + 0.115, dz - 0.015, -0.62, 0.62), r = at(-hx + 0.42, dy + 0.125, dz - 0.01, -0.55, -0.62); for (const [m, w] of [[l, 0.3], [r, 0.36]] as const) { soft(g, on(m, 0, 0, -0.07), w, 0.27, 0.14, 0.024, K.coal); board(g, m, -w * 0.46, -0.118, w * 0.46, 0.118, C.hard, 0.0008); for (const u of [-1, 1]) for (const v of [-1, 1]) bolt(g, on(m, u * w * 0.43, v * 0.107, 0.001), 0.004); }
    buttons(g, on(l, 0, 0.03, 0.001), 4, 3, 0.062, 0.056, 0.0125, [K.white, K.white, K.amber, K.white, K.green, C.grey, C.grey, C.route, C.grey, K.white, C.grey, K.red], ['CABIN', 'HALL', 'SIGN', 'STEP', 'ROOF', 'WIPE', 'WASH', 'HEAT', 'FAN', 'MIRROR', 'BELL', 'ALARM']); rockers(g, on(l, 0, -0.088, 0.001), 6, 0.032, 0.036, 0.0085, C.soft, [K.legend, K.legend, K.amber]);
    buttons(g, on(r, -0.055, 0.034, 0.001), 4, 3, 0.055, 0.056, 0.0125, [K.green, K.green, K.red, K.red, K.white, C.route, K.amber, C.grey, K.white, C.grey, C.grey, K.amber], ['FRONT', 'REAR', 'CLOSE', 'CLOSE', 'KNEEL', 'RAMP', 'WARN', 'STOP', 'CALL', 'TALK', 'FARE', 'HOLD']); rockers(g, on(r, -0.07, -0.088, 0.001), 5, 0.032, 0.036, 0.0085, C.soft, [K.legend, K.red, K.legend]); valve(g, on(r, 0.115, -0.066, 0.001), 0.031, C.yellow, 'PARK');
    { const m = on(r, 0.115, 0.052, 0.001); soft(g, on(m, 0, 0, 0.004), 0.082, 0.1, 0.012, 0.005, C.soft); ['D', 'N', 'R'].forEach((t, i) => { const q = on(m, 0, 0.031 - i * 0.031, 0.011); soft(g, q, 0.05, 0.024, 0.007, 0.003, i ? C.grey : K.green); label(g, q, t, 0, 0, 0.012, i ? K.white : C.soft, 0.0042); }); }
  }
  { // the ledge under the side window: the lever of the doors on its quadrant, two wide buttons, a cup
    const y = dy - 0.03, x = -W + 0.17; soft(g, at(x, (floor + y) / 2, dz + 0.3), 0.28, y - floor, 0.78, 0.03, K.coal); board(g, lying(x, y, dz + 0.3), -0.12, -0.36, 0.12, 0.36, C.hard, 0.001); const q = lying(x + 0.03, y, dz + 0.22); ring(g, q, 0.048, 0.012, 0.008, C.satin, 24); turned(g, q, [[0.048, 0.003], [0.03, 0.022], [0.014, 0.03], [0.014, 0.05]], 20, C.soft); for (let i = 0; i < 5; i++) { const s = Math.PI * (0.2 + i * 0.15); peg(g, on(q, Math.cos(s) * 0.082, Math.sin(s) * 0.082), 0.0055, 0.004, i === 2 ? K.red : K.legend, 10); }
    pipe(g, q, [[0, 0, 0.04], [0.01, 0, 0.056], [0.05, 0.02, 0.064], [0.108, 0.045, 0.074]], (t) => mix(0.0105, 0.0078, t), C.alloy, 10); turned(g, m4.mul(on(q, 0.122, 0.051, 0.076), m4.rotY(1.4)), [[0, -0.026], [0.016, -0.022], [0.02, 0], [0.016, 0.022], [0, 0.026]], 16, C.black); label(g, q, 'DOORS', -0.01, 0.118, 0.012, K.legend, 0.002);
    for (const [v, k] of [[0.09, K.green], [0.17, C.red]] as const) push(g, lying(x - 0.02, y + 0.001, dz + 0.3 + v), 0.021, k); holders(g, lying(x + 0.05, y + 0.016, dz + 0.56), 1, 0.041, C.soft); cup(g, lying(x + 0.05, y - 0.02, dz + 0.56), K.blue); }
  column(g, wheel, 1.28, C.soft, 0.26); pipe(g, wheel, [[0, 0, -0.1], [0, -0.06, -0.24], [0, -0.22, -0.5]], 0.05, C.soft, 14); for (const x of [0.15, -0.03]) { const m = at(-hx + x, floor + 0.13, h.hz - 0.62, -0.75); soft(g, m, 0.09, 0.2, 0.02, 0.006, C.soft); for (let i = 0; i < 6; i++) soft(g, on(m, 0, (i - 2.5) * 0.03, 0.011), 0.076, 0.009, 0.004, 0.0015, C.hard, 'z'); } clipboard(g, lying(-0.3, dy + 0.009, dz - 0.25, 0.3), 0.21, 0.28, K.blue); fan(g, at(-W + 0.16, dy + 0.012, dz - 0.36, 0, 0.75), 0.075);
}

/** What belongs to the driver's place: seat, fare box, shield, and the panels over the windscreen. */
function booth(g: Geo, h: Hull): void {
  const { hx, hy, hz, dz, H, W, floor } = h;
  soft(g, at(-0.72, (floor + hy - 0.46) / 2, hz + 0.06), 0.98, hy - 0.46 - floor, 1.16, 0.02, K.rubber); soft(g, at(-0.236, hy - 0.462, hz + 0.06), 0.03, 0.016, 1.16, 0.005, C.yellow); for (let i = 0; i < 4; i++) soft(g, at(-hx, hy - 0.42 + i * 0.03, hz - 0.13), 0.34 - 0.03 * (i % 2), 0.028, 0.34, 0.012, C.soft); seat(g, [-hx, hy, hz], { w: 0.5, back: 0.47, hide: C.cloth, panel: K.blue, lean: 0.12, arm: 1, pleats: 4 });
  { // the fare box: coins fall behind glass; a small screen says what a ride costs; the reader for cards sits on the pole beside it
    const x = 0.035, z = dz + 0.2, top = floor + 0.96; soft(g, at(x, (floor + top) / 2, z), 0.21, top - floor, 0.27, 0.016, C.satin); soft(g, at(x, floor + 0.3, z), 0.225, 0.02, 0.285, 0.006, C.soft); const m = at(x, top + 0.075, z, 0, -0.35); soft(g, m, 0.2, 0.17, 0.22, 0.02, K.coal);
    for (const [q, w] of [[on(m, 0, 0.012, 0.1105), 0.14], [m4.mul(m4.mul(m, m4.rotY(-Math.PI / 2)), m4.translate(0, 0.012, 0.1005)), 0.16]] as const) { board(g, q, -w / 2, -0.05, w / 2, 0.05, C.gloss, 0.0006); framed(g, q, [-w / 2, -0.05, w / 2, 0.05], 0.008, 0.006, C.satin); for (let i = 0; i < 6; i++) turned(g, on(q, -w * 0.36 + i * w * 0.14, -0.038 + 0.004 * (i % 3), 0.0012), [[0.0085, 0], [0.0085, 0.0012], [0, 0.0012]], 12, i % 2 ? C.alloy : C.yellow); }
    soft(g, on(m, 0, 0.092, 0.03), 0.13, 0.02, 0.08, 0.008, C.satin); board(g, m4.mul(on(m, 0, 0.1022, 0.03), m4.rotX(-Math.PI / 2)), -0.045, -0.004, 0.045, 0.004, C.gap, 0.0006); { const d = on(on(m, -0.02, 0.12, -0.06, -0.5, -0.5), 0, 0.03); display(g, d, 0.11, 0.07, 0.008, 0.02, C.soft, C.map); label(g, d, '3.35', 0, 0.01, 0.022, C.lit); print(g, d, -0.04, -0.012, 0.07, 0.01, 2, 0.004, C.street); }
    const p: V3 = [0.17, floor + 1.02, dz + 0.5]; pipe(g, null, [[p[0], floor, p[2]], [p[0], H, p[2]]], 0.0165, C.yellow, 12); const q = at(p[0] + 0.03, p[1], p[2], -0.3, 1.1); soft(g, on(q, 0, 0, 0.03), 0.13, 0.17, 0.05, 0.014, C.soft); board(g, q, -0.05, 0.01, 0.05, 0.07, C.map, 0.0556); label(g, q, 'TAP HERE', 0, 0.04, 0.011, C.lit, 0.0562); ring(g, on(q, 0, -0.035, 0.0552), 0.022, 0.003, 0.002, K.white, 20); }
  { // the shield: clear plastic in a frame, its lower half solid; and the wall behind the seat
    const [z, solid, x1] = h.c.wall!, low = solid - 0.44, back = at(0, 0, z, 0, Math.PI), side = at(-0.17, 0, 0, 0, -Math.PI / 2), z0 = hz - 0.28; soft(g, at((-W + x1) / 2, (floor + low) / 2, z), W + x1, low - floor, 0.035, 0.01, K.ash); framed(g, back, [-x1, low + 0.02, W - 0.02, 2.2], 0.03, 0.035, C.satin); for (let i = 0; i < 2; i++) board(g, back, 0.42 + i * 0.3, low + 0.05, 0.424 + i * 0.3, 2.17, K.edge, 0.001);
    soft(g, at(-0.17, floor + 0.52, (z0 + z) / 2), 0.03, 0.72, z - z0 - 0.04, 0.008, K.ash); framed(g, side, [z0, floor + 0.9, z - 0.03, 1.74], 0.022, 0.024, C.satin); soft(g, at(-0.188, floor + 0.86, z0 + 0.08), 0.016, 0.03, 0.09, 0.006, C.soft); }
  { // over the windscreen: what the sign outside says, the keys to change it, the radio of the line
    const z = h.pane(H - 0.13) + 0.25, m = at(0, H - 0.125, z, 0.3); soft(g, at(0, H - 0.11, z - 0.13), 2 * W - 0.04, 0.24, 0.24, 0.02, K.ash); { const q = on(m, -hx + 0.02, -0.005, 0.004); display(g, q, 0.42, 0.075, 0.016, 0.02, C.soft); label(g, q, '21 HARBOUR', -0.035, 0, 0.036, K.amber, 0.0012, 0.17); label(g, q, 'N', 0.182, 0, 0.026, K.amber, 0.0012); } keys(g, on(m, -0.27, -0.004, 0.004), 4, 3, 0.027, 0.027, 0.022, 0.021, C.soft); { const q = on(m, -0.11, 0.004, 0.004); display(g, q, 0.12, 0.06, 0.01, 0.02, C.soft, C.map); label(g, q, 'STOP 14', 0, 0.013, 0.012, C.lit); label(g, q, '+1 MIN', 0, -0.012, 0.011, K.green); } speaker(g, on(m, 0.04, 0, 0.003), 0.045, C.soft); buttons(g, on(m, 0.2, 0, 0.003), 4, 2, 0.05, 0.05, 0.011, [K.green, K.red, K.white, K.amber]); for (const x of [-1.08, 0.36, 0.9]) bolt(g, on(m, x, 0.07, 0.002), 0.005); }
  { // the blind against the sun, pulled down a little
    const y0 = 2.215, y1 = H - 0.26, x = -0.63, w = 0.9, z = (y: number): number => h.pane(y) + 0.05; soft(g, at(x, y1, z(y1) + 0.025), w + 0.05, 0.045, 0.045, 0.012, C.hard); g.use(C.dark).quad([x - w / 2, y0, z(y0)], [x + w / 2, y0, z(y0)], [x + w / 2, y1, z(y1)], [x - w / 2, y1, z(y1)]); soft(g, at(x, y0, z(y0)), w + 0.01, 0.018, 0.012, 0.004, C.satin); pipe(g, null, [[x + 0.3, y0, z(y0) + 0.006], [x + 0.3, y0 - 0.07, z(y0) + 0.01]], 0.0015, C.weave, 4); peg(g, m4.mul(at(x + 0.3, y0 - 0.07, z(y0) + 0.01), m4.rotX(Math.PI / 2)), 0.009, 0.018, C.red, 10); }
  pipe(g, null, [[-1.06, H - 0.24, h.pane(H) + 0.28], [-1.05, 2.32, -5.62], [-0.98, 2.2, -5.45], [-0.9, 2.135, -5.35]], 0.0065, C.satin, 10); turned(g, m4.mul(at(-0.885, 2.125, -5.335), m4.mul(m4.rotY(0.7), m4.rotX(0.9))), [[0.008, -0.03], [0.0165, -0.012], [0.019, 0.012], [0.013, 0.027], [0, 0.031]], 16, C.soft);
  mirror(g, { ...h, H: TOP }, 0.32, 0.13, -0.09);
}

/** Front and side walls beside the driver, and the door for those who get in. */
function front(g: Geo, h: Hull): void {
  const { H, W, floor, sill, zs, dy } = h, z0 = h.pane(floor), x = W - 0.035;
  tiled(g, K.ash, [-W, floor, z0 + 0.1], [W, floor, z0 + 0.1], [W, dy, zs + 0.06], [-W, dy, zs + 0.06], 14, 2); soft(g, at(0.63, dy - 0.05, zs + 0.13), 1.16, 0.09, 0.2, 0.03, C.hard); soft(g, at(0.63, floor + 0.05, z0 + 0.14), 1.16, 0.1, 0.1, 0.02, C.soft); louvre(g, at(0.63, floor + 0.3, z0 + 0.103), 0.5, 0.1, 6, C.satin, C.soft);
  surround(g, x, NOSE, 0.92, H + 0.004); for (const s of [-1, 1]) { const z = s < 0 ? -4.48 : -4.35; side(g, s, x, [NOSE - 0.015, z, s < 0 ? sill : floor, H], s < 0 ? K.ash : C.hard); soft(g, at(s * (W - 0.05), (floor + H) / 2, z), 0.07, H - floor, 0.07, 0.016, K.ash); }
  // left: a window that slides, under it the wall
  sheet(g, -1, x, floor, sill, zs, -4.48, K.ash); soft(g, at(-W + 0.045, sill, -5.03), 0.08, 0.035, 1.12, 0.012, C.soft); soft(g, at(-W + 0.028, 1.72, -5.02), 0.02, 0.1, 0.025, 0.006, C.soft);
  // right: two leaves with long panes, each with its bar; the light over the step
  board(g, flank(1, x, 0, 0), 4.942, floor + 0.02, 4.948, TOP, C.gap, 0.0012); for (const [a, b, t] of [[-5.5, -4.945, 0.93], [-4.945, -4.39, 0.07]] as const) { pipe(g, null, bow([W - 0.06, floor + 0.62, mix(a, b, t)], [W - 0.06, floor + 1.5, mix(a, b, t)], -0.07), 0.0155, C.yellow, 10); }
  soft(g, at(W - 0.1, TOP + 0.09, -4.945), 0.14, 0.13, 1.06, 0.03, K.ash); board(g, m4.mul(at(W - 0.1, TOP + 0.024, -4.945), m4.rotX(Math.PI / 2)), -0.04, -0.4, 0.04, 0.4, K.legend, 0.001); soft(g, at(0.72, floor + 0.004, -4.945), 0.96, 0.01, 1, 0.003, K.rubber); soft(g, at(W - 0.1, floor + 0.008, -4.945), 0.05, 0.012, 1.02, 0.004, C.yellow);
}

/** The long room behind: windows, seats, poles, rails with loops. */
function hall(g: Geo, h: Hull): void {
  const { H, W, floor, sill, zt, zs, hz, rear } = h, [step, half] = h.c.hall!, [d0, d1, , up] = h.c.gate!, x = W - 0.035, from = (s: number): number => (s < 0 ? -4.48 : -4.35), stair = d1 + 0.1, D = [0.93, 2.2] as const;
  const level = (k: number, w: number, y: number, a: number, b: number): void => tiled(g, k, [-w, y, b], [w, y, b], [w, y, a], [-w, y, a], 14, a < -5 ? 6 : 1); for (const [a, b, w] of [[zs, WHEELS[0][0], W], [...WHEELS[0], W - 0.49], [WHEELS[0][1], WHEELS[1][0], W], [...WHEELS[1], W - 0.49], [WHEELS[1][1], zt, W]] as const) level(C.gap, w, floor, a, b); level(K.rubber, 0.42, floor + 0.003, -4.4, d1); for (const [a, b, w] of [[stair, WHEELS[1][0], W], [...WHEELS[1], W - 0.49], [WHEELS[1][1], zt, W]] as const) level(K.rubber, w, floor + up, a, b); g.use(K.rubber).quad([-W, floor, stair], [W, floor, stair], [W, floor + up, stair], [-W, floor + up, stair]); soft(g, at(0, floor + up, stair + 0.01), 2 * W, 0.014, 0.04, 0.004, C.yellow);
  tiled(g, K.pale, [-W, H, zs], [W, H, zs], [W, H, zt], [-W, H, zt], 14, 12); for (const u of [-0.5, 0.5]) soft(g, at(u, H - 0.01, (zt - 4.3) / 2), 0.12, 0.03, zt + 4.2, 0.01, K.legend);
  for (const s of [-1, 1]) { // the slope between window and ceiling, with cards in it
    const a = [s * x, TOP + 0.02] as const, b = [s * (x - 0.3), H - 0.015] as const, q: [V3, V3, V3, V3] = [[...a, zt], [...a, from(s)], [...b, from(s)], [...b, zt]]; g.use(K.white); if (s < 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); { const e: [V3, V3, V3] = [[...a, from(s)], [...b, from(s)], [s * x, H, from(s)]], v = (s > 0 ? e : [e[0], e[2], e[1]]).map((p) => g.v(p as V3, [0, 0, -1], p[0]!, p[1]!)) as [number, number, number]; g.use(K.ash); g.tri(...v); }
    for (let i = 0; i < 6; i++) { const m = m4.mul(m4.translate(s * (x - 0.15), (a[1] + b[1]) / 2, mix(-3.65, zt - 0.9, i / 5)), m4.mul(m4.rotY(s < 0 ? Math.PI / 2 : -Math.PI / 2), m4.rotX(0.88))); board(g, m, -0.36, -0.115, 0.36, 0.115, [K.blue, K.orange, K.paper, K.lime, C.red, K.blue][(i + (s > 0 ? 2 : 0)) % 6]!, 0.004); board(g, m, -0.3, -0.02, 0.05, 0.06, K.white, 0.005); print(g, m, -0.3, -0.05, 0.4, 0.024, 2, 0.01, K.white, 0.005); }
  }
  for (const s of [-1, 1]) {
    side(g, s, x, [from(s), s < 0 ? zt : D[0], sill, TOP + 0.05], K.ash); if (s > 0) { side(g, s, x, [D[0], D[1], floor, TOP + 0.13], C.hard); side(g, s, x, [D[1], zt, sill, TOP + 0.05], K.ash); }
    for (const [a, b] of s < 0 ? [[from(s), zt]] : [[from(s), D[0]], [D[1], zt]]) { sheet(g, s, x, floor, sill, a!, b!, K.ash); soft(g, at(s * (x - 0.005), sill, (a! + b!) / 2), 0.05, 0.03, b! - a!, 0.01, C.soft); }
    if (s > 0) { const mid = (D[0] + D[1]) / 2; board(g, flank(1, x, 0, 0), -mid - 0.003, floor + 0.02, -mid + 0.003, TOP - 0.02, C.gap, 0.0012); for (const z of [mid - 0.03, mid + 0.03]) pipe(g, null, bow([x - 0.002, floor + 0.7, z], [x - 0.002, floor + 1.5, z], -0.07), 0.0155, C.yellow, 8); soft(g, at(x - 0.04, TOP + 0.04, mid), 0.12, 0.12, D[1] - D[0], 0.03, K.ash); }
    const wide = panes(s, from(s), zt).map((l) => l.map((p) => p[0])).map((l) => [Math.min(...l), Math.max(...l)] as const); for (let i = 0; i + 1 < wide.length; i++) { const z = (wide[i]![1] + wide[i + 1]![0]) / 2; if (s > 0 && z > D[0] - 0.05 && z < D[1] + 0.1) continue; soft(g, at(s * (x + 0.005), (sill + TOP + 0.03) / 2, z), 0.05, TOP + 0.03 - sill, 0.062, 0.012, K.ash); const m = flank(s, x - 0.02, 1.62, z); soft(g, on(m, 0, 0, 0.008), 0.06, 0.09, 0.022, 0.006, C.yellow); push(g, on(m, 0, 0.008, 0.019), 0.014, C.red, C.satin); }
    for (const [a, b] of WHEELS) { const i = s * (W - 0.49), o = s * (W - 0.03), y = floor + 0.68, q: [V3, V3, V3, V3] = [[i, floor, b], [i, floor, a], [i, y, a], [i, y, b]]; g.use(K.ash).quad([Math.min(i, o), y, b], [Math.max(i, o), y, b], [Math.max(i, o), y, a], [Math.min(i, o), y, a]); if (s > 0) g.quad(q[1], q[0], q[3], q[2]); else g.quad(...q); for (const [z, u, v] of [[a, Math.max(i, o), Math.min(i, o)], [b, Math.min(i, o), Math.max(i, o)]] as const) g.quad([u, floor, z], [v, floor, z], [v, y, z], [u, y, z]); soft(g, at(i, y, (a + b) / 2), 0.02, 0.02, b - a, 0.008, C.satin); } // (over the wheels: seen from the hall only, from the street the wheel arches are open)
    const u = s * 0.4, y = H - 0.19; pipe(g, null, [[u, y, -4.1], [u, y, zt - 0.25]], 0.0155, C.yellow, 8); for (let z = -4; z < zt; z += 1.7) pipe(g, null, [[u, H, z], [u, y, z]], 0.011, C.satin, 6); for (let i = 0; i < 9; i++) { const z = -3.7 + i * 0.9; soft(g, at(u, y - 0.085, z), 0.026, 0.17, 0.004, 0.0015, C.soft); pipe(g, null, Array.from({ length: 9 }, (_, j): V3 => { const a = (j / 8) * 2 * Math.PI; return [u + Math.sin(a) * 0.045, y - 0.215 + Math.cos(a) * 0.05, z]; }), 0.0065, C.soft, 5); }
  }
  g.use(K.ash).quad([W, floor, zt], [-W, floor, zt], [-W, H, zt], [W, H, zt]); { const m = at(0, 0, zt, 0, Math.PI), pane = [-0.85, sill + 0.05, 0.85, 2.2] as const; board(g, m, ...pane, C.gloss, 0.002); framed(g, m, pane, 0.05, 0.03, C.soft); }
  for (let i = 0, z = hz + rear; z < zt - 0.3; z += step, i++) for (const s of [-1, 1]) {
    if (s > 0 && z > d0 - 0.45 && z < d1 + 0.3) continue; const high = (z > -3.9 && z < -2.5) || z > d1, y = floor + (high ? 0.72 : 0.45), inner = s * (half - 0.41);
    for (const e of [-1, 1]) { const u = s * half + e * 0.205; soft(g, at(u, y, z - 0.05, 0.07), 0.39, 0.055, 0.42, 0.022, K.blue); soft(g, at(u, y + 0.33, z + 0.19, 0.14), 0.39, 0.6, 0.05, 0.022, K.blue); soft(g, at(u, y + 0.3, z + 0.158, 0.14), 0.31, 0.44, 0.02, 0.008, C.cloth, 'Z'); } if (!high) soft(g, at(s * half, floor + 0.21, z), 0.06, 0.42, 0.3, 0.012, C.satin);
    pipe(g, null, [[inner, y + 0.3, z + 0.22], [inner, y + 0.62, z + 0.265], [inner + s * 0.05, y + 0.68, z + 0.275], [inner + s * 0.3, y + 0.68, z + 0.275]], 0.014, C.yellow, 7); if (i % 2 === (s > 0 ? 1 : 0)) { pipe(g, null, [[inner, y + 0.6, z + 0.265], [inner, H - 0.02, z + 0.265]], 0.0155, C.yellow, 8); const m = at(inner, 1.5, z + 0.265, 0, Math.PI + s * 0.5); soft(g, on(m, 0, 0, 0.018), 0.05, 0.1, 0.034, 0.01, C.yellow); push(g, on(m, 0, 0.008, 0.035), 0.0135, C.red, C.satin); }
  }
  for (const z of [-2.2, 0.3]) lampUnit(g, m4.mul(at(0, H - 0.012, z), m4.rotX(Math.PI / 2)), 0.3, 0.3, K.ash); const z = h.c.wall![0] + 0.03; grab(g, [-0.36, floor + 0.95, z], [-0.9, floor + 0.95, z], [0, 0, 0.05], 0.014, C.yellow);
}

export const BUS: Room = { body: bus, wheel: () => rimOf({ thick: 0.0138, wide: 0.032, hub: 0.052, spokes: [0.12, Math.PI - 0.12, Math.PI / 2], collar: C.satin }), dials: busDials };
