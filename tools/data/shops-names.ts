/**
 * Names as they stand over the door. The City writes "TIM HORTONS #2384", "MCDONALDS RESTAURANT", "10 DEAN INC."; a sign says "Tim Hortons".
 * Capitals are learnt from the names on the map, so nobody has to list every BBQ, DavidsTea and McDonald's.
 */
export const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`]/g, "'");
export const squash = (s: string): string => plain(s).replace(/&/g, 'and').replace(/[^a-z0-9%\u3040-\u9fff\uac00-\ud7af]+/g, '');

/** Words that say what a place is, not which one. */
const COMMON = new Set('the a an of on at in by and n le la les el los il de du restaurant restaurants resto restobar ristorante trattoria osteria pizzeria bistro brasserie bar bars grill grille pub tavern lounge cafe caffe kitchen cuisine eatery diner house food foods co company inc ltd limited corp corporation llp canada canadian toronto downtown ontario store stores shop shops market mart supermarket convenience variety coffee espresso tea bubble bakery patisserie bakeshop cakes dessert desserts salon hair nails nail spa beauty barber barbers barbershop studio studios clinic dental dentistry dentist centre center office offices optical eyewear eyecare vision pharmacy drug drugs hotel hotels inn suites hostel fitness gym club nightclub queen king yonge dundas spadina bay front church street st west east north south w e location branch express take out takeout cannabis dispensary vape group services service international boutique clothing fashion fashions jewellery jewelry jewellers gallery art arts books bookstore bank trust chinese thai japanese korean vietnamese indian italian mexican sushi ramen noodle noodles pizza burger burgers chicken shawarma sandwiches fresh authentic company gourmet fine new old original'.split(' '));
const words = (s: string): string[] => plain(s).replace(/&/g, ' and ').replace(/['.]/g, '').replace(/[^a-z0-9%\u3040-\u9fff\uac00-\ud7af]+/g, ' ').trim().split(' ').filter(Boolean);
const core = (s: string): string[] => { const w = words(s), c = w.filter((q) => !COMMON.has(q)); return c.length ? c : w; };

function apart(a: string, b: string): number { // edit distance
  if (Math.abs(a.length - b.length) > 6) return 99; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j]! + 1, q[j - 1]! + 1, p[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]!;
}
/** 0..1: do two names mean the same shop? From 0.7 on they do when they stand at the same door. */
export function alike(a: string, b: string): number {
  const p = squash(a), q = squash(b); if (!p || !q) return 0; if (p === q) return 1;
  const x = core(a), y = core(b), sx = x.join(''), sy = y.join(''); if (sx === sy) return 0.97;
  const short = sx.length < sy.length ? sx : sy, long = short === sx ? sy : sx; if (short.length >= 4 && long.startsWith(short)) return 0.9; if (short.length >= 6 && long.includes(short)) return 0.85;
  const len = Math.max(p.length, q.length), d = apart(p, q); if (len >= 5 && d <= Math.max(1, len * 0.18)) return 0.85; const sl = Math.max(sx.length, sy.length), sd = apart(sx, sy); if (sl >= 5 && sd <= Math.max(1, sl * 0.18)) return 0.82;
  const near = (u: string, l: string[]) => l.some((v) => v === u || (u.length > 4 && v.length > 4 && (v.startsWith(u) || u.startsWith(v) || apart(u, v) <= 1))), hit = x.filter((u) => near(u, y)).length, all = Math.max(1, Math.min(x.length, y.length)), jac = hit / Math.max(1, x.length + y.length - hit);
  if (hit && hit === all && (all > 1 || (x.length === 1 && y.length === 1) || Math.max(...x.filter((u) => near(u, y)).map((u) => u.length)) >= 5)) return 0.75; return jac >= 0.5 ? 0.7 : jac * 0.9;
}

/** Two spellings at one and the same door: "Paramount Middle Eastern Kitchen" and "Paramount Lebanese Kitchen" begin with the same word that says which one it is. */
export function sameHouse(a: string, b: string): number { const x = core(a)[0] ?? '', y = core(b)[0] ?? ''; return x.length >= 5 && x === y && !COMMON.has(x) ? 0.8 : 0; }
/** The same name, but for a word more: "Leña", "Leña Restaurante"; not "Harbourfront Cafe" and "Harbourfront Cannabis". */
export function oneName(a: string, b: string): boolean {
  const set = (s: string) => new Set(words(s).filter((w) => !/^(the|and|n|of|co|company|inc|toronto)$/.test(w)).map((w) => w.replace(/s$/, ''))), p = set(a), q = set(b), [s, l] = p.size <= q.size ? [p, q] : [q, p];
  return s.size > 0 && [...s].every((w) => l.has(w)) && (s.size === l.size || [...s].some((w) => !COMMON.has(w) && !COMMON.has(`${w}s`) && w !== 'vintage'));
}
/** Does the name say what is sold? "Jade Garden Restaurant" does, the name of a person does not. */
export const hasTrade = (s: string): boolean => words(s).some((w) => TRADE.has(w) || TRADE.has(w.replace(/s$/, '')));
const TRADE = new Set('restaurant resto bar bbq grill grille pub tavern lounge cafe caffe coffee espresso kitchen cuisine eatery diner house food store shop market mart supermarket convenience variety tea bubble bakery patisserie cake donut doughnut dessert salon hair nail spa beauty barber barbershop studio clinic dental optical eyewear pharmacy drug hotel fitness gym yoga club cannabis vape smoke cigar news newsstand newstand boutique clothing fashion shoe vintage antique jewellery jewelry jeweller gold gallery book record pizza pizzeria burger chicken shawarma falafel sandwich taco burrito torta bao noodle noodles ramen sushi izakaya pho congee dumpling bistro cocktail brewery wine juice gelato ice cream sweets candy tattoo ink massage wellness lash brow skin aesthetics cosmetic cleaner laundry tailor exchange pawn theatre cinema nightclub karaoke wing fruit herb ginseng fish meat butcher deli gift souvenir toy pet florist flower phone wireless mobile computer camera repair print travel fried roti jerk churro waffle crepe bagel cafeteria trading'.split(' '));

/** Endings of companies; shop numbers; where a branch is. */
const FIRM = /[\s,]+(inc|incorporated|ltd|limited|corp|corporation|llp|llc|ulc|lp|gp|o\/a.*|operating as.*|t\/a.*)\.?$/i, NUMBER = /[\s,]*(?:\b(store|shop|unit|loc|location|restaurant|branch|site)\s*)?#\s*[a-z]?-?\d+.*$|\s+(store|unit|loc|no)\.?\s*\d+$|\s*-\s*\d{3,}$/i;
const TOWN = "toronto|downtown|old toronto|queen|king|yonge|dundas|spadina|front|bay|university|union( station)?|financial district|entertainment district|eaton('s)? centre|cf toronto|first canadian place|college|church|adelaide|richmond|wellington|liberty village|harbou?rfront|city ?place|john|peter|bloor|carlton|gerrard|jarvis|esplanade|st\\.? lawrence|st\\.? michael|the well|chinatown|kensington|store|location|branch|main|ground|path|via|lower|upper|level|unit|suite|flr|floor|basement|upstairs|downstairs|kiosk", BRANCH = new RegExp(`(?:\\s+[-–—|:@/]\\s*|\\s*[–—|@]\\s*|,\\s+|[a-z)]-\\s+)(?:the\\s+)?(?:${TOWN})\\b.*$`, 'i'), AT = new RegExp(`\\s+(?:at|on|in|inside|@)\\s+(?:the\\s+)?(?:${TOWN}|longo'?s)\\b.*$`, 'i');
/** "18 Feet Coffee 329 Yonge St 2nd Floor" */
const HOUSE = /(?<=\w)[\s,–-]+\d+[A-Z]?\s+[A-Z][\w.' ]+?\s+(street|st|avenue|ave|road|rd|square|sq)\b.*$/i;
/** What may follow the name of a chain without making it something else: "Starbucks Coffee Canada", "Subway Restaurant Queen St W". */
const REST = new Set("restaurant restaurants store stores shop shops kiosk branch atm bank banking centre center machine full service canada canadian toronto downtown ontario co company the and n at on in of by location coffee cofee cafe espresso pizza pizzeria burgers burger mexican grill tea bubble drink drinks fresh juice mart market supermarket fitness club clubs gym optical eyewear footwear shoes clothing apparel boutique outlet factory sandwich sandwiches subs salads chicken kitchen queen king yonge dundas spadina bay front church john peter richmond adelaide wellington university college harbour harbourfront street st ave west east north south w e place union station eaton eatons path concourse food court square sq tower plaza gr fl floor level ground main lower upper via inside longos longo hospital michael michaels terminal office offices royal trust pharma plus drug rent a car truck rental rentals".split(' '));
const HOTEL = /\b(hotel|suites|inn|marriott|hilton|hyatt|westin|sheraton|novotel|ramada|radisson|intercontinental|ritz|fairmont|delta)\b/i;
/** Chains and houses with one name on the door and several on the lists. */
const ONE_NAME: [RegExp, string][] = [
  [/^(the |les )?(3|three|trois) (brewers|brasseurs)/, '3 Brewers'], [/^td( canada trust| bank|$)/, 'TD'], [/^rbc( royal bank| bank|$)|^royal bank( of canada)?$/, 'RBC'], [/^bmo( bank| harris|$)|^bank of montreal/, 'BMO'], [/^cibc( bank| branch| canadian|$)/, 'CIBC'], [/^scotiabank( branch|$)|^bank of nova scotia/, 'Scotiabank'], [/^(mec( mountain| toronto|$)|mountain equipment)/, 'MEC'], [/^(the )?beer store/, 'The Beer Store'], [/^lcbo\b/, 'LCBO'], [/^a ?(&|and) ?w\b/, 'A&W'], [/^toni ?(&|and) ?guy/, 'Toni & Guy'], [/^h ?(&|and) ?m\b/, 'H&M'], [/^(the )?hunny pot/, 'The Hunny Pot'], [/^180 smoke/, '180 Smoke'], [/^gateway (newsstands?|newstands?)/, 'Gateway Newsstands'], [/^subway( |$)(?!academy)/, 'Subway'], [/^domino'?s( pizza|$)/, "Domino's"], [/^goodlife/, 'GoodLife Fitness'], [/^second cup/, 'Second Cup'], [/^mcdonald'?s/, "McDonald's"], [/^shoppers( drug|$)/, 'Shoppers Drug Mart'], [/^rexall/, 'Rexall'], [/\bno ?frills\b/, 'No Frills'], [/^joe fresh/, 'Joe Fresh'], [/^(kfc|kentucky fried)[ /]+taco bell/, 'KFC / Taco Bell'], [/^miniso/, 'Miniso'], [/^osmow'?s/, "Osmow's"], [/^chipotle/, 'Chipotle'], [/^dave'?s hot chicken/, "Dave's Hot Chicken"], [/^mos mos/, 'Mos Mos Coffee'], [/^impark|^indigo parking/, ''], [/^uncle tetsu/, 'Uncle Tetsu'], [/^kit ?(and|&|\+)? ?ace/, 'Kit and Ace'], [/^moxie'?s/, "Moxies"], [/^double ?tree/, 'DoubleTree by Hilton'], [/^spaces( |$)/, 'Spaces'], [/^sukoshi/, 'Sukoshi Mart'], [/^jack'?s sankofa/, "Jack's"], [/^gyu-?kaku/, 'Gyu-Kaku'], [/^the keg/, 'The Keg'], [/^st\.? louis bar/, 'St. Louis Bar & Grill'], [/^druxy'?s/, "Druxy's"], [/^freshly squeezed/, 'Freshly Squeezed'], [/^kupfert/, 'Kupfert & Kim'], [/^mary brown'?s/, "Mary Brown's"], [/^popeyes/, 'Popeyes'], [/^ihop/, 'IHOP'], [/^enterprise( rent|$)/, 'Enterprise'], [/canada post|\brpo\b|^toronto po\b|^post office|postal outlet/, 'Canada Post'], [/^fed ?ex/, 'FedEx'], [/^(the )?ups store/, 'The UPS Store'],
];

/** Learns how words are written from names that are written with care. */
export class Spelling {
  private forms = new Map<string, Map<string, number>>(); private brands = new Map<string, string>();
  constructor(names: Iterable<string>, brands: Iterable<string>) {
    for (const n of names) { if (n === n.toUpperCase() && n.length > 5) continue; for (const w of n.replace(/[’‘`]/g, "'").split(/[\s/,()\-–|]+/)) { const k = plain(w); if (!k) continue; const m = this.forms.get(k) ?? new Map<string, number>(); m.set(w, (m.get(w) ?? 0) + 1); this.forms.set(k, m); } }
    for (const b of brands) { const k = squash(b); if (k.length >= 2 && !this.brands.has(k)) this.brands.set(k, b.replace(/[’‘`]/g, "'")); }
  }
  /** The chain a name belongs to, if it is one: "TIM HORTONS 2384 (KIOSK)" → "Tim Hortons". "Scotiabank Theatre" is not a bank. */
  chain(name: string): string | undefined {
    const p = plain(name).trim(); for (const [re, n] of ONE_NAME) if (re.test(p)) return n; const b = this.brands.get(squash(name)); if (b) return b; if (HOTEL.test(name)) return undefined;
    const w = words(name); let k = ''; for (let i = 0; i < w.length; i++) { k += w[i]!; const c = this.brands.get(k) ?? (k.endsWith('s') ? this.brands.get(k.slice(0, -1)) : undefined); if (c && k.length >= 4 && !COMMON.has(k) && w.slice(i + 1).every((q) => REST.has(q) || /^\d+$/.test(q))) return c; } return undefined;
  }
  /** One word that is written in capitals in the source. */
  private word(w: string, first: boolean): string {
    const k = plain(w), m = this.forms.get(k); if (m && !(k.length < 3 && ![...m.keys()].includes(w))) { const [best] = [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]!; if (!(best === best.toUpperCase() && best.length > 4 && /[A-Z]{5}/.test(best) && (m.get(best) ?? 0) < 3)) return first && /^[a-z]/.test(best) && (m.get(best[0]!.toUpperCase() + best.slice(1)) ?? 0) > 0 ? best[0]!.toUpperCase() + best.slice(1) : first && /^(the|a|of|and|on|at|in|by|for|de|la|le)$/.test(best) ? best[0]!.toUpperCase() + best.slice(1) : best; }
    if (/^(bbq|b\.b\.q\.?|kfc|atm|ktv|usa|uk|ny|nyc|vip|ii|iii|iv|gta|cf|q)$/i.test(w) || (/^[a-z]{2,4}$/i.test(w) && !/[aeiouy]/i.test(w) && !/^(st|dr|mr|mrs|ms|jr|sr|ltd|n|pt|mt)$/i.test(w)) || (/^[a-z]{2}$/i.test(w) && !/^(an|as|at|be|by|da|de|di|do|du|el|en|go|he|in|is|it|la|le|lo|ma|me|mi|mo|my|na|no|of|oh|ok|on|or|os|ox|pa|po|re|si|so|st|ta|to|un|up|us|we|wo|xi|yo|yu|ye|yi|ya|al|dr|mr|ms|jr|bo|ba|bi|bu|ge|gu|ha|hi|ho|hu|ju|ka|ke|ki|ko|ku|li|lu|mu|ni|nu|ru|sa|se|su|ti|tu|wa|wu|za|zu)$/i.test(w))) return w.toUpperCase(); if (/^\d+(st|nd|rd|th)$/i.test(w)) return w.toLowerCase();
    if (!first && /^(the|and|of|on|at|in|by|for|with|de|du|la|le|les|di|da|del|y|e)$/i.test(w)) return w.toLowerCase();
    const s = w.toLowerCase().replace(/(^|[.'’]|(?<=\d))([a-zà-ÿ])/g, (q, a: string, c: string, i: number) => (a && /['’]/.test(a) && (w.length - i <= 3 || i > 1) ? q : a + c.toUpperCase())); return s.replace(/^Mc([a-z])/, (_, c: string) => `Mc${c.toUpperCase()}`).replace(/^O'([a-z])/, (_, c: string) => `O'${c.toUpperCase()}`);
  }
  /** A sign text from any source. A list written by hand (`own`) keeps its words, only what never stands over a door goes; the City's capitals are put in order. */
  clean(raw: string, own = false): string {
    let s = raw.replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').split(/;/)[0]!.replace(/\s+/g, ' ').trim().replace(HOUSE, ''); if (/^\d+[a-z]? [a-z .']+ (street|st|avenue|ave|road|rd|quay)\b/i.test(s)) return ''; const first = this.chain(s); if (first !== undefined) return first; const loud = !own && s.replace(/\([^)]*\)/g, '') === s.replace(/\([^)]*\)/g, '').toUpperCase() && /[A-Z]{2}/.test(s);
    for (let i = 0; i < 3; i++) { const t = s.replace(FIRM, '').replace(NUMBER, '').replace(/\s*\([^)]*\)\s*$/, '').replace(loud ? /\s+\d{4,}$/ : /$^/, '').trim(); if (/[a-z]{2}|\d\w/i.test(t)) s = t; } s = s.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || s;
    { const t = s.replace(BRANCH, '').trim(); if (t.length >= 3) s = t; } { const t = s.replace(AT, '').trim(), c = t !== s ? this.chain(t) : undefined; if (c) return c; } { const t = s.replace(/,?\s+(downtown\s+)?toronto$/i, ''); if (t.split(' ').length > 1 && !/\b(of|in|for|the|at|city|old)$/i.test(t)) s = t; } const c = this.chain(s); if (c !== undefined) return c;
    if (loud) s = s.split(/(\s+|[/\-–&+,]|(?<=\d)(?=[A-Z]{3}))/).map((w, i) => (/^(\s+|[/\-–&+,]|)$/.test(w) ? w : this.word(w, i === 0))).join('');
    if (s.length > 34) { const cut = s.split(/\s+[-–—|:/(]\s*|\s*[–—|(]\s*|\/|,\s/)[0]!.trim(); if (cut.length >= 3) s = cut; } while (s.length > 40 && s.includes(' ')) s = s.slice(0, s.lastIndexOf(' ')).replace(/[\s,&+/-]+(and|the|of|for|with|by|at|in|de|&)?$/i, '');
    return s.replace(/\s+([,.])/g, '$1').replace(/[\s&,\-–+/]+$/, '').replace(/^[\s\-–#]+/, '').trim();
  }
}
