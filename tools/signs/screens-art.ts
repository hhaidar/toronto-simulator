/**
 * Paints the artwork page of the LED boards: product pictures in full colour, lettering as white masks in the three channels.
 * Positions and sizes come from SCREEN_ART in src/world/screens.ts. Runs in headless Chrome (see build.ts).
 */
import { rng } from '../../src/core/geo.ts';
import { SCREEN_ART, SCREENS_PAGE, type ArtCell } from '../../src/world/screens.ts';
import { canvas, covers, inkOf, setCase, setFont, type G, type Rand } from './draw.ts';
import { DOTS, FIGURES, FLAPS, WORDS } from './screens-words.ts';

type Paint = (g: G, w: number, h: number, r: Rand) => void;
const TAU = Math.PI * 2;
const lin = (g: G, x0: number, y0: number, x1: number, y1: number, ...s: [number, string][]) => { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [t, c] of s) q.addColorStop(t, c); return q; };
const rad = (g: G, x: number, y: number, r0: number, r1: number, ...s: [number, string][]) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); for (const [t, c] of s) q.addColorStop(t, c); return q; };
const oval = (g: G, x: number, y: number, a: number, b: number, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); };
/** Fill a path, then paint inside it. */
const within = (g: G, p: Path2D, base: string | CanvasGradient, f?: () => void) => { g.save(); g.fillStyle = base; g.fill(p); if (f) { g.clip(p); f(); } g.restore(); };
const stroke = (g: G, p: Path2D, c: string | CanvasGradient, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); };
const soft = (g: G, blur: number, f: () => void) => { g.save(); g.filter = `blur(${blur}px)`; f(); g.restore(); };

