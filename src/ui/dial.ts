/**
 * The small map: the streets around you, turned so that the way you face is up, with a compass around it. True north is marked on the ring; the street grid sits 16.7° off it,
 * so walking straight "north" up Bay Street is not quite north. Drawn on a small canvas, and only when you have moved or turned. Nothing of it is text of the page: that would
 * make the browser lay out.
 */
import { GEO, WORLD } from '../shared/geo-ref.ts';
import { MAP_DAY, MAP_NIGHT, type CityMap, type MapInk } from './citymap.ts';
import { el } from './dom.ts';

const TAU = Math.PI * 2, GRID = (-GEO.gridNorthBearing * Math.PI) / 180;
/** Metres from the centre to the rim of the little map. */
const REACH = 150;
/** Room around it for its shadow, and the width of the ring, in em. */ const PAD = 1.5, RING = 1.32;
/** The same plan as the big one with less in it, so that the red arrow is the first thing you see. */
const DAY: MapInk = { ...MAP_DAY, tree: 'rgba(104,138,82,.3)', edge: 'rgba(52,44,32,.2)' };
const NIGHT: MapInk = { ...MAP_NIGHT, tree: 'rgba(92,164,150,.28)', edge: 'rgba(4,10,26,.4)' };

export class Dial {
  readonly root: HTMLElement;
  private readonly canvas = el('canvas', 'th-dial-canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private map: CityMap | null = null;
  /** Painted neighbourhood around the player, and the one being prepared. */
  private patch: HTMLCanvasElement | null = null; private patchX = 0; private patchZ = 0; private patchScale = 1; private busy = false; private stale = true;
  private ring: HTMLCanvasElement | null = null; /** What never moves: the shadow. */ private under: HTMLCanvasElement | null = null; private pad = 0;
  private size = 0; private dpr = 1; private em = 15;
  private x = NaN; private z = NaN; private yaw = NaN;
  private night = false; private mini = true; private redraw = true;

  constructor() {
    this.root = el('div', 'th-dial', { 'aria-hidden': 'true' }, this.canvas);
  }

  setMap(m: CityMap): void { this.map = m; this.stale = true; }
  setNight(n: boolean): void { this.night = n; this.stale = true; this.ring = this.under = null; this.redraw = true; }
  setMini(on: boolean): void { this.mini = on; this.root.classList.toggle('no-mini', !on); this.ring = this.under = null; this.redraw = true; }

  resize(em: number, dpr: number): void {
    this.em = em; this.dpr = dpr; const c = this.canvas, s = c.style; this.size = Math.round(Math.round(em * 11.2) * dpr); this.pad = Math.ceil(em * PAD * dpr); c.width = c.height = this.size + 2 * this.pad;
    s.width = s.height = `${c.width / dpr}px`; s.margin = `${-this.pad / dpr}px`; this.ring = this.under = null; this.stale = true; this.redraw = true;
  }

  frame(x: number, z: number, yaw: number): void {
    const moved = Math.abs(x - this.x) > 0.12 || Math.abs(z - this.z) > 0.12, turned = Math.abs(yaw - this.yaw) > 0.002;
    if (!moved && !turned && !this.redraw && !(this.x !== this.x)) return;
    this.x = x; this.z = z; this.yaw = yaw; this.redraw = false;
    if (this.mini && this.map && !this.busy) {
      const slack = REACH * 0.5;
      if (this.stale || !this.patch || Math.abs(x - this.patchX) > slack || Math.abs(z - this.patchZ) > slack) void this.paint(x, z);
    }
    this.draw();
  }

  /** Paint the next neighbourhood between frames; the old one stays up until it is ready. */
  private async paint(x: number, z: number): Promise<void> {
    this.busy = true; this.stale = false;
    const night = this.night, r = this.size / 2 - this.em * RING * this.dpr, s = r / REACH, half = REACH * 1.55, px = Math.ceil(half * 2 * s);
    await new Promise<void>((ok) => setTimeout(ok, 0));
    const c = el('canvas'); c.width = c.height = px;
    const g = c.getContext('2d')!, ink = night ? NIGHT : DAY; this.map!.paint(g, x - half, z - half, px, px, s, this.dpr, ink);
    const south = Math.max(0, (WORLD.maxZ - z + half) * s); if (south < px) { g.fillStyle = ink.water; g.fillRect(0, south, px, px - south); } // the plan ends there, the lake goes on
    if (night === this.night) { this.patch = c; this.patchX = x; this.patchZ = z; this.patchScale = s; this.redraw = true; }
    this.busy = false;
  }

  /** The ring of the compass, drawn once and then only rotated. Its outer edge is the edge of the whole thing. */
  private card(): HTMLCanvasElement {
    const c = el('canvas'); c.width = c.height = this.size;
    const g = c.getContext('2d')!, d = this.dpr, R = this.size / 2, e = this.em * d, r = R - e * RING, ink = this.night ? '#F4F1E8' : '#16191C', soft = this.night ? 'rgba(244,241,232,.72)' : 'rgba(22,25,28,.66)';
    g.translate(R, R); g.beginPath(); g.arc(0, 0, R - d, 0, TAU); g.arc(0, 0, r, 0, TAU, true); g.fillStyle = this.night ? '#0F2A58' : '#F4F0E4'; g.fill();
    g.strokeStyle = ink; g.lineWidth = d * 2; g.beginPath(); g.arc(0, 0, R - d, 0, TAU); g.stroke(); g.lineWidth = d; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.fillStyle = soft;
    for (let i = 1; i < 8; i++) { const a = (i * Math.PI) / 4, m = (R + r) / 2 - d / 2; g.beginPath(); g.arc(Math.sin(a) * m, -Math.cos(a) * m, e * (i % 2 ? 0.08 : 0.13), 0, TAU); g.fill(); }
    // north is the only letter, in the middle of the ring by the edges of the letter: with one nobody can mistake it for anything else
    g.font = `800 ${e * 1.02}px "TO Sign",system-ui`; g.fillStyle = this.night ? '#FF6F61' : '#C4262E'; const n = g.measureText('N'); g.fillText('N', (n.actualBoundingBoxLeft - n.actualBoundingBoxRight) / 2, -(R + r) / 2 + d / 2 + (n.actualBoundingBoxAscent - n.actualBoundingBoxDescent) / 2);
    return c;
  }

  /** The shadow under everything. */
  private below(): HTMLCanvasElement {
    const c = el('canvas'), R = this.size / 2, e = this.em * this.dpr; c.width = c.height = this.canvas.width; const g = c.getContext('2d')!; g.translate(this.pad + R, this.pad + R); g.beginPath(); g.arc(0, 0, R - this.dpr, 0, TAU); if (!this.mini) { g.moveTo(R - e * RING, 0); g.arc(0, 0, R - e * RING, 0, TAU, true); }
    g.fillStyle = this.night ? '#F4F0E4' : '#16191C'; g.shadowColor = 'rgba(0,0,0,.34)'; g.shadowOffsetY = 0.12 * e; g.shadowBlur = 0.9 * e; g.fill('nonzero'); return c;
  }

  private draw(): void {
    const g = this.ctx, S = this.size, m = S / 2, o = this.pad + m, e = this.em * this.dpr, r = m - e * RING;
    this.ring ??= this.card(); this.under ??= this.below();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.drawImage(this.under, 0, 0);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    if (this.mini) {
      g.save(); g.beginPath(); g.arc(o, o, r + this.dpr * 0.5, 0, TAU); g.clip();
      g.fillStyle = this.night ? NIGHT.block : DAY.block; g.fillRect(this.pad, this.pad, S, S);
      if (this.patch) { // turn the world so that the way you face is up
        const k = r / REACH / this.patchScale, half = this.patch.width / 2;
        g.setTransform(c * k, s * k, -s * k, c * k, o, o);
        g.drawImage(this.patch, -half - (this.x - this.patchX) * this.patchScale, -half - (this.z - this.patchZ) * this.patchScale);
      }
      g.restore();
    }
    const card = this.yaw + GRID; // true north lies clockwise of the grid
    const cc = Math.cos(card), cs = Math.sin(card);
    g.setTransform(cc, cs, -cs, cc, o, o); g.drawImage(this.ring, -m, -m);
    g.setTransform(1, 0, 0, 1, o, o);
    if (this.mini) { this.you(g, e); return; } this.needle(g, e, r);
    g.fillStyle = this.night ? '#FF6F61' : '#C4262E'; g.beginPath(); g.moveTo(0, -r + e * 0.1); g.lineTo(-e * 0.34, -r + e * 0.72); g.lineTo(e * 0.34, -r + e * 0.72); g.closePath(); g.fill(); // without the map: which way is ahead
  }

  private you(g: CanvasRenderingContext2D, e: number): void {
    g.fillStyle = this.night ? 'rgba(255,111,97,.26)' : 'rgba(196,38,46,.2)';
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, e * 2.9, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, -e * 0.78); g.lineTo(e * 0.54, e * 0.56); g.lineTo(0, e * 0.26); g.lineTo(-e * 0.54, e * 0.56); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = e * 0.26; g.strokeStyle = this.night ? '#0C2249' : '#FAF8F1'; g.stroke();
    g.fillStyle = this.night ? '#FF6F61' : '#C4262E'; g.fill();
  }

  private needle(g: CanvasRenderingContext2D, e: number, r: number): void {
    g.save(); g.rotate(this.yaw + GRID);
    g.fillStyle = this.night ? '#F4F1E8' : '#16191C'; g.beginPath(); g.moveTo(0, -r + e * 0.5); g.lineTo(e * 0.3, 0); g.lineTo(-e * 0.3, 0); g.closePath(); g.fill();
    g.restore();
  }
}
