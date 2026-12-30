/** Films as files: what is said aloud in every one of them, so that all have the same colours everywhere, how large and how long they are, and single pictures out of them. */
import { FPS } from './beats.ts';

export const TAGS = ['-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-colorspace', 'bt709', '-color_range', 'tv'] as const;
/** Width, height and number of pictures. */
export async function measure(file: string): Promise<[width: number, height: number, pictures: number]> {
  const t = await new Response(Bun.spawn(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=width,height,nb_read_packets', '-of', 'csv=p=0', file]).stdout).text(); return t.trim().split(',').map(Number) as [number, number, number];
}
/** Picture n, as PNG. */
export async function still(file: string, n: number, ffmpeg = 'ffmpeg'): Promise<Buffer> {
  return Buffer.from(await new Response(Bun.spawn([ffmpeg, '-loglevel', 'error', '-ss', Math.max(0, (n - 0.25) / FPS).toFixed(4), '-i', file, '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1']).stdout).arrayBuffer());
}
