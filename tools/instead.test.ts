import { expect, test } from 'bun:test';
import { trouble } from '../src/ui/start.ts';

const chrome = (on: string) => `Mozilla/5.0 (${on}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36`;
const LINUX = chrome('X11; Linux x86_64'), FIREFOX = 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0';

test('Chrome on Linux with working graphics but no WebGPU adapter is told what to switch on, not that its graphics are off', () => {
  expect(trouble(LINUX, true, true, false)).toBe('linux');
  expect(trouble(`${LINUX} Edg/159.0.0.0`, true, true, false)).toBe('linux');
});

test('before Chrome 146 the switch is not there, so an update is what helps', () => {
  for (const [version, says] of [[142, 'apart'], [145, 'apart'], [146, 'linux'], [159, 'linux'], [1000, 'linux']] as const) expect(trouble(LINUX.replace('Chrome/159', `Chrome/${version}`), true, true, false)).toBe(says);
});

test('graphics are only called switched off when WebGL gets no chip either', () => {
  for (const agent of [LINUX, FIREFOX, chrome('Windows NT 10.0; Win64; x64'), chrome('Macintosh; Intel Mac OS X 10_15_7')]) expect(trouble(agent, true, false, false)).toBe('off');
});

test('a phone, a tablet or a Chromebook has no setting for its graphics, so it is not sent there', () => {
  for (const [agent, finger] of [[chrome('Linux; Android 16; K'), true], [LINUX, true], [chrome('X11; CrOS x86_64 14541.0.0'), false]] as const) expect(trouble(agent, true, false, finger)).toBe('apart');
});

test('nobody else is sent to a switch that is not there or does not help', () => {
  for (const agent of [FIREFOX, chrome('Windows NT 10.0; Win64; x64'), chrome('Macintosh; Intel Mac OS X 10_15_7'), chrome('X11; CrOS x86_64 14541.0.0')]) expect(trouble(agent, true, true, false)).toBe('apart');
  expect(trouble(chrome('Linux; Android 16; K'), true, true, true)).toBe('apart');
  expect(trouble(LINUX, true, true, true)).toBe('apart'); // an Android tablet that asks for the pages of a computer
});

test('a browser without WebGPU is told which ones have it, whatever its graphics do', () => {
  for (const webgl of [true, false]) expect(trouble(FIREFOX, false, webgl, false)).toBe('old');
});
