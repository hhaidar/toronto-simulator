/**
 * Plates for parking as they hang along Toronto's kerbs: "curb|kind|hours, lines with ;|l, r or b|how long", 0.3 m wide. A ring with a P or an
 * octagon under its bar and the hours in black, the arrows in the lower corners with the days between them; what is allowed is green. Drawn from scratch.
 */
import { at, fit, put, rr, type G } from './draw.ts';
import { BOLD, line, sheet, type Bit } from './road-kit.ts';
import { area, BLACK, plate, ring, rod, rows, spot, sym, type Paint } from './traffic-art.ts';

const RED = '#b8141f', GREEN = '#0b6b3a', WHITE = '#f5f5f1';
/** "7:30 – 9:30 AM": the letters after the numbers are smaller. */
const time = (t: string, cap: number): Bit[] => t.split(/(AM|PM|NOON)/).filter((q) => q.trim()).map((q) => ({ t: q.trim(), f: BOLD, cap: /^(AM|PM|NOON)$/.test(q) ? cap * 0.72 : cap }));
const letter = (g: G, c: string, h: number): void => { put(g, at(fit('P', BOLD, h, h, 0.9), 0, 0), { fill: c }); };
/** Arrows in the lower corners, y = their middle; `d` = l, r or b(oth). */
function ways(g: G, W: number, y: number, m: number, d: string, c: string): void { for (const [k, s] of [['l', -1], ['r', 1]] as const) if (d === k || d === 'b') sym(g, W / 2 + s * 0.123 * m, y * m, m, () => { rod(g, [[-s * 0.054, 0], [-s * 0.012, 0]], 0.0115, c); area(g, [[0, 0], [-s * 0.026, -0.0155], [-s * 0.026, 0.0155]], c); }); }
/** The thin line inside the edge. */
const rim = (g: G, W: number, H: number, m: number, c: string): void => { g.strokeStyle = c; g.lineWidth = 0.0062 * m; rr(g, 0.0095 * m, 0.0095 * m, W - 0.019 * m, H - 0.019 * m, 0.0165 * m); g.stroke(); };
/** Words that say who or what: colour, then the lines with their height. */
const WORDS: Record<string, readonly (readonly [string, number, string?])[]> = {
  nostand: [['NO', 0.044, RED], ['STANDING', 0.044, RED]], taxi: [['NO STANDING', 0.027, RED], ['EXCEPT', 0.021], ['TAXICABS', 0.036]], coach: [['NO STANDING', 0.027, RED], ['EXCEPT', 0.021], ['BUSES', 0.04]], share: [['NO STANDING', 0.027, RED], ['EXCEPT', 0.021], ['CAR SHARE', 0.03], ['VEHICLES', 0.024]], deliver: [['NO STANDING', 0.027, RED], ['EXCEPT', 0.021], ['DELIVERY', 0.03], ['VEHICLES', 0.024]],
  schoolbus: [['SCHOOL BUS', 0.034], ['LOADING', 0.034], ['ZONE', 0.034]], pickup: [['PASSENGER', 0.032], ['LOADING', 0.032], ['ZONE', 0.032]], load: [['COMMERCIAL', 0.031], ['LOADING', 0.031], ['ZONE', 0.031]], charge: [['NO PARKING', 0.027, RED], ['EXCEPT', 0.021], ['ELECTRIC', 0.03], ['VEHICLES', 0.024], ['CHARGING', 0.024]],
};
const SPAN = /^(MON|TUE|WED|THU|FRI|SAT|SUN)( [–&] (MON|TUE|WED|THU|FRI|SAT|SUN))*$/;

