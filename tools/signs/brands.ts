/**
 * How the signs of chains and of well-known places look: what they say, in which colours, in which kind of lettering, how they are built.
 * A name in the colours of its real sign, set in the nearest open typeface as a sign painter would do it. No emblem, mascot or redrawn wordmark:
 * where the real sign has one, there is nothing here.
 *
 * One line per name:  names, more names (Name* = also longer names, Name * = also with more words behind) | build | board | letters | type | wording | second line | more
 *   build   box = light box, band = coloured panel over the whole front with lit letters, wall = lit letters on a dark front, board = painted board
 *           under lamps, neon, bulb = letters full of lamps, gilt = gold leaf on gloss
 *   board   a colour, or one of the finishes of src/world/signs.ts (black, charcoal, walnut …)
 *   type    a key of TYPES, with an i behind it for slanted letters
 *   wording empty = the first name of the line
 *   more    bar:c,c = stripes along the bottom   top:c = stripe along the top   rim:c = line round the board   line:c = edge of the letters
 *           end:c = block of colour at the ends   check:c = chequered strip   ink:WORD=c;WORD=c = words in other colours   sc:c = colour of the second
 *           line   at:x;z = only for the shop within 12 m of this place   up:m = height of the foot of the sign   out:m = that far before the wall (on a frame of its
 *           own)   bare:1 = letters without a board   zh:… = Chinese line in Chinatown   zh+:… = everywhere   disc:c,c = round blade in these colours   edge:kind = border of a board
 */
import type { Body } from '../../src/world/signs.ts';
import { DISTRICTS } from '../data/places/all.ts';
import type { BorderKind, Face } from './draw.ts';
import { squash } from './names.ts';

export type Make = 'box' | 'band' | 'wall' | 'board' | 'neon' | 'bulb' | 'gilt';
export interface Look {
  key: string; make: Make; bg: string; fg: string; face: Face; text: string; sub?: string; sc?: string;
  bar?: string[]; top?: string; rim?: string; line?: string; end?: string; check?: string; ink?: [string, string][]; zh?: string; zhAll?: boolean; disc?: [string, string]; edge?: BorderKind;
  /** only at this place */ at?: [number, number]; /** foot of the sign, metres above the ground */ up?: number; /** metres before the wall */ out?: number; /** letters without a board */ bare?: boolean;
}

export const TYPES: Record<string, Face> = {
  // plain sans: as written, capitals, condensed, extra condensed, wide
  A: { f: 'archivo', w: 700 }, AU: { f: 'archivo', w: 800, up: true, ls: 0.01 }, An: { f: 'archivo', w: 800, st: 'condensed' }, AN: { f: 'archivo', w: 800, st: 'condensed', up: true, ls: 0.01 }, AX: { f: 'archivo', w: 900, st: 'extra-condensed', up: true, ls: 0.015 }, AE: { f: 'archivo', w: 800, st: 'expanded', up: true }, Ae: { f: 'archivo', w: 800, st: 'expanded' },
  // geometric sans: Montserrat, Jost, thin and tracked, rounded
  M: { f: 'mont', w: 700 }, MU: { f: 'mont', w: 800, up: true, ls: 0.02 }, MT: { f: 'mont', w: 600, up: true, ls: 0.16 }, J: { f: 'jost', w: 600 }, JU: { f: 'jost', w: 600, up: true, ls: 0.05 }, JT: { f: 'jost', w: 500, up: true, ls: 0.18 }, F: { f: 'fredoka', w: 600 }, FU: { f: 'fredoka', w: 700, up: true, ls: 0.01 },
  G: { f: 'grotesk', w: 700 }, U: { f: 'unbounded', w: 700 }, T: { f: 'tiltwarp' }, R: { f: 'righteous' }, X: { f: 'bungee', up: true },
  // narrow poster type
  O: { f: 'oswald', w: 600, up: true, ls: 0.03 }, B: { f: 'bebas', up: true, ls: 0.05 }, N: { f: 'anton', up: true, ls: 0.02 },
  // serif, slab, engraved, old
  P: { f: 'playfair', w: 800 }, PU: { f: 'playfair', w: 900, up: true, ls: 0.02 }, D: { f: 'dmserif' }, C: { f: 'caslon', up: true, ls: 0.08 }, CI: { f: 'cinzel', w: 700, up: true, ls: 0.05 }, AB: { f: 'abril' }, L: { f: 'alfa', up: true, ls: 0.02 }, Lm: { f: 'alfa' }, E: { f: 'limelight', up: true, ls: 0.03 }, W: { f: 'rye', up: true, ls: 0.02 }, Q: { f: 'gotisch', w: 700 },
  // scripts and handwriting
  S: { f: 'oleo', w: 700, script: true }, SL: { f: 'lobster', script: true }, SP: { f: 'pacifico', script: true }, SK: { f: 'kaushan', script: true }, SD: { f: 'dafoe', script: true }, SG: { f: 'grandhotel', script: true }, SB: { f: 'playball', script: true }, SS: { f: 'sacramento', script: true }, H: { f: 'caveat' }, HU: { f: 'caveat', up: true, ls: 0.02 }, HA: { f: 'amatic', w: 700, up: true, ls: 0.05 }, HF: { f: 'fredericka' },
};

