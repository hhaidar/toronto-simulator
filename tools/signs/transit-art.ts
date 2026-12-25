/**
 * Paints the signs of public transport: the narrow strips at the stops with the numbers of the lines that call there, names on the shelters and over the stairs
 * to the subway, boxes of the railways at Union Station. Colours and order follow the real ones; the companies are written in plain letters, their
 * emblems are not copied.
 */
import { rr, type Face, type G } from './draw.ts';
import { BOLD, bolts, make, sheet, txt, wear, type RoadPicture } from './road-kit.ts';

const RED = '#d0202b', WHITE = '#f7f7f3', INK = '#17181b', NIGHT = '#1b4f9c', YELLOW = '#f8c300', DARK = '#141416', BLUE = '#1c56a4', SANS = (w: number, ls = 0, up = false): Face => ({ f: 'jost', w, ls, up }), WIDE: Face = { f: 'archivo', w: 800, st: 'expanded', ls: 0.02 };
/** Numbers on solid red: the ten-minute network, with a car at least that often all day (list of the TTC, January 2026). The 503 is on
 * the list too, but the signs on King Street give it the frame. */
const TEN = new Set(['29', '63', '94', '501', '504', '505', '506', '509', '510', '511', '512']);
const box = (g: G, x: number, y: number, w: number, h: number, r: number, c: string): void => { g.fillStyle = c; rr(g, x, y, w, h, r); g.fill(); };
const poly = (g: G, c: string, p: readonly (readonly [number, number])[]): void => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
/** Text that starts at x, `h` = height of a capital, squeezed into w. */
function left(g: G, t: string, f: Face, c: string, x: number, cy: number, w: number, h: number): void { g.save(); g.font = `${f.w ?? 400} ${h / 0.7}px ${f.f}`; const m = Math.min(w, g.measureText(t).width * (1 + (f.ls ?? 0) * 0.9)); g.restore(); txt(g, t, f, c, x + m / 2, cy, m, h * 1.35); }
/** Front of a streetcar or a bus, `s` high. */
function front(g: G, x: number, y: number, s: number, tram: boolean, body: string, glass: string): void {
  const w = s * (tram ? 0.62 : 0.74); box(g, x - w / 2, y - s * (tram ? 0.36 : 0.42), w, s * (tram ? 0.74 : 0.8), s * 0.1, body); box(g, x - w * 0.4, y - s * 0.17, w * 0.8, s * 0.3, s * 0.04, glass); box(g, x - w * 0.34, y - s * (tram ? 0.31 : 0.36), w * 0.68, s * 0.08, s * 0.02, glass); for (const q of [-1, 1]) { g.fillStyle = glass; g.beginPath(); g.arc(x + q * w * 0.32, y + s * 0.25, s * 0.045, 0, 7); g.fill(); }
  if (tram) { g.strokeStyle = body; g.lineWidth = s * 0.045; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - w * 0.22, y - s * 0.5); g.lineTo(x + w * 0.22, y - s * 0.5); g.moveTo(x, y - s * 0.5); g.lineTo(x, y - s * 0.34); g.moveTo(x - w * 0.6, y + s * 0.47); g.lineTo(x + w * 0.6, y + s * 0.47); g.stroke(); } else for (const q of [-1, 1]) box(g, x + q * w * 0.32 - s * 0.06, y + s * 0.3, s * 0.12, s * 0.18, s * 0.03, body);
}
/** White person in a wheelchair on blue. */
function chair(g: G, x: number, y: number, s: number): void { box(g, x - s / 2, y - s / 2, s, s, s * 0.1, BLUE); g.save(); g.translate(x, y); g.scale(s / 40, s / 40); g.fillStyle = g.strokeStyle = '#ffffff'; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.arc(-2, -13, 3.2, 0, 7); g.fill(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(-2, -8); g.lineTo(-1, 3); g.lineTo(7, 3); g.lineTo(11, 12); g.stroke(); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-1.6, -3); g.lineTo(6, -3); g.stroke(); g.beginPath(); g.arc(-1, 5, 8.6, 0.5, 3.9); g.stroke(); g.restore(); }
const moon = (g: G, x: number, y: number, r: number, c: string, bg: string): void => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(x + r * 0.5, y - r * 0.28, r * 0.86, 0, 7); g.fill(); };
/** The company's name in white on red: only letters, in a box with round corners. */
const ttc = (g: G, x: number, y: number, w: number, h: number, bg = RED, c = WHITE): void => { box(g, x, y, w, h, h * 0.16, bg); txt(g, 'TTC', WIDE, c, x + w / 2, y + h / 2, w * 0.78, h * 0.52); };
/** Yellow disc of Line 1. */
const one = (g: G, x: number, y: number, r: number): void => { g.fillStyle = YELLOW; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); txt(g, '1', BOLD, INK, x, y, r * 1.2, r * 1.12); };
const plane = (g: G, x: number, y: number, s: number, c: string): void => { g.save(); g.translate(x, y); g.scale(s / 50, s / 50); poly(g, c, [[0, -22], [4, -17], [4, -6], [26, 6], [26, 11], [4, 5], [3, 15], [9, 20], [9, 23], [0, 20], [-9, 23], [-9, 20], [-3, 15], [-4, 5], [-26, 11], [-26, 6], [-4, -6], [-4, -17]]); g.restore(); };

