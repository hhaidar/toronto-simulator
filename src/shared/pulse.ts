/**
 * While the city is built, something happens all the time: bytes arrive, a worker answers, a program for the graphics chip is ready. If for a long while nothing at all does, then whatever is still waited for will not
 * come, and the visitor is told instead of looking at a bar that stands still.
 */
/** Seconds. A slow machine may well compile one program for half a minute. */ const LIMIT = 90;
let still = 0;
/** Something has happened. */
export const alive = (): void => { still = 0; };
/** The same promise, which fails when everything has come to a stop. While nobody looks at the page the browser holds it up itself, and that does not count. */
export function moving<T>(work: Promise<T>): Promise<T> {
  let t: ReturnType<typeof setInterval>; still = 0;
  return Promise.race([work, new Promise<never>((_, no) => { t = setInterval(() => { if (document.visibilityState === 'visible' && ++still >= LIMIT) no(new Error(`nothing has happened for ${LIMIT} seconds`)); }, 1000); })]).finally(() => clearInterval(t));
}
