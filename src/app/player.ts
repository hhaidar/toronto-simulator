/** First-person walker with weight: acceleration, stride-synced head motion, jumping, plus a free-flying drone mode. */
import { kept, outside } from '../shared/core.ts';
import type * as pc from 'playcanvas';
import type { HoldKey, MoveMode } from '../ui/api.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { VALLEY, valleyAt } from '../shared/valley.ts';
import type { Footing, Ledge } from './collide.ts';
import type { Carrier } from '../world/relief.ts';
import type { Pad } from './pad.ts';
import type { Touch } from './touch.ts';

const EYE = 1.68, RADIUS = 0.32;
/** How high one steps without jumping, and how high the arms reach above the feet: from the ground, and out of a jump. Metres. */
const STEP = 0.42, GRAB = 1.6, HANG = 1.3;
/** A place on a vehicle, in its own axes; or in the world while there is no vehicle. */
type Hold = { id: number; x: number; y: number; z: number };
const put = (m: Carrier | null | undefined, x: number, y: number, z: number): Hold => (m ? { id: m.id!, x: m.c * (x - m.x) - m.s * (z - m.z), y: y - m.y, z: m.s * (x - m.x) + m.c * (z - m.z) } : { id: -1, x, y, z });
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyE', 'KeyQ', 'KeyC']);

export class Player {
  x = -23; y = 0.15; z = 140; yaw = 0; pitch = 0;
  mode: MoveMode = 'walk';
  /** Horizontal speed over ground, m/s. */ speed = 0;
  /** Metres walked since start, drives footsteps. */ dist = 0;
  /** While true, input is ignored (menus, photo mode still allows looking). */ frozen = false;
  running = false;
  /** Something here answers to the key E, and to the button under the thumb. */ deed: (() => void) | null = null; /** What the button under the thumb shows for it. */ deedAs: 'lift' | 'car' | 'bike' | 'way' = 'lift'; /** No jumping in a lift. */ still = false; /** 0 to 1: the floor hums. */ tremble = 0; private hum = 0;
  /** The browser will not capture the mouse (some pages inside a frame may not): it looks around while its button is held. */ drag = false; private held = false;

  private keys = new Set<string>();
  private vx = 0; private vz = 0; private vy = 0;
  /** Height of the soles. */ feet = 0.15; private air = false; /** In the air because of a jump: only then the hands reach for an edge, not after a mere step down beside a railing. */ private leapt = false; /** Seconds of walking without getting further than half a metre from this point. */ private pushed = 0; private readonly near: [number, number] = [0, 0];
  /** The vehicle underfoot and where on it, how it stood in the last frame, its speed. */ private on: Hold | null = null; /** In the air inside a train: it takes along whoever jumps in it. */ private inside = false; /** Seconds without anything to stand on. */ private lost = 0; private faced = 0; private mx = 0; private mz = 0; private raised = false;
  /** Pulling oneself up: from where to where, seconds so far and in all. */ private up: { a: Hold; b: Hold; t: number; T: number } | null = null;
  private bob = 0; private lean = 0; private eye = EYE; private dip = 0;
  private lookX = 0; private lookY = 0; private sYaw = 0; private sPitch = 0;
  /** Keys that a finger has let go of; each counts for one more frame, or a quick tap would be lost. */ private readonly loose = new Set<string>(); private asked = 0;

