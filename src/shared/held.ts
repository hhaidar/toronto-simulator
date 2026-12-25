/** Book and map as they lie in two hands: known to the tool that shapes the hands (tools/people/grips.ts) and to what draws them (app/spare.ts). Metres. */
export interface SheetSize {
  wide: number; high: number; thick: number; /** from the origin of the model to the middle of its thickness */ up: number; /** 0 lies flat, pi/2 stands upright */ steep: number;
  /** its middle, seen from the point half way between the palms: up along the sheet, and out of it towards the reader */ low: number; lift: number; /** how much further up than the recording has it */ rise: number;
}
export const BOOK: SheetSize = { wide: 0.268, high: 0.204, thick: 0.0075, up: 0.0025, steep: 0.86, low: 0.035, lift: 0, rise: 0.015 };
export const SHEET_MAP: SheetSize = { wide: 0.42, high: 0.29, thick: 0.0165, up: 0, steep: 1.12, low: 0.02, lift: 0.006, rise: 0 };
