# Rare encounters: credits

`public/assets/encounters/` (somebody who does push-ups on the square) and the scenes in `src/world/encounter*.ts` show types, not persons. No photo of anybody was used, for a texture or for measuring.

**Microsoft Rocketbox Avatar Library**, © 2020 Microsoft, https://github.com/microsoft/Microsoft-Rocketbox, MIT License (its text: see `people.md`).

| What | From |
| --- | --- |
| Head, trunk, arms and calves | avatar Sports_Male_01, clothes painted over as skin, broader shoulders |
| Shorts and boots | avatar Delivery_Male_01, the jeans cut off above the knee |
| Hat, belt, socks | modelled and painted by script (`tools/encounters/body.ts`) |
| Standing, walking | motion capture of the library |
| Push-ups, getting down and up, showing the arms, clapping, waving, bowing | keys set by script on the bones of the library's skeleton (`tools/encounters/moves.ts`) |

Everybody else in the scenes, the star, the premier and their guards too, has a body and the movements of the crowd, see `people.md`; the handshake is set by script (`src/world/limbs.ts`). The black and white SUV is painted with colours only: no crest, no name but the word POLICE.

The chair that comes down at York Street and Lake Shore Boulevard (`src/world/encounter-chair.ts`) recalls 9 February 2019, when one was thrown from a 45th-floor balcony there, as the news reported it ([Global News](https://globalnews.ca/news/4947547/toronto-police-investigating-video-of-woman-throwing-chair-off-condo-balcony)). Nobody was hurt then and nobody can be here: it falls only while the pavement is empty. The scene shows no thrower and names nobody. The chair is our own model, written as code (`src/models/props/lawn-chair.ts`), after no particular make; which tower it was comes from press reports, where on the balcony and on the pavement is our guess.

Made with `bun tools/encounters/build.ts` (needs the library's files in `data/raw/people`, see `tools/people`), checked with `bun tools/encounters/check.ts` (the strong man), `escort.ts` (the star and the premier get out of a house, are greeted and driven away), `chair.ts` (the chair falls, hits nobody, lies still and is gone later) and `begins.ts`; `places.ts` finds where there is room for the second scene.