const TABLE = `
# coffee, tea, sweets
Tim Hortons* | band | #c3122c | #ffffff | S
Starbucks* | wall | black | #f6f7f4 | MU | Starbucks | | disc:#00704a,#ffffff
Second Cup* | wall | black | #ffffff | M | Second Cup | Coffee Co.
Timothy's* | wall | black | #f1e3c2 | D | Timothy's | World Coffee | sc:#d0a24c
Balzac's* | board | #141414 | #f0e2bf | AB | Balzac's | Coffee Roasters | sc:#c9a24b edge:double
Dineen Coffee* | gilt | gloss | #d3a64a | CI | Dineen | Coffee Co.
Dark Horse Espresso Bar | wall | charcoal | #f6f3ea | O | Dark Horse | Espresso Bar
Aroma Espresso Bar | band | #b3141f | #ffffff | A | aroma | espresso bar
Jimmy's Coffee | wall | black | #f4efe2 | O
Cotti Coffee* | band | #c8181f | #ffffff | AE
NEO Coffee Bar | wall | white | #1b1b1d | MT
Pret A Manger, Pret | band | #8a1538 | #ffffff | JU | Pret a Manger
% Arabica, Arabica | wall | white | #111112 | A | % Arabica
Krispy Kreme* | box | #fdfcf8 | #c8102e | S | Krispy Kreme | Doughnuts | bar:#0a6b3b top:#0a6b3b sc:#0a6b3b
Coffee Time* | box | #b3202a | #ffe08a | S
Fahrenheit Coffee | wall | black | #f08a24 | JU
Sam James Coffee Bar | wall | black | #ffffff | A
Boxcar Social | wall | black | #f4efe2 | MT
Van Houtte* | band | #4a1a17 | #ffffff | P
Tangerine Cafe, Tangerine | band | #f28500 | #ffffff | M | Tangerine
Chatime* | box | #57287f | #ffffff | F | Chatime | | zh+:日出茶太
CoCo Fresh Tea & Juice, CoCo | box | #f07f1b | #ffffff | F | CoCo | Fresh Tea & Juice | zh:都可茶飲
Gong Cha* | band | #97182b | #ffffff | M | Gong cha | | zh+:貢茶
The Alley | wall | black | #ffffff | MT | The Alley | | zh+:鹿角巷
Presotea* | band | #17493a | #ffffff | M | Presotea | | zh+:鮮茶道
Real Fruit Bubble Tea | box | #5da130 | #ffffff | F | Real Fruit | Bubble Tea
Kung Fu Tea | band | #1c1c1e | #ffffff | AU | Kung Fu Tea | | zh+:功夫茶
Chicha San Chen | wall | black | #e8d9b0 | CI | Chicha San Chen | | zh+:吃茶三千
Ten Ren's Tea* | band | #0f4d33 | #e9c768 | CI | Ten Ren's Tea | | zh+:天仁茗茶
Shuyi Tealicious* | band | #2a2422 | #f2e4c6 | M | Shuyi Tealicious | | zh+:書亦燒仙草
Tsujiri* | band | #24452f | #f3efdf | CI | Tsujiri | | zh+:辻利
Uncle Tetsu's*, Uncle Tetsu* | box | #fbf6ea | #b3222b | F | Uncle Tetsu's | Japanese Cheesecake | sc:#5a3420
Cha Tra Mue | band | #b5151d | #f5d26a | S
Cộng Cà Phê, Cong Caphe | board | #3c4a30 | #e8d9a8 | AN | Cộng Cà Phê | | edge:none
SOMA chocolatemaker*, SOMA | wall | walnut | #f3e8d2 | MT | Soma | Chocolatemaker
BeaverTails* | box | #c21d2a | #ffffff | S | BeaverTails | Queues de Castor
Crumbl* | box | #f6b9c9 | #17171a | SP | Crumbl | Cookies
Baskin-Robbins* | box | #fdf3f7 | #e3107d | F | Baskin Robbins | Ice Cream
Dairy Queen*, DQ | box | #d5202c | #ffffff | AUi | Dairy Queen | | bar:#f58220,#1f5fb4
Orange Julius* | box | #f47b20 | #ffffff | SL
Tutti Frutti* | box | #86bf3c | #ffffff | SP | Tutti Frutti | Frozen Yogurt
Yogen Fruz*, Yogen Früz* | box | #0f9ad6 | #ffffff | F | Yogen Früz
La Diperie | wall | black | #ffffff | SB
Sweet Jesus | wall | black | #ffffff | N
Dipped Donuts | wall | white | #e2568c | FU
Lindt* | band | #14284f | #e8cf8d | SB | Lindt | Maître Chocolatier
Purdys* | band | #3f1f5e | #ffffff | D | Purdys | Chocolatier
Godiva* | wall | black | #d8b45c | CI | Godiva
Kernels* | box | #ffd21f | #c21b22 | SL | Kernels | Popcorn
Rocky Mountain Chocolate* | board | #3a2217 | #f0dfbd | P | Rocky Mountain | Chocolate Factory | edge:double

# quick food
McDonald's* | band | #b9141f | #ffffff | An | McDonald's | | bar:#ffc72c
Subway* | box | #0a7d3e | #ffffff | AU | Subway | | ink:WAY=#ffd200
A&W* | box | #ef6c22 | #ffffff | AUi | A&W | | line:#4b2713
KFC* | box | #c4122f | #ffffff | AEi
Popeyes, Popeyes Louisiana* | box | #f26a21 | #ffffff | FU | Popeyes | Louisiana Kitchen
Harvey's* | box | #e2472a | #ffffff | S
Burger King* | band | #d42a12 | #f7ecd9 | FU
Wendy's* | band | #c8162a | #ffffff | SP
Taco Bell* | band | #5e2a84 | #ffffff | MU
Five Guys* | box | #fbf9f3 | #cc1f2d | AN | Five Guys | Burgers and Fries | check:#cc1f2d
Shake Shack* | wall | black | #fbf8ee | JT | Shake Shack
Chick-fil-A* | wall | cream | #d9152f | SP
Jollibee* | box | #d2182a | #ffffff | F | Jollibee
Mary Brown's* | box | #c8162a | #ffffff | FU | Mary Brown's | Chicken
Church's, Church's Chicken*, Church's Texas Chicken* | box | #12305f | #ffffff | S | Church's | Chicken
Dave's Hot Chicken* | wall | black | #ffffff | HU | Dave's Hot Chicken | | ink:HOT=#e8352e
bb.q Chicken* | wall | black | #ffffff | A | bb.q Chicken
Pizza Pizza* | box | #f07a1f | #ffffff | AU | Pizza Pizza | | line:#8f1d14
Pizza Nova* | box | #c4162a | #ffffff | S | Pizza Nova | | bar:#0b7a3b
Pizzaiolo* | wall | black | #ffffff | SL | Pizzaiolo | The Pizza Maker's Pizza
Domino's, Domino's Pizza* | box | #0b5d92 | #ffffff | A | Domino's | | end:#da2032
Pizza Hut* | box | #c8162a | #ffffff | SP | Pizza Hut
Pizzaville* | box | #cf2029 | #ffffff | AUi | Pizzaville
241 Pizza* | box | #1c1c1e | #ffd200 | AUi
Panago* | box | #e2631d | #ffffff | F | panago | pizza
Freshslice* | box | #37963b | #ffffff | F | Freshslice | Pizza
Boston Pizza* | band | #13275a | #ffffff | AUi | Boston Pizza | | bar:#d2232a
Mr. Sub*, Mr.Sub* | box | #0c6a3d | #ffd84a | F | mr.sub
Quiznos* | box | #bb1c26 | #ffffff | O | Quiznos | Sub
Firehouse Subs* | box | #a9141d | #ffffff | N | Firehouse | Subs
Jersey Mike's* | box | #f8f7f2 | #17488f | AU | Jersey Mike's | Subs | bar:#d2232a sc:#d2232a
New York Fries* | box | #17171a | #ffffff | AN | New York Fries
Smoke's Poutinerie* | box | #c31d26 | #ffffff | N | Smoke's | Poutinerie | check:#17171a
Fat Bastard Burrito* | box | #17171a | #ffffff | N | Fat Bastard | Burrito Co.
Burrito Boyz*, Burrito Boys | box | #f9c21a | #17171a | N | Burrito Boyz
barBURRITO*, Bar Burrito* | box | #17171a | #ffffff | AU | barBurrito
Quesada* | box | #b8232c | #ffffff | L | Quesada | Burritos & Tacos
Mucho Burrito* | box | #1d1a19 | #f58220 | N | Mucho Burrito | Fresh Mexican Grill
Chipotle* | wall | bronze | #ffffff | O | Chipotle | Mexican Grill
Freshii* | wall | white | #4e9a2d | A | freshii
Jugo Juice* | box | #79b82f | #ffffff | F | jugo juice
Booster Juice* | box | #2f9a4a | #ffffff | F | booster juice
Osmow's* | box | #17171a | #ffffff | AU | Osmow's | Shawarma
Villa Madina* | box | #5f8a1f | #ffffff | D | Villa Madina | Mediterranean Cuisine
Jimmy the Greek* | box | #1550a0 | #ffffff | S
Mr. Greek* | box | #1550a0 | #ffffff | AU | Mr. Greek
Thaï Express*, Thai Express* | box | #17171a | #a6ce39 | AU | Thaï Express
Manchu Wok* | box | #c31d26 | #ffd84a | SK
Sushi Shop* | wall | black | #ffffff | MT | Sushi Shop
Edo Japan* | box | #c31d26 | #ffffff | AU | Edo Japan
Teriyaki Experience* | box | #17171a | #ffffff | SK | Teriyaki Experience
Tahini's* | band | #17171a | #f3b229 | AU | Tahini's
Pita Pit* | box | #6cb02c | #ffffff | FU | Pita Pit
Pita Land* | box | #c8202a | #ffd84a | AU | Pita Land
Paramount*  | band | #1c1a1a | #e4c06a | CI | Paramount | Middle Eastern Kitchen
German Doner Kebab* | wall | black | #f0b23c | AU | German Doner Kebab
Nando's* | wall | black | #ffffff | H | Nando's
South Street Burger*, South St. Burger* | box | #1b1b1d | #ffffff | O | South St. Burger
Hero Certified Burgers* | box | #1b1b1d | #ffffff | N | Hero | Certified Burgers
The Burger's Priest*, Burger's Priest* | wall | white | #17171a | C | The Burger's Priest
Big Smoke Burger* | wall | black | #ffffff | B
Bourbon St. Grill* | box | #2a1c3f | #f3c64c | S | Bourbon St. | Grill
Bento Sushi* | box | #1b1b1d | #ffffff | MU | Bento Sushi
La Prep* | wall | white | #3e7b33 | SB
Druxy's* | box | #c4202b | #ffffff | S | Druxy's | Famous Deli
Treats | box | #bf2773 | #ffffff | SL
Cultures | box | #3a8f3c | #ffffff | M
Shanghai 360* | box | #b3202a | #ffd84a | R
Wild Wing* | board | #17171a | #f4c02a | W | Wild Wing | | edge:band
St. Louis Bar & Grill*, St. Louis | wall | black | #ffffff | Lm | St. Louis | Bar & Grill
Banh Mi Boys* | wall | black | #ffffff | N | Banh Mi Boys
Mos Mos* | wall | white | #17171a | MU | Mos Mos | Coffee
iQ Food Co.*, IQ Food* | wall | white | #2c5a3a | M | iQ Food Co.
Kupfert & Kim* | wall | white | #17171a | G
Edible Arrangements* | box | #fbfaf4 | #c8202a | S | Edible Arrangements
Pilot Coffee* | wall | black | #ffffff | J | Pilot | Coffee Roasters
nutbar | wall | white | #17171a | J | nutbar
Local Public Eatery* | wall | black | #ffffff | N | Local | Public Eatery
Pi Co.* | wall | black | #ffffff | M | Pi Co. | Pizza Bar
Illy*, illy caff* | box | #cc1f2a | #ffffff | J | illy | caffè
Impact Kitchen* | wall | white | #17171a | MT
Pumpernickel's* | box | #6b1f2a | #ffffff | P

# groceries, corner shops, chemists, drink
INS Market* | box | #d0222c | #ffffff | MU | INS Market
International News* | box | #123f8c | #ffffff | AU | International News
Rabba* | box | #bd1f2c | #ffffff | S | Rabba | Fine Foods
7-Eleven*, 7 Eleven | box | #fdfcf8 | #0b7a45 | AU | 7-Eleven | | ink:7-=#d9262e bar:#f47b20,#0b7a45,#d9262e
Circle K* | box | #cc2229 | #ffffff | AU | Circle K | | bar:#f47b20
Hasty Market* | box | #ffd21f | #c21b22 | AUi | Hasty Market
Daisy Mart* | box | #1a57a8 | #ffffff | F | Daisy Mart
Gateway News*, Gateway on the Go* | box | #15509c | #ffffff | AU | Gateway | Newstands
Aisle 24* | band | #17171a | #ffffff | MU | Aisle 24 | Market
Metro | band | #c8142c | #ffffff | A | metro
Loblaws* | band | #d9531e | #ffffff | A | Loblaws
No Frills*, * No Frills, nofrills* | band | #ffd400 | #17171a | A | No Frills
Longo's* | band | #13472f | #ffffff | D | Longo's
Farm Boy* | band | #1e5a3b | #ffffff | P | Farm Boy
Sobeys* | band | #0c7a42 | #ffffff | A | Sobeys
FreshCo*, Freshco* | band | #0b7a40 | #ffffff | A | FreshCo
Food Basics* | band | #ffd400 | #0c6a3a | A | food basics
T&T Supermarket*, T&T | band | #0f8a45 | #ffffff | AU | T&T Supermarket | | zh+:大統華超級市場
H Mart* | band | #f8f7f2 | #cf1f2b | AU | H Mart | | sc:#17171a
Galleria* | band | #f8f7f2 | #cf1f2b | MU | Galleria | Supermarket
Independent CityMarket*, Your Independent* | band | #1b1b1d | #ffffff | A | Independent | CityMarket
Whole Foods* | band | #174a35 | #ffffff | S | Whole Foods | Market
Pusateri's* | gilt | gloss | #d3a64a | D | Pusateri's | Fine Foods
Dollarama* | box | #0c6a3b | #ffe600 | AU
Dollar Tree* | box | #14733f | #ffffff | AU
Bulk Barn* | box | #bf202a | #ffd84a | AU | Bulk Barn
LCBO* | band | #16382d | #f4f1e6 | CI | LCBO
The Beer Store*, Beer Store* | wall | charcoal | #ffffff | An | The Beer Store | | ink:Beer=#f58220
Wine Rack* | band | #5c1426 | #ffffff | D
The Wine Shop* | wall | black | #f1e3c2 | C
Shoppers Drug Mart*, Shoppers* | band | #d01f2c | #ffffff | AU | Shoppers Drug Mart
Rexall* | band | #14419a | #ffffff | M | Rexall
I.D.A.* | box | #fbfaf4 | #e35a1c | AU | I.D.A. | Pharmacy | sc:#1b4d9b
Guardian*, * Guardian | box | #0b6b4c | #ffffff | M | Guardian | Pharmacy
Healthy Planet* | band | #4a9b34 | #ffffff | F | Healthy Planet
Nutrition House* | band | #f8f7f2 | #2c7d3a | M
GNC | box | #17171a | #ffffff | AU | GNC
Popeye's Supplements* | box | #17171a | #ffd21f | N | Popeye's | Supplements

# banks
RBC* | box | #0b57a4 | #ffffff | A | RBC Royal Bank | | ink:RBC=#ffd84a bar:#ffd200 zh:皇家銀行
TD, TD Canada Trust*, TD Bank* | box | #2f9a3c | #ffffff | A | TD Canada Trust | | zh:道明銀行
Scotiabank | box | #cf1b24 | #ffffff | A | Scotiabank | | zh:豐業銀行
BMO, BMO Bank of Montreal*, Bank of Montreal* | band | #0a6cb0 | #ffffff | PU | BMO | Bank of Montreal | zh:滿地可銀行
BMO Nesbitt Burns* | band | #0a6cb0 | #ffffff | PU | BMO | Nesbitt Burns
BMO Insurance* | band | #0a6cb0 | #ffffff | PU | BMO | Insurance
CIBC* | band | #a51c37 | #ffffff | AE | CIBC | | zh:帝國商業銀行
National Bank* | band | #17171a | #ffffff | AN | National Bank | | bar:#d9262e
Meridian Credit Union* | band | #103b63 | #ffffff | M | Meridian
DUCA* | band | #122a57 | #ffffff | AU | DUCA | Credit Union
HSBC* | band | #f8f7f2 | #17171a | AU | HSBC | | bar:#d9262e zh+:滙豐
ICICI Bank* | band | #9c2a2f | #ffffff | M | ICICI Bank | | bar:#ee7a22
State Bank of India*, SBI Canada* | band | #22459a | #ffffff | M | SBI Canada Bank
BOC, Bank of China* | band | #f8f7f2 | #a71e2a | D | Bank of China | | zh+:中國銀行
Industrial and Commercial Bank*, ICBC* | band | #f8f7f2 | #b81c22 | AU | ICBC | | zh+:中國工商銀行
Desjardins* | band | #0d7f4b | #ffffff | M | Desjardins
Citibank* | band | #0d3c73 | #ffffff | M | Citibank
Simplii* | band | #d5127c | #ffffff | F | Simplii Financial
Wealthsimple* | wall | white | #232326 | P | Wealthsimple
easyfinancial* | box | #138a43 | #ffffff | F | easyfinancial
Money Mart* | box | #b3141f | #ffffff | D | Money Mart | Cheque Cashing
Western Union* | box | #17171a | #ffde1a | AU | Western Union
H&R Block* | box | #178a3f | #ffffff | AU | H&R Block | Tax Offices

# telephones, electronics
Rogers* | band | #c9202b | #ffffff | AU | Rogers
Bell | band | #0d55a0 | #ffffff | J | Bell
Telus* | band | #f8f7f2 | #4b286d | JU | Telus | | bar:#66bc29
Fido* | box | #ffd400 | #17171a | F | fido
Koodo* | box | #f8f7f2 | #d5127c | F | koodo | mobile
Freedom* | box | #ec6a1f | #ffffff | M | Freedom | Mobile
Virgin Plus*, Virgin Mobile* | box | #cc1a22 | #ffffff | SK | Virgin Plus
The Source* | box | #c4162a | #ffffff | AU | The Source
Best Buy* | band | #1746a8 | #ffffff | AN | Best Buy | | end:#ffe11a
Samsung* | wall | black | #ffffff | AE | Samsung
Google | wall | white | #4285f4 | J | Google
Canada Computers* | box | #c4162a | #ffffff | AU | Canada Computers | & Electronics
EB Games* | box | #17171a | #ffffff | AUi | EB Games
WirelessWave* | box | #6a2b8f | #ffffff | M | WirelessWave
Tbooth* | box | #0f8fd0 | #ffffff | F | Tbooth wireless
Henry's | band | #c8202a | #ffffff | S | Henry's | Photo · Video · Digital
Henry's Outlet* | band | #c8202a | #ffffff | S | Henry's | Outlet Centre

# post, parcels, copies, travel, cars
Canada Post*, * Canada Post, * Post Office | band | #c4202c | #ffffff | AU | Canada Post | Postes Canada | bar:#0f4f98
The UPS Store* | band | #40231a | #ffffff | M | The UPS Store | | bar:#ffb81c
FedEx* | band | #f8f7f2 | #4d1a86 | A | FedEx Office | | ink:Ex=#f26a1b;Office=#5b5e63
DHL* | box | #ffcb05 | #cf1022 | AEi | DHL | Express
Purolator* | band | #123c8c | #ffffff | AUi | Purolator | | bar:#d2232a
Penguin Pickup* | band | #17171a | #ffffff | M
Staples* | band | #c4122a | #ffffff | AN | Staples
The Printing House*, TPH* | wall | black | #ffffff | AU | TPH | The Printing House
Kwik Kopy* | box | #15509c | #ffffff | AUi | Kwik Kopy | Printing
Flight Centre* | box | #cf1626 | #ffffff | A | Flight Centre
Active Green*  | box | #0b6b3a | #ffd84a | AU | Active Green + Ross | Tire & Automotive
Enterprise* | box | #0b6b45 | #ffffff | A | Enterprise | Rent-A-Car
Avis* | box | #c4122a | #ffffff | AEi | Avis
Budget* | box | #f8f7f2 | #1b3f8c | AU | Budget | | bar:#ee7a22
Hertz* | box | #ffd400 | #17171a | AUi | Hertz
Sixt* | box | #ee6414 | #ffffff | AU | Sixt | Rent a Car
Thrifty* | box | #1257a5 | #ffffff | Ai | Thrifty | Car Rental
Zipcar* | box | #5fae33 | #ffffff | F | zipcar
Petro-Canada* | box | #c8162a | #ffffff | A | Petro-Canada
Shell, Shell Select* | box | #ffd21f | #cc1f26 | M | Shell Select
Impark* | box | #15509c | #ffffff | AU | Impark | Parking

Marlin Travel* | box | #14509c | #ffffff | Ai | Marlin Travel

# health, fitness
GoodLife Fitness* | band | #c4202c | #ffffff | M | GoodLife | Fitness
F45* | band | #13224f | #ffffff | AU | F45 | Training | bar:#d2232a
Fit4Less* | band | #ffe11a | #17171a | AU | Fit4Less
Anytime Fitness* | band | #4c2a7a | #ffffff | AN | Anytime Fitness
Orangetheory* | band | #1b1b1d | #ff7a1c | JU | Orangetheory | Fitness
Planet Fitness* | band | #5a2a82 | #ffe11a | AX | Planet Fitness
Hone Fitness* | band | #17171a | #ffffff | AU | Hone Fitness
Crunch* | band | #17171a | #ffffff | AX | Crunch | Fitness
SoulCycle* | wall | white | #f2c40f | MU | SoulCycle
Spinco* | wall | white | #17171a | AE | Spinco
Barre3* | wall | white | #6a6d70 | J | barre3
Hakim Optical* | box | #14407f | #ffffff | AU | Hakim Optical
Altima Dental* | wall | white | #0f6fae | M | Altima Dental
LensCrafters* | band | #14407f | #ffffff | J | LensCrafters
Specsavers* | band | #0b7a45 | #ffffff | A | Specsavers
Clearly | wall | white | #0f3f55 | F | clearly

# clothes, home, everything
Winners* | wall | charcoal | #ffffff | JT | Winners
Cineplex* | wall | black | #ffffff | AU | Cineplex
The Ballroom* | wall | black | #ffffff | An | The Ballroom
Spring Sushi* | wall | charcoal | #ffffff | SL | Spring Sushi
HomeSense* | band | #c7401f | #ffffff | JT | HomeSense
Marshalls* | band | #1b3f8c | #ffffff | J | Marshalls
Canadian Tire* | wall | white | #d3202c | AU | Canadian Tire
IKEA* | band | #0f559f | #ffd21f | AE | IKEA
Uniqlo* | band | #dd1a22 | #ffffff | AU | Uniqlo
Muji* | wall | white | #7f1728 | AE | Muji | | zh+:無印良品
Miniso* | band | #d8232b | #ffffff | A | Miniso | | zh+:名創優品
H&M* | wall | white | #cc1a24 | SKi | H&M
Zara | wall | white | #17171a | C
Gap, GapKids* | band | #14284f | #ffffff | C | Gap
Old Navy* | band | #14315f | #ffffff | AU
Nike* | wall | black | #ffffff | AXi | Nike
Adidas* | wall | black | #ffffff | J | adidas
New Balance* | wall | black | #ffffff | AUi
Foot Locker* | band | #17171a | #ffffff | A | Foot Locker
Sport Chek* | band | #c4162a | #ffffff | AUi | Sport Chek
Running Room* | band | #c4202c | #ffffff | AUi | Running Room
Lululemon*, lululemon athletica | wall | white | #c8142c | F | lululemon
Aldo* | wall | black | #ffffff | MT | Aldo
Browns* | wall | black | #ffffff | MT | Browns
Call It Spring* | wall | white | #e2568c | J | call it spring
Little Burgundy* | wall | walnut | #f4efe2 | D | Little Burgundy
Simons, La Maison Simons* | wall | white | #17171a | M | Simons
Roots* | wall | walnut | #f4efe2 | P | Roots
MEC* | band | #1f5a3c | #ffffff | AE | MEC
Patagonia* | wall | walnut | #ffffff | D | patagonia
Arc'teryx* | wall | black | #ffffff | AE | Arc'teryx
Fjällräven* | wall | walnut | #ffffff | M | Fjällräven
Aritzia* | wall | white | #17171a | C | Aritzia
Club Monaco* | wall | black | #ffffff | C | Club Monaco
Harry Rosen* | wall | black | #f4efe2 | C | Harry Rosen
Brooks Brothers* | gilt | gloss | #d3a64a | SB | Brooks Brothers
Moores* | band | #14264d | #ffffff | CI | Moores | Clothing for Men
Tip Top* | wall | black | #ffffff | MT | Tip Top
Indochino* | wall | black | #ffffff | JT | Indochino
Banana Republic* | wall | black | #ffffff | C | Banana Republic
Calvin Klein* | wall | white | #17171a | J | Calvin Klein
Urban Outfitters* | wall | black | #ffffff | A | Urban Outfitters
Urban Planet* | wall | black | #ffffff | AE | Urban Planet
Garage | wall | white | #17171a | A | GARAGE
Bluenotes* | band | #14315f | #ffffff | AN | Bluenotes
Dynamite | wall | black | #ffffff | MT
Reitmans* | wall | white | #17171a | J
Dr. Martens* | wall | black | #ffd21f | S | Dr. Martens
Stüssy* | wall | white | #17171a | SD | Stüssy
Brandy Melville* | wall | white | #17171a | SB | Brandy Melville
Joe Fresh* | wall | white | #ee6414 | J | Joe Fresh
Hudson's Bay* | gilt | gloss | #d3a64a | C | Hudson's Bay
Oakley* | wall | black | #ffffff | AEi | Oakley
Swarovski* | wall | white | #2a4c74 | MT | Swarovski
Pandora* | wall | white | #17171a | MT | Pandora
Peoples* | band | #14264d | #ffffff | C | Peoples | Jewellers
Sephora* | wall | black | #ffffff | MT | Sephora
MAC, MAC Cosmetics* | wall | black | #ffffff | JT | MAC
Lush, Lush Fresh Handmade*, Lush Cosmetics* | wall | black | #ffffff | HU | Lush | Fresh Handmade Cosmetics
Kiehl's* | board | #f3efe2 | #17171a | SB | Kiehl's | Since 1851 | edge:pin
Saje* | wall | white | #4a6a4e | MT | Saje | Natural Wellness
The Body Shop* | band | #12493a | #ffffff | M | The Body Shop
Bath & Body Works* | band | #f8f7f2 | #1f4f8c | C | Bath & Body Works
L'Occitane* | band | #f0b52a | #2a2118 | C | L'Occitane | en Provence
Aesop* | wall | cream | #17171a | J | Aesop
Indigo*, IndigoSpirit | band | #1c2c55 | #ffffff | P | Indigo
Michaels | wall | white | #c4162a | S | Michaels
DeSerres* | band | #c4162a | #ffffff | M | DeSerres
Structube* | wall | black | #ffffff | M | Structube
EQ3* | wall | white | #17171a | A | EQ3
BoConcept* | wall | black | #ffffff | M | BoConcept
Design Within Reach* | wall | white | #c8202a | A | Design Within Reach
The Brick | band | #c4162a | #ffffff | AU | The Brick
Sleep Country* | band | #14509c | #ffffff | F | Sleep Country
Casper* | wall | white | #1c3a78 | D | Casper
Umbra* | wall | white | #d5127c | F | umbra
Value Village* | band | #c4202c | #ffffff | AU | Value Village
Home Hardware* | box | #c4162a | #ffffff | AU | Home Hardware
Pet Valu* | box | #0f7a3d | #ffffff | M | Pet Valu
Kitchen Stuff Plus* | band | black | #ffffff | AX | Kitchen Stuff Plus
Global Pet Foods* | box | #14603c | #ffffff | M | Global Pet Foods
Stag Shop* | box | #17171a | #e2382e | AU | Stag Shop
Spirit Halloween* | box | #17171a | #f47b20 | W | Spirit | Halloween | sc:#8d4fc0
Disney Store* | band | #1b3f8c | #ffffff | SB | Disney Store
Lego, Lego Store, The Lego Store | box | #d9262e | #ffe11a | FU | Lego

# cannabis
Value Buds* | band | #17171a | #ffffff | AU | Value Buds
Canna Cabana* | wall | black | #ffffff | S | Canna Cabana
Spiritleaf* | wall | white | #1c3a55 | M | Spiritleaf
One Plant* | wall | white | #2c6a44 | M | One Plant | Cannabis
Hunny Pot*, The Hunny Pot* | band | #17171a | #f5c118 | AU | The Hunny Pot | Cannabis Co.
Tokyo Smoke* | wall | black | #f4efe2 | JT | Tokyo Smoke

# offices of state and houses
Toronto's First Post Office, First Toronto Post Office | board | #f1ead6 | #1d2c4a | C | Toronto's First Post Office | 1833 | edge:pin
ServiceOntario* | wall | white | #17171a | M | ServiceOntario
Passport Canada* | wall | white | #17171a | A | Passport Canada | Passeport Canada
Canada Revenue Agency* | wall | white | #17171a | A | Canada Revenue Agency | Agence du revenu du Canada
Toronto Public Library* | band | #14509c | #ffffff | A | Toronto Public Library
RE/MAX* | band | #f8f7f2 | #17418c | AU | RE/MAX | | ink:RE/=#cf1f2b
Royal LePage* | band | #c4162a | #ffffff | D | Royal LePage | Real Estate Services
Coldwell Banker* | band | #14284f | #ffffff | C | Coldwell Banker
Engel & V* | wall | white | #17171a | MT | Engel & Völkers
WeWork* | wall | black | #ffffff | M | wework
Regus* | wall | white | #c8202a | M | Regus

# dining rooms and bars with several houses
The Keg* | wall | walnut | #ffffff | PU | The Keg | Steakhouse + Bar
Jack Astor's* | box | #c4242b | #ffffff | AN | Jack Astor's | Bar & Grill
Hooters* | wall | white | #ec6a1a | FU | Hooters
Milestones* | wall | black | #f4efe2 | JT | Milestones
Moxies*, Moxie's* | wall | black | #ffffff | MT | Moxies
Earls* | wall | black | #ffffff | MU | Earls | Kitchen + Bar
Joey * | wall | black | #ffffff | AE | Joey
Cactus Club* | wall | black | #ffffff | JT | Cactus Club | Cafe
Scaddabush* | wall | charcoal | #ffffff | SD | Scaddabush | Italian Kitchen & Bar
Swiss Chalet* | box | #c4202c | #ffffff | S | Swiss Chalet | Rotisserie & Grill
Red Lobster* | wall | walnut | #e2382e | SL | Red Lobster
The Old Spaghetti Factory*, Old Spaghetti Factory* | board | #5a1618 | #f0cf7c | W | The Old Spaghetti Factory | | edge:ticket
Denny's* | box | #ffd21f | #cc1f26 | F | Denny's
Cora * | box | #ffcf33 | #2a4f9c | SP | Cora | Breakfast and Lunch
Sunset Grill* | box | #d5481f | #ffffff | S | Sunset Grill | All Day Breakfast
Eggsmart* | box | #f8b51c | #ffffff | F | Eggsmart
eggspectation* | wall | black | #f3b229 | J | eggspectation
Elephant & Castle* | board | #4f171b | #ecd08c | P | Elephant & Castle | Pub & Restaurant | edge:double
The Fox & Fiddle*, Fox & Fiddle* | board | #13241b | #e9d092 | P | The Fox & Fiddle | | edge:double
Firkin on * | board | #17352a | #ecd08c | P | | Pub | edge:double
The Friar and Firkin, The Friar & Firkin | board | #17352a | #ecd08c | P | | Pub | edge:double
Shoeless Joe's* | board | #5a1a20 | #f3e6cb | L | Shoeless Joe's | Sports Grill | edge:band
3 Brewers*, Les 3 Brasseurs* | board | #17171a | #e3b64e | AB | 3 Brewers | Restaurant · Brewery | edge:pin
Hard Rock Cafe* | neon | #101014 | #ffcf3a | S | Hard Rock Cafe | Toronto
Kinton Ramen* | wall | black | #ffffff | AU | Kinton Ramen
Kinka Izakaya* | wall | black | #ffffff | B | Kinka Izakaya
Sansotei Ramen*, Sansotei | wall | black | #ffffff | MU | Sansotei Ramen | | zh+:三草亭
Hokkaido Ramen Santouka*, Santouka* | band | #a51c22 | #ffffff | CI | Santouka | Hokkaido Ramen | zh+:山頭火
Ajisen* | band | #b81c22 | #ffffff | R | Ajisen Ramen | | zh+:味千拉麵
Gyu-Kaku* | wall | black | #ffffff | CI | Gyu-Kaku | Japanese BBQ | zh+:牛角
Haidilao* | band | #c4181f | #ffffff | M | Haidilao Hot Pot | | zh+:海底撈火鍋
Ikkousha* | wall | black | #ffffff | CI | Ikkousha Ramen | | zh+:一幸舎
Touhenboku* | wall | walnut | #f4efe2 | CI | Touhenboku Ramen | | zh+:唐変木
Yin Ji Chang Fen* | band | #b3141c | #f7d774 | CI | Yin Ji Chang Fen | | zh+:銀記腸粉
Congee Queen* | band | #a5181f | #f7d774 | CI | Congee Queen | | zh+:皇后名粥
Benihana* | wall | black | #e2382e | R | Benihana
Ruth's Chris* | wall | walnut | #ffffff | PU | Ruth's Chris | Steak House

# places everybody in town knows
Horseshoe Tavern*, The Horseshoe* , Legendary Horseshoe* | neon | #0d0d10 | #ff3a3f | SG | Horseshoe Tavern | Since 1947 | sc:#ffd8a6
Rivoli, The Rivoli | board | #17171a | #f3ede0 | H | Rivoli | | edge:none
Rivoli Pool Hall | board | #17171a | #f3ede0 | H | Rivoli | Pool Hall | edge:none
Cameron House*, The Cameron House* | board | #1c4f7a | #f6c945 | L | Cameron House | Live Music | edge:band
The Black Bull*, Black Bull* | gilt | gloss | #d3a64a | PU | Black Bull | Tavern
The Rex, The Rex Hotel*, The Rex Jazz*, Rex Hotel* | neon | #0f0d10 | #ff4a45 | B | The Rex | Hotel · Jazz & Blues Bar | sc:#59b8ff
Zanzibar* | bulb | #7a1016 | #f5cf5a | L | Zanzibar | Tavern
Senator Restaurant, The Senator* | neon | #1a1012 | #ff4038 | R | The Senator | Restaurant | sc:#ffd8a6
Fran's* | neon | #14110f | #ff3b38 | SP | Fran's | Open 24 Hours | sc:#ffd8a6
El Furniture Warehouse* | wall | white | #17171a | N | El Furniture Warehouse
Queen Street Warehouse * | wall | black | #ffffff | N
The Yonge St Warehouse *, The Yonge Street Warehouse * | wall | black | #ffffff | N
Steve's Music* | board | #17171a | #ffffff | N | Steve's Music Store | | edge:none
Grossman's Tavern* | board | #143a2b | #f2ead0 | L | Grossman's | Tavern | edge:pin
Peter Pan Bistro* | neon | #111013 | #ffd8a6 | SG | Peter Pan | Bistro | sc:#ff5a4a
Queen Mother Cafe* | board | #6a1a20 | #f0d48a | P | Queen Mother | Café | edge:double
Barberian's* | neon | #15100e | #ff4a36 | SG | Barberian's | Steak House | sc:#ffd8a6
The Old Mill* | gilt | gloss | #d3a64a | PU
The Imperial Pub*, Imperial Pub* | board | #14233f | #f0dfb4 | PU | Imperial Pub | Since 1944 | edge:double
C'est What* | board | #1f2a22 | #e9d9b0 | Lm | C'est What? | | edge:pin
Jazz Bistro* | neon | #101016 | #6fb4ff | R | Jazz Bistro
The Reservoir Lounge*, The Resevoir Lounge* | neon | #120f14 | #ff6a3a | R | Reservoir Lounge
Massey Hall* | neon | #17100f | #ff3a34 | PU | Massey Hall
Sonic Boom* | band | #17171a | #ffd21f | X | Sonic Boom | Records
BMV* | box | #ffd21f | #cc1f26 | AU | BMV | Books
Silver Snail* | board | #20242a | #cfd4d8 | R | Silver Snail | Comics & Café | edge:none
Kops Records* | board | #17171a | #f2c230 | L | Kops | Records | edge:none
401 Games* | box | #123c6e | #ffffff | N | 401 Games
Tom's Place* | board | #f3ede0 | #1c3c78 | L | Tom's Place | | edge:band
Courage My Love* | board | #7d2436 | #f7e2b8 | SK | Courage My Love | | edge:none
Sanagan's* | board | #f4efe2 | #a3202a | L | Sanagan's | Meat Locker | sc:#17171a edge:pin
Blackbird Baking* | board | #17171a | #f4efe2 | P | Blackbird | Baking Co. | edge:none
Global Cheese* | box | #f6c62a | #b81f26 | AU | Global Cheese
Cheese Magic* | box | #f8f4e4 | #1d5fa8 | SL | Cheese Magic
Moonbean* | board | #2a3a6a | #f2d98a | H | Moonbean | Coffee Company | edge:none
Rasta Pasta* | board | #11713a | #ffd21f | X | Rasta Pasta | | ink:PASTA=#e2382e edge:band
Jumbo Empanadas* | board | #c8391f | #fdf0d0 | S | Jumbo Empanadas | | edge:none
Lucky Moose* | box | #12803f | #ffe11a | AU | Lucky Moose | Food Mart | zh+:金牛城超市
Tap Phong* | box | #f8f4e4 | #c4161c | AU | Tap Phong | Trading Co.
Swatow* | box | #c4161c | #ffd84a | AN | Swatow Restaurant | | zh+:汕頭小食家
Dumpling House* | box | #ffd32e | #c4161c | AU | Dumpling House
King's Noodle* | box | #f8f4e4 | #c4161c | AN | King's Noodle | Restaurant
Downtown Camera* | wall | black | #ffffff | AU | Downtown Camera
Above Ground Art* | board | #1d1d20 | #f6c945 | O | Above Ground | Art Supplies | edge:none
Malabar* | gilt | gloss | #d3a64a | D | Malabar
Salad King* | wall | black | #ffffff | AU | Salad King | Thai Cuisine
Pai, Pai Downtown*, Pai Northern* | wall | walnut | #f4efe2 | HU | Pai | Northern Thai Kitchen
Khao San Road* | wall | black | #ffffff | N | Khao San Road
Terroni* | wall | black | #ffffff | JT | Terroni
Pizzeria Libretto* | wall | black | #ffffff | C | Pizzeria Libretto
Fresh, Fresh Kitchen* | wall | white | #4e9a2d | F | Fresh | Kitchen + Juice Bar
Byblos* | wall | walnut | #e9d4a0 | JT | Byblos
Bymark* | halo | black | #d5d7da | MT | Bymark
Carousel Bakery* | board | #f4e6c4 | #a3202a | S | Carousel Bakery | | edge:pin
Paddington's Pump* | board | #1b3a2a | #f0dfb4 | P | Paddington's Pump | | edge:double
The Flatiron, Flatiron, The Flatiron & Firkin, The Flatiron and Firkin | board | #16301f | #ecd08c | PU | The Flatiron | Firkin Pub | edge:double
P.J. O'Brien* | board | #12402c | #e8c872 | P | P.J. O'Brien | Irish Pub & Restaurant | edge:double
Scotland Yard* | board | #16254a | #e8c872 | PU | Scotland Yard | Pub | edge:double
Betty's* | neon | #101013 | #ff5fa8 | SG | Betty's
The Bovine Sex Club*, Bovine Sex Club* | neon | #0c0c0e | #ff3a4f | N | Bovine Sex Club
Velvet Underground* | neon | #0e0a10 | #c763ff | JU | Velvet Underground
The Drake* | wall | black | #ffffff | N
# hotels
Bisha Hotel* | wall | black | #d8b46a | JT | Bisha | Hotel & Residences
SoHo Hotel, SoHo Metropolitan* | wall | charcoal | #f3efe4 | JT | SoHo Metropolitan | Hotel
Bond Place Hotel | box | #17396e | #ffffff | MU | Bond Place | Hotel
Chelsea Hotel* | wall | charcoal | #ffffff | P | Chelsea Hotel | Toronto
One King West* | wall | stone | #6a4a24 | CI | One King West | Hotel & Residence
Hotel Le Germain, Le Germain Hotel* | wall | charcoal | #e9e6df | JT | Le Germain | Hotel
Delta Hotels* | wall | white | #1c1c1f | JT | Delta | Hotels · Marriott
DoubleTree by Hilton* | wall | white | #1f2c55 | D | DoubleTree | by Hilton
Hilton Toronto, Hilton * | wall | navy | #ffffff | M | Hilton
Hyatt Regency* | wall | charcoal | #ffffff | JT | Hyatt Regency
Residence Inn* | band | #7a1f2b | #ffffff | P | Residence Inn | by Marriott
The Omni King Edward Hotel, Omni King Edward* | gilt | oxblood | #d9ae55 | CI | The King Edward | An Omni Hotel
Holiday Inn Express* | band | #1b4c9b | #ffffff | SG | Holiday Inn | Express | sc:#8fd05a
Holiday Inn* | band | #0f7a43 | #ffffff | SG | Holiday Inn
Novotel* | wall | navy | #ffffff | AE | Novotel
Le Méridien* | wall | black | #ffffff | JT | Le Méridien
Shangri-La* | wall | stone | #8a6a2c | CI | Shangri-La
RIU Plaza* | wall | white | #c8102e | AE | RIU Plaza
Cambridge Suites* | wall | forest | #f3ead2 | P | Cambridge Suites | Hotel
The Strathcona Hotel*, Strathcona Hotel | box | #14233f | #ffffff | P | Strathcona | Hotel
Hotel Victoria | gilt | oxblood | #d9ae55 | P | Hotel Victoria
Hotel Ocho | wall | black | #f08a24 | O | Hotel Ocho
Saint James Hotel* | wall | navy | #ffffff | CI | Saint James | Hotel
Ace Hotel* | wall | bronze | #f4e7c9 | AE | Ace Hotel
The Beverley Hotel* | wall | black | #ffffff | JT | The Beverley | Hotel
# theatres, halls, museums
Ed Mirvish Theatre | bulb | #17110f | #f8d572 | PU | Ed Mirvish | Theatre
Elgin & Winter Garden *, Elgin and Winter Garden * | bulb | #6b1016 | #ffd978 | E | Elgin | & Winter Garden Theatres
Royal Alexandra Theatre, Royal Alexandra* | bulb | #10261c | #f3d27a | CI | Royal Alexandra | Theatre
Princess of Wales Theatre, Princess of Wales* | bulb | #2a1030 | #f6dca0 | CI | Princess of Wales | Theatre
Meridian Hall* | wall | charcoal | #ffffff | JT | Meridian Hall
Four Seasons Centre* | wall | alu | #17171a | JT | Four Seasons Centre | for the Performing Arts
Roy Thomson Hall | wall | alu | #1d1d20 | JT | Roy Thomson Hall
St. Lawrence Centre* | wall | grey | #ffffff | AU | St. Lawrence Centre | for the Arts
Harbourfront Centre* | band | #0d6ea8 | #ffffff | A | Harbourfront Centre | Theatre
Imagine Cinemas* | band | #18181b | #ffffff | MU | Imagine | Cinemas
TIFF Lightbox, TIFF Bell Lightbox | wall | black | #ffffff | A | TIFF | Lightbox
The Second City | wall | black | #ffffff | PU | The Second City
Yuk Yuk's* | wall | black | #ffd21f | T | Yuk Yuk's
Bad Dog Theatre* | wall | black | #ffc220 | N | Bad Dog | Theatre Co.
Hockey Hall of Fame | band | #0e2a52 | #ffffff | MU | Hockey Hall of Fame
Little Canada | wall | charcoal | #f0502e | AX | Little Canada
Museum of Illusions* | band | #17171b | #ffffff | MU | Museum of Illusions
Textile Museum* | wall | white | #17171a | A | Textile Museum | of Canada
Art Gallery of Ontario | wall | alu | #17171a | A
Campbell House* | board | #16261f | #e8d9a8 | D | Campbell House | Museum · 1822 | edge:double
George Brown College* | band | #1c3f7c | #ffffff | D | George Brown | College
# more chains of the city
Industrial and Commercial Bank of China, ICBC* | band | #b8000f | #ffffff | A | ICBC | | zh+:中国工商银行
Mark's | wall | black | #ffffff | M | Mark's
Eataly* | wall | white | #1a1a1c | JU | Eataly
Knix | wall | white | #17171a | M | Knix
Icebreaker | wall | black | #ffffff | A | icebreaker
Fit Factory* | wall | black | #ffffff | AX | Fit Factory | Fitness
Pür & Simple | box | #fbfaf5 | #3a2f55 | J | Pür & Simple | Breakfast & Brunch
Planta Queen* | wall | forest | #f3e9d2 | JT | Planta Queen
Topcuts | band | #1e3f8c | #ffffff | M | Topcuts
CrossFit* | wall | black | #ffffff | AX
Equinox | wall | black | #ffffff | JT | Equinox
QB House | band | #ffffff | #17171a | MU | QB House
Timbuk2 | wall | black | #ffffff | AU
Club Med* | band | #ffffff | #1a4c9c | M | Club Med
Reigning Champ | wall | white | #17171a | AN
Lids | wall | black | #ffffff | AE
Paris Saint Germain, Paris Saint-Germain* | band | #0b2350 | #ffffff | MU | Paris Saint-Germain | | bar:#d5202e
Moscot | box | #ffd400 | #17171a | N | Moscot
Beauty Supply Outlet | band | #17171a | #ffffff | MU | Beauty Supply | Outlet
Ever New | wall | white | #17171a | C
Chotto Matte* | wall | black | #ffffff | JT | Chotto Matte
Mofer Coffee | wall | black | #ffffff | MT | Mofer | Coffee
Canada Gifts* | box | #ffffff | #d0202e | AU | Canada Gifts | T-shirts · Souvenirs | bar:#d0202e
New York News* | box | #1b3f8a | #ffffff | AN | New York News | Smoke & Gifts
Spaces | wall | white | #17171a | M | Spaces
Cafe Landwer* | wall | black | #ffffff | D | Cafe Landwer | Since 1919
Kibo Sushi* | wall | black | #ffffff | O | Kibo Sushi House
Ali Baba's* | box | #d5202b | #ffe14d | T | Ali Baba's | Middle Eastern Cuisine | sc:#ffffff
Gabby's* | band | #15442b | #ffffff | L | Gabby's | Bar & Grill | sc:#e8b43c
Hothouse Restaurant*, Hothouse * | wall | black | #f29a2e | O | Hothouse | Restaurant & Bar
Beertown* | wall | black | #ffffff | N | Beertown | Public House
Gyubee* | wall | black | #ffffff | O | Gyubee | Japanese Grill
Phở Hưng, Pho Hung* | box | #ffffff | #d0202e | AN | Phở Hưng | Vietnamese Cuisine
The Mobile Shop | band | #e4002b | #ffffff | A | The Mobile Shop
What a Bagel* | box | #ffffff | #d0202e | S | What a Bagel
My Roti Place* | wall | black | #f7a823 | F | My Roti Place
The Burrito Bros | box | #ffcf2e | #b3201f | T | Burrito Bros
McVeigh's* | board | #12402a | #e9c768 | P | McVeigh's | Irish Pub | edge:double
Sud Forno* | wall | white | #17171a | JT | Sud Forno
La Bettola* | wall | charcoal | #f3ead2 | D | La Bettola | di Terroni
Impact, Impact Kitchen | wall | white | #17171a | MT | Impact Kitchen
Mister Pharmacist* | box | #ffffff | #12754a | M | Mister Pharmacist | Compounding · Vaccines
Hailed Coffee | wall | black | #ffffff | JT
Burdock Brewery*, Burdock* | board | #f1ead8 | #24302a | D | Burdock | Brewery | edge:none
Mystic Muffin | box | #f7e36b | #6a2c86 | SK | Mystic Muffin
Hong Shing* | box | #c9151e | #ffd86b | AN | Hong Shing | Chinese Restaurant | zh+:康城
# places the lists of the City brought along
Kit and Ace | wall | white | #17171a | A | Kit and Ace
Mango | wall | black | #ffffff | PU | Mango
Columbus Café*, Columbus Cafe* | wall | black | #ffffff | MU | Columbus | Café & Co
Basil Box* | band | #5f9e3c | #ffffff | M | Basil Box
Roywoods* | wall | black | #f6c11f | AX | Roywoods | Patties & Jerk
Shah's Halal Food* | box | #c8202b | #ffd93b | AU | Shah's | Halal Food | sc:#ffffff
La Durée*, Ladurée* | board | #a9c3a3 | #6d5120 | C | Ladurée | Paris | edge:double
maman | wall | white | #2c4a7c | D | maman
Aux Merveilleux* | wall | black | #e9d4a0 | CI | Aux Merveilleux | de Fred
Nene Chicken* | box | #ffd400 | #17171a | X | Nene Chicken
Craft Beer Market | wall | black | #ffffff | N | Craft | Beer Market
Real Sports | wall | black | #ffffff | AX | Real Sports
Scotiabank Theatre* | wall | black | #ec111a | A | Scotiabank Theatre
Barry's | wall | black | #ffffff | AX | Barry's
Papa Johns*, Papa John's* | wall | white | #c8102e | AX | Papa Johns | Pizza | sc:#00703c
Mamma's Pizza* | box | #ffffff | #c8202b | S | Mamma's Pizza | | bar:#157a43
Maker Pizza | wall | black | #ffffff | AX | Maker Pizza
General Assembly* | wall | white | #17171a | AX | General Assembly | Pizza
InterContinental* | wall | black | #f3ead2 | D | InterContinental | Toronto Centre
Radisson Blu* | wall | black | #ffffff | D | Radisson Blu | | ink:Blu=#49b1e6
Sheraton Centre* | wall | black | #ffffff | D | Sheraton Centre | Toronto Hotel
The Ritz-Carlton*, Ritz-Carlton* | gilt | gloss | #d3a64a | CI | The Ritz-Carlton
The St. Regis*, St. Regis* | gilt | gloss | #d3a64a | CI | The St. Regis | Toronto
Black Market, Black Market Vintage | wall | black | #ffffff | N | Black Market | Vintage Clothing
Egg Club* | box | #ffd23c | #17171a | T | Egg Club
OEB Breakfast* | wall | black | #f6b21b | M | OEB | Breakfast Co.
Fiftylan* | band | #1f55a5 | #ffd93b | AU | Fiftylan | | zh+:五十嵐
Happy Lamb Hot Pot* | band | #b3121d | #ffffff | M | Happy Lamb | Hot Pot | zh+:快乐小羊
Chongqing Liuyishou* | band | #a50f17 | #f7d98a | CI | Liuyishou | Chongqing Hotpot | zh+:刘一手火锅
Zhang Liang* | band | #c8161d | #ffffff | AU | Zhang Liang | Malatang | zh+:张亮麻辣烫
Main Drug Mart* | box | #ffffff | #c8202b | AU | Main Drug Mart | | bar:#1d4fa0
Kodak Lens* | box | #ffc20e | #d0202e | A | Kodak Lens | Vision Centre
Hy's * | gilt | gloss | #d3a64a | D | Hy's | Steakhouse & Cocktail Bar
e11even | wall | black | #ffffff | J | e11even
Harbour Sixty* | gilt | gloss | #d3a64a | CI | Harbour Sixty | Steakhouse
Mott32*, Mott 32* | wall | black | #d8b063 | D | Mott 32
Black+Blue | wall | black | #ffffff | M | Black + Blue
`;

