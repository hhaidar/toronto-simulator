/**
 * What the signs say. Everything here is words: which names are chains (and must stay neutral), how a long name breaks
 * into a big line and a small line, what trade a shop is in, and invented names for filler units.
 */
import type { ShopKind, ShopRec } from '../../src/shared/city-types.ts';
import type { ShopType } from '../../src/shared/shops.ts';

export type Sub =
  | 'coffee' | 'tea' | 'bakery' | 'pizza' | 'burger' | 'sushi' | 'ramen' | 'noodle' | 'chinese' | 'dimsum' | 'korean' | 'viet' | 'thai'
  | 'indian' | 'mexican' | 'italian' | 'levant' | 'bbq' | 'seafood' | 'steak' | 'breakfast' | 'chicken' | 'icecream' | 'juice' | 'sandwich'
  | 'dining' | 'pub' | 'wine' | 'cocktail' | 'club' | 'hair' | 'barber' | 'nails' | 'spa' | 'tattoo' | 'cosmetics' | 'optical' | 'dental'
  | 'medical' | 'pharmacy' | 'convenience' | 'grocery' | 'variety' | 'phone' | 'computer' | 'camera' | 'vape' | 'cannabis' | 'books'
  | 'comics' | 'records' | 'games' | 'flowers' | 'jewelry' | 'shoes' | 'fashion' | 'vintage' | 'tailor' | 'sports' | 'bikes' | 'furniture'
  | 'kitchen' | 'hardware' | 'gallery' | 'print' | 'cleaners' | 'travel' | 'bank' | 'exchange' | 'law' | 'realty' | 'tax' | 'office' | 'gym'
  | 'yoga' | 'hotel' | 'theatre' | 'cinema' | 'pet' | 'gift' | 'liquor' | 'tobacco' | 'herbs' | 'school' | 'shop';

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const squash = (s: string) => fold(s).replace(/&/g, 'and').replace(/[^a-z0-9%]+/g, '');
export const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;

/** FNV-1a, so a shop keeps its design when unrelated shops come and go. */
export function hash(s: string, seed = 0): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

