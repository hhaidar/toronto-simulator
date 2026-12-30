/**
 * The whole city has stopped the graphics chip, and the page comes back with a smaller map of it (app/again.ts). This is how that page knows, so that it can say why the city ends sooner now.
 */
const NOTE = 'to.lighter';
export function noteLighter(): void { try { sessionStorage.setItem(NOTE, '1'); } catch { /* private window */ } }
/** Is this such a page? Tells it once. */
export function lightened(): boolean { try { const is = sessionStorage.getItem(NOTE) !== null; sessionStorage.removeItem(NOTE); return is; } catch { return false; } }
