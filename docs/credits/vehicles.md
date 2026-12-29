# Vehicles

Every vehicle in `src/models/vehicles/` is procedural TypeScript geometry written for this project. No third-party meshes, textures, fonts, logos or wordmarks are used; route signs, fleet numbers and licence plates are made up.

Photographs on Wikimedia Commons were looked at for proportions and livery layout. None of them is included in, traced into or shipped with the project:

- Flexity Outlook Toronto TTC streetcar
- Flexity Outlook 4412 TTC Streetcar
- Flexity outlook 4403 heading south 2014 08 31 (8)
- Flexity Outlook 4402 testing in July 2014
- Beck Taxi
- Toronto Police SUV, 2017 livery
- Toronto Paramedic Services Ambulance

## Bike share stations

| Used for | Dataset | Source | Licence |
|---|---|---|---|
| Places, names and numbers of docks in `tools/data/bikeshare.tsv` and `bikeshare-north.tsv`, and from them the `bike_…` entries in `streets.json` | Bike Share Toronto, Toronto Parking Authority (December 2026) | https://open.toronto.ca/dataset/bike-share-toronto/, which points to https://tor.publicbikesystem.net/ube/gbfs/v1/en/station_information | Open Government Licence – Toronto |

> Contains information licensed under the Open Government Licence – Toronto (https://open.toronto.ca/open-data-license/).

47 of the 117 stations north of College Street (`bikeshare-north.tsv`) come from OpenStreetMap, © OpenStreetMap contributors, Open Database License (https://www.openstreetmap.org/copyright).

Rows, plates, bikes, pay columns and panels in `src/models/props/station.ts` and `src/models/vehicles/rental.ts` are geometry written for this project in the usual colours. Names, logos and maps of the operator and its sponsor are left out; the posters are made up. How full a station is, and which bikes are electric, is made up too. Photographs of stations on Wikimedia Commons and the City's aerial photographs were looked at to compare shapes and places; nothing of them is included.

The numbers on the railway cars lie in the ranges that the list "GO Transit fleet" on Wikipedia gives for these types (engines 600 to 666 without 647, coaches 2500 to 2857, cars with a cab 300 to 380); only the numbers themselves are taken from it. Those of the airport train (1001 to 1012, 3001 to 3006) are from general knowledge and from titles of photographs.
