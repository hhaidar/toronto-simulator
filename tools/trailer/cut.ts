/**
 * Cuts the trailer: every shot as long as the storyboard says, to the picture; what happens in it on its beat; a touch of colour, the titles, the sounds and the music; and one file that plays everywhere.
 * The pictures go through two pipes, one shot after the other, from ffmpeg to ffmpeg, twice: x264 looks at all of them before it shares out the bits.
 */
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { at, BEAT, FPS, LENGTH, place } from './beats.ts';
import { wav } from './music.ts';
import { type Shot, SHOTS } from './shots.ts';
import { sounds, together, track } from './sounds.ts';
import { BOX, card, END, ending, HIGH, paint, sheet, TITLES } from './titles.ts';
import { measure, TAGS } from './video.ts';

const W = 1920, H = 1080, PICTURE = (W * H * 3) / 2;
export interface Job { /** Where the shots are. */ out: string; /** The track. */ music: string; to: string; /** Although shots are missing: cards stand in for them. */ rough?: boolean; /** Colours as they came. */ plain?: boolean; /** Nothing but the music. */ quiet?: boolean; ffmpeg?: string }
/** (Always `pipe:0`, never `-`: on a Mac ffmpeg takes what waits in the socket at that moment for the size of the whole file and cuts the first picture off there.) Pictures from a film, from a card, or black ones. */ type Piece = { n: number; file: string; from: number } | { n: number; card: string } | { n: number };
interface Taken { first: number; pictures: number; mark?: { name: string; want: number; got: number } }

/** What follows what. What happens in a shot may have come a few pictures early or late: then the cut moves, not the beat. */
async function pieces(j: Job, tmp: string): Promise<Piece[]> {
  const list: Piece[] = [], gone: string[] = []; let now = 0; for (const [i, s] of SHOTS.entries()) {
    const long = Math.round(s.beats * BEAT), /** The next one may cover its end. */ n = Math.min(long, (SHOTS[i + 1]?.at ?? LENGTH) - s.at), file = join(j.out, `${s.id}.mp4`); if (s.at < now || n <= 0) throw new Error(`${s.id} is in the wrong place`); if (s.at > now) list.push({ n: s.at - now }); now = s.at + n;
    if (!existsSync(file)) { gone.push(s.id); const c = join(tmp, `${s.id}.png`); if (j.rough) await sharp(Buffer.from(card(s.id, `${place(s.at)}   ${s.what}`, i / SHOTS.length))).png().toFile(c); list.push({ n, card: c }); continue; }
    const t = (await Bun.file(join(j.out, `${s.id}.json`)).json()) as Taken; if (t.pictures !== long) throw new Error(`${s.id} was taken with ${t.pictures} pictures, the storyboard now wants ${long}: take it once more`); let off = 0; if (t.mark && t.first) { off = t.mark.got - t.mark.want; if (t.mark.got < 0 || Math.abs(off) > t.first) { console.log(`  ${s.id}: “${t.mark.name}” is not where it can be put on its beat (${off} pictures off)`); off = 0; } else if (off) console.log(`  ${s.id}: ${Math.abs(off)} pictures ${off > 0 ? 'later' : 'earlier'}, so that “${t.mark.name}” sits on its beat`); }
    const [w, h, all] = await measure(file); if (w !== W || h !== H || all < t.first + off + n) throw new Error(`${file} has ${all} pictures of ${w} x ${h}`); list.push({ n, file, from: t.first + off });
  }
  if (now < LENGTH) list.push({ n: LENGTH - now }); if (gone.length && !j.rough) throw new Error(`not taken yet: ${gone.join(' ')}. (--rough puts cards in their places)`); if (gone.length) console.log(`  cards stand in for ${gone.join(' ')}`); return list;
}

