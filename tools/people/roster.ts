import type { Figure } from './figure.ts';
import type { Grade } from './grade.ts';
import type { even } from './heal.ts';

/** Who is in the crowd. `scale` varies body height; `look` words end up in the tags. */
export interface Person { id: string; avatar: string; /** whose head they have, see graft.ts */ head?: string; /** triangles left free in the three meshes, for what is put on later */ spare?: [number, number, number]; scale: number; tags: string[]; /** repair: patches [sheet, x, y, w, h, dx, dy] copy clean cloth over printed words, 2048 px sheets */ patch?: [string, number, number, number, number, number, number][]; /** face to wash: sheet, [x, y, w, h, strength, stains] */ wash?: [string, Parameters<typeof even> extends [unknown, ...infer R] ? R : never]; grade?: Grade; /** boxes [x0, y0, z0, x1, y1, z1] in the unscaled bind pose whose triangles are left out (loose strap ends) */ drop?: [number, number, number, number, number, number][]; /** boxes like these: whatever hangs on somebody and lies wholly inside is left out from the start, see `shed` */ shed?: [number, number, number, number, number, number][]; /** the hair of `head` is pinned up: loose strands go, and hairpins in these boxes, see graft.ts */ pinned?: [number, number, number, number, number, number][]; /** same clothes and face as somebody above, another figure */ like?: string; figure?: Figure; /** moves like that one: the same skeleton at the same scale, and a figure that moves the joints as far. Together with `like` nothing is built at all, the page bends the original */ moves?: string }

/** Everyday figures that fit the movements of f16, whose arms hang a little further out and whose legs stand a little wider: full bust and hips and a clear waist; the same with more of everything; and large all over. */
const JOINTS = { apart: 0.014, spread: 0.12 }, curvy: Figure = { hips: [0.01, 0.034, 0.04], belly: [0.006, 0.01, 0.008], waist: [-0.002, -0.008, 0], chest: [0.006, 0.006, 0.01], shoulders: [0.002, 0.006, 0.004], bust: 0.026, thigh: [0.016, 0.027, 0.025, 0.006], calf: [0.003, 0.007, 0.008, 0.004], arm: [1.06, 1.03], ...JOINTS };
const fuller: Figure = { hips: [0.016, 0.046, 0.05], belly: [0.016, 0.02, 0.012], waist: [0.006, 0.002, 0.004], chest: [0.012, 0.01, 0.014], shoulders: [0.004, 0.006, 0.008], neck: [0.002, 0.003, 0.003], jaw: [0.001, 0.003, 0.001], bust: 0.032, thigh: [0.022, 0.034, 0.03, 0.007], calf: [0.005, 0.01, 0.012, 0.006], arm: [1.14, 1.08], ...JOINTS };
const full: Figure = { ...fuller, hips: [0.014, 0.034, 0.042], thigh: [0.02, 0.027, 0.026, 0.007] };
const plus: Figure = { hips: [0.03, 0.054, 0.052], belly: [0.062, 0.05, 0.028], waist: [0.05, 0.042, 0.026], chest: [0.03, 0.026, 0.026], shoulders: [0.01, 0.006, 0.016], neck: [0.009, 0.01, 0.01], jaw: [0.005, 0.009, 0.004], bust: 0.02, thigh: [0.026, 0.036, 0.03, 0.008], calf: [0.006, 0.013, 0.014, 0.008], arm: [1.26, 1.16], ...JOINTS };
/** For men: slim; and, for the movements of m16, with a belly. */
const lean: Figure = { hips: [-0.006, -0.008, -0.008], belly: [-0.012, -0.014, -0.006], chest: [-0.008, -0.01, -0.006], neck: [-0.003, -0.003, -0.003], jaw: [0, -0.004, 0], thigh: [-0.006, -0.008, -0.006, -0.003], arm: [0.9, 0.92] };
const heavy: Figure = { hips: [0.03, 0.03, 0.03], belly: [0.095, 0.046, 0.022], chest: [0.042, 0.03, 0.026], shoulders: [0.012, 0.018, 0.016], neck: [0.013, 0.012, 0.012], jaw: [0.007, 0.01, 0.005], thigh: [0.02, 0.026, 0.02, 0.006], calf: [0.005, 0.01, 0.011, 0.007], arm: [1.22, 1.14], apart: 0.014, spread: 0.13, back: 0.03 };
/** Round all over, with a belly like a barrel; no taller for it. */
const round: Figure = { ...heavy, hips: [0.098, 0.066, 0.05], belly: [0.172, 0.112, 0.052], chest: [0.112, 0.066, 0.046], shoulders: [0.022, 0.018, 0.024], neck: [0.034, 0.026, 0.024], jaw: [0.02, 0.03, 0.013], cheek: [0.008, 0.026, 0.007], thigh: [0.036, 0.044, 0.034, 0.011], calf: [0.008, 0.015, 0.016, 0.01], arm: [1.38, 1.26] };
/** Everything two sizes too large, as one wears it at twenty: wide legs down to the hem, a loose top; only the cloth is wider, no joint moves. The second for whoever shows bare arms. */
const baggy: Figure = { hips: [0.014, 0.016, 0.016], belly: [0.028, 0.026, 0.024], chest: [0.014, 0.014, 0.016], shoulders: [0.003, 0, 0.006], thigh: [0.016, 0.02, 0.018, 0.002], calf: [0.02, 0.022, 0.026, 0.008], hem: 0.95, arm: [1.16, 1.2] }, loose: Figure = { ...baggy, belly: [0.018, 0.018, 0.016], arm: [1, 1] };

