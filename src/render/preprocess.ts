/**
 * The engine sends every shader source through a preprocessor. It takes the directives out one after the other, and for each it puts the whole source together anew:
 * with some thirty of them in each of 181 sources, the longest of 280 kilobytes, that makes half a gigabyte of text that nobody needs. This one goes through the source once and cuts out what stays.
 * It knows what our sources use and leaves everything else, mistakes included, to the engine's own.
 */
import { Preprocessor as Untyped } from 'playcanvas/build/playcanvas/src/core/preprocessor.js';

type Words = Map<string, string>;
interface Own { _preprocess(source: string, defines: Words | undefined, inject: Words, includes: Words | undefined, strip?: boolean): string | null; evaluate(expression: string, defines: Words): { result: boolean; error: boolean }; stripComments(source: string): string }
/** A branch: whether it stays, whether one before it did, and how much there was when it began. */
interface Branch { keep: boolean; any: boolean; from: number }

/** The source without its directives, or nothing when there is something in it that this one does not know. */
export function inOneGo(own: Own, source: string, defines: Words, inject: Words, includes: Words | undefined): string | undefined {
  const KEY = /[ \t]*#(ifn?def|if|endif|else|elif|define|undef|extension|include)/g, out: string[] = [], open: Branch[] = [], kept = () => open.every((b) => b.keep); let text = source, at = 0;
  for (let m = KEY.exec(text); m; m = KEY.exec(text)) {
    const word = m[1]!, start = m.index, after = KEY.lastIndex, hash = after - word.length - 1, nl = text.indexOf('\n', after), end = nl < 0 ? text.length : nl, rest = text.slice(after, end), next = nl < 0 ? end : nl + 1; if (rest.includes('\r')) return;
    if (word === 'define' || word === 'undef') {
      if (!/^[ \t]+[^ \t]/.test(rest)) return; if (!kept()) continue;
      const what = rest.replace(/^[ \t]+/, ''), id = word === 'define' ? /\{?[\w-]+\}?/.exec(what)?.[0] : what.trim(); if (!id) return;
      if (word === 'undef') defines.delete(id); else (id.startsWith('{') && id.endsWith('}') ? inject : defines).set(id, what.substring(id.length).trim() || 'true');
      out.push(text.slice(at, hash)); KEY.lastIndex = at = next;
    } else if (word === 'if' || word === 'ifdef' || word === 'ifndef') {
      const what = rest.replace(/^[ \t]*/, ''); if (!what || nl < 0 || /[+-]/.test(what)) return; const { result, error } = own.evaluate(what, defines), keep = result !== (word === 'ifndef'); if (error) return;
      out.push(text.slice(at, start)); open.push({ keep, any: keep, from: out.length }); KEY.lastIndex = at = next;
    } else if (word === 'endif' || word === 'else' || word === 'elif') {
      const b = open.pop(); if (!b || (rest && !/^[ \t]/.test(rest))) return; if (b.keep) out.push(text.slice(at, start)); else out.length = b.from; KEY.lastIndex = at = next; if (word === 'endif') continue;
      let keep = false; if (!b.any) { if (word === 'else') keep = !b.keep; else { if (!rest || /[+-]/.test(rest)) return; const e = own.evaluate(rest.replace(/^[ \t]+/, ''), defines); if (e.error) return; keep = e.result; } } open.push({ keep, any: b.any || keep, from: out.length });
    } else if (word === 'include') {
      const w = /^[ \t]+"([\w-]+)"/.exec(rest), more = w && includes?.get(w[1]!); if (!w) return; if (!kept()) continue; if (more === undefined || more === null) return;
      out.push(text.slice(at, hash)); text = own.stripComments(more) + text.slice(after + w[0].length); KEY.lastIndex = at = 0;
    } else return;
  }
  if (open.length) return; out.push(text.slice(at)); return out.join('');
}

/** From now on the engine takes the short way where there is one. */
export function preprocessOnce(): void {
  const own = Untyped as Own, before = own._preprocess;
  own._preprocess = function (source, defines, inject, includes, strip) {
    if (strip) { const d: Words = new Map(defines), i: Words = new Map(inject), quick = inOneGo(own, source, d, i, includes); if (quick !== undefined) { for (const [to, from] of [[defines, d], [inject, i]] as const) if (to) { to.clear(); for (const [k, v] of from) to.set(k, v); } return quick; } }
    return before.call(own, source, defines, inject, includes, strip);
  };
}
