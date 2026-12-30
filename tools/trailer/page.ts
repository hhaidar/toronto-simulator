/**
 * The side of the recorder that lives in the page of the city (tools/trailer.ts puts it there). From then on time only passes when it is told to: every step gives the city exactly as much of it as the next
 * picture of the film needs, however long that takes to draw. It also plays what a shot asks for: its cars, an empty road, the chair, Darwin, the streetcar, and a mouse that can be seen.
 * `install` is sent over as text, so it must not use anything from outside of itself.
 */
import type { Crumple } from './crash.ts';
import type { Eye } from './moves.ts';
import type { Act, Car } from './shots.ts';

/** `mark`: seconds from the first picture to the moment that the shot is about; `still`: seconds before the first picture at which everything begins to move. */
export interface Setup { act: Act | null; mark: number; still: number; /** Vehicles break. */ breaks: boolean; /** Where the camera will be at the mark: it moves towards the streetcar. */ gate: number; /** How many pixels are drawn; by itself the city stops at 2.3 million. */ pixels: number }
/** Part of the road: whatever drives between `back` metres behind a point and `ahead` metres before it, and no further to the side than `wide`. */
export interface Strip { x: number; z: number; yaw: number; back: number; ahead: number; wide: number }
/** What one step of the city is told. */
export interface Order {
  /** Milliseconds that go by. */ ms: number; /** Seconds in the city since the first picture, negative before it. */ t: number; /** Where the camera is; null: the visitor looks for themselves. */ eye: Eye | null; /** Somebody stands where the camera is. */ there: boolean;
  /** The clock of ships and clouds, seconds. */ time?: number; cars?: Car[]; /** Only make their shapes ready. */ garage?: boolean; /** What becomes of their bodies in this picture. */ blows?: { who: number; q: Crumple }[]; /** Share of the traffic that may stay. */ share: number; clear?: Strip[]; /** Circles that people keep out of. */ keep?: readonly (readonly [x: number, z: number, r: number])[];
  /** Everything begins to move, and the chair is thrown. */ go?: boolean; mouse?: { x: number; y: number; down: boolean }; /** It is about to be photographed. */ show?: boolean;
}
export interface Report {
  /** Complaints of the city. */ errors: string[]; /** All that is large and comes late is there. */ calm: boolean; /** What the shot waits for can begin. */ ready: boolean; /** It has happened. */ done: boolean;
  /** What the camera follows, and where it will come down. */ thing: { x: number; y: number; z: number; vx: number; vy: number; vz: number; to: [x: number, z: number] } | null; note: string; vehicles: number; people: number;
}
export interface Film { waits(): boolean; begin(): void; step(o: Order): Promise<Report> }

