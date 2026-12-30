/**
 * The music of the trailer: a slow, dark piece of our own for one evening in the city, in B flat minor, 26 bars at 75 beats a minute, worked out from nothing but arithmetic. No recording, no sample, nobody's tune.
 *
 *   bun tools/trailer/music.ts <folder> [--only piano,deep | --keep | --again piano,deep] [--plain]      trailer.wav, trailer.m4a, times.json, and every voice by itself at its level in the mix (stems/)
 *
 * What makes it: three notes, up a fifth and down a third (D flat, A flat, F), that a piano plays and voices answer; a long bass that slides from chord to chord, a dry clap on the second and the fourth beat, thin metal that runs
 * in sixteenths and rolls; and for the wide moments a choir, bows, horns and large drums. The three notes are the chord of D flat major, which the whole piece only looks for: it gets there once, loses its hold, and
 * arrives for good with the last chord. Where the cuts are is written in beats.ts.
 * --only renders and mixes some voices, --keep leaves all of them as they are in a folder (800 MB), --again renders some anew and takes the others from there, --plain leaves the master out: all for working on it.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rng } from '../../src/core/geo.ts';
import { loudness, octaves, stereo, truePeak } from '../audio/measure.ts';
import type { Pair } from '../audio/music.ts';
import { ACCENTS, at, BAR, BARS, BEAT_SAMPLES, BPM, FPS, PARTS, place, RATE, seconds, TORN } from './beats.ts';
import { type Band, bell, between, boom, bows, brass, choir, chorus, clap, cymbal, dB, deep, drum, echo, eq, falling, hall, hihat, hz, keys, type Low, pad, piano, pizz, plate, rim, type Rnd, singer, snap, snare, type Stop, sway, tape, thump, Track, veil, type Vowel, wind, wow } from './synth.ts';

const STEP = BEAT_SAMPLES / 4, WHOLE = 16 * STEP, N = BARS * WHOLE, LONG = STEP / RATE;
/** Sample of a place in the piece. Bars count from 1, a beat is a quarter of one: 8.75 is the fourth beat of bar 8. */
const on = (bar: number): number => Math.round((bar - 1) * WHOLE), ms = (v: number): number => Math.round((v * RATE) / 1000);
/** Sample of a sixteenth, 0 to 15, of a bar. `late`: thousandths of a second behind the beat, `loose`: how sure the hand is. */
const beat = (bar: number, step: number, late = 0, loose = 0, r?: Rnd): number => Math.round(on(bar) + step * STEP + ((late + (r ? (r() + r() - 1) * loose : 0)) * RATE) / 1000);

