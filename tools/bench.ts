/**
 * How many frames a second can this machine draw? Every place, by day, at night, in rain and in snow.
 *
 *   bun tools/bench.ts [--places dundas,union] [--sheet downtown] [--scale 0.77] [--rest 0] [--width 1512 --height 860 --dpr 2] [--json out.json]
 *
 * A capped 60 Hz page cannot answer that: an idle graphics chip lowers its clock, and its timers then read 8 to 10 ms for any picture. So the
 * frame rate limit is off, at most three frames are in flight, and the time between their completions is what counts.
 *
 * The rest of the machine has to be quiet: processor and graphics chip share heat, power and memory. The tool says so when it is not.
 * `--rest 12` draws nothing for twelve seconds before each scene, for a laptop that cools badly, say with its lid closed.
 */
import { launch, relay, flags } from './lib/browser.ts';
import { PLACES } from '../src/app/places.ts';
import { cpus, loadavg } from 'node:os';
import { spawnSync } from 'node:child_process';

export const LOOKS = [{ id: 'noon', hour: 12.5, weather: 'fair', season: 1 }, { id: 'night', hour: 22.5, weather: 'clear', season: 1 }, { id: 'rain', hour: 20.6, weather: 'rain', season: 2 }, { id: 'snow', hour: 16, weather: 'snow', season: 3 }];
/** Other headless browsers that are drawing, and the load of the last minute. */
export const others = () => { const o = spawnSync('ps', ['-Ao', 'pcpu,command']).stdout?.toString().split('\n').filter((l) => /--type=gpu-process/.test(l) && /headless/.test(l) && parseFloat(l) > 5).length ?? 0; return { browsers: o, load: loadavg()[0]! }; };
/** Says so when the numbers are worthless. `before` is what others() told before the test. */
export function fair(before: { browsers: number; load: number }, cpu: number): boolean {
  const cores = cpus().length, ok = !before.browsers && before.load <= cores * 0.35 && cpu <= 3;
  if (!ok) console.log(`NOT A FAIR TEST: ${before.browsers} other browsers were drawing, load ${before.load.toFixed(1)} on ${cores} cores, script time ${cpu.toFixed(1)} ms (1 to 1.6 is normal).`);
  return ok;
}

interface Row { place: string; look: string; ms: number; worst: number; cpu: number; people: number; vehicles: number }
if (import.meta.main) {
  const { f } = flags(), width = Number(f.width ?? 1512), height = Number(f.height ?? 860), dpr = Number(f.dpr ?? 2), rest = Number(f.rest ?? 0), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`;
  const places = PLACES.filter((p) => !f.places || String(f.places).split(',').includes(p.id)), rows: Row[] = []; let slept = 0, inside = '', out = '';
  const before = others(), { page, close } = await launch({ width, height, dpr, uncapped: true, patient: true }), errors = relay(page, false);
  try {
    await page.goto(`${base}/?ui=0&clock=0&scale=${f.scale ?? 0.77}${f.sheet ? `&sheet=${f.sheet}` : ''}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => ((window as any).__frames ?? 0) > 150, { timeout: 90000, polling: 100 });
    [inside, out] = await page.evaluate(() => { // counts finished pictures, with at most three on their way
      const w = window as any, S = w.__sim, app = S.engine.app, dev = S.engine.device, queue = dev.wgpu.queue; dev.gpuProfiler.enabled = false;
      let hold = false, fly = 0, last = 0, done: number[] = [], want = Infinity, go: () => void = () => {};
      app.on('frameend', () => { if (app.autoRender) { fly++; void queue.onSubmittedWorkDone().then(() => { const t = performance.now(); fly--; if (last) done.push(t - last); last = t; if (done.length >= want) go(); app.autoRender = !hold && fly < 3; }); } app.autoRender = !hold && fly < 3; });
      w.__run = (n: number) => new Promise<number[]>((ok) => { done = []; last = 0; want = n; go = () => { want = Infinity; ok(done.slice()); }; });
      w.__rest = async (s: number) => { hold = true; await new Promise((r) => setTimeout(r, s * 1000)); hold = false; app.autoRender = true; };
      return [S.world.renderer.renderSize.join('x'), `${dev.width}x${dev.height}`] as const;
    });
    for (const look of LOOKS) for (let i = 0; i < places.length; i++) {
      const p = places[i]!, t0 = Date.now(), r = await page.evaluate(async (p: any, look: any, rest: number) => {
        const w = window as any, S = w.__sim; if (rest) await w.__rest(rest);
        S.director.setSeason(look.season); S.director.setWeather(look.weather, true); S.director.setHour(look.hour); S.arrive(p); S.world.renderer.cut(); await new Promise((r) => setTimeout(r, 700)); await w.__run(25);
        const sets = [await w.__run(45), await w.__run(45)].map((a: number[]) => ({ mean: a.reduce((x, y) => x + y, 0) / a.length, worst: a.sort((x, y) => y - x)[2]! })).sort((a, b) => a.mean - b.mean), s = sets[0]!;
        return { ms: s.mean, worst: s.worst, cpu: S.state.cpuMs as number, people: S.world.sim.peds.count as number, vehicles: S.world.sim.vehicles.count as number };
      }, p as any, look, rest);
      if (Date.now() - t0 > (rest + 30) * 1000 && slept < 6) { slept++; i--; continue; } // the computer fell asleep: that says nothing about the picture, so do it again
      rows.push({ place: p.id, look: look.id, ...r }); if (f.json) await Bun.write(String(f.json), JSON.stringify({ rows, inside, out, slept }, null, 1));
      if (rest) console.log(`${p.id.padEnd(11)}${look.id.padEnd(7)}${r.ms.toFixed(1)} ms`); // a long test shows how far it is
    }
  } finally { await close(); }
  console.log(`window ${width}x${height} at ${dpr}x, drawn ${inside}, shown ${out}\nframes per second this machine can draw:\n${'place'.padEnd(11)}${LOOKS.map((l) => l.id.padStart(7)).join('')}   ms per frame, people / vehicles at noon`);
  for (const p of places) { const r = LOOKS.map((l) => rows.find((q) => q.place === p.id && q.look === l.id)!); console.log(`${p.id.padEnd(11)}${r.map((q) => (1000 / q.ms).toFixed(0).padStart(7)).join('')}   ${r.map((q) => q.ms.toFixed(1)).join(' ')}  ${r[0]!.people} / ${r[0]!.vehicles}`); }
  const slow = rows.reduce((a, b) => (a.ms > b.ms ? a : b)), cpu = rows.reduce((a, b) => Math.max(a, b.cpu), 0); console.log(`slowest: ${slow.place}, ${slow.look}: ${(1000 / slow.ms).toFixed(0)} fps; script at most ${cpu.toFixed(1)} ms`);
  if (slept) console.log(`${slept} scenes were repeated because the computer had fallen asleep`);
  fair(before, cpu); if (errors.length) console.log(`${errors.length} messages in the console, first: ${String(errors[0]).slice(0, 200)}`);
  process.exit(0);
}
