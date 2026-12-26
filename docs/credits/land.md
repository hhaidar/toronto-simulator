# Credits for the lie of the land

`public/data/rise.json` (and the same file in the folder of every other map) holds the height of the ground, one number every 160 m. It is made by `bun tools/data/rise.ts`. `public/data/land.json` holds the same ground in more detail for downtown, one number every 20 m (`tools/data/land.ts`), `public/data/landphone.json` the same in larger squares for phones, and `src/shared/rail-heights.ts` the height of the railway (`tools/data/rail-heights.ts`); both are used only when the new land is switched on.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Height of the bare ground | High Resolution Digital Elevation Model Mosaic (HRDEM Mosaic), terrain model from laser scans of 2023 and 2024 | Natural Resources Canada, https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b | Open Government Licence – Canada |

> Contains information licensed under the Open Government Licence – Canada, https://open.canada.ca/en/open-government-licence-canada.

## Changes

- Every number is the height of a plane laid through the ground within 130 m; building pits, cuttings and embankments are left out of it, because the city has models of its own for them.
- The zero is the promenade along the harbour, 76.6 m above the sea. The lake lies level, and so does whatever stands within 160 m of it.
- Slopes are limited to 3 in 100. In a few places, such as the bluff of Fort York and the ravines of Midtown, the real ground is steeper.

In `land.json`:

- The heights are fitted to the streets. What lies on railways, below bridges and below houses is left out, and the ground below smaller churches and halls is as level as the streets beside it allow. Large buildings stand level above their doors: `level` holds their outlines (from the map data) and one height for each, the middle between the highest and the lowest ground along their walls.
- Where the survey shows the railway instead of the street below it (King, Queen and Dufferin Street), the street runs straight from one mouth of the underpass to the other, low enough for a streetcar. The ends of the Bathurst Street bridge and of Garrison Crossing lie high enough for a train to pass. These heights are assumed, not measured.
- The zero is 76.1 m above the sea.
- Canoe Landing Park and the campus beside it stand on terraces of their own (`src/shared/canoe-ground.ts`), read off the same survey at 1 m. The heights of the parapets are guesses.
- The railway follows the tracks as measured, smoothed. Below the bridges of Strachan Avenue and Dufferin Street its southern line lies a little lower than measured, 6 m below the street.

In the ground of the Don Valley map (`valley` in `public/data/valley/rise.json`, made by `bun tools/valley/lie.ts` and `tools/valley/mesh.ts`):

- The same survey, read every 5 m of the map projection, in one file that is fetched once (`bun tools/valley/fetch.ts`). It is parted into gently rising land for the streets and the valley below them.
- Along the parkway and its ramps the ground is laid level with the road, and beside the rivers it is dug a little deeper than measured, because the survey sees only the surface of the water.
- The courses and outlines of the Don River, its branches and Taylor-Massey Creek, the woods, the roads and the bridges come from OpenStreetMap, © OpenStreetMap contributors, Open Database License (ODbL) 1.0. The heights of the bridges and the shapes of the Prince Edward Viaduct and the Leaside Bridge are read off photographs and published measures, no photograph is part of the map.