const NUM: Face = { f: 'overpass', w: 800 }, EXPRESS = '#00843d', PALE = '#cfe3f6';
/** Frame with round corners. */
const frame = (g: G, x: number, y: number, w: number, h: number, r: number, line: number, c: string): void => { g.strokeStyle = c; g.lineWidth = line; rr(g, x + line / 2, y + line / 2, w - line, h - line, r - line / 2); g.stroke(); };
/** Size of the strip at a stop in metres. */
const STRIP = [0.2, 1.16] as const;
/**
 * ttc|stop|numbers with commas, ttc|tram or ttc|bus without any, ttc|shuttle|direction, ttc|wheel: a narrow strip, red at the head and the foot. Every line has a
 * box with its number and nothing else: solid red for the ten-minute network, a red frame for the others, green for an express, a blue frame and
 * the crescent for the Blue Night. A stop where only night buses call is blue.
 */
function strip([mode, list = '']: string[], id: string): RoadPicture {
  return make(id, ...STRIP, 400, true, WHITE, (g, W, H, m, q) => {
    const rows = mode === 'stop' ? list.split(',') : [], owl = rows.length > 0 && rows.every((n) => /^3\d\d$/.test(n)), tone = mode === 'wheel' || owl ? BLUE : RED, head = 0.15 * m, foot = 0.17 * m, cx = W / 2;
    sheet(g, W, H, m, WHITE, '', 0.012); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tone; g.fillRect(0, 0, W, head); g.fillRect(0, H - foot, W, foot); g.restore(); txt(g, 'TTC', WIDE, WHITE, cx, head * 0.5, W * 0.62, head * 0.3); g.fillStyle = WHITE; g.fillRect(W * 0.12, head * 0.76, W * 0.76, head * 0.035);
    let y = head + 0.028 * m; const bw = 0.158 * m, bh = 0.078 * m, x = cx - bw / 2, r = 0.011 * m, line = 0.0032 * m;
    for (const n of rows) {
      const night = /^3\d\d$/.test(n), fast = /^9\d\d$/.test(n), full = fast || TEN.has(n), c = night ? BLUE : fast ? EXPRESS : RED; if (full) box(g, x, y, bw, bh, r, c); else frame(g, x, y, bw, bh, r, line, c);
      txt(g, n, NUM, full ? WHITE : c, night ? cx - bw * 0.12 : cx, y + bh * 0.52, bw * (night ? 0.62 : n.length > 2 ? 0.76 : 0.52), bh * 0.62); if (night) moon(g, x + bw * 0.84, y + bh * 0.5, bh * 0.18, BLUE, WHITE); y += bh + 0.013 * m;
    }
    if (mode === 'tram' || mode === 'bus') front(g, cx, head + 0.16 * m, 0.13 * m, mode === 'tram', INK, WHITE);
    if (mode === 'shuttle') { box(g, x, y, bw, 0.2 * m, r, YELLOW); txt(g, 'Shuttle', BOLD, INK, cx, y + 0.03 * m, bw * 0.84, 0.03 * m); txt(g, 'Stop', BOLD, INK, cx, y + 0.062 * m, bw * 0.6, 0.03 * m); g.fillStyle = WHITE; g.beginPath(); g.arc(cx, y + 0.132 * m, 0.045 * m, 0, 7); g.fill(); txt(g, '1', BOLD, INK, cx, y + 0.134 * m, 0.05 * m, 0.055 * m); y += 0.235 * m; const way: Record<string, string> = { N: 'Northbound', S: 'Southbound', E: 'Eastbound', W: 'Westbound' }; txt(g, list || 'N', BOLD, INK, cx, y + 0.035 * m, bw * 0.6, 0.07 * m); txt(g, way[list] ?? '', BOLD, INK, cx, y + 0.095 * m, bw * 0.96, 0.024 * m); }
    if (mode === 'wheel') { front(g, cx, y + 0.07 * m, 0.11 * m, false, BLUE, WHITE); chair(g, cx, y + 0.19 * m, 0.09 * m); txt(g, 'WHEEL-TRANS', BOLD, BLUE, cx, y + 0.265 * m, bw, 0.026 * m); [...'STOP'].forEach((c, i) => txt(g, c, BOLD, BLUE, cx, y + (0.335 + i * 0.075) * m, bw * 0.5, 0.062 * m)); }
    // below: a round sign with a bus, how to ask for the next car by telephone, and who can board
    const low = H - foot; if (rows.length < 6 && mode !== 'wheel') { g.fillStyle = BLUE; g.beginPath(); g.arc(cx, low - 0.112 * m, 0.024 * m, 0, 7); g.fill(); front(g, cx, low - 0.112 * m, 0.03 * m, false, WHITE, BLUE); }
    if (mode !== 'wheel') { box(g, x * 0.8, low - 0.072 * m, W - x * 1.6, 0.024 * m, 0.002 * m, INK); txt(g, 'Next vehicle', BOLD, WHITE, cx, low - 0.0598 * m, bw * 0.8, 0.0135 * m); txt(g, 'Text stop number to 898882', BOLD, INK, cx, low - 0.034 * m, bw * 1.08, 0.0085 * m); txt(g, 'No smoking within 9 m', BOLD, INK, cx, low - 0.018 * m, bw * 0.9, 0.0085 * m); }
    box(g, W * 0.09, low + foot * 0.34, W * 0.82, foot * 0.34, 0.005 * m, PALE); chair(g, W * 0.22, low + foot * 0.51, foot * 0.25); txt(g, 'Accessible', BOLD, INK, W * 0.61, low + foot * 0.51, W * 0.5, foot * 0.12); wear(g, W, H, m, q, 0.6);
  });
}
/** ttc|airport and ttc|coach: the stops of other companies, a plain sheet. */
function other([mode]: string[], id: string): RoadPicture {
  return make(id, 0.46, 0.76, 240, true, WHITE, (g, W, H, m, q) => {
    const tone = '#2c3e50', air = mode === 'airport', head = H * 0.27; sheet(g, W, H, m, WHITE, '', 0.03); g.save(); g.beginPath(); g.rect(0, 0, W, head); g.clip(); box(g, 0, 0, W, head * 1.4, 0.03 * m, tone); g.restore(); txt(g, air ? 'AIRPORT' : 'COACH', BOLD, WHITE, W / 2, head * 0.54, W * 0.8, head * 0.36);
    if (air) plane(g, W / 2, H * 0.47, W * 0.5, tone); else front(g, W / 2, H * 0.46, H * 0.22, false, tone, WHITE); txt(g, air ? 'SHUTTLE BUS' : 'BUS STOP', BOLD, INK, W / 2, H * 0.69, W * 0.8, H * 0.055); txt(g, air ? 'Billy Bishop Airport' : 'Passengers only', BOLD, INK, W / 2, H * 0.78, W * 0.76, H * 0.034); wear(g, W, H, m, q, 0.7); bolts(g, W, H, m, 0.02);
  });
}
const flag = (a: string[], id: string): RoadPicture => (a[0] === 'airport' || a[0] === 'coach' ? other : strip)(a, id);
/** Over the stairs to the platforms: name of the station in wide white capitals on black. */
const lintel = ([name, kind]: string[], id: string): RoadPicture => make(id, 1.76, 0.34, 220, false, DARK, (g, W, H) => { g.fillStyle = DARK; g.fillRect(0, 0, W, H); ttc(g, H * 0.18, H * 0.2, H * 1.02, H * 0.6); txt(g, name!, SANS(600, 0.12, true), WHITE, W * 0.535, H * 0.5, W * 0.55, H * 0.36); if (kind === 'tram') front(g, W - H * 0.52, H * 0.52, H * 0.62, true, WHITE, DARK); else one(g, W - H * 0.52, H / 2, H * 0.28); });
/** Box on a pole beside it, and before the buildings that a station is reached through. */
const pylon = ([name, kind]: string[], id: string): RoadPicture => make(id, 0.68, 0.74, 230, false, RED, (g, W, H) => { g.fillStyle = RED; g.fillRect(0, 0, W, H); txt(g, 'TTC', WIDE, WHITE, W / 2, H * 0.27, W * 0.74, H * 0.24); g.fillStyle = WHITE; g.fillRect(0, H * 0.52, W, H * 0.2); txt(g, kind === 'tram' ? 'STREETCAR' : 'SUBWAY', BOLD, INK, W * 0.42, H * 0.62, W * (kind === 'tram' ? 0.68 : 0.56), H * 0.11); if (kind === 'tram') front(g, W * 0.88, H * 0.62, H * 0.15, true, INK, WHITE); else one(g, W * 0.85, H * 0.62, H * 0.075); g.fillStyle = DARK; g.fillRect(0, H * 0.72, W, H * 0.28); txt(g, name!, SANS(600, 0.1, true), WHITE, W / 2, H * 0.86, W * 0.86, H * 0.125); });
/** The name of the stop on a shelter: white on a blue strip above the glass, as the shelters of the city have it. */
const band = ([name]: string[], id: string): RoadPicture => make(id, 2.4, 0.098, 260, false, '#1d4f91', (g, W, H) => { g.fillStyle = '#1d4f91'; g.fillRect(0, 0, W, H); left(g, name!, NUM, WHITE, H * 0.7, H * 0.52, W - H * 1.4, H * 0.56); });

