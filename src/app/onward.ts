/**
 * Out of one map of the city and into the next without a stop, in a car, on a bike or on foot (src/shared/joints.ts says where).
 *
 * A city takes seconds to build. So the next one is built behind the one on the screen while its visitor still has some way to go, in a frame of its own: both read their map from the address when their program
 * starts. Then it dozes. At the change it is told everything that moves along, down to the gear, draws a few pictures behind the old one, and the old one, which stands still from then on, fades away over it.
 * What is left of the old city is given away bit by bit while its visitor drives on. From there on the new city is the one that looks ahead, so this goes on for as long as somebody drives.
 *
 * Two cities at a time are too much for phones and tablets, for computers with little memory, and for those who save data. There, or if the next city is not ready in time, whoever drives goes on by themselves with a
 * new page, whose map has been fetched on the way, and rolls on there as fast as before; on foot a key offers it (`goOver` in again.ts).
 */
import { framed, page, shown, waiting, type Handover, type Link, type Waiting } from '../shared/behind.ts';
import { LEAN } from '../shared/device.ts';
import { ahead, type Ahead } from '../shared/joints.ts';
import { giveAway } from '../shared/room.ts';
import { fetchAhead } from '../shared/at.ts';
import { SHEETS, type SheetId } from '../shared/sheets.ts';
import { addressOf } from '../ui/areas.ts';
import { company } from '../sim/fellows.ts';
import { warm } from '../render/chip.ts';
import { closeHud } from '../ui/hud.ts';
import { PLACES } from './places.ts';
import { seen } from './again.ts';
import type { Simulation } from './simulation.ts';

/** Seconds between two looks along the road; how long somebody may have turned away before the next city is given up; how long the change may take before the old city lets go anyway. */ const LOOK = 0.25, PATIENCE = 30, MOST = 1.5;
/** The new city draws so many pictures behind the old one first: its light has to settle. */ const HIDDEN = 5;
/** ms in which the old picture fades. */ const FADE = 420;
/** Gigabytes that a computer needs to have: two cities take up four on the graphics chip alone, and two and a half beside it. Not every browser tells; one with ten cores or more has them. */ const ROOMY = 16;
/** Bytes of JavaScript that this page may have in use before another city goes into the same four gigabytes. */ const FULL = 2.1e9;

/** A page that ended while it built a second city has left this note: then it is not tried again in this tab. */
const NOTE = 'to.twin', note = (v: string | null): void => { try { if (v) sessionStorage.setItem(NOTE, v); else sessionStorage.removeItem(NOTE); } catch { /* private window */ } }, noted = (): string | null => { try { return sessionStorage.getItem(NOTE); } catch { return null; } };
if (typeof window !== 'undefined' && !framed && noted() === 'building') note('never');

/** Metres before the change from which on the memory of the city behind is kept awake. */ const NEAR = 300;
export class Onward {
  private frame: HTMLIFrameElement | null = null; private city: Waiting | null = null; private to: SheetId | null = null;
  /** Somebody at the wheel has come to the end of this map and there is no city behind it: they go on with a new page, without being asked. */ through: Ahead | null = null; private fetched = false;
  private wait = 0; private away = 0; /** Seconds since the visitor went over. */ private going = -1; private tried = 0;
  constructor(private readonly sim: Simulation, private readonly canvas: HTMLCanvasElement) {
    if (typeof window !== 'undefined' && !framed) window.addEventListener('pagehide', () => { if (noted() === 'building') note(null); });
  }

  /** Every frame. True while the way on needs no key. */
  update(dt: number): boolean {
    if (this.going >= 0) { this.going += dt; if (this.city!.drawn >= HIDDEN || this.going > MOST) this.swap(); return true; }
    if (waiting()) return false; const c = this.city; if (!c && (this.wait -= dt) > 0) return false; this.wait = LOOK;
    const s = this.sim, own = s.drive.own, p = s.player, w = own || (p.mode === 'walk' && p.aboard < 0 && p.feet > -0.6) /* (nobody who rides along, and nobody in the subway: they would stand in the street above it) */ ? ahead(own?.x ?? p.x, own?.z ?? p.z, own?.yaw ?? p.yaw, own?.y ?? p.feet, !!own, s.world.collider.sky?.up(p.x, p.z, own?.y ?? p.feet) ?? false) : null, right = !!w && w.joint.to === this.to;
    if (this.frame) { this.away = right ? 0 : this.away + (c ? dt : LOOK); if (this.away > PATIENCE) this.drop(); } else if (w && (own ? own.speed > 1 : p.speed > 0.5 || w.left < 60)) this.build(w);
    if (!c && w && own && own.speed > 3) { if (w.left <= 0 && !this.through) this.through = w; return true; } if (!c || !right) return false; if (w.left <= 0) this.go(w); else if (w.left < NEAR) c.warm(); return true;
  }

