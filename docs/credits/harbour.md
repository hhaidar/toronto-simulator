# Harbour credits

`public/data/harbour.png` (land cover) and `public/data/harbour.json` (shorelines, lanes, buildings, trees, lamps, docks, runways, buoys) are made by `bun tools/data/harbour.ts`.
They describe the Toronto Islands, Billy Bishop airport, the port lands, Ontario Place and the ground of the city around the modelled square.

## OpenStreetMap

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Outlines of land and ponds, land use, lanes and their surfaces, building plans, heights and storeys, trees, street lamps, piers, moorings, buoys, runways, taxiways, aircraft stands | Toronto.osm.pbf, extract by BBBike | https://download.bbbike.org/osm/bbbike/Toronto/ | Open Database License 1.0 |

Author: OpenStreetMap contributors, https://www.openstreetmap.org/copyright. Licence text: https://opendatacommons.org/licenses/odbl/1-0/

> © OpenStreetMap contributors, available under the Open Database License.

Both files contain a substantial part of the OpenStreetMap data and are therefore offered under the same licence, the ODbL 1.0.

## Changes and additions

- Shapes were simplified, buildings that the city's own skyline (`horizon.json`) already has were left out, and heights that the map does not give were estimated from the kind and size of the building.
- The coast beyond the extract (Etobicoke to Burlington, the Bluffs to Oshawa) was sketched by hand from general knowledge and only serves as a distant line.
- Trees that are not on the map are scattered by land use, with a fixed seed; lamps are added along lanes that have none.
- The Cinesphere, the Ontario Place pods, the Gibraltar Point lighthouse, the airport tower, chimneys, beacons, the wind turbine, the big wheel, aircraft and boats are simple models written for this project. They carry no logos, names or liveries of real companies.

## The town around the modelled square

`public/data/town.bin` (buildings and streets between the edge of the square and about 6.5 km) is made by `bun tools/data/town.ts`, `public/data/ways.json` (railway lines and the elevated expressway there) by `bun tools/data/ways.ts`. The first leaves out what `buildings.json`, `horizon.json` and the harbour files already show, the second goes on where the roads and rails of `streets.json` end, so run them again after those have changed.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Outlines and heights of the buildings | 3DMassingShapefile_2025_WGS84.zip | https://open.toronto.ca/dataset/3d-massing/ | Open Government Licence – Toronto |
| Streets and their widths, railway lines, the expressway and its bridges, what a building is used for, garages | Toronto.osm.pbf, extract by BBBike | https://download.bbbike.org/osm/bbbike/Toronto/ | Open Database License 1.0 |

> Contains information licensed under the Open Government Licence – Toronto.
>
> © OpenStreetMap contributors, available under the Open Database License.

Both files contain a substantial part of the OpenStreetMap data and are therefore offered under the ODbL 1.0 as well.

Changes: every outline is replaced by a few rectangles, terraces are divided into single houses, and roof shapes, materials, colours, doors, shopfronts, porches, chimneys, parked cars and garden trees are made up with a fixed seed. Buildings that the square, the skyline or the harbour already show are left out.

## Midtown, Queen's Park and Mimico

The land around the other maps comes from the same tools and the same sources; how far each layer reaches is written in `src/shared/around.ts`. Differences:

- The shoreline is that of OpenStreetMap from Oakville to Ajax; only where Mimico itself stands at the lake it is the one of its own `streets.json`. Nothing but the ends beyond Oakville and Ajax is sketched by hand.
- The city's survey of its buildings ends at the city limits. West of Etobicoke Creek, in Mississauga, the houses are building outlines of OpenStreetMap (ODbL). Many carry no height there; it is then estimated from the kind and size of the building.
- The CN Tower, seen from these maps, is a simple shape in `src/render/water/works.ts`.

## Boats

`src/render/water/courses.ts` holds the courses of everything that sails on the lake.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Lines of the three island ferries and of the airport shuttle | Toronto.osm.pbf, extract by BBBike | https://download.bbbike.org/osm/bbbike/Toronto/ | Open Database License 1.0 |

> © OpenStreetMap contributors, available under the Open Database License.

Changes: the lines were simplified and moved so that boats keep clear of each other, of buoys and of the shore, and the timetable is made up. The courses of the water taxis, the tour boat, the schooner, the motor boats and the sailing boats are invented. All boats are models written for this project (`vessels.ts`, `craft.ts`), in the manner of the boats one sees there, without names or company logos.

