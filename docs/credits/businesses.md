# Businesses

Who does business where in downtown Toronto, as of December 2026. `tools/data/shops-merge.ts` makes two small tables out of the lists below, and `tools/data/shops-real.ts` puts them on the walls of the city:

- `tools/data/shops-lists.tsv`: 3,600 businesses with street, number, trade and position. The column "lists" says who knows them: m = map, f = food inspection, c = hair and body care inspection, l = business licence, p = Overture.
- `tools/data/shops-doors.tsv`: where the house numbers are.
- West of x = -1380 (Queen and King West, Ossington, Liberty Village) the lists are the City's and the map's only: the cut of Overture Places on disk covers downtown; further cuts named places/overture-*.json are read too once they are there (their licences are the ones below).
- `tools/data/shops-known.ts`: streets checked by hand, with what the lists get wrong. Facts from the businesses' own pages and the local press; no text or pictures were taken over. The Chinese names of Chinatown are the ones its business association (Chinatown BIA, https://www.chinatownbia.com) prints in its list of members; only the names were noted.

| What | Source | Licence |
| --- | --- | --- |
| Food inspections (DineSafe) | City of Toronto, https://open.toronto.ca/dataset/dinesafe/ | Open Government Licence – Toronto |
| Hair, nails, tattoos, spas (BodySafe) | City of Toronto, https://open.toronto.ca/dataset/bodysafe/ | Open Government Licence – Toronto |
| Business licences | City of Toronto, https://open.toronto.ca/dataset/municipal-licensing-and-standards-business-licences-and-permits/ | Open Government Licence – Toronto |
| House numbers | City of Toronto, https://open.toronto.ca/dataset/address-points-municipal-toronto-one-address-repository/ | Open Government Licence – Toronto |
| Shops, restaurants and offices on the map | © OpenStreetMap contributors, https://www.openstreetmap.org/copyright | Open Database License (ODbL) 1.0 |
| Places, release 2026-12-16 | Overture Maps Foundation, https://overturemaps.org: data from Meta, Microsoft, Uberall and others | Community Data License Agreement – Permissive 2.0, https://cdla.dev/permissive-2-0/ |
| – those from Foursquare | Copyright 2024 Foursquare Labs, Inc. All rights reserved. | Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0; here joined with the other lists and shortened to name, place and trade |
| – those from AllThePlaces | https://www.alltheplaces.xyz | CC0 1.0 |

Contains information licensed under the Open Government Licence – Toronto (https://open.toronto.ca/open-data-license/).

`shops-lists.tsv` is derived from OpenStreetMap data and is itself available under the ODbL.

Names of licence holders, telephone numbers and names of private persons are not copied; only the name on the door is. The names belong to their owners. Signs show them in open typefaces; no logo artwork is used.
