/** The first line of every worker. The page hears that the file is here (`hire` in room.ts), and whatever goes wrong later, also between two steps, reaches its `onerror`: otherwise it would wait for an answer that never comes. */
export const AWAKE = 'awake';
if (!('document' in globalThis) && 'WorkerGlobalScope' in globalThis) {
  const me = globalThis as unknown as { postMessage(m: string): void; reportError(e: unknown): void }; me.postMessage(AWAKE);
  addEventListener('unhandledrejection', (e) => me.reportError((e as PromiseRejectionEvent).reason));
}
