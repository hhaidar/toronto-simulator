# Credits for the lie of the land

`public/data/rise.json` (and the same file in the folder of every other map) holds the height of the ground, one number every 160 m. It is made by `bun tools/data/rise.ts`.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Height of the bare ground | High Resolution Digital Elevation Model Mosaic (HRDEM Mosaic), terrain model from laser scans of 2023 and 2024 | Natural Resources Canada, https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b | Open Government Licence – Canada |

> Contains information licensed under the Open Government Licence – Canada, https://open.canada.ca/en/open-government-licence-canada.

## Changes

- Every number is the height of a plane laid through the ground within 130 m; building pits, cuttings and embankments are left out of it, because the city has models of its own for them.
- The zero is the promenade along the harbour, 76.6 m above the sea. The lake lies level, and so does whatever stands within 160 m of it.
- Slopes are limited to 3 in 100. In a few places, such as the bluff of Fort York and the ravines of Midtown, the real ground is steeper.
