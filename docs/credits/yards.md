# Credits for the ground between the houses

`public/data/yards.bin` holds lawns, asphalt yards, paved courts, playgrounds, building sites, the trees on private ground, and what stands there. It is made by `bun tools/data/region-fetch.ts` (downloads) and `bun tools/data/yards.ts`.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| What grows and what is paved, 16 cm per pixel, with infrared | South Central Ontario Orthophotography Project (SCOOP) 2023 | Ontario Ministry of Natural Resources, https://geohub.lio.gov.on.ca/maps/5ce3ba3176564c46969f064453742f1a/about | Open Government Licence – Ontario |
| The same, in eight classes | City of Toronto, Forest and Land Cover, 2018, landcover2018_gdb.zip | https://open.toronto.ca/dataset/forest-and-land-cover/ | Open Government Licence – Toronto |
| Trees on private ground and their height | City of Toronto, Topographic Mapping – Physical Location of Trees, tree_wgs84.zip | https://open.toronto.ca/dataset/topographic-mapping-physical-location-of-trees/ | Open Government Licence – Toronto |
| What is still green today | Copernicus Sentinel-2 L2A, tile 17TPJ, 2026-08-05 | Cloud-optimised copies at https://registry.opendata.aws/sentinel-2-l2a-cogs/ (Element 84) | Free, full and open access to Copernicus Sentinel data, https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice |
| Playgrounds, ball courts, building sites, cleared land, dog runs, footpaths | OpenStreetMap, Toronto.osm.pbf, extract by BBBike | https://download.bbbike.org/osm/bbbike/Toronto/ | Open Database License 1.0 |

> Contains information licensed under the Open Government Licence – Ontario, https://www.ontario.ca/page/open-government-licence-ontario. © 2023 King's Printer for Ontario.

> Contains information licensed under the Open Government Licence – Toronto.

> Contains modified Copernicus Sentinel data 2026.

> © OpenStreetMap contributors, available under the Open Database License.

## Changes

- Outlines are drawn from the pictures and smoothed. The front garden of a house is either all lawn or all paved, whichever covers more of it.
- Tubs, benches, play equipment, rows of parked cars and the lines of ball courts are set by rule, not taken from a source. Kinds of trees are guessed.
- Nothing is taken from the City's own air photos, whose licence is not open.