// ---- the sheet
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const, midi = (name: string): number => { const m = /^([A-G])([#b]?)(\d)$/.exec(name); if (!m) throw new Error(`no note: ${name}`); return 12 * (+m[3]! + 1) + NAMES[m[1] as keyof typeof NAMES] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
interface Note { /** Sixteenth of its bar. */ s: number; f: number; /** Sixteenths. */ long: number; touch: number; word: string; /** Which of the notes of a chord, from below, and of how many. */ i: number; of: number }
/** "8 Eb4 .9 .8 ah, …": sixteenth, note or notes (F3+Db4), how many sixteenths long, how strong, and what is sung or how it is played. */
const read = (line: string): Note[] => line.split(',').map((q) => q.trim()).filter(Boolean).flatMap((q) => { const [s, n, long = '1', touch = '.8', word = ''] = q.split(/\s+/), all = n!.split('+'); return all.map((m, i) => ({ s: +s!, f: hz(midi(m)), long: +long, touch: +touch, word, i, of: all.length })); });
/** A line for each of some bars. */ type Part = Readonly<Record<number, string>>;
const play = (part: Part, f: (bar: number, n: Note) => void): void => { for (const [bar, line] of Object.entries(part)) for (const n of read(line)) f(+bar, n); };
/** Strokes: "4 1, 12 .9": sixteenth, how strong, and which. */
const strokes = (part: Part, f: (bar: number, step: number, touch: number, what: string) => void): void => { for (const [bar, line] of Object.entries(part)) for (const q of line.split(',')) { const [s, v = '1', what = ''] = q.trim().split(/\s+/); if (s) f(+bar, +s, +v, what); } };
const from = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** The chords: what they are called, what the hands play, close together, and what is bowed below the tune, further apart. */
const CHORDS: Readonly<Record<string, readonly [string, string, string]>> = {
  Gb: ['Gbmaj9', 'Bb3 Db4 F4 Ab4', 'Db3 Bb3 F4 Ab4'], Ab: ['Ab6/9', 'C4 Eb4 F4 Bb4', 'Eb3 C4 F4 Bb4'], Bb: ['Bbm7', 'Ab3 Db4 F4 Bb4', 'F3 Db4 F4 Ab4'], B9: ['Bbm9', 'Ab3 Db4 F4 C5', 'F3 Db4 Ab4 C5'], Bm: ['Bbm', 'F3 Bb3 Db4 F4', 'F3 Bb3 Db4 F4'], F: ['Fm11', 'Ab3 C4 Eb4 Bb4', 'Eb3 C4 Ab4 Bb4'], F7: ['F7b9', 'A3 C4 Eb4 Gb4', 'Eb3 A3 C4 Gb4'],
  Eb: ['Ebm9', 'Gb3 Bb3 Db4 F4', 'Db3 Gb3 Db4 F4'], Gm: ['Gbm6/9', 'A3 Db4 Eb4 Ab4', 'Db3 A3 Eb4 Ab4'], As: ['Ab13sus', 'Gb3 Bb3 Db4 F4', 'Db3 Gb3 Bb3 F4'], An: ['Abadd9', 'C4 Eb4 Ab4 Bb4', 'Eb3 C4 Eb4 Bb4'], AC: ['Ab/C', 'C4 Eb4 Ab4 Bb4', 'Eb3 Ab3 Eb4 Ab4'], Db: ['Dbadd9', 'F3 Ab3 Eb4 Ab4', 'Ab3 Eb4 F4 Ab4'],
};
/** One for a bar, two for its halves, or four; a dash is silence. In bar 22 the third of G flat sinks by a semitone, borrowed from the minor: the last darkness before it is light. */
const BARS_OF = ['Gb', 'B9', 'Gb Ab', 'Bb F7', 'Gb Ab', 'Bb F', 'Gb Ab', 'As Gb', 'An An Bb AC', 'Db', 'Db Bb', 'Gb -', '-', 'B9 Ab', 'Gb F7', 'Bm -', 'Gb Ab', 'Bb F', 'Gb Ab', 'Bb Eb', 'F Gb', 'Gm As', 'Db', 'Db', 'Db', 'Db'].map((q) => q.split(' '));
const chordAt = (bar: number, step = 0): string => { const q = BARS_OF[bar - 1]!, name = q[Math.floor((step * q.length) / 16)]!; return name === '-' ? '' : name; }, tones = (name: string, k: 1 | 2): number[] => (name ? CHORDS[name]![k].split(' ').map(midi) : []);

/** The three notes and what follows them. When the piano is alone it goes on to E flat and C and stays there, without coming home; only at the very end it does. */
const HOOK: Part = {
  1: '6 Ab5 3 .32, 12 F5 4 .28', 2: '6 Eb5 3 .3, 12 C5 4 .27', 3: '0 Db5 3 .5, 3 Ab5 3 .58, 6 F5 6 .52, 12 Eb5 2 .44, 14 C5 2 .42', 4: '0 Db5 3 .52, 3 Ab5 3 .6, 6 F5 2 .52',
  5: '0 Db5 3 .84, 3 Ab5 3 .95, 6 F5 5 .84', 6: '0 Db5 3 .84, 3 Ab5 3 .95, 6 F5 5 .84', 7: '0 Db5 3 .84, 3 Ab5 3 .95, 6 F5 2 .84, 8 C5 1 .6, 9 Eb5 1 .66, 10 F5 1 .72, 11 Ab5 1 .8, 12 C6 4 .9',
  8: '0 Db6 4 .6, 4 F5 4 .5, 8 Db5 3 .9, 11 Ab5 3 1, 14 F5 2 .9', 9: '0 Eb5 3 .9, 3 Bb5 3 1, 6 Ab5 2 .9, 8 F5 3 .92, 11 C6 3 1, 14 Eb6 2 .95', 10: '0 F6 4 1, 4 Db5 3 .95, 7 Ab5 3 1, 10 F5 6 .95',
  11: '8 Db5 3 .44, 11 Ab5 3 .5, 14 F5 4 .44', 12: '2 Eb5 2 .38, 4 C5 4 .38',
  14: '0 Bb5 5 .5, 6 Ab5 3 .46, 10 F5 5 .46', 15: '0 Db5 3 .52, 3 Ab5 3 .58, 6 F5 4 .52, 11 Eb5 2 .46, 14 C5 2 .42',
  17: '0 Db5 3 .9, 3 Ab5 3 1, 6 F5 5 .9', 18: '0 Db5 3 .9, 3 Ab5 3 1, 6 F5 5 .9', 19: '0 Db5 3 .9, 3 Ab5 3 1, 6 F5 5 .9', 20: '0 Db5 3 .9, 3 Ab5 3 1, 6 F5 2 .9, 8 Bb4 3 .86, 11 F5 3 .94, 14 Db5 2 .88', 21: '0 C5 3 .9, 3 Ab5 3 .97, 6 Eb5 2 .9, 8 Db5 3 .95, 11 Ab5 3 1, 14 F5 2 .95', 22: '0 Db5 3 .95, 3 Ab5 3 1, 6 Eb5 2 .95, 8 Bb5 2 1, 10 Ab5 1 .95, 11 F5 1 1',
  23: '0 Db5+Ab5+F6 14 .9', 24: '0 Db5 3 .5, 3 Ab5 3 .56, 6 F5 6 .5, 12 Eb5 2 .42, 14 C5 2 .4', 25: '0 Db5 3 .46, 3 Ab5 3 .52, 6 F5 8 .46', 26: '0 Eb5 2 .4, 2 C5 2 .37, 4 Db5 10 .36',
};
/** The left hand, when nobody else plays. */
const LEFT: Part = { 3: '0 Gb2+Db3 8 .34, 8 Ab2+Eb3 8 .33', 4: '0 Bb2+F3 8 .36, 8 F2+Eb3+A3 1 .36, 10 F2+Eb3+A3 1 .4', 11: '8 Bb2 8 .42, 10 F3 6 .3, 12 Ab3 4 .3', 12: '0 Gb2 8 .4, 2 Db3 6 .28, 4 Bb3 4 .28', 23: '0 Db3+Ab3+F4 14 .7', 24: '8 Ab3 8 .26, 10 Eb4 6 .24', 25: '0 Db3 16 .34, 2 Ab3 14 .26, 10 Eb4 6 .24', 26: '4 Db3+Ab3+F4 10 .28' };
/** Three dry notes that ask: the tune, but its last note does not go down, it goes up a semitone. And the same note once more, when somebody looks at us. */ const ASK: Part = { 13: '8 Db5 1 .8, 9.5 Ab5 1 .8, 11 A5 1 .95', 16: '10 A5 1 .7' };
/** Somebody creeps past a shop window. */ const CREEP: Part = { 16: '0 Bb4 1 .8, 1 Db5 1 .7, 2 F5 1 .85, 3 E5 1 .75, 4 Eb5 1 .85, 6 C5 1 .8, 7 A4 1 .9' };
/** The answer. ah-ah OOH, ah-oh. */
const SUNG: Part = {
  5: '8 Eb4 .85 .8 ah, 9 Eb4 .42 .66 ah, 9.5 Eb4 .42 .74 ah, 10 Ab4 2.7 1 oo, 13 F4 .85 .8 ah, 14 Eb4 1.9 .86 oh', 6: '8 Eb4 .85 .8 ah, 9 Eb4 .42 .66 ah, 9.5 Eb4 .42 .74 ah, 10 C5 2.7 1 oo, 13 Bb4 .85 .8 ah, 14 Ab4 1.9 .86 oh', 7: '8 Eb4 .85 .8 ah, 9 Eb4 .42 .66 ah, 9.5 Eb4 .42 .74 ah, 10 Ab4 1.8 .95 oo, 12 C5 3.8 1 ah<',
  8: '0 Db5 7.4 .7 oo', 10: '4 F4 12 .7 oh', 14: '12 F4 .9 .5 ah, 13 Eb4 2.6 .56 oh', 15: '10 A4 1.9 .52 oo, 12 C5 3.4 .6 oh',
  17: '8 Eb4 .85 .84 ah, 9 Eb4 .42 .7 ah, 9.5 Eb4 .42 .78 ah, 10 Ab4 2.7 1 oo, 13 F4 .85 .84 ah, 14 Eb4 1.9 .9 oh', 18: '8 Eb4 .85 .84 ah, 9 Eb4 .42 .7 ah, 9.5 Eb4 .42 .78 ah, 10 C5 2.7 1 oo, 13 Bb4 .85 .84 ah, 14 Ab4 1.9 .9 oh', 19: '8 Eb4 .6 .8 ah, 8.67 F4 .6 .8 ah, 9.33 Eb4 .6 .84 ah, 10 Ab4 2.7 1 oo, 13 F4 .85 .84 ah, 14 Eb4 1.9 .9 oh',
  20: '8 Bb4 2.9 .8 ah, 11 F4 2.9 .8 ah, 14 Db5 2 .84 ah', 21: '0 C5 2.9 .88 ah, 3 Ab4 2.9 .88 ah, 6 Eb5 1.9 .92 ah, 8 Db5 2.9 1 ah, 11 Ab4 2.9 1 ah, 14 F4 1.9 1 ah', 22: '0 Db5 2.9 1 ah, 3 Ab4 2.9 1 ah, 6 Eb4 1.9 1 ah, 8 Bb4 1.8 1 ah, 10 Ab4 .9 1 ah, 11 F4 .95 1 ah',
};
/** The choir. */
const MANY: Part = {
  6: '0 F3+Db4+F4+Ab4 8 .4 oo, 8 Eb3+C4+Eb4+Ab4 8 .4 oo', 7: '0 Db3+Bb3+F4+Ab4 8 .45 oo, 8 Eb3+C4+F4+Bb4 8 .7 oo-ah<', 8: '0 Db3+Gb3+Db4+F4+Bb4 8 .75 oo-ah<, 8 Gb2+Db3+Bb3+Db4+F4+Bb4 8 1 ah', 9: '0 Ab2+Eb3+C4+Eb4+Ab4+C5 8 1 ah, 8 Bb2+F3+Db4+F4+Bb4+Db5 4 1 ah, 12 C3+Ab3+Eb4+Ab4+Eb5 4 1 ah', 10: '0 Db3+Ab3+F4+Ab4+Db5+F5 24 1 ah',
  17: '0 Gb2+Db3+Bb3+Db4+F4+Bb4 8 .86 ah, 8 Ab2+Eb3+C4+Eb4+Ab4+C5 8 .86 ah', 18: '0 Bb2+F3+Db4+F4+Ab4+Db5 8 .86 ah, 8 F3+Ab3+C4+Eb4+Ab4+C5 8 .86 ah', 19: '0 Gb2+Db3+Bb3+Db4+F4+Bb4 5.6 .84 oh, 8 Ab2+Eb3+C4+Eb4+Ab4+C5 8 .84 oh', 20: '0 Bb2+F3+Db4+F4+Ab4+Db5 8 .84 oh, 8 Eb3+Bb3+Db4+F4+Bb4+Db5 8 .7 oo-ah<',
  21: '0 F3+C4+Eb4+Ab4+C5 8 .9 ah<, 8 Gb2+Db3+Bb3+Db4+F4+Ab4+Db5 8 1 ah', 22: '0 Gb2+Db3+A3+Db4+Eb4+Ab4+Db5 8 1 ah, 8 Ab2+Eb3+Gb3+Db4+F4+Bb4+Eb5 1.9 1 ah, 10 Ab2+Eb3+Gb3+Db4+F4+Bb4+Eb5 .9 .95 ah, 11 Ab2+Eb3+Gb3+Db4+F4+Bb4+Eb5 .95 1 ah', 23: '0 Db3+Ab3+Db4+F4+Ab4+Db5+F5 15 1 ah>',
};
/** Horns: the three notes, slower and larger, then step by step up. */
const HORNS: Part = { 8: '8 Db4 4 .86, 12 Ab4 4 .95', 9: '0 Eb4 4 .9, 4 Bb4 4 .97, 8 F4 4 .95, 12 C5 4 1', 10: '0 Db5 16 1', 20: '8 Bb3 3 .7, 11 F4 3 .76, 14 Db4 2 .74', 21: '0 C4 3 .8, 3 Ab4 3 .86, 6 Eb4 2 .84, 8 Db4 3 .95, 11 Ab4 3 1, 14 F4 2 .95', 22: '0 Db4 3 .95, 3 Ab4 3 1, 6 Eb4 2 .95, 8 Bb4 1.9 1, 10 Ab4 .9 .95, 11 F4 .95 1', 23: '0 F4+Db5 12 .9 >' };
/** Trombones: long and growing (<), or short and hard (!). */
const LOWER: Part = {
  8: '0 Db3+Gb3 8 .7 <, 8 Gb2+Db3+Bb3 8 .85', 9: '0 Ab2+Eb3+C4 8 .88, 8 Bb2+F3+Db4 4 .92, 12 C3+Ab3+Eb4 4 .96', 10: '0 Db3+Ab3+F4 16 1',
  17: '0 Gb2+Db3+Gb3 1.7 1 !, 3 Gb2+Db3+Gb3 1.5 .85 !, 6 Gb2+Db3+Gb3 1.2 .85 !, 8 Ab2+Eb3+Ab3 4 .95 !', 18: '0 Bb2+F3+Bb3 1.7 1 !, 3 Bb2+F3+Bb3 1.5 .85 !, 6 Bb2+F3+Bb3 1.2 .85 !, 8 F2+C3+Ab3 4 .95 !', 19: '0 Gb2+Db3+Gb3 1.7 1 !, 3 Gb2+Db3+Gb3 1.5 .85 !, 8 Ab2+Eb3+Ab3 4 .95 !', 20: '0 Bb2+F3+Bb3 1.7 1 !, 3 Bb2+F3+Bb3 1.5 .85 !, 6 Bb2+F3+Bb3 1.2 .85 !, 8 Eb3+Bb3 8 .75 <',
  21: '0 F3+C4 8 .85 <, 8 Gb2+Db3+Bb3 3 1 !, 11 Gb2+Db3+Bb3 3 .95 !, 14 Gb2+Db3+Bb3 2 .95 !', 22: '0 Gb2+Db3+A3 3 1 !, 3 Gb2+Db3+A3 3 .95 !, 6 Gb2+Db3+A3 2 .95 !, 8 Ab2+Eb3+Gb3+Db4 1.9 1 !, 10 Ab2+Eb3+Gb3+Db4 .9 .95 !, 11 Ab2+Eb3+Gb3+Db4 .95 1 !', 23: '0 Db3+Ab3+F4 11 .9 >',
};
/** High bows: one line that climbs, and in the last push one note that waits until the chord below it is right. */
const HIGH: Part = { 8: '0 Bb5 8 .5 <, 8 Db5+Db6 4 .85, 12 Ab5 4 .9', 9: '0 Eb5+Eb6 4 .88, 4 Bb5 4 .92, 8 F5+F6 4 .95, 12 C6 4 1 <', 10: '0 F5+F6 16 1', 20: '8 Bb5 8 .6 <', 21: '0 C6 8 .75 <, 8 Db6+Db5 8 .92', 22: '0 Db6+Db5 8 .95, 8 Eb6+Eb5 1.9 1, 10 Eb6+Eb5 .9 1, 11 Eb6+Eb5 .95 1', 23: '0 F5+F6 13 .9 >' };
/** Short bows, thirty-two to a bar: from which four notes, from low to high, for how many sixteenths, how strong. */
const RUN: Part = { 8: '8 Db4+F4+Ab4+Db5 8 .8', 9: '0 Eb4+Ab4+Bb4+Eb5 8 .86, 8 F4+Bb4+Db5+F5 4 .92, 12 Ab4+C5+Eb5+Ab5 4 1', 10: '0 Ab4+Db5+F5+Ab5 16 1', 19: '8 C4+Eb4+Ab4+C5 8 .5', 20: '0 Db4+F4+Ab4+Db5 8 .55, 8 Bb3+Db4+Eb4+Bb4 8 .62', 21: '0 C4+F4+Ab4+C5 8 .78, 8 Db4+F4+Ab4+Db5 8 .95', 22: '0 Db4+Eb4+Gb4+Db5 8 1' };
/** The long bass. ~ slides from the note before without a new stroke, ~~ takes its time, / slides with one, // takes its time. */
const LOW: Part = {
  5: '0 Gb1 5.6 1, 6 Gb1 1.7 .82, 8 Ab1 2.8 .96, 11 Ab1 1.9 .86, 13 Ab2 1 .8 ~, 14 Eb2 1.9 .8 ~', 6: '0 Bb1 5.6 1, 6 Bb1 1 .84, 7 Ab1 .9 .8 ~, 8 F1 4.7 1, 13 F1 1 .86, 14 F2 1 .85 ~, 15 Ab1 .9 .8 ~', 7: '0 Gb1 2.8 1, 3 Gb1 2.9 .88, 6 Db2 1 .84 ~, 7 Gb1 .9 .8 ~, 8 Ab1 2.8 .96, 11 Ab1 1 .9, 12 Ab2 3.7 .95 ~~',
  8: '8 Gb1 7.9 1', 9: '0 Ab1 7.9 1 /, 8 Bb1 3.9 1 /, 12 C2 3.9 1 /', 10: '0 Db2 16 1 /',
  13: '12 F1 2 .7, 14 A1 1.9 .75 ~', 14: '0 Bb1 3.6 .85, 4 Bb1 1.6 .62, 6 C2 1.8 .7 ~, 8 Ab1 3.6 .82, 12 Ab1 1.8 .66, 14 G1 1.9 .7 ~', 15: '0 Gb1 3.6 .85, 4 Gb1 1.6 .62, 6 Ab1 1.8 .7 ~, 8 F1 3.6 .88, 12 F1 1.8 .7, 14 A1 1.9 .78 ~', 16: '0 Bb1 1.4 .9, 2 Bb1 .8 .7, 3 Ab1 .8 .7 ~, 4 Bb1 1 .85, 5 Db2 .9 .75 ~, 6 C2 .9 .85, 7 A1 .8 .8 ~, 12 F1 2.7 .8 //',
  17: '0 Gb1 2.9 1, 3 Gb1 2.9 .92, 6 Gb1 1.8 .92, 8 Ab1 2.9 1, 11 Ab1 1.9 .9, 13 Ab2 1 .84 ~, 14 Ab1 1.9 .85 ~', 18: '0 Bb1 2.9 1, 3 Bb1 2.9 .92, 6 Bb1 1 .9, 7 Ab1 .9 .8 ~, 8 F1 4.8 1, 13 F1 1 .9, 14 F2 .67 .86 ~, 14.67 Eb2 .67 .8 ~, 15.33 C2 .6 .8 ~', 19: '0 Gb1 2.9 1, 3 Gb1 2.5 .92, 8 Ab1 1.9 1, 10 Ab1 2.9 .92, 13 Eb2 1 .85 ~, 14 Ab1 1.9 .9 ~', 20: '0 Bb1 2.9 1, 3 Bb1 2.9 .92, 6 F2 1 .86 ~, 7 Bb1 .9 .8 ~, 8 Eb1 7.9 1',
  21: '0 F1 7.9 1 /, 8 Gb1 2.9 1, 11 Gb1 2.9 .95, 14 Gb2 1.9 .9 ~', 22: '0 Gb1 2.9 1, 3 Gb1 2.9 .95, 6 Gb1 1.9 .95, 8 Ab1 1.9 1, 10 Ab1 .9 .95, 11 Ab1 .95 1', 23: '0 Db1 14 1 /',
};
/** The electric piano: sixteenth, how long, how strong. */
const COMP: Part = { 5: '0 7.4 .62, 8 5.4 .56, 14 1.9 .44', 6: '2 5.4 .5, 8 7.4 .58', 7: '0 7.4 .62, 8 7.6 .6', 14: '0 5.4 .56, 6 1.6 .42, 8 5.4 .52, 14 1.8 .42', 15: '0 5.4 .56, 6 1.6 .42, 8 5.4 .54, 14 1.8 .44', 16: '0 3 .54', 17: '0 7.4 .66, 8 5.4 .6, 14 1.9 .48', 18: '2 5.4 .54, 8 7.4 .6', 19: '0 7.4 .66, 8 5.4 .6, 14 1.9 .48', 20: '2 5.4 .54, 8 7.6 .56', 21: '0 7.6 .6, 8 7.6 .68', 22: '0 7.6 .68, 8 1.9 .7, 10 .9 .66, 11 .9 .7', 23: '0 30 .7' };

// ---- drums
const KICK: Part = {
  5: '0 1, 6 .84, 8 .96, 11 .88', 6: '0 1, 6 .84, 8 1, 13 .86', 7: '0 1, 3 .86, 8 .96, 11 .88', 8: '8 1', 9: '8 1, 14 .8', 10: '0 1, 8 1', 14: '0 .62, 6 .45, 8 .58, 13 .45', 15: '0 .62, 6 .45, 8 .6, 13 .45', 16: '0 .7, 4 .66',
  17: '0 1, 3 .9, 6 .9, 8 1, 11 .9', 18: '0 1, 3 .9, 6 .88, 8 1, 13 .9', 19: '0 1, 3 .9, 8 1, 10 .92, 14 .84', 20: '0 1, 3 .9, 8 1', 21: '0 .9, 8 1, 11 .95, 14 .9', 22: '0 1, 3 .95, 6 .95, 8 1, 10 .95, 11 1', 23: '0 1',
};
/** The clap on two and four. In the wide moments only once in a bar, and then in a large room (*). */
const CLAP: Part = { 5: '4 1, 12 1', 6: '4 1, 12 1, 15.5 .3', 7: '4 1, 12 1', 9: '0 1 *', 10: '0 1 *', 17: '4 1, 12 1', 18: '4 1, 12 1, 15 .34, 15.5 .4', 19: '4 1, 12 1, 15.5 .36', 20: '4 1, 7 .36', 21: '12 1 *', 22: '4 1 *, 11 1' };
/** Rolls on the snare drum, softly: from where, how many, over how many sixteenths, from how strong to how strong. */
const ROLL: Part = { 7: '14 .3 8/2/.95', 8: '6 .3 8/2/.95', 16: '12 .2 14/2.8/1', 21: '0 .12 8/4/.3, 4 .3 16/3.8/.9' };
const RIM: Part = { 5: '3 .55, 10 .6', 6: '3 .55, 10 .6, 14 .42', 7: '3 .55, 10 .6', 14: '4 .95 *, 7 .35, 10 .5, 12 .95 *, 15 .4', 15: '4 .95 *, 7 .35, 10 .5, 12 .95 *, 14.67 .4, 15.33 .5', 16: '1 .5, 3 .5, 4 .9 *, 5 .5, 7 .7', 17: '2 .5, 7 .5, 10 .6', 18: '2 .5, 10 .6, 14 .5', 19: '2 .5, 7 .5, 10 .6', 20: '2 .5, 7 .5' };
/** Thin metal: a digit for each sixteenth, how strong; o is an open one. */
const HATS: Readonly<Record<number, string>> = { 5: '7576 7.76 75o6 75..', 6: '757. 76o6 75.. 757.', 7: '75o6 7.76 75o6 ....', 14: '..5. ..5. ..5. ..5.', 15: '..5. ..5. ..5. ....', 16: '5.5. 5...', 17: '75o6 757. 76.. 75..', 18: '757. 75.. 75o6 ....', 19: '75o6 757. .... ....', 20: '.... .... 6.5. 6.5.', 21: '6.5. 6.5. .... ....', 22: '.... .... o.oo ....' };
/** And its rolls: from where, how strong at first, how many / over how many sixteenths / how strong at last / semitones up or down on the way. */
const ROLLS: Part = {
  5: '5 .55 2/1/.6, 14 .45 6/2/.85/3', 6: '3 .4 3/1/.75, 10 .5 4/2/.8, 15 .4 4/1/.95/5', 7: '5 .55 2/1/.6, 12 .5 4/2/.7, 14 .5 8/2/1/7', 15: '12 .3 4/2/.4, 14 .4 6/2/.6',
  17: '7 .5 3/1/.8, 10 .5 6/2/.85/-4, 14 .55 4/2/.9', 18: '3 .4 4/1/.85/4, 6 .7 3/2/.7, 12 .5 6/2/.8, 14 .4 8/2/1/6', 19: '7 .5 3/1/.8, 8 .85 4/2/.6, 10 .85 4/2/.6, 12 .85 6/2/.6, 14 .5 8/2/1/5', 20: '0 .85 4/2/.6, 2 .85 4/2/.6, 4 .85 6/2/.6, 6 .5 8/2/1/4', 21: '8 .9 4/2/.65, 10 .9 4/2/.65, 12 .9 6/2/.65, 14 .5 8/2/1/5', 22: '0 .9 4/2/.65, 2 .9 4/2/.65, 4 .9 6/2/.65, 6 .5 8/2/1/5',
};
/** Large drums, tuned to notes that fit every chord: D the largest, M smaller ones. */
const LARGE: Part = {
  5: '0 .8 D', 8: '6 .5 M, 6.5 .56 M, 7 .68 M, 7.5 .84 M, 8 1 D, 11 .6 M, 14 .6 M, 15 .72 M', 9: '0 1 D, 3 .62 M, 6 .62 M, 7 .72 M, 8 1 D, 11 .7 M, 12 .94 D, 14 .7 M, 14.5 .74 M, 15 .84 M, 15.5 .94 M', 10: '0 1 D, 3 .7 M, 8 1 D', 16: '12 .4 M, 12.67 .5 M, 13.33 .6 M, 14 .74 M, 14.5 .84 M', 17: '0 1 D, 8 .7 D', 18: '0 .8 D, 8 .7 D, 14 .5 M, 15 .6 M', 19: '0 .8 D', 20: '8 .9 D, 11 .55 M, 14 .55 M', 21: '0 .9 D, 3 .6 M, 5 .6 M, 6 .72 M, 7 .8 M, 8 1 D, 10 .7 M, 11 .94 D, 13 .7 M, 14 .94 D, 15 .8 M', 22: '0 1 D, 2 .7 M, 3 .94 D, 5 .7 M, 6 .94 D, 7 .8 M, 8 1 D, 10 1 D, 11 1 D', 23: '0 1 D',
};
interface Stroke { at: number; touch: number } const KICKS: Stroke[] = [], CLAPS: Stroke[] = []; strokes(KICK, (b, s, v) => KICKS.push({ at: beat(b, s), touch: v })); strokes(CLAP, (b, s, v) => { if (v > 0.5) CLAPS.push({ at: beat(b, s, 4), touch: 0.9 * v }); });
/** How far everything gives way to these strokes: from just before, for `hold` seconds, and back in a soft curve. */
const pressed = (by: readonly Stroke[], hold: number, back: number, g: Float32Array<ArrayBuffer> = new Float32Array(N)): Float32Array<ArrayBuffer> => { const h = hold * RATE, len = Math.round((hold + back) * RATE), pre = 200; for (const k of by) for (let i = -pre; i < len; i++) { const j = k.at + i, v = k.touch * (i < 0 ? 0.5 + 0.5 * Math.cos((Math.PI * i) / pre) : i < h ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (i - h)) / (len - h))); if (j >= 0 && j < N && v > g[j]!) g[j] = v; } return g; };
const PRESS = pressed(CLAPS, 0.045, 0.11, pressed(KICKS, 0.03, 0.3)), TAP = pressed(KICKS, 0.034, 0.075), give = (x: Pair, much: number, how = PRESS): Pair => x.map((c) => c.map((v, i) => v * (1 - much * how[i]!))) as Pair;

// ---- courses over the piece
/** A line from point to point: [bar, value]. */
const course = (...p: readonly (readonly [number, number])[]) => (sample: number): number => { const b = sample / WHOLE + 1; let k = 0; while (k < p.length && p[k]![0] <= b) k++; if (!k) return p[0]![1]; if (k === p.length) return p[k - 1]![1]; const [x0, y0] = p[k - 1]!, [x1, y1] = p[k]!; return y0 + ((y1 - y0) * (b - x0)) / (x1 - x0); };
/** The same for heights: in equal steps to the ear. */
const heights = (...p: readonly (readonly [number, number])[]) => { const c = course(...p.map(([b, f]) => [b, Math.log(f)] as const)); return (sample: number): number => Math.exp(c(sample)); };
/** Where the music breaks off: for the engine, for the walk, for the chair, for a look, for a click, and to take a breath before the last chord. */
const STOPS: readonly Stop[] = [{ at: on(4.75), fade: ms(130), until: on(5) - 480, rest: 0 }, { at: on(11.46), fade: ms(100), until: on(11.5) - 480, rest: 0 }, { at: on(13), fade: ms(5), until: on(13.5) - 480, rest: 0 }, { at: on(16.5), fade: ms(28), until: on(16.75) - 480, rest: 0 }, { at: on(16.9375), fade: ms(24), until: on(17) - 480, rest: 0 }, { at: on(22.75), fade: ms(110), until: on(23) - 480, rest: 0.09 }];
/** Quiet where it breaks off, and at the very end the last of the hall goes. */
function hush(x: Pair): Pair { const last = on(26.55), end = on(26.95); return x.map((c) => { const y = c.slice(); for (const s of STOPS) for (let i = s.at; i < s.until; i++) y[i] = y[i]! * (i >= s.at + s.fade ? s.rest * (s.rest ? Math.max(0, 1 - (i - s.at) / (s.until - s.at)) : 0) : s.rest + (1 - s.rest) * (0.5 + 0.5 * Math.cos((Math.PI * (i - s.at)) / s.fade))); for (let i = last; i < y.length; i++) y[i] = i >= end ? 0 : y[i]! * (0.5 + 0.5 * Math.cos((Math.PI * (i - last)) / (end - last))); return y; }) as Pair; }
/** The car arrives, stops and closes its lamps; then somebody walks. */ const STOP = on(10.25), WALK = on(11.5);
const SINK = heights([10.25, 9000], [10.3, 900], [10.5, 620], [11.1, 380], [11.5, 200]), FAINT = course([10.25, -4], [10.35, -5.5], [10.75, -5], [11.2, -10], [11.44, -34]);
/**
 * Slow motion: from a sample on the same music goes on at half its speed, an octave lower, and sinks under water; the film does the same with its pictures. `sink`: Hz above which it is dull, `faint`: dB, for every sample of the `n`.
 * `back`: so many seconds before the end the tape gets going again.
 */
function under(x: Pair, from: number, n: number, sink: (i: number) => number, faint: (i: number) => number, back = 0): Pair {
  const y = [0, 1].map(() => new Float32Array(n)) as Pair, soft = (u: number): number => 0.5 + 0.5 * Math.cos(Math.PI * u); let p = from; for (let i = 0; i < n; i++) { const t = i / RATE, left = (n - i) / RATE; for (const h of [0, 1] as const) y[h][i] = between(x[h], p); p += 0.5 + 0.5 * (t < 0.3 ? soft(t / 0.3) : left < back ? soft(left / back) : 0); }
  return eq(veil(y, sink, 1), ['above', 30, 0]).map((c) => c.map((v, i) => v * dB(faint(i)) * Math.min(1, i / 480, Math.max(0, (n - 480 - i) / 2400)))) as Pair;
}
/** Softly down to nothing, right before a sample. */ const off = (c: Float32Array, at: number): void => { for (let i = 1; i <= 240; i++) c[at - i] = c[at - i]! * (i / 240); };
/** It loses its hold as the car comes to rest. */
function slow(x: Pair): Pair { const y = under(x, STOP, WALK - STOP - 480, (i) => SINK(STOP + i), (i) => FAINT(STOP + i)); return x.map((c, h) => { const z = c.slice(); z.set(y[h]!, STOP); off(z, STOP); return z; }) as Pair; }
/** The crash: a bar that the piece does not have. The music is torn off, and after that bar it is back with all it has, where it was torn off. */
const DIP = heights([1, 9000], [1.04, 1000], [1.25, 640], [1.7, 460], [1.97, 9000]), SOFT = course([1, -4], [1.06, -6], [1.5, -6], [1.72, -7], [1.97, -1]);
function torn(x: Pair): Pair { const t = on(TORN), y = under(x, t, WHOLE, DIP, SOFT, 0.85); return x.map((c, h) => { const z = new Float32Array(N + WHOLE); z.set(c.subarray(0, t)); off(z, t); z.set(y[h]!, t); z.set(c.subarray(t), t + WHOLE); return z; }) as Pair; }

// ---- the voices
/** A voice of the mix: who plays, what is done to the sound, how much of it goes to the plate, into the small room, into the great hall and to the echo, how far it gives way to the kick, and how loud it is (LUFS) in the bars `at`. */
interface Voice { play(t: Track, r: Rnd): void; sound?: (x: Pair) => Pair; plate?: number; room?: number; hall?: number; echo?: number; give?: number; loud: number; at: readonly [number, number]; /** Neither broken off nor slowed down. */ dry?: boolean; /** How much louder or softer than there it is elsewhere, dB. */ course?: (sample: number) => number }
const bands = (...b: Band[]) => (x: Pair): Pair => eq(x, ...b);
/** How much each needs to be as loud to the ear as the others. */ const EVEN: Readonly<Record<string, number>> = { ah: 0.8, oh: 0.52, oo: 0.4 };
const SOUNDS: Readonly<Record<string, Vowel>> = { ah: 'a', oh: 'o', oo: 'u', eh: 'e', ee: 'i' };
/** "oo-ah<": from which vowel to which, growing (<) or fading (>). */
const sung = (word: string): { from: Vowel; to: Vowel; swell?: (u: number) => number } => { const [, a, b, s] = /^([a-z]+)(?:-([a-z]+))?([<>]?)$/.exec(word)!; return { from: SOUNDS[a!]!, to: SOUNDS[b ?? a!]!, swell: s ? SWELL[s] : undefined }; };
const SWELL: Readonly<Record<string, (u: number) => number>> = { '<': (u) => 0.22 + 0.78 * u ** 1.7, '>': (u) => (1 - u) ** 1.3 * 0.9 + 0.1 };
const VOICES: Readonly<Record<string, Voice>> = {
  deep: { loud: -13.6, at: [17, 19], course: course([10.99, 0], [13.7, -1], [14, -2.5], [16.5, -2], [16.7, -3], [17, 0]), play(t) { const tune: Low[] = []; play(LOW, (b, n) => tune.push({ at: beat(b, n.s, 1), long: n.long * LONG, f: n.f, touch: n.touch, tied: n.word[0] === '~', slide: ({ '~': 0.09, '~~': 0.62, '/': 0.12, '//': 0.5 } as Record<string, number>)[n.word] ?? 0 })); deep(t, tune, 0.92, 1.25); }, sound: (x) => give(eq(tape(x, 0.9, 0.05), ['above', 27, 0], ['bell', 280, -1.5, 0.8], ['below', 3800, 0]), 0.78, TAP) },
  kick: { loud: -13, at: [17, 19], room: 0.05, course: course([10.99, 0], [13.4, -5.5], [16.6, -4.5], [16.99, 0]), play(t, r) { for (const k of KICKS) t.add(k.at, 0.3, 0, k.touch, thump(r, 0.35 + 0.65 * k.touch)); }, sound: (x) => eq(tape(x, 1.3, 0.05), ['above', 38, 0], ['bell', 100, 3, 0.9], ['bell', 330, -5, 0.8], ['bell', 3300, 4, 0.8]) },
  clap: { loud: -15, at: [17, 19], room: 0.14, play(t, r) {
    const one = (a: number, v: number): void => { t.add(a, 0.3, 0, v * 0.95, snare(r, v)); t.add(a, 0.4, -0.85, v * 0.5, clap(r)); t.add(a + 55, 0.4, 0.85, v * 0.5, clap(r)); t.add(a, 0.1, 0, v * 0.3, snap(r)); }; strokes(CLAP, (b, s, v) => one(beat(b, s, 4, 1, r), v));
    strokes(ROLL, (b, s, v, how) => { const [many, over, last] = how.split('/').map(Number) as [number, number, number]; for (let i = 0; i < many; i++) { const u = i / Math.max(1, many - 1), w = v + (last - v) * u ** 1.4; t.add(beat(b, s + (over * i) / many, 0, 2, r), 0.2, 0.24 * (i % 2 ? 1 : -1), 0.62 * w * (i % 2 ? 0.86 : 1), snare(r, 0.4 + 0.6 * w)); } });
  }, sound: (x) => eq(tape(x, 1.25, 0.05), ['above', 150, 0], ['bell', 480, -2.5, 0.9], ['bell', 3600, 2.5, 0.7], ['high', 9000, 1.5]) },
  /** The same clap, in the large room. */
  far: { loud: -21.5, at: [9, 9], hall: 1.1, play(t, r) { strokes(CLAP, (b, s, v, how) => { if (how !== '*') return; const a = beat(b, s, 4); t.add(a, 0.4, 0, v * 0.6, snare(r, v)); t.add(a, 0.4, -0.7, v * 0.5, clap(r)); t.add(a + 70, 0.4, 0.7, v * 0.5, clap(r)); }); }, sound: bands(['above', 220, 0], ['high', 8000, -2]) },
  rim: { loud: -34, at: [17, 19], room: 0.2, echo: 0.1, course: course([5, 0], [13.9, 0], [14, 1], [16.6, 1], [17, 0]), play(t, r) { strokes(RIM, (b, s, v, how) => { const a = beat(b, s, 3, 3, r); t.add(a, 0.12, 0.28, v * (0.9 + 0.2 * r()), rim(r, 0.995 + 0.01 * r())); if (how) { t.add(a, 0.1, -0.2, v * 0.8, snap(r)); t.add(a + 90, 0.1, 0.3, v * 0.6, snap(r)); } }); }, sound: bands(['above', 260, 0], ['bell', 3000, 1.5, 0.7]) },
  hats: { loud: -25, at: [17, 19], room: 0.06, course: course([13, 0], [14, 2], [16.6, 2], [17, 0]), play(t, r) {
    for (const [b, line] of Object.entries(HATS)) [...line.replace(/ /g, '')].forEach((c, s) => { if (c === '.') return; const open = c === 'o', v = open ? 0.62 : +c / 9; const a = beat(+b, s, 0, 1.5, r); for (const side of [-0.62, 0.5]) t.add(a, open ? 0.42 : 0.16, side, 0.64 * v * (0.92 + 0.16 * r()), hihat(r, open ? 0.13 : 0.026)); });
    strokes(ROLLS, (b, s, v, how) => { const [many, over, last, up = 0] = how.split('/').map(Number) as [number, number, number, number?]; for (let i = 0; i < many; i++) { const u = i / Math.max(1, many - 1); for (const side of [-0.7 + 0.5 * u, 0.2 + 0.5 * u]) t.add(beat(b, s + (over * i) / many), 0.12, side, (v + (last - v) * u) * 0.52, hihat(r, 0.02, 2 ** ((up * u) / 12))); } });
  }, sound: bands(['above', 5600, 0], ['bell', 9500, 1.5, 0.8]) },
  drums: { loud: -16.4, at: [21, 22], hall: 0.55, room: 0.1, play(t, r) { strokes(LARGE, (b, s, v, what) => { const f = hz(midi(what === 'D' ? 'Ab1' : ['F2', 'Ab2', 'Db3'][Math.round(s * 2) % 3]!)), side = what === 'D' ? 0 : 0.5 * (Math.round(s * 2) % 2 ? 1 : -1); for (const [d, k] of [[0, 1], [ms(9 + 6 * r()), 0.55]] as const) t.add(beat(b, s, 0, 2, r) + d, 1.6, side + (d ? 0.25 : -0.1), v * k, drum(r, f * (0.996 + 0.008 * r()), v)); }); }, sound: (x) => eq(tape(x, 1.3, 0.1), ['above', 42, 0], ['low', 70, -2], ['bell', 240, -2, 0.8], ['bell', 2600, 3, 0.7]) },
  metal: { loud: -26.5, at: [17, 17], hall: 0.35, play(t, r) { for (const [b, v] of [[5, 0.7], [8.5, 1], [10, 0.9], [17, 1], [21.5, 1], [23, 1]] as const) { t.add(on(b), 3.4, -0.6, v, cymbal(r, 1.5)); t.add(on(b) + 40, 3.4, 0.6, v, cymbal(r, 1.6)); } }, sound: bands(['above', 2600, 0], ['bell', 5200, -1.5, 0.7]) },
  piano: { loud: -20.2, at: [17, 19], plate: 0.26, echo: 0.2, hall: 0.08, give: 0.28, course: course([1, 4], [2.9, 4], [4.99, 4], [5, 0], [8.4, 0], [8.5, 0], [11.4, 0], [11.5, 7], [12.9, 7], [14, 6], [16.9, 6], [17, 0], [21.4, 0], [21.5, 0], [22.9, 0], [23, 1], [23.8, 1.5], [24, 6], [27, 6]), play(t, r) {
    const one = (b: number, n: Note, left: boolean): void => { const alone = b < 5 || b === 11 || b === 12 || b > 23, a = beat(b, n.s + (n.of > 1 ? n.i * 0.05 : 0), 3, alone ? 7 : 2, r), ring = alone ? n.long * LONG + 1.4 : n.long * LONG + 0.5; t.add(a, ring + 0.6, left ? -0.25 : 0.12, n.touch * (0.95 + 0.1 * r()), piano(r, n.f, ring, n.touch, alone ? 0.35 : 0.8)); if (!left && !alone && b !== 14 && b !== 15) t.add(a + 30, ring + 0.6, -0.15, n.touch * 0.5, piano(r, n.f * 2, ring, n.touch * 0.8, 0.7)); };
    play(HOOK, (b, n) => one(b, n, false)); play(LEFT, (b, n) => one(b, n, true));
  }, sound: (x) => wow(eq(veil(tape(x, 1.3, 0.15), heights([1, 1100], [3, 1700], [4.7, 2600], [5, 9000], [8.4, 9000], [8.5, 14000], [11.4, 14000], [11.5, 2400], [13, 2600], [14, 3200], [16.9, 4200], [17, 11000], [23.5, 9000], [24, 3000], [26.9, 1500])), ['above', 85, 0], ['bell', 330, -2, 0.8], ['bell', 2600, 2.5, 0.7]), 9) },
  bell: { loud: -23.6, at: [17, 19], plate: 0.4, echo: 0.32, give: 0.25, course: course([8.4, 0], [8.5, 0.5], [11.4, 0.5], [13.9, 9], [16.9, 9], [17, 0], [21.4, 0], [21.5, 0]), play(t, r) { play(HOOK, (b, n) => { if (b < 5 || b === 11 || b === 12 || b > 23) return; const a = beat(b, n.s, 4, 2, r), high = b === 14 || b === 15 ? 1 : 2; t.add(a, 2.6, -0.3, n.touch * 0.7, bell(r, n.f * high, n.touch)); t.add(a + ms(14), 2.6, 0.55, n.touch * 0.4, bell(r, n.f * high * 1.003, n.touch * 0.7)); }); }, sound: (x) => wow(eq(x, ['above', 420, 0], ['bell', 3800, 4, 0.7], ['high', 9000, 2]), 7) },
  ask: { loud: -24.5, at: [13, 13], room: 0.07, dry: true, play(t, r) { play(ASK, (b, n) => { t.add(beat(b, n.s), 0.8, 0, n.touch, pizz(r, n.f, 0.9, 0.17)); t.add(beat(b, n.s), 0.8, 0, n.touch * 0.4, pizz(r, n.f / 2, 0.6, 0.12)); }); }, sound: bands(['above', 160, 0], ['bell', 2500, 2.5, 0.7]) },
  creep: { loud: -22.5, at: [16, 16], room: 0.2, plate: 0.06, play(t, r) { play(CREEP, (b, n) => { for (const [d, side, k] of [[0, -0.2, 1], [ms(8), 0.35, 0.7], [ms(13), 0.05, 0.6]] as const) { t.add(beat(b, n.s, 2, 2, r) + d, 0.8, side, n.touch * k, pizz(r, n.f * (0.998 + 0.004 * r()), n.touch, 0.16)); t.add(beat(b, n.s, 2, 2, r) + d, 0.8, side, n.touch * k * 0.7, pizz(r, n.f / 2, n.touch, 0.18)); } }); }, sound: bands(['above', 130, 0], ['bell', 2400, 2.5, 0.7]) },
  voice: { loud: -18.6, at: [17, 19], plate: 0.24, echo: 0.16, hall: 0.06, give: 0.24, course: course([7.9, 0], [8, -3], [8.4, -3], [8.5, 0], [11, 0], [14, -4], [16.9, -4], [17, 0], [20.4, -1], [21.5, -2]), play(t, r) {
    play(SUNG, (b, n) => { const { from: a, to: z, swell } = sung(n.word), long = n.long * LONG * 0.93, short = n.long < 1.2, at = beat(b, n.s, 4, 2, r); for (const [side, out, throat, late, v, k] of [[0, 0, 1.02, 0, 1, 1], [-0.7, -8, 1.07, 13, 0.52, 1], [0.7, 9, 0.98, 19, 0.52, 1], ...(b < 20 ? [[0.1, 0, 0.84, 9, 0.42, 0.5]] as const : []), ...(b > 16 ? [[-0.35, 5, 1.16, 6, 0.3, 2], [0.35, -5, 1.2, 11, 0.3, 2]] as const : [])] as const) t.add(at + ms(late), long + 0.3, side, v * EVEN[n.word.slice(0, 2)]!, singer(r, n.f * k, { hold: long, from: a, to: z, turn: 0.09, touch: n.touch, throat, out, breath: 0.55, rise: short ? 0.01 : 0.022, fall: short ? 0.018 : 0.05, shake: short ? 0 : 17, scoop: short ? 0.35 : n.word[1] === 'o' ? 2 : 0.9, drop: n.word === 'oh' ? 0.7 : 0, swell })); });
  }, sound: (x) => wow(eq(chorus(tape(x, 1.5, 0.15), 0.28), ['above', 230, 0], ['bell', 520, -2, 0.8], ['bell', 950, -2.5, 0.9], ['bell', 3100, 5, 0.6], ['high', 8500, 2]), 6, 1) },
  choir: { loud: -19.8, at: [17, 19], hall: 0.62, give: 0.42, course: course([6, 0], [7.9, 1], [8, 0], [8.4, 2], [8.5, 1.5], [11.4, 1.5], [17, 0], [20.4, 0], [21.4, 2.5], [21.5, 3], [23, 2.5]), play(t, r) { play(MANY, (b, n) => { const { from: a, to: z, swell } = sung(n.word), long = n.long * LONG, high = n.i === n.of - 1, hit = b === 23 || (b === 17 && n.s === 0) || n.long < 2; choir(t, beat(b, n.s, hit ? -4 : -28), long * (n.long < 2 ? 0.86 : 1), n.f, (high ? 0.42 : n.i === 0 ? 0.3 : 0.32) * (n.f > 600 ? 0.8 : 1), { voices: 8, from: a, to: z, touch: n.touch, rise: hit ? 0.05 : 0.16, fall: b === 23 ? 0.5 : n.long < 2 ? 0.07 : 0.15, swell, pan: [-0.25, 0.2, -0.1, 0.15, -0.2, 0.05, 0][n.i % 7] }, r); }); }, sound: (x) => eq(x, ['above', 120, 0], ['bell', 300, -3, 0.8], ['bell', 950, -3, 0.8], ['bell', 3300, 5.5, 0.6], ['high', 8000, 3]) },
  run: { loud: -21.8, at: [21, 22], hall: 0.3, give: 0.26, course: course([8, 2.5], [10.9, 2.5], [19, -3], [20.4, -1.5], [21.4, 3.5]), play(t, r) { play(RUN, (b, n) => { if (n.i) return; }); for (const [bar, line] of Object.entries(RUN)) for (const q of line.split(',')) { const [s, names, long, touch] = q.trim().split(/\s+/), four = names!.split('+').map((m) => hz(midi(m))), way = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 3, 2]; for (let i = 0; i < +long! * 2; i++) { const j = (i + +s! * 2) % 16, k = way[j]!, v = +touch! * (j === 0 || j === 6 || j === 12 ? 1 : 0.66) * (0.92 + 0.16 * r()); bows(t, beat(+bar, +s! + i / 2, -2, 2, r), 0.07, four[k]!, 0.6, { players: 5, touch: v, short: true, pan: -0.25 }, r); bows(t, beat(+bar, +s! + i / 2, 0, 3, r), 0.08, four[k]! / 2, 0.5, { players: 4, touch: v, short: true, pan: 0.4 }, r); } } }, sound: (x) => eq(x, ['above', 170, 0], ['bell', 310, 1, 0.9], ['bell', 1100, -1.5, 0.8], ['bell', 3000, 2.5, 0.7]) },
  high: { loud: -21.4, at: [21, 22], hall: 0.45, give: 0.3, course: course([8, 2], [10.9, 2], [20, 0], [21.4, 1.5]), play(t, r) { play(HIGH, (b, n) => bows(t, beat(b, n.s, -20), n.long * LONG * (n.long < 2 ? 0.84 : 1.01), n.f, n.i ? 0.62 : 0.8, { players: 8, touch: n.touch, rise: n.long < 2 ? 0.03 : 0.13, fall: b === 23 ? 0.5 : 0.1, pan: n.i ? 0.2 : -0.2, swell: n.word ? SWELL[n.word] : undefined }, r)); }, sound: (x) => eq(x, ['above', 380, 0], ['bell', 1200, -1.5, 0.8], ['bell', 3400, 2, 0.7], ['high', 9000, 2]) },
  horns: { loud: -19.4, at: [21, 22], hall: 0.4, give: 0.28, course: course([8, 1], [10.9, 1], [20, 0], [21.4, 2]), play(t, r) { play(HORNS, (b, n) => brass(t, beat(b, n.s, -6), n.long * LONG * 0.97, n.f, 0.8, { players: 5, touch: n.touch, rise: 0.05, fall: b === 23 ? 0.5 : 0.08, pan: -0.3, wide: 0.35, swell: SWELL[n.word] }, r)); }, sound: (x) => eq(tape(x, 1.4, 0.15), ['above', 160, 0], ['bell', 420, 1, 0.8], ['bell', 1500, 2, 0.7]) },
  brass: { loud: -21, at: [17, 19], hall: 0.32, give: 0.34, course: course([8, -0.5], [10.9, -0.5], [17, 0], [21.4, 0], [21.5, 1.5]), play(t, r) { play(LOWER, (b, n) => { const hard = n.word === '!'; brass(t, beat(b, n.s, hard ? -2 : -10), n.long * LONG * (hard ? 0.9 : 1), n.f, 0.8, { players: 4, touch: n.touch, rise: hard ? 0.018 : 0.09, fall: b === 23 ? 0.6 : hard ? 0.06 : 0.12, pan: 0.3 - 0.15 * n.i, wide: 0.6, swell: hard ? (u) => 0.55 + 0.45 * Math.exp(-u * 3.2) : SWELL[n.word] }, r); }); }, sound: (x) => eq(tape(x, 1.9, 0.2), ['above', 88, 0], ['bell', 280, -2.5, 0.8], ['bell', 1700, 2.5, 0.7]) },
  pad: { loud: -24.5, at: [17, 19], plate: 0.3, hall: 0.14, give: 0.55, course: course([1, 1], [4.7, 2], [5, 0], [8.4, 2], [8.5, 1], [11.4, 1], [11.5, -5], [12.5, -5], [14, 0], [17, 0], [21.5, 1], [23, 2]), play(t, r) {
    const open = heights([1, 420], [2.9, 760], [4.7, 1250], [5, 2100], [8, 2600], [8.5, 5200], [11.4, 5200], [11.5, 700], [13, 700], [14, 1100], [16.5, 1500], [17, 2600], [20.5, 2600], [21.5, 5200], [23, 5000], [24, 1500], [25.5, 500]);
    for (const b of from(1, 23)) { const q = BARS_OF[b - 1]!; q.forEach((name, k) => { if (name === '-' || (b === 11 && !k) || (k && q[k - 1] === name)) return; let many = 1; while (q[k + many] === name) many++; const long = b === 23 ? 6 : (many * WHOLE) / q.length / RATE; tones(name, 2).forEach((m, i) => pad(t, on(b) + (k * WHOLE) / q.length, long, hz(m), 0.2 * (i ? 1 : 0.8), open, r, b === 1 ? 1.9 : b === 5 || b === 17 || b === 23 ? 0.03 : 0.2, b === 23 ? 3 : 0.3)); }); }
  }, sound: (x) => wow(eq(chorus(x, 0.8), ['above', 170, 0, 0.6], ['bell', 330, -3, 0.8], ['bell', 700, -1.5, 0.7], ['high', 2600, 4]), 12, 0.3) },
  keys: { loud: -23.6, at: [17, 19], plate: 0.2, echo: 0.05, give: 0.38, course: course([5, 0], [13, 0], [14, 3], [16.9, 3], [17, 0]), play(t, r) { for (const [bar, line] of Object.entries(COMP)) for (const q of line.split(',')) { const [s, long, touch] = q.trim().split(/\s+/), b = +bar; tones(chordAt(b, +s!), 1).forEach((m, i) => t.add(beat(b, +s!, 6 + i * (b === 14 || b === 15 ? 15 : 8), 3, r), +long! * LONG + 0.45, (i - 1.5) * 0.3, 0.3 * (0.92 + 0.16 * r()), keys(hz(m), +long! * LONG, +touch! * (0.9 + 0.2 * r())))); } }, sound: (x) => wow(eq(sway(chorus(tape(x, 1.6, 0.2), 0.4, { late: 0.009, slow: 0.6 }), 2.5, 0.16), ['above', 150, 0, 0.6], ['bell', 310, -2, 0.9], ['bell', 1900, 3, 0.7], ['below', 6500, 0, 0.6]), 11, 0.6) },
  slide: { loud: -23, at: [12, 12], plate: 0.14, play(t, r) { const s = (on(13) - on(12.5)) / RATE; t.add(on(12.5), s, 0, 0.6, falling(r, 1245, 104, s)); for (const [side, late] of [[-0.8, 0.013], [0.8, 0.021]] as const) t.add(on(12.5) + Math.round(late * RATE), s - late, side, 0.16, falling(r, 1245, 104, s - late)); }, sound: (x) => eq(tape(x, 1.3, 0.2), ['above', 80, 0], ['below', 4200, 0]) },
  air: { loud: -99, at: [1, 1], plate: 0.2, play(t, r) {
    const rise = (a: number, b: number, v: number, lo = 400, hi = 8200): void => { const s = (b - a) / RATE; for (const side of [-0.9, 0.9]) t.add(a, s, side, v, wind(r, s, lo, hi, (u) => u ** 2.4 * (u > 0.985 ? (1 - u) / 0.015 : 1))); }, fall = (a: number, s: number, v: number, hi = 7600): void => { for (const side of [-0.8, 0.8]) t.add(a, s, side, v, wind(r, s, hi, 700, (u) => Math.min(1, u * 60) * Math.exp(-u * 4.2) * (1 - u), 0.6)); };
    for (const side of [-0.9, 0.9]) t.add(0, 11.9, side, 0.012, wind(r, 11.9, 900, 1500, (u) => Math.min(1, u * 5), 0.5)); rise(on(4), on(4.75), 0.026, 300, 4200); fall(on(5), 2.8, 0.1); rise(on(7.25), on(8), 0.12); rise(on(8), on(8.5), 0.13, 700, 10000); fall(on(8.5), 3.4, 0.13); rise(on(16.75), on(16.9375), 0.12); fall(on(17), 3.2, 0.13); rise(on(20.25), on(21.5), 0.15, 300, 10000); fall(on(21.5), 3, 0.12); fall(on(23), 4.4, 0.12, 6400);
    for (const [b, v, note] of [[5, 0.4, 'Gb1'], [8.5, 0.55, 'Gb1'], [17, 0.5, 'Gb1'], [21.5, 0.5, 'Gb1'], [23, 0.55, 'Db1']] as const) t.add(on(b), 2.4, 0, v, boom(hz(midi(note)), 0.6));
  } },
  /** Chords that come before they are struck: their echo, played backwards. */
  back: { loud: -99, at: [1, 1], dry: true, play(t, r) { swell(['F4', 'Ab4', 'Db5'], on(3), 1.8, 0.22, t.ears, r); swell(['Bb3', 'Db4', 'F4', 'Bb4'], on(8.5), 1.5, 0.6, t.ears, r); swell(['C4', 'F4', 'A4'], on(14), 0.75, 0.3, t.ears, r); swell(['Db4', 'F4', 'Ab4'], on(21.5), 1.6, 0.5, t.ears, r); swell(['Db4', 'F4', 'Ab4', 'Db5'], on(23), 0.42, 0.2, t.ears, r); } },
};

