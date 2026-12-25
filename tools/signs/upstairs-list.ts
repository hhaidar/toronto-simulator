/**
 * What hangs over the pavement and on the upper floors of Chinatown (Spadina Avenue and Dundas Street West). Chinese names are the ones that the
 * businesses use themselves: the list of members of the Chinatown BIA (CHINESE in tools/data/shops-known.ts) or name:zh on the map. Colours after
 * photographs of the street, see docs/credits/chinatown.md. Plain lettering, no logos.
 */
export type Pal = 'red' | 'redwhite' | 'yellow' | 'white' | 'whiteblue' | 'whiteblack' | 'whitegreen' | 'green' | 'blue' | 'black' | 'maroon' | 'pink' | 'navy';
export const PALS: Record<Pal, { bg: string; fg: string; ac: string }> = {
  red: { bg: '#b5151c', fg: '#ffe07a', ac: '#fff4d8' }, redwhite: { bg: '#b8161d', fg: '#fffaf0', ac: '#ffd95e' }, yellow: { bg: '#f3c51c', fg: '#b5151c', ac: '#1b1b1d' }, white: { bg: '#f2efe6', fg: '#b5151c', ac: '#1c3f80' }, whiteblue: { bg: '#f1efe7', fg: '#18458f', ac: '#b5151c' },
  whiteblack: { bg: '#efece3', fg: '#1a1a1c', ac: '#b5151c' }, whitegreen: { bg: '#f1efe6', fg: '#0f6a3c', ac: '#b5151c' }, green: { bg: '#0f6a3c', fg: '#fff6dc', ac: '#ffd95e' }, blue: { bg: '#18458f', fg: '#ffffff', ac: '#ffd95e' }, black: { bg: '#151517', fg: '#f3efe4', ac: '#d0a84e' }, maroon: { bg: '#7b1322', fg: '#ffd95e', ac: '#ffffff' },
  pink: { bg: '#d9698c', fg: '#ffffff', ac: '#fff0b8' }, navy: { bg: '#142a52', fg: '#f4f1e6', ac: '#e05a4e' },
};
export interface Up {
  /** V = upright box over the pavement, H = lying box over the pavement, W = board flat on the wall, L = single letters on the wall. */ form: 'V' | 'H' | 'W' | 'L';
  /** Shop front below, by the start of its name; the sign hangs on that house. */ over: string;
  /** Chinese text; '' = as the business association prints it for `over`. */ zh?: string;
  en?: string; sub?: string; pal: Pal;
  /** Metres. */ w?: number; h?: number; y?: number; /** how far before the wall, where a model stands before it */ out?: number;
  /** The shop front gives up its own board for this one. */ instead?: true;
}
const v = (over: string, pal: Pal, more: Partial<Up> = {}): Up => ({ form: 'V', over, pal, zh: '', ...more });
const b = (form: 'H' | 'W' | 'L', over: string, en: string, pal: Pal, more: Partial<Up> = {}): Up => ({ form, over, en, pal, ...more });

