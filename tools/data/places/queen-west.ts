/** Queen Street West, Spadina, Chinatown, Kensington, Grange: what photographs of 2025 and 2026 show. Sources house by house in docs/credits/places-queen-west.md. */
import { FacadeStyle } from '../../../src/shared/city-types.ts';
import type { District } from './types.ts';

export const QUEEN_WEST: District = {
  name: 'Queen Street West, Spadina, Chinatown, Kensington, Grange',
  known: [
    { name: "McDonald's", kind: 'fastfood', type: 'burger', at: '160 Spadina Avenue', x: -1151.67, z: -556.7, w: 6.9, side: 'e' },
    { name: 'La Marka Studios', kind: 'beauty', type: 'spa', at: '162 Spadina Avenue', x: -1151.5, z: -565, w: 3.4, side: 'e' },
    // Queen Street West: on photographs of 2026 and on the lists, but not on the walls yet
    { name: 'Eurofab', kind: 'home', type: 'furniture', at: '432 Queen Street West', x: -1312.3, z: -557.7, w: 6, side: 's', aka: ['Eurofab Inc'] },
    { name: 'Bar Karma', kind: 'bar', type: 'club', at: '512 Queen Street West', x: -1563.7, z: -560.6, w: 4.2, side: 's' },
    { name: 'XS Toronto', kind: 'beauty', type: 'spa', at: '282 Queen Street West', x: -821.9, z: -556.7, w: 4.8, side: 's', aka: ['XS Toronto Piercings and Tattoos'] },
    { name: 'Dragon Vape', kind: 'convenience', type: 'convenience', at: '242 Queen Street West', x: -650.5, z: -548.3, w: 5.3, side: 's' },
    // 585 Queen Street West: both are upstairs, four lists of December 2026 agree; the way in and the names are at Portland Street
    { name: 'Loblaws', kind: 'grocery', type: 'grocery', at: '585 Queen Street West', x: -1564.3, z: -527.5, w: 12, side: 'e' },
    { name: 'Winners', kind: 'fashion', type: 'fashion', at: '585 Queen Street West', x: -1564.5, z: -516, w: 7, side: 'e' },
    { name: 'Lids', kind: 'fashion', type: 'fashion', at: '401 Queen Street West', x: -993.9, z: -529.3, w: 8.2, side: 'n' },
    // Spadina Avenue in Chinatown
    { name: 'Shi MiaoDao Yunnan Rice Noodle', kind: 'restaurant', type: 'noodles', at: '318 Spadina Avenue', x: -1146.9, z: -1114.2, w: 4.8, side: 'e', zh: '雲南過橋米線' },
    { name: 'The Gift Corner', kind: 'home', type: 'gifts', at: '267 Spadina Avenue', x: -1107.2, z: -970.4, w: 4.9, side: 'w' },
  ],
  gone: [
    ['Paris Saint Germain', '401 queen st w', 'Lids stands there on a photograph of April 2026'],
    ['Delicious Empanadas', '235 queen st w', 'Big Way Hot Pot has the whole front on a photograph of August 2026'],
    ['Kintaro Tattoo', '247 queen st w', 'no front of its own on the street (photograph of August 2026: Liberty Pizzeria, then Ikkousha)'],
    ['J&C Restaurant', '318 spadina ave', 'Shi MiaoDao has the whole ground floor on photographs of October 2025 and September 2026'],
    ['Shoes on Spadina', '267 spadina ave', 'The Gift Corner stands there on a photograph of 2026'],
  ],
  trades: [['home', 'gifts', 'Hi Beads']],
  names: { 'The Grand': 'The Grand Indian Dining' },
  not: ["Wing Shing China's Herb Centre"], // the same shop as Wing Shing Herbs Store, one front
  houses: [
    { osm: 'w122204949', at: [-1165.3, -563.07], why: 'Two storeys of brick painted charcoal, no cornice; the bands, the windows upstairs, the red block and the names are src/models/landmarks/queen-spadina.ts (photographs of 2018, 2023, 2024)', set: { style: FacadeStyle.Blank, wall: [74, 75, 78], trim: [48, 43, 41], glass: [58, 62, 66], groundH: 4.1, floorH: 3, bayW: 4.6 } },
    { osm: 'w203841802', at: [-1163.99, -579.93], why: '162 to 166 Spadina Avenue: dark brown brick, tall narrow windows in dark frames, no cornice (photograph of July 2023)', set: { style: FacadeStyle.BrickHouse, wall: [84, 62, 54], trim: [58, 51, 47], glass: [66, 72, 78], bayW: 2.85 } },
    // Queen Street West, house by house, from photographs of 2024 to 2026
    { osm: 'w608005896', at: [-1317.21, -576.15], why: '432: two storeys of brick painted slate blue, wide windows upstairs, no cornice (2026)', set: { style: FacadeStyle.BrickHouse, wall: [88, 95, 109], trim: [214, 214, 210], bayW: 3.4 } },
    { osm: 'w314654167', at: [-1324.22, -570.46], why: '434: three storeys of plain dark brown brick, white window frames, no cornice (2026)', set: { style: FacadeStyle.BrickHouse, wall: [116, 84, 66], trim: [226, 224, 218], bayW: 3.3 } },
    { osm: 'w608005898', at: [-1383.47, -583.43], why: '458, corner of Augusta Avenue: orange brick with buff bands (August 2026)', set: { wall: [172, 104, 74], trim: [204, 176, 128] } },
    { osm: 'w314653515', at: [-1380.28, -575.62], why: '452 and 454: dark boards between narrow piers (August 2026)', set: { wall: [66, 60, 55], trim: [48, 46, 44] } },
    { osm: 'w608005897', at: [-1359.89, -576.08], why: '436 to 450: a row of brick shops, not a glass block (August 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [138, 88, 70], trim: [92, 82, 74], groundH: 4.2, floorH: 3.5, bayW: 2.2 } },
    { osm: 'w646378281', at: [-1570.8, -579.55], why: '512 and 514: red-brown brick, buff piers (May 2026)', set: { wall: [132, 74, 59], trim: [194, 174, 138] } },
    { osm: 'w646378282', at: [-1561.5, -578.85], why: '508: red brick with buff piers above the black front (May 2026)', set: { wall: [124, 58, 50], trim: [196, 176, 142] } },
    { osm: 'w646378283', at: [-1546.27, -578.7], why: '506: red brick with pale quoins (May 2026)', set: { wall: [146, 58, 48], trim: [208, 198, 180] } },
    { osm: 'w646378284', at: [-1546.28, -575.07], why: '500 and 502: orange-brown brick with terracotta arches (May 2026)', set: { wall: [148, 82, 60], trim: [128, 66, 48] } },
    { osm: 'w646378292', at: [-1532.86, -582.48], why: '494 to 498: painted white (May 2026)', set: { style: FacadeStyle.BrickHouse, wall: [222, 220, 213], trim: [198, 195, 187] } },
    { osm: 'w161835035', at: [-1022, -613.77], why: '336 and 338: new red brick with tall wide windows in grey metal, a grey canopy over the shops (2024 to September 2026)', set: { style: FacadeStyle.BrickWarehouse, wall: [158, 78, 60], trim: [76, 80, 86], glass: [92, 110, 118], bayW: 3.1 } },
    { osm: 'w161835042', at: [-1004.03, -614.66], why: '334: brown brick, arched windows with pale stones (2024 to 2026)', set: { wall: [112, 78, 60], trim: [208, 194, 164] } },
    { osm: 'w161835041', at: [-995.67, -572.06], why: '330: brick painted dark grey (2026)', set: { wall: [98, 98, 101], trim: [62, 62, 64] } },
    { osm: 'w398276168', at: [-1029.37, -587.49], why: '342: red brick with cream stone and a cream cornice (March 2025, April 2026)', set: { wall: [156, 72, 55], trim: [222, 207, 172] } },
    { osm: 'w398276164', at: [-1033.38, -587.38], why: '346: red brick (April 2026)', set: { wall: [150, 74, 58], trim: [206, 190, 158] } },
    { osm: 'w126301478', at: [-834.45, -579.35], why: '288 to 292: buff brick and pale stone, teal bay window (April 2026)', set: { wall: [176, 148, 110], trim: [212, 202, 180] } },
    { osm: 'w62255564', at: [-666.17, -563.75], why: '248 and 250: orange brick, buff window arches (August 2026)', set: { wall: [158, 102, 72], trim: [206, 180, 130] } },
    { osm: 'w62255564', at: [-659.66, -584.53], why: '244 and 246: plain red brick (August 2026)', set: { style: FacadeStyle.BrickHouse, wall: [160, 90, 68], trim: [176, 160, 140] } },
    { osm: 'w62255564', at: [-648.09, -569.71], why: '240 and 242: 240 is clad in black boards with a few wide windows (August 2026)', set: { style: FacadeStyle.ModernPodium, wall: [48, 49, 52], trim: [36, 37, 40], glass: [70, 80, 84], bayW: 4.4 } },
    { osm: 'w686365516', at: [-537.33, -566.79], why: '214: buff brick under a dark brown cornice (August 2026)', set: { wall: [190, 158, 114], trim: [74, 54, 43] } },
    { osm: 'w536129164', at: [-531.22, -570.16], why: '212: low, brick painted red (August 2026)', set: { wall: [150, 48, 44] } },
    { osm: 'w150375146', at: [-524.56, -563.77], why: '208: grey painted brick, red-brown woodwork, green shop front (August 2026)', set: { wall: [148, 148, 145], trim: [140, 74, 52] } },
    { osm: 'w61698766', at: [-498.55, -527.9], why: '249 to 267: old dark brown brick, three storeys (August 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [112, 76, 60], trim: [186, 168, 140], groundH: 4.3, floorH: 3.2, bayW: 2.2 } },
    { osm: 'w61698766', at: [-473.7, -528.23], why: '241 and 243: red brick loft, four storeys, wide windows between piers (August 2026)', set: { style: FacadeStyle.BrickWarehouse, wall: [150, 74, 56], trim: [190, 178, 160], groundH: 4.4, floorH: 4, bayW: 3.4 } },
    { osm: 'w61698766', at: [-434.61, -528.75], why: '225 to 239: low old houses painted dark grey, black and dark red (August 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [68, 67, 66], trim: [90, 88, 88], groundH: 4.1, floorH: 3.1, bayW: 2.2 } },
    { osm: 'w541415598', at: [-2253.91, -601.76], why: '744: buff brick, brown windows (August 2026)', set: { wall: [184, 156, 116], trim: [96, 66, 52] } },
    { osm: 'w545358370', at: [-2226.18, -584.71], why: '730, corner of Claremont Street: white paint coming off the brick, brown roof (August 2026)', set: { wall: [208, 204, 194], trim: [104, 78, 62] } },
    { osm: 'w545358361', at: [-2200.08, -601.35], why: '720: olive grey plaster (July 2025)', set: { style: FacadeStyle.BrickHouse, wall: [150, 146, 116], trim: [112, 74, 48] } },
    { osm: 'w545358360', at: [-2190.45, -595.48], why: '716 and 718: plain dark brown brick (July 2025)', set: { style: FacadeStyle.BrickHouse, wall: [104, 66, 54], trim: [70, 62, 58] } },
    { osm: 'w541415609', at: [-2308.08, -597.96], why: '786: dark red painted brick (July 2025)', set: { wall: [140, 46, 44], trim: [206, 200, 190] } },
    { osm: 'w681393371', at: [-1103.76, -531.78], why: '439: red brick, dark dormers (September 2026)', set: { wall: [152, 80, 62], trim: [64, 62, 64] } },
    { osm: 'w536134194', at: [-2691.07, -600.73], why: '894, corner of Crawford Street: buff painted brick over a black shop front (August 2026)', set: { wall: [198, 182, 152], trim: [176, 160, 132] } },
    { osm: 'w472376547', at: [-2680.91, -600.48], why: '890: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w472376544', at: [-2674.91, -600.66], why: '888: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w472376545', at: [-2671.33, -600.61], why: '886: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w1002159218', at: [-2666.3, -600.55], why: '884: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w1002159219', at: [-2662.14, -600.46], why: '882: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w472376543', at: [-2652.37, -614.64], why: '872 to 880: red brick row with brick piers (August 2026)', set: { wall: [158, 72, 52], trim: [128, 54, 42] } },
    { osm: 'w541409431', at: [-2779.83, -611.72], why: 'next to the lane: brick painted bright blue (August 2026)', set: { wall: [42, 88, 164], trim: [214, 214, 210] } },
    { osm: 'w535658018', at: [-3463.45, -621.08], why: '1138: dark brown brick with pale joints, black windows (September 2026)', set: { style: FacadeStyle.BrickHouse, wall: [78, 66, 61], trim: [40, 40, 42] } },
    { osm: 'w535658008', at: [-3447.67, -616.52], why: '1130: black boards under a slate roof (September 2026)', set: { wall: [56, 54, 55], trim: [42, 42, 44] } },
    { osm: 'w303502844', at: [-1146.92, -1111.52], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [118, 74, 56], trim: [124, 108, 98] } },
    { osm: 'w303502844', at: [-1159.81, -1120.78], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [113, 71, 54], trim: [124, 108, 98] } },
    { osm: 'w303502844', at: [-1160.77, -1124.83], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [121, 76, 58], trim: [124, 108, 98] } },
    { osm: 'w303502844', at: [-1159.77, -1124.82], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [115, 72, 55], trim: [124, 108, 98] } },
    { osm: 'w303502844', at: [-1159.68, -1132.44], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [117, 74, 57], trim: [124, 108, 98] } },
    { osm: 'w303502844', at: [-1146.62, -1137.32], y0: 4.6, why: '318 to 328 Spadina Avenue: one row of red-brown brick, taupe panels round the windows (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickVictorian, wall: [111, 70, 53], trim: [124, 108, 98] } },
    { osm: 'w467492560', at: [-1146.48, -1141.31], y0: 4.6, why: '332 to 340 Spadina Avenue: deep red brick with white stone over arched windows (photograph of 10 October 2025)', set: { style: FacadeStyle.BrickVictorian, wall: [122, 75, 60], trim: [214, 208, 196] } },
    { osm: 'w467492560', at: [-1158.44, -1154.18], y0: 4.6, why: '332 to 340 Spadina Avenue: deep red brick with white stone over arched windows (photograph of 10 October 2025)', set: { style: FacadeStyle.BrickVictorian, wall: [127, 74, 60], trim: [214, 208, 196] } },
    { osm: 'w467492560', at: [-1160.41, -1162.08], y0: 4.6, why: '332 to 340 Spadina Avenue: deep red brick with white stone over arched windows (photograph of 10 October 2025)', set: { style: FacadeStyle.BrickVictorian, wall: [130, 73, 60], trim: [214, 208, 196] } },
    { osm: 'w467492560', at: [-1146.39, -1168.26], y0: 4.6, why: '332 to 340 Spadina Avenue: deep red brick with white stone over arched windows (photograph of 10 October 2025)', set: { style: FacadeStyle.BrickVictorian, wall: [124, 74, 60], trim: [214, 208, 196] } },
    { osm: 'w184487246', at: [-1105.67, -1099.45], why: '293 Spadina Avenue, Hua Sheng: orange-brown brick between wide bands of windows, taupe panels (photograph of 2 September 2026)', set: { style: FacadeStyle.BrickHouse, wall: [158, 100, 72], trim: [140, 122, 106] } },
    { osm: 'w184486722', at: [-812.33, -1010.85], why: '393 Dundas Street West: long rough bricks in grey beige, dark ribbon windows (photograph of 2 September 2026)', set: { wall: [163, 155, 144], trim: [84, 78, 72] } },
    { osm: 'w102596802', at: [-1111.08, -417.6], why: 'South-east corner of Spadina and Richmond: two storeys of ochre brown brick (photograph of 22 May 2026)', set: { style: FacadeStyle.BrickHouse, wall: [160, 128, 86], trim: [70, 64, 58] } },
    { osm: 'w102596804', at: [-1111.3, -401.07], why: 'Spadina south of Richmond, east side: orange red brick, pale stone under the windows (photograph of 22 May 2026)', set: { wall: [164, 84, 56], trim: [204, 186, 160] } },
    { osm: 'w61698675', at: [-725.98, -489.29], why: '150 John Street: cream panels, blue glass, the two lower storeys of brown granite (photographs of 15 August 2026)', set: { wall: [222, 215, 202], trim: [122, 84, 66], glass: [58, 92, 112] } },
    { osm: 'w204498124', at: [-674.04, -409.86], why: '133 John Street: old brick house painted black, empty (photographs of 15 August 2026)', set: { wall: [48, 49, 52], trim: [104, 102, 98] } },
    { osm: 'w179076434', at: [-678.63, -440.45], why: '145 John Street, The Ballroom: cream painted brick, dark red piers (photographs of 15 August 2026)', set: { wall: [212, 202, 178], trim: [124, 50, 50], glass: [44, 46, 50] } },
    { osm: 'w390815840', at: [-945.89, -1013.52], why: '441 and 443 Dundas Street West, corner of Huron Street: brick painted white (photograph of 2 September 2026)', set: { wall: [218, 216, 210], trim: [172, 170, 164] } },
  ],
  fronts: [
    { was: 'Scotiabank', at: [-553.33, -549.63], why: '222 Queen Street West: glass between two red fields (photographs of August 2026)', u: [6.6, 18.1] },
    { was: "McDonald's", at: [-1154.98, -552.7], why: 'glazed from the corner to the brick pier, way in beside the corner post', type: 'counter', u: [7, 13.51], door: 'r' },
    { was: "McDonald's", at: [-1151.67, -556.66], why: 'glazed from the corner to the red post, way in near the corner', type: 'counter', u: [0.6, 7.42], door: 'l' },
  ],
  signs: `
Scotiabank | wall | #cf1b24 | #ffffff | A | Scotiabank | | at:-549.6;-549.6 up:7.55 out:0.42 bare:1
Aritzia* | wall | black | #e3c98f | C | Aritzia | | at:-812.9;-548.9
Tim Hortons* | band | #f3f1ea | #c3122c | S | Tim Hortons | | at:-1108.5;-531.3
Kinton Ramen | wall | corten | #f4d01f | JU | Kinton Ramen
Eurofab | box | #cf86ad | #ffffff | MT | Eurofab | | rim:#f3dbe8
L&M Trading Company | wall | bronze | #cbb468 | SD | L & M
Downtown Fabrics | box | #f1f0ec | #c8202b | AU | Downtown Fabrics | 436 Queen St. W | sc:#2a2c31
JD Barbers | wall | black | #ffffff | AX | JD Barbers
TB Twin Bros Vape Shop | wall | black | #ffffff | AU | Twin Bros | Vape
Off the Wall | wall | black | #ffffff | AUi | Off the Wall
Bling Bling On Queen | box | #38509a | #f3c63c | S | Bling Bling
Raku | wall | white | #26272a | JT | Raku
Drom Taberna | box | #b3202a | #ffffff | MU | Drom | Taberna
Bar Karma | board | black | #c9a24b | L | Bar Karma
Hyve | wall | gloss | #ead9d8 | JT | Hyve
Miss Ivy | wall | forest | #d2ae5c | MT | Miss Ivy
Pho 90 | wall | black | #22b14c | AU | Pho 90
Good Company TO | wall | white | #b8892f | SB | Good Company
Poulet Rouge | box | #f2dba8 | #d2202c | SK | Poulet Rouge
Geologic | board | #94503a | #17171a | Lm | Geologic | | edge:none
Trapped Escape Rooms & Lounge | wall | charcoal | #d6d8da | CI | Trapped | Escape Rooms
Garage | wall | grey | #f0909c | AE | Garage
The Great Canadian Sox Shop | wall | black | #ffffff | An | The Great Canadian Sox Shop
XS Toronto | wall | black | #d8b13a | D | XS | Piercings · Fine Jewellery
Saje | wall | charcoal | #93c572 | SP | Saje | Natural Wellness
Neon | wall | white | #1d56a8 | MU | Neon
Love Shop | wall | black | #ffffff | AU | Love Shop
Getoutside Shoes | wall | black | #ffffff | M | getoutside
Naan Kabob | wall | navy | #ffffff | AU | Naan Kabob | Modern Afghan Kitchen | sc:#e2a33b
Dragon Vape | wall | black | #ffffff | AX | Dragon Vape
Baba Shawarma | wall | black | #ffffff | N | Ba-Ba Shawarma
Nord Lyon, Nord Lyon Cafe | wall | black | #ffffff | JU | Nord Lyon
Tribal Rhythm | box | #d8d4ba | #45553c | CI | Tribal Rhythm
Ginger | box | #1f2f86 | #ffffff | P | Ginger | Vietnamese Cuisine | bar:#d2232a
Queen Mother Cafe | board | #40322a | #dccfae | JT | Queen Mother Cafe | | edge:none
4Ever Sushi | wall | black | #ffffff | AU | 4Ever
Tower Barbershop | wall | grey | #ffffff | O | Barbershop
Big Way Hot Pot | band | #86202a | #ffffff | AX | Big Way | Hot Pot
Reiwatakiya | wall | charcoal | #f4f4f6 | F | reiwatakiya
Gianni's Gelato | wall | black | #df2a2e | Lm | Gianni's Gelato | Panini · Caffè · Dolci
HotBlack Coffee | wall | red | #ffffff | SK | HotBlack | Coffee
Liberty Pizza | wall | forest | #ffffff | JU | Liberty | Pizzeria
Ikkousha Ramen | band | #b02c1d | #f0c75a | CI | Ikkousha | Ramen | rim:#d3a64a
Queen Dental | wall | black | #ffffff | D | Queen Dental
Sud Forno | wall | black | #ffffff | JU | Sud Forno
Toy Terminal | box | #ffd21c | #d2232a | X | Toy Terminal
Psyche | wall | grey | #eceef0 | JT | Psyche
Maguire | wall | black | #ffffff | JT | Maguire
Cutler and Gross | wall | white | #17171a | AX | Cutler and Gross
Shawarma West | wall | black | #ffffff | AX | Shawarma West | | ink:West=#f0682a
Civilian | wall | black | #ffffff | PU | Civilian
Bailey Nelson | wall | black | #ffffff | JT | Bailey Nelson
Sanko Trading Co. | box | #f2efe4 | #c8262c | X | Sanko | Japanese Foods & Gift Shop | sc:#17171a
Doc's Leathers | board | black | #ffffff | W | Doc's Leathers
The Rex | wall | charcoal | #2f63bd | AX | The Rex
Fresh | wall | black | #ffffff | SB | Fresh | Kitchen + Juice Bar
Chadon Beni | wall | bronze | #a9e0c4 | SD | Chadon Beni
Ron's Cigar Store | wall | black | #e6e2d8 | PU | Ron's Cigar Store
Family Mart | box | #ffffff | #1d7a5a | A | Family Mart | 7 Days
Saigon Pai | wall | black | #f5d327 | AE | Saigon Pai
Fresh Burger | wall | black | #f5c92c | SD | Fresh Burger | | ink:Fresh=#ffffff
KingSlice | wall | charcoal | #ffffff | P | KingSlice
Hua Sheng Supermarket* | band | #c8161d | #ffffff | AE | Hua Sheng Supermarket | 293-299 Spadina Ave. | zh:華盛超級市場 rim:#ffffff
Juicy Dumpling | box | #c4142c | #ffffff | F | Juicy Dumpling | | ink:JUICY=#f7c21c zh:城隍廟小吃
People Hair Salon* | box | #f1f1ee | #2c4fa3 | PU | People Hair Salon | | zh:大衆髮廊
More than Noodles* | box | #cf3a30 | #ffffff | AN | More Than Noodle | | zh:辛佬伍牛肉面
Cafe La_On | box | #4c1518 | #f1e6cf | P | La.On | Sweets & Coffee
New Hong Fatt BBQ* | box | #c3222b | #ffffff | PU | Hong Fatt B.B.Q. | | zh:鴻發燒臘
David Fashion | wall | black | #3f8fd8 | SK | David
Kyu Shon Hong Co.* | box | #b01c22 | #f3e3b0 | PU | Kyu Shon Hong Co. Ltd. | | zh:僑信行
vape4change | wall | black | #ffffff | F | vape4change
Dumpling House Restaurant | box | #c3161d | #ffffff | PU | Dumpling House Restaurant | | zh:東方餃子樓
Bánh Mì Nguyên Hương* | box | #f7d417 | #c3161d | PU | Bánh Mì Nguyên Hương | | zh:源香麵飽店
Shi MiaoDao* | box | #c9cbcc | #17181a | P | Shi MiaoDao | Yunnan Rice Noodle | zh:雲南過橋米線
Great Mountain Ginseng* | box | #efe6e4 | #b3202a | PU | Great Mountain Ginseng | | zh:大山行
techzone | wall | black | #d9dde2 | A | TechZone | Personalize Your Phone
Zhen Zhen Health Center* | box | #a8c832 | #f6e52a | A | Zhen Zhen Health Center
Taste of China* | box | #d01a17 | #ffffff | P | Taste of China | Seafood Restaurant | rim:#f2c230 zh:匯豪軒海鮮酒家
You & Me Canada Gift* | wall | black | #e02a2a | AN | You & Me Canada Gifts
Saigon Optical | wall | walnut | #2f55e8 | MU | Saigon Optical | Doctors of Optometry
Pho Pasteur | box | #1f2f8f | #ffffff | PU | Phở Pasteur | Vietnamese Cuisine | bar:#ffffff zh:巴斯德牛肉粉
Vita Pharmacy | box | #d3141b | #ffffff | AN | Vita Pharmacy | | zh:仁安藥房
Lucky Moose* | wall | charcoal | #f3e6c0 | A | Lucky Moose Food Mart | | zh:金牛城超市
Lisa's Gems & Watches* | box | #b9151b | #f6c630 | AU | Lisa's Gems & Watches | | zh:福生珠寶鐘錶行
Tong Tong Health Beauty Center* | box | #0d6b40 | #f0d23a | P | Tong Tong Health Beauty Centre | | zh:桐桐健康美容中心
A&F Canada Gifts* | box | #a51d26 | #ffffff | PU | A&F Canada Gifts | T-Shirts · Caps
Wing Shing Herbs Store, Wing Shing China's Herb Centre* | box | #4b2136 | #e2c07a | P | Wing Shing |
Royal Gift Shop | box | #a51d26 | #ffffff | A | Royal Gift Shop | | zh:加拿大皇家礼品行
Currency Shoppe | box | #f1f1ee | #24262c | JU | Currency Shoppe
The Gift Corner | box | #a81c22 | #ffffff | F | The Gift Corner
Blessing In Disguise Pub | box | #17171a | #c8202a | Q | Blessing In Disguise | Bistro - Bar | sc:#ffffff
The Ballroom Bowl | wall | black | #ffffff | E | The Ballroom | Bowl · Sports · Bar · Games · Grill
`.trim().split('\n'),
};
