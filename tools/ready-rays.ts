/**
 * How much light can hit among the houses of a part: the page makes room for that before anybody has raised them. Counted by doing what the visitor's workers do. Started by tools/lib/ready.ts:
 *   bun tools/ready-rays.ts <city|valley> <folder of the part>
 */
import { join } from 'node:path';
import { asPage } from './lib/as-page.ts';

const [part, folder] = process.argv.slice(-2) as [string, string]; await asPage(`#sheet=${part}&of=toronto`); const files = globalThis.fetch;
globalThis.fetch = (async (u: string | URL | Request, o?: RequestInit) => (String(u instanceof Request ? u.url : u).endsWith('/base.bin') ? new Response(Bun.file(join(folder, 'base.bin'))) : files(u, o))) as typeof fetch;
const { raise } = await import('../src/workers/raise.ts'), { buildBvh, primsOf } = await import('../src/render/bvh.ts'); let n: { nodes: number; prims: number } | null = null;
await raise((m) => { if ('rays' in m) { const b = buildBvh(primsOf(m.rays.prims as Float32Array<ArrayBuffer>, Uint16Array.from({ length: 65536 }, (_, i) => i))); n = { nodes: b.nodeCount, prims: b.primCount }; } }, 'http://files/base.bin', [0, 0]);
if (!n) throw new Error('no light among the houses'); await Bun.write(join(folder, 'rays.json'), JSON.stringify(n)); console.log(`${part}: light can hit ${(n as { prims: number }).prims} things among the houses`); process.exit(0);
