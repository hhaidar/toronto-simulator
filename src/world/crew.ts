/** People who work behind a counter: which of the bodies suit, and how their word for the graphics chip says that they wear a plain shirt, an apron and gloves (crowd.wgsl). */
import { openLook, packLook } from './looks.ts';

/** The colours somebody has anyway (looks.ts), but as pattern number 5, which stands for work clothes; where the colour of the upper garment would be: how tall the body is, in centimetres above 1.40 m. */
export const workLook = (look: number, height: number): number => packLook({ ...openLook(look), print: 5, top: Math.max(0, Math.min(63, Math.round((height - 1.4) * 100))) });
/**
 * Bit 14 says that somebody is at work in the street: a courier in the plain clothes of a firm, or, with print 7, somebody who builds, in an orange vest. Goth clothes are the prints 6 and 7 without that bit,
 * so they are left at home here.
 */
export const onTheJob = (look: number, vest: boolean): number => (((look & 0x60000000) === 0x60000000 ? look & ~0x60000080 : look) | 0x4000 | (vest ? 0x60000080 : 0)) >>> 0;
