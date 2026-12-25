/** Browser bundling shared by the dev server, the production build and the test tools. `files`: the marks of the files, see src/shared/files.ts. */
export async function bundle(entry: string, o: { debug?: boolean; minify?: boolean; files?: Record<string, string> } = {}): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  try {
    const r = await Bun.build({
      entrypoints: [entry], target: 'browser', format: 'esm', minify: o.minify ?? false, sourcemap: 'none',
      loader: { '.wgsl': 'text' }, conditions: o.debug ? ['development'] : ['production'],
      define: { 'process.env.NODE_ENV': o.debug ? '"development"' : '"production"' },
      plugins: o.files ? [{ name: 'files', setup: (b) => { b.onLoad({ filter: /[\\/]src[\\/]shared[\\/]files\.ts$/ }, () => ({ contents: `export const FILES = ${JSON.stringify(o.files)};`, loader: 'js' })); } }] : [],
    });
    if (!r.success) return { ok: false, error: r.logs.map(String).join('\n') };
    return { ok: true, code: await r.outputs[0]!.text() };
  } catch (e) {
    const logs = (e as { errors?: unknown[] }).errors;
    return { ok: false, error: logs?.length ? logs.map(String).join('\n') : String(e) };
  }
}