const pictures: Record<string, Paint> = {
  phones(g, w) { // over-ear headphones, front view
    const cx = w / 2; g.lineCap = 'round'; g.lineJoin = 'round';
    const band = new Path2D('M62 262 C40 40 400 40 378 262'); stroke(g, band, '#15131b', 46); stroke(g, band, lin(g, 60, 60, 380, 200, [0, '#5b5568'], [0.35, '#2b2734'], [0.6, '#453f52'], [1, '#1b1922']), 38);
    g.save(); g.translate(0, -7); stroke(g, new Path2D('M78 196 C92 62 348 62 362 196'), 'rgba(255,255,255,0.30)', 5); g.restore();
    stroke(g, new Path2D('M92 232 C92 92 348 92 348 232'), '#d8574a', 12); // padding under the band
    for (const s of [-1, 1]) {
      g.save(); g.translate(cx, 0); g.scale(s, 1); g.translate(-cx, 0);
      const arm = new Path2D('M352 236 L392 236 Q400 300 392 330 L360 330 Z'); within(g, arm, lin(g, 350, 0, 400, 0, [0, '#f6d7b0'], [0.5, '#c79a63'], [1, '#8a6236'])); // metal fork
      oval(g, 300, 352, 34, 98); g.fillStyle = lin(g, 266, 0, 334, 0, [0, '#0e0c12'], [0.55, '#3b3542'], [1, '#19161e']); g.fill(); // cushion
      for (let i = 0; i < 5; i++) { oval(g, 291 + i * 3, 352, 22 - i, 88 - i * 3); g.strokeStyle = `rgba(255,255,255,${0.025 + i * 0.008})`; g.lineWidth = 3; g.stroke(); }
      const cup = new Path2D(); cup.ellipse(356, 352, 62, 108, 0, 0, TAU); within(g, cup, lin(g, 300, 250, 420, 460, [0, '#f0705c'], [0.45, '#c93a3c'], [1, '#6d1426']), () => {
        soft(g, 12, () => { oval(g, 340, 292, 26, 48, 0.2); g.fillStyle = 'rgba(255,226,206,0.75)'; g.fill(); }); soft(g, 10, () => { oval(g, 384, 432, 40, 22, -0.6); g.fillStyle = 'rgba(40,0,16,0.55)'; g.fill(); });
      });
      stroke(g, cup, 'rgba(255,214,186,0.55)', 3); oval(g, 362, 352, 40, 76); g.strokeStyle = 'rgba(80,10,24,0.55)'; g.lineWidth = 4; g.stroke(); oval(g, 361, 351, 40, 76); g.strokeStyle = 'rgba(255,190,170,0.45)'; g.lineWidth = 1.6; g.stroke();
      oval(g, 364, 352, 11, 18); g.fillStyle = lin(g, 352, 334, 376, 370, [0, '#ffe9cf'], [1, '#b98550']); g.fill(); g.restore();
    }
  },
  bottle(g, w, h) { // cut-glass perfume flask
    const body = new Path2D('M42 208 Q42 178 74 172 L246 172 Q278 178 278 208 L278 434 Q278 466 246 466 L74 466 Q42 466 42 434 Z');
    within(g, new Path2D('M126 122 H194 V176 H126 Z'), lin(g, 126, 0, 194, 0, [0, '#7a5420'], [0.2, '#ffe9ac'], [0.42, '#b8842f'], [0.7, '#f6d27c'], [1, '#6b471a'])); // collar
    const cap = new Path2D('M108 22 Q108 12 118 12 H202 Q212 12 212 22 V112 Q212 124 200 124 H120 Q108 124 108 112 Z'); within(g, cap, lin(g, 108, 0, 212, 0, [0, '#4d3110'], [0.12, '#f9dc92'], [0.3, '#a8752a'], [0.55, '#fff0c0'], [0.72, '#c08c39'], [1, '#4a2f10']), () => { g.fillStyle = 'rgba(50,26,4,0.35)'; for (let x = 112; x < 212; x += 9) g.fillRect(x, 12, 2.4, 112); g.fillStyle = 'rgba(255,248,214,0.75)'; g.fillRect(108, 12, 104, 5); });
    within(g, body, lin(g, 42, 172, 278, 466, [0, 'rgba(255,238,214,0.92)'], [0.5, 'rgba(240,178,112,0.92)'], [1, 'rgba(150,66,36,0.96)']), () => {
      const juice = new Path2D('M62 232 Q160 224 258 232 V430 Q258 448 240 448 H80 Q62 448 62 430 Z'); g.fillStyle = lin(g, 0, 224, 0, 448, [0, '#ffce7d'], [0.4, '#ee8f48'], [1, '#9c3427']); g.fill(juice); soft(g, 14, () => { oval(g, 112, 330, 26, 92); g.fillStyle = 'rgba(255,240,190,0.75)'; g.fill(); oval(g, 222, 396, 26, 44); g.fillStyle = 'rgba(90,10,20,0.45)'; g.fill(); });
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(62, 231, 196, 2.5); g.beginPath(); g.moveTo(42, 208); g.lineTo(62, 232); g.lineTo(62, 430); g.lineTo(42, 452); g.closePath(); g.fillStyle = lin(g, 42, 0, 62, 0, [0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,236,210,0.30)']); g.fill();
      g.beginPath(); g.moveTo(278, 208); g.lineTo(258, 232); g.lineTo(258, 430); g.lineTo(278, 452); g.closePath(); g.fillStyle = lin(g, 258, 0, 278, 0, [0, 'rgba(120,40,26,0.55)'], [0.6, 'rgba(255,220,190,0.55)'], [1, 'rgba(255,255,255,0.85)']); g.fill();
      g.beginPath(); g.moveTo(42, 466); g.lineTo(80, 440); g.lineTo(240, 440); g.lineTo(278, 466); g.closePath(); g.fillStyle = 'rgba(255,226,190,0.45)'; g.fill(); soft(g, 3, () => { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(84, 184, 10, 246); g.fillRect(100, 184, 4, 246); });
    });
    stroke(g, body, 'rgba(255,246,226,0.85)', 3); const plate = new Path2D('M104 296 H216 V382 H104 Z'); within(g, plate, lin(g, 104, 296, 216, 382, [0, '#fff3cf'], [0.5, '#e6bf72'], [1, '#fbe7b2'])); stroke(g, new Path2D('M110 302 H210 V376 H110 Z'), '#8a5a22', 1.6); word(g, 'Aurelia', { f: 'playfair', w: 600 }, 160, 334, 78, 24, '#5a2412'); word(g, '50 ml', { f: 'jost', w: 500, ls: 0.1 }, 160, 362, 40, 9, '#7a4a24'); void w; void h;
  },
  shoe(g) { // running shoe, toe to the right
    const sole = new Path2D('M66 338 C52 360 60 392 92 398 C240 414 520 414 662 396 C716 388 744 366 740 342 C736 326 716 330 690 338 C560 366 420 352 330 346 C230 340 130 330 66 338 Z'), mid = new Path2D('M58 316 C48 344 62 378 96 384 C250 398 520 398 660 380 C712 372 742 354 736 330 C730 312 700 316 660 326 C540 350 420 322 330 316 C230 310 110 288 58 316 Z');
    const up = new Path2D('M66 322 C54 268 58 206 74 158 C82 132 104 122 124 134 C150 150 176 160 206 156 C228 152 238 128 262 112 C284 98 306 102 318 120 C352 172 420 218 500 246 C576 270 668 276 708 304 C728 318 724 336 700 340 C560 362 420 336 330 330 C230 324 130 322 66 322 Z');
    within(g, sole, lin(g, 0, 340, 0, 410, [0, '#17233f'], [1, '#0a1122']), () => { g.fillStyle = '#ff6a1f'; for (let x = 90; x < 730; x += 26) { g.beginPath(); g.moveTo(x, 412); g.lineTo(x + 5, 388); g.lineTo(x + 17, 388); g.lineTo(x + 13, 412); g.fill(); } });
    within(g, mid, lin(g, 0, 300, 0, 394, [0, '#ffffff'], [0.55, '#dfeaf2'], [1, '#93aabd']), () => { for (let i = 0; i < 5; i++) { const p = new Path2D(`M40 ${336 + i * 10} C220 ${342 + i * 10} 480 ${366 + i * 7} 750 ${336 + i * 9}`); stroke(g, p, 'rgba(70,110,140,0.20)', 2); } const gel = new Path2D('M78 344 C120 336 186 344 214 356 C190 376 118 376 84 368 Z'); within(g, gel, lin(g, 78, 340, 214, 376, [0, '#7ee4ff'], [1, '#1d8fd1'])); stroke(g, gel, 'rgba(255,255,255,0.8)', 2.5); });
    within(g, up, lin(g, 60, 120, 700, 340, [0, '#1c3768'], [0.4, '#2553a4'], [0.75, '#2f7bd0'], [1, '#59b6ef']), () => {
      g.fillStyle = 'rgba(255,255,255,0.10)'; for (let y = 100; y < 350; y += 9) for (let x = 60 + ((y / 9) % 2) * 5; x < 730; x += 10) { oval(g, x, y, 2.5, 1.7, 0.5); g.fill(); } // knit
      within(g, new Path2D('M66 330 C54 262 60 200 74 158 C92 150 126 186 136 226 C146 266 142 304 150 332 Z'), lin(g, 60, 160, 150, 330, [0, '#ff8a3a'], [1, '#e2460f'])); within(g, new Path2D('M590 262 C660 274 720 296 728 330 L700 346 C640 352 596 350 560 348 C566 312 574 284 590 262 Z'), lin(g, 570, 260, 720, 350, [0, '#16264a'], [1, '#0d1830'])); // heel and toe guard
      for (let i = 0; i < 5; i++) { // a stand of spruce leaning into the run, the maker's own mark
        const x = 236 + i * 68, y = 334 + i * 3, q = 128 - i * 15, tree = new Path2D(), at = (u: number, v: number): [number, number] => [x + (u * 0.30 + v * 0.34) * q, y - v * q];
        tree.moveTo(...at(0, 1)); for (const [u, v] of [[0.52, 0.62], [0.26, 0.64], [0.80, 0.33], [0.36, 0.36], [1.05, 0.04], [0.14, 0.08], [0.14, -0.08], [-0.14, -0.08], [-0.14, 0.08], [-1.05, 0.04], [-0.36, 0.36], [-0.80, 0.33], [-0.26, 0.64], [-0.52, 0.62]] as const) tree.lineTo(...at(u, v));
        tree.closePath(); within(g, tree, lin(g, x, y - q, x, y, [0, '#ffffff'], [1, '#bfe6f5']));
      }
      soft(g, 16, () => { g.strokeStyle = 'rgba(4,12,36,0.55)'; g.lineWidth = 26; g.stroke(new Path2D('M60 338 C260 338 460 352 720 340')); g.strokeStyle = 'rgba(190,230,255,0.45)'; g.lineWidth = 12; g.stroke(new Path2D('M330 150 C400 214 520 256 660 280')); });
    });
    const tongue = new Path2D('M206 156 C214 116 236 84 262 78 C286 74 300 92 318 120 C300 104 276 108 262 118 C240 132 230 154 206 156 Z'); within(g, tongue, lin(g, 210, 80, 310, 150, [0, '#ffb27a'], [1, '#e2541a'])); within(g, new Path2D('M88 150 C100 126 118 128 132 140 C156 156 184 164 208 156 C190 176 150 178 128 170 C110 164 98 160 88 150 Z'), '#0e1a36'); // collar
    g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = 272 + i * 34, y = 126 + i * 22 - i * i * 0.8; const l = new Path2D(`M${x - 22} ${y + 28} C${x - 6} ${y - 6} ${x + 12} ${y - 8} ${x + 26} ${y + 4}`); stroke(g, l, 'rgba(3,10,30,0.45)', 13); stroke(g, l, lin(g, x - 20, y - 6, x + 26, y + 20, [0, '#ffffff'], [1, '#cfe2ee']), 9); oval(g, x - 22, y + 29, 5, 5); g.fillStyle = '#0c1834'; g.fill(); }
    stroke(g, new Path2D('M268 100 C240 74 268 54 288 78 C308 52 336 72 302 98'), '#f4fbff', 8); stroke(g, up, 'rgba(10,20,50,0.35)', 2.5);
  },
  lantern(g, w, h) { // red = shading of the paper, green = heat of the lamp
    const cx = w / 2, cy = h * 0.47, a = w * 0.44, b = h * 0.35; g.fillStyle = '#300000'; g.fillRect(cx - 34, cy - b - 10, 68, 16); g.fillRect(cx - 34, cy + b - 6, 68, 16); g.fillStyle = '#8a0000'; g.fillRect(cx - 2, 0, 4, cy - b - 8);
    const p = new Path2D(); p.ellipse(cx, cy, a, b, 0, 0, TAU); within(g, p, rad(g, cx, cy + 8, 6, a * 1.12, [0, '#ff0000'], [0.55, '#e00000'], [1, '#700000']), () => { g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, cx, cy + 14, 2, a * 0.72, [0, 'rgba(0,255,0,1)'], [0.5, 'rgba(0,120,0,1)'], [1, 'rgba(0,0,0,1)']); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; for (let i = -6; i <= 6; i++) { const y = cy + (i / 6.6) * b, k = Math.sqrt(1 - (i / 6.6) ** 2); g.beginPath(); g.ellipse(cx, y, a * k, 5, 0, 0, Math.PI); g.strokeStyle = 'rgba(60,0,0,0.55)'; g.lineWidth = 2.4; g.stroke(); } });
    g.strokeStyle = '#d00000'; g.lineWidth = 3; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx + i * 5, cy + b + 10); g.quadraticCurveTo(cx + i * 7, cy + b + 28, cx + i * 6, h - 4); g.stroke(); }
  },
  citrus(g, w) {
    const c = w / 2; oval(g, c, c, 122, 122); g.fillStyle = rad(g, c, c, 96, 122, [0, '#ffffff'], [0.45, '#e4f0c0'], [1, '#9fce45']); g.fill(); oval(g, c, c, 106, 106); g.fillStyle = '#fbfff0'; g.fill();
    for (let i = 0; i < 9; i++) { g.save(); g.translate(c, c); g.rotate((i / 9) * TAU); const p = new Path2D('M0 -12 C-14 -34 -34 -84 -31 -92 C-18 -102 18 -102 31 -92 C34 -84 14 -34 0 -12 Z'); within(g, p, rad(g, 0, -20, 4, 88, [0, '#f4fbd2'], [0.6, '#dcf09a'], [1, '#c2e26a']), () => { g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6; for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(k, -18); g.lineTo(k * 6, -96); g.stroke(); } }); g.restore(); }
  },
  label(g, w, h, r) { // wraps around the can. red = white lettering, green = deep colour, blue = light waves
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (0.60 + 0.09 * k) + 16 * Math.sin((x / w) * TAU * 2 + k * 1.3) + 8 * Math.sin((x / w) * TAU * 4 + k * 2.1)); g.lineTo(w, h); g.fillStyle = `rgba(0,0,255,${0.20 + 0.06 * k})`; g.fill(); }
    g.fillStyle = '#00ff00'; g.fillRect(0, 0, w, 30); g.fillRect(0, h - 22, w, 22); g.fillStyle = '#ff0000'; g.fillRect(0, 36, w, 4); g.fillRect(0, h - 30, w, 4);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = h * (0.50 + 0.42 * r()), q = 2 + 7 * r() * r(); for (const o of [-w, 0, w]) { oval(g, x + o, y, q, q); g.strokeStyle = 'rgba(255,0,0,0.55)'; g.lineWidth = 1.6; g.stroke(); } } g.globalCompositeOperation = 'source-over';
    for (const x of [w * 0.25, w * 0.75]) { g.save(); g.translate(x, h * 0.42); g.rotate(-0.12); word(g, 'Fizzley', { f: 'pacifico' }, 4, 5, 236, 112, '#00ff00'); word(g, 'Fizzley', { f: 'pacifico' }, 0, 0, 236, 112, '#ff0000'); g.restore(); word(g, 'SPARKLING WATER', { f: 'archivo', w: 800, st: 'condensed', ls: 0.12 }, x, h * 0.70, 170, 15, '#ff0000'); word(g, '355 mL', { f: 'archivo', w: 700, st: 'condensed' }, x, h * 0.86, 60, 13, '#ff0000'); }
  },
  car(g, w) { // sleek saloon, nose to the right; wheels are drawn by the shader
    const body = new Path2D('M42 236 C30 214 30 184 46 170 C96 150 176 144 228 138 C296 92 392 60 494 60 C590 60 660 92 724 136 C800 144 884 160 916 186 C932 202 930 226 918 240 L842 246 C840 200 806 172 764 172 C722 172 688 202 686 248 L274 248 C272 202 238 172 196 172 C154 172 122 200 118 244 Z');
    const glass = new Path2D('M262 140 C324 98 408 76 494 76 C572 76 634 102 690 138 C560 146 400 146 262 140 Z'); soft(g, 9, () => { oval(g, 480, 256, 420, 12); g.fillStyle = 'rgba(0,0,0,0.75)'; g.fill(); });
    for (const x of [196, 764]) { oval(g, x, 251, 78, 78); g.fillStyle = '#020305'; g.fill(); }
    within(g, body, lin(g, 0, 60, 0, 250, [0, '#5a6b78'], [0.18, '#2a343d'], [0.42, '#141a20'], [0.55, '#33434f'], [0.66, '#12171c'], [1, '#06080a']), () => {
      soft(g, 7, () => { g.lineWidth = 9; g.strokeStyle = 'rgba(190,232,245,0.62)'; g.stroke(new Path2D('M40 178 C180 150 330 160 520 158 C700 156 840 160 922 200')); g.lineWidth = 7; g.strokeStyle = 'rgba(140,200,220,0.35)'; g.stroke(new Path2D('M270 226 C420 218 560 218 690 226')); });
      stroke(g, new Path2D('M480 146 C478 180 482 214 486 246'), 'rgba(0,0,0,0.7)', 2.5); stroke(g, new Path2D('M650 144 C668 176 676 200 680 246'), 'rgba(0,0,0,0.6)', 2.5); g.fillStyle = 'rgba(220,240,250,0.7)'; g.fillRect(420, 172, 34, 3.5); g.fillRect(596, 174, 34, 3.5);
    });
    within(g, glass, lin(g, 262, 76, 690, 146, [0, '#0a1016'], [0.45, '#22323e'], [1, '#0c141b']), () => { soft(g, 5, () => { g.fillStyle = 'rgba(170,220,235,0.40)'; g.beginPath(); g.moveTo(330, 146); g.lineTo(420, 76); g.lineTo(470, 76); g.lineTo(390, 146); g.fill(); g.beginPath(); g.moveTo(560, 146); g.lineTo(606, 90); g.lineTo(622, 98); g.lineTo(584, 146); g.fill(); }); g.fillStyle = '#05080b'; g.fillRect(476, 70, 9, 80); });
    g.lineCap = 'round'; stroke(g, new Path2D('M228 138 C296 92 392 60 494 60 C590 60 660 92 724 136 C800 144 884 160 914 184'), lin(g, 228, 0, 914, 0, [0, 'rgba(170,225,240,0.15)'], [0.4, 'rgba(225,250,255,0.95)'], [1, 'rgba(150,215,235,0.45)']), 3);
    stroke(g, new Path2D('M880 166 C900 174 914 184 920 196'), '#eafcff', 6); stroke(g, new Path2D('M44 180 C60 172 84 168 104 166'), '#ff3b3b', 6); soft(g, 6, () => { stroke(g, new Path2D('M44 180 C60 172 84 168 104 166'), 'rgba(255,60,50,0.8)', 10); }); void w;
  },
  plane(g) { // small airliner climbing to the right
    const body = new Path2D('M18 78 C60 66 220 60 340 64 C382 66 408 80 410 90 C408 102 380 110 340 112 C220 116 96 108 56 98 Z'); within(g, new Path2D('M30 82 L10 20 L48 18 L92 74 Z'), lin(g, 10, 18, 92, 82, [0, '#ff9a52'], [1, '#e2503a'])); within(g, new Path2D('M46 88 L14 98 L40 102 L98 96 Z'), '#c9d4e4');
    within(g, new Path2D('M196 74 L150 24 L172 22 L262 72 Z'), '#aebdd2'); within(g, body, lin(g, 0, 60, 0, 116, [0, '#ffffff'], [0.55, '#eef3f9'], [1, '#a9b7cb']), () => { g.fillStyle = '#e2503a'; g.beginPath(); g.moveTo(0, 60); g.lineTo(78, 60); g.lineTo(128, 120); g.lineTo(0, 120); g.fill(); g.fillStyle = '#33415c'; for (let x = 140; x < 350; x += 12) { g.beginPath(); g.roundRect(x, 78, 6, 9, 2.5); g.fill(); } g.beginPath(); g.moveTo(372, 74); g.lineTo(396, 82); g.lineTo(376, 86); g.closePath(); g.fill(); });
    within(g, new Path2D('M178 98 L118 152 L146 154 L276 102 Z'), lin(g, 118, 98, 276, 154, [0, '#8fa1ba'], [1, '#dfe7f1'])); within(g, new Path2D('M196 118 H238 Q246 118 246 126 Q246 134 238 134 H196 Q190 126 196 118 Z'), lin(g, 0, 118, 0, 134, [0, '#f4f7fb'], [1, '#77879f']));
  },
  skyline(g, w, h, r) { // alpha = silhouette, red = lit windows, green = beacons
    const box = (x: number, bw: number, bh: number, win = true) => { const y = h - bh; g.fillStyle = '#000'; g.fillRect(x, y, bw, bh + 1); if (win) for (let q = y + 6; q < h - 6; q += 7) for (let u = x + 4; u < x + bw - 4; u += 6) if (r() < 0.42) { g.fillStyle = `rgb(${90 + Math.floor(r() * 165)},0,0)`; g.fillRect(u, q, 3, 3.4); } };
    for (let x = -10; x < w; ) { const bw = 22 + r() * 34; box(x, bw, 34 + r() * 54); x += bw * 0.9; }
    for (const [x, bw, bh] of [[70, 40, 118], [118, 34, 92], [170, 46, 140], [560, 44, 150], [612, 38, 186], [656, 50, 168], [712, 34, 206], [752, 46, 176], [806, 40, 142], [856, 50, 112], [930, 36, 128]] as const) box(x, bw, bh);
    g.fillStyle = '#000'; g.fillRect(612 + 15, h - 200, 4, 16); g.fillRect(712 + 15, h - 226, 4, 24); g.fillStyle = '#00ff00'; g.fillRect(627, h - 202, 4, 4); g.fillRect(727, h - 228, 4, 4);
    const t = 330; g.fillStyle = '#000'; g.beginPath(); g.moveTo(t - 15, h); g.quadraticCurveTo(t - 4, h - 60, t - 4.5, h - 158); g.lineTo(t + 4.5, h - 158); g.quadraticCurveTo(t + 4, h - 60, t + 15, h); g.fill(); g.beginPath(); g.ellipse(t, h - 160, 17, 8, 0, 0, TAU); g.fill(); g.fillRect(t - 11, h - 174, 22, 12); g.fillRect(t - 3, h - 210, 6, 40); g.beginPath(); g.ellipse(t, h - 205, 6, 5, 0, 0, TAU); g.fill(); g.fillRect(t - 1.2, h - 252, 2.4, 50); g.fillStyle = '#c80000'; g.fillRect(t - 14, h - 162, 28, 2.6); g.fillStyle = '#00ff00'; g.fillRect(t - 2, h - 254, 4, 4); // the tower
    g.fillStyle = '#000'; g.beginPath(); g.ellipse(430, h, 74, 52, 0, Math.PI, TAU); g.fill(); g.strokeStyle = '#5a0000'; g.lineWidth = 1.6; for (const k of [0.4, 0.7]) { g.beginPath(); g.ellipse(430, h, 74 * k, 52, 0, Math.PI, TAU); g.stroke(); } // the dome
  },
  crowd(g, w, h, r) { // heads, raised hands, a few telephones held up; repeats sideways
    const all: [number, number, number, number][] = []; for (let row = 0; row < 2; row++) for (let i = 0; i < 17 + row * 3; i++) all.push([((i + 0.5 + (r() - 0.5) * 0.5) / (17 + row * 3)) * w, h * (0.52 + 0.18 * row + 0.09 * r()), 14 + 5 * r(), r()]);
    for (const [x, y, s, k] of all) for (const o of [-w, 0, w]) { const c = x + o; if (c < -80 || c > w + 80) continue; g.fillStyle = '#000'; g.strokeStyle = '#000'; oval(g, c, y, s * 0.82, s); g.fill(); g.beginPath(); g.moveTo(c - s * 2.1, h + 2); g.quadraticCurveTo(c - s * 1.9, y + s * 1.3, c, y + s * 1.05); g.quadraticCurveTo(c + s * 1.9, y + s * 1.3, c + s * 2.1, h + 2); g.fill();
      if (k > 0.42) { g.lineWidth = s * 0.52; g.lineCap = 'round'; const sides = k > 0.72 ? [-1, 1] : [k > 0.57 ? 1 : -1]; for (const d of sides) { g.beginPath(); g.moveTo(c + d * s * 1.6, y + s * 1.7); g.quadraticCurveTo(c + d * s * 2.2, y - s * 0.4, c + d * s * (1.3 + k * 0.5), y - s * 2.3); g.stroke(); oval(g, c + d * s * (1.3 + k * 0.5), y - s * 2.45, s * 0.38, s * 0.42); g.fill(); } if (sides.length === 1) { const d = sides[0]!, px = c + d * s * (1.3 + k * 0.5), py = y - s * 3.1; g.fillRect(px - s * 0.36, py - s * 0.62, s * 0.72, s * 1.24); g.fillStyle = '#a8c8ff'; g.fillRect(px - s * 0.27, py - s * 0.50, s * 0.54, s * 1.0); } } }
  },
  bun(g, w, h, r) {
    const p = new Path2D('M26 172 C6 108 92 12 256 12 C420 12 506 108 486 172 C482 194 460 192 440 192 H72 C52 192 30 194 26 172 Z'); within(g, p, rad(g, 210, 40, 20, 330, [0, '#f8c26c'], [0.4, '#e0913a'], [0.8, '#b5611c'], [1, '#84400f']), () => { soft(g, 14, () => { oval(g, 190, 52, 118, 26, -0.18); g.fillStyle = 'rgba(255,240,200,0.75)'; g.fill(); g.fillStyle = 'rgba(80,30,4,0.55)'; g.fillRect(0, 176, w, 26); }); });
    for (let i = 0; i < 74; i++) { const a = r() * 2 - 1, x = 256 + a * 196, top = 12 + 92 * Math.abs(a) ** 2.3, y = top + 14 + r() * (112 - Math.abs(a) * 40); g.save(); g.translate(x, y); g.rotate(a * 1.0 + (r() - 0.5) * 1.6); oval(g, 1.5, 3, 5, 8); g.fillStyle = 'rgba(90,40,6,0.55)'; g.fill(); oval(g, 0, 0, 4.6, 7.8); g.fillStyle = lin(g, -4, -7, 4, 7, [0, '#fff8df'], [1, '#e8c98a']); g.fill(); g.restore(); } void h;
  },
  base(g, w) { const p = new Path2D('M30 26 Q28 8 52 8 H460 Q484 8 482 26 C484 78 450 112 410 112 H102 C62 112 28 78 30 26 Z'); within(g, p, lin(g, 0, 8, 0, 112, [0, '#f9dca6'], [0.18, '#f0be76'], [0.3, '#cf8433'], [1, '#8b4612']), () => { soft(g, 9, () => { g.fillStyle = 'rgba(255,226,170,0.55)'; g.fillRect(70, 44, w * 0.45, 12); g.fillStyle = 'rgba(60,22,2,0.45)'; g.fillRect(0, 96, w, 24); }); }); },
  patty(g, w, h, r) { const pts: string[] = []; for (let x = 18; x <= 494; x += 14) pts.push(`${x} ${12 + 7 * Math.sin(x * 0.07) + r() * 6}`); for (let x = 494; x >= 18; x -= 14) pts.push(`${x} ${92 + 5 * Math.sin(x * 0.09) - r() * 6}`); const p = new Path2D(`M${pts.join(' L')} Z`); within(g, p, lin(g, 0, 8, 0, 98, [0, '#8a4a26'], [0.4, '#5c2c14'], [1, '#2a1008']), () => { for (let i = 0; i < 420; i++) { oval(g, r() * w, r() * h, 2 + r() * 7, 1.5 + r() * 4, r() * 3); g.fillStyle = r() < 0.5 ? `rgba(20,6,2,${0.15 + r() * 0.3})` : `rgba(196,120,70,${0.08 + r() * 0.24})`; g.fill(); } soft(g, 6, () => { g.fillStyle = 'rgba(255,190,130,0.38)'; g.fillRect(50, 18, 300, 8); }); }); },
  cheese(g) { const p = new Path2D('M8 12 Q10 6 20 6 H460 Q470 6 472 12 L440 34 C428 40 424 74 410 76 C394 78 396 42 378 40 L330 38 C312 38 312 92 292 94 C272 94 276 44 254 40 L196 38 C176 38 180 66 162 68 C146 68 148 42 128 38 L52 32 Z'); within(g, p, lin(g, 0, 6, 0, 94, [0, '#ffd84a'], [0.35, '#ffb81c'], [1, '#e88a08']), () => { soft(g, 3, () => { g.fillStyle = 'rgba(255,250,200,0.85)'; g.fillRect(24, 9, 420, 5); }); }); stroke(g, p, 'rgba(170,86,0,0.45)', 2); },
  leaf(g, w, h, r) { for (let k = 0; k < 3; k++) { const y = 18 + k * 14, pts: string[] = [`M8 ${y}`]; for (let x = 8; x < 500; x += 24) pts.push(`Q${x + 6} ${y + 30 + r() * 26} ${x + 12} ${y + 14 + r() * 10} T${x + 24} ${y + 10 + r() * 12}`); pts.push(`L504 ${y - 6} Q256 ${y - 22} 8 ${y} Z`); const p = new Path2D(pts.join(' ')); within(g, p, lin(g, 0, y - 10, 0, y + 48, [0, ['#3d8a22', '#58a92e', '#7fcb45'][k]!], [1, ['#2a6a18', '#3f8f22', '#b8ea7c'][k]!])); stroke(g, p, 'rgba(210,245,160,0.45)', 1.8); } void w; void h; },
  tomato(g, w, h, r) { for (const x of [134, 372]) { const p = new Path2D(); p.roundRect(x - 118, 14, 236, 46, 22); within(g, p, lin(g, 0, 14, 0, 60, [0, '#ff6d52'], [0.35, '#e4321f'], [1, '#97120c']), () => { soft(g, 3, () => { g.fillStyle = 'rgba(255,214,196,0.75)'; g.fillRect(x - 96, 20, 150, 5); }); for (let i = 0; i < 14; i++) { oval(g, x - 100 + r() * 200, 38 + r() * 14, 4, 2.4); g.fillStyle = 'rgba(255,206,120,0.65)'; g.fill(); } }); } void w; void h; },
  wheel(g, w) { const c = w / 2; oval(g, c, c, 78, 78); g.fillStyle = '#0b0c0e'; g.fill(); oval(g, c, c, 70, 70); g.strokeStyle = '#1d2024'; g.lineWidth = 3; g.stroke(); oval(g, c, c, 58, 58); g.fillStyle = rad(g, c, c, 10, 58, [0, '#2a3036'], [1, '#0f1215']); g.fill(); for (let i = 0; i < 5; i++) { g.save(); g.translate(c, c); g.rotate((i / 5) * TAU); within(g, new Path2D('M-9 -8 L-17 -56 L-3 -58 L4 -12 Z'), lin(g, -16, 0, 6, 0, [0, '#ffffff'], [0.6, '#9fb0bb'], [1, '#46525b'])); within(g, new Path2D('M8 -8 L20 -54 L26 -51 L14 -6 Z'), '#76858f'); g.restore(); } oval(g, c, c, 58, 58); g.strokeStyle = '#c4d3dc'; g.lineWidth = 3; g.stroke(); oval(g, c, c, 11, 11); g.fillStyle = '#dfe9ef'; g.fill(); oval(g, c, c, 5, 5); g.fillStyle = '#29b7c8'; g.fill(); },
};