// ---- chains ---------------------------------------------------------------------------------------------------------
/** Brand names present in the map data: every branch gets the same sign. How the well-known ones look stands in brands.ts; the others are set in plain type and quiet colours. No emblem of any of them is drawn. */
const CHAINS = `Edible Arrangements|MEC|MEC Mountain Equipment Company|Design Within Reach|EQ3|Crumbl|Dave's Hot Chicken|BeaverTails|Nvidia|Deloitte|Dentsu|McKinsey & Company PriceMetrix|McLaren McCann|McCain|AON|UBS|Cathay Pacific|Equinox|Icebreaker|Illy|Umbra|OVO|Paris Saint Germain|Momofuku|Club Med|Orange Julius|Timbuk2|BoConcept|Purolator|Haidilao Hot Pot|H Mart|Pizzaville|Planta Queen|Pizzaiolo|Dark Horse Espresso Bar|Druxy's Famous Deli|Boxcar Social|Chotto Matte|Cafe Landwer|Canada Revenue Agency|Passport Canada|ServiceOntario|Hockey Hall of Fame|TIFF Lightbox|MuchMusic|MuchMusic/CTV|Bell Media|Yuk Yuk's|The Second City|Simons|Moscot|Kit Ace|Reigning Champ|Gateway Newsstands|Gateway on the Go|Marlin Travel|Kwik Kopy Design and Print|QB House|Workhaus|Spaces|Shangri-La|Ace Hotel Toronto|Ramada Plaza|Hotel Le Germain|Le Germain Hotel Toronto|The Omni King Edward Hotel|Bisha Hotel & Residences|Hotel Riu Plaza Toronto|La Prep|La Diperie|Tutti Frutti|eggspectation|Big Smoke Burger|Dunn's Famous|Elephant & Castle|Firkin on Yonge|The Fox & Fiddle|The Tilted Kilt|3 Brewers|Presotea|Tsujiri|Uncle Tetsu's Japanese|The Alley|Illuminarium|Mackenzie Investments|Definity Insurance|RSM Canada|Tata Consultancy Services|Paytm Labs+|Hyundai Capital|Carlson Wagonlit|Engel & Vockers|HomeLife First Realty Inc.|Industrial and Commercial Bank|The McDonald Family YMCA|Toronto Public Library|Canadian Football League|Kops Records|Atomy|Topcuts|Treats|Penguin Pickup|Mirvish Parking|IHalo Krunch|Spinco|Hone Fitness|Fit Factory Fitness|F45|Tim Hortons|Starbucks|Subway|TD|TD Canada Trust|TD Bank|RBC|RBC Royal Bank|Royal Bank|INS Market|CIBC|BMO|BMO Bank of Montreal|Bank of Montreal|Shoppers Drug Mart|Scotiabank|Canada Post|LCBO|Impark|Rogers|Rexall|Second Cup|McDonald's|Booster Juice|A&W|Aroma Espresso Bar|Chipotle|Chipotle Mexican Grill|Bell|Winners|Rabba|Rabba Fine Foods|Pizza Pizza|GoodLife Fitness|Dollarama|Baskin-Robbins|Thai Express|Popeyes|Popeyes Louisiana Kitchen|Harvey's|Freshii|Jugo Juice|Jimmy the Greek|Gateway Newstands|The UPS Store|Freedom Mobile|Circle K|Indigo|IndigoSpirit|Zipcar|St. Louis Bar & Grill|Timothy's|Timothy's World Coffee|Flight Centre|Telus|Aldo|Fat Bastard Burrito|Shanghai 360|Fido|Lululemon|lululemon athletica|South Street Burger|Chatime|Quesada|Quesada Burritos & Tacos|Burger King|HomeSense|Foot Locker|Hero Certified Burgers|Hasty Market|Jack Astor's|Shoeless Joe's|Longo's|Freshly Squeezed|The Printing House|TPH|NEO Coffee Bar|Krispy Kreme|National Bank|Villa Madina|State Bank of India|H&R Block|Uniqlo|Domino's|Domino's Pizza|CoCo|CoCo Fresh Tea & Juice|Miniso|Sephora|Best Buy|Best Buy Express|Petro-Canada|Cineplex|Metro|Farm Boy|Wine Rack|The Wine Shop|Marriott|Meridian Credit Union|Hakim Optical|Sunset Grill|Pita Land|Roots|F45 Training|Henry's|Teriyaki Experience|Milestones|Urban Outfitters|Bluenotes|Lush|Running Room|Panago|3 Brasseurs|Les 3 Brasseurs|Enterprise|Harry Rosen|Swarovski|New York Fries|Pita Pit|Active Green + Ross|RE/MAX|FedEx|FedEx Office|Manchu Wok|Garage|MAC Cosmetics|Kernels Popcorn|Kernels|Bourbon St. Grill|Oakley|EB Games|Aritzia|Altima Dental|The Keg|Stag Shop|Joey|IKEA|Moxie's|Moxies|I.D.A.|Cotti Coffee|Bulk Barn|Sushi Shop|Muji|DavidsTea|BoConcept|Gong Cha|Club Monaco|KFC|Adidas|Banana Republic|Real Fruit Bubble Tea|Burrito Boyz|Saje|Sport Chek|Call It Spring|Virgin Plus|Steve Madden|La Senza|Sunglass Hut|Sweet Jesus|Lids|Lindt|L'Occitane|Osmow's|Tumi|Google|Chick-fil-A|Shake Shack|Taco Bell|Tahini's|No Frills|Wendy's|Firehouse Subs|Shell|Canadian Tire|Econo Lodge|One Plant|Red Lobster|7-Eleven|Quiznos|Daisy Mart|Coffee Time|Boston Pizza|Scaddabush|Hooters|Apple Store|Apple|H&M|Brooks Brothers|Dairy Queen|Dairy Queen/Orange Julius|Joe Fresh|Holiday Inn|Holiday Inn Express|Mark's|Swiss Chalet|ICICI Bank|Fit4Less|Urban Planet|Citibank|Benihana|Curves|Sleep Country|Mr. Sub|Spiritleaf|Cultures|Ruth's Chris Steak House|Smoke's Poutinerie|Bentley|Cora|Koodo|Koodo Mobile|Yogen Fruz|Arc'teryx|Moores|Calvin Klein|Tip Top Tailors|Tip Top|DeSerres|The Old Spaghetti Factory|Old Spaghetti Factory|Pizza Nova|Healthy Planet|Money Mart|Royal LePage|Five Guys|The Burger's Priest|Eggsmart|Sobeys|Sobeys Urban Fresh|Coldwell Banker|Marshalls|Earls|Denny's|Beauty Supply Outlet|Desjardins|Church's Chicken|Patagonia|Anytime Fitness|LASIK MD|Gyu-Kaku|Global Pet Foods|Edo Japan|Pizza Hut|Sonder|McCafe|CrossFit|Mr. Greek|Thrifty|Purolator|Residence Inn|Kung Fu Tea|Little Burgundy|Addition Elle|Crunch Fitness|Coach|Disney Store|Boston Consulting Group|Wild Wing|MEC|Mountain Equipment Company|Brandy Melville|Fjallraven|Casper|Dr. Martens|Michaels|Toni & Guy|Western Union|Barre3|SoulCycle|Samsung|Aveda|Dynamite|Fossil|Johnston & Murphy|Reitmans|Skechers|Levi's|Nike|The Body Shop|Zara|Hugo Boss|Reiss|Loft|Abercrombie Kids|Abercrombie & Fitch|Le Chateau|Scotch & Soda|Bath & Body Works|Lucky Brand|Guess|Browns|Browns Shoes|Ann Taylor|Kiehl's|Marc Cain|Maje|Pink|Godiva|Godiva Chocolatier|Geox|American Eagle Outfitters|American Eagle|Footaction|Aerie|The Source|Purdys Chocolatier|Mrs. Fields|WirelessWave|Auntie Anne's|Tbooth Wireless|Rocky Mountain Chocolate Factory|Aesop|AllSaints|Mackage|Kate Spade|Kate Spade New York|Michael Kors|Stuart Weitzman|Williams-Sonoma|True Religion|Massimo Dutti|Ted Baker|Victoria's Secret|Armani Exchange|Soft Moc|SoftMoc|GNC|Pandora|Lacoste|Thomas Sabo|Peoples Jewellers|Trade Secrets|Nyx|claire's|Sbarro|Ecco|Hoka|Torrid|Ever New|LensCrafters|Gap|GapKids|Hollister|Zumiez|Journeys|Hot Topic|Nutrition House|Swatch|Cactus Club Cafe|Cactus Club|Jollibee|Spirit Halloween|Popeye's Supplements|Orangetheory Fitness|% Arabica|Salesforce|DHL|Nespresso|Sixt|Structube|Le Creuset|The Alley|Shuyi Tealicious|Chicha San Chen|bb.q Chicken|Nobu|Bento Sushi|New Balance|Avis|Budget|Jersey Mike's Subs|Jersey Mike's|Wetzel's Pretzels|Bailey Nelson|Stitch It|German Doner Kebab|Indochino|T&T Supermarket|Shell Select|Mary Brown's|Mary Brown's Chicken|Value Village|easyfinancial|Eataly|Canada Computers|Freshslice Pizza|Hertz|Guardian|RIU|RIU Plaza|Pur & Simple|St. Regis|Hilton|DoubleTree|Fairmont|Fairmont Royal York|Radisson Blu|Loblaws|Loblaws City Market|The Ritz-Carlton|Novotel|Hyatt Regency|Hyatt|Park Hyatt|Sherwin-Williams|BOC|Bank of China|Westin|The Westin Harbour Castle|InterContinental|Delta Hotels|Sheraton|Sheraton Centre|Staples|Stussy|Supreme|Footlocker|Nordstrom|Nordstrom Rack|Hudson's Bay|Saks Fifth Avenue|Holt Renfrew|Tesla|The Microsoft Store|Microsoft|Bank of America|HSBC|Tangerine|Tangerine Cafe|Simplii|Wealthsimple|WeWork|Regus|Staples Studio|Balzac's|Balzac's Coffee|Van Houtte|Pret A Manger|Dunkin'|Panera Bread|Five Below|Dollar Tree|Giant Tiger|Home Hardware|Pet Valu|PetSmart|Specsavers|Clearly|Warby Parker|Nando's|Paramount Fine Foods|Paramount|Freshco|FreshCo|Food Basics|Whole Foods Market|Pusateri's|Ajisen Ramen|Hokkaido Ramen Santouka|Santouka|Kinton Ramen|Kinka Izakaya|GEN Korean BBQ|Playa Bowls|Greco Pizza|241 Pizza|Mucho Burrito|Bar Burrito|barBURRITO|Mr. Lube|Oxford Learning|YMCA|Cineplex Cinemas|Cineplex Odeon|Imagine Cinemas|Landmark Cinemas|Hard Rock Cafe|Madison|Jack & Jones|Ardene|Stitches|Old Navy|Forever 21|COS|& Other Stories|Decathlon|Atmosphere|Sporting Life|Knix|Frank And Oak|Peace Collective|Tokyo Smoke|Canna Cabana|Value Buds|Fika|Superette|Ace Hill|The Beer Store|Beer Store|Cadillac Fairview`;
const CHAIN_SET = new Set(CHAINS.split('|').map(squash));
/** Chains with names ordinary enough that only an exact match counts. */
const LOOSE = [...CHAIN_SET].filter((c) => c.length >= 6 && !/^(garage|moores|metro|coach|cultures|curves|guess|browns|journeys|guardian|budget|indigo|enterprise|patagonia|madison|supreme|dynamite|fossil|pandora|bentley|thrifty|michaels|marshalls|atmosphere|stitches|superette|thealley|sushishop|paramount|benihana|milestones)$/.test(c));

export function isChain(name: string): boolean {
  const s = squash(name);
  if (CHAIN_SET.has(s)) return true;
  return LOOSE.some((c) => s.startsWith(c) && s.length - c.length < 22);
}

