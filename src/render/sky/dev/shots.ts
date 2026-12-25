/**
 * Contact sheets: weather × time of day.
 *   bun src/render/sky/dev/bench.ts src/render/sky/dev/shots.ts --out <dir> [--weathers clear,fair,…] [--times dawn,…] [--mode persp|fish|both] [--w 480 --h 300] [--off 0.6] [--scene false] [--name sheet]
 */
import type * as Bench from './page.ts';
import type { WeatherKind } from '../../../shared/env.ts';

/** Sun elevation in degrees, or the hour itself. */
export const TIMES: Record<string, { el?: number; rising?: boolean; hour?: number }> = {
  dawn: { el: -4, rising: true }, sunrise: { el: 1.5, rising: true }, morning: { el: 20, rising: true }, noon: { hour: 12.3 },
  golden: { el: 7, rising: false }, sunset: { el: 0.5, rising: false }, dusk: { el: -2.5, rising: false }, blue: { el: -5.5, rising: false }, night: { hour: 0.6 },
};
const DAY: Partial<Record<WeatherKind, number>> = { snow: 20, blizzard: 20, flurries: 20 };

export async function run(b: typeof Bench, o: Record<string, string>, save: (n: string, d: string) => void): Promise<string> {
  await b.init({});
  const weathers = (o.weathers ?? 'clear,fair,overcast,rain,storm,snow,fog').split(',') as WeatherKind[];
  const times = (o.times ?? 'dawn,sunrise,morning,noon,golden,sunset,blue,night').split(',');
  const mode = o.mode ?? 'persp', w = +(o.w ?? 480), h = +(o.h ?? 300), per = +(o.perRow ?? times.length), off = +(o.off ?? 0.6);
  const cw = mode === 'fish' ? h : mode === 'both' ? w + h : w;
  const rows = weathers.length * Math.ceil(times.length / per), cells: Bench.Cell[] = [], labels: { x: number; y: number; t: string }[] = [];
  let info = '', i = 0;
  for (const k of weathers) {
    for (const t of times) {
      const T = TIMES[t]!, day = o.day ? +o.day : DAY[k] ?? 172, hour = T.hour ?? b.hourFor(day, T.el!, T.rising!);
      const e = b.env(k, day, hour);
      await b.settle(e, +(o.settle ?? 70));
      const m = await b.measure([[0, 1, 0], [e.sunDir[0], 0.03, e.sunDir[2]], [-e.sunDir[0], 0.03, -e.sunDir[2]], [e.sunDir[2], 0.5, -e.sunDir[0]]]);
      const x = (i % per) * cw, y = Math.floor(i / per) * h, yaw = b.yawTo(e.sunDir, off), ev = +(o.ev ?? 0);
      if (mode !== 'fish') cells.push({ img: await b.render(e, { w, h, yaw, pitch: +(o.pitch ?? 0.2), fov: +(o.fov ?? 62), scene: o.scene !== 'false', ev }), x, y });
      if (mode !== 'persp') cells.push({ img: await b.render(e, { w: h, h, fish: true, ev }), x: mode === 'fish' ? x : x + w, y });
      labels.push({ x, y, t: `${k} ${t} ${hour.toFixed(1)}h avg ${m.avg.toPrecision(2)}` });
      const f = (c: number[]) => c.slice(0, 3).map((v) => v.toPrecision(3)).join(' '), s = b.system();
      info += `${k.padEnd(9)}${t.padEnd(8)} avg ${m.avg.toPrecision(3)} max ${m.max.toPrecision(3)} | zen ${f(m.d[0]!)} | hor@sun ${f(m.d[1]!)} | hor@anti ${f(m.d[2]!)} | side30 ${f(m.d[3]!)} | sun ${f(s.sunColor)} | moon ${f(s.moonColor)}\n`;
      i++;
    }
  }
  save(`${o.name ?? 'sheet'}.png`, await b.png(per * cw, rows * h, cells, labels));
  return info;
}
