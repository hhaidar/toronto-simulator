/** The city that lies ready (src/world/ready.ts), made by tools/ready.ts: one process for each part of the joined map, and then one for the lanes and footpaths (tools/ready-ways.ts) , one for the signs (tools/ready-signs.ts), one for the plants (tools/ready-plants.ts) and one for the vehicles (tools/ready-fleet.ts). It takes a minute, so what came out is kept as long as neither the programs nor the map change. */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { cpus, tmpdir, totalmem } from 'node:os';
import { join, relative } from 'node:path';
import { SHEETS } from '../../src/shared/sheets.ts';

const ROOT = join(import.meta.dir, '../..'), KEEP = join(tmpdir(), 'toronto-ready-1'), TOOL = join(ROOT, 'tools/ready.ts'), WAYS = join(ROOT, 'tools/ready-ways.ts'), SIGNS = join(ROOT, 'tools/ready-signs.ts'), PLANTS = join(ROOT, 'tools/ready-plants.ts'), FLEET = join(ROOT, 'tools/ready-fleet.ts'), RAYS = join(ROOT, 'tools/ready-rays.ts');
const all = (dir: string): string[] => readdirSync(dir).sort().flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? all(p) : [p]; });
export interface ReadyPart { /** as in `folderOf` */ name: string; /** of all that is in it */ mark: string; /** if its files are numbers: a bit for each, which of them there are, four in a letter; of a part of the map how much light can hit there, see `raysOf` */ has: string; folder: string; files: string[] }

/** Everything that the result depends on: the program with all that it imports, and the files of the map. */
async function inputs(): Promise<string> {
  const h = new Bun.CryptoHasher('sha256'), r = await Bun.build({ entrypoints: [TOOL, WAYS, SIGNS, PLANTS, FLEET, RAYS], target: 'bun', loader: { '.wgsl': 'text' }, external: ['sharp'] }); if (!r.success) throw new Error(r.logs.map(String).join('\n')); for (const o of r.outputs) h.update(await o.text());
  for (const f of ['', 'city', 'valley', 'toronto'].flatMap((d) => (d ? all(join(ROOT, 'public/data', d)) : readdirSync(join(ROOT, 'public/data')).sort().map((f) => join(ROOT, 'public/data', f)).filter((f) => statSync(f).isFile())))) { h.update(relative(ROOT, f)); h.update(readFileSync(f)); } for (const f of readdirSync(join(ROOT, 'public/textures')).filter((q) => /^signs/.test(q)).sort()) { h.update(f); h.update(readFileSync(join(ROOT, 'public/textures', f))); } return h.digest('hex').slice(0, 16);
}
export async function readyParts(): Promise<ReadyPart[]> {
  const key = await inputs(), make = async (of: string, tool = TOOL, ...arg: string[]): Promise<ReadyPart> => {
    const folder = join(KEEP, `${key}-${of}`); if (!existsSync(folder)) {
      const work = `${folder}.${process.pid}`; rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true }); const p = Bun.spawn(['bun', tool, ...arg, work], { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' }); if (await p.exited) throw new Error(`the ${of} could not be made ready`); if (tool === TOOL && (await Bun.spawn(['bun', RAYS, of, work], { cwd: ROOT, stdout: 'inherit', stderr: 'inherit' }).exited)) throw new Error(`nobody could count what light can hit in ${of}`); renameSync(work, folder);
    }
    const rays = join(folder, 'rays.json'), counted = existsSync(rays) ? (JSON.parse(readFileSync(rays, 'utf8')) as { nodes: number; prims: number }) : { nodes: 0, prims: 0 }, files = all(folder).map((f) => relative(folder, f)).filter((f) => f !== 'outlines.json' && f !== 'rays.json'), h = new Bun.CryptoHasher('sha256'); for (const f of files) { h.update(f); h.update(readFileSync(join(folder, f))); } const there = new Set(files.flatMap((f) => /^(\d+)\.bin$/.exec(f)?.[1] ?? []).map(Number)), has = Array.from({ length: there.size ? Math.ceil((Math.max(...there) + 1) / 4) : 0 }, (_, k) => [0, 1, 2, 3].reduce((n, i) => n | (there.has(k * 4 + i) ? 1 << i : 0), 0).toString(16)).join(''); return { name: `ready/${of}`, mark: h.digest('hex').slice(0, 8), has: existsSync(rays) ? `-${counted.nodes.toString(36)}-${counted.prims.toString(36)}` : has, folder, files };
  }, parts = SHEETS.toronto.parts.map((p) => p.of), out: ReadyPart[] = [], roomy = cpus().length > 3 && totalmem() > 12 * 2 ** 30; if (roomy) out.push(...(await Promise.all(parts.map((p) => make(p, TOOL, p))))); else for (const p of parts) out.push(await make(p, TOOL, p));
  const at = out.map((p) => p.folder), rest = [() => make('ways', WAYS, ...at), () => make('signs', SIGNS, ...at), () => make('plants', PLANTS, ...at), () => make('fleet', FLEET)]; if (roomy) return [...out, ...(await Promise.all(rest.map((f) => f())))]; for (const f of rest) out.push(await f()); return out;
}