// ---- Chinese ----------------------------------------------------------------------------------------------------------
/** Chinese and Japanese names as mapped by OpenStreetMap contributors (name:zh, name:zh-Hant, name:ja). */
const ZH_MAPPED: Record<string, string> = {
  'Wah Too Seafood Restaurant': '華都海鮮飯店', 'Hong Shing Chinese Restaurant': '康城', "Ten Ren's Tea": '天仁茗茶', 'Canton Chili': '喜悅軒',
  'Lucky Moose Food Mart': '金牛城超市', 'People Hair Salon': '大众髮廊', 'Dim Sum King': '翠豪庭 海鮮酒家', 'Gong Cha': '貢茶',
  'GB Hand-Pulled Noodles': '國寶蘭州拉麵', Chatime: '日出茶太', 'Kai Wei Supermarket': '華隆超級市場', 'Hua Sheng Supermarket': '華盛超級市場',
  'Wok Theory': '新天虹', 'Yunshang Rice Noodle': '雲尚過橋米綫', Royaltea: '皇茶', 'The Alley': '鹿角巷', 'Street Grill Bar': '酒街串巷',
  "Grandma's Kitchen": '阿婆私房菜', 'Grandma’s Kitchen': '阿婆私房菜', 'Shuyi Tealicious': '書亦燒仙草', 'Chicha San Chen': '吃茶三千', 'Asian Legend': '味香村',
  "Yang's Braised Chicken Rice": '黃燜雞米飯', 'Good Bro Catering': '好兄弟小锅烀饼', 'More than Noodles Authentic Chinese Food & B.B.Q.': '渝秦味',
  'Annie Hair': '浪发廊', 'House of Gourmet': '滿庭芳', 'Chengdu Street Food': '苍蝇馆子', 'Yue Lai Buffet': '悦来自助快餐', 'China Town Mart': '唐人街百貨商場',
  'Zhang Liang Spicy Hotpot': '张亮麻辣烫', 'Fushun Stone Pot': '福顺小馆', 'Nam My Trading Co. Ltd.': '南美参茸药材行', 'Good Brothers BBQ': '好兄弟东北烧烤',
  'Qing Shu Hot Pot': '青蔬麻辣烫', 'Mix2 Grill & Hot Pot': '米库烧烤火锅', 'Four Season Cafe & Bistro': '四禧冰室', 'HuaLi Foot Town': '华丽足疗',
  'Fu-Panda Fast Hot Pot': '芙蓉冒菜', 'Nasha Spa': '娜莎健康中心', 'Big Trouble': '大鑊', 'Hong Kong Bistro Cafe': '新香港餐厅', 'Tai Tai Imports Trade Co.': '大大公司',
  'Golden Sea Video Co.': '金海影視文具公司', 'Shining Gold Health Products': '富鑫保健品', 'KL Kitchen Seafood Cuisine': '聚鲜楼',
};
const ZH_LOOK = new Map(Object.entries(ZH_MAPPED).map(([k, v]) => [squash(k), v]));
export const mappedZh = (name: string): string | undefined => ZH_LOOK.get(squash(name));

/** Trade words in Chinese: a description of the business, not an invented name for it. */
export const ZH_TRADE: Partial<Record<Sub, string[]>> = {
  chinese: ['粥粉麵飯', '中菜館', '酒家'], dimsum: ['點心茶樓', '港式點心'], noodle: ['麵家', '牛肉麵'], viet: ['越南粉', '越南餐館'], seafood: ['海鮮酒家'], bbq: ['燒臘飯店', '明爐燒味'],
  bakery: ['麵包西餅', '餅家'], grocery: ['超級市場', '生果蔬菜'], convenience: ['便利店', '雜貨'], variety: ['百貨', '日用品'], pharmacy: ['藥房'], medical: ['診所', '中醫針灸'],
  dental: ['牙醫'], optical: ['眼鏡'], hair: ['髮廊', '美髮'], barber: ['理髮'], nails: ['美甲'], spa: ['按摩足療', '美容'], cosmetics: ['化妝品'], jewelry: ['珠寶金行', '鐘錶珠寶'],
  bank: ['銀行'], exchange: ['外幣找換'], books: ['書局'], gift: ['禮品'], phone: ['手機'], computer: ['電腦'], travel: ['旅行社'], fashion: ['時裝'], shoes: ['鞋店'], tailor: ['洋服'],
  furniture: ['家具'], kitchen: ['廚具'], hardware: ['五金'], tea: ['珍珠奶茶', '茶莊'], coffee: ['咖啡'], sushi: ['日本料理'], ramen: ['拉麵'], korean: ['韓國料理'], thai: ['泰國菜'],
  chicken: ['炸雞'], dining: ['餐廳', '小館'], pub: ['酒吧'], club: ['卡拉OK'], herbs: ['參茸藥材', '中藥'], law: ['律師'], realty: ['地產'], tax: ['會計報稅'], cleaners: ['乾洗'], print: ['影印'],
  flowers: ['花店'], games: ['玩具'], camera: ['攝影'], office: ['公司'], school: ['學校'], icecream: ['甜品'], breakfast: ['早餐'], sandwich: ['三文治'], shop: ['商店'], pet: ['寵物'],
};

