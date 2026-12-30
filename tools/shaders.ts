/**
 * Checks every program for the graphics chip without one: Chrome compiles them on the processor, and nothing is drawn.
 *
 *   bun server.ts                      (in another window)
 *   bun tools/shaders.ts               on a computer, on a phone, and on a phone in the valley     [--port 3000] [--at "sheet=valley&device=phone"]
 *
 * Says which line of which program is wrong, and which program asks for more than a weak chip offers: 16 pictures, 10 buffers or 16 samplers in one stage. With one more every frame fails there, and the city cannot be loaded.
 * It cannot see what the compilers of the makers of graphics chips say, nor programs that are made later, for things somebody first has to walk up to.
 */
import { flags, launch } from './lib/browser.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Program { label: string; pictures: number; buffers: number; samplers: number; names: string }
interface Text { label: string; code: string; said: { line: number; at: number; text: string }[] | null }
const { f } = flags(), base = f.base ?? `http://127.0.0.1:${f.port ?? process.env.PORT ?? 3000}`, MOST = { pictures: 16, buffers: 10, samplers: 16 }, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function look(at: string): Promise<boolean> {
  const { page, close } = await launch({ width: 640, height: 360, soft: true }), name = at || 'computer';
  try {
    await page.evaluateOnNewDocument(() => {
      const w = window as any, D = GPUDevice.prototype as any, entries = new WeakMap(), layouts = new WeakMap(), texts = new WeakMap(); w.__programs = []; w.__texts = []; w.__device = '';
      const ask = GPU.prototype.requestAdapter; GPU.prototype.requestAdapter = async function (o) { const a = await ask.call(this, o); w.__device = a ? `${a.info.vendor} ${a.info.architecture}` : 'none'; return a && /swiftshader/.test(w.__device) ? a : null; };
      const group = D.createBindGroupLayout, all = D.createPipelineLayout, text = D.createShaderModule, bind = D.createBindGroup;
      D.createBindGroupLayout = function (d: any) { const l = group.call(this, d); entries.set(l, [...d.entries]); return l; };
      D.createPipelineLayout = function (d: any) { const l = all.call(this, d); layouts.set(l, [...d.bindGroupLayouts].flatMap((q: any) => entries.get(q) ?? [])); return l; };
      D.createShaderModule = function (d: any) { const m = text.call(this, d), t = { label: d.label ?? '', code: d.code, said: null as any }; texts.set(m, t); w.__texts.push(t); m.getCompilationInfo().then((i: any) => { t.said = i.messages.filter((q: any) => q.type === 'error').map((q: any) => ({ line: q.lineNum, at: q.linePos, text: q.message })); }, () => {}); return m; };
      D.createBindGroup = function (d: any) { try { return bind.call(this, d); } catch { return {}; } };
      const note = (d: any): unknown => {
        const e = layouts.get(d.layout) ?? [], most = (what: (q: any) => boolean): number => Math.max(...[1, 2, 4].map((stage) => e.filter((q: any) => q.visibility & stage && what(q)).length)), code = [d.vertex, d.fragment, d.compute].map((q) => texts.get(q?.module)?.code ?? '').join('\n');
        w.__programs.push({ label: d.label || texts.get((d.vertex ?? d.compute).module)?.label || '', pictures: most((q) => !!q.texture), buffers: most((q) => /storage/.test(q.buffer?.type ?? '')), samplers: most((q) => !!q.sampler), names: [...new Set([...code.matchAll(/var(?:<storage[^>]*>)?\s+(\w+)\s*:\s*(?:texture_(?!storage)|array)/g)].map((q) => q[1]))].join(' ') }); return { getBindGroupLayout: () => ({}) };
      };
      D.createRenderPipeline = D.createComputePipeline = note; D.createRenderPipelineAsync = D.createComputePipelineAsync = async (d: any) => note(d);
      const rest = (P: any, names: string[]): void => { for (const n of names) P[n] = () => {}; };
      rest(GPURenderPassEncoder.prototype, ['setPipeline', 'setBindGroup', 'executeBundles', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect']); rest(GPUComputePassEncoder.prototype, ['setPipeline', 'setBindGroup', 'dispatchWorkgroups', 'dispatchWorkgroupsIndirect']); rest(GPUQueue.prototype, ['submit']);
    });
    await page.goto(`${base}/?ui=0&clock=0&weather=fair&${at}`, { waitUntil: 'domcontentloaded' });
    const start = Date.now(); let n = 0, since = start; while (Date.now() - start < 90_000 && (!n ? Date.now() - start < 45_000 : Date.now() - since < 20_000)) { await wait(1000); const k = await page.evaluate(() => (window as any).__programs.length as number).catch(() => n); if (k !== n) { n = k; since = Date.now(); } }
    const [device, programs, texts] = (await page.evaluate(() => { const w = window as any; return [w.__device, w.__programs, w.__texts]; })) as [string, Program[], Text[]];
    if (!programs.length) { console.log(`FAIL ${name}: no programs (graphics device: ${device || 'never asked for'})`); return false; }
    const most = (k: keyof typeof MOST): number => Math.max(...programs.map((p) => p[k])), silent = texts.filter((t) => !t.said).length, told = new Set<string>(); let bad = 0;
    for (const t of texts) for (const q of t.said ?? []) { const line = t.code.split('\n')[q.line - 1] ?? '', key = q.text + line; bad++; if (told.has(key)) continue; told.add(key); console.log(`     ${t.label} line ${q.line}: ${q.text}\n       ${line.slice(Math.max(0, q.at - 90), q.at + 90).trim()}`); }
    for (const p of programs) for (const k of Object.keys(MOST) as (keyof typeof MOST)[]) if (p[k] > MOST[k]) { bad++; const key = `${k} ${p.names}`; if (told.has(key)) continue; told.add(key); console.log(`     ${p.label || 'a program'} asks for ${p[k]} ${k}, ${MOST[k]} are safe: ${p.names}`); }
    console.log(`${bad ? 'FAIL' : 'ok  '} ${name}: ${programs.length} programs, ${texts.length} texts${silent ? `, ${silent} without an answer` : ''}, ${bad} mistakes; at most ${most('pictures')} pictures, ${most('buffers')} buffers, ${most('samplers')} samplers in one stage`); return !bad;
  } finally { await close(); }
}
const good = await Promise.all((f.at !== undefined ? [f.at === 'true' ? '' : f.at] : ['', 'device=phone', 'device=phone&sheet=valley']).map(look)); process.exit(good.every(Boolean) ? 0 : 1);
