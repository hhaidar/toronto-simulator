# Rooms behind the shop windows

Every shop in the city shows one of 46 rooms (`ROOM_NAMES` in `src/shared/shops.ts`), every lobby one of the halls and lobbies in `src/shared/rooms.ts`. A room is a small 3D scene in code. It is path traced once, off line, from the pavement, and stored as pictures with depth. The city rebuilds the view of somebody walking past from them, so a room is seen square on, from both sides, from 1 m and from 40 m.

## The space
- Metres. x 0…w from left to right as seen from the street, y up, z 0 at the glass to −d at the back wall. Furniture is built around its own origin with its front towards +z and placed with `R.at(x, y, z, yaw, fn)`; `R.onWall('l'|'r'|'b', s, y, fn)` works on a wall as if it faced you.
- Size: w 6.6–7.4, h 3.3–4.2, d 6–9. Real sizes for everything: counter 1.05 m, table 0.74 m, seat 0.45 m, bar stool 0.75 m, door 2.1 m. A shop narrower than the room shows a part of it, so nothing important may depend on being exactly in the middle.
- The eye is 1.65 m high and 4 m in front of the glass (`EYE_Y`, `EYE_Z`). The city's windows start 0.3–0.6 m above the floor and end at about 3.1 m.

## Three layers
The pictures are taken three times: everything, without what is marked `front`, and only what is marked `fixed`. That is how a view from the side can look behind things.
- `R.front(() => { … })`: the window display, and furniture or goods that stand free within about 2.5 m of the glass.
- `R.fixed(() => { … })`: what belongs to a wall, the floor or the ceiling: pictures, mirrors, panels, rugs, posters, ceiling grid, and of wall shelves up to 35 cm deep the back, the boards and the goods. Not end panels, and nothing that hides much of the wall behind it. `shell`, `trim`, `panels` and `F.bay` on a wall do it themselves.
- Everything else needs no mark. Behind furniture the walls must be complete (they are, if they are part of `shell` or `fixed`).

## People
Rooms are empty of people; living people are added at run time. Say where they can be: `R.spot(kind, x, z, yaw, { staff, role, y })`, z = metres behind the glass (positive), yaw 0 looks to the street, PI looks to the back.
Nobody just stands about; everybody has something to do. Kinds: `browse` (faces goods), `queue` (in line, 0.8 m apart), `talk` (pairs facing each other), `sit` (chair, nothing in front), `table` (sits at a table, facing it), `stool`, `drink` (stands with a glass), `dance`, `counter` (staff behind a counter), `work` (staff on their feet, hands on something 1.05 m high), `order` (speaks with whoever is behind the counter), `wait` (for a lift, a table, the coffee), `read` (a board, a sign), `phone`, `play` (hands on a machine), `lean` (a wall 0.30 m behind), `look` (at a rail, looking out), `guard` (watches over the room), `run` (treadmill). x, z = point on the floor under the pelvis. 1–3 for staff, 5–14 for guests, at least three of them within 3 m of the glass. Standing people need 0.35 m of free floor around them. `--spots true` draws figures there.

`R.walk([[x, height, z, speed?, seconds?, what?], …], { when, staff, role })` is a way through the room. A stretch from comb to comb of an escalator (`H.ride(R, { at, yaw, rise, up })`) is a ride: they stand on a step until it arrives; seconds = they stop there, what = 0 look, 1 talk over a counter, 2 phone, 3 hands on something, 4 arms folded. x below -50 or above 50 = beyond the end of the front; a way that ends behind the glass (z < 0.5) goes to the doors of the building. `when: [7, 10, 12, 14]` = only at these hours. After changing places run `build.ts spots`: it needs no graphics chip and no new pictures.

Measures of the bodies, from the point under the hips: at a table or a bar the top begins 0.22 m in front; toes reach 0.64 m, the back needs 0.29 m behind. Two people facing each other over a table less than 0.85 m deep sit 0.15 m apart sideways. Tables are free underneath up to 0.70 m, without a frame for the first 0.55 m. On a bar stool the knees reach 0.48 m, so the panel under the bar stands at least 0.50 m from the middle of the stool, and the foot ring is 0.30 m above the floor. Dancers need 1.2 m between them.

## Flags
`R.ev` exposure trim in stops (night places −0.5 to −1). `R.mirror = false` when readable lettering matters (menu boards); otherwise the city may show the room mirrored. `R.pulse = true` (club only): at run time the red, green and blue parts of the light swell and fade slowly and independently.