// ---- trades ------------------------------------------------------------------------------------------------------------
const RULES: [RegExp, Sub][] = [
  [/bubble tea|\btea\b|\bcha\b|boba|matcha/, 'tea'], [/dim sum|dumpling/, 'dimsum'], [/pizz/, 'pizza'], [/burger|patty/, 'burger'], [/sushi|sashimi|izakaya|bento|teriyaki|kyoto|tokyo/, 'sushi'],
  [/ramen|udon/, 'ramen'], [/\bpho\b|phở|banh|bánh|bun |bún|saigon|viet/, 'viet'], [/noodle|hot ?pot|wok|szechuan|sichuan|beijing|shanghai|canton|chinese/, 'chinese'], [/bbq|barbe?que|smoke house|smokehouse/, 'bbq'],
  [/thai|isaan/, 'thai'], [/korea|seoul|kimchi/, 'korean'], [/india|curry|\broti\b|biry|tandoor|masala|samosa|punjab|bombay/, 'indian'], [/taco|burrito|mexic|cantina|taquer/, 'mexican'],
  [/trattoria|osteria|ristorante|pasta|gelat|italian/, 'italian'], [/shawarma|falafel|kebab|pita|mediterr|lebanese|persian|greek|souvlaki|hummus|sultan/, 'levant'], [/steak|chophouse|grill house/, 'steak'],
  [/seafood|oyster|fish|lobster/, 'seafood'], [/chicken|wings|rooster/, 'chicken'], [/breakfast|brunch|egg|waffle|pancake|crepe|krepe/, 'breakfast'], [/ice cream|gelato|frozen yog|froz/, 'icecream'],
  [/juice|smoothie|acai/, 'juice'], [/sandwich|subs\b|submarine|deli\b|bagel/, 'sandwich'], [/patisserie|baker|bakeshop|cake|donut|doughnut|pastr|cookie|bread|croissant|miche|loaf|crumb/, 'bakery'],
  [/barber/, 'barber'], [/\bhair|salon|coiff|curls|stylist/, 'hair'], [/nail/, 'nails'], [/massage|spa\b|foot|esthetic|wellness/, 'spa'], [/tattoo|\bink\b|piercing/, 'tattoo'],
  [/cosmetic|makeup|beauty|\bbrows?\b|\blash|\bskin/, 'cosmetics'], [/optic|eye ?wear|vision|eyes?\b|glasses/, 'optical'], [/dent|orthodon/, 'dental'], [/pharma|drug|apothec|\brx\b/, 'pharmacy'],
  [/clinic|medical|physio|chiro|doctor|\bdr\b|health cent/, 'medical'], [/vape|e-?cig|vapour|vapor/, 'vape'], [/cannabis|dispensary|bud\b|weed/, 'cannabis'], [/cigar|tobacc|smoke/, 'tobacco'],
  [/comic|anime|manga/, 'comics'], [/book|page|librair|quill|marginalia/, 'books'], [/record|vinyl|music|guitar/, 'records'], [/game|toy|hobby|puzzle|escape/, 'games'], [/flower|florist|bloom|posy/, 'flowers'],
  [/jewel|diamond|gold\b|gem|watch|bijou|carat|opal|aurum/, 'jewelry'], [/shoe|sneaker|boot/, 'shoes'], [/vintage|thrift|second act/, 'vintage'], [/tailor|suit|formal|tuxedo|sewing/, 'tailor'],
  [/bike|cycle|bicycle/, 'bikes'], [/sport|futbol|soccer|hockey|ski/, 'sports'], [/furnit|sofa|mattress|\bbed\b|decor|lamp|lighting|teak|walnut/, 'furniture'], [/kitchen ?ware|houseware|restaurant equip/, 'kitchen'],
  [/hardware|tools|locksmith|key\b|electric supply/, 'hardware'], [/galler|\barts?\b|canvas|fram(e|ing)\b/, 'gallery'], [/print|copy|graphic/, 'print'], [/clean|laundr|cobbler/, 'cleaners'], [/travel|tours/, 'travel'],
  [/exchange|currency|cheque|cash|pawn|money/, 'exchange'], [/\bllp\b|law|legal|barrister|notary|immigration/, 'law'], [/realty|real estate|properties/, 'realty'], [/tax|account|cpa\b/, 'tax'],
  [/yoga|pilates|barre/, 'yoga'], [/gym|fitness|boxing|strength|athletic/, 'gym'], [/hotel|\binn\b|suites|hostel/, 'hotel'], [/cinema|film/, 'cinema'], [/theatre|theater|playhouse|comedy/, 'theatre'],
  [/\bpets?\b|paws|\bdog\b|\bcat\b/, 'pet'], [/souvenir|gift/, 'gift'], [/liquor|spirits|beer store/, 'liquor'], [/ginseng|herb/, 'herbs'], [/phone|wireless|mobile|cell/, 'phone'], [/computer|laptop|tech|pixel|digital/, 'computer'],
  [/camera|photo/, 'camera'], [/school|college|academy|learning|tutor/, 'school'], [/variety|convenience|mini ?mart|news|lotto|corner store/, 'convenience'], [/supermarket|grocer|fruit|produce|fine foods|food ?mart/, 'grocery'],
  [/wine/, 'wine'], [/cocktail|lounge/, 'cocktail'], [/night ?club|ktv|karaoke|\bdisco/, 'club'], [/pub\b|tavern|brew|ale\b|taproom|saloon|arms\b/, 'pub'], [/espresso|coffee|caf[eé]|roaster/, 'coffee'],
];
const BY_KIND: Record<ShopKind, Sub> = {
  cafe: 'coffee', restaurant: 'dining', fastfood: 'sandwich', bar: 'pub', fashion: 'fashion', grocery: 'grocery', convenience: 'convenience', pharmacy: 'pharmacy', bank: 'bank', beauty: 'hair',
  electronics: 'phone', books: 'books', jewelry: 'jewelry', home: 'furniture', bakery: 'bakery', gym: 'gym', hotel: 'hotel', office: 'office', theatre: 'theatre', cannabis: 'cannabis', gallery: 'gallery', other: 'shop',
};
/** Kinds that settle the trade whatever the name says ("Ink Coffee" is a café). */
const FIXED: Partial<Record<ShopKind, RegExp>> = {
  cafe: /^(coffee|tea|bakery|breakfast|icecream|juice|sandwich)$/, bakery: /^(bakery|sandwich|tea|coffee)$/, bank: /^(bank|exchange)$/, hotel: /^hotel$/, cannabis: /^cannabis$/, gym: /^(gym|yoga)$/, pharmacy: /^pharmacy$/,
  jewelry: /^jewelry$/, books: /^(books|comics)$/, bar: /^(pub|wine|cocktail|club)$/, fashion: /^(fashion|shoes|vintage|tailor|sports)$/, gallery: /^gallery$/, theatre: /^(theatre|cinema)$/,
  electronics: /^(phone|computer|camera|games|records)$/, home: /^(furniture|kitchen|hardware|flowers|gift)$/, beauty: /^(hair|barber|nails|spa|tattoo|cosmetics|optical)$/,
  restaurant: /^(pizza|burger|sushi|ramen|noodle|chinese|dimsum|korean|viet|thai|indian|mexican|italian|levant|bbq|seafood|steak|breakfast|chicken|dining|sandwich)$/,
  fastfood: /^(pizza|burger|sushi|ramen|noodle|chinese|dimsum|korean|viet|thai|indian|mexican|levant|bbq|seafood|breakfast|chicken|sandwich|icecream|juice|tea|bakery)$/,
  grocery: /^(grocery|convenience|herbs|liquor|variety)$/, convenience: /^(convenience|variety|tobacco|gift)$/, office: /^(office|law|realty|tax|medical|dental|school|travel|print|exchange)$/,
};
/** The trade the business list gives, for names that say nothing about it. */
const BY_TYPE: Partial<Record<ShopType, Sub>> = {
  cafe: 'coffee', tea: 'tea', bakery: 'bakery', sweets: 'icecream', counter: 'sandwich', pizza: 'pizza', burger: 'burger', breakfast: 'breakfast', bistro: 'dining', italian: 'italian', sushi: 'sushi', noodles: 'noodle', chinese: 'chinese', pub: 'pub', sportsbar: 'pub', cocktail: 'cocktail', club: 'club',
  fashion: 'fashion', streetwear: 'fashion', shoes: 'shoes', jewelry: 'jewelry', optician: 'optical', cosmetics: 'cosmetics', furniture: 'furniture', florist: 'flowers', books: 'books', gifts: 'gift', gallery: 'gallery', electronics: 'phone', grocery: 'grocery', market: 'grocery', liquor: 'liquor', convenience: 'convenience', cannabis: 'cannabis', pharmacy: 'pharmacy',
  hair: 'hair', barber: 'barber', spa: 'spa', clinic: 'medical', cleaners: 'cleaners', bank: 'bank', bureau: 'office', gym: 'gym', hotel: 'hotel', theatre: 'theatre', arcade: 'games',
};
export function subOf(name: string, kind: ShopKind, type?: string): Sub {
  const n = fold(name), ok = FIXED[kind];
  for (const [re, s] of RULES) if (re.test(n) && (!ok || ok.test(s))) return s;
  return BY_TYPE[type as ShopType] ?? BY_KIND[kind] ?? 'shop';
}
/** The only words a real shop's sign may get beyond its name: what the business list says it is, where that cannot be wrong. */
export const PLAINLY: Partial<Record<ShopType, string>> = {
  cafe: 'Coffee', bakery: 'Bakery', pizza: 'Pizza', sushi: 'Japanese Restaurant', chinese: 'Chinese Restaurant', bistro: 'Restaurant', italian: 'Italian Restaurant', barber: 'Barber Shop', hair: 'Hair Salon', cleaners: 'Dry Cleaning', convenience: 'Convenience', florist: 'Flowers', optician: 'Optical', jewelry: 'Jewellery', books: 'Books', shoes: 'Shoes', gallery: 'Gallery', pharmacy: 'Pharmacy', cannabis: 'Cannabis', hotel: 'Hotel',
};

