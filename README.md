<p align="center">
  <a href="https://toronto.formandelement.com"><img src="docs/logo.svg" alt="Toronto" width="760"></a>
</p>

<p align="center">
  A living, walkable downtown Toronto in your browser.<br>
  Real streets, real buildings, ray-traced light, and people with somewhere to be.
</p>

<p align="center">
  <a href="https://toronto.formandelement.com"><strong>Visit the city</strong></a>
  &nbsp;·&nbsp; <a href="docs/guide.md">Guide</a>
  &nbsp;·&nbsp; <a href="CREDITS.md">Credits</a>
</p>

![The skyline from the harbour in the evening](docs/pictures/skyline.webp)

## The city

- **Place**: 43 km² in one piece, with more than 40,000 buildings and the shops of December 2026: downtown from Dufferin Street to the Don and north to Dupont Street, Rosedale, Cabbagetown, Regent Park and the Distillery District, the Danforth, and the valley of the Don with its parkway up to Don Mills and Lawrence Avenue
- **Life**: streetcars, a working subway, rush hours, dog walkers, patios and nights out
- **Light and weather**: every hour and every season, from clear mornings to fog, thunder and first snow
- **Sound**: traffic, crowds, birds and rain, mixed live

<p align="center">
  <img src="docs/pictures/city-hall.webp" alt="City Hall by day" width="49%">
  <img src="docs/pictures/dundas-square.webp" alt="Yonge and Dundas on a rainy night" width="49%">
</p>

## Run it

```sh
bun install
bun run dev      # http://localhost:3000
```

`bun run build` writes the finished site to `dist/`, and `bun run start` serves it. Every push to `master` goes online by itself.

The city needs WebGPU. It runs best in Chrome on a desktop with a graphics card or Apple silicon.

On Linux, Chrome starts WebGPU by itself only with some graphics chips. With the others you have to switch it on: open `chrome://flags/#force-enable-webgpu-interop` (Wayland) or `chrome://flags/#enable-vulkan` (X11), set the highlighted entry to **Enabled** and relaunch. [More on that](docs/guide.md#if-the-city-does-not-start).

On a phone, **Settings → Graphics → 60 fps** gives up some distant detail, lighting and reflections for a higher frame rate. Switching back to Auto brings them back.

## Get around

| Key | |
| --- | --- |
| `W` `A` `S` `D`, mouse | Walk and look |
| `Shift` `Space` | Run, jump |
| `F` | Fly or land |
| `M` | Map |
| `[` `]` | Earlier or later in the day |
| `Tab` | Menu |
| `~` | Backstage: vehicles, special events, gridlock |

Game controllers and touch work too. All controls are in the [guide](docs/guide.md#getting-around).

## Built with

[PlayCanvas](https://playcanvas.com) on WebGPU, TypeScript and [Bun](https://bun.sh). Map data from the City of Toronto and OpenStreetMap, under the [licences named in the credits](CREDITS.md).

## Licence

[Toronto Simulator License 1.0](LICENSE): the terms of the AGPL 3, changed so that nobody may use the city for violence, violent games included.

- You may use, change and share it. Whoever passes it on, or puts a changed version online, shares the source under the same licence.
- Whatever is built on it shows its users "Based on Toronto by Houssam Haidar", with a link to this repository.
- It is a licence of its own, not the AGPL, and the limit on use means that it is not open source in the usual sense.
- Data, pictures, sounds, figures and libraries of others keep [their own licences](CREDITS.md).

<p align="center"><sub>Copyright 2026 <a href="https://formandelement.com">f+e</a> · Built by <a href="https://haidar.io">Houssam</a></sub></p>
