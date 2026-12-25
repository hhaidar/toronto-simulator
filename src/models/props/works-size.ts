/** Sizes of the machines and tools on construction sites in metres, for those who move them without needing the models (works.ts). */
/** The excavator: height of the turning house, the foot of the boom before its axis and above the ground, and how long boom, stick and bucket are. */
export const DIGGER = { pivot: 0.55, foot: [1.02, 0.98] as const, boom: 1.95, stick: 1.15, bucket: 0.52 } as const;
/** The two rams that move its arm, each from pin to pin (forward, up): from the foot of the boom to the underside of the boom, and from the back of the boom to the upper end of the stick. The first pin of the first is measured from the axis of the house, the others from where boom and stick turn. */
export const RAMS = { lift: [1.16, 0.58, 0.76, 0.22], pull: [0.84, 0.58, 0, 0.27], barrel: 0.72, rod: 0.5, big: 1.2 } as const;
/** The shovel from the grip at its upper end (the origin) to the tip, and the breaker from the tip of the chisel (the origin) to its handles. */ export const SHOVEL = 1.42, BREAKER = 1.12;
