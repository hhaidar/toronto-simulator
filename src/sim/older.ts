/** One hatchback in five is an older, taller one, which makes two or three in a hundred of all cars. Drawn from the number of the car or of its parking space, and never from the random sequence of the traffic, and it has the same measures there (types.ts): so all others drive and stand exactly as they did without it. */
import { VT } from './types.ts';
import { hash2 } from './util.ts';
export const older = (type: number, n: number): number => (type === VT.Hatch && hash2(n, 3301) < 0.21 ? VT.TallHatch : type);