const run = async (what: string, args: string[], stdin?: (to: (b: Uint8Array) => Promise<void>) => Promise<void>): Promise<void> => {
  const p = Bun.spawn(args, { stdin: stdin ? 'pipe' : 'ignore', stdout: 'inherit', stderr: 'inherit' }); let broke: unknown; if (stdin) { const to = p.stdin as unknown as { write(b: Uint8Array): number; flush(): number | Promise<number>; end(): unknown }; try { await stdin(async (b) => { to.write(b); await to.flush(); }); } catch (e) { broke = e; } await to.end(); }
  if ((await p.exited) || broke) throw broke instanceof Error ? broke : new Error(`${what} did not work`);
};
/** All pictures of the film in their order, as they are, and not one more or less. */
async function reel(j: Job, list: readonly Piece[], to: (b: Uint8Array) => Promise<void>): Promise<void> {
  for (const q of list) {
    if (!('file' in q || 'card' in q)) { const b = new Uint8Array(PICTURE).fill(128); b.fill(16, 0, W * H); for (let i = 0; i < q.n; i++) await to(b); continue; }
    const p = Bun.spawn([j.ffmpeg ?? 'ffmpeg', '-loglevel', 'error', ...('file' in q ? ['-i', q.file, '-vf', `trim=start_frame=${q.from}:end_frame=${q.from + q.n},setpts=PTS-STARTPTS`] : ['-loop', '1', '-framerate', String(FPS), '-i', q.card, '-frames:v', String(q.n), '-vf', 'scale=out_color_matrix=bt709:out_range=tv']), '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', 'pipe:1'], { stdout: 'pipe', stderr: 'inherit' });
    let size = 0; for await (const b of p.stdout as unknown as AsyncIterable<Uint8Array>) { size += b.length; await to(b); } if ((await p.exited) || size !== q.n * PICTURE) throw new Error(`${'file' in q ? q.file : q.card}: ${size / PICTURE} pictures instead of ${q.n}`);
  }
}

/** Slightly more contrast and colour, slightly darker corners. Reckoned with ten bits and scattered down to eight, so that skies stay smooth. */
const GRADE = ((): string => { const t = '((val-64)/876)'; return `vignette=angle=0.25,format=yuv420p10le,lutyuv=y='64+876*(${t}+0.16*${t}*(1-${t})*(2*${t}-1))':u='512+(val-512)*1.05':v='512+(val-512)*1.05',scale=sws_dither=ed,format=yuv420p`; })();

