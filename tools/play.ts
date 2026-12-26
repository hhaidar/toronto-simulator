/**
 * Does it hold 60 frames a second while somebody plays? Walks and looks around at every place, by day, at night, in rain and in snow, with
 * the automatic picture quality and the normal frame limit, and counts the frames that come late.
 *
 *   [SHEET=valley] bun tools/play.ts [--places dundas,union] [--looks noon,night,rain,snow] [--secs 5] [--rest 0] [--width 1512 --height 860 --dpr 2] [--json out.json]
 *
 * `--rest 12` draws nothing for twelve seconds before each scene, for a laptop that cools badly, say with its lid closed.
 * The first second after each jump is counted apart: the picture is still fading in then. tools/bench.ts tells how much room is left.
 */
import { launch, relay, flags } from './lib/browser.ts';
import { PLACES } from '../src/app/places.ts';
import { SHEET, SHEETS } from '../src/shared/sheets.ts';
import { LOOKS, others, fair } from './bench.ts';

const { f } = flags(), width = Number(f.width ?? 1512), height = Number(f.height ?? 860), dpr = Number(f.dpr ?? 2), secs = Number(f.secs ?? 5), rest = Number(f.rest ?? 0), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`;
const pick = <T extends { id: string }>(all: readonly T[], names?: string) => all.filter((p) => !names || names.split(',').includes(p.id)), places = pick(PLACES, f.places), looks = pick(LOOKS, f.looks);
interface Row { place: string; look: string; fps: number; late: number; frames: number; longest: number; jump: number; cpu: number; inside: string }
const before = others(), { page, close } = await launch({ width, height, dpr, patient: true }), errors = relay(page, false), rows: Row[] = []; let slept = 0;
try {
  await page.goto(`${base}/?ui=0&clock=0${SHEET === SHEETS.downtown ? '' : `&sheet=${SHEET.id}`}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => ((window as any).__frames ?? 0) > 240, { timeout: 90000, polling: 100 });
  await page.evaluate(() => { // stamps of every frame, and a head that slowly turns
    const w = window as any, P = w.__sim.player; w.__t = []; let last = 0; const step = (t: number) => { w.__t.push(t); P.sYaw += Math.min(0.05, (t - last) / 1000) * 0.3 * Math.sin(t / 2600); last = t; requestAnimationFrame(step); }; requestAnimationFrame(step);
  });
  await page.keyboard.down('KeyW');
  for (const look of looks) for (let i = 0; i < places.length; i++) {
    const p = places[i]!, t0 = Date.now();
    if (rest) await page.evaluate(async (s: number) => { const S = (window as any).__sim, app = S.engine.app; app.autoRender = false; S.quality.update = () => false; await new Promise((r) => setTimeout(r, s * 1000)); delete S.quality.update; app.autoRender = true; }, rest);
    const r = await page.evaluate(async (p: any, look: any, secs: number) => {
      const w = window as any, S = w.__sim, gaps = (from: number) => (w.__t.slice(from) as number[]).map((t, i, a) => (i ? t - a[i - 1]! : 0)).slice(1), wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
      let k = w.__t.length; S.director.setSeason(look.season); S.director.setWeather(look.weather, true); S.director.setHour(look.hour); S.arrive(p); S.world.renderer.cut();
      await wait(1.1); const first = gaps(k); k = w.__t.length; await wait(secs); const g = gaps(k), sum = g.reduce((a, b) => a + b, 0), [iw, ih] = S.world.renderer.renderSize;
      return { fps: (1000 * g.length) / sum, late: g.filter((x) => x > 20).length, frames: g.length, longest: Math.max(...g), jump: first.filter((x) => x > 20).length, cpu: S.state.cpuMs, inside: `${iw}x${ih}` };
    }, p as any, look, secs);
    if ((r.longest > 2000 || Date.now() - t0 > (rest + secs + 10) * 1000) && slept < 6) { slept++; i--; continue; } // the computer fell asleep: that says nothing about the picture, so do it again
    rows.push({ place: p.id, look: look.id, ...r }); if (f.json) await Bun.write(String(f.json), JSON.stringify({ width, height, dpr, secs, rest, slept, rows }, null, 1));
    if (rest) console.log(`${p.id.padEnd(11)}${look.id.padEnd(7)}${r.fps.toFixed(1)} fps, ${r.late} late`); // a long test shows how far it is
  }
} finally { await close(); }
console.log(`window ${width}x${height} at ${dpr}x, ${secs} s of walking per scene${rest ? `, ${rest} s of rest before each` : ''}\nframes per second (late frames, inner resolution):\n${'place'.padEnd(11)}${looks.map((l) => l.id.padEnd(22)).join('')}`);
for (const p of places) console.log(p.id.padEnd(11) + looks.map((l) => { const r = rows.find((q) => q.place === p.id && q.look === l.id)!; return `${r.fps.toFixed(1)} (${r.late}, ${r.inside})`.padEnd(22); }).join(''));
const all = rows.reduce((a, r) => a + r.frames, 0), late = rows.reduce((a, r) => a + r.late, 0), low = rows.reduce((a, b) => (a.fps < b.fps ? a : b)), cpu = rows.reduce((a, r) => Math.max(a, r.cpu), 0);
console.log(`${late} of ${all} frames were late (${((100 * late) / all).toFixed(2)} %); lowest: ${low.place}, ${low.look}: ${low.fps.toFixed(1)} fps; longest gap ${Math.max(...rows.map((r) => r.longest)).toFixed(0)} ms; ${rows.reduce((a, r) => a + r.jump, 0)} late frames in the first second after ${rows.length} jumps`);
if (slept) console.log(`${slept} scenes were repeated because the computer had fallen asleep`);
fair(before, cpu);
if (errors.length) console.log(`${errors.length} messages in the console, first: ${String(errors[0]).slice(0, 200)}`);
process.exit(0);