/** What a chord leaves behind on the plate, played backwards: it grows out of nothing and ends where the chord begins. */
function swell(names: readonly string[], end: number, long: number, gain: number, to: Pair, r: Rnd): void {
  const n = Math.round(long * RATE), t = new Track(n), notes = names.map((m) => hz(midi(m))); notes.forEach((f, i) => { t.add(0, 0.5, (i % 2 ? 1 : -1) * 0.4, 0.3, keys(f, 0.3, 0.7)); t.add(0, 0.6, 0, 0.12, bell(r, f * 2, 0.7)); }); const w = eq(plate(t.ears, { seconds: 2.4, before: 0 }), ['above', 260, 0], ['below', 5200, 0]);
  for (const h of [0, 1] as const) for (let i = 0; i < n; i++) { const j = end - 1 - i; if (j >= 0) to[h][j] = to[h][j]! + w[h][i]! * gain * Math.min(1, i / 480, (n - i) / 4800); }
}

/** One voice, finished: played, treated, with its own share of plate, room, hall and echo, at its level. */
function render(name: string, seed: number): Pair {
  const v = VOICES[name]!, stops = v.dry ? [] : STOPS, t = new Track(N, stops), r = rng(seed); v.play(t, r); let x = t.ears; if (v.sound) x = v.sound(x); const /** (The plate hears everything 16 ms late.) */ cuts = stops.map((s) => s.until - 40), before = stops.map((s) => s.until - 810), out: Pair = [x[0].slice(), x[1].slice()], back = (w: Pair, k: number): void => { for (const h of [0, 1] as const) for (let i = 0; i < N; i++) out[h][i] = out[h][i]! + w[h][i]! * k; };
  if (v.echo) { const e = echo(x, 3 * STEP, 0.4, { cuts, dull: 2600 }); back(e, v.echo * 1.6); if (v.plate) back(eq(plate(e, { cuts: before }), ['above', 300, 0]), v.echo * v.plate); }
  if (v.plate) back(eq(plate(x, { seconds: 2.3, cuts: before }), ['above', 260, 0], ['bell', 420, -2, 0.8]), v.plate * 1.5); if (v.room) back(eq(plate(x, { seconds: 0.45, size: 0.42, dull: 7000, before: 0.004, cuts: before }), ['above', 240, 0]), v.room * 1.5);
  if (v.hall) back(hall(x, { cuts, thin: name === 'drums' ? 60 : 210 }), v.hall);
  let y = v.give ? give(out, v.give) : out; if (!v.dry) y = hush(slow(y)); if (v.loud > -90) { const [a, b] = v.at, part = y.map((c) => c.slice(on(a), on(b + 1))) as Pair, k = dB(v.loud - loudness(part, RATE).integrated); y = y.map((c) => c.map((q) => q * k)) as Pair; }
  if (v.course) { const g = new Float32Array(N / 64 + 1).map((_, i) => dB(v.course!(i * 64))); y = y.map((c) => c.map((q, i) => { const j = i >> 6, u = (i & 63) / 64; return q * (g[j]! * (1 - u) + g[j + 1]! * u); })) as Pair; } return y;
}