export const ROSTER: Person[] = [
  { id: 'f01', avatar: 'Business_Female_01', scale: 0.955, tags: ['female', 'adult', 'business'], grade: { skin: 1.7 } },
  { id: 'f02', avatar: 'Business_Female_02', scale: 0.94, tags: ['female', 'adult', 'business', 'glasses'] },
  { id: 'f03', avatar: 'Business_Female_04', scale: 0.965, tags: ['female', 'adult', 'business', 'tresses'] },
  { id: 'f04', avatar: 'Female_Adult_03', scale: 0.95, tags: ['female', 'adult', 'casual', 'summer', 'tresses'], grade: { recolor: [{ hue: [265, 320], sat: 0.62, val: 0.8 }] } },
  { id: 'f05', avatar: 'Female_Adult_04', scale: 0.975, tags: ['female', 'adult', 'casual', 'jacket', 'winter'] },
  { id: 'f06', avatar: 'Female_Adult_05', scale: 0.93, tags: ['female', 'adult', 'casual'], patch: [['f005_body', 238, 1289, 23, 24, -26, 3]] },
  { id: 'f07', avatar: 'Female_Adult_06', scale: 0.935, tags: ['female', 'adult', 'casual', 'hijab', 'winter'] },
  { id: 'f08', avatar: 'Female_Adult_11', scale: 0.96, tags: ['female', 'adult', 'casual', 'tresses', 'skirt'] },
  { id: 'f09', avatar: 'Female_Adult_12', scale: 0.92, tags: ['female', 'adult', 'casual', 'sport', 'hoodie'] },
  { id: 'f10', avatar: 'Female_Adult_14', scale: 0.945, tags: ['female', 'adult', 'casual'] },
  { id: 'f11', avatar: 'Female_Party_02', scale: 0.96, moves: 'f08', tags: ['female', 'adult', 'casual', 'party', 'tresses', 'skirt', 'summer'], grade: { skin: 1.6 }, drop: [[-0.3, 1.005, -0.13, -0.11, 1.045, -0.055]] },
  { id: 'm01', avatar: 'Business_Male_02', scale: 0.97, tags: ['male', 'adult', 'business', 'eastasian'] },
  { id: 'm02', avatar: 'Business_Male_03', scale: 0.985, tags: ['male', 'adult', 'business'] },
  { id: 'm03', avatar: 'Business_Male_05', scale: 0.955, tags: ['male', 'adult', 'business', 'black'] },
  { id: 'm04', avatar: 'Delivery_Male_01', scale: 0.98, tags: ['male', 'adult', 'casual', 'beanie'], wash: ['m112_head', [640, 350, 760, 440, 0.9, [[972, 425, 175, 72], [1305, 590, 62, 140]]]] },
  { id: 'm05', avatar: 'Male_Adult_03', scale: 0.965, tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter'] },
  { id: 'm06', avatar: 'Male_Adult_04', scale: 0.99, tags: ['male', 'adult', 'casual', 'black'] },
  { id: 'm07', avatar: 'Male_Adult_07', scale: 0.95, tags: ['male', 'adult', 'casual'] },
  { id: 'm08', avatar: 'Male_Adult_10', scale: 0.985, moves: 'm02', tags: ['male', 'adult', 'casual', 'sport', 'eastasian'], grade: { skin: 1.7 } },
  { id: 'm09', avatar: 'Male_Adult_12', scale: 0.94, tags: ['male', 'adult', 'casual', 'black'] },
  { id: 'm10', avatar: 'Male_Adult_17', scale: 0.96, tags: ['male', 'adult', 'casual', 'jacket', 'winter', 'cap', 'southasian'], patch: [['m022_body', 1062, 1012, 92, 54, 0, 62]] },
  { id: 'm11', avatar: 'Male_Adult_18', scale: 0.975, tags: ['male', 'adult', 'casual', 'hoodie', 'winter', 'black'] },
  { id: 'c01', avatar: 'Female_Child_01', scale: 1, tags: ['female', 'child', 'casual'], patch: [['cf001_body', 1166, 1450, 84, 60, 0, -66], ['cf001_body', 1765, 1319, 31, 31, 34, 1]], grade: { recolor: [{ hue: [280, 335], shift: 28, sat: 0.6, val: 0.86 }] } },
  { id: 'c02', avatar: 'Male_Child_01', scale: 1, tags: ['male', 'child', 'casual'] },
  // people at work stand where they are put (`staff` has weight 0 on the street); ordinary passers-by come last, a draw that runs over ends on them
  { id: 'f12', avatar: 'Chef_Female_01', scale: 0.96, moves: 'f08', tags: ['female', 'adult', 'staff', 'chef'] },
  { id: 'f13', avatar: 'Medical_Female_01', scale: 0.935, moves: 'f07', tags: ['female', 'adult', 'staff', 'medical'] },
  { id: 'm12', avatar: 'Medical_Male_01', scale: 0.98, moves: 'm04', tags: ['male', 'adult', 'staff', 'medical'] },
  { id: 'm13', avatar: 'Security_Male_01', scale: 1, tags: ['male', 'adult', 'staff', 'security', 'cap'] },
  { id: 'f14', avatar: 'Female_Party_01', scale: 0.955, moves: 'f01', tags: ['female', 'adult', 'casual', 'party', 'summer', 'shorts'] },
  { id: 'm14', avatar: 'Construction_Male_08', scale: 0.975, moves: 'm11', tags: ['male', 'adult', 'casual', 'worker', 'black'] },
  { id: 'm15', avatar: 'Male_Adult_15', scale: 0.955, moves: 'm03', tags: ['male', 'adult', 'casual', 'southasian'] },
  { id: 'f15', avatar: 'Female_Adult_09', scale: 0.925, tags: ['female', 'adult', 'older', 'casual'] },
  // other figures (figure.ts) of people above, whose picture they share; `rare` ones are seldom drawn
  { id: 'm16', like: 'm04', avatar: 'Delivery_Male_01', scale: 0.98, tags: ['male', 'adult', 'casual', 'beanie', 'heavy', 'rare'], figure: { hips: [0.035, 0.035, 0.035], belly: [0.115, 0.055, 0.025], chest: [0.05, 0.035, 0.03], shoulders: [0.015, 0.018, 0.02], neck: [0.016, 0.014, 0.014], jaw: [0.008, 0.012, 0.006], thigh: [0.022, 0.03, 0.022, 0.006], calf: [0.006, 0.012, 0.012, 0.008], arm: [1.28, 1.18], apart: 0.014, spread: 0.13, back: 0.03 } },
  { id: 'm17', like: 'm09', avatar: 'Male_Adult_12', scale: 0.94, tags: ['male', 'adult', 'casual', 'tall', 'slim', 'rare', 'black'], figure: { size: 1.05, legs: 1.12, trunk: 1.07, arms: 1.08, hips: [-0.008, -0.012, -0.012], belly: [-0.016, -0.02, -0.01], chest: [-0.014, -0.014, -0.01], shoulders: [-0.006, -0.01, -0.006], neck: [-0.004, -0.004, -0.004], jaw: [0, -0.005, 0], thigh: [-0.01, -0.012, -0.01, -0.004], calf: [-0.004, -0.006, -0.008, -0.004], arm: [0.85, 0.88] } },
  { id: 'm18', like: 'm05', avatar: 'Male_Adult_03', scale: 0.965, tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter', 'short', 'heavy', 'rare'], figure: { legs: 0.89, trunk: 0.95, arms: 0.93, hips: [0.03, 0.03, 0.025], belly: [0.08, 0.04, 0.018], chest: [0.035, 0.025, 0.02], shoulders: [0.01, 0.008, 0.012], neck: [0.012, 0.012, 0.01], jaw: [0.006, 0.01, 0.004], thigh: [0.015, 0.02, 0.015, 0.004], calf: [0.004, 0.008, 0.008, 0.005], arm: [1.16, 1.1], apart: 0.008, spread: 0.09, back: 0.02 } },
  { id: 'f17', like: 'f15', avatar: 'Female_Adult_09', scale: 0.925, tags: ['female', 'adult', 'older', 'casual', 'short', 'heavy', 'rare'], figure: { legs: 0.93, trunk: 0.97, arms: 0.96, hips: [0.04, 0.05, 0.045], belly: [0.075, 0.055, 0.03], chest: [0.04, 0.035, 0.03], shoulders: [0.012, 0.012, 0.018], neck: [0.012, 0.012, 0.012], jaw: [0.006, 0.011, 0.005], thigh: [0.024, 0.032, 0.024, 0.008], calf: [0.006, 0.013, 0.014, 0.008], arm: [1.32, 1.2], apart: 0.014, spread: 0.15, back: 0.02 } },
  { id: 'f16', like: 'f10', avatar: 'Female_Adult_14', scale: 0.945, tags: ['female', 'adult', 'casual', 'winter', 'curvy', 'rare'], figure: { hips: [0.02, 0.05, 0.05], belly: [0.03, 0.028, 0.014], chest: [0.02, 0.014, 0.016], shoulders: [0.006, 0.006, 0.01], neck: [0.004, 0.005, 0.005], jaw: [0.002, 0.005, 0.002], thigh: [0.024, 0.038, 0.03, 0.008], calf: [0.006, 0.012, 0.014, 0.008], arm: [1.2, 1.12], apart: 0.014, spread: 0.12 } },
  { id: 'f18', like: 'f01', avatar: 'Business_Female_01', scale: 0.955, tags: ['female', 'adult', 'business', 'tall', 'slim', 'rare'], figure: { size: 1.01, legs: 1.13, trunk: 1.07, arms: 1.1, hips: [-0.004, -0.004, -0.004], belly: [-0.006, -0.006, -0.004], chest: [-0.004, -0.004, -0.002], thigh: [-0.004, -0.004, -0.004, 0], arm: [0.94, 0.95] } },
  // everybody below moves like somebody above and brings only a body and a picture
  { id: 'w01', avatar: 'Business_Female_03', scale: 0.945, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'business', 'skirt', 'curvy'] },
  { id: 'w04', avatar: 'Female_Adult_07', scale: 0.945, moves: 'f10', tags: ['female', 'adult', 'casual', 'jacket', 'winter', 'smart'] },
  { id: 'w07', avatar: 'Female_Adult_13', scale: 0.96, moves: 'f08', tags: ['female', 'adult', 'casual', 'summer', 'smart'] },
  { id: 'w08', avatar: 'Female_Adult_15', scale: 0.945, moves: 'f16', figure: full, tags: ['female', 'adult', 'casual', 'skirt', 'curvy', 'tresses', 'smart'] },
  { id: 'w10', avatar: 'Sports_Female_02', scale: 0.945, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'summer', 'sport', 'curvy', 'tresses'] },
  { id: 'g01', avatar: 'Business_Male_01', scale: 0.975, moves: 'm11', tags: ['male', 'adult', 'business'] },
  { id: 'g06', avatar: 'Male_Adult_02', scale: 0.99, moves: 'm06', tags: ['male', 'adult', 'casual'] },
  { id: 'g07', avatar: 'Male_Adult_05', scale: 0.97, moves: 'm01', tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter'] },
  { id: 'g17', avatar: 'Sports_Male_04', scale: 0.97, moves: 'm01', tags: ['male', 'adult', 'casual', 'summer', 'sport', 'shorts'] },
  { id: 'g18', avatar: 'Wood_Male_01', scale: 0.975, moves: 'm11', tags: ['male', 'adult', 'casual', 'cap', 'southasian'] },
  // people of about twenty
  { id: 'y1', avatar: 'Male_Adult_16', scale: 0.99, moves: 'm06', figure: loose, tags: ['male', 'adult', 'casual', 'summer', 'young'] },
  { id: 'y2', avatar: 'Male_Adult_09', scale: 0.96, moves: 'm10', figure: loose, tags: ['male', 'adult', 'casual', 'eastasian', 'young'] },
  { id: 'y3', avatar: 'Male_Adult_06', scale: 0.95, moves: 'm07', figure: baggy, tags: ['male', 'adult', 'casual', 'young'] },
  { id: 'y4', avatar: 'Female_Adult_08', scale: 0.945, moves: 'f10', figure: loose, tags: ['female', 'adult', 'casual', 'tresses', 'young'] },
  { id: 'y5', avatar: 'Female_Adult_17', scale: 0.93, moves: 'f06', tags: ['female', 'adult', 'casual', 'summer', 'young'] },
  // other figures without a file: the page makes them
  { id: 'w21', like: 'f03', avatar: 'Business_Female_04', scale: 0.965, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'business', 'curvy', 'tresses'] },
  { id: 'w22', like: 'f04', avatar: 'Female_Adult_03', scale: 0.95, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'summer', 'curvy', 'tresses'] },
  { id: 'w23', like: 'f06', avatar: 'Female_Adult_05', scale: 0.93, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'curvy', 'smart'] },
  { id: 'w24', like: 'f08', avatar: 'Female_Adult_11', scale: 0.96, moves: 'f16', figure: full, tags: ['female', 'adult', 'casual', 'skirt', 'curvy', 'tresses'] },
  { id: 'w25', like: 'f11', avatar: 'Female_Party_02', scale: 0.96, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'summer', 'curvy', 'tresses', 'skirt', 'smart'] },
  { id: 'w26', like: 'f01', avatar: 'Business_Female_01', scale: 0.955, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'business', 'curvy'] },
  { id: 'w27', like: 'f05', avatar: 'Female_Adult_04', scale: 0.975, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'jacket', 'winter', 'curvy'] },
  { id: 'w28', like: 'w07', avatar: 'Female_Adult_13', scale: 0.96, moves: 'f16', figure: fuller, tags: ['female', 'adult', 'casual', 'summer', 'curvy', 'smart'] },
  { id: 'w29', like: 'w04', avatar: 'Female_Adult_07', scale: 0.945, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'jacket', 'winter', 'curvy', 'smart'] },
  { id: 'w30', like: 'f02', avatar: 'Business_Female_02', scale: 0.94, moves: 'f16', figure: plus, tags: ['female', 'adult', 'business', 'glasses', 'heavy', 'rare'] },
  { id: 'w31', like: 'w07', avatar: 'Female_Adult_13', scale: 0.96, moves: 'f16', figure: plus, tags: ['female', 'adult', 'casual', 'summer', 'heavy', 'rare', 'smart'] },
  { id: 'w32', like: 'f14', avatar: 'Female_Party_01', scale: 0.955, moves: 'f16', figure: curvy, tags: ['female', 'adult', 'casual', 'party', 'curvy', 'summer', 'shorts'] },
  { id: 'g21', like: 'm02', avatar: 'Business_Male_03', scale: 0.985, moves: 'm16', figure: heavy, tags: ['male', 'adult', 'business', 'heavy', 'rare'] },
  { id: 'y6', like: 'm11', avatar: 'Male_Adult_18', scale: 0.975, moves: 'm11', figure: baggy, tags: ['male', 'adult', 'casual', 'hoodie', 'winter', 'black', 'young'] },
  { id: 'y7', like: 'f09', avatar: 'Female_Adult_12', scale: 0.92, moves: 'f09', figure: { ...baggy, calf: [0, 0, 0, 0], thigh: [0.012, 0.016, 0.014, 0.002] }, tags: ['female', 'adult', 'casual', 'sport', 'hoodie', 'young'] },
  { id: 'y8', like: 'm10', avatar: 'Male_Adult_17', scale: 0.96, moves: 'm10', figure: baggy, tags: ['male', 'adult', 'casual', 'jacket', 'winter', 'cap', 'southasian', 'young'] },
  { id: 'g22', avatar: 'Business_Male_03', head: 'Male_Adult_03', scale: 0.98, moves: 'm16', figure: round, tags: ['male', 'adult', 'business', 'heavy', 'cameo'] },
  { id: 'g25', like: 'm06', avatar: 'Male_Adult_04', scale: 0.99, moves: 'm10', figure: lean, tags: ['male', 'adult', 'casual', 'slim', 'black'] },
  { id: 'w33', like: 'f04', avatar: 'Female_Adult_03', scale: 0.95, moves: 'f16', figure: fuller, tags: ['female', 'adult', 'casual', 'summer', 'curvy', 'tresses', 'rare'] },
];

