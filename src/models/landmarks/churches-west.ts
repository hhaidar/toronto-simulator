/** Churches west of University Avenue, each modelled after photographs and the City's survey (docs/credits/churches-west.md). */
import { assumption } from './assumption.ts';
import { chineseBaptist } from './chinese-baptist.ts';
import { chineseGospel } from './chinese-gospel.ts';
import { firstBaptist } from './first-baptist.ts';
import { henryStreet } from './henry-street.ts';
import { mountCarmel } from './mount-carmel.ts';
import { santaCruz } from './santa-cruz.ts';
import { stAgnes } from './st-agnes.ts';
import { stAndrews } from './st-andrews.ts';
import { stGeorge } from './st-george.ts';
import { stMarys } from './st-marys.ts';
import { stMatthias } from './st-matthias.ts';
import { stPatricks } from './st-patricks.ts';
import { stStanislaus } from './st-stanislaus.ts';
import type { LandmarkDef } from './types.ts';

export const CHURCHES_WEST: LandmarkDef[] = [stAndrews, stPatricks, mountCarmel, stGeorge, stStanislaus, stMarys, chineseBaptist, henryStreet, assumption, chineseGospel, firstBaptist, santaCruz, stAgnes, stMatthias];
