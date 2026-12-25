/**
 * Boards of the expressway: "hwy|width|height|exit number|names, lines with ;|note|arrows|how many of them only lead off" (ul, ur instead of arrows: one that points up to that side) and the small one in a fork,
 * "gore|exit number". White on green after the Ontario Traffic Manual, the lanes that only lead off in black on yellow; drawn from scratch.
 */
import { plateSize } from '../../src/world/roadsigns-types.ts';
import type { G } from './draw.ts';
import { BOLD, line, make, NAME, sheet, wear } from './road-kit.ts';
import { area, BLACK, GREEN, sym, WHITE, YELLOW, type Paint } from './traffic-art.ts';

/** Pixels per metre: letters are 38 cm high up there. */
const PPM = 110, BACK = GREEN;
/** An arrow that points down onto its lane, 0.5 m high. */
const down = (g: G, c: string): void => area(g, [[-0.05, -0.25], [0.05, -0.25], [0.05, 0.02], [0.17, -0.06], [0.17, 0.06], [0, 0.25], [-0.17, 0.06], [-0.17, -0.06], [-0.05, 0.02]], c);

export const HIGHWAY: Record<string, Paint> = {
  hwy: ([, , num, names, note, arrows, only], id) => {
    const [w, h] = plateSize(id), slant = arrows === 'ul' ? -1 : arrows === 'ur' ? 1 : 0, n = slant ? 0 : Number(arrows), off = Number(only), text = names!.split(';');
    return make(id, w, h, PPM, true, BACK, (g, W, H, m, q) => {
      sheet(g, W, H, m, BACK, '', 0.1); g.strokeStyle = WHITE; g.lineWidth = 0.035 * m; g.beginPath(); g.roundRect(0.05 * m, 0.05 * m, W - 0.1 * m, H - 0.1 * m, 0.08 * m); g.stroke();
      let y = 0.16; if (num) { line(g, [{ t: `EXIT ${num}`, f: BOLD, cap: 0.24 * m }], 0, W / 2, (y + 0.28) * m, W - 0.4 * m, 0.9, WHITE); g.fillStyle = WHITE; g.fillRect(0.05 * m, (y + 0.4) * m, W - 0.1 * m, 0.022 * m); y += 0.44; }
      for (const t of text) { y += 0.56; line(g, [{ t, f: NAME, cap: 0.36 * m }], 0, W / 2, (y - 0.08) * m, W - 0.4 * m, 0.92, WHITE); }
      if (note) { y += 0.46; line(g, [{ t: note, f: NAME, cap: 0.28 * m }], 0, W / 2, (y - 0.06) * m, W - 0.4 * m, 0.92, WHITE); }
      if (slant) sym(g, W / 2 + slant * 0.25 * m, H - 0.44 * m, m, () => { g.scale(1.15, 1.15); down(g, WHITE); }, Math.PI + slant * 0.8);
      if (!n) { wear(g, W, H, m, q, 1.1); return; }
      const top = H / m - 0.8, each = W / n; // one field for each lane, those that only lead off on the right
      for (let k = 0; k < n; k++) {
        const own = k >= n - off, x = each * (k + 0.5); if (own) { g.fillStyle = YELLOW; g.beginPath(); g.roundRect(each * k + 0.1 * m, top * m, each - 0.2 * m, 0.68 * m, 0.05 * m); g.fill(); }
        if (own) line(g, [{ t: 'EXIT', f: BOLD, cap: 0.26 * m }], 0, x - 0.5 * m, (top + 0.47) * m, 0.85 * m, 0.86, BLACK);
        sym(g, x + (own ? 0.42 * m : 0), (top + 0.34) * m, m, () => down(g, own ? BLACK : WHITE));
      }
      wear(g, W, H, m, q, 1.1);
    });
  },
  gore: ([num], id) => {
    const [w, h] = plateSize(id);
    return make(id, w, h, 180, true, BACK, (g, W, H, m, q) => {
      sheet(g, W, H, m, BACK, WHITE, 0.06); line(g, [{ t: 'EXIT', f: BOLD, cap: 0.2 * m }], 0, W / 2, 0.36 * m, W - 0.2 * m, 0.88, WHITE); line(g, [{ t: num!, f: BOLD, cap: 0.22 * m }], 0, W / 2, 0.7 * m, W - 0.2 * m, 0.88, WHITE);
      sym(g, W / 2, 0.96 * m, m, () => area(g, [[-0.035, -0.17], [0.035, -0.17], [0.035, 0.05], [0.13, -0.03], [0.13, 0.05], [0, 0.17], [-0.13, 0.05], [-0.13, -0.03], [-0.035, 0.05]], WHITE), (-3 * Math.PI) / 4); wear(g, W, H, m, q, 1.1); // up and to the right
    });
  },
};
