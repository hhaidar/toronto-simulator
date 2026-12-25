// bun tools/render/reach.ts: checks src/world/reach.ts with every 23rd street lamp of the map against walking along the ray step by step, and says how long the table takes
import { reachOf, around, REACH_DIRS, REACH_ONE } from '../../src/world/reach.ts';
const D = `${import.meta.dir}/../../public/data/`, st = (await Bun.file(`${D}streets.json`).json()) as { lamps: number[][] }, B = ((await Bun.file(`${D}buildings.json`).json()) as { buildings: { outer: number[]; y0: number; y1: number }[] }).buildings;
const lamps = new Float32Array(st.lamps.length * 12); st.lamps.forEach(([x, z], i) => lamps.set([x!, 8.6, z!, 32], i * 12));
const t = performance.now(), R = await reachOf(lamps, st.lamps.length, B), took = performance.now() - t; let shut = 0; for (const v of R) if (v > 0) shut++;
console.log(`${st.lamps.length} lamps, ${B.length} buildings: ${took.toFixed(0)} ms; ${((shut / R.length) * 100).toFixed(0)} % of the directions end at a wall`);
const inside = (o: number[], x: number, z: number): boolean => { let c = false; for (let i = 0, k = o.length - 2; i < o.length; k = i, i += 2) if (o[i + 1]! > z !== o[k + 1]! > z && x < o[i]! + ((z - o[i + 1]!) / (o[k + 1]! - o[i + 1]!)) * (o[k]! - o[i]!)) c = !c; return c; };
const boxed = B.filter((b) => b.y0 <= 2.5 && b.y1 >= 8.6).map((b) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < b.outer.length; i += 2) { x0 = Math.min(x0, b.outer[i]!); x1 = Math.max(x1, b.outer[i]!); z0 = Math.min(z0, b.outer[i + 1]!); z1 = Math.max(z1, b.outer[i + 1]!); } return { outer: b.outer, x0, x1, z0, z1 }; });
let dark = 0, leak = 0, n = 0, worst = '';
for (let q = 0; q < st.lamps.length; q += 23) {
  const [x, z] = st.lamps[q]! as [number, number], near = boxed.filter((b) => b.x0 < x + 33 && b.x1 > x - 33 && b.z0 < z + 33 && b.z1 > z - 33 && !inside(b.outer, x, z));
  for (let a = 0.03; a < 6.28; a += 0.21) {
    const walk = (w: number): number => { if (near.length) for (let s = 0.1; s < 32; s += 0.1) if (near.some((b) => inside(b.outer, x + Math.cos(w) * s, z + Math.sin(w) * s))) return s; return Infinity; }, hit = walk(a);
    const ux = Math.cos(a), uz = Math.sin(a), t = around(ux, uz) * 16, i = Math.floor(t) % REACH_DIRS, v = R[q * REACH_DIRS + i]! * (1 - (t % 1)) + R[q * REACH_DIRS + ((i + 1) % REACH_DIRS)]! * (t % 1), got = v > 0 ? REACH_ONE / v / (Math.abs(ux) + Math.abs(uz)) : Infinity; n++;
    if (got < Math.min(hit, 32) - 0.6 && got < Math.min(walk(a - 0.1), walk(a + 0.1), 32) - 0.6) { dark++; worst = `lamp ${q} at ${x}, ${z}, direction ${a.toFixed(2)}: ${got.toFixed(1)} instead of ${hit.toFixed(1)} m`; } else if (got > hit + 3) leak++;
  }
}
console.log(`${n} rays checked: ${dark} end too early, away from any corner (${((dark / n) * 100).toFixed(2)} %) ${worst}; ${leak} reach more than 3 m too far (${((leak / n) * 100).toFixed(1)} %)`);
if (dark / n > 0.01) { console.log('WRONG'); process.exit(1); } console.log('nothing wrong');