// ---- the master
/** What lies below `f` is the same in both ears: loudspeakers and rooms want it so. What tells the ears apart goes through the filter forwards and then backwards, so that nothing above it is shifted. */
function middle(x: Pair, f: number): Pair { const once = (c: Float32Array): Float32Array => eq([c, new Float32Array(1)], ['above', f, 0])[0].reverse(), side = once(once(x[0].map((l, i) => (l - x[1][i]!) / 2))); return [1, -1].map((h) => x[0].map((l, i) => (l + x[1][i]!) / 2 + h * side[i]!)) as Pair; }
/** Two to one, slowly, for all voices together: they lean on each other. Listens to what lies above the bass. */
function glue(x: Pair, over: number, ratio = 2): Pair {
  const k = eq(x, ['above', 110, 0]), up = 1 - Math.exp(-1 / (0.024 * RATE)), down = 1 - Math.exp(-1 / (0.19 * RATE)), top = 10 ** (over / 10); let c = 0; const g = new Float32Array(x[0].length); for (let i = 0; i < g.length; i++) { const p = (k[0][i]! ** 2 + k[1][i]! ** 2) / 2; c += (p - c) * (p > c ? up : down); g[i] = c > top ? (c / top) ** (-0.5 * (1 - 1 / ratio)) : 1; } return x.map((q) => q.map((v, i) => v * g[i]!)) as Pair;
}
const SINC = [1, 2, 3].map((p) => Float64Array.from({ length: 24 }, (_, i) => { const t = i - 11 - p / 4; return (Math.sin(Math.PI * t) / (Math.PI * t)) * (0.5 + 0.5 * Math.cos((Math.PI * t) / 12)); }));
/** Nothing above `top`, not even between two samples: it looks 1.6 ms ahead, gives way in a smooth curve and comes back within a tenth of a second. */
export function limit(x: Pair, top: number): { y: Pair; most: number } {
  const n = x[0].length, L = 76, need = new Float32Array(n + 1).fill(1), near = top * 0.62; for (const c of x) for (let i = 0; i < n; i++) { const a = Math.abs(c[i]!); let p = a; if (a > near || Math.abs(c[i + 1] ?? 0) > near) for (const f of SINC) { let s = 0; for (let q = 0; q < 24; q++) s += f[q]! * (c[i + q - 11] ?? 0); p = Math.max(p, Math.abs(s)); } if (p > top) { const g = top / p; if (g < need[i]!) need[i] = g; if (g < need[i + 1]!) need[i + 1] = g; } }
  const g = new Float32Array(n), line: number[] = []; let head = 0; for (let i = 0; i < n + L; i++) { if (i < n) { while (line.length > head && need[line.at(-1)!]! >= need[i]!) line.pop(); line.push(i); } if (i >= L) { while (line[head]! < i - L) head++; g[i - L] = need[line[head]!]!; } if (head > 4096) { line.splice(0, head); head = 0; } } // (the least of the next L samples)
  let v = 1, most = 1; for (let i = 0; i < n; i++) { v = Math.min(g[i]!, v + (1 - v) * 0.00028); g[i] = v; } let sum = L; const y: Pair = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { sum += g[i]! - (i >= L ? g[i - L]! : 1); const k = sum / L; if (k < most) most = k; y[0][i] = x[0][i]! * k; y[1][i] = x[1][i]! * k; } return { y, most: 20 * Math.log10(most) };
}
const TARGET = -14, CEILING = -1.9, /** How loud the second drop comes to the master. */ DROP = -12, /** The hand on the last fader, dB: a little more where it is widest. */ RIDE = course([8.4, 0], [8.5, 0.5], [10.25, 0.5], [11, 0], [21.4, 0], [21.5, 0.8], [24, 0.8], [25, 0]), level = (x: Pair): number => DROP - loudness(x.map((c) => c.slice(on(17), on(20))) as Pair, RATE).integrated;
function master(mix: Pair): Pair {
  let x = eq(middle(mix, 125), ['bell', 1000, -1, 0.7], ['bell', 3700, 2.4, 0.7], ['low', 60, 0.8]); x = x.map((c) => c.map((v, i) => v * dB(RIDE(i)))) as Pair; const e = level(x); x = x.map((c) => c.map((v) => v * dB(e))) as Pair; x = eq(tape(glue(x, -15), 0.9, 0.06), ['above', 20, 0]);
  let y = x, by = 0; for (let k = 0; k < 4; k++) { by += TARGET - loudness(y, RATE).integrated; const g = dB(by), q = limit(x.map((c) => c.map((v) => v * g)) as Pair, dB(CEILING)); y = q.y; if (k === 3) console.log(`master: ${by.toFixed(2)} dB up, the limiter takes ${q.most.toFixed(1)} dB at most`); } return y;
}