/** Short lines that sit under or beside a name. Generic trade words only. */
export const TAG: Record<Sub, string[]> = {
  coffee: ['Coffee', 'Espresso Bar', 'Coffee & Pastries', 'Coffee · Lunch · Wi-Fi', 'Fresh Roasted'], tea: ['Bubble Tea', 'Tea & Desserts', 'Fresh Milk Tea'], bakery: ['Bakery', 'Fresh Bread Daily', 'Bread · Cakes · Coffee', 'Baked Here Daily'],
  pizza: ['Pizza by the Slice', 'Pizza · Pasta · Wings', 'Stone Oven Pizza'], burger: ['Burgers & Fries', 'Burgers · Shakes · Fries', 'Charbroiled'], sushi: ['Sushi & Sake', 'Japanese Restaurant', 'Sushi · Sashimi · Bento'], ramen: ['Ramen Noodle House', 'Japanese Ramen'],
  noodle: ['Noodle House', 'Hand Pulled Noodles'], chinese: ['Chinese Restaurant', 'Dine In · Take Out', 'Licensed under L.L.B.O.'], dimsum: ['Dim Sum All Day', 'Dumplings · Buns'], korean: ['Korean Restaurant', 'Korean B.B.Q.'], viet: ['Vietnamese Restaurant', 'Noodle Soup · Vermicelli'],
  thai: ['Thai Cuisine', 'Thai Kitchen'], indian: ['Indian Cuisine', 'Curry · Tandoori · Roti'], mexican: ['Tacos & Tequila', 'Tacos · Burritos'], italian: ['Ristorante', 'Cucina Italiana', 'Pasta · Vino'], levant: ['Shawarma · Falafel', 'Charcoal Grill', 'Halal'], bbq: ['Smokehouse', 'Barbecue'],
  seafood: ['Fish & Oyster Bar', 'Fresh Seafood'], steak: ['Steakhouse', 'Prime Steaks'], breakfast: ['All Day Breakfast', 'Breakfast & Lunch'], chicken: ['Fried Chicken', 'Wings & Beer'], icecream: ['Ice Cream', 'Cones · Sundaes'], juice: ['Juice & Smoothies', 'Cold Pressed Juice'], sandwich: ['Sandwiches & Soup', 'Eat In · Take Out', 'Hot Food To Go'],
  dining: ['Restaurant', 'Kitchen & Bar', 'Eat · Drink', 'Dining Room & Bar'], pub: ['Tavern', 'Public House', 'Beer · Food · Music', 'Cold Beer'], wine: ['Wine Bar', 'Wines by the Glass'], cocktail: ['Cocktail Lounge', 'Cocktails'], club: ['Night Club', 'Karaoke & Bar'], hair: ['Hair Salon', 'Hair Design', 'Cuts · Colour · Style'],
  barber: ['Barber Shop', 'Hot Shaves · Haircuts'], nails: ['Nails & Spa', 'Manicure · Pedicure'], spa: ['Massage & Spa', 'Day Spa'], tattoo: ['Tattoo Studio', 'Custom Tattoos'], cosmetics: ['Beauty', 'Beauty Supply'], optical: ['Optical', 'Eye Exams · Eyewear'], dental: ['Dental Office', 'Family Dentistry'],
  medical: ['Walk-In Clinic', 'Medical Centre'], pharmacy: ['Pharmacy', 'Prescriptions'], convenience: ['Convenience', 'Lottery · ATM · Cold Drinks', 'Open 24 Hours', 'Snacks · Pop · Magazines'], grocery: ['Fruit & Vegetables', 'Fresh Food Market', 'Groceries'], variety: ['Housewares & Gifts', 'Everyday Low Prices'],
  phone: ['Phones & Repair', 'Unlocking · Repair'], computer: ['Computers & Repair', 'Laptops · Parts · Service'], camera: ['Cameras & Photo', 'Passport Photos'], vape: ['Vape Shop'], cannabis: ['Cannabis', 'Licensed Retailer', '19+'], books: ['Books', 'New & Used Books', 'Booksellers'], comics: ['Comics & Toys'], records: ['Records Bought & Sold', 'New & Used Vinyl'],
  games: ['Games & Toys'], flowers: ['Florist', 'Fresh Cut Flowers'], jewelry: ['Jewellers', 'Diamonds · Watches · Gold', 'Watch Repair'], shoes: ['Shoes', 'Fine Footwear'], fashion: ['Clothing', 'Boutique', 'Men & Women'], vintage: ['Vintage Clothing'], tailor: ['Custom Tailors', 'Alterations'], sports: ['Sporting Goods'], bikes: ['Bicycles', 'Sales & Service'],
  furniture: ['Furniture & Home', 'Home Furnishings'], kitchen: ['Kitchen & Housewares'], hardware: ['Hardware', 'Keys Cut Here'], gallery: ['Gallery', 'Art & Framing'], print: ['Print & Copy', 'Copies · Posters · Signs'], cleaners: ['Dry Cleaning', 'Shirts · Alterations'], travel: ['Travel'], bank: ['Banking'], exchange: ['Currency Exchange', 'We Buy Gold'],
  law: ['Barristers & Solicitors', 'Law Office'], realty: ['Real Estate Brokerage'], tax: ['Accounting & Tax'], office: ['Offices', 'Suite 200'], gym: ['Fitness', 'Strength & Conditioning'], yoga: ['Yoga Studio'], hotel: ['Hotel', 'Rooms & Suites'], theatre: ['Theatre', 'Live on Stage'], cinema: ['Cinema'], pet: ['Pet Supplies'], gift: ['Gifts & Souvenirs'], liquor: ['Wine & Spirits'], tobacco: ['Cigars & Tobacco'],
  herbs: ['Herbs & Ginseng', 'Dried Seafood · Tea'], school: ['Language School'], shop: ['Since 1987', 'Open 7 Days', 'Est. 1974'],
};