/** Text with its ink box centred on (x, y), as large as fits w × h. */
function word(g: G, t: string, f: Parameters<typeof inkOf>[1], x: number, y: number, w: number, h: number, c: string): void {
  const s = setCase(t, f), k = inkOf(s, f), size = Math.min(w / (k.l + k.r), h / (k.a + k.d)); g.save(); setFont(g, f, size); g.textBaseline = 'alphabetic'; g.fillStyle = c; g.fillText(s, x - ((k.r - k.l) * size) / 2, y + ((k.a - k.d) * size) / 2); g.restore();
}
const GLYPHS: Record<string, string> = { // five by seven dots, row by row
  A: '01110100011000111111100011000110001', C: '01110100011000010000100001000101110', E: '11111100001000011110100001000011111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', L: '10000100001000010000100001000011111', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', X: '10001100010101000100010101000110001', '-': '00000000000000011111000000000000000',
};
function lettering(g: G, c: ArtCell, say: (s: string) => void): void { // white on nothing, exactly filling the cell
  g.fillStyle = '#fff'; const d = DOTS[c.id];
  if (d) { const n = d.length * 6 - 1, k = c.w / n; [...d].forEach((ch, i) => { const q = GLYPHS[ch]; if (q) for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (q[y * 5 + x] === '1') g.fillRect(Math.round((i * 6 + x) * k), Math.round((y * c.h) / 7), Math.ceil(k), Math.ceil(c.h / 7)); }); return; }
  if (c.id === 'figures' || c.id === 'flaps') { const s = c.id === 'figures' ? FIGURES : FLAPS, f = c.id === 'figures' ? { f: 'archivo', w: 800, st: 'semi-condensed' as const } : { f: 'oswald', w: 500 }; if (s.t.length * s.w !== c.w || s.h !== c.h) throw new Error(`${c.id}: cells do not match the table`); g.save(); const cap = inkOf('H', f).a, size = (s.h * 0.94) / cap; setFont(g, f, size); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; [...s.t].forEach((ch, i) => { const k = inkOf(ch, f), sx = Math.min(1, (s.w - 5) / ((k.l + k.r) * size + 0.01)); g.save(); g.translate((i + 0.5) * s.w, s.h * 0.97); g.scale(sx, 1); g.fillText(ch, 0, 0); g.restore(); }); g.restore(); return; }
  const q = WORDS[c.id]; if (!q) throw new Error(`no lettering for ${c.id}`); if (!covers(q.f.f, q.t)) say(`${c.id}: missing glyph`);
  const s = setCase(q.t, q.f), k = inkOf(s, q.f), size = c.h / (k.a + k.d), sx = c.w / ((k.l + k.r) * size); if (Math.abs(sx - 1) > 0.02) say(`${c.id}: cell should be ${Math.round((k.l + k.r) * size)} wide, not ${c.w}`);
  g.save(); g.scale(sx, 1); setFont(g, q.f, size); g.textBaseline = 'alphabetic'; g.fillText(s, k.l * size, k.a * size); g.restore();
}