export const UPSTAIRS: Up[] = [
  // Spadina, west side, from College down
  v('Tap Phong', 'yellow'), v('Minh Châu Jew', 'white'), v('Phở Hưng', 'whitegreen', { en: 'Phở Hưng' }), v('Ajisen', 'black'), v('Dumpling House', 'redwhite'), v('Great Mountain', 'whitegreen'), v('Bánh Mì Nguyên', 'yellow'), v("King's Noodle", 'yellow'), v('Kung Fu Tea', 'black'), v('Bao', 'redwhite'), v('SeeFu', 'whiteblack'), v('Chongqing', 'redwhite'),
  b('W', "King's Noodle", "King's Noodle Restaurant", 'yellow', { zh: '富豪麵家', w: 5.6, h: 1.5 }), b('L', 'U Canada Gifts', 'Commercial Building', 'whiteblack', { zh: '商業大廈', w: 6.2, h: 1.7 }), b('H', 'Scotiabank', 'Spadina Dental', 'whiteblue', { sub: '2nd floor' }), b('W', 'Toutoune', 'YY Health & Wellness', 'green', { w: 4.2, h: 0.7 }), b('H', 'Chongqing', 'Xe Lua', 'yellow', { sub: 'Vietnamese Cuisine' }), b('W', "Mom's Pan", 'N+ Hair Nail Salon', 'pink', { w: 3.6, h: 0.7 }), b('L', 'Chinatown Cent', 'Chinatown Centre', 'white', { zh: '文華中心', w: 7.4, h: 2.1, y: 13.4 }), b('L', 'Sun Wa', 'Dragon City', 'white', { zh: '龍城商場', w: 6.4, h: 1.9, y: 11.3 }),
  // Spadina, east side
  v('Mashion', 'yellow'), v('Spadina Clinic', 'whitegreen'), v("Sang's", 'red'), v('Swatow', 'yellow'), v('A&F Canada', 'redwhite'), v('Tong Tong', 'green'), v('Shoes on', 'whiteblack'), v('Royal Canadian', 'redwhite'), v('A&A Dep', 'yellow'), v('Hua Sheng', 'redwhite'), v('TD', 'green', { en: 'TD' }),
  b('W', 'Hua Sheng', 'Hua Sheng Supermarket Ltd.', 'redwhite', { zh: '華盛超級市場', sub: '293–299 Spadina Ave.', w: 11.4, h: 1.85, instead: true }), b('H', 'Saigon Pharmacy', 'Hong Kong Hair Design', 'whiteblue'), b('W', 'Swatow', '12 Smiles Hair Salon', 'navy', { w: 3.6, h: 0.7 }), b('H', 'Isaan Der', 'Shivaga Health and Wellness', 'whitegreen'), b('W', 'AnimeXtreme', 'Tin Drum Tattoo Studio', 'black', { w: 4, h: 0.75 }), b('H', 'Mr. Fish', 'Yume', 'blue'), b('W', 'Homemade', 'Tech Salon', 'whiteblack', { w: 3.4, h: 0.7 }),
  b('W', 'National Bank', 'B Boss KTV', 'whiteblack', { w: 7.6, h: 1.3, y: 7.6, out: 0.42 }), b('W', 'Fruity Mix', 'B Boss KTV', 'whiteblack', { w: 4.6, h: 1.15, y: 7.6, out: 0.36 }),
  // Dundas, north side
  v("Win's Flowers", 'whitegreen', { zh: '榮業花店' }), v('New Fashion', 'whiteblue'), v('Royal Denture', 'blue'), v('Kim Viet', 'yellow'), v("Neang's", 'pink'), v('KL Kitchen', 'redwhite'), v('Wok Theory', 'red', { zh: '新天虹' }), v('House of Gour', 'whitegreen'), v('Nam My', 'white'), v('Tai Tai', 'yellow'), v('Good Brothers', 'redwhite'), v("Ten Ren's", 'green'), v('99 Pharm', 'whitegreen'), v('Evergreen', 'pink'), v('Chinatown Opt', 'blue'), v('Asian Legend', 'maroon'), v('Sun Ming', 'yellow'),
  b('H', 'Good Brothers', 'Hong Kong Bistro Cafe', 'white', { zh: '新香港餐廳', sub: '472 Dundas St. W., 2/F', w: 2.2, h: 1.15 }), b('H', 'Hey Noodles', 'Annie Hair', 'whiteblack', { zh: '浪发廊' }), b('W', 'Nam My', 'Vive Beauty Health Centre', 'whitegreen', { w: 3.4, h: 0.75 }), b('H', 'Rexall', 'Chinatown Medical Centre', 'whiteblue', { w: 2, h: 1 }), b('H', 'Great Kong', 'Big Trouble', 'black', { zh: '大鑊' }), b('H', '99 Pharm', 'Mix2 Grill & Hot Pot', 'red', { sub: '2nd floor' }), b('W', 'Matsutei', 'Xiaojungan Hotpot', 'maroon', { w: 4.4, h: 0.8 }), b('W', 'Fu-Panda', "Jane's Hair Salon", 'whiteblue', { w: 3.6, h: 0.7 }),
  // Dundas, south side
  v('The Herb Depot', 'whitegreen'), v('Great China', 'yellow'), v('Blue Sky', 'whiteblue'), v('Chinese Bakery', 'red'), v('Sunflower', 'pink'), v('Kyu Shon', 'yellow'), v('New Hong Fatt', 'redwhite'), v('N.B. Hair', 'whiteblack'), v('Chan Sheung', 'white'), v('Vita', 'whitegreen', { zh: '仁安藥房' }), b('H', 'CIBC', 'CIBC Banking Centre', 'maroon', { w: 1.5, h: 1.5 }),
  b('W', 'Lucky Moose', 'Lucky Moose', 'redwhite', { zh: '金牛城', w: 5.4, h: 1.5, y: 13.4, out: 0.31 }), b('H', 'New Hong Fatt', 'Good Hair Design', 'whiteblue'), b('W', 'Sunflower', 'To Beauty Company', 'pink', { w: 3.8, h: 0.75 }), b('H', 'Kyu Shon', 'Fantasy Spa', 'whitegreen'), b('H', 'Biwon', 'Hair Culture', 'black'), b('H', 'Blue Sky', 'Dim Sum King', 'red', { zh: '翠豪庭海鮮酒家', w: 2.4, h: 1.2 }),
];
