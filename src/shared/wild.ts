/** The wild plants of the Don Valley sheet: how tools/valley/woods.ts writes them down and src/world/woods.ts reads them. */
export const WOODS_V = 0x57440002;
/** Metres along one square of the file: a plant's place in it is one byte each way, half a metre at most off. */
export const CELL = 128;
export const PLANT = { broad: 0, willow: 1, conifer: 2, poplar: 3, shrub: 4, /** leaves down to the ground */ young: 5, sumac: 6, /** a tuft of tall grass or reeds */ grass: 7 } as const;
/** The map of the crowns: metres along a spot, height of the number 0 and metres per number. 0 = nothing grows there. */
export const CANOPY = { texel: 4, low: -62, step: 0.36 } as const;
