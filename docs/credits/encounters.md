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

Made with `bun tools/encounters/build.ts` (needs the library's files in `data/raw/people`, see `tools/people`), checked with `bun tools/encounters/check.ts` (the strong man), `escort.ts` (the star and the premier get out of a house, are greeted and driven away) and `begins.ts`; `places.ts` finds where there is room for the second scene.