export async function cut(j: Job): Promise<void> {
  if (!j.music || !existsSync(j.music)) throw new Error('which music? --music track.wav'); const ff = j.ffmpeg ?? 'ffmpeg', tmp = mkdtempSync(join(tmpdir(), 'trailer-cut-')), t0 = Date.now(), took = (): string => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  try {
    const list = await pieces(j, tmp), overlays: { file: string; x: number; y: number; from: number }[] = [];
    // titles, every one as a small film that one can see through
    const film = async (name: string, w: number, h: number, from: number, to: number, draw: (n: number) => string | null): Promise<string> => { const file = join(tmp, `${name}.mov`); await run(name, [ff, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-framerate', String(FPS), '-i', 'pipe:0', '-c:v', 'qtrle', '-pix_fmt', 'argb', '-video_track_timescale', String(FPS), file], async (put) => { let last = '', b: Buffer | null = null; for (let n = from; n < to; n++) { const svg = draw(n)!; if (svg !== last || !b) { b = await paint(svg); last = svg; } await put(b); } }); if ((await measure(file))[2] !== to - from) throw new Error(`${name} has not got all its pictures`); return file; };
    for (const [i, t] of TITLES.entries()) overlays.push({ file: await film(`title-${i}`, BOX.w, BOX.h, t.from, t.to, (n) => sheet(t, n)), ...(t.aside ? HIGH : { x: BOX.x, y: BOX.y }), from: t.from }); overlays.push({ file: await film('ending', W, H, END.from, LENGTH, (n) => ending(n)), x: 0, y: 0, from: END.from }); console.log(`  ${overlays.length} titles after ${took()}`);
    const sound = join(tmp, 'sound.wav'), music = await track(j.music); await wav(sound, j.quiet ? music : together(music, await sounds())); console.log(`  sound after ${took()}`);

    const n = overlays.length, graph = [`[0:v]${j.plain ? 'null' : GRADE}[p0]`, ...overlays.flatMap((o, i) => [`[${i + 1}:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,setpts=PTS-STARTPTS+${o.from}/${FPS}/TB[t${i}]`, `[p${i}][t${i}]overlay=x=${o.x}:y=${o.y}:format=yuv420:eof_action=pass[p${i + 1}]`]), `[p${n}]format=yuv420p,setsar=1[v]`].join(';');
    const pass = (k: 1 | 2, end: string[]): Promise<void> => run(`pass ${k}`, [ff, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${W}x${H}`, '-framerate', String(FPS), ...TAGS, '-i', 'pipe:0', ...overlays.flatMap((o) => ['-i', o.file]), '-i', sound, '-filter_complex', graph, '-map', '[v]',
      '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '4.2', '-b:v', '18M', '-maxrate', '28M', '-bufsize', '36M', '-g', String(2 * FPS), '-x264-params', 'aq-mode=3:aq-strength=0.9', '-pass', String(k), '-passlogfile', join(tmp, 'x264'), ...TAGS, ...end], (to) => reel(j, list, to));
    await pass(1, ['-an', '-f', 'null', '/dev/null']); console.log(`  seen once after ${took()}`); const aac = Bun.spawnSync([ff, '-hide_banner', '-encoders']).stdout.toString().includes(' aac_at ') ? 'aac_at' : 'aac', part = join(tmp, 'film.mp4');
    await pass(2, ['-map', `${n + 1}:a`, '-c:a', aac, '-b:a', '320k', '-metadata', 'title=Toronto Simulator', '-movflags', '+faststart', part]); mkdirSync(dirname(j.to), { recursive: true }); const near = `${j.to}.part`; await Bun.write(near, Bun.file(part)); renameSync(near, j.to);
    console.log(`  ${j.to} after ${took()}`); await tell(j.to, ff); await run('overview', [ff, '-y', '-loglevel', 'error', '-i', j.to, '-vf', `select='not(mod(n-${BEAT / 2},${2 * BEAT}))',scale=320:-1,tile=9x8`, '-fps_mode', 'passthrough', '-frames:v', '1', '-update', '1', '-q:v', '3', join(j.out, 'overview.jpg')]); console.log(`  every second beat of it: ${join(j.out, 'overview.jpg')}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

/** What the file is in the end, read from the file itself. */
export async function tell(file: string, ff = 'ffmpeg'): Promise<void> {
  const text = async (a: string[], err = false): Promise<string> => { const p = Bun.spawn(a, { stdout: 'pipe', stderr: 'pipe' }), [o, e] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]); await p.exited; return err ? e : o; };
  const q = JSON.parse(await text(['ffprobe', '-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', file])) as { streams: Record<string, string>[]; format: Record<string, string> }, v = q.streams.find((s) => s.codec_type === 'video')!, a = q.streams.find((s) => s.codec_type === 'audio')!, loud = await text([ff, '-hide_banner', '-nostats', '-i', file, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], true), last = (r: RegExp): string => [...loud.matchAll(r)].at(-1)?.[1] ?? '?';
  const head = new DataView(await Bun.file(file).slice(0, 64).arrayBuffer()), ahead = head.getUint32(0), quick = String.fromCharCode(...new Uint8Array(head.buffer, ahead + 4, 4)) === 'moov', good = Number(v.nb_read_packets) === LENGTH && quick;
  console.log(`  ${v.codec_name} ${v.profile} ${v.pix_fmt} ${v.width} x ${v.height}, ${v.nb_read_packets} pictures, ${(Number(v.bit_rate) / 1e6).toFixed(1)} Mbit/s, ${v.color_space}; ${a.codec_name} ${(Number(a.bit_rate) / 1e3).toFixed(0)} kbit/s; ${Number(q.format.duration).toFixed(2)} s, ${(Number(q.format.size) / 1e6).toFixed(0)} MB, ${quick ? 'starts at once' : 'NOT ready to start at once'}; ${last(/I:\s+(-?[\d.]+) LUFS/g)} LUFS, peak ${last(/Peak:\s+(-?[\d.]+) dBFS/g)} dB`); if (!good) throw new Error(`the film should have ${LENGTH} pictures`);
}