// ---- breaking a name into lines ------------------------------------------------------------------------------------------
export interface Parts {
  /** The line people read across the street. */ main: string;
  /** Small line taken from the name itself. */ sub?: string;
  /** Leading "The". */ lead?: string;
  /** Chinese or Japanese line. */ zh?: string;
}
const ETH = 'Chinese|Vietnamese|Thai|Japanese|Korean|Indian|Italian|Mexican|Greek|Mediterranean|Lebanese|Asian|French|Persian|Turkish|Portuguese|Spanish|American|Canadian|Seafood|Vegetarian|Noodle|Sushi|Family|Gourmet|Fine|Fresh|Authentic|Street|Premium|Specialty|Hair|Nail|Beauty|Eye|Dental|Medical|Law|Custom|Fashion|Jewellery|Watch|Wood Oven|Stone Oven|All Day|Craft|Night|Comedy|Thai|Haute|Espresso|Coffee|Tea|Wine|Oyster|Steak|Pizza|Tattoo|Barber|Gift|Food|Book|Record|Print|Copy|Flower|Bike|Yoga|Boxing|Health|Wellness|Foot|Drug|Department';
const BASE = 'Restaurant|Resto|Restobar|Ristorante|Trattoria|Osteria|Bistro|Brasserie|Kitchen|Cuisine|Grill|Bar & Grill|Bar and Grill|Grill & Bar|Cafe & Bistro|Cafe & Bar|Bar|Pub|Tavern|Taproom|Brewery|Brewing Co\\.?|Brewing Company|Brewpub|Public House|Lounge|Cocktails|Diner|Eatery|Snack Bar|Buffet|Food|House|Steakhouse|Steak House|Pizzeria|Pizza|Sushi|Ramen|Burgers|Burger|Shawarma|Noodles|Noodle Soup|BBQ|B\\.B\\.Q\\.|Bakery|Bakeshop|Patisserie|Pâtisserie|Pastries|Cafe|Café|Coffee|Coffee Co\\.?|Coffee House|Coffee Bar|Coffee Roasters|Roasters|Roastery|Espresso|Tea|Tea House|Bubble Tea|Juice Bar|Ice Cream|Gelato|Cakes|Donuts|Deli|Delicatessen|Subs|Submarines|Sandwiches|Convenience|Convenience Store|Variety|Variety Store|Variety & Gift|Mart|Mini Mart|Supermarket|Market|Grocery|Grocer|Fine Foods|Foods|Pharmacy|Drugs|Drug Mart|Drugstore|Apothecary|Clinic|Centre|Center|Dental|Dental Centre|Dental Office|Dentistry|Dentist|Optical|Opticians|Eyewear|Eye Care|Eyecare|Vision|Salon|Salon & Spa|Hair Salon|Hair Design|Hair Studio|Hairstylist|Hairstylists|Hair & Body Care|Hair|Barbers|Barber Shop|Barbershop|Barber|Nails|Nails & Spa|Nail Bar|Nail Salon|Spa|Spa & Lounge|Massage|Esthetics|Beauty|Beauty Salon|Cosmetics|Tattoo|Tattoos|Tattoo Studio|Studio|Studios|Books|Bookstore|Comics|Records|Music|Video|Games|Toys|Hobbies|Flowers|Florist|Florists|Jewellery|Jewelry|Jewellers|Jeweller|Jewellery & Watches|Jewellery and Watches|Diamonds|Gems & Watches|Watches|Shoes|Footwear|Fashion|Fashions|Clothing|Clothing Co\\.?|Apparel|Boutique|Denim|Vintage|Tailors|Tailor|Alterations|Suits|Menswear|Sports|Sporting Goods|Bikes|Cycles|Bicycles|Cycle Studio|Furniture|Furnishings|Interiors|Decor|Lighting|Mattresses|Housewares|Kitchenware|Hardware|Electronics|Wireless|Mobile|Computers|Cameras|Photo|Repair|Repair Lab|Print House|Printing|Print & Copy|Cleaners|Dry Cleaners|Dry Cleaning|Laundromat|Laundry|Travel|Travel & Tours|Travel Service|Bank|Credit Union|Savings|Savings & Loan|Currency Exchange|Exchange|Trading|Trading Co\\.?|Trading Company|Imports|Law|Law Office|Law Offices|Family Law|Immigration|Immigration Services|Notary|Realty|Realty Group|Insurance|Accounting|Tax & Accounting|Consulting|Architects|Group|Gym|Fitness|Yoga|Yoga Studio|Boxing Club|Pilates|Hotel|Hotel & Suites|Hotel & Residences|Inn|Inn & Suites|Suites|Hostel|Theatre|Theater|Playhouse|Cinema|Cinemas|Comedy|Comedy Club|Night Club|Nightclub|Cannabis|Cannabis Co\\.?|Dispensary|Supply|Supply Co\\.?|Botanicals|Vape|Vapes|Vape Shop|Cigars|Smoke Shop|Smoke & Gift|Gifts|Gift|Gift Shop|Gifts Trading|Souvenirs|Gallery|Art Gallery|Framing|Pet Foods|Pet Supplies|Herbs|Ginseng|Health Products|Wine Shop|Wines|Spirits|Liquor|News & Lotto|News|Seafood|Fish & Chips|Chicken|Hot Pot|Hotpot|Dumplings|Dim Sum|Smokehouse|Social Club|Supper Club|Club';
const DESC = new RegExp(`^(.*?[^\\s&+])\\s+((?:(?:${ETH})(?:\\s+(?:&|and|\\+))?\\s+)*(?:${BASE}))$`, 'i');
const PLACE = /^(.*?\S)\s+((?:in |of |on )?(?:Downtown Toronto|Toronto|Downtown|Queen West|King West|Yonge|Chinatown|Kensington Market|Ontario|Canada))$/i;
const FIRM = /[\s,]+(inc|ltd|limited|corp|corporation|incorporated|llp|professional corporation)\.?$/i;
/** Ordinary words are no name by themselves: "Egg Club" and "Real Sports" stay in one piece. */
const LONE = /^(its|egg|real|black|white|blue|red|green|design|beer|mini|private|market|hair|pet|kitchen|time|top|classic|curry|bar|studio|nails|super|fashion|power|pita|corner|main|avenue|gallery|craft beer|lobster burger|wonder pet|paint|photo|pizza|noodle|food|fresh|happy|free|lucky|big|sweet|hot|cool|urban|modern|central|downtown|public|music|art|open|play|sports?|soap|wine|tea|coffee|rice|fish|meat|bread|cake|smoke|vape|phone|cell|skin|body|foot|face|lash|brow|dog|cat|bike|book|shoe|game|toy|gift|flower|luxurious|amazing|yoga|infinity|harbour|village|global)$/i;
/** Two trades in a row are one phrase on a sign: "Kitchen & Bar". The lists drop the "&" now and then. */
const TWIN = /^(.*\S)\s+(restaurant|bistro|kitchen|steakhouse|salon|grill|cafe|café|lounge|pub|bakery|deli|tavern)$/i, TWINNED = /^(bar|bistro|spa|lounge|grill|cafe|café|kitchen|patio|bakery)$/i;
const NATION = /^(.*\S)\s+(indian|chinese|italian|thai|korean|japanese|mexican|persian|lebanese|greek|vietnamese)$/i;
const WEAK = /^(the|a|le|la|les|el|new|good|great|big|little|old|best|royal|canada|canadian|toronto|chinese|thai|indian|korean|japanese|asian|city|downtown|queen|king|yonge|spadina|church|st\.?|mr\.?|dr\.?|mrs\.?|my|our|your|san|house of|\d+|.{1,2})$/i;