export const CURB: Record<string, Paint> = {
  curb: plate(([kind, hours = '', d = 'b', most = '']) => (g, W, H, m) => {
    const good = kind === 'park' || kind === 'pay', ink = good ? GREEN : BLACK, l = hours ? hours.split(';') : [], h = H / m, words = WORDS[kind!]; sheet(g, W, H, m, WHITE, '', 0.024); rim(g, W, H, m, ink); let y = 0.03;
    // what it says
    if (words) { y = kind === 'nostand' ? 0.05 : 0.036; rows(g, W, m, y, words, BLACK, 0.013, 0.86, BOLD, 0.026); y += words.reduce((a, w) => a + w[1] + 0.013, 0) + 0.004; }
    else if (kind === 'pay') { sym(g, W / 2, 0.112 * m, m, () => { spot(g, 0, 0, 0.078, GREEN); letter(g, WHITE, 0.104); }); y = 0.212; }
    else { const R = l.length > 3 ? 0.076 : h < 0.4 ? 0.094 : 0.087; sym(g, W / 2, (R + 0.032) * m, m, () => (good ? (() => { g.strokeStyle = GREEN; g.lineWidth = R * 0.18; g.beginPath(); g.arc(0, 0, R * 0.905, 0, 7); g.stroke(); letter(g, BLACK, R * 1.12); })() : ring(g, R, () => { if (kind === 'nostop') { g.fillStyle = BLACK; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6); } g.closePath(); g.fill(); } else letter(g, BLACK, R * 1.12); }))); y = R * 2 + 0.05; }
    // when, the days last and between the arrows where they fit
    const days = l.length > 1 && SPAN.test(l.at(-1)!) && l.filter((t) => /MON|TUE|WED|THU|FRI|SAT|SUN/.test(t)).length === 1 ? l.pop()! : '', foot = h - 0.041; if (kind === 'pay') l.unshift('PAY'); if (most) { const n = most.replace(/ (HR|MIN)$/, (_, u: string) => ` ${u} MAX`), who = /^\d+$/.test(most) ? `${most} ${most === '1' ? 'CAB' : 'CABS'}` : n; if (kind === 'park') l.unshift(n.replace(' MAX', '')); else l.push(who); }
    const room = foot - 0.026 - y, gap = 0.0125, cap = Math.min(0.0285, (room - gap * Math.max(0, l.length - 1)) / Math.max(1, l.length)); let v = y + Math.max(0, (room - l.length * cap - Math.max(0, l.length - 1) * gap) / 2);
    for (const t of l) { v += cap; line(g, time(t, cap * m), 0.012 * m, W / 2, v * m, W - 0.05 * m, 0.86, ink); v += gap; }
    if (days) line(g, [{ t: days, f: BOLD, cap: 0.0205 * m }], 0, W / 2 + (d === 'l' ? 0.03 : d === 'r' ? -0.03 : 0) * m, (foot + 0.01) * m, (d === 'b' ? 0.125 : 0.18) * m, 0.84, ink); ways(g, W, foot, m, d, ink);
  }, WHITE, 300),
  /** below the plates of the main streets: what is in the way at the rush hour is taken away */
  towaway: plate(() => (g, W, H, m) => { sheet(g, W, H, m, WHITE, '', 0.018); rim(g, W, H, m, RED); sym(g, 0.086 * m, 0.08 * m, m, () => { g.scale(0.54, 0.54); area(g, [[-0.1, 0.02], [-0.1, -0.012], [0.02, -0.012], [0.02, -0.062], [0.068, -0.062], [0.096, -0.02], [0.118, -0.014], [0.118, 0.02]], RED); rod(g, [[-0.07, -0.012], [0.004, -0.076], [0.02, -0.07]], 0.013, RED); rod(g, [[-0.07, -0.012], [-0.104, -0.03], [-0.104, -0.004]], 0.009, RED); for (const x of [-0.062, 0.08]) { spot(g, x, 0.024, 0.024, WHITE); spot(g, x, 0.024, 0.017, RED); } }); line(g, [{ t: 'TOW-AWAY', f: BOLD, cap: 0.026 * m }], 0, 0.217 * m, 0.064 * m, 0.13 * m, 0.84, RED); line(g, [{ t: 'ZONE', f: BOLD, cap: 0.026 * m }], 0, 0.217 * m, 0.108 * m, 0.13 * m, 0.84, RED); }, WHITE, 300),
  snowroute: plate(() => (g, W, H, m) => { sheet(g, W, H, m, WHITE, '', 0.024); rim(g, W, H, m, BLACK); sym(g, W / 2, 0.11 * m, m, () => { spot(g, 0, 0, 0.076, BLACK); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); rod(g, [[0, 0], [0, -0.06]], 0.008, WHITE); for (const s of [-1, 1]) rod(g, [[0, -0.034], [s * 0.016, -0.05]], 0.007, WHITE); } }); rows(g, W, m, 0.208, [['SNOW ROUTE', 0.034, RED], ['NO PARKING', 0.022], ['DURING MAJOR', 0.019], ['SNOW STORM', 0.019], ['CONDITION', 0.019]], BLACK, 0.0145, 0.86, BOLD, 0.026); rows(g, W, m, 0.39, [['TOW-AWAY ZONE', 0.02, RED]], RED, 0.01, 0.86, BOLD, 0.03); }, WHITE, 300),
};
