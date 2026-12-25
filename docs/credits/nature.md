# Animals and plants

No third-party material. Everything here is made by code in this repository.

| What | Made by |
| --- | --- |
| Shapes, skeletons and movements of the animals | `src/models/animals/` |
| Coats, `public/textures/nature/coat_*.webp` | `bun tools/nature/coats.ts`, from the same models |
| Plants in four seasons | `src/models/plants/` |
| Butterflies and standing grass | `src/world/flutter.ts`, `src/world/turf.ts` |

Where animals live and plants grow is worked out from `public/data/streets.json` and `public/data/buildings.json`; their sources are named in
`streets.md` and `buildings.md`. The 100 or so trees that `src/world/lawntrees.ts` adds on large empty lawns are not part of the city's inventory.
