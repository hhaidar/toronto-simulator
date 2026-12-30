# Guide

Everything beyond the [README](../README.md): hosting, all controls, how the city is made, speed, tools and limits.

## Hosting

The city is hosted on Cloudflare; `wrangler.jsonc` and the build have all the settings. It is served as plain files (Workers with static assets), without a program in between: requests to files are free and not counted there. It is at https://toronto.formandelement.com and https://toronto.haidar647.workers.dev.

The project `toronto` in the dashboard is connected to this repository (*Settings > Build*): every push to `master` is built with `bun tools/build.ts` and put online with `npx wrangler deploy`. Every other branch is built as well and gets an address of its own, `https://<branch>-toronto.haidar647.workers.dev` with dashes for the slashes in its name; for that, `wrangler.jsonc` has to have a `previews` block, even an empty one. A first visit loads about 45 MB before the walk begins and more on the way. From this computer, without GitHub: `bunx wrangler@4 login` once, then `bun run deploy:cloudflare`. Later uploads only send files that have changed.

What makes it fast:

- Everything under `/f/` has a mark of its content in its name and is kept by browsers for good (`dist/_headers`). A second visit only asks for the page.
- Map, figures and floor plans are packed by the build and opened by the page, so they are small on any host. Cloudflare compresses the program and the lists by itself; pictures and sounds are compressed formats already.
- How landmarks are built is known to the workers only: what the page needs of them comes with their result (`Plan` in src/workers/site.ts). The build stops if `models/landmarks/index.ts` gets into main.js again, which would add three megabytes to it, and takes the comments out of the shaders.
- While a new version is being put up, its page can arrive some seconds before its files, and Cloudflare marks even "not found" as good for a year. So the page asks for a missing file again, past the browser's cache, for half a minute (`NOT_YET` in src/shared/ask.ts).
- For the domain, switch on *Speed > Settings > Content Optimization > Early Hints*: browsers then fetch program and map while the page is still on its way.

`bun run host https://…` asks a published page for one file of every kind and says whether it arrives compressed and is kept long enough. The build warns when a file is larger than 25 MiB or there are more than 20,000, which Cloudflare does not take.

## If the city does not start

The page then says “This simulation requires WebGPU.” and what to do. What is behind it:

- **The browser has no WebGPU.** The page names browsers that do.
- **Graphics are off in the browser.** Either *Use graphics acceleration when available* is off in its settings, or the browser turned them off itself after the graphics chip failed several times. In that case, quit the browser completely and open it again. It also turns them off for some old drivers and in many virtual machines.
- **Chrome on Linux.** You may need to turn WebGPU on, [see below](#chrome-on-linux).
- **Anything else.** Update the browser and the graphics driver, then restart the browser. Chrome has a [list of causes](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips).

To find out whether graphics are off, the page asks WebGL: it then gets no graphics chip either.

### Chrome on Linux

By itself, Chrome starts WebGPU only on Wayland with Intel (Gen12, from 2020 on) or NVIDIA ([status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)). Otherwise you need to turn it on.

First check whether you use X11 or Wayland. Run this in a terminal: `echo $XDG_SESSION_TYPE`

| It says | Set this to **Enabled**, then press **Relaunch** |
| --- | --- |
| `wayland` | `chrome://flags/#force-enable-webgpu-interop` (Chrome 146 or newer) |
| `x11` | `chrome://flags/#enable-vulkan` |

**Don’t turn on Vulkan on Wayland.** It can leave the browser window empty ([report](https://issues.chromium.org/issues/593287133)). Chrome 161 [removes the setting there](https://chromium-review.googlesource.com/c/chromium/src/+/8899439).

Is your browser window empty? This brings it back:

1. Quit the browser completely: `pkill chrome`
2. Start it with all flags off: `google-chrome --no-experiments`
3. Open `chrome://flags/#enable-vulkan` and set it to **Default**.

With the NVIDIA driver from RPM Fusion (Fedora), Chrome does not find the graphics card yet. [This report](https://issues.chromium.org/issues/569434837) names a way around it.

## Getting around

The walk can begin anywhere on the coloured part of the map; what is grey can only be seen from afar. The start screen is a map of the city: drag it, zoom it and click where you want to stand, look for a street, a corner, a park or a shop, take one of the well-known places or let chance decide. Whoever comes back finds the place where the last visit ended.

| Key | |
| --- | --- |
| `W` `A` `S` `D` or arrows, mouse | Walk and look around |
| `Shift`, `Space` | Go faster, jump |
| `F` | Fly, or land again; `E` and `Q` go up and down |
| `T` | Take a guided tour, or leave it |
| `1` to `9` | Jump to a place |
| `[` `]` | Earlier or later; hold to sweep through the day |
| `R` | More rain, or more snow in winter |
| `M` | The same map: where you are, and a click takes you elsewhere |
| `/` | Search the map |
| `Tab` | Menu: walk, fly, tour, map, photo; time and weather; settings (graphics with FPS, sound, display) |
| `~` | [Backstage](#backstage): vehicles, special events, places, gridlock |
| `P` `H` `?` | Photo, hide the HUD, all controls |

A game controller works as soon as one of its buttons is pressed: DualSense, DualShock, Xbox, Switch Pro and others, by cable or Bluetooth. The left stick walks and the right one looks, R2 or RT runs, the cross or A jumps and climbs, the triangle or Y flies, Options or Menu opens the menu, the touchpad or View the map. A strip at the bottom shows the buttons that count right now with the symbols of the controller in hand, and it shakes a little when you land. The resistance of the triggers and the light of a DualSense stay as they are: browsers do not hand them to a page.

On a phone or a tablet the controls for fingers come up by themselves, each in a place that never changes. The stick at the bottom left walks, and runs when it is pushed past its rim; a finger anywhere else looks around meanwhile. The button at the bottom right jumps, and turns blue where one can climb, get down or take the elevator. The compass at the top right turns with the view, shows the street for a moment when it changes, and opens the map. The button at the top left opens the menu with the map, the photo, time and weather, the settings and the list of all controls. A mouse or a key puts all of this away, a touch brings it back. Phones and tablets work in portrait and landscape. You can turn the screen during a walk without losing your place. On an iPhone the page fills the screen once it is on the home screen (Share, *Add to Home Screen*).

For motion controls, open **Menu → Settings → Gyroscope** and allow motion access if asked. Turn the phone like a camera to look around on foot or in flight. Drag to adjust the view. In a car or on a bike, tilt the phone like a steering wheel and use the stick for speed. Tap the target below the menu to level the view or set the current angle as straight ahead. At 100% sensitivity a quarter turn of the phone turns the view a quarter turn. The simulator remembers the sensitivity. You turn motion on each visit.

## Backstage

`~`, the key left of the `1`, opens a card for what the city otherwise leaves to chance. With a controller it is R1 or RB, except at the wheel, on a phone or a tablet a tile in the menu. The key stands at the top right whenever the mouse is free, in the menu and in the list of controls, and whoever has never used it is told on the street, on three visits at the most.

- **The Toronto Experience** is gridlock, at any hour. Every lane is full. Drivers go into the junction although there is no room behind it, stand there when the light changes, and everybody else leans on the horn. On King Street West at five in the afternoon traffic goes at 4 km/h instead of about 17. The streets fill within a few seconds and empty as fast when you switch it off. It stays on until you switch it off, also for your next visit.
- **Vehicles**: 21 of them, from a Bike Share bike to a fire engine, most in ten colours. One click puts one on the street in front of you, and you look there if it stands beside you or the card would hide it. Or it puts you at the wheel, from the tower, an island or the middle of the tour in the nearest street. On the parkway and on the Gardiner it comes on the very road you are on. *Remove all* clears away everything you have put there; the number behind it says how much that is.
- **Events**: the scenes that a walk otherwise meets once in a while, if at all: the star, the premier and the mayor, the strong man, the falling chair, Darwin at IKEA, DK on his steps, a raccoon, The Ex and the news helicopter. A click takes you there, at an hour and in weather for it, and it begins. *Back to …* takes you back to where you were, to the same hour and the same weather.
- **Places**: a street, a corner, a building or a shop by its name, a spot by its latitude and longitude, or anywhere.
- **City**: slow motion until everything stands still but you (the speed is written at the top of the street for as long as it is not the usual one). You can still walk, fly and drive through a frozen city, ride an elevator, take the tour, and change the hour, the weather and how many people there are. Also here: a link to the very spot where you stand, and what the simulation is doing right now.

The map of Queen's Park has fewer of the events, and so have phones and tablets.

## What is in it

- **The city**: on a computer 43 km² in one piece: downtown from Dufferin Street to the Don and north to Dupont Street, the town between Rosedale and the Distillery District, and the valley of the Don with its parkway, Broadview Avenue, the Danforth and Don Mills Road. Phones and tablets get it as three smaller maps, without the town in between. More than 40,000 buildings, 68,000 trees and 560 km of streets with their tracks, lamps and street furniture come from open data of the City of Toronto and OpenStreetMap. The 8,000 shop fronts carry the businesses that stood there in December 2026, each at its own address and with the right kind of room behind the glass. Some 250 landmarks are modelled by hand, among them the CN Tower and the ballpark at its foot, the arena, Union Station, the Royal York, Roy Thomson Hall, City Hall and its square, Old City Hall, the art college on its coloured legs, Yonge and Dundas, the Flatiron and St. James. Around it lie the town out to about 6.5 km, the harbour, the islands and the airport.
- **Light**: every reflection, the sun's shadows and the light that bounces between buildings are traced through the city with rays, in compute shaders. LED boards, shop windows, lamps and headlights light the street and mirror in wet asphalt.
- **Life**: people who walk, wait, talk and carry umbrellas in the rain, cars, buses, streetcars and cyclists that obey the signals, now and then an ambulance or a patrol car on a call, trains and aircraft. Runners are out before work, couples walk hand in hand, dogs pull at their leads. Taxis wait at the hotels and at Union Station, and somebody opens the door, gets in and is driven off. Squirrels, pigeons, gulls, geese and ducks live where they do in Toronto, and flower beds and tall grass follow the seasons. On the lake there are 34 boats, from the three island ferries to water taxis and a schooner. Building sites have cranes, cafés have patios. In three to five places of the whole city somebody works in the street, for some days, then elsewhere: a trench with an excavator, a crew at a manhole, an open utility box, a scaffold that people walk through under a roof. Cars change lanes in time, bicycles and people go round; after hours only the lamps flash. And at York and Lake Shore a folding chair may come down from the forty-fifth floor: every second visit or so, and always on 9 February. Every one of the 2,600 shops has its own front and opening hours, and one of 46 rooms with real depth behind the glass: diners at the tables, a queue at the bakery, dancers in the clubs at night.
- **Weather**: rain with splashes and puddles, snow that settles, slush, fog, thunderstorms, clouds with shadows, a sun and moon in the right place for the date. In winter most of the boats stay in port.
- **Sound**: streetcars, traffic, crowds, birds, rain on streets and awnings, thunder and the lake, mixed live from almost a hundred recordings under CC0. Clubs and bars are heard through their doors.

## How it stays at 60 frames a second

The picture is drawn at a lower resolution and rebuilt at full size from several frames. How low is decided while you play: `src/app/quality.ts` watches the rhythm of the frames that really reach the screen, lowers the inner resolution as soon as frames come late, and raises it again when there is room. If the lowest one is still too much for a weak or hot machine, the picture itself gets smaller and distant models simpler. On 120 Hz screens it shows an even 60 unless the machine manages the full rate.

*Auto* does all of this by itself. *Low*, *Medium* and *High* (`Tab`, Settings, Quality) move the limits. *Show FPS* beside them puts a small counter in the corner while you play.

To see what your machine can do, with the frame limit switched off:

```sh
bun run dev                 # in one terminal
bun tools/bench.ts          # in another; every place by day, at night, in rain and in snow
```

This is what a MacBook Pro 14" with an M4 Pro (16 graphics cores) reached on 22 December 2026, in a window of 1512 × 860 points, drawn at 1544 × 880 and rebuilt to 2010 × 1143 pixels, with eight seconds of rest before each scene:

| Frames a second | Noon | Night | Rain | Snow |
| --- | --- | --- | --- | --- |
| City Hall | 106 | 112 | 108 | 112 |
| Union Station | 122 | 127 | 110 | 109 |
| Yonge and Dundas | 98 | 105 | 99 | 96 |
| CN Tower | 120 | 129 | 127 | 129 |
| Harbourfront | 122 | 129 | 137 | 138 |
| King and Bay | 101 | 106 | 100 | 97 |
| Gooderham Building | 102 | 107 | 97 | 98 |
| Queen and Spadina | 111 | 112 | 96 | 110 |
| Over the harbour | 111 | 113 | 102 | 104 |

To see whether it holds 60 while somebody plays, with the normal limit and the automatic quality:

```sh
bun tools/play.ts           # walks and looks around at every place, counts the late frames
```

Both say so when something else keeps the machine busy, because their numbers mean nothing then. A laptop that cools badly, for example with its lid closed, slows down after about a minute of drawing; `--rest 12` gives it twelve seconds of rest before each scene.

## Switches in the address

`?place=dundas&hour=21&weather=rain` opens a scene directly. Useful ones: `place` (cityhall, union, dundas, cntower, harbour, kingbay, flatiron, queenwest, skyline) or `x`, `z`, `yaw`, `pitch`, `y`; `hour` (0 to 24); `weather` (clear, fair, overcast, fog, drizzle, rain, storm, flurries, snow, blizzard); `season` (spring, summer, autumn, winter); `day` (of the year, 1 to 365: each has its own evening sky); `date` (2027-03-29: which weekday it is, and where the street is dug up); `works` (0: nowhere); `mood` (golden, hazy, burning, violet: the same evening sky every day); `clock` (simulated seconds per second); `mode` (walk, fly, tour); `gridlock` (1: [The Toronto Experience](#backstage), 0: without it, whatever was chosen last time); `quality` (auto, performance, balanced, ultra); `ui=0` hides the interface.

For the IKEA encounter, `?darwin=1&ui=0` starts on the pavement facing Darwin. Adding `x` and `z` or a `place` keeps your chosen starting point. To test the anniversary without forcing the encounter, use `?date=2026-12-09` and search the downtown map for IKEA.

## Where things are

| Folder | |
| --- | --- |
| `src/app` | Start-up, world assembly, player, weather and clock, quality control |
| `src/render` | Renderer: G-buffer, ray tracing, denoising, sky and clouds, water, rain and snow, tone mapping |
| `src/world` | City mesh, ground, facades, signs, screens, crowd, lamps |
| `src/sim` | Traffic, signals, streetcars, trains, pedestrians |
| `src/models` | Landmarks, vehicles, street furniture, trees, all built by code |
| `src/ui`, `src/audio` | Interface and sound |
| `tools` | Data and texture builders, screenshots, benchmark |
| `docs` | `CONTRACTS.md` (conventions and interfaces), `credits/` (sources) |

`bun tools/shot.ts "/?place=dundas&hour=21" --out picture.png` takes a picture, `bun tools/sheet.ts sheet.png "<scene>" "<scene>" …` puts several on one sheet, `bun tools/preview.ts` shows a single model, `bun tools/touch.ts` plays with fingers in a browser that pretends to be a phone, `bun tools/pad.ts` with a made-up controller, `bun tools/stage.ts keys` works through the card under `~`, `bun tools/instead.ts` shows what stands there instead of the city in browsers that cannot draw it, `bun tools/trailer.ts` takes the trailer in the city itself, shot after shot, and cuts it to a music of its own (`list` names the shots, `tools/trailer/music.ts` is the band), `bun run typecheck` checks the types.

The data in `public/data` is ready to use. To rebuild it from the sources, run in this order `bun tools/data/buildings.ts`, `metro.ts` (the subway: tracks, stations, stairs and the holes for them in the pavement), `streets.ts`, `rise.ts` (the height of the ground, fetched once from Natural Resources Canada), `rail-heights.ts` and `land.ts` (the same in detail, and the height of the railway), `ramp-clear.ts` (keeps streets and footpaths out of the ramps), `viaduct.ts` (deck, columns, barrier and lamps of the elevated roads), `lane-room.ts` (widens the road where lanes need it, clears posts out of the lanes), `pillar-islands.ts` (kerbed islands around columns that would stand bare in the asphalt), `bentway.ts` (puts the footpath below the Gardiner beside Fort York onto its boards), `bikeshare.ts` (the bike share stations), `tram-room.ts` (clears the way of the streetcars), `widmer.ts` (lifts one strip of a hotel at King and Widmer above its driveway), `supports.ts` (columns under overhangs, walls that the model lacks), `gould-street.ts` (paves Gould Street and the end of Victoria Street, which are for people on foot), `roadsigns.ts` (signs of the streets; `bun tools/signs/build.ts` paints them), `parking.ts` and `patios.ts`, `yards.ts` (lawns, courts, car parks, playgrounds and building sites between the houses, from air photos, a satellite and the City's land cover; run `region-fetch.ts` first), `spruces.ts` (sets spruces off the sidewalk onto the lawns; then `tram-room.ts` once more), `loblaws-trees.ts` (the row of trees at Lake Shore and Bathurst, as high as it is now), `canoe-banks.ts` (grass along the edges of Canoe Landing Park), `leckie-way.ts` (the way over the ramp beside it) and `rail-west.ts` (the railway over King, Queen and Dufferin Street), `extras.ts --first` (front gardens), `fences.ts`, `extras.ts` (wires, poles, small things), `bins.ts` (which of the City's bins stands where, one cart of each kind before a house), `chinatown.ts`, `kensington.ts`, `market.ts` and `murals.ts` (the houses, goods, awnings and wall paintings of Kensington Market), `places.ts` (what the districts know of single houses and shops; after every new `buildings.json`, then `bun tools/signs/build.ts`), `king-west.ts`, `queen-west.ts` and `adelaide.ts` (houses of King, Queen, Adelaide and Richmond Street West), then `bun tools/signs/build.ts`, `king-street.ts` (its awnings, slate roofs, lamps and the fence of the station site), `queen-street.ts` (corner houses, painted walls), `adelaide-street.ts` (bay windows and front doors), `adelaide-blocks.ts` (the block round 420 Adelaide Street: 399, 410, 425 and the white frame of Brant Park) and `bun tools/signs/upstairs.ts --hang` (what hangs on the walls), `shuls-room.ts` (clears the stairs of two synagogues), `metro-room.ts` (clears the entrances of the subway), `slip-heads.ts` (the water below the wave decks on the harbour, after `exhibition.ts`), `lost-walls.ts` (takes down what hung on a house that a landmark has replaced since), `tidy.ts` (litter bins apart, benches off the drives of fire engines, two ways through each gate of Osgoode Hall), `footholds.ts` (what one can climb on), `harbour.ts`, `ways.ts` and `town.ts`; they download what they need into `data/raw`. That folder holds about 12 GB of downloads now; neither the app nor the production build needs it, so you can delete it. The people in `public/assets/people` come from `bun tools/people/build.ts`, then `squeeze.ts`, then `board.ts` (how each of them gets into a taxi). `bun tools/data/boats-validate.ts` checks that no two boats of the timetable come too close to each other or to the shore; `bun tools/data/tram-clear.ts` moves a streetcar along every line and lists what stands or hangs in its way. `bun tools/data/drive-clear.ts` does the same with a bus on every lane of the whole network, and lists holes, steps and dead ends as well. Last of all `thicket.ts`: which shrubs, beds, hedges and fences people on foot have to walk around. Computers show everything as one map, joined out of downtown, the north up to Dupont Street and the Don Valley: after every change to downtown's data run `bun tools/signs/upstairs.ts --hang` if signs were painted, then `bun tools/sheets/bake.ts city` (two minutes) and `bun tools/sheets/bake.ts toronto` (half a minute), after a change in the valley only the last one. The northern half itself comes from `bun tools/sheets/bake.ts north`, a quarter of an hour, needed only when something north of College Street changes. How the parts fit together is in `CONTRACTS.md`, "the joined map".

## Honest limits

- The ground follows the survey in squares of 20 to 160 m. Of 9,160 points on the streets, 70 % lie within 15 cm of it, 91 % within 30 cm and 99 % within a metre; the worst is 4 m off, on Yonge Street near the north edge. 41 large buildings and 677 houses on steep streets stand level; the others lean with the land, all but ten of them by less than a degree and a half.
- You can look into shops and offices, but not walk in.
- The shops are those of December 2026, after the City's inspections and licences, OpenStreetMap and Overture Maps, corrected by hand. Who has opened or closed since is not known, malls and the underground PATH are left out, and some doors may be a few metres off. All advertisements and all room interiors are invented.
- WebGPU is required; there is no fallback for older browsers.
- The city takes about 2 GB of memory for the page and 1.4 to 2.3 GB for the graphics chip. That is more than an iPhone gives to a page, so there it will most likely be cut off while it loads. The controls for fingers have been tried in a browser that pretends to be a phone, not yet on a real one.
- If the graphics chip stops under the page, the city comes back by itself, once, where you were and at the same hour. If it was the whole city that was open, it comes back as the lighter map of that part, the one that phones get, and for a day this browser begins with the lighter maps: some browsers switch their graphics off for all pages when a chip stops several times within an hour. *Toronto*, on the map under *Part of the city*, leads back to the whole of it at any time. If it happens a second time within a quarter of an hour, the page stays down and says what to do.
- Lightning and beacons stay below three flashes a second. If your system asks for reduced motion, they become a soft, steady glow.
