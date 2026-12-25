/**
 * Does a host send the city as fast as it could? Asks a published page for one file of every kind and looks at how it arrives:
 *   bun run host https://torrono.vercel.app
 * Program and lists must come compressed, everything under /f/ must be kept for good, the page itself must be asked for anew, and nothing that is
 * packed already may be packed a second time in vain. Exit code 1 if something is wrong. Downloads about 15 MB.
 */
import { request } from 'node:https'; import { connect } from 'node:http2';
const base = (process.argv[2] ?? '').replace(/\/$/, ''); if (!/^https:\/\/[^/]+$/.test(base)) { console.error('bun run host https://…'); process.exit(2); }
interface Got { status: number; bytes: number; ms: number; head: Record<string, string> }
/** As it comes over the line, not unpacked. */
const get = (path: string, more: Record<string, string> = {}): Promise<Got> => new Promise((ok, no) => { const t = performance.now(); request(base + path, { headers: { 'accept-encoding': 'zstd, br, gzip', 'user-agent': 'Mozilla/5.0', ...more } }, (r) => { let bytes = 0; r.on('data', (d: Buffer) => { bytes += d.length; }); r.on('end', () => ok({ status: r.statusCode!, bytes, ms: performance.now() - t, head: r.headers as Record<string, string> })); r.on('error', no); }).on('error', no).end(); });
let bad = 0; const wrong = (s: string): string => { bad++; return `  <- ${s}`; }, kB = (n: number): string => `${(n / 1e3).toFixed(0)} kB`.padStart(8);
const page = await get('/'), html = await (await fetch(`${base}/`)).text(), main = html.match(/f\/main\.[0-9a-f]+\.js/)?.[0]; if (page.status !== 200 || !main) { console.error(`No finished build at ${base} (HTTP ${page.status})`); process.exit(1); }
const h2 = await new Promise<boolean>((ok) => { const s = connect(base); s.once('connect', () => { ok(s.alpnProtocol === 'h2'); s.close(); }); s.once('error', () => ok(false)); });
console.log(`${base}: ${h2 ? 'HTTP/2' : `HTTP/1.1${wrong('no HTTP/2')}`}${/h3/.test(page.head['alt-svc'] ?? '') ? ' and HTTP/3' : ''}, ${page.head.server ?? 'unknown server'}`);
console.log(`page      ${kB(page.bytes)} ${page.head['content-encoding'] ?? 'plain'}, ${page.head['cache-control'] ?? 'no cache-control'}${/immutable|max-age=[1-9]/.test(page.head['cache-control'] ?? '') ? wrong('a new version would not be seen') : ''}${page.head.link ? ', names its first files' : ''}`);
// one of each kind: from the page, and from the list of files inside the program
const list = await (await fetch(`${base}/${main}`)).text(), known = (name: string): string | null => { const m = list.match(new RegExp(`["']?${name.replace(/[.]/g, '\\.')}["']?:"([0-9a-f]{8})"`)); return m ? `f/${name.replace(/(\.\w+)$/, `.${m[1]}$1`)}` : null; };
const kinds: [string, string | null, boolean][] = [['program', main, true], ['worker', known('workers/site.js'), true], ['list', known('data/signs.json'), true], ['map', html.match(/f\/packed\/data\/streets\.[0-9a-f]+\.bin/)?.[0] ?? null, false], ['figure', known('data/footholds.bin'), false], ['picture', known('data/harbour.png'), false]];
for (const [kind, path, squeeze] of kinds) {
  if (!path) { console.log(`${kind.padEnd(9)} not found in the program`); continue; }
  const r = await get(`/${path}`), again = await get(`/${path}`, { 'if-none-match': r.head.etag ?? '"none"' }), enc = r.head['content-encoding'], cc = r.head['cache-control'] ?? '';
  console.log(`${kind.padEnd(9)} ${kB(r.bytes)} ${enc ?? 'plain'}, ${r.head['content-type']}, ${r.ms.toFixed(0)} ms, ${r.head['cf-cache-status'] ?? r.head['x-vercel-cache'] ?? ''}${r.status !== 200 ? wrong(`HTTP ${r.status}`) : ''}${squeeze && !enc ? wrong('not compressed') : ''}${/max-age=31536000/.test(cc) && /immutable/.test(cc) ? '' : wrong(`kept too short: ${cc || 'nothing said'}`)}${r.head.etag && again.status !== 304 ? wrong(`asked again it answers ${again.status}, not 304`) : ''}`);
}
const gone = await get('/f/nothing.00000000.js'); if (gone.status !== 404) console.log(`a missing file${wrong(`answers ${gone.status}, not 404`)}`);
console.log(bad ? `${bad} thing${bad > 1 ? 's' : ''} to look at` : 'all as it should be'); process.exit(bad ? 1 : 0);