/* eslint-disable @typescript-eslint/no-explicit-any */
export function install(o: Setup): void {
  const w = window as any, S = w.__sim, W = S.world, city = W.sim, D = S.director, P = S.player, E = S.engine, chip = E.device.wgpu as GPUDevice, errors: string[] = [], owns: any[] = [], deg = 180 / Math.PI; let gone = false; void chip.lost.then((l) => { gone = true; errors.push(`the graphics chip has gone: ${l.message}`); });
  window.addEventListener('error', (e) => { errors.push(String(e.message)); }); window.addEventListener('unhandledrejection', (e) => { errors.push(String(e.reason)); });

  // ---- time. Whatever asks for the hour within a step gets a little more than before, as ever, but never as much as the next step brings: so it does not run backwards, however short the steps are
  const real = performance.now.bind(performance), frame = window.requestAnimationFrame.bind(window), later = (): Promise<void> => new Promise((r) => { frame(() => r()); }); let queue: FrameRequestCallback[] = [], at = 0, began = 0, room = 0, on = false, last = 0;
  window.requestAnimationFrame = (f) => queue.push(f); S.quality.update = () => false; if (o.pixels > 2.3e6) { E.setPixels(o.pixels); W.renderer.base = W.renderer.output = o.pixels; }
  const played = new Map<Animation, number>(); /** What moves by itself in the interface keeps the time of the film too. */
  const moving = (): void => { for (const a of document.getAnimations()) { if (a.playState === 'finished') continue; if (!played.has(a)) { a.pause(); played.set(a, at); } const end = Number(a.effect?.getComputedTiming().endTime ?? 0), t = at - played.get(a)!; if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t; } };

  // ---- the camera
  let eye: Eye | null = null; const cam = E.camera, walks = P.update.bind(P), looks = P.apply.bind(P);
  P.update = (dt: number) => { if (!eye) walks(dt); }; P.apply = (c: any) => { if (!eye) { looks(c); return; } c.setPosition(eye.x, eye.y, eye.z); c.setEulerAngles(eye.pitch * deg, eye.yaw * deg, 0); if (eye.roll) c.rotateLocal(0, 0, eye.roll * deg); }; S.drive.apply = () => {};
  let there = false; const greet = W.greet.bind(W); W.greet = (c: any) => { if (!eye) greet(c); else if (there) city.setPlayer(c.x, c.z, false, c.y - 1.6); else city.setPlayer(1e6, 1e6); };

  // ---- cars
  if (o.breaks) S.setDamage(true); const put = (cars: Car[], dt: number, garage: boolean): void => {
    for (const [i, c] of cars.entries()) {
      let q = owns[i]; if (!q) { const r = S.stage.rides.find((r: any) => r.id === c.ride); if (!r) throw new Error(`there is no ${c.ride}`); q = owns[i] = city.own.add(r.type, c.x, c.y, c.z, c.yaw, S.stage.tint(r, c.paint ?? 'any')); if (i) q.driven = q.mine = false; void W.objects.bring([W.vehicleModels[W.fleet.kindOf(q.type, q.id, q.tint)].model]); /* the first one gets the finest shape, see app/finest.ts */ }
      const v = garage ? 0 : c.speed ?? 0; q.x = c.x; q.y = garage ? c.y - 60 : c.y; q.z = c.z; q.yaw = c.yaw; q.speed = v; q.vx = c.vx ?? -Math.sin(c.yaw) * v; q.vz = c.vz ?? -Math.cos(c.yaw) * v; q.dist = c.dist ?? q.dist + v * dt; q.steer = c.steer ?? 0; q.pitch = c.pitch ?? 0; q.roll = c.roll ?? 0; q.rock = c.rock ?? 0; q.lights = garage ? 0 : (c.head ? 1 : 0) | (c.brake ? 2 : 0); q.flags = c.empty ? 2 : 0; q.loose = false; q.left = 0;
    }
  };
  /** What the game makes of a blow at one stroke grows from picture to picture here: every picture asks for the body as it is by then, and waits for it. Nothing else may touch these two. */
  const bodies = async (l: NonNullable<Order['blows']>): Promise<(() => void)[]> => {
    const M = W.damage, all: (() => void)[] = []; for (const who of new Set(l.map((b) => b.who))) {
      const own = owns[who], q = l.filter((b) => b.who === who).map((b) => b.q), fine = who === 0; let c = M.cases.get(own.id);
      if (!c) { c = { like: own.id, type: own.type, tint: own.tint, base: W.fleet.kindOf(own.type, own.id, own.tint), at: -1, wreck: null, queue: [], free: [], since: 0, busy: true, fine: false, got: null, hurt: { grind: 0, drag: 0, steam: 0, rattle: 0, misfire: 0, flat: 0 }, seen: 0, steam: 0, short: null }; M.cases.set(own.id, c); }
      const r = await M.shop.ask({ id: M.models[c.base].v.id, fine, wreck: q[q.length - 1]!.wreck, hits: [], free: q.flatMap((b) => b.free) }); r.snaps = q.flatMap((b) => b.snaps); all.push(() => { /* every take the same */ const dice = Math.random; let k = 4711 + who; Math.random = () => (k = (k * 48271) % 2147483647) / 2147483647; c.seen = 0; try { M.shape(c, r, fine); } finally { Math.random = dice; } });
    } return all;
  };
  /** For the sound: at which second of the city, counted from the first picture, something large that has come off meets the road, and when it lies still. */
  const falls = new Map<any, { road: boolean; still: boolean }>(), listen = (t: number): void => {
    for (const l of W.damage.loose) { if (!l || l.body.kg < 5) continue; const b = l.body, v = Math.hypot(b.vx, b.vy, b.vz); let f = falls.get(b); if (!f) { falls.set(b, (f = { road: false, still: false })); console.warn(`comes off at ${t.toFixed(3)} s of the city`); } if (!f.road && b.touching > 0) { f.road = true; console.warn(`meets the road at ${t.toFixed(3)} s of the city, ${v.toFixed(1)} m/s`); } if (f.road && !f.still && (v < 0.1 || !b.awake)) { f.still = true; console.warn(`lies still at ${t.toFixed(3)} s of the city`); } }
  };
  /** Takes away who is too many, and whoever is in the way. Streetcars and police on bicycles belong to others. */
  const clear = (share: number, strips: readonly Strip[]): void => {
    const T = city.traffic, c = cam.getPosition(); if (share >= 1 && !strips.length) return;
    for (let v = T.hi - 1; v >= 0; v--) {
      if (!T.alive[v] || T.tram[v] >= 0 || T.duo[v]) continue; const x = T.x[v], z = T.z[v]; let off = share < 1 && (T.id[v] * 0.6180339887) % 1 >= share && Math.hypot(x - c.x, z - c.z) < 460;
      for (const q of strips) { const s = Math.sin(q.yaw), k = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z, on = -s * dx - k * dz; if (on > -q.back && on < q.ahead && Math.abs(k * dx - s * dz) < q.wide) off = true; } if (off) city.flow.remove(v);
    }
  };

  /** Before anything moves, whoever stands in one of these circles is taken away, with their friends; later on people only walk round them. Whoever is on an errand belongs to somebody else. */
  const shoo = (rooms: readonly (readonly [number, number, number])[]): void => {
    const F = city.folk, ERRAND = 7, MATES = 4; if (rooms.length) for (let i = F.n - 1; i >= 0; i--) if (F.st[i] !== ERRAND && rooms.some(([x, z, r]) => Math.hypot(F.x[i] - x, F.z[i] - z) < r + 0.4)) { const g = F.grp[i]; if (g < 0) F.dismiss(i); else for (let k = 0; k < F.gn[g]; k++) F.dismiss(F.gm[g * MATES + k]); }
  };

  // ---- what happens there
  const none = (): void => {}, yes = (): boolean => true; if (W.encounters && o.act !== 'chair') { W.encounters.stop(); W.encounters.look = none; } /* nobody famous walks through the picture */ let ready: () => boolean = yes, done = (): boolean => false, thing = (): Report['thing'] => null, before: (o: Order) => void = none, own: () => [number, number, number][] = () => [], note = '';
  if (o.act === 'chair') {
    // it waits up there until the film says so, and is thrown wherever the camera is
    let C: any = null, go = false; W.encounters.stop(); void W.encounters.begin('chair', 0).then((ok: boolean) => { if (!ok) errors.push('the chair has not come'); });
    before = (q) => { const a = W.encounters.act; go ||= !!q.go; if (a?.name !== 'chair' || a.over) return; if (a !== C) { C = a; const wait = a.wait.bind(a); a.wait = (dt: number, e: any) => { if (!go) { a.time = a.close = 0; return; } a.time = a.close = 99; wait(dt, { ...e, y: 50 }, false); }; } if (C.told !== 'lies') C.rooms = [{ x: C.x, z: C.z, r: 5.6, own: new Set() }, ...(q.keep ?? []).map(([x, z, r]) => ({ x, z, r, own: new Set() }))]; note = `${C.told}, ${C.drop ? `${C.drop.body.y.toFixed(1)} m up` : 'not thrown yet'}, lands at ${C.x.toFixed(1)}, ${C.z.toFixed(1)}`; };
    own = () => (C ? [[C.x, C.z, 5.6]] : []); ready = () => !!C && C.told === 'waits' && C.empty(); done = () => !!C && C.hit > 0; thing = () => { if (!C) return null; const b = C.drop?.body, to: [number, number] = [C.x, C.z]; return b ? { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, to } : { x: C.x, y: 133.5, z: 530.9, vx: 0, vy: 0, vz: 0, to }; };
  } else if (o.act === 'darwin') {
    // he looks around until the mark, then he sees the camera, and is off
    const wild = city.wild, M = wild.darwin; if (!wild.callDarwin()) errors.push('there is no IKEA here'); let home = false, seen = false; const DOES = { Stand: 0, Alert: 6 };
    before = (q) => { if (M.s.kind[M.i] === 0) return; note = `does ${M.s.does[M.i]} at ${M.s.x[M.i].toFixed(1)}, ${M.s.z[M.i].toFixed(1)}`; if (q.t < -o.still || !home) { home = true; M.target(0.65, 1.1); M.put(M.tx, M.tz); M.s.yaw[M.i] = Math.atan2(-M.front.nx, -M.front.nz); M.act(DOES.Stand, 9); M.cooldown = 99; /* and does not step aside for anybody */ M.hurry = 99; } else if (q.t >= o.mark && !seen) { seen = true; M.act(DOES.Alert, 0.8); M.cooldown = 8; M.peer = false; } };
    ready = () => M.s.kind[M.i] !== 0; done = () => seen;
  } else if (o.act === 'streetcar') {
    // it is on its way east on the other track, and its nose will reach the edge of the picture at the mark; none may come on the track of the camera
    const V = city.vehicles, FRONT = 8, REAR = 10, /** Metres from the middle of its first part to the camera when its nose leaves the picture. */ NOSE = 7.6; let near = 1e3, fast = 0, other = 1e3;
    before = () => { const x = o.gate; near = other = 1e3; for (let k = 0; k < V.count; k++) if (V.type[k] >= FRONT && V.type[k] <= REAR && V.z[k] > 640) { const d = V.x[k] - x, s = Math.sin(V.yaw[k]); if (s < -0.7 && V.type[k] === FRONT && d < 20 && -d - NOSE < near) { near = -d - NOSE; fast = V.speed[k]; } if (s > 0.7 && d > -30) other = Math.min(other, d); } note = near < 1e3 ? `${near.toFixed(1)} m away, ${fast.toFixed(1)} m/s` : 'none in sight'; };
    ready = () => { const early = near / fast - o.mark - o.still; return fast > 6 && early < 0.025 && early > -0.1 && other > 110; }; done = () => near < 0;
  }

  // ---- a mouse that can be seen: the picture of a page has none
  let arrow: HTMLElement | null = null; const point = ({ x, y, down }: { x: number; y: number; down: boolean }): void => { if (!arrow) { arrow = document.createElement('div'); arrow.innerHTML = '<svg width="30" height="42" viewBox="0 0 15 21"><path d="M1 1v15.2l3.6-3.4 2.4 5.7 2.7-1.1-2.4-5.6h5z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>'; arrow.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;transform-origin:3px 3px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))'; document.body.append(arrow); } arrow.style.transform = `translate(${x}px,${y}px) scale(${down ? 0.84 : 1})`; };

  const step = async (q: Order): Promise<Report> => {
    const bent = q.blows?.length ? await bodies(q.blows) : [];
    await new Promise<void>((next, stop) => frame(() => {
      try {
        eye = q.eye; there = q.there; if (eye) { P.mode = 'fly'; P.place(eye.x, eye.y, eye.z, eye.yaw, eye.pitch); cam.camera.fov = eye.fov; } if (q.time !== undefined) D.env.time = q.time; if (o.act !== 'chair') city.folk.rooms = (q.keep ?? []).map(([x, z, r]) => ({ x, z, r, own: new Set() }));
        if (q.cars) put(q.cars, q.ms / 1000, !!q.garage); clear(q.share, q.clear ?? []); before(q); if (!q.go) shoo([...(q.keep ?? []), ...own()]); for (const f of bent) f(); if (q.mouse) point(q.mouse);
      } catch (e) { stop(e); return; }
      const l = queue; queue = []; at += q.ms; began = real(); room = Math.min(14, q.ms * 0.8); on = true; for (const f of l) try { f(at); } catch (e) { errors.push(String((e as Error)?.stack ?? e).slice(0, 400)); } on = false; moving(); if (o.breaks) listen(q.t); next();
    }));
    /* what smooths the edges over several pictures cannot know that a body has bent: the same moment once more, and it can */ if (bent.length) await new Promise<void>((next) => frame(() => { const l = queue; queue = []; at += 0.001; began = real(); on = true; for (const f of l) try { f(at); } catch (e) { errors.push(String((e as Error)?.stack ?? e).slice(0, 400)); } on = false; next(); }));
    if (gone) throw new Error(errors.at(-1)); await chip.queue.onSubmittedWorkDone(); if (q.show) { await later(); await later(); }
    return { errors: errors.splice(0), calm: W.late.idle && !W.rooms.hungry, ready: ready(), done: done(), thing: thing(), note, vehicles: city.vehicles.count, people: city.peds.count };
  };
  w.__film = { waits: () => queue.length > 0, begin: () => { at = last = real(); performance.now = () => (last = Math.max(last, at + (on ? Math.min(real() - began, room) : room))); }, step } satisfies Film;
}
