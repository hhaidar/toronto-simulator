/** Development aid: print WGSL compiler messages with the offending source lines, and GPU validation errors once each. */
export function traceGpuErrors(wgpu: GPUDevice): void {
  const make = wgpu.createShaderModule.bind(wgpu);
  wgpu.createShaderModule = (d: GPUShaderModuleDescriptor) => {
    const m = make(d);
    void m.getCompilationInfo().then((info) => {
      const lines = d.code.split('\n');
      for (const x of info.messages.filter((q) => q.type === 'error').slice(0, 6)) {
        const at = lines.slice(Math.max(0, x.lineNum - 2), x.lineNum + 1).map((l, i) => `   ${x.lineNum - 1 + i}| ${l.slice(0, 260)}`).join('\n');
        console.error(`WGSL ${d.label ?? ''} ${x.lineNum}:${x.linePos} ${x.message}\n${at}`);
      }
    });
    return m;
  };
  const seen = new Set<string>();
  wgpu.addEventListener('uncapturederror', (e) => {
    const t = (e as GPUUncapturedErrorEvent).error.message, k = t.slice(0, 160);
    if (seen.has(k) || seen.size > 24) return;
    seen.add(k); console.error(`GPU ${t.slice(0, 900)}`);
  });
}
