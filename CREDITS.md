# Sources and licences

Copyright 2026 [f+e](https://formandelement.com) – Built by [Houssam](https://haidar.io)

The program, and all that is listed under *Made for this project*, stands under the Toronto Simulator License 1.0: see `LICENSE` (on the published site `LICENSE.txt`).

The data, pictures, sounds and figures below belong to their makers and stand under the licences named here. The Toronto Simulator License does not apply to them.

The page shows the two data attributions on the map (`M`) and in the help sheet (`?`). Details for every file are in `docs/credits/`; the production build appends them to this text.

## Data of the city

> © OpenStreetMap contributors, available under the Open Database License (https://www.openstreetmap.org/copyright).
>
> Contains information licensed under the Open Government Licence – Toronto (https://open.toronto.ca/open-data-license/).
>
> Contains information licensed under the Open Government Licence – Ontario (https://www.ontario.ca/page/open-government-licence-ontario).
>
> Contains information licensed under the Open Government Licence – Canada (https://open.canada.ca/en/open-government-licence-canada).
>
> Contains modified Copernicus Sentinel data 2025/2026.
>
> Contains places of the Overture Maps Foundation (https://overturemaps.org), CDLA-Permissive 2.0, some of them from Foursquare (Apache License 2.0) and AllThePlaces (CC0 1.0). See `docs/credits/businesses.md`.

`streets.json`, `buildings.json`, `harbour.png`, `harbour.json`, `town.bin`, `ways.json`, `yards.bin` and `parks.json` in `public/data` are databases derived from OpenStreetMap. So are the ferry lines at the head of `src/render/water/courses.ts`. They are offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/), and have to stay under it when they are passed on or published. This concerns the data, not the program or the pictures it draws.

One open question: the City's *Street Tree Data* carries no explicit licence in its own metadata, although its page names the Open Government Licence. See `docs/credits/streets.md` before you publish.

## People

Microsoft Rocketbox Avatar Library, © 2020 Microsoft, MIT License, https://github.com/microsoft/Microsoft-Rocketbox

## Photographs of surfaces and leaves

From [ambientCG](https://ambientcg.com) (Lennart Demes) and [Poly Haven](https://polyhaven.com) (Rob Tuytel, Dimitrios Savva, Jenelle van Heerden, Sergej Majboroda, Amal Kumar, Dario Barresi, Charlotte Baglioni, Rico Cilliers), all released under CC0 1.0.

## Sounds

Recordings that their authors released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): most from Freesound, through the collection FSD50K, the others from the Internet Archive. All of them are listed in `docs/credits/audio.md`, with thanks.

## Typefaces

Overpass (© 2021 The Overpass Project Authors) and Jost (© 2020 The Jost Project Authors) in the interface, both under the [SIL Open Font License 1.1](https://openfontlicense.org). The faces drawn into the shop signs are listed in `docs/credits/signs.md`.

## Program libraries

- PlayCanvas Engine, © 2011-2026 PlayCanvas Ltd., MIT License, https://github.com/playcanvas/engine
- earcut, © 2026 Mapbox, ISC License, https://github.com/mapbox/earcut

## Made for this project

All models of buildings, landmarks, vehicles, trees and street furniture, all room interiors, signs, advertisements and icons are made by the code in this folder. Real businesses appear by name only, in plain lettering, because the City's lists and the map have them there. No logos are used, and nothing here is endorsed by the places or companies it shows.

## Licence texts

### MIT License (PlayCanvas Engine, Microsoft Rocketbox)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### ISC License (earcut)

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