## Queens Quay and the Spadina WaveDeck

The deck (`src/models/landmarks/wave-deck.ts`), the water below it (`src/shared/slips.ts`) and the granite of Queens Quay (`quaySetts` in `src/render/wgsl/road.wgsl`) are drawn for this project. Photographs and drawings were only looked at; nothing is copied from them.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Where the deck lies and how large it is | OpenStreetMap, way 683024654, © OpenStreetMap contributors | https://www.openstreetmap.org/way/683024654 | Open Database License 1.0 |
| Order of its beams, heights of two cross-sections, bench, wood, steel | ASLA 2009 Professional Awards, Spadina WaveDeck (West 8 and DTAH) | https://www.asla.org/2009awards/454.html | looked at only |
| Two colours of granite, width of the promenade, kerbs, how far the new street reaches | Waterfront Toronto, Queens Quay West | https://www.waterfrontoronto.ca/our-projects/queens-quay-west | looked at only |
| Weathered wood, posts at the edge | "Harbour Terrace, Toronto 2025" by Chicken4War | https://commons.wikimedia.org/wiki/File:Harbour_Terrace,_Toronto_2025.jpg | CC BY-SA 4.0, looked at only |
| Pattern of the paving | "Looking south out the window of a Flexity, on Queen's Quay, on route 509, 2016 07 01" (10) and (12) to (25) by OldYorkGuy | https://commons.wikimedia.org/wiki/File:Looking_south_out_the_window_of_a_Flexity,_on_Queen%27s_Quay,_on_route_509,_2016_07_01_(20).JPG_-_panoramio.jpg | CC BY-SA 3.0, looked at only |

Guesses: the wave between the two published cross-sections is read from photographs, and so are the size of a stone (about 15 by 10 cm), the size of a leaf (about 5 m) and the width of its outline (about 35 cm). Where each leaf lies and which way it points is made up with a fixed seed.

## Harbour Terrace and the trail on Queens Quay

The house at 401 Queens Quay West (`src/models/landmarks/harbour-terrace.ts`), the bench `quay_bench` (`src/models/props/waterfront.ts`), the two lines in the middle of the trail and the round beds of its trees (`src/world/ground.ts`, `src/render/wgsl/marks.wgsl`) are drawn for this project. Photographs were only looked at; nothing is copied from them.

| Used for | Resource | Source | Licence |
| --- | --- | --- | --- |
| Outline of the house, where the trail runs | OpenStreetMap, way 35980714, © OpenStreetMap contributors | https://www.openstreetmap.org/way/35980714 | Open Database License 1.0 |
| Heights of its two parts (18.75 and 24.86 m) | 3D Massing | https://open.toronto.ca/dataset/3d-massing/ | Open Government Licence – Toronto |
| Architect and year | Toronto Society of Architects, Harbour Terrace | https://torontosocietyofarchitects.ca/buildings/harbour-terrace/ | looked at only |
| Order of windows and balconies of the west front, saw teeth of the roof | "Harbour Terrace, Toronto 2025" by Chicken4War | https://commons.wikimedia.org/wiki/File:Harbour_Terrace,_Toronto_2025.jpg | CC BY-SA 4.0, looked at only |
| The same front from the south-west | "Toronto, November 13, 2023 - 025" by Another Believer | https://commons.wikimedia.org/wiki/File:Toronto,_November_13,_2023_-_025.jpg | CC BY-SA 4.0, looked at only |
| Green and blue line, bench, round beds of the trees | "Exploring Queen's Quay, 2016 07 03 (5)" by OldYorkGuy | https://commons.wikimedia.org/wiki/File:Exploring_Queen%27s_Quay,_2016_07_03_(5).JPG_-_panoramio.jpg | CC BY-SA 3.0, looked at only |

Guesses: the south and east fronts of the house follow the order of the west front, the windows of its street front are known only from the pavement, and which rooms are lit and what stands in them, on the ground floor too, is made up with a fixed seed. The lines (11 cm, 6 cm apart) and the beds (1.8 m) are estimated against a bicycle wheel in the photograph. Trees which the City's list puts on the asphalt or on the kerb of the tracks were moved into the paved strip between them, by 2.5 m at most.