const HEX = /^#[0-9a-f]{6}$/i, exact = new Map<string, Look>(), starts: [string, Look, boolean][] = [], ends: [string, Look][] = [], placed: [string, Look][] = [];
for (const row of [...TABLE.split('\n'), ...DISTRICTS.flatMap((d) => d.signs)]) {
  if (!row.trim() || row.startsWith('#')) continue; const [names, make, bg, fg, type, text, sub, more] = row.split('|').map((q) => q.trim()) as [string, Make, string, string, string, string?, string?, string?], own = TYPES[type] ?? TYPES[type.replace(/i$/, '')]; if (!own || !fg) throw new Error(`brands.ts: ${row}`);
  const list = names.split(/\s*,\s*(?![A-Z]\.)/), first = list[0]!.replace(/\*/g, '').trim(), look: Look = { key: first, make: (make as string) === 'halo' ? 'wall' : make, bg, fg, face: TYPES[type] ? own : { ...own, it: true }, text: text || (list.some((n) => / \*$/.test(n)) ? '' : first), ...(sub ? { sub } : {}) };
  for (const m of (more ?? '').matchAll(/(\w+\+?):((?:[^:]|:(?!\S))+?)(?=\s+\w+\+?:|$)/g)) {
    const [, k, v] = m as unknown as [string, string, string]; if (k === 'zh' || k === 'zh+') { look.zh = v; look.zhAll = k === 'zh+'; } else if (k === 'bar') look.bar = v.split(','); else if (k === 'disc') look.disc = v.split(',') as [string, string]; else if (k === 'ink') look.ink = v.split(';').map((q) => q.split('=') as [string, string]); else if (k === 'edge') look.edge = v as BorderKind; else if (k === 'at') look.at = v.split(';').map(Number) as [number, number]; else if (k === 'up') look.up = +v; else if (k === 'out') look.out = +v; else if (k === 'bare') look.bare = true; else if (/^(top|rim|line|end|check|sc)$/.test(k)) (look as unknown as Record<string, string>)[k] = v; else throw new Error(`brands.ts: ${k} in ${row}`);
  }
  for (const c of [look.fg, look.sc, look.top, look.rim, look.line, look.end, look.check, ...(look.bar ?? []), ...(look.ink ?? []).map((q) => q[1])]) if (c && !HEX.test(c)) throw new Error(`brands.ts: colour ${c} in ${row}`);
  if (look.at) { look.key = `${first}@${look.at.join()}`; for (const n of list) placed.push([squash(n.replace(/\*/g, '')), look]); continue; }
  for (const n of list) { const q = squash(n.replace(/\*/g, '')); if (/^\*/.test(n)) ends.push([q, look]); else if (/\*$/.test(n)) { starts.push([q, look, / \*$/.test(n)]); if (/ \*$/.test(n)) exact.set(q, look); } else exact.set(q, look); }
}
starts.sort((a, b) => b[0].length - a[0].length);
/** The look of a chain or a known place; nothing for all others. Where the shop stands decides if one address has a sign of its own. */
export function lookOf(name: string, x?: number, z?: number): Look | undefined {
  const s = squash(name); if (!s) return undefined; if (x !== undefined && z !== undefined) { const own = placed.find(([q, l]) => s.startsWith(q) && Math.hypot(l.at![0] - x, l.at![1] - z) < 12); if (own) return own[1]; } const words = name.split(/[\s–—|:/,(-]+/); let n = 0; const stops = new Set(words.map((w) => (n += squash(w).length))); // where words end in the squashed name
  return exact.get(s) ?? starts.find(([q, , whole]) => s.startsWith(q) && (!whole || stops.has(q.length)))?.[1] ?? ends.find(([q]) => s.endsWith(q))?.[1];
}
export const isBody = (c: string): c is Body => !HEX.test(c);
export const LOOKS: readonly Look[] = [...new Set([...exact.values(), ...starts.map((q) => q[1]), ...ends.map((q) => q[1]), ...placed.map((q) => q[1])])];