/** The finished page, straight alpha, colour spread under the transparent parts of pictures. */
export function screensPage(say: (s: string) => void): Uint8ClampedArray {
  const N = SCREENS_PAGE, out = new Uint8ClampedArray(N * N * 4), GUT = 4; for (let i = 3; i < out.length; i += 4) out[i] = 255;
  for (const [i, c] of Object.values(SCREEN_ART).entries()) {
    const g = canvas(c.w, c.h); if (c.ch === 3) { const p = pictures[c.id]; if (!p) throw new Error(`no picture for ${c.id}`); p(g, c.w, c.h, rng(1000 + i * 37)); } else lettering(g, c, say);
    const d = g.getImageData(0, 0, c.w, c.h).data; if (c.ch === 3) spread(d, c.w, c.h);
    const wrap = c.id === 'label' || c.id === 'crowd';
    for (let y = -GUT; y < c.h + GUT; y++) for (let x = -GUT; x < c.w + GUT; x++) {
      const X = c.x + x, Y = c.y + y; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const o = (Y * N + X) * 4, inX = x >= 0 && x < c.w, inY = y >= 0 && y < c.h, sx = wrap ? (x + c.w) % c.w : Math.min(c.w - 1, Math.max(0, x)), i = (Math.min(c.h - 1, Math.max(0, y)) * c.w + sx) * 4;
      if (c.ch === 3) { out[o] = d[i]!; out[o + 1] = d[i + 1]!; out[o + 2] = d[i + 2]!; out[o + 3] = (inX || wrap) && inY ? d[i + 3]! : 0; } else if (inX && inY) out[o + c.ch] = d[i + 3]!;
    }
  }
  return out;
}
function spread(d: Uint8ClampedArray, w: number, h: number): void { // nearest solid colour along rows, then columns
  const ok = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) ok[i] = d[i * 4 + 3]! > 60 ? 1 : 0; const copy = (i: number, j: number) => { if (!ok[i] && ok[j]) { d[i * 4] = d[j * 4]!; d[i * 4 + 1] = d[j * 4 + 1]!; d[i * 4 + 2] = d[j * 4 + 2]!; ok[i] = 1; } };
  for (let y = 0; y < h; y++) { for (let x = 1; x < w; x++) copy(y * w + x, y * w + x - 1); for (let x = w - 2; x >= 0; x--) copy(y * w + x, y * w + x + 1); } for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) copy(y * w + x, y * w + x - w); for (let y = h - 2; y >= 0; y--) for (let x = 0; x < w; x++) copy(y * w + x, y * w + x + w);
}
