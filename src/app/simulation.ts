/** The running application: owns the loop and implements everything the HUD can ask for. */
import { tidyUp } from '../world/shelf.ts';
import { READY } from '../world/ready.ts';
import { welcome, type Fellow } from '../sim/fellows.ts';
import type { Mood, SeasonId, WeatherKind } from '../shared/env.ts';
import type { HoldKey, HudState, MoveMode, Place, QualityId, RtFeature, SimApi, Stand } from '../ui/api.ts';
import type { Engine } from './engine.ts';
import { Backstage } from './backstage.ts';
import { Crowding, MOST } from './crowding.ts';
import { Director } from './director.ts';
import { waiting, type Handover } from '../shared/behind.ts';
import { goOver } from './again.ts';
import { Onward } from './onward.ts';
import { PLACES, shortName, Whereabouts, type Spot } from './places.ts';
import { Player } from './player.ts';
import { Quality, guess } from './quality.ts';
import { Tour } from './tour.ts';
import { fetchCity, World } from './world.ts';
import { createSoundscape, type SoundLike } from './sound.ts';
import { sceneAhead } from '../render/ahead.ts';
import { standAt } from '../render/late.ts';
import { inSight } from '../shared/line.ts';
import { AFAR } from '../shared/halves.ts';
import { passed } from '../shared/steps.ts';
import type { Visitor } from '../sim/metro-trains.ts';
import { Pad } from './pad.ts';
import { Driving } from '../drive/driving.ts';
import { Touch } from './touch.ts';
import { K } from '../world/ground.ts';
import { DECK } from '../shared/cn-deck.ts';
import { wayOn } from '../shared/joints.ts';

/** Where the ladder begins on a phone or tablet: at the bottom. The browser does not tell an old phone from a strong tablet, and a picture that gets sharper is nicer than one that stutters. */
const POCKET = 0;
/** Seconds for each picture of a city that stands still (HudState.pace 0): nobody moves so that one could see it, but where somebody walks, drives or flies the streets fill as they always do. And for how many pictures it goes on after a jump. */ const STILL = 1e-6, STIR = 20;

export class Simulation implements SimApi {
  private readonly regularRays = { reflections: true, shadows: true, gi: true, volumetrics: true };
  private readonly fastRays = { reflections: false, shadows: true, gi: false, volumetrics: false };
  readonly state: HudState; readonly places = PLACES;
  readonly director = new Director(); readonly quality = new Quality(); readonly tour = new Tour(); /** What the screen under the tilde key does. */ readonly stage = new Backstage(this);
  world!: World; player!: Player; where!: Whereabouts; /** At the wheel of a car, or on a bike. */ drive!: Driving;
  /** Rendered frames since the world became visible. */ frames = 0;
  /** Set for tests: keep the internal resolution where it is. */ fixedScale = 0;
  hud: { frame(): void } | null = null;
  readonly touch: Touch; readonly pad = new Pad(() => { this.touch.away(); void this.sound?.resume(); });
  /** The next map on the way. */ private readonly onward: Onward;
  private sound: SoundLike | null = null;
  private readonly listeners: (() => void)[] = [];
  private last = 0; /** Where somebody was before the tour. */ before: { x: number; y: number; z: number; yaw: number; pitch: number } | null = null;
  private cpu = 0; private fps = 60; /** Factor on the distances of all levels of detail, on its way to the one the quality asks for. */ private lod = 1;