/** The tie of the guard, his truncheon, his handcuffs, his keys and the aerial of his radio. */ const GEAR: Person['shed'] = [[-0.05, 0.99, -0.19, 0.05, 1.525, -0.045], [-0.23, 0.7, -0.025, -0.15, 1.04, 0.055], [-0.035, 0.85, 0.09, 0.075, 1.005, 0.155], [0.155, 0.81, -0.03, 0.2, 1, 0.012], [0.12, 1.04, 0.09, 0.18, 1.21, 0.135]];

/** Raw material for cab.ts, police.ts and coat.ts, which make other people of them: built only when named with --only, and never in the city themselves. */
export const MORE: Person[] = [
  { id: 'b7', avatar: 'Security_Male_01', head: 'Male_Adult_11', shed: GEAR, spare: [620, 150, 0], scale: 0.97, moves: 'm01', tags: ['male', 'adult', 'staff'] },
  { id: 'b8', avatar: 'Security_Male_01', head: 'Business_Male_05', shed: GEAR, spare: [620, 150, 0], scale: 0.985, moves: 'm02', tags: ['male', 'adult', 'staff'] },
  { id: 'b9', avatar: 'Female_Adult_01', head: 'Medical_Female_01', spare: [620, 150, 0], scale: 0.935, moves: 'f07', tags: ['female', 'adult', 'staff'] },
  { id: 'b10', avatar: 'Female_Adult_01', head: 'Business_Female_01', pinned: [[-0.01, 1.54, 0.12, 0.06, 1.58, 0.18]], spare: [620, 150, 0], scale: 0.975, moves: 'f05', tags: ['female', 'adult', 'staff'] },
  { id: 'b1', avatar: 'Wood_Male_01', head: 'Male_Adult_15', spare: [740, 200, 34], scale: 0.975, moves: 'm11', tags: ['male', 'adult', 'casual', 'cap'] },
  { id: 'b2', avatar: 'Male_Adult_05', spare: [560, 220, 20], scale: 0.97, moves: 'm01', tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter'] },
  { id: 'b3', avatar: 'Male_Adult_08', spare: [600, 200, 0], scale: 0.985, moves: 'm02', tags: ['male', 'adult', 'casual'] },
  { id: 'b4', avatar: 'Business_Male_06', scale: 0.96, moves: 'm10', tags: ['male', 'adult', 'casual'] },
  { id: 'b6', avatar: 'Male_Adult_04', head: 'Male_Adult_14', spare: [130, 36, 0], scale: 0.97, moves: 'm01', tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter'] },
  { id: 'b5', avatar: 'Male_Adult_13', spare: [70, 16, 0], scale: 0.965, moves: 'm05', tags: ['male', 'adult', 'older', 'casual', 'jacket', 'winter'] },
  { id: 'b11', avatar: 'Male_Adult_10', head: 'Male_Adult_16', spare: [150, 50, 0], scale: 0.99, moves: 'm06', tags: ['male', 'adult', 'casual', 'jacket', 'winter', 'young'] },
  { id: 'b12', avatar: 'Male_Adult_17', head: 'Delivery_Male_01', scale: 0.98, moves: 'm04', tags: ['male', 'adult', 'casual', 'jacket', 'winter', 'beanie'] },
  { id: 'b13', avatar: 'Female_Adult_04', head: 'Female_Adult_17', spare: [240, 60, 0], scale: 0.945, moves: 'f10', tags: ['female', 'adult', 'casual', 'jacket', 'winter', 'young'] },
];