export function splitName(raw: string): Parts {
  let s = raw.replace(/\s+/g, ' ').replace(/[“”]/g, '"').replace(/’/g, "'").trim();
  // the map file cuts long names after about thirty characters: never leave one hanging on "and" or "of the"
  const whole = s.replace(/\s+of the United$/i, '').replace(/(?:[\s,]+(?:and|&|\+|the|of|for|with|by|at|in|de))+$/i, ''); if (whole.length >= 3) s = whole;
  const p: Parts = { main: s };
  const zh = mappedZh(raw); if (zh) p.zh = zh;
  if (CJK.test(s)) {
    const cj = (s.match(/[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]+(?:\s+[\u3040-\u9fff\uac00-\ud7af]+)*/g) ?? []).join(' ').trim();
    const latin = s.replace(/[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s·|/()-]+|[\s·|/()-]+$/g, '').trim();
    p.zh = cj; s = latin;
    if (latin.length < 3) return { main: cj, zh: cj };
  }
  s = s.split(';')[0]!.trim();
  const br = s.match(/^(.{3,}?)\s*[([]([^)\]]{2,26})[)\]]\s*$/);
  if (br) { s = br[1]!; p.sub = br[2]!; }
  s = s.replace(FIRM, '').replace(FIRM, '');
  const cut = s.match(/^(.{3,}?)\s*(?:\s[-–—|:]\s|:\s|\s*\/\s*|\s[-–—|]\s?)(.{3,})$/);
  if (cut && !/^(w|c)$/i.test(cut[1]!)) { s = cut[1]!.trim(); if (!p.sub && cut[2]!.length <= 34) p.sub = cut[2]!.trim(); }
  const comma = s.match(/^([^,]{4,}),\s+(.{3,30})$/);
  if (comma && s.length > 22 && !/,.*,/.test(s)) { s = comma[1]!; p.sub ??= comma[2]!; }
  const the = s.match(/^The\s+(\S.*)$/);
  if (the && the[1]!.length > 3) { p.lead = 'The'; s = the[1]!; }
  if (!p.sub) {
    const pl = s.match(PLACE);
    if (pl && !WEAK.test(pl[1]!) && !LONE.test(pl[1]!) && s.length > 12) { s = pl[1]!; p.sub = pl[2]!; }
  }
  const d = s.match(DESC);
  const thin = d && (/^(house|centre|center|food|photo|vision)$/i.test(d[2]!) || (/(&|\band|\+)\s+\S+$/i.test(d[1]!) && !/\s/.test(d[2]!)));
  // a short name is as often one line as two
  const whole1 = LONE.test(d?.[1] ?? '') || (s.length <= 15 && !p.sub && hash(s, 11) % 100 < 45);
  if (d && !thin && !whole1 && !WEAK.test(d[1]!) && !/(\band|&|\bof|\bde|\bdu|\bthe|\bwith|\bfor|\+|'n'?|,)$/i.test(d[1]!) && d[1]!.length >= 3) {
    let head = d[1]!, tail = d[2]!; const st = /^street\s+(?!food|eats|meat)(\S.*)$/i.exec(tail); if (st) { head += ' Street'; tail = st[1]!; } // "Elm Street · Italian Deli"
    const tw = TWIN.exec(head), na = NATION.exec(head); if (tw && TWINNED.test(tail) && !WEAK.test(tw[1]!) && !LONE.test(tw[1]!)) { head = tw[1]!; tail = `${tw[2]} & ${tail}`; } else if (na && !WEAK.test(na[1]!) && !LONE.test(na[1]!)) { head = na[1]!; tail = `${na[2]} ${tail}`; }
    p.sub = p.sub && p.sub.length + tail.length < 24 ? `${tail} · ${p.sub}` : tail; s = head;
  }
  if (s.length > 30) { // a paragraph, not a sign: keep the head of it large and set the rest small
    const w = s.split(' '); let k = 1;
    while (k < w.length - 1 && w.slice(0, k + 1).join(' ').length <= 20) k++;
    while (k > 1 && /^(&|and|of|the|for|de|\+|-)$/i.test(w[k - 1]!)) k--;
    if (/^(of|for|the|de)$/i.test(w[k]!)) { let j = k + 1; while (j < w.length - 1 && (/^(of|for|the|de)$/i.test(w[j - 1]!) || w.slice(0, j + 1).join(' ').length <= 26)) j++; if (w.slice(0, j).join(' ').length <= 28) k = j; } // "Mississaugas of the Credit", not "Mississaugas"
    let rest = w.slice(k).join(' ');
    while (rest.length > 38) rest = rest.replace(/\s+\S+$/, '');
    s = w.slice(0, k).join(' '); p.sub = rest.replace(/^(&|and|\+)\s+/i, '& ').replace(/\s+(&|and|of|the|for|\+|-)$/i, '');
  }
  p.main = s;
  if (p.lead && s.length <= 3) { p.main = `The ${s}`; delete p.lead; }
  return p;
}