/** rail|words|railways|arrow: lit panel of the railways at Union Station. Each has its colour, none its emblem. */
const RAIL: Record<string, [name: string, bg: string, fg: string]> = { GO: ['GO', '#1c7a3e', '#ffffff'], UP: ['UP', '#4a3f38', '#f3a33a'], VIA: ['VIA Rail', '#ffcb05', '#17181b'], TTC: ['TTC', RED, '#ffffff'], BUS: ['Bus Terminal', '#2a2c30', '#ffffff'] };
const rail = ([words, who = '', w = '2.4']: string[], id: string): RoadPicture => make(id, Number(w), 0.42, 200, false, '#1d1e21', (g, W, H) => { g.fillStyle = '#1d1e21'; g.fillRect(0, 0, W, H); let x = W - H * 0.14; for (const k of who.split(',').filter(Boolean).reverse()) { const [t, bg, fg] = RAIL[k] ?? [k, '#444', '#fff'], b = H * (t.length > 4 ? 0.36 * t.length * 0.62 + 0.3 : 1.12); x -= b; box(g, x, H * 0.18, b, H * 0.64, H * 0.08, bg); txt(g, t, t.length > 3 ? BOLD : WIDE, fg, x + b / 2, H * 0.5, b * 0.78, H * 0.3); x -= H * 0.12; } left(g, words!, SANS(600, 0.02), '#ffffff', H * 0.28, H * 0.5, x - H * 0.4, H * 0.32); });

export const TRANSIT: Record<string, (a: string[], id: string) => RoadPicture> = { ttc: flag, lintel, pylon, band, rail };
