# Street data credits

`public/data/streets.json` is built by `bun tools/data/streets.ts` from the open data below, downloaded on 2026-12-22 and cached in
`data/raw/` (not part of the repository). Nothing in it was drawn by hand except the scene details listed at the end.

The app has to show this text (it is the file's `attribution` field):

> Streets © OpenStreetMap contributors (ODbL). Contains information licensed under the Open Government Licence – Toronto.

## OpenStreetMap

| Used for | Dataset | Author | Source | Licence |
| --- | --- | --- | --- | --- |
| Road graph, lanes, one-way streets, names, cycle lanes; footpaths; squares, parks, lawns, pools, piers, beaches; building footprints and construction sites; stops, subway entrances, bike-share docks, benches, park trees and other small items | OpenStreetMap, BBBike extract "Toronto" (`Toronto.osm.pbf`, 102,759,008 bytes) | OpenStreetMap contributors; extract by BBBike.org | https://download.bbbike.org/osm/bbbike/Toronto/Toronto.osm.pbf, https://www.openstreetmap.org/copyright | Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/ |

ODbL is a share-alike licence. `streets.json` is a database derived from OpenStreetMap, so if the app is published, this file must be
available under ODbL 1.0 as well. That concerns the data, not the program or the images it draws.

## City of Toronto open data

Author of all datasets: City of Toronto. Licence: [Open Government Licence – Toronto](https://open.toronto.ca/open-data-licence/), version 1.0,
with one open question about the street trees (below).

| Used for | Dataset | Source |
| --- | --- | --- |
| Kerb lines, laneways, ramps, the Gardiner's outline | Topographic Mapping – Edge of Road | https://open.toronto.ca/dataset/topographic-mapping-edge-of-road/ |
| Telling pavement from parking | Topographic Mapping – Physical area of sidewalks | https://open.toronto.ca/dataset/topographic-mapping-physical-area-of-sidewalks/ |
| Surface parking and yards | Topographic Mapping – Physical area of parking lots | https://open.toronto.ca/dataset/topographic-mapping-physical-area-of-parking-lots/ |
| Lake, harbour, slips, island shores | Topographic Mapping – Waterbodies & Rivers | https://open.toronto.ca/dataset/topographic-mapping-waterbodies-and-rivers/ |
| Streetcar and railway tracks | Topographic Mapping – Railway | https://open.toronto.ca/dataset/topographic-mapping-railway/ |
| Street lamps, positions of signal poles | Topographic Mapping – Poles | https://open.toronto.ca/dataset/topographic-mapping-poles/ |
| Which junctions have signals | Traffic Signals Tabular | https://open.toronto.ca/dataset/traffic-signals-tabular/ |
| Columns under the elevated roads | Bridge Structures | https://open.toronto.ca/dataset/bridge-structure/ |
| Street trees: position, species, trunk diameter | Street Tree Data | https://open.toronto.ca/dataset/street-tree-data/ |
| Hydrants | Water Hydrants | https://open.toronto.ca/dataset/water-hydrants/ |
| Benches | Street Furniture – Bench | https://open.toronto.ca/dataset/street-furniture-bench/ |
| Bike rings | Street Furniture – Bicycle Parking | https://open.toronto.ca/dataset/street-furniture-bicycle-parking/ |
| Bins | Street Furniture – Litter Receptacle | https://open.toronto.ca/dataset/street-furniture-litter-receptacle/ |
| News boxes | Street Furniture – Publication Structure | https://open.toronto.ca/dataset/street-furniture-publication-structure/ |
| Information pillars | Street Furniture – Information Pillar-Wayfinding Structure | https://open.toronto.ca/dataset/street-furniture-information-pillar-wayfinding-structure/ |
| Transit shelters | Street Furniture – Transit Shelter | https://open.toronto.ca/dataset/street-furniture-transit-shelter/ |
| Café terraces | CaféTO Locations | https://open.toronto.ca/dataset/cafeto-curb-lane-parklet-cafe-locations/ |

**Open question – Street Tree Data.** The dataset's page names the Open Government Licence – Toronto, but that line is the same on every page of
the portal; the dataset's own metadata (CKAN field `license_id`) says `notspecified`, unlike all others in this list. It is used here on the
strength of the page. To be sure, ask the City (opendata@toronto.ca), or switch to "Topographic Mapping – Physical Location of Trees", which
carries the licence explicitly but has positions only, no species or sizes.

## Estimated or arranged for this project

- Tree height and crown width follow from trunk diameter and species; parks without mapped trees get a random scatter.
- CityPlace: `tools/data/cityplace-trees.ts` puts some 60 trees right by hand and keeps the old birches of the park lower. Kinds and trunks are the City's, places along Fort York Boulevard those of OpenStreetMap, places on the Canoe Landing Campus read off the Province's air photo (SCOOP 2023, Open Government Licence – Ontario). Which kind stands where on the campus is a guess. `tools/data/canoe-banks.ts` puts grass along the southern and western edge of the park, after the same air photo.
- Lamps where the inventory has none, manhole covers, pay stations, signal cabinets, planters, quay bollards.
- Beach umbrellas and chairs (Sugar Beach, HTO Park), hot-dog carts, food trucks, café tables in front of the shop nearest to each
  licence, chalk boards, fences, cranes and scaffolds at real construction sites, birds.
- Heights of the Gardiner (9 m), its ramps and the railway viaduct (5.5 m) are typical values, not survey data.

## roadsigns.json

Where the names of the streets hang was worked out for this project (`tools/data/roadsigns.ts`): on the poles that stand at a crossing, otherwise on posts of their own. The signs for the traffic follow the shapes and colours of the Ontario Traffic Manual and are drawn by code. What they say comes from the City's own lists: stop signs, forbidden turns, speed limits, lorry bans, community safety zones, humps, snow routes and everything about stopping and parking from the by-law, red light cameras from their list (table below, kept in short form in `tools/data/rules.json`). Where exactly a sheet hangs is worked out from them and from the streets, there is no inventory of the real poles. One-way signs, islands, bicycle lanes and works follow `streets.json`; plates for paid parking and for residents' permits follow its parking lanes and general knowledge.

| Used for | Dataset | Source |
| --- | --- | --- |
| Rules for traffic and parking | Traffic and Parking By-law Schedules (Municipal Code, chapter 950) | City of Toronto Open Data, https://open.toronto.ca/dataset/traffic-and-parking-by-law-schedules/ |
| Red light cameras | Red Light Cameras | City of Toronto Open Data, https://open.toronto.ca/dataset/red-light-cameras/ |

Both pages say "Licence: Open Government Licence - Toronto" and link to https://open.toronto.ca/open-data-licence/ (read 22 December 2026).

> Contains information licensed under the Open Government Licence – Toronto.

On which side of a street cars are parked follows the same schedules: nowhere where parking, standing or stopping is forbidden at all hours.

## Fences

Fences, railings, walls and hedges of OpenStreetMap (`barrier=*`) stand where that map has them, except for a few lines that `tools/data/fences-seen.ts` leaves out and gives the reason for. The parapets of the railway carry a fence, and three empty lots have one: the first is the building site of a subway station, of the other two the notes of that map say so. Front gardens may have one only in streets where a photograph shows it, and so far the model has no front gardens in these: Kensington Avenue ([Alain Rouiller, 2007](https://commons.wikimedia.org/wiki/File:Toronto_2_(8437358915).jpg)) and Bond Street ([André Carrotflower, 2009](https://commons.wikimedia.org/wiki/File:TV-007-0055_(13864770915).jpg)); the pictures were only looked at. The looks of the fences are our own drawings by common trade sizes.

> © OpenStreetMap contributors, available under the Open Database License.

The lines on the signs of the stops and the names of the subway stations are facts from OpenStreetMap and general knowledge of the network of 2026; the lettering is our own, no emblem of the TTC, GO Transit, UP Express or VIA Rail is reproduced. The house numbers are the City's address points (see businesses.md), the schools come from

> © OpenStreetMap contributors, available under the Open Database License.

The names on the upper plates are those of neighbourhoods and business areas, set in open typefaces; no emblem of the City or of an area is reproduced.