  constructor(private canvas: HTMLCanvasElement, private readonly col: Footing, private readonly touch: Touch | null = null, private readonly pad: Pad | null = null) {
    window.addEventListener('keydown', (e) => {
      if (!MOVE_KEYS.has(e.code) || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'KeyE' && !e.repeat && this.act()) return; if (e.repeat && this.mode === 'drive' && (e.code === 'KeyE' || e.code === 'KeyC')) return;
      this.keys.add(e.code); this.loose.delete(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { if (this.mode === 'drive') this.hold(e.code as HoldKey, false); else this.keys.delete(e.code); });
    window.addEventListener('blur', () => this.keys.clear());
    const hold = (on: boolean) => { if (on !== this.held) { this.held = on; canvas.style.cursor = on ? 'none' : ''; } };
    canvas.addEventListener('mousedown', (e) => { if (this.drag && e.button === 0) hold(true); }); window.addEventListener('mouseup', () => hold(false)); window.addEventListener('blur', () => hold(false));
    document.addEventListener('mousemove', (e) => {
      if (!this.held && document.pointerLockElement !== this.canvas) return;
      // a pointer-lock glitch can deliver one huge jump; ignore it
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.lookX += e.movementX; this.lookY += e.movementY;
    });
  }

  get active(): boolean { return this.keys.size > 0 || !!this.touch?.right || !!this.touch?.ahead || !!this.pad?.right || !!this.pad?.ahead; }
  /** Does what can be done right here, such as calling the elevator. True if there was something. */
  act(): boolean { if (!this.deed || (this.mode !== 'walk' && this.mode !== 'drive') || this.frozen) return false; this.deed(); return true; }
  /** How hard the feet have just come down, m/s; whoever has felt it sets it back. */ thud = 0; /** Just got up on something. */ hauledUp = false;
  /** A button on the glass stands in for a key. */
  hold(key: HoldKey, on: boolean): void { if (on) { this.loose.delete(key); this.keys.add(key); } else if (this.keys.has(key)) this.loose.add(key); }

  /** `y`: where the feet were, for somebody who comes back to a terrace or a floor of the subway; otherwise, or if there is nothing any more, it is the pavement. */
  teleport(x: number, z: number, yaw: number, pitch = 0, y?: number): void {
    const at = y === undefined || this.mode !== 'walk' ? -Infinity : this.col.floor(x, z, y, STEP), there = Math.abs(at - y!) < 2.5 ? at : -Infinity; /* (else it is not there any more, or not yet) */ if (this.mode === 'walk' && there === -Infinity) [x, z] = this.col.free(x, z);
    this.x = x; this.z = z; this.yaw = this.sYaw = yaw; this.pitch = this.sPitch = pitch;
    this.vx = this.vz = this.vy = 0; this.feet = there > -Infinity ? there : this.col.floor(x, z, Math.max(0, this.col.ground(x, z)), STEP); /* where the pavement is open: the floor down there */ this.air = this.inside = false; this.y = this.feet; this.on = this.up = null; this.mx = this.mz = this.lost = 0;
  }

  /** Keys that are held down. */ get pressed(): readonly string[] { return [...this.keys].filter((k) => !this.loose.has(k)); }
  set pressed(l: readonly string[]) { this.loose.clear(); this.keys.clear(); for (const k of l) this.keys.add(k); }
  /** Looks there, and on foot goes on with this speed, metres a second forwards and to the right. */
  go(yaw: number, pitch: number, [ahead, right]: readonly [number, number] = [0, 0]): void { this.yaw = this.sYaw = yaw; this.pitch = this.sPitch = pitch; if (this.mode !== 'walk') return; const s = Math.sin(yaw), c = Math.cos(yaw); this.vx = -s * ahead + c * right; this.vz = -c * ahead - s * right; }
  get stride(): [ahead: number, right: number] { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [-s * this.vx - c * this.vz, c * this.vx - s * this.vz]; }
  /** Looks there at once, from where one is. */
  look(yaw: number, pitch: number): void { this.yaw = this.sYaw = yaw; this.pitch = this.sPitch = pitch; }
  /** Put the walker somewhere exact; they go on looking where they look. */
  set(x: number, feet: number, z: number): void { this.x = x; this.y = this.feet = feet; this.z = z; this.vx = this.vy = this.vz = this.mx = this.mz = 0; this.on = this.up = null; this.air = this.inside = false; }
  /** Moves the walker a little, also inside a vehicle. */
  nudge(x: number, z: number): void { this.x = x; this.z = z; if (this.on) this.on = put(this.col.mover(this.on.id), x, this.feet, z); }
  /** Id of the vehicle one stands on. */ get aboard(): number { return this.on?.id ?? -1; }
  /** Put the free camera somewhere exact. */
  place(x: number, y: number, z: number, yaw: number, pitch: number): void { this.x = x; this.y = y; this.z = z; this.yaw = this.sYaw = yaw; this.pitch = this.sPitch = pitch; this.vx = this.vy = this.vz = 0; }
  /** Start flying from eye height instead of from the soles. */
  lift(): void { if (this.mode === 'walk' || this.mode === 'drive') this.y = this.feet + this.eye; }

  setMode(m: MoveMode): void {
    if (m === this.mode) return; this.on = this.up = null; this.mx = this.mz = 0;
    if (m === 'fly') { this.vy = 3.5; this.eye = EYE; }
    if (m === 'walk') { [this.x, this.z] = this.col.free(...kept(this.x, this.z, 8)); this.feet = Math.max(this.col.ground(this.x, this.z), this.y - EYE); this.air = true; this.vy = 0; }
    this.mode = m;
  }

  update(dt: number): void { this.step(dt); if (this.mode !== 'drive') this.settle(); else if (this.frozen) { this.settle(); this.keys.delete('KeyE'); this.keys.delete('KeyC'); } }
  /** (at the wheel only after `wheel` has seen them) */ private settle(): void { if (this.loose.size) { for (const k of this.loose) this.keys.delete(k); this.loose.clear(); } }
  private step(dt: number): void {
    dt = Math.min(dt, 0.05); this.hum = (this.hum + dt) % 600; const T = this.touch; if (T) { this.lookX += T.lookX; this.lookY += T.lookY; T.lookX = T.lookY = 0; }
    const sens = 0.0021;
    if (T?.on && T.gyro.status === 'on' && !this.frozen && (this.mode === 'walk' || this.mode === 'fly')) {
      const g = T.gyro;
      if (g.level) this.sPitch = 0;
      this.lookX -= g.yaw / sens; this.lookY -= g.pitch / sens;
      if (Math.abs(g.yaw) + Math.abs(g.pitch) > 0.005) T.looked = true;
      g.yaw = g.pitch = 0; g.level = false;
    }
    const P = this.pad?.on ? this.pad : null; if (P) { this.lookX += (P.yaw * dt) / sens; this.lookY += (P.pitch * dt) / sens; } if (Math.abs(this.lookX) + Math.abs(this.lookY) > 1.5) this.idle = 0; this.sYaw -= this.lookX * sens; this.sPitch = Math.max(-1.45, Math.min(1.45, this.sPitch - this.lookY * sens)); this.lookX = this.lookY = 0;
    const k = 1 - Math.exp(-dt * 38); this.yaw += (this.sYaw - this.yaw) * k; this.pitch += (this.sPitch - this.pitch) * k; // takes the grain out of the mouse without feeling laggy
    if (this.mode === 'tour' || this.mode === 'drive') return;
    const K = this.keys, on = (a: string, b?: string) => (K.has(a) || (b !== undefined && K.has(b)) ? 1 : 0);
    let ix = 0, iz = 0; if (!this.frozen) { ix = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + (T ? T.right : 0) + (P ? P.right : 0); iz = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') + (T ? T.ahead : 0) + (P ? P.ahead : 0); }
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const dash = !!T && T.rim && !this.frozen && (iz > 0.25 || this.mode === 'fly'); T?.running(dash); const quick = !!P && (P.run || (this.mode === 'walk' && P.climb > 0.35)) && (iz > 0.25 || this.mode === 'fly'); this.running = !this.frozen && (K.has('ShiftLeft') || K.has('ShiftRight') || dash || quick);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), fx = -s, fz = -c, rx = c, rz = -s;

    if (this.mode === 'fly') {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), low = VALLEY ? Math.min(0, valleyAt(this.x, this.z)) : 0, alt = Math.max(0, this.y - low - 2), max = (this.running ? 70 : 16) * (0.6 + Math.min(1.6, alt / 90)), up = this.frozen ? 0 : Math.max(-1, Math.min(1, on('KeyE', 'Space') - on('KeyQ') + (P ? P.climb : 0)));
      const tx = (fx * cp * iz + rx * ix) * max, tz = (fz * cp * iz + rz * ix) * max, ty = (sp * iz + up) * max, a = 1 - Math.exp(-dt * 3.2);
      this.vx += (tx - this.vx) * a; this.vz += (tz - this.vz) * a; this.vy += (ty - this.vy) * a;
      this.x += this.vx * dt; this.z += this.vz * dt; this.y = Math.max(low + 0.6, Math.min(900, this.y + this.vy * dt));
      this.x = Math.max(WORLD.minX - 1820, Math.min(WORLD.maxX + 1820, this.x)); this.z = Math.max(WORLD.minZ - 1800, Math.min(WORLD.maxZ + 2240, this.z)); this.speed = Math.hypot(this.vx, this.vz); this.eye = 0; this.bob = 0;
      return;
    }

    // walking
    if (this.up) { if ((this.up.t += dt) >= this.up.T) { const { b } = this.up; this.hauled(); this.up = null; this.hauledUp = true; this.vx = fx * 0.5; this.vz = fz * 0.5; this.on = b.id < 0 ? null : b; } else this.hauled(); this.y = this.feet; this.speed = 0; this.lean *= Math.exp(-dt * 6); this.dip *= Math.exp(-dt * 9); return; }
    const col = this.col, step = this.air ? 0.1 : STEP;
    const back = iz < 0 ? 0.75 : 1, target = (this.running && iz > 0.1 ? 5.4 : 1.95) * back, wx = (fx * iz + rx * ix) * target, wz = (fz * iz + rz * ix) * target;
    const grip = this.air ? 1.2 : il > 0 ? 9 : 12, a = 1 - Math.exp(-dt * grip); this.vx += (wx - this.vx) * a; this.vz += (wz - this.vz) * a;
    const ox = this.x, oz = this.z; [this.x, this.z] = col.move(this.x, this.z, this.vx * dt, this.vz * dt, RADIUS, this.feet + step, this.feet);
    const moved = Math.hypot(this.x - ox, this.z - oz); this.speed = dt > 0 ? moved / dt : 0; if (!this.air) this.dist += moved;
    if (this.speed < Math.hypot(this.vx, this.vz) * 0.4) { this.vx *= 0.8; this.vz *= 0.8; } // pressed against a wall
    // something to get up on, right in front?
    const l = Math.hypot(wx, wz), reach = (): Ledge | null => col.ledge(this.x, this.z, l ? wx / l : fx, l ? wz / l : fz, this.feet, STEP, this.air ? HANG : GRAB);
    if (T?.on && this.deed && !this.frozen && K.has('Space')) { K.delete('Space'); this.deed(); return; }
    // closed in on all sides, as between chairs and a fence: whoever goes on pushing climbs out as if they had jumped, but never over a railing with a drop behind it
    if (!l || this.still || Math.hypot(this.x - this.near[0], this.z - this.near[1]) > 0.5) { this.pushed = 0; this.near[0] = this.x; this.near[1] = this.z; } else this.pushed += dt; let caught = false; if (this.pushed > 1 && !this.air) { this.pushed = 0.5; caught = this.shutIn() && !this.drops(wx / l, wz / l); }
    const jump = !this.frozen && !this.still && (K.has('Space') || caught); if (jump || (this.air && this.leapt && il > 0)) { const to = reach(); if (to) { K.delete('Space'); this.pull(to); return; } }
    if (T?.on && !this.air && (this.asked -= dt) < 0) { this.asked = 0.1; T.leap = this.deed ? this.deedAs : reach() ? 'climb' : (this.on && !this.still) || this.raised ? 'down' : 'jump'; } // the button shows what it will do
    let g = col.floor(this.x, this.z, this.feet, step); if (g > -Infinity) this.lost = 0; else { this.x = ox; this.z = oz; this.vx = this.vz = 0; g = col.floor(ox, oz, this.feet, step); if (g > -Infinity) this.lost = 0; else if ((this.lost += dt) > 1) g = col.ground(ox, oz); else { g = this.feet; this.vy = Math.max(0, this.vy); } } // nothing to stand on there: not a step further, and up into the street if there never was
    const car = col.on, leave = () => { this.air = true; if (car && car.y < -2 && this.on) { this.inside = true; this.mx = this.mz = 0; return; } this.leapt = false; this.on = null; this.vx += this.mx; this.vz += this.mz; this.mx = this.mz = 0; };
    if (!this.air) {
      if (g < this.feet - 0.32) { leave(); this.vy = 0; } else { this.feet += (g - this.feet) * (1 - Math.exp(-dt * 16)); this.stand(car); }
      if (jump && !this.air) { const off = !!T?.on && !il && (this.on !== null || this.raised); leave(); this.leapt = true; this.vy = this.inside ? 2.1 : 3.9; /* (low ceiling in a train) */ if (off) { this.vx += fx * 3.2; this.vz += fz * 3.2; } K.delete('Space'); } // with a thumb on the button and none on the stick: forward, off the thing
    } else { this.vy -= 9.81 * dt; if (this.vy > 0) { const most = col.roof(this.x, this.z, RADIUS, this.feet); if (this.feet + this.vy * dt > most) { this.feet = most; this.vy = 0; } } this.feet += this.vy * dt; if (this.feet <= g) { this.dip = Math.min(0.14, -this.vy * 0.022); this.thud = -this.vy; this.feet = g; this.air = this.inside = false; this.vy = 0; const jumped = this.on; this.stand(car); if (car && !jumped) { this.vx *= 0.3; this.vz *= 0.3; } } else if (this.inside) this.on = put(col.mover(this.on!.id), this.x, this.feet, this.z); }
    this.y = this.feet; this.dip *= Math.exp(-dt * 9); this.eye += (EYE - this.eye) * (1 - Math.exp(-dt * 8));
    // stride: about 0.75 m per step walking, 1.25 m running
    const stride = this.running ? 1.3 : 0.78, w = Math.min(1, this.speed / 1.6); this.bob += (moved / stride) * Math.PI; this.lean += (w - this.lean) * (1 - Math.exp(-dt * 6));
  }

  /** Does it go down deeper than one likes to jump within the next steps that way, whatever stands in between? */
  private drops(dx: number, dz: number): boolean { for (let d = 0.4; d < 2.3; d += 0.3) if (this.col.floor(this.x + dx * d, this.z + dz * d, this.feet, GRAB) < this.feet - 1) return true; return false; }
  /** Does no direction lead further than a step or two? */
  private shutIn(): boolean {
    for (let k = 0; k < 16; k++) { // in steps as small as those of somebody who pushes against something: longer ones slip past corners where nobody gets past
      const a = (k * Math.PI) / 8, dx = Math.cos(a) * 0.018, dz = Math.sin(a) * 0.018; let x = this.x, z = this.z, y = this.feet, d = 0;
      for (let i = 1; i < 120; i++) { [x, z] = this.col.move(x, z, dx, dz, RADIUS, y + STEP); y = this.col.floor(x, z, y, STEP); if (i % 5) continue; const e = Math.hypot(x - this.x, z - this.z); if (e > 1.1) return false; if (e < d + 0.013) break; d = e; }
    }
    return true;
  }
  private stand(m: Carrier | null): void { this.raised = this.col.raised; if (!m) { this.on = null; this.mx = this.mz = 0; return; } if (this.on?.id !== m.id) this.mx = this.mz = 0; this.on = put(m, this.x, this.feet, this.z); this.faced = m.yaw ?? 0; }
  private pull(to: Ledge): void {
    const h = to.y - this.feet; this.up = { a: put(to.on, this.x, this.feet, this.z), b: put(to.on, to.x, to.y, to.z), t: 0, T: 0.24 + 0.3 * h }; this.vx = this.vz = this.vy = this.mx = this.mz = 0; this.air = false; this.on = null; this.raised = !to.on; this.faced = to.on?.yaw ?? 0;
  }
  /** Where one is while pulling oneself up: first the body rises, then it goes over the edge. */
  private hauled(): void {
    const { a, b, t, T } = this.up!, s = Math.min(1, t / T), ease = (v: number) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); }, u = ease(s * 1.25), f = ease((s - 0.3) / 0.7), m = b.id < 0 ? null : this.col.mover(b.id), x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * f;
    if (m) { this.x = m.x + m.c * x + m.s * z; this.feet = m.y + y; this.z = m.z - m.s * x + m.c * z; } else if (b.id < 0) { this.x = x; this.feet = y; this.z = z; } else { this.up = null; this.air = true; return; } this.dip = Math.max(this.dip, 0.09 * Math.sin(Math.PI * s));
  }
  /** After the vehicles have moved: whoever stands on one, or is climbing it, goes along and turns with it. True if so. */
  carry(dt: number): boolean {
    const o = this.up && this.up.b.id >= 0 ? this.up.b : this.on; if (!o || this.mode !== 'walk') return false; const m = this.col.mover(o.id), edge = 7;
    if (!m || (m.y > -2 && outside(m.x, m.z) > -edge)) { this.on = this.up = null; this.air = true; this.inside = false; this.vx = this.vz = this.vy = this.mx = this.mz = 0; return false; }
    if (this.up) this.hauled(); else { const x = m.x + m.c * o.x + m.s * o.z, z = m.z - m.s * o.x + m.c * o.z; if (dt > 0) { this.mx = (x - this.x) / dt; this.mz = (z - this.z) / dt; } this.x = x; this.z = z; if (this.inside) this.mx = this.mz = 0; else this.feet = m.y + o.y; }
    let a = (m.yaw ?? 0) - this.faced; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI; this.yaw += a; this.sYaw += a; this.faced = m.yaw ?? 0; this.y = this.feet; return true;
  }
  // --- at the wheel (src/drive/driving.ts) ---
  /** Takes a seat: whatever was going on on foot is over, and one looks that way. */
  board(yaw: number, pitch: number): void { this.on = this.up = this.deed = null; this.mx = this.mz = this.vx = this.vy = this.vz = this.speed = 0; this.air = this.inside = false; this.mode = 'drive'; this.yaw = this.sYaw = yaw; this.pitch = this.sPitch = pitch; this.idle = 9; for (const k of ['KeyE', 'KeyC', 'Space']) this.keys.delete(k); }
  /** Seconds since somebody last looked around. */ private idle = 9;
  /** Hands and feet, −1 to 1; `out` and `view` once for every time they are asked for. */
  wheel(): { right: number; ahead: number; hand: boolean; horn: boolean; out: boolean; view: boolean; soft: boolean } {
    const K = this.keys, T = this.touch, P = this.pad?.on ? this.pad : null, on = (a: string, b: string) => (K.has(a) || K.has(b) ? 1 : 0), key = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), foot = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), stop = this.frozen, once = (k: string) => { const had = K.has(k); K.delete(k); this.loose.delete(k); return had && !stop; };
    const clip = (v: number) => (stop ? 0 : Math.max(-1, Math.min(1, v))), soft = !!T?.on || !!P, thumb = !!T?.on && once('Space'); const out = { right: clip(key + (T?.on ? T.gyro.right : 0) + (T?.right ?? 0) + (P?.right ?? 0)), ahead: clip(foot + (T?.ahead ?? 0) + (P?.climb ?? 0)), hand: !stop && K.has('Space'), horn: !stop && (K.has('KeyQ') || (P?.down('l3') ?? 0) > 0.5), out: once('KeyE') || (thumb && !this.act()), view: once('KeyC') || !!P?.fresh.includes('r3'), soft: soft && !key && !foot }; this.settle(); return out;
  }
  /** The head goes along with a vehicle that has turned by `by`, and after a moment looks that way again, `rate` a second. */
  ride(by: number, yaw: number, pitch: number, rate: number, dt: number): void { this.yaw += by; this.sYaw += by; if (!rate || (this.idle += dt) < 1.4) return; const k = 1 - Math.exp(-dt * rate); let a = yaw - this.sYaw; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI; this.sYaw += a * k; this.yaw += a * k; this.sPitch += (pitch - this.sPitch) * k; this.pitch += (pitch - this.pitch) * k; }

  /** What is underfoot, for the sound of the steps. */ get footing(): 'car' | 'thing' | null { return this.mode !== 'walk' ? null : this.on ? 'car' : this.raised ? 'thing' : null; }

  /** Place the PlayCanvas camera. */
  apply(cam: pc.Entity): void {
    if (this.mode === 'tour' || this.mode === 'drive') return;
    if (this.mode === 'fly') { cam.setPosition(this.x, this.y, this.z); cam.setEulerAngles((this.pitch * 180) / Math.PI, (this.yaw * 180) / Math.PI, 0); return; }
    const amp = this.running ? 0.034 : 0.017, up = Math.abs(Math.sin(this.bob)) * amp * this.lean, side = Math.sin(this.bob) * amp * 0.55 * this.lean, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    cam.setPosition(this.x + c * side, this.feet + this.eye + up - this.dip + this.shiver(0), this.z - s * side);
    cam.setEulerAngles((this.pitch * 180) / Math.PI, (this.yaw * 180) / Math.PI, -Math.sin(this.bob) * 0.18 * this.lean + this.shiver(1) * 9);
  }
  /** A slight tremble, out of step with itself: metres, or a ninth of a degree. */
  private shiver(k: number): number { if (!this.tremble) return 0; const t = this.hum; return this.tremble * 0.0011 * (Math.sin(t * 41 + k) + 0.7 * Math.sin(t * 27.3 + k * 2) + 0.6 * Math.sin(t * 9.1 + k * 4)); }
  get eyeHeight(): number { return this.mode === 'walk' ? this.feet + this.eye : this.y; }
  /** 0 on the ground, otherwise airborne. */ get airborne(): boolean { return this.air && this.mode === 'walk'; }
}