/** 24 bits. What is silent is written as silence. */
export async function wav(file: string, x: Pair): Promise<void> {
  const n = x[0].length, b = new Uint8Array(44 + n * 6), h = new DataView(b.buffer), w = (o: number, s: string): void => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); h.setUint32(4, 36 + n * 6, true); w(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, RATE, true); h.setUint32(28, RATE * 6, true); h.setUint16(32, 6, true); h.setUint16(34, 24, true); w(36, 'data'); h.setUint32(40, n * 6, true);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < 2; c++, o += 3) { const v = Math.max(-8388608, Math.min(8388607, Math.round(x[c]![i]! * 8388607))); b[o] = v & 255; b[o + 1] = (v >> 8) & 255; b[o + 2] = (v >> 16) & 255; } await Bun.write(file, b);
}

if (!Bun.isMainThread) self.onmessage = (e: MessageEvent<[string, number]>) => { const x = render(...e.data); postMessage(x, [x[0].buffer, x[1].buffer] as unknown as Bun.StructuredSerializeOptions); };
else if (import.meta.main) {
  const a = process.argv.slice(2), some = (flag: string): string[] | null => (a.includes(flag) ? a.splice(a.indexOf(flag), 2)[1]!.split(',') : null), only = some('--only'), again = some('--again'), keep = again ?? a.includes('--keep'), plain = a.includes('--plain'), [out = '.'] = a.filter((q) => !q.startsWith('--')), t0 = performance.now(), names = Object.keys(VOICES).filter((n) => !only || only.includes(n)), stems = new Map<string, Pair>(), raw = (n: string): string => join(out, 'raw', `${n}.f32`);
  mkdirSync(join(out, 'stems'), { recursive: true }); for (const n of names) if (again && !again.includes(n)) { const b = new Float32Array(await Bun.file(raw(n)).arrayBuffer()); stems.set(n, [b.slice(0, N), b.slice(N)]); }
  // three at a time
  const todo = names.filter((n) => !stems.has(n)); await Promise.all([0, 1, 2].map(async () => { const w = new Worker(import.meta.path); for (let n = todo.shift(); n; n = todo.shift()) { const name = n, x = await new Promise<Pair>((ok, no) => { w.onmessage = (e: MessageEvent<Pair>) => ok(e.data); w.onerror = (e) => no(new Error(`${name}: ${e.message}`)); w.postMessage([name, 4001 + Object.keys(VOICES).indexOf(name) * 97]); }); stems.set(name, x); if (keep) { const b = new Float32Array(2 * N); b.set(x[0]); b.set(x[1], N); await Bun.write(raw(name), b); } } w.terminate(); }));
  const mix: Pair = [new Float32Array(N), new Float32Array(N)]; for (const n of names) { const x = stems.get(n)!; for (const h of [0, 1] as const) for (let i = 0; i < N; i++) mix[h][i] = mix[h][i]! + x[h][i]!; if (!again || again.includes(n)) console.log(`${n.padEnd(7)} ${loudness(x, RATE).integrated.toFixed(1).padStart(6)} LUFS, peak ${truePeak(x).toFixed(1).padStart(6)}, octaves ${octaves(x, RATE).map((v) => v.toFixed(0).padStart(4)).join('')}`); }
  const y = plain ? mix : master(mix); await wav(join(out, 'trailer.wav'), torn(y)); const k = plain ? 1 : dB(level(mix)); for (const n of names) await wav(join(out, 'stems', `${n}.wav`), stems.get(n)!.map((c) => c.map((v) => v * k)) as Pair);
  const l = loudness(y, RATE), s = stereo(y); console.log(`mix     ${l.integrated.toFixed(2)} LUFS, range ${l.range.toFixed(1)}, short ${l.short.toFixed(1)}, true peak ${truePeak(y).toFixed(2)}, alike ${s.alike.toFixed(2)}, width ${s.width.toFixed(2)}, octaves ${octaves(y, RATE).map((v) => v.toFixed(1)).join(' ')}`);
  for (const p of PARTS) console.log(`  ${p.name.padEnd(26)} ${loudness(y.map((c) => c.slice(on(p.from), on(p.to + 1))) as Pair, RATE).integrated.toFixed(1)} LUFS`);
  if (!only) { const p = Bun.spawn(['ffmpeg', '-v', 'error', '-y', '-i', join(out, 'trailer.wav'), '-map_metadata', '-1', '-c:a', 'aac_at', '-b:a', '320k', '-movflags', '+faststart', join(out, 'trailer.m4a')], { stderr: 'inherit' }); if (await p.exited) throw new Error('could not write trailer.m4a');
    const when = (f: number): { frame: number; seconds: number; place: string } => ({ frame: f, seconds: +seconds(f).toFixed(4), place: place(f) }); await Bun.write(join(out, 'times.json'), JSON.stringify({ bpm: BPM, fps: FPS, bar: BAR, bars: Array.from({ length: BARS }, (_, i) => ({ bar: i + 1, part: PARTS.find((q) => i + 1 >= q.from && i + 1 <= q.to)!.name, chord: BARS_OF[i]!.filter((q, k, all) => q !== '-' && q !== all[k - 1]).map((q) => CHORDS[q]![0]).join(' '), ...when(at(i + 1)), beats: [1, 2, 3, 4].map((q) => +seconds(at(i + 1, q)).toFixed(4)) })), accents: ACCENTS.map((q) => ({ what: q.what, ...when(q.at) })) }, null, 1)); }
  console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
