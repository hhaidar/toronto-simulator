# Building credits

`public/data/buildings.json` and `public/data/horizon.json` are made by `bun tools/data/buildings.ts` from the two open data sets below.
The shapes were cleaned, simplified, merged and restyled for this project, and the city's sloping ground was made flat.

## City of Toronto, 3D Massing

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Shapes and heights in `buildings.json` | 3DMassingMultipatch_2026_WGS84.zip | https://open.toronto.ca/dataset/3d-massing/ | Open Government Licence – Toronto |
| Ground elevations | 3DMassingShapefile_2026_WGS84.zip | https://open.toronto.ca/dataset/3d-massing/ | Open Government Licence – Toronto |
| Cross-check of doubtful shapes, outlines of towers that are only a stump in the model of 2026 (`tools/data/buildings-skyline.ts`), and all of `horizon.json` | 3DMassingShapefile_2025_WGS84.zip | https://open.toronto.ca/dataset/3d-massing/ | Open Government Licence – Toronto |

Author: City of Toronto, City Planning. Licence text: https://open.toronto.ca/open-data-license/

> Contains information licensed under the Open Government Licence – Toronto.

## OpenStreetMap

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Names, uses, storeys, materials, colours, streets and businesses; outlines of buildings missing from the city's model | Toronto.osm.pbf, extract by BBBike | https://download.bbbike.org/osm/bbbike/Toronto/ | Open Database License 1.0 |

Author: OpenStreetMap contributors, https://www.openstreetmap.org/copyright. Licence text: https://opendatacommons.org/licenses/odbl/1-0/

> © OpenStreetMap contributors, available under the Open Database License.

`buildings.json` contains a substantial part of the OpenStreetMap data and is therefore offered under the same licence, the ODbL 1.0.

## Not from any data set

- Cladding, glass colours and official roof heights of about 190 well-known buildings (`tools/data/buildings-known.ts`) were written by hand.
- Heights of towers finished since 2025, and how far the unfinished ones are (`tools/data/buildings-skyline.ts`, `src/models/props/rising-plan.ts`): published figures, named there, checked against the shadows in satellite pictures of August to November 2026. Contains modified Copernicus Sentinel data 2026.
- Shops marked `real: false` are invented. Real businesses appear by name only, as plain lettering; no logos or brand artwork are used.

## Looked at, not included

Photographs on Wikimedia Commons. Panes and folds of Royal Bank Plaza (`tools/data/buildings-pleat.ts`) were counted on them and its colours judged by eye; no picture, and nothing traced from one, is part of the project.

- "Royal Bank Plaza 2025-05-24" by JK Liu, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Royal_Bank_Plaza_2025-05-24.jpg
- "View from CN Tower 2023j" by Antony-22, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:View_from_CN_Tower_2023j.jpg

## The Well

Model in `src/models/landmarks/the-well.ts`, `well-lane.ts`, `well-parts.ts` and `well-plan.ts`.

- Footprints, the edges of the lane, levels, stairs, footbridges and most of the shops: OpenStreetMap, © OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright
- Heights and upper storeys: City of Toronto, 3D Massing (see above). Contains information licensed under the Open Government Licence – Toronto.
- Heights of floors in the lane, bays, arches, bracing and colours were judged by eye on the photographs below and on pictures on the architects' pages. None of them is part of the project and nothing was traced from one. Names of shops are plain lettering.

Photographs on Wikimedia Commons, looked at only:

