/**
 * Plays with fingers: walks with the fixed stick and looks around at the same time, runs, jumps, gets on a bicycle and off again, flies, opens the
 * panel, the map and the help, rotates the device and back, and picks up a mouse and keys in between. Says what worked, and leaves pictures.
 *
 *   bun tools/touch.ts [--out folder] [--device phone|tablet|small] [--landscape] [--gyro] [--place union] [--hour 14]
 *
 * This is the touch emulation of a browser on a computer. It proves that the controls work together, not how they feel in a hand.
 */
import { flags, launch, relay } from './lib/browser.ts';

const { f } = flags(), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`, out = f.out, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DEVICES: Record<string, { w: number; h: number; dpr: number; /** notch and home bar: top, right, bottom, left, when held upright */ safe: [number, number, number, number]; ua: string }> = {
  phone: { w: 390, h: 844, dpr: 3, safe: [47, 0, 34, 0], ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' },
  small: { w: 360, h: 640, dpr: 3, safe: [0, 0, 0, 0], ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' },
  tablet: { w: 820, h: 1180, dpr: 2, safe: [24, 0, 20, 0], ua: 'Mozilla/5.0 (iPad; CPU OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' },
};
const d = DEVICES[f.device ?? 'phone'] ?? DEVICES.phone!, { page, close } = await launch({ width: 1300, height: 1500 }), errors = relay(page, false), cdp = await page.createCDPSession(); let W = d.w, H = d.h, passed = 0, failed = 0, n = 0;
const ok = (what: string, good: boolean, detail = '') => { good ? passed++ : failed++; console.log(`${good ? 'ok  ' : 'FAIL'} ${what}${detail ? `  (${detail})` : ''}`); };
const hold = async (flat: boolean) => {
  [W, H] = flat ? [d.h, d.w] : [d.w, d.h]; const [t, r, b, l] = d.safe, side = Math.max(t, 0), low = b ? 21 : 0, s = flat ? { top: 0, right: side, bottom: low, left: side } : { top: t, right: r, bottom: b, left: l };
  await page.emulate({ viewport: { width: W, height: H, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: true, isLandscape: flat }, userAgent: d.ua });
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { ...s, topMax: s.top, rightMax: s.right, bottomMax: s.bottom, leftMax: s.left } }).catch(() => {});
};
type Finger = [x: number, y: number, id: number]; const fingers = new Map<number, Finger>();
const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()].map(([x, y, id]) => ({ x, y, id })) });
const down = (id: number, x: number, y: number) => { fingers.set(id, [x, y, id]); return send('touchStart'); }, up = (id: number) => { const p = fingers.get(id); fingers.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: fingers.size && p ? [{ x: p[0], y: p[1], id }] : [] }); }; // with others still down the one that leaves is named; one that is merely missing in the next list stays
const drag = async (moves: Finger[], ms: number) => { const from = moves.map(([, , id]) => fingers.get(id)!), steps = Math.max(1, Math.round(ms / 16)); for (let i = 1; i <= steps; i++) { moves.forEach(([x, y, id], k) => fingers.set(id, [from[k]![0] + ((x - from[k]![0]) * i) / steps, from[k]![1] + ((y - from[k]![1]) * i) / steps, id])); await send('touchMove'); await wait(12); } };
const me = () => page.evaluate(() => { const S = (window as any).__sim, p = S.player, t = S.state.touch; return { mode: S.state.mode, bike: S.state.drive?.bike, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, speed: p.speed, dist: p.dist, air: p.airborne, footing: p.footing, leap: t.leap, on: t.on, thumb: { ...t.thumb }, over: document.querySelector<HTMLElement>('.th')!.dataset.over ?? 'none', touch: document.querySelector('.th')!.classList.contains('is-touch') }; });
const middle = (sel: string) => page.evaluate((s: string) => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.width ? ([r.left + r.width / 2, r.top + r.height / 2] as [number, number]) : null; }, sel);
const tap = async (sel: string, id = 9) => { const m = await middle(sel); if (!m) { ok(`${sel} can be tapped`, false); return; } await down(id, ...m); await wait(60); await up(id); };
const shot = async (name: string) => { if (out) { await Bun.write(`${out}/${String(++n).padStart(2, '0')}-${name}.png`, Buffer.from(await page.screenshot({ type: 'png' }))); } };
const frames = (k: number) => page.evaluate((k: number) => new Promise<void>((done) => { const S = (window as any).__sim, end = S.frames + k, see = () => (S.frames >= end ? done() : requestAnimationFrame(see)); see(); }), k);

// Simulate a phone that asks for permission. Deny once, then grant on retry.
if (f.gyro) await page.evaluateOnNewDocument(() => {
  if (!window.DeviceOrientationEvent) return; // initial empty document
  let asks = 0;
  Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { value: async () => ++asks === 1 ? 'denied' : 'granted' });
});
const turn = async (alpha: number, beta: number, gamma = 0) => {
  await page.evaluate((alpha, beta, gamma) => {
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta, gamma }));
  }, alpha, beta, gamma);
  await frames(5);
};
const gyro = '[aria-label="Gyroscope"]';
const look = async (yaw: number) => {
  const angle = await page.evaluate(() => screen.orientation.angle);
  const side = angle === 90 ? 1 : angle === 270 ? -1 : 0;
  await turn(yaw + side * 90, side ? 0 : 90, side * -90);
  await wait(200); // let the camera settle at high frame rates
};

// the way back of Android is a button of the system; its answer can be asked for by hand
await page.evaluateOnNewDocument(() => { const w = window as any, W = w.CloseWatcher; if (W) w.CloseWatcher = class extends W { constructor() { super(); w.__back = this; } }; });

try {
  const flat = !!f.landscape;
  await hold(flat); await page.goto(`${base}/?place=${f.place ?? 'union'}&hour=${f.hour ?? 14}&season=summer&weather=${f.weather ?? 'fair'}&clock=0`, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.th-atlas'); await wait(900);
  if (await middle('#th-anyway')) { await shot('notice'); await tap('#th-anyway'); }
  await page.waitForSelector('.is-ready .th-go:not(:disabled)', { timeout: 90_000 }); await wait(500); await shot('start');
  await tap('.th-atlas .th-go'); await page.waitForSelector('.th.is-in', { timeout: 5000 }); await wait(1000);
  // Turn as soon as the start screen opens onto the street, then return to the starting orientation.
  await hold(!flat); await wait(800);
  ok('the canvas follows a turn on entry', await page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('#view')!; return c.clientWidth === innerWidth && c.clientHeight === innerHeight && Math.abs(c.width / c.height - innerWidth / innerHeight) < .01; }));
  await hold(flat); await page.waitForFunction(() => !!(window as any).__sim, { timeout: 90_000 }); await wait(1400); const a = await me(); ok('a tap on the start button steps out, and the buttons for fingers are there', a.touch && a.on && !!(await middle('.k-jump')) && !!(await middle('.k-menu'))); await shot('street');
  const box = (sel: string) => page.evaluate((s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
  const clear = (rects: Awaited<ReturnType<typeof box>>[]) => rects.every((p, i) => p.r > p.l && p.b > p.t && p.l >= 0 && p.t >= 0 && p.r <= W && p.b <= H && !rects.some((q, k) => k > i && p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b));
  const all = await Promise.all(['.th-stick', '.k-jump', '.th-way', '.k-menu'].map(box));
  const [stick, act, way, menu] = all as [typeof all[0], typeof all[0], typeof all[0], typeof all[0]]; ok('stick bottom left, one button bottom right, menu top left, compass top right, and nothing touches anything', clear(all) && stick.r < W / 2 && stick.b > H * 0.75 && act.l > W / 2 && act.b > H * 0.75 && menu.r < W / 2 && menu.b < H / 3 && way.l > menu.r && way.b < H / 3);
  ok('a finger finds at least 44 pixels of each', [act, way, menu].every((q) => q.r - q.l >= 44 && q.b - q.t >= 44)); ok('no small map and no sign on the glass', await page.evaluate(() => getComputedStyle(document.querySelector('.th-dial')!).display === 'none' && getComputedStyle(document.querySelector('.th-sign')!).opacity === '0'));
  const tips = () => page.evaluate(() => ['.to-walk', '.to-look'].map((q) => Number(getComputedStyle(document.querySelector(q)!).opacity) > 0.5)), rose = () => page.evaluate(() => Number(/rotate\((-?[\d.]+)deg/.exec((document.querySelector('.th-rose') as unknown as HTMLElement).style.transform)?.[1] ?? NaN)); const t0 = await tips(); ok('the first time a word stands beside each thumb', t0[0]! && t0[1]!);

  // both thumbs at once; the left one lands a little beside the middle, which is not a step yet, and the stick stays where it is
  const R = (stick.r - stick.l) / 2, lx = stick.l + R, ly = stick.t + R, rx = W * 0.8, ry = H * 0.5; const rest0 = await me(); await down(1, lx + R * 0.35, ly + R * 0.3); await wait(400); const rest1 = await me(); ok('a thumb that only rests on the stick does not walk', rest1.speed < 0.1 && rest1.thumb.on, `${(rest1.dist - rest0.dist).toFixed(2)} m`); await drag([[lx, ly - R * 0.92, 1]], 120); await wait(500); const b = await me(); ok('the left thumb walks', b.speed > 1.2 && b.speed < 2.2, `${b.speed.toFixed(2)} m/s`);
  await down(2, rx, ry); const n0 = await rose(); await drag([[rx - 110, ry + 24, 2]], 500); const c = await me(), n1 = await rose(); ok('and the right one looks around meanwhile', Math.abs(c.yaw - b.yaw) > 0.25 && c.speed > 1.2, `turned ${(((b.yaw - c.yaw) * 180) / Math.PI).toFixed(0)}° while walking at ${c.speed.toFixed(2)} m/s`);
  const turned = ((c.yaw - b.yaw) * 180) / Math.PI; ok('the compass turns with the view', Math.abs(n1 - n0 - turned) < 2, `${(n1 - n0).toFixed(1)}° and ${turned.toFixed(1)}°`);
  // a second finger on the right: nothing jumps when it comes, only the first one turns the view, and when that is lifted the second goes on from where it is
  await down(4, rx + 20, ry + 60); await wait(120); const f0 = await me(); await drag([[rx - 60, ry + 60, 4]], 200); await wait(80); const f1 = await me(); await up(2); await wait(120); const f2 = await me(); await drag([[rx - 130, ry + 60, 4]], 200); await wait(80); const f3 = await me(); await up(4);
  ok('a second finger on the right changes nothing until the first one is lifted, then it looks', Math.abs(f0.yaw - c.yaw) < 0.03 && Math.abs(f1.yaw - f0.yaw) < 0.03 && Math.abs(f2.yaw - f1.yaw) < 0.03 && Math.abs(f3.yaw - f2.yaw) > 0.1 && f3.speed > 1.2, [f0.yaw - c.yaw, f1.yaw - f0.yaw, f2.yaw - f1.yaw, f3.yaw - f2.yaw].map((v) => v.toFixed(3)).join(', ')); await wait(450); const t1 = await tips(); ok('both words are gone, and stay away', !t1[0] && !t1[1] && (await page.evaluate(() => localStorage.getItem('to.tip.walk') === '1' && localStorage.getItem('to.tip.look') === '1')));
  await down(2, rx, ry);
  await drag([[lx + 10, ly - R * 2.4, 1]], 160); await wait(900); const r = await me(), now = await box('.th-stick'), knob = await middle('.th-knob'); ok('past the rim one runs', r.speed > 4 && r.thumb.run, `${r.speed.toFixed(2)} m/s`); ok('the stick has not moved, and the knob stays at its rim', now.l === stick.l && now.t === stick.t && !!knob && Math.abs(Math.hypot(knob[0] - lx, knob[1] - ly) - R * 1.06) < 3); await shot('run');
  await tap('.k-jump', 3); await frames(3); const j = await me(); ok('a third finger jumps while both others stay', j.air && j.thumb.on, `${j.y.toFixed(2)} m up`); await wait(900);
  await up(2); await up(1); await wait(500); const s = await me(); ok('fingers up: standing still', s.speed < 0.1 && !s.thumb.on, `${s.dist.toFixed(1)} m walked`);
  await down(1, lx + R * 2.6, ly - R * 1.4); await drag([[lx + R * 2.6 + 70, ly - R * 1.4, 1]], 250); const e = await me(); await up(1); ok('beside the stick a finger looks around, also on the left', Math.abs(e.yaw - s.yaw) > 0.1 && e.speed < 0.1);
  await wait(700); const at = (await middle('.k-jump'))!, w0 = await me(); /* (the view glides on for a moment after the last drag) */ await down(3, ...at); await drag([[at[0] + 5, at[1] + 4, 3]], 60); await up(3); await wait(900); const w1 = await me(); ok('a tap that slips a little does not turn the view', Math.abs(w1.yaw - w0.yaw) < 0.005);
  const mid = (await middle('.th-way'))!; await down(2, ...mid); await drag([[mid[0] - 90, mid[1] - 20, 2]], 250); await up(2); await wait(400); const q0 = await me(); ok('drawn over the compass it looks around too, and opens nothing', Math.abs(q0.yaw - w1.yaw) > 0.1 && q0.over === 'none');

  if (f.gyro) {
    await tap('.k-menu'); await wait(700); await tap('.th-tabs button:last-child'); await wait(350);
    await tap(gyro); await wait(300);
    ok('motion is optional and a denial explains how to retry', await page.evaluate(() => document.querySelector('#th-motion-note')!.textContent!.includes('Allow motion')));
    await tap(gyro); await wait(200);
    await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation')));
    ok('an empty reading cannot enable motion', !await middle('[aria-label="Gyroscope sensitivity"]'));
    await turn(0, 90); await shot('gyro-settings');
    ok('a reading enables sensitivity', !!await middle('[aria-label="Gyroscope sensitivity"]'));
    const still = await me(); await turn(15, 90);
    ok('motion is paused in menus', Math.abs((await me()).yaw - still.yaw) < .01);
    await tap('.k-menu'); await wait(600);
    ok('the recenter button is clear of the other controls', clear([...all, await box('.k-center')]));
    await shot('gyro-street');
    await look(0); const first = await me(); await look(15); const second = await me();
    const moved = second.yaw - first.yaw;
    ok('a 15° turn moves the view by 15°', Math.abs(moved - Math.PI / 12) < .015, String(moved));
    await look(15);
    ok('holding still stops turning', Math.abs((await me()).yaw - second.yaw) < .015);
    await tap('.k-center'); await wait(350);
    ok('recentering levels the view', Math.abs((await me()).pitch) < .01);
    await down(1, rx, ry); await drag([[rx - 90, ry, 1]], 250); await up(1); await wait(200);
    ok('drag still adjusts the view', Math.abs((await me()).yaw - second.yaw) > .15);
    const beforeTurn = await me();
    await hold(!flat); await wait(800); await turn(180, 10, 30);
    const afterTurn = await me();
    ok('turning the screen establishes a new reference', Math.abs(afterTurn.yaw - beforeTurn.yaw) + Math.abs(afterTurn.pitch - beforeTurn.pitch) < .01);
    await hold(flat); await wait(800);
  }

  // onto a bicycle and off again
  const bike = await page.evaluate(() => {
    const S = (window as any).__sim, p = S.player, col = S.world.collider, list = S.world.streets.furniture.filter((q: any) => q[0] === 'bike_share' || q[0] === 'bike_ebike').sort((a: any, b: any) => Math.hypot(a[1] - p.x, a[2] - p.z) - Math.hypot(b[1] - p.x, b[2] - p.z));
    for (const [, bx, bz] of list.slice(0, 40)) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, x = bx + Math.sin(a) * 0.8, z = bz + Math.cos(a) * 0.8; if (col.blocked(x, z)) continue; if (col.ledge(x, z, -Math.sin(a), -Math.cos(a), 0.15, 0.42, 1.6)) { p.teleport(x, z, a, -0.25); S.world.renderer.cut(); return { x, z, a }; } } return null;
  });
  if (!bike) ok('a bicycle to ride', false); else {
    await wait(900); const q = await me(); ok('in front of a bicycle the button offers a ride', q.leap === 'bike', q.leap); await shot('bicycle');
    await tap('.k-jump'); await wait(1300); const o = await me(); ok('a tap gets on the bike', o.mode === 'drive' && o.bike, o.mode);
    const riding = await Promise.all(['.th-stick', '.th-gplate', '.k-out', '.k-view', '.k-horn'].map(box));
    ok('the speedometer and riding controls are visible and separate', clear(riding)); await shot('on-bicycle');
    if (f.gyro) {
      const steer = () => page.evaluate(() => (window as any).__sim.player.wheel().right);
      await turn(0, 0); await turn(340, 0);
      ok('clockwise tilt steers right', await steer() > .5);
      await tap('.k-center'); await wait(300);
      ok('recentering straightens the wheel', await steer() === 0);
      await turn(0, 0);
      ok('counterclockwise tilt steers left', await steer() < -.5);
    }
    await tap('.k-out'); await wait(1500); ok('the exit button gets off the bike', (await me()).mode === 'walk');
  }

  // panel, map, help
  await tap('.k-menu'); await wait(800); ok('the button at the top opens the menu', (await me()).over === 'panel'); await shot('panel');
  const scroll = () => page.evaluate(() => document.querySelector('.th-pages')!.scrollTop), before = await scroll(); const pg = (await box('.th-pages')), px = (pg.l + pg.r) / 2; await down(4, px, Math.min(pg.b, H) - 65); await drag([[px, Math.min(pg.b, H) - 65 - Math.min(170, (Math.min(pg.b, H) - pg.t) * 0.7), 4]], 300); await up(4); await wait(700); const after = await scroll(), still = await me(); ok('a finger scrolls it, not the page', after > before + 60 || H > 1000, `${after - before} px`); ok('and nobody walks off meanwhile', still.speed < 0.1);
  await tap('.k-menu'); await wait(700); ok('and closes it', (await me()).over === 'none');
  await tap('.th-way'); await wait(1000); ok('a tap on the compass opens the map', (await me()).over === 'map'); const scale = () => page.evaluate(() => (window as any).__sim.hud.atlas.scale as number), z0 = await scale(); await down(5, W * 0.64, H * 0.5); await down(6, W * 0.74, H * 0.5); await drag([[W * 0.56, H * 0.42, 5], [W * 0.84, H * 0.56, 6]], 300); await up(5); await up(6); await wait(500); const z1 = await scale(); ok('two fingers enlarge it', z1 > z0 * 1.6, `${z0.toFixed(2)} to ${z1.toFixed(2)}`); await shot('map'); await page.evaluate(() => (window as any).__back?.requestClose()); await wait(600); ok('the way back of Android closes it instead of leaving', (await me()).over === 'none');

  // up into the air: two buttons beside the small map, and one to land above it
  await page.evaluate(() => (window as any).__sim.setMode('fly')); await wait(500); const air = await Promise.all(['.k-up', '.k-down', '.k-land', '.th-way', '.th-stick'].map(box)), upAt = (await middle('.k-up'))!; await down(3, ...upAt); await wait(900); await up(3); const h = await me(); ok('flying: up, down and land stand clear of each other, and up goes up', clear(air) && h.y > 3, `${h.y.toFixed(0)} m`); await shot('fly');
  if (f.gyro) {
    await look(5); const first = await me(); await look(20);
    ok('turning the phone looks around in flight', Math.abs((await me()).yaw - first.yaw - Math.PI / 12) < .015);
    await tap('.k-menu'); await wait(600); await tap('.th-tabs button:last-child'); await wait(250);
    await tap(gyro); await wait(300); await tap('.k-menu'); await wait(600);
    const still = await me(); await look(35);
    ok('switching off motion removes recenter and stops listening', !await middle('.k-center') && Math.abs((await me()).yaw - still.yaw) < .01);
  }
  await tap('.k-land'); await wait(2500); ok('and lands', (await page.evaluate(() => (window as any).__sim.state.mode)) === 'walk');

  // held the other way, and back
  for (const landscape of [!flat, flat]) {
    const from = (await middle('.th-stick'))!; await down(1, ...from); await drag([[from[0], from[1] - R, 1]], 120);
    await hold(landscape); await wait(1600);
    ok('turning releases the previous stick', !(await me()).thumb.on); await up(1);
    const size = await page.evaluate(() => { const S = (window as any).__sim, c = document.getElementById('view')!, b = c.getBoundingClientRect(); return { visible: getComputedStyle(c).visibility === 'visible', width: b.width, height: b.height, out: S.world.renderer.outputSize as number[], fov: S.engine.camera.camera.fov as number }; });
    ok(`${landscape ? 'landscape' : 'portrait'} picture fills the window`, size.visible && size.width === W && size.height === H && Math.abs(size.out[0]! / size.out[1]! - W / H) < 0.03, `${size.out.join(' × ')}, ${size.fov.toFixed(0)}° high`);
    const st = (await middle('.th-stick'))!, radius = (await box('.th-stick')).r - st[0];
    await down(1, ...st); await drag([[st[0], st[1] - radius * 0.88, 1]], 100); await wait(500);
    ok('the stick walks after turning', (await me()).speed > 1.2); await up(1); await shot(landscape ? 'landscape' : 'portrait');
  }

  // a mouse and keys take over, and give way again
  await page.mouse.move(200, 300); await page.mouse.move(230, 320); await wait(200); ok('a mouse puts the buttons away', !(await me()).touch); await down(7, W * 0.7, H * 0.5); await up(7); await wait(200); ok('a finger brings them back', (await me()).touch);
  await page.keyboard.down('KeyW'); await wait(400); const k = await me(); ok('so do keys, and they walk', !k.touch && k.speed > 1); await page.keyboard.up('KeyW');
  const st = await page.evaluate(() => { const s = (window as any).__stats(); return { size: s.size, out: s.out, canvas: s.canvas, rung: (window as any).__sim.quality.rung, zoom: visualViewport!.scale, y: scrollY }; }); ok('the page was neither enlarged nor moved', st.zoom === 1 && st.y === 0); console.log(`picture: ${st.size.join(' × ')} inside, rebuilt to ${st.out.join(' × ')}, canvas ${st.canvas.join(' × ')}, rung ${st.rung}`);
} catch (e) { ok(`ran to the end: ${String(e).slice(0, 300)}`, false); await shot('broken').catch(() => {}); } finally { await close(); }
console.log(`${passed} worked, ${failed} did not; ${errors.length} messages in the console${errors.length ? `, first: ${errors[0]!.slice(0, 300)}` : ''}`); process.exit(failed ? 1 : 0);