/** "BIWON" reads as shouting in a script face, "adidas" as a typo in capitals: normalise case for a given treatment. */
export function titleCase(s: string): string {
  if (s !== s.toUpperCase() || s.replace(/[^A-Za-z]/g, '').length < 4) return s;
  return s.toLowerCase().replace(/(^|[\s\-/&(.'"])([a-zà-ÿ])/g, (m, a: string, b: string, i: number) => (a === "'" && i > 0 && s.length - i <= 3 ? m : a + b.toUpperCase()));
}

// ---- invented businesses -------------------------------------------------------------------------------------------------
const FILL: Record<ShopKind, string> = {
  cafe: 'Slow Kettle Coffee|Fern & Finch Café|Copper Moth Coffee|Little Harbour Café|North Wind Roasters|Postcard Coffee|Tin Robin Espresso Bar|Marigold Espresso|Quiet Bear Coffee|Lamplight Café|Sparrow & Rye|Halfmoon Coffee|Cardamom Corner|Paper Boat Café|Blue Door Espresso',
  restaurant: 'Olive & Ember|The Gilded Carp|Casa Luminosa|Juniper Table|Saffron Lane|Mama Odile|Red Kettle Kitchen|Blue Heron Grill|Terra Nonna|Basil & Smoke|Zaytuna Grill|Tamarind House|Birchwood Supper Club|Pepper Crow|Osteria Civetta|Bistro Merle|Little Lisbon|The Copper Ladle',
  fastfood: "Big Lou's Subs|Slice Republic Pizza|Burrito Norte|Wok & Roll|Falafel Corner|Crispy Rooster|Poutine Palace|Dragon Wok Express|Shawarma Station|Gus's Burgers|Hot Tin Pizza|Noodle Rocket|Jerk Junction|Samosa House|Dog & Bun|Taco Bravo",
  bar: 'The Brass Otter|Crooked Pint Pub|Velvet Moose|The Lantern & Loon|Night Ferry Bar|The Rusty Anchor|Copper Fox Tavern|Paper Tiger Bar|Moonshine Alley|Black Kettle Tavern|Foxglove Cocktails|Slate Taproom|Low Tide Bar|The Crow & Compass|Neon Heron',
  fashion: 'Thread & Thistle|Maison Corbeau|Northbound Apparel|Velvet Row|Second Act Vintage|Blackbird Denim|Loom & Lace|Sidewalk Social|Cotton Theory|Harbour & Hide|The Good Coat|Pretty Penny Vintage|Kind Stranger|Raglan & Co.|Goldfinch Boutique|Moss & Marrow',
  grocery: "Green Basket Market|Sunrise Fruit Market|Harvest Moon Grocer|Corner Orchard|Trillium Fine Foods|Lucky Pear Supermarket|Farmgate Grocer|Ocean & Field|Golden Rice Supermarket|Papaya Joe's Produce",
  convenience: 'Lakeview Variety|Sunny Day Convenience|Queen Smoke & Gift|Quick Stop Variety|J & S Convenience|City Corner Store|Star News & Lotto|Top Choice Convenience|Victory Variety|Daily Needs Mart|Moon Mini Mart|Ace Variety',
  pharmacy: 'Wellspring Pharmacy|Cornerstone Drug Mart|City Care Pharmacy|Linden Apothecary|Harbour Health Pharmacy|Parkside Drugs|Elm Street Pharmacy',
  bank: 'Lakeshore Credit Union|Northern Savings|First Harbour Savings|City Currency Exchange|Dominion Savings & Loan|Union Currency Exchange|Cedar Credit Union',
  beauty: 'Salon Aurelie|Mint Nail Bar|Shear Delight|Rosewater Spa|Bluebell Beauty|Golden Comb Barbers|Lotus Nails & Spa|House of Curls|Brow Theory|Sharp & Son Barbers|Glow Room|Razor & Rye Barbers|Petal Nail Bar',
  electronics: 'Pixel Repair Lab|CellFix Wireless|Circuit & Co.|Volt Electronics|Retro Byte|Analog Audio|Signal Wireless|Tech Alley|Downtown Digital|Fuse Box Electronics',
  books: 'Paper Moon Books|The Dog-Eared Page|Spine & Ink|Inkwell Books|Lantern Comics|Third Shelf Books|Marginalia|Nightstand Books|Atlas & Quill',
  jewelry: "Goldsmith & Daughters|Aurum Jewellers|Bijou Lafleur|King's Gold Exchange|Silver Fern Jewellery|Carat & Crown|Diamond Row Jewellers|Opaline|Victoria Gems",
  home: 'Nest & Timber|Oak & Ochre|The Lamp Room|Hearth Supply|Kiln & Co.|Walnut Street Furniture|Linen House|Cast Iron Kitchenware|Teak Theory|Brass Tacks Hardware',
  bakery: 'Butter & Brine|Flourish Bakery|Golden Crumb|La Petite Miche|Sugar Maple Bakeshop|Morning Loaf|The Proving Drawer|Honey Bun Bakery|Croissant Club|Rolling Pin Bakery',
  gym: 'Ironworks Gym|Basecamp Fitness|Sunday Yoga|Pulse Cycle Studio|Knockout Boxing Club|Stronghold Strength|Lotus Flow Yoga|Redline Athletics',
  hotel: 'The Alder Hotel|Hotel Juniper|The Beacon Inn|Harbour House Hotel|The Simcoe Arms|Hotel Marlowe|The Linden Hotel',
  office: 'Harcourt & Wills LLP|Keystone Realty Group|Northgate Insurance|Bay Tax & Accounting|Lantern Legal|Atlas Immigration Services|Fairlawn Notary|Cobalt Studio|Ridgeway Architects|Birch & Stone Consulting',
  theatre: 'Luna Playhouse|The Starling Theatre|Paper Crown Theatre|The Little Globe|Velvet Curtain Comedy|Rialto Cinema',
  cannabis: 'Fern & Haze Cannabis|Evergreen Supply|Northern Leaf Cannabis|Quiet Cloud Cannabis|Highland Botanicals|Mellow Moss|Daydream Cannabis|Stillwater Cannabis',
  gallery: 'Gallery 214|Salt Print Gallery|Kite & Canvas|Easel & Oak|Third Coast Gallery|Studio Umber|The Drawing Room|Paperweight Gallery',
  other: 'Sparkle Dry Cleaners|Tall Tale Toys|Bloom & Bramble Flowers|Paws on Parade|Needle & Ink Tattoo|Maple Souvenirs|Swift Print & Copy|Key & Cobbler|The Bike Shed|Roving Records|Lucky Cat Gifts|Globe Travel|Posy Florist|Vapour Lane|Family Dental Centre|Bright Optical|Magpie Pawn & Trade',
};
/** Invented Chinatown businesses: [English, Traditional Chinese, kind]. */
export const FILL_ZH: [string, string, ShopKind][] = [
  ['Golden Lantern Restaurant', '金燈籠酒家', 'restaurant'], ['Lucky Crane Café', '吉鶴冰室', 'cafe'], ['Jade Moon Seafood', '玉月海鮮酒家', 'restaurant'], ['Happy Buddha Vegetarian', '喜佛齋素食', 'restaurant'], ['Red Phoenix BBQ', '紅鳳燒臘', 'restaurant'],
  ['Double Joy Bakery', '雙喜餅家', 'bakery'], ['Evergreen Herbs', '常春參茸藥行', 'pharmacy'], ['Bamboo Village Noodles', '竹村麵家', 'fastfood'], ['Great Fortune Supermarket', '大福超級市場', 'grocery'], ['Silk Bridge Fashion', '絲橋時裝', 'fashion'],
  ['Dragon Pearl Jewellery', '龍珠金行', 'jewelry'], ['Morning Star Dim Sum', '晨星點心', 'restaurant'], ['Lotus Pond Tea House', '荷塘茶莊', 'cafe'], ['New Harbour Kitchenware', '新港廚具', 'home'], ['Kam Fung Trading', '金豐貿易', 'other'],
  ['Wing Lok Gifts', '永樂禮品', 'other'], ['Ocean Star Fresh Fish', '海星鮮魚', 'grocery'], ['Plum Blossom Hair', '梅花髮廊', 'beauty'], ['Peace Books', '和平書局', 'books'], ['Eastern Sun Travel', '東日旅遊', 'office'], ['Four Seas Convenience', '四海便利店', 'convenience'],
];
const GENERIC = /^(shop|store|retail|unit|vacant|filler|cafe|restaurant|bar|office|bank|unknown|unnamed|tbd|n\/a|yes|\d+)?\s*\d*$/i;

/** Give every shop something to say: keep what the map gives, fill blanks and over-used fillers with fresh inventions. */
export function resolveNames(shops: ShopRec[], isChinatown: (i: number) => boolean): string[] {
  const count = new Map<string, number>(), out: string[] = [], next = new Map<string, number>();
  let zhNext = 0;
  shops.forEach((s, i) => {
    const name = (s.name ?? '').trim(), seen = count.get(name) ?? 0;
    count.set(name, seen + 1);
    if (s.real && name && !GENERIC.test(name)) { out.push(name); return; }
    if (!s.real && isChinatown(i) && !CJK.test(name) && hash(name + i, 5) % 100 < 45) { const f = FILL_ZH[zhNext++ % FILL_ZH.length]!; out.push(`${f[0]} ${f[1]}`); return; }
    if (name && !GENERIC.test(name) && seen < 2) { out.push(name); return; }
    const pool = FILL[s.kind]?.split('|') ?? FILL.other.split('|'), k = next.get(s.kind) ?? hash(s.kind) % pool.length;
    next.set(s.kind, k + 1); out.push(pool[k % pool.length]!);
  });
  return out;
}
export const fillerNames = (k: ShopKind) => FILL[k].split('|');