  /** `mapData` may be on its way already: the start screen draws its plan from it. */
  constructor(readonly engine: Engine, private readonly canvas: HTMLCanvasElement, readonly mapData = fetchCity()) {
    this.onward = new Onward(this, canvas); this.touch = new Touch(canvas, () => void this.sound?.resume()); // a call or another app may have silenced it
    this.state = {
      env: this.director.env, weather: this.director.weather, autoWeather: true, clockRate: 20, mode: 'walk', x: PLACES[0]!.x, y: 0, z: PLACES[0]!.z, yaw: PLACES[0]!.yaw, street: '', nearby: '', prompt: '', quality: 'auto', level: 'balanced',
      rt: this.regularRays, fps: 0, gpuMs: 0, cpuMs: 0, renderW: 0, renderH: 0, counts: { people: 0, vehicles: 0, triangles: 0, drawCalls: 0 }, crowd: { auto: true, people: 1, vehicles: 1, most: MOST },
      loading: 0, loadingLabel: 'Reading the map', ready: false, locked: false, drag: false, touch: this.touch, pad: this.pad, muted: false, volume: 0.7, damage: this.recall('to.damage') !== 'off', photo: false, gridlock: this.recall('to.gridlock') === 'on', pace: 1, drive: null,
    };
    let ever = false; const drag = (on: boolean) => { this.state.drag = on; if (this.player) this.player.drag = on; };
    document.addEventListener('pointerlockchange', () => { this.state.locked = document.pointerLockElement === canvas; if (this.state.locked) { ever = true; drag(false); } });
    document.addEventListener('pointerlockerror', () => { if (!ever) drag(true); }); // right after Esc a browser only wants a pause; but if it never worked, it never will
    try { const v = Number(localStorage.getItem('to.volume')); if (v > 0 && v <= 1) this.state.volume = v; const q = localStorage.getItem('to.quality') as QualityId | null; if (q && ['auto', 'performance', 'balanced', 'ultra'].includes(q)) { this.selectQuality(q); } } catch { /* private window */ }
    const many = /^(auto|own)@([\d.]+),([\d.]+)$/.exec(this.recall('to.crowd') ?? ''); if (many?.[1] === 'auto') this.crowding.begin(Number(many[2])); else if (many) { this.crowding.set('people', Number(many[2])); this.crowding.set('vehicles', Number(many[3])); } this.crowded();
    // where the ladder of picture settings begins: what held last time in a window of this size, or a guess by the graphics chip
    // (a much lower one may only mean that the machine was busy that day: then it is measured anew behind the loading screen)
    const rung = /^(\d+)@(\d+)$/.exec(this.recall('to.level') ?? ''), here = this.windowPixels(), hope = Math.min(this.touch.on ? POCKET : 10, guess(engine.chip.vendor, engine.chip.kind, this.touch.on)); this.known = !!rung && Math.abs(Math.log(Number(rung[2]) / here)) < 0.25 && Number(rung[1]) >= hope - 2;
    this.quality.window = here; this.quality.begin(this.known ? Number(rung![1]) : hope); this.proven = this.known ? Number(rung![1]) : -1;
    engine.setPixels(this.quality.canvas);
  }
  /** The ladder began where it held last time. */ private known = false; private proven = -1;
  private windowPixels(): number { return innerWidth * innerHeight * devicePixelRatio ** 2; }
  private recall(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; /* private window */ } }

  async load(start: Spot, onProgress?: (f: number, label: string) => void): Promise<void> {
    { const q = this.wish ?? start; standAt(q.x, q.z, q.y ?? (q.deck ? 300 : 0)); }
    this.world = await World.load(this.engine, this.mapData, (f, label) => { this.state.loading = Math.min(0.99, f); this.state.loadingLabel = label; onProgress?.(f, label); });
    const w = this.world;
    w.renderer.phone60 = this.quality.phone60;
    Object.assign(w.renderer.rt, this.state.rt);
    this.player = new Player(this.canvas, w.lift, this.touch, this.pad); w.lift.cut = () => w.renderer.cut(); if (w.tower) w.tower.cut = w.lift.cut;
    this.drive = new Driving({ collider: w.collider, docked: w.docked, interior: w.interior, finest: w.finest, sim: w.sim, cut: (k) => w.renderer.cut(k), loose: w.knocked, damage: w.damage }, this.player); if (w.damage) w.damage.on = this.state.damage;
    this.where = new Whereabouts(w.streets, w.buildings, w.plans.filter((q) => q.name).map(({ name, x, z }) => ({ name, x, z, r: 35 })));
    { const p = this.player, at = { x: 0, y: 0, z: 0, yaw: 0 }; w.carry = (dt) => { if (!p.carry(dt)) return null; p.apply(this.engine.camera); const c = this.engine.camera.getPosition(); at.x = c.x; at.y = c.y; at.z = c.z; at.yaw = p.yaw; return at; };
      const who: Visitor = { get x() { return p.x; }, get z() { return p.z; }, get feet() { return p.feet; }, get aboard() { return p.aboard; }, put: (x, y, z) => { p.set(x, y, z); w.renderer.cut(0.4); }, nudge: (x, z) => p.nudge(x, z) }; if (w.metro) w.metro.who = () => (p.mode === 'walk' ? who : null); }
    this.arrive(this.wish ?? start); w.metro?.ahead(this.player.x, this.player.z); const near = w.objects.stock(this.player.x, this.player.z, READY ? AFAR : 0).then(() => passed('near shapes')); near.catch(() => {}); this.sound = createSoundscape(); this.sound?.setVolume(waiting() ? 0 : this.state.volume);
    const app = this.engine.app; (this.engine.device.gpuProfiler as { enabled: boolean }).enabled = true;
    // one step of the world decides what there is to draw; then everything waits until the programs for it are compiled
    { const p = this.player, cam = this.engine.camera; p.apply(cam); const c = cam.getPosition(); w.sim?.dose(...this.crowding.dose, false); if (this.state.gridlock) w.sim?.gridlock(true); await w.people(this.director.env, { x: c.x, y: c.y, z: c.z, yaw: p.yaw, pitch: p.pitch, walking: p.mode === 'walk' }); passed('streets filled'); } await near; // (what is still on the line comes while the streets fill)
    let early = true; app.on('update', (dt: number) => { if (early && this.frames) this.hud?.frame(); else this.frame(dt); });
    app.autoRender = false; const first = new Promise<void>((done) => { app.once('frameend', () => done()); }); app.start(); await first; passed('one frame'); await Promise.all([sceneAhead(app, this.engine.camera.camera!, (f) => { this.state.loading = 0.93 + 0.06 * f; }), this.engine.compiled()]); passed('programs'); await w.pictured;
    app.autoRender = true; await new Promise<void>((done) => { app.once('frameend', () => done()); }); early = false; this.frames = 0;
    // give clouds and exposure a moment to settle before anybody sees them, and on a first visit the picture settings too, unless this machine draws them with ease
    await new Promise<void>((done) => { const wait = () => (this.frames > (this.known || this.fixedScale || this.quality.eased ? 11 : 36) && !this.world.metro?.busy ? done() : requestAnimationFrame(wait)); wait(); });
    passed('settled'); await this.steady();
    if (this.world.sim) this.world.sim.onChange = () => { this.world.renderer.cut(0.5); this.stir = STIR; };
    inSight(); this.world.late.reveal(); this.world.objects.reveal(); this.world.squares?.reveal(); this.state.loading = 1; this.state.ready = true; this.changed(); void this.world.openStairs(); setTimeout(() => void tidyUp(), 4000);
  }

  /** Whoever enters must be able to walk at once. The graphics chip is still busy after the page itself is done, with programs and pictures, and then a picture takes a second: so this waits until some have come one after the other as they should, though never long. */
  private async steady(): Promise<void> {
    await (this.engine.device as unknown as { wgpu: GPUDevice }).wgpu.queue.onSubmittedWorkDone(); const end = performance.now() + 4000;
    await new Promise<void>((done) => { let last = performance.now(), best = Infinity, even = Math.min(8, this.quality.brisk); const next = () => { const t = performance.now(), took = t - last; last = t; best = Math.min(best, took); even = took < Math.max(50, best * 2) ? even + 1 : 0; if (even > 9 || t > end) done(); else requestAnimationFrame(next); }; requestAnimationFrame(next); });
  }

  // --- the loop -----------------------------------------------------------------------------------------------------
  private frame(raw: number): void {
    const t0 = performance.now(), now = this.engine.stamp() || t0, interval = this.last ? now - this.last : 16.7; this.last = now; const s = this.state, w = this.world, p = this.player, cam = this.engine.camera, dt = Math.min(raw, 0.1), live = s.photo ? 0 : s.pace || !this.stir ? dt * s.pace : (this.stir--, Math.min(dt, 1 / 30)), /** The city stands still, but the visitor goes on, and so does what takes them along: a vehicle, an elevator, the tour. */ still = !s.pace && !s.photo, mine = still ? dt : live; if (s.pace) this.stir = 0;
    if (live) this.director.update(live);
    p.frozen = s.photo; this.hands(p); p.update(dt); const D = this.drive; if (still) w.alone(() => D.update(mine, this.director.env)); /* (on foot too: what they have pushed still slides) */ else if (live) D.update(live, this.director.env); /* (in photo mode everything stands still) */ let yaw = p.yaw, pitch = p.pitch;
    if (p.mode === 'tour') { if (this.tour.update(mine)) w.renderer.cut(0.7); this.tour.apply(cam); yaw = this.tour.yaw; pitch = this.tour.pitch; } else p.apply(cam); D.apply(cam, dt);
    const c = cam.getPosition(); if (Math.hypot(c.x - s.x, c.z - s.z) > 90) this.stir = STIR; const env = this.director.env, prof = this.engine.device.gpuProfiler as unknown as { _frameTime?: number };
    if (!this.fixedScale && !waiting()) /* (two cities at once say nothing about what this machine can do) */ { this.quality.window = this.windowPixels(); if (this.quality.update(prof._frameTime ?? 0, interval, dt, this.cpu)) { this.engine.setDivisor(this.quality.divisor); this.engine.setPixels(this.quality.canvas); } w.renderer.scale = this.quality.scale; w.renderer.base = this.quality.pixels; w.renderer.output = this.quality.output;
      if (this.quality.id === 'auto' && this.quality.proven >= 0 && this.quality.proven !== this.proven) { this.proven = this.quality.proven; this.save('to.level', `${this.proven}@${Math.round(this.quality.window)}`); }
    }
    if ((live || (still && this.recrowd > 0)) && !waiting()) this.crowds(dt, interval);
    const tower = w.tower; if (tower) { tower.update(mine, env.time, p, c, this.touch.on, w.renderer.planes, live); p.deed = tower.deed; }
    w.lift.update(mine, env, p, this.touch.on); p.deed = w.lift.deed ?? tower?.deed ?? null; const own = D.own, on = !s.photo && this.onward.update(dt), way = !on && !p.deed && (own || p.mode === 'walk') && !s.photo && p.feet > -0.6 ? wayOn(p.x, p.z, own?.yaw ?? p.yaw, own?.y ?? p.feet) : null; if (way) p.deed = () => goOver(this, way.joint.to, { ...PLACES[0]!, x: way.x, z: way.z, yaw: way.yaw ?? own?.yaw ?? p.yaw, pitch: own ? 0 : p.pitch, level: way.level, car: D.ridden ?? undefined }); const far = this.onward.through; if (far && own && !this.left) { this.left = true; goOver(this, far.joint.to, { ...PLACES[0]!, x: far.x, z: far.z, yaw: far.yaw, pitch: 0, level: far.level, car: D.ridden ?? undefined }, '', D.pace); } if (p.mode === 'walk') { p.apply(cam); D.apply(cam, 0); yaw = p.yaw; pitch = p.pitch; }
    if (p.mode === 'walk' && mine) { if (still) w.alone(() => D.look(dt)); else D.look(dt); /* (whoever is on foot is as quick as ever, also where time goes slowly) */ p.deedAs = way ? 'way' : 'lift'; if (!p.deed && D.deed && (D.prompt || !this.touch.on)) { /* (the jump button of a phone only becomes another one where the screen says so) */ p.deed = D.deed; p.deedAs = D.near!; } }
    w.update(env, live || (still ? STILL : 0), { x: c.x, y: c.y, z: c.z, yaw, pitch, walking: p.mode === 'walk' && !s.photo, driving: D.on, covered: s.pad.menu, real: s.photo ? 0 : dt, still }, (this.lod += Math.abs(this.quality.lod - this.lod) < 0.004 ? this.quality.lod - this.lod : (this.quality.lod - this.lod) * Math.min(1, dt * 0.8))); standAt(c.x, c.z, c.y); w.late.update(dt);

    // what the HUD shows
    s.weather = this.director.weather; s.autoWeather = this.director.auto; s.clockRate = this.director.clockRate; s.mode = p.mode; s.x = c.x; s.y = p.mode === 'walk' ? p.y : c.y; s.z = c.z; s.yaw = yaw;
    this.where.update(c.x, c.z, dt); s.street = this.where.street; s.nearby = this.where.nearby; if (w.collider.sky && (D.on || p.mode === 'walk')) { const y = D.own?.y ?? p.feet; if (w.collider.sky.up(p.x, p.z, y) && Math.abs(y) > 1.5) [s.street, s.nearby] = [shortName(w.collider.sky.name(p.x, p.z, y)) || 'Gardiner ramp', '']; } const deep = w.metro?.text(); if (deep) [s.street, s.nearby] = deep; s.prompt = w.lift.prompt || tower?.prompt || (way ? way.joint.on + (own && own.speed > 3 ? '' /* (it goes on by itself) */ : `: ${this.touch.on ? 'touch the button' : 'press E'}`) : '') || (p.mode === 'walk' ? D.prompt : ''); s.drive = D.on ? D.dash : null; if (w.interior && D.on) { w.interior.night = env.night; w.interior.street = s.street; } if (w.lift.name) [s.street, s.nearby] = ['', w.lift.name]; if (tower?.name) { s.nearby = tower.name; if (tower.zone === 'top') s.street = ''; }
    this.fps += (1000 / Math.max(1, interval) - this.fps) * 0.05; s.fps = this.fps; s.gpuMs = this.quality.gpuMs; s.level = this.quality.level; [s.renderW, s.renderH] = w.renderer.renderSize; const k = w.counts(); s.counts.people = k.people; s.counts.vehicles = k.vehicles; s.counts.triangles = k.triangles; s.counts.drawCalls = k.draws;
    this.sound?.update(dt, w, { x: c.x, y: c.y, z: c.z, yaw, speed: D.on ? (D.dash.bike ? D.dash.kmh / 3.6 : 0) : p.speed, dist: p.dist, mode: p.mode, running: p.running, airborne: p.airborne, footing: p.footing, drive: D.on || D.knocks.length ? D.dash : null }, env, still ? 'city' : s.photo); if (D.knocks.length > 6) D.knocks.length = 0; // (without sound nobody takes them away)
    this.hud?.frame(); this.frames++; const ms = performance.now() - t0; this.cpu += (ms - this.cpu) * 0.05; s.cpuMs = this.cpu;
  }

  /** The buttons of a controller that belong to the walker; all others are menus and belong to the HUD. And what the hands feel. */
  private hands(p: Player): void {
    if (waiting() && !this.expected) return; const c = this.pad; c.poll(); if (!c.on) return; if (c.fresh.length) void this.sound?.resume();
    if (!c.menu && !this.state.photo) { if (c.fresh.includes('south')) p.hold('Space', true); if (c.fresh.includes('west') && !p.act() && p.mode === 'drive') p.hold('KeyE', true); } if (c.freed.includes('south')) p.hold('Space', false);
    if (p.thud > 2) c.rumble(Math.min(1, (p.thud - 1.6) / 7), 0.25, 70 + p.thud * 14); else if (p.hauledUp) c.rumble(0.12, 0.3, 80); else if (p.tremble) c.rumble(0, 0.28 * p.tremble, 220); p.thud = 0; p.hauledUp = false;
  }

  // --- things the HUD can ask for -----------------------------------------------------------------------------------
  private changed(): void { for (const f of this.listeners) f(); }
  on(_: 'change', cb: () => void): void { this.listeners.push(cb); }
  enter(): void {
    void this.sound?.resume(); this.canvas.focus();
    if (this.player?.mode !== 'tour' && !this.touch.on && !this.pad.on && !this.state.drag && matchMedia('(any-pointer: fine)').matches) { if (!this.canvas.requestPointerLock) { this.state.drag = true; if (this.player) this.player.drag = true; return; } void Promise.resolve(this.canvas.requestPointerLock()).catch(() => { /* the browser wants a pause after Esc; the next click works */ }); }
  }
  setHour(h: number): void {
    const d = Math.abs(((h - this.director.env.hour + 36) % 24) - 12), r = this.world?.renderer; if (d > 0.7) r?.cut(); else r?.hurry(); // a leap is a cut, a dragged sun is not
    this.director.setHour(h); this.changed();
  }
  setClockRate(r: number): void { this.director.clockRate = Math.max(0, r); this.changed(); }
  setWeather(k: WeatherKind | 'auto'): void { const now = !this.state.pace; /* (while nothing moves no cloud would ever arrive) */ this.director.setWeather(k, now); if (now) this.world?.renderer.cut(0.6); this.changed(); }
  setSeason(s: SeasonId): void { if (s !== this.director.env.season) { this.world?.renderer.cut(0.6); this.director.setSeason(s); this.director.anyDay(); if (!this.state.pace) this.director.jump(); } this.changed(); }
  setMood(m: Mood | 'auto'): void { this.world?.renderer.cut(0.6); this.director.setMood(m); this.changed(); }
  setMode(m: MoveMode): void {
    const p = this.player; if (!p || m === p.mode || m === 'drive') return; const got = this.drive.on ? this.drive.eject() : null; /* where somebody stands who has just got out */ if (got) this.world.renderer.cut();
    if (m === 'tour') { this.before = p.mode === 'walk' ? { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch } : got ? { ...got, yaw: p.yaw, pitch: 0 } : null; { const d = this.deep(); if (d && this.before) this.before = { ...this.before, ...d, y: d.level! }; } p.setMode('tour'); this.tour.start(); if (document.pointerLockElement) document.exitPointerLock(); this.world.renderer.cut(); }
    else if (p.mode === 'tour') {
      if (m === 'walk') { const b = this.before; this.world.tower?.arrive(b && this.world.tower.hosts(b.x, b.y, b.z) ? b : null); p.setMode('walk'); if (b) p.teleport(b.x, b.z, b.yaw, b.pitch, b.y); else p.teleport(this.tour.x, this.tour.z, this.tour.yaw); this.world.renderer.cut(); }
      else { const t = this.tour; p.setMode('fly'); p.place(t.x, t.y, t.z, t.yaw, t.pitch); }
    } else if (m === 'fly' && this.deep()) { const h = this.world.heightAt(p.x, p.z); p.setMode('fly'); p.place(p.x, Math.max(9, h + 3), p.z, p.yaw, Math.min(0, p.pitch)); this.world.renderer.cut(); } // from the subway one comes up over the roofs
    else { if (got) p.set(got.x, got.y, got.z); if (got || m === 'fly') p.lift(); else if (this.world.tower?.hosts(p.x, p.y - 1, p.z)) this.world.tower.arrive({ x: p.x, y: p.y - 1, z: p.z }); /* somebody flew in there */ p.setMode(m); }
    this.changed();
  }
  hold(key: HoldKey, on: boolean): void { this.player?.hold(key, on); }
  private selectQuality(q: QualityId): void {
    const wasFast = this.quality.phone60;
    this.state.quality = q; this.quality.set(q);
    if (this.quality.phone60 === wasFast) return;
    // Keep independent switches so changing back to Auto restores the player's choices.
    this.state.rt = this.quality.phone60 ? this.fastRays : this.regularRays;
    this.crowding.ceiling = this.quality.phone60 ? 0.7 : 1;
    this.crowded();
    if (this.world) {
      this.world.renderer.phone60 = this.quality.phone60;
      Object.assign(this.world.renderer.rt, this.state.rt);
      this.world.sim?.dose(...this.crowding.dose, false);
    }
  }
  setQuality(q: QualityId): void { this.world?.renderer.cut(); this.selectQuality(q); this.engine.setDivisor(this.quality.divisor); this.engine.setPixels(this.quality.canvas); this.save('to.quality', q); this.changed(); }
  setRt(f: RtFeature, on: boolean): void { this.state.rt[f] = on; if (this.world) this.world.renderer.rt[f] = on; this.changed(); }
  setDamage(on: boolean): void { this.state.damage = on; if (this.world?.damage) this.world.damage.on = on; this.save('to.damage', on ? 'on' : 'off'); this.changed(); }
  setVolume(v: number): void { this.state.volume = Math.min(1, Math.max(0, v)); if (v > 0) this.state.muted = false; this.sound?.setVolume(this.state.muted ? 0 : this.state.volume); this.save('to.volume', String(this.state.volume)); this.changed(); }
  toggleMute(): void { this.state.muted = !this.state.muted; this.sound?.setVolume(this.state.muted ? 0 : this.state.volume); this.changed(); }
  goTo(id: string): void { const q = PLACES.find((x) => x.id === id); if (!q || !this.player) return; this.stage.note(q.fair); this.go(q); }
  /** Chosen on the start screen while the city was still being built. */ private wish: Stand | null = null;
  travel(q: Stand): void { if (!this.player) { this.wish = q; standAt(q.x, q.z, q.y ?? (q.deck ? 300 : 0)); return; } this.stage.note(q.fair); this.go(q); }
  /** The same without a note for the way back. */
  go(q: Stand & { level?: number }): void { this.drive.eject(); if (this.player.mode === 'tour') this.player.setMode('walk'); this.arrive(q); if (q.car) this.drive.resume(q.car); this.moved(); }
  /** The picture has nothing to do with the last one, and what the HUD shows may be another thing now. */ moved(): void { this.world.renderer.cut(); this.changed(); }
  /** Pictures for which a city that stands still goes on, after a jump to other streets or a change of everybody in them: then they all are where they belong. */ private stir = 0;
  // --- from one map into the next without a stop, see onward.ts ---
  /** Somebody is on the way here. */ private expected = false; /** They are on the way out, to a new page. */ private left = false;
  /** What moves along. */ get moving(): Pick<Handover, 'sky' | 'picture' | 'crowd' | 'rt' | 'volume' | 'muted' | 'gridlock' | 'time'> { const s = this.state; return { sky: this.director.sky, picture: this.quality.known, crowd: this.crowding.known, rt: { ...s.rt }, volume: s.volume, muted: s.muted, gridlock: s.gridlock, time: s.pace }; }
  /** The visitor of another city goes on here. Nobody sees it yet. */
  goOn(h: Handover): void {
    const s = this.state, p = this.player, q = (h.picture as Quality).id; this.expected = true; this.director.sky = h.sky; if (q !== this.quality.id) this.selectQuality(q); this.quality.known = h.picture; this.engine.setDivisor(this.quality.divisor); this.engine.setPixels(this.quality.canvas); if (!this.fixedScale) { const r = this.world.renderer; r.scale = this.quality.scale; r.base = this.quality.pixels; r.output = this.quality.output; }
    this.crowding.known = h.crowd; this.crowded(); this.world.sim?.dose(...this.crowding.dose, false); for (const [f, on] of Object.entries(h.rt) as [RtFeature, boolean][]) if (on !== s.rt[f]) this.setRt(f, on); s.volume = h.volume; s.muted = h.muted; this.setGridlock(h.gridlock); s.pace = h.time;
    this.drive.eject(); this.arrive({ x: h.x, z: h.z, yaw: h.yaw, pitch: h.pitch, level: h.level }); if (h.car) { this.drive.resume(h.car); if (h.pace) this.drive.roll(h.pace); }
    if (h.company && this.world.sim?.traffic) welcome(this.world.sim.traffic, h.company as Fellow[], h.x, h.z); p.go(h.yaw + h.aside, h.pitch, h.stride); this.world.renderer.cut(0.2); void this.sound?.resume(); this.changed();
  }
  /** Built, but not wanted yet: the sound starts now, silently, because that takes longer than a picture may. */
  standBy(): void { this.sound?.setVolume(0); void this.sound?.resume(); }
  /** Now they see it. `drag`: the browser does not catch the mouse. */
  takeOver(drag: boolean): void { this.expected = false; this.state.drag = this.player.drag = drag; this.canvas.focus(); void this.sound?.resume(); this.sound?.setVolume(this.state.muted ? 0 : this.state.volume); }
  /** Its page goes, or its frame because nobody came: all cities of a page play through the same speakers, and nothing may go on playing there. */ hush(): void { this.sound?.end(); }
  /** The visitor has gone on into the next city. */ silence(): void { this.sound?.setVolume(0); setTimeout(() => this.sound?.end(), 600); }
  cross(area: string, place?: Place): void { goOver(this, area, place, place?.id); }
  /** Metres of free view from a spot before something solid stands in the way, up to 24. */
  ahead(x: number, z: number, yaw: number): number { const c = this.world?.collider, hx = -Math.sin(yaw), hz = -Math.cos(yaw); if (c) for (let t = 1; t < 24; t += 0.5) if (c.blocked(x + hx * t, z + hz * t, 0.1)) return t; return 24; }
  stands(x: number, z: number): boolean { const c = this.world?.collider; if (!c) return true; const k = c.surface(x, z); return k !== K.Road && k !== K.Track && k !== K.Pool && c.ground(x, z) > -1 && !c.blocked(x, z, 0.45); }
  /** Whoever is in the subway: where to put them when they come again. */
  deep(): Partial<Spot> | null { const p = this.player, m = this.world?.metro, w = p?.mode === 'walk' && p.feet < -0.6 ? m?.who?.() : null; return w && m!.inside(p.x, p.feet + 1.6, p.z) ? m!.again(w, p.yaw, p.pitch) : null; }
  /** `deck`: on their feet up in the CN Tower, see tower.ts. `level`: height of a floor in the subway; an id such as metro.queen.1 is one of its platforms, see app/metro.ts. */
  arrive(q: Stand & { deck?: boolean; level?: number; id?: string }): void { const p = this.player; if (q.fair) { this.director.fairDay(); this.world.renderer.cut(0.6); } if (q.id?.startsWith('metro.')) q = this.world.metro?.spot(q.id) ?? q; this.world.tower?.arrive(q.deck ? { x: q.x, y: q.y ?? DECK, z: q.z } : null); if (q.deck) { p.setMode('walk'); p.teleport(q.x, q.z, q.yaw, q.pitch ?? 0, q.y ?? DECK); } else if (q.y !== undefined) { p.setMode('fly'); p.place(q.x, q.y, q.z, q.yaw, q.pitch ?? 0); } else { p.setMode('walk'); p.teleport(q.x, q.z, q.yaw, q.pitch ?? 0, q.fair ? 0 : q.level); /* (the cars parked there leave with the first frame: no need to look for a free spot) */ } }
  setPhoto(on: boolean): void { this.state.photo = on; this.changed(); }
  capture(): void {
    // the WebGPU canvas is only readable in the same task as the frame that drew it
    this.engine.app.once('frameend', () => this.canvas.toBlob((b) => {
      if (!b) return; const d = new Date(), z = (n: number) => String(n).padStart(2, '0'), name = `toronto-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`;
      const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); };
      // on an iPhone a download ends up among the files; its share sheet can put a picture where the pictures are
      const files = [new File([b], name, { type: 'image/png' })]; if (this.touch.on && /apple/i.test(navigator.vendor) && navigator.canShare?.({ files })) navigator.share({ files }).catch((e: unknown) => { if ((e as DOMException).name !== 'AbortError') save(); }); else save();
    }, 'image/png'));
  }
  /** How many people and vehicles are out, see crowding.ts. */ private readonly crowding = new Crowding(); /** Seconds until a new choice is carried out: a control that is being dragged would exchange everybody ten times. */ private recrowd = 0;
  private crowded(): void { const c = this.crowding, s = this.state.crowd; s.auto = c.auto; s.people = c.level('people'); s.vehicles = c.level('vehicles'); }
  private chosen(): void { this.crowded(); this.recrowd = 0.4; const c = this.crowding; this.save('to.crowd', c.auto ? `auto@${c.room},${c.room}` : `own@${c.level('people')},${c.level('vehicles')}`); this.changed(); }
  setCrowd(k: 'people' | 'vehicles', share: number): void { this.crowding.set(k, share); this.chosen(); }
  /** Everybody stays where they are, and within some seconds the streets around them fill or empty. */
  setGridlock(on: boolean): void { if (on === this.state.gridlock) return; this.state.gridlock = on; this.save('to.gridlock', on ? 'on' : 'off'); if (this.state.ready) this.world.sim?.gridlock(on); this.changed(); }
  setPace(p: number): void { this.state.pace = Math.min(1, Math.max(0, p)); this.changed(); }
  setCrowdAuto(on: boolean): void { this.crowding.auto = on; if (!on) this.crowding.wish.people = this.crowding.wish.vehicles = Math.min(this.crowding.room, this.crowding.ceiling); this.chosen(); }
  private crowds(dt: number, interval: number): void {
    const sim = this.world.sim, c = this.crowding, q = this.quality; if (!sim) return;
    if (this.recrowd > 0) { if ((this.recrowd -= dt) <= 0) sim.dose(...c.dose, true); return; }
    if (!this.fixedScale && c.update(dt, this.cpu, interval, q.goal, q.bottom, q.fine)) { sim.dose(...c.dose, false); this.crowded(); this.save('to.crowd', `auto@${c.room},${c.room}`); this.changed(); }
  }
  private save(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* private window */ } }
}
