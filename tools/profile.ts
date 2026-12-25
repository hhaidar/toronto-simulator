/**
 * Where the CPU time goes: bun tools/profile.ts "place=dundas" [--frames 240] [--top 28] [--load]
 * Prints self time per function, for loading (--load) or for steady frames.
 */
import { flags, launch, relay } from './lib/browser.ts';

const { pos, f } = flags(), frames = Number(f.frames ?? 240), top = Number(f.top ?? 28), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`;
const { page, close } = await launch({ width: 1600, height: 900 }); relay(page);
const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
interface Node { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }
const report = (p: { nodes: Node[]; samples?: number[]; timeDeltas?: number[] }, per: number, unit: string) => {
  const self = new Map<number, number>(), by = new Map<string, number>(), total = new Map<string, number>(), parent = new Map<number, number>(), node = new Map(p.nodes.map((n) => [n.id, n]));
  p.nodes.forEach((n) => n.children?.forEach((c) => parent.set(c, n.id)));
  p.samples!.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + p.timeDeltas![i]! / 1000));
  const name = (n: Node) => `${n.callFrame.functionName || '(anonymous)'}:${n.callFrame.lineNumber + 1}`;
  for (const [id, ms] of self) {
    const n = node.get(id)!; by.set(name(n), (by.get(name(n)) ?? 0) + ms); const seen = new Set<string>();
    for (let q: number | undefined = id; q !== undefined; q = parent.get(q)) { const k = name(node.get(q)!); if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) ?? 0) + ms); } }
  }
  const line = (m: Map<string, number>, n: number) => [...m].filter(([k]) => !/^\((root|idle|program)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / per).toFixed(3).padStart(9)} ${unit}  ${k}`).join('\n');
  console.log(`self time\n${line(by, top)}\n\nwith callees\n${line(total, top)}`);
};
const url = `${base}/?ui=0&${pos[0] ?? 'place=dundas'}`, ready = (n: number) => page.waitForFunction((k: number) => ((window as any).__frames ?? 0) >= k, { timeout: 120000, polling: 50 }, n);
try {
  if (f.load) { await cdp.send('Profiler.start'); await page.goto(url, { waitUntil: 'domcontentloaded' }); await ready(2); report((await cdp.send('Profiler.stop')).profile as any, 1, 'ms'); console.log(JSON.stringify(await page.evaluate(() => (window as any).__stats().load))); }
  else {
    await page.goto(url, { waitUntil: 'domcontentloaded' }); await ready(90); const a = await page.evaluate(() => (window as any).__frames as number);
    await cdp.send('Profiler.start'); await ready(a + frames); const b = await page.evaluate(() => (window as any).__frames as number); report((await cdp.send('Profiler.stop')).profile as any, b - a, 'ms/frame');
    console.log(JSON.stringify(await page.evaluate(() => { const s = (window as any).__stats(); return { cpu: s.cpu, gpu: s.gpu, draws: s.draws, counts: s.counts }; })));
  }
} finally { await close(); }
