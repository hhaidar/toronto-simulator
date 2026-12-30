/**
 * The whole city has stopped the graphics chip, and the page comes back with a smaller map of it (app/again.ts). This is how that page knows, so that it can say why the city ends sooner now.
 * For a day the smaller maps are then what this browser shows by itself: some browsers switch their graphics off altogether, for all their pages, when a chip stops several times within an hour.
 */
const NOTE = 'to.lighter', /** When it was, ms. Also read by the page itself before the program is here (tools/build.ts). */ REST = 'to.rest', /** ms */ DAY = 864e5;
export function noteLighter(): void { try { sessionStorage.setItem(NOTE, '1'); localStorage.setItem(REST, String(Date.now())); } catch { /* private window */ } }
/** Is this such a page? Tells it once. */
export function lightened(): boolean { try { const is = sessionStorage.getItem(NOTE) !== null; sessionStorage.removeItem(NOTE); return is; } catch { return false; } }
/** Was it within the last day? */
export function resting(): boolean { try { return Date.now() - Number(localStorage.getItem(REST)) < DAY; } catch { return false; } }