- "Inside The Well, Toronto 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Inside_The_Well,_Toronto_2026.jpg
- "Inside of Wellington Market, The Well, Toronto 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Inside_of_Wellington_Market,_The_Well,_Toronto_2026.jpg
- "Night in Toronto outside The Well, 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Night_in_Toronto_outside_The_Well,_2026.jpg
- "Stairs at The Well, Toronto 2025" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Stairs_at_The_Well,_Toronto_2025.jpg
- "Sweat and Tonic building at The Well at night, Toronto 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Sweat_and_Tonic_building_at_The_Well_at_night,_Toronto_2026.jpg
- "The Well, Toronto, March 16 2025 (01)" by Dillan Payne, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:The_Well,_Toronto,_March_16_2025_(01).jpg
- "The Well, Toronto, Ontario, 2025-08-25" by Chris Woodrich, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well,_Toronto,_Ontario,_2025-08-25.jpg
- "The Well, Toronto 2025" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well,_Toronto_2025.jpg
- "The Well - 20240210" by Sikander Iqbal, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_-_20240210.jpg
- "The Well - 20250816" by Sikander Iqbal, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_-_20250816.jpg
- "The Well at night, Toronto 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_at_night,_Toronto_2026.jpg
- "The Well in Toronto, July 7 2025 (02)" by Dillan Payne, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_in_Toronto,_July_7_2025_(02).jpg
- "The Well in Toronto, May 13 2026 (01)" by Dillan Payne, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_in_Toronto,_May_13_2026_(01).jpg
- "The Well logo, Toronto, Ontario, 2025-08-25" by Chris Woodrich, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_logo,_Toronto,_Ontario,_2025-08-25.jpg
- "The Well neighbourhood - 20230801" by Sikander Iqbal, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_neighbourhood_-_20230801.jpg
- "The Well with GO Train in foreground, Toronto, Ontario, 2025-08-25" by Chris Woodrich, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:The_Well_with_GO_Train_in_foreground,_Toronto,_Ontario,_2025-08-25.jpg
- "Toronto at dusk from The Well, 2026" by Chicken4War, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Toronto_at_dusk_from_The_Well,_2026.jpg
- "View of The Well Redevelopment Project in Toronto" by Iamnoone069, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:View_of_The_Well_Redevelopment_Project_in_Toronto.jpg

## Canadian Broadcasting Centre

Model in `src/models/landmarks/cbc-centre.ts`, `cbc-plan.ts`, `cbc-parts.ts`, `cbc-roof.ts`, `cbc-hall.ts` and `cbc-street.ts`.

- Outline on the ground and tenants: OpenStreetMap, © OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright
- Heights, the grid of the frame, roof and atrium were measured on the photographs below, colours judged by eye. No picture is part of the project. The emblem is a plain rosette of our own, not the broadcaster's mark; names are plain lettering.
- Nobody's picture shows Wellington Street: that side follows the grid of the others.

Photographs on Wikimedia Commons, looked at only:

- "Canadian Broadcasting Centre August 2017 01" by Arild Vågen, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Canadian_Broadcasting_Centre_August_2017_01.jpg
- "Canadian Broadcasting Centre View from CN Tower 1" by Balcer~commonswiki, Public domain, https://commons.wikimedia.org/wiki/File:Canadian_Broadcasting_Centre_View_from_CN_Tower_1.jpg
- "Canadian Broadcasting Centre 2025-04-23" by JK Liu, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Canadian_Broadcasting_Centre_2025-04-23.jpg
- "Canadian Broadcasting Centre 2023" by Canmenwalker, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Canadian_Broadcasting_Centre_2023.jpg
- "Looking Down Wellington Street West from John Street Between the Canadian Broadcasting Centre and Metro Hall, Toronto, Ontario (29376642083)", CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:Looking_Down_Wellington_Street_West_from_John_Street_Between_the_Canadian_Broadcasting_Centre_and_Metro_Hall,_Toronto,_Ontario_(29376642083).jpg (the side on Wellington Street)
- "Barbara Frum Atrium 1" by Ibagli, Public domain, https://commons.wikimedia.org/wiki/File:Barbara_Frum_Atrium_1.JPG
- "Toronto (5106568262)" by Guilhem Vellut from Annecy, France, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Toronto_(5106568262).jpg
- "Barbara Frum Atrium 2" by Ibagli, Public domain, https://commons.wikimedia.org/wiki/File:Barbara_Frum_Atrium_2.JPG
- "Glenn Gould Studio Toronto" by Joseph Brent from New York, USA, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:Glenn_Gould_Studio_Toronto.jpg
- "Barbara Frum Atrium 2024" by Canmenwalker, CC BY 4.0, https://commons.wikimedia.org/wiki/File:Barbara_Frum_Atrium_2024.JPG