  /** Has this computer room for a second city? */
  private room(): boolean {
    const nav = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } }, used = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
    return !LEAN && this.tried < 2 && noted() !== 'never' && (nav.deviceMemory ?? (navigator.hardwareConcurrency >= 10 ? ROOMY : 0)) >= ROOMY && !nav.connection?.saveData && used < FULL && this.sim.quality.rung >= 3;
  }
  private build(w: Ahead): void {
    if (!this.room()) { if (!this.fetched) { this.fetched = true; if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) fetchAhead(SHEETS[w.joint.to].folder); } return; } this.tried++; const doc = page().document, f = doc.createElement('iframe'), v = seen(this.sim);
    v.spot = { ...PLACES[0]!, x: w.x, z: w.z, yaw: w.yaw, pitch: 0, level: w.level } as typeof v.spot; v.mode = 'walk'; v.over = true;
    const l: Link = { visit: JSON.stringify(v), ready: (city) => { note(null); if (this.frame !== f) return; this.city = city; this.tried = 0; }, failed: (why) => { console.warn(`the next part of the city could not be built: ${why}`); note(null); if (this.frame === f) this.drop(); } };
    (f as { onward?: Link }).onward = l; f.title = 'The next part of the city'; f.tabIndex = -1; f.allow = 'autoplay; fullscreen; gamepad; screen-wake-lock'; f.src = addressOf(w.joint.to);
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#0b0f14;pointer-events:none'; note('building'); this.frame = f; this.to = w.joint.to; this.away = 0; doc.body.prepend(f); // (below everything that is there)
  }
  private drop(): void { this.frame?.remove(); this.frame = this.city = this.to = null; this.wait = 2; }

  private go(w: Ahead): void {
    const s = this.sim, p = s.player, D = s.drive, own = D.own; this.going = 0;
    this.city!.come({ x: w.x, z: w.z, yaw: w.yaw, level: w.level, aside: p.yaw - (own?.yaw ?? p.yaw), pitch: p.pitch, stride: p.stride, car: D.ridden ?? undefined, pace: own ? D.pace : undefined, company: s.world.sim?.traffic && company(s.world.sim.traffic, own?.x ?? p.x, own?.z ?? p.z), ...s.moving });
  }
  /** The old picture stands still and fades. */
  private swap(): void {
    const s = this.sim, c = this.city!, f = this.frame!, doc = document, caught = doc.pointerLockElement === this.canvas, all = framed ? [window.frameElement as HTMLElement] : [this.canvas, doc.getElementById('hud')!];
    this.going = -1e9; s.engine.setRest('asleep'); s.silence(); f.style.pointerEvents = ''; f.tabIndex = 0; for (const e of all) { e.style.transition = `opacity ${FADE}ms linear`; e.style.opacity = '0'; e.style.pointerEvents = 'none'; }
    page().history.replaceState(null, '', f.src); c.show(s.player.pressed, s.state.drag); if (caught) { doc.addEventListener('pointerlockchange', () => c.grab(), { once: true }); doc.exitPointerLock(); }
    setTimeout(() => { closeHud(); for (const e of all) if (!framed) e.remove(); void giveAway().then(() => { if (framed) (window.frameElement as HTMLElement | null)?.remove(); }); }, FADE + 300);
  }
}

/** This city stands ready behind another one: how that one sends its visitor over. */
export function offer(sim: Simulation): Waiting {
  let from = 0; const e = sim.engine; e.setRest('dozing'); setTimeout(() => sim.standBy(), 400); void sim.world.late.done.then(() => { if (waiting() && !from) e.setRest('asleep'); });
  return {
    warm,
    come(h) { from = sim.frames + 1; e.setRest('awake'); sim.goOn(structuredClone(h) as Handover); },
    get drawn() { return from ? sim.frames - from : 0; },
    show(keys, drag) { shown(); window.focus(); sim.player.pressed = keys; sim.takeOver(drag); },
    grab() { sim.enter(); },
  };
}
