/**
 * The grid on which music and pictures of the trailer lie. At 75 beats a minute a beat is exactly 48 pictures of a film with 60 a second and exactly 38,400 samples of sound:
 * every cut can sit on a beat to the picture, and nothing drifts apart.
 */
export const FPS = 60, RATE = 48000, BPM = 75, /** Pictures. */ BEAT = 48, BAR = 4 * BEAT, BARS = 26, LENGTH = BARS * BAR, /** Samples. */ BEAT_SAMPLES = (RATE * BEAT) / FPS;

/** Number of the first picture of a beat; bars and beats are counted from 1, as musicians do. */
export const at = (bar: number, beat = 1): number => ((bar - 1) * 4 + beat - 1) * BEAT;
export const seconds = (picture: number): number => picture / FPS;
/** "17.3" for a picture: bar and beat. */
export const place = (picture: number): string => `${Math.floor(picture / BAR) + 1}.${+((picture % BAR) / BEAT + 1).toFixed(2)}`;

/** The form of the piece, bars from and to (the last one belongs to it). The film tells one evening: drive it, break it, walk it, run it. */
export const PARTS = [
  { name: 'intro', from: 1, to: 4 }, { name: 'drop 1: drive', from: 5, to: 10 }, { name: 'break: on foot', from: 11, to: 13 }, { name: 'verse: the city at night', from: 14, to: 16 }, { name: 'drop 2: run it', from: 17, to: 22 }, { name: 'ending', from: 23, to: 26 },
] as const;

/** What the music does at a certain moment, for whoever cuts or scores to it. */
export const ACCENTS: readonly { at: number; what: string }[] = [
  { at: at(1), what: 'first chord, out of nothing: the parkway at dusk, the skyline far away' }, { at: at(3), what: 'the skyline, closer; the motif' }, { at: at(4), what: 'a car in the dark; the riser begins' }, { at: at(4, 3), what: 'its lamps open: two soft strokes' }, { at: at(4, 4), what: 'everything holds its breath for a beat' },
  { at: at(5), what: 'DROP 1: 808, drums, hook; the car shoots away, the camera climbs over the viaduct' }, { at: at(6), what: 'under its arches: wider' }, { at: at(8), what: 'red lamps: for two beats there is no ground under the music' }, { at: at(8, 3), what: 'the expressway into the sun: strings and choir, the widest moment of the first half' },
  { at: at(10, 2), what: 'CRASH: the music is torn off, a blow in the deep, all of it as if under water: slow motion' }, { at: at(11, 3), what: 'BREAK: piano alone, somebody walks' }, { at: at(12, 3), what: 'a tone begins to fall' }, { at: at(13), what: 'IMPACT: the music is gone' }, { at: at(13, 3), what: 'three dry notes that ask something' }, { at: at(13, 4), what: 'pick-up' },
  { at: at(14), what: 'VERSE: half the drums, a walking 808, night' }, { at: at(16), what: 'the monkey' }, { at: at(16, 3), what: 'it looks at us: everything stops for a beat' }, { at: at(16, 4), what: 'roll into' },
  { at: at(17), what: 'DROP 2: all of it, choir and brass' }, { at: at(19, 3), what: 'second half: the hats run' }, { at: at(20, 3), what: 'up around the tower: a lift' }, { at: at(21, 3), what: 'the jam: the last push' }, { at: at(22, 4), what: 'holds its breath' },
  { at: at(23), what: 'LAST CHORD: rings, and the piano comes back alone' },
];