## Halls
`rooms/places.ts` and `rooms/venues.ts` hold the great halls of banks, stations, theatres and museums, `hall.ts` what they are made of: slabs of stone, coffers, lifts, turnstiles, columns, trees, skylights.
- `R.open = true`: the hall goes on to the left and right and repeats every `w` metres (8 to 16), so it has no side walls. Build one stretch, and `again(R, z, fn)` sets the copies that can be seen from the street at that depth. A pattern in the floor or the ceiling has to fit into `w`.
- `R.top`: height of the real ceiling where that is above the upper edge of the front (`h`, at most 8 m). The pictures reach up to `h` at the glass and as far as the eye goes behind it.
- `R.once`: points (x, z) of things a building has only one of, like the desk with the porter; they stand behind the doors only.
- `R.whole = true`: a hall in its true size, there once; `R.sides = 'lr'` names ends that are glass, too. Up to 52 m wide. Its picture is taken from farther away (`eyeZ`).
- `R.way`: where people come in, metres from the left; the city puts it behind its doors. Keep it free of furniture to the desk or the lifts.
- Depth up to 24 m. Beyond 12 m the pictures use smaller numbers for nearness (`nearMin` in `src/shared/rooms.ts`).
- Dark walls and floors beside something very bright (water behind glass, screens) are matt: `r` 0.9 and more. What shines looks different from every side, and in the mesh, where each patch has the light that one side sees, the floor falls apart into triangles.
- Materials: `thin` for things without a back (leaves, grilles, glass), so that nothing smears behind their edges; `day` for skylights, which shine with the daylight only.
- One hall costs up to 45 s of tracing at 240 samples per pixel and about 3 MB.

## What makes a room look real
1. Recognisable from across the street in one second: the right layout, one or two signature things, the right light. Think of real places in Toronto, not of a showroom.
2. Three scales: large (counter, shelving, ceiling, floor), medium (chairs, lamps, goods, machines), small (cups, receipts, price tags, cables, a coat on a hook, a half-empty shelf, a mop bucket). The small things make it real. Nothing stands perfectly in line; shift, turn, leave gaps.
3. Light decides: two or three kinds of lamps with different colours (2700 K pendants, 4000 K fridges, screens), the brightest place at the goods or the counter, corners darker. No evenly lit box.
4. A rich window display: the first 2.5 m behind the glass and both side walls near it are what people see most. Low things at the glass (below 1.2 m), a few hanging ones, a free view into the room between them.
5. No wall bare for more than about 1.5 m. Ceilings have something too: ducts, tracks, grilles, speakers, sprinklers, an exit sign (green, running figure).
6. Materials with contrast: matt next to glossy, wood next to steel, worn next to new. Muted base colours, one or two accents. No plastic toy look.
7. No brand names and no logos of real companies. Generic words are fine.

## Tools
- `kit.ts` furniture, lamps, crockery, plants, clothes, shelves. `fit.ts` shop fittings, goods on shelves, coolers, coffee machine, taps, neon, ropes. `paint.ts` painted pictures: packages, menus, chalk boards, art, screens, rugs, signs. `layers.ts` photographed surfaces for `R.mat({ layer })`; all street surfaces from `src/core/materials.ts` work too. `../rooms/*.ts` and `shops.ts` have complete examples.
- Limits: 350,000 triangles, one 4096² painted atlas.
- Look: `bun tools/textures/interiors/render.ts <room…> --views front,left,right,near,behind,walls,sky --size 420 --spp 64 --cols 3 --sheet /absolute/path.png [--spots true]`
- Check against the truth: `bun tools/textures/interiors/relief.ts <room> --width <w> --sheet …` (left truth, middle what the city shows).
- Mesh for whoever stands close to the glass: `bun tools/textures/interiors/build.ts solid <room…>` (graphics chip, about 30 s for a large hall) writes `<room>.solid.bin` and `<room>.t.webp` and marks the room in `rooms.json`. A patch of 12 cm of a thing stays whole or goes as a whole (`PATCH` in `solid.ts`), so nothing gets holes; a room takes 0.25 to 0.6 MB. In an open hall whatever stands on the floor stands in every copy beside the doors, because its shadow is painted there; things in `once` bring the floor with their shadow along, and below lies the same floor traced without them. It takes its colours from the finished picture `data/raw/textures/rooms/<room>.c.png`, which has to be the one the city shows.
- **`data/raw` is not in git and can be older than the pictures that are live.** On 23 December 2026 that was so for `cinema` and `granite` in the project folder: do not trace these two from there. Their right sources have to be fetched again first. Before tracing compare `<room>.c.png` with `public/textures/rooms/<room>.webp`: where both belong together, no square of 32 pixels in their upper 768 rows differs by more than 4 of 255 on average (the old `granite` by up to 26). After tracing a few rooms `build.ts pack <room…>` writes only these and leaves the pictures of all others as they are.
- A picture belongs to the eye it was taken from (`eyeZ`): when that rule or the width of a hall changes, trace it again before `solid`. The market had been traced from 4 m while the city looked from 4.96 m, and its barrel stood half on the floor.
