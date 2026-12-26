/** Browser bundling shared by the dev server, the production build and the test tools. `files`: the marks of the files, see src/shared/files.ts. */
/** A shader without what only people read. Marks in capitals, which the program fills in (`//LAWN`), stay; so do line ends and indents, by which some functions are cut out of their file. */
export function bareShader(src: string): string {
  let out = '', i = 0; const mark = /^(\/\/[A-Z]+(?=\s*(\n|$))|\/\*[A-Z]+\*\/)/;
  while (i < src.length) {
    if (src[i] !== '/' || (src[i + 1] !== '/' && src[i + 1] !== '*')) { out += src[i++]; continue; }
    const m = mark.exec(src.slice(i, i + 40)); if (m) { out += m[0]; i += m[0].length; continue; }
    if (src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    let deep = 0; do { if (src.startsWith('/*', i)) { deep++; i += 2; } else if (src.startsWith('*/', i)) { deep--; i += 2; } else i++; } while (deep && i < src.length); out += ' ';
  }
  return out.split('\n').map((l) => l.trimEnd()).filter(Boolean).join('\n') + '\n';
}

export async function bundle(entry: string, o: { debug?: boolean; minify?: boolean; files?: Record<string, string> } = {}): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  try {
    const r = await Bun.build({
      entrypoints: [entry], target: 'browser', format: 'esm', minify: o.minify ?? false, sourcemap: 'none',
      loader: { '.wgsl': 'text' }, conditions: o.debug ? ['development'] : ['production'],
      define: { 'process.env.NODE_ENV': o.debug ? '"development"' : '"production"' },
      plugins: [...(o.minify ? [{ name: 'shaders', setup: (b: Bun.PluginBuilder) => { b.onLoad({ filter: /\.wgsl$/ }, async ({ path }) => ({ contents: `export default ${JSON.stringify(bareShader(await Bun.file(path).text()))};`, loader: 'js' })); /* the engine's shaders for the older graphics interface, of which the city has no use: 270 KB */ b.onLoad({ filter: /[\\/]shader-lib[\\/]glsl[\\/]chunks[\\/].*\.js$/ }, async ({ path }) => { const contents = await Bun.file(path).text(); return { contents: /export\s*\{\s*\w+ as default\s*\};?\s*$/.test(contents) && !/^import/m.test(contents) ? 'export default "";' : contents, loader: 'js' }; }); } }] : []), ...(o.files ? [{ name: 'files', setup: (b: Bun.PluginBuilder) => { b.onLoad({ filter: /[\\/]src[\\/]shared[\\/]files\.ts$/ }, () => ({ contents: `export const FILES = ${JSON.stringify(o.files)};`, loader: 'js' as const })); } }] : [])],
    });
    if (!r.success) return { ok: false, error: r.logs.map(String).join('\n') };
    return { ok: true, code: await r.outputs[0]!.text() };
  } catch (e) {
    const logs = (e as { errors?: unknown[] }).errors;
    return { ok: false, error: logs?.length ? logs.map(String).join('\n') : String(e) };
  }
}
