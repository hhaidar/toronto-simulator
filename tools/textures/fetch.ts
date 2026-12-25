/**
 * Downloads CC0 PBR maps from Poly Haven and ambientCG into data/raw/textures/ (git-ignored) and returns local paths.
 * Everything is cached; archives are unpacked into a fresh directory of their own and only ever read as images.
 */
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const RAW = resolve(import.meta.dir, '../../data/raw/textures');
const UA = { headers: { 'user-agent': 'Mozilla/5.0 (generic texture fetcher)' } };

export type SourceId = `ph:${string}` | `acg:${string}`;
export type Res = '1k' | '2k' | '4k' | '8k';
export interface Maps { color: string; normal?: string; rough?: string; ao?: string; height?: string; metal?: string }

async function download(url: string, file: string): Promise<void> {
  if (existsSync(file)) return;
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, UA);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      await Bun.write(file, await r.arrayBuffer());
      return;
    } catch (e) {
      if (attempt >= 3) throw e;
      await Bun.sleep(800 * (attempt + 1));
    }
  }
}

async function polyHaven(id: string, res: Res): Promise<Maps> {
  const dir = join(RAW, 'ph', id);
  mkdirSync(dir, { recursive: true });
  const meta = join(dir, 'files.json');
  await download(`https://api.polyhaven.com/files/${id}`, meta);
  const files = (await Bun.file(meta).json()) as Record<string, Record<string, Record<string, { url: string; size: number }>>>;
  const pick = async (names: RegExp, out: string, fmt: string[] = ['jpg', 'png']): Promise<string | undefined> => {
    const key = Object.keys(files).find((k) => names.test(k));
    if (!key) return undefined;
    const byRes = files[key]!;
    const r = byRes[res] ?? byRes['2k'] ?? byRes['1k'];
    if (!r) return undefined;
    const f = fmt.map((x) => r[x]).find(Boolean);
    if (!f) return undefined;
    const file = join(dir, `${out}_${res}${f.url.slice(f.url.lastIndexOf('.'))}`);
    await download(f.url, file);
    return file;
  };
  const [color, normal, rough, ao, height, metal] = await Promise.all([
    pick(/^(diffuse|diff|col|color|col_0?1|coll1|diff_png)$/i, 'color'),
    pick(/^nor_gl$/i, 'normal'),
    pick(/^(rough|roughness)$/i, 'rough'),
    pick(/^ao$/i, 'ao'),
    pick(/^(displacement|disp|height)$/i, 'height', ['png', 'jpg']),
    pick(/^metal$/i, 'metal'),
  ]);
  if (!color) throw new Error(`${id}: no colour map, keys: ${Object.keys(files).join(', ')}`);
  return { color, normal, rough, ao, height, metal };
}

async function ambientCg(id: string, res: Res): Promise<Maps> {
  const R = res.toUpperCase(), base = join(RAW, 'acg');
  const dir = join(base, `${id}_${R}`);
  if (!existsSync(dir)) {
    mkdirSync(base, { recursive: true });
    const zip = join(base, `${id}_${R}.zip`);
    await download(`https://ambientcg.com/get?file=${id}_${R}-JPG.zip`, zip);
    const tmp = `${dir}.part`;
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp);
    const p = Bun.spawnSync(['/usr/bin/unzip', '-q', '-j', zip, '*.jpg', '*.png', '-d', tmp], { stdout: 'ignore', stderr: 'pipe' });
    if (!readdirSync(tmp).some((f) => /_Color\./.test(f))) throw new Error(`${id}: unzip failed ${p.stderr.toString()}`);
    Bun.spawnSync(['/bin/mv', tmp, dir]);
    rmSync(zip);
  }
  const all = readdirSync(dir), find = (re: RegExp) => { const f = all.find((x) => re.test(x)); return f ? join(dir, f) : undefined; };
  return {
    color: find(/_Color\./)!, normal: find(/_NormalGL\./), rough: find(/_Roughness\./), ao: find(/_AmbientOcclusion\./),
    height: find(/_Displacement\./), metal: find(/_Metalness\./),
  };
}

export function fetchMaps(id: SourceId, res: Res): Promise<Maps> {
  const [src, name] = id.split(':') as [string, string];
  return src === 'ph' ? polyHaven(name, res) : ambientCg(name, res);
}

/** Run jobs with limited parallelism. */
export async function pool<T, R>(items: readonly T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]!, i); } }));
  return out;
}
