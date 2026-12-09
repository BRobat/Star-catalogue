# Star Atlas

A browser-based 3D map of 118,658 stars around the Sun from the AT-HYG v3.2 catalogue (Hipparcos and Tycho-2 stars, 98% with Gaia DR3 distances). You can also load your own Gaia DR3 query. Built with React (interface) and three.js (rendering), TypeScript and Vite.

## Features

- **3D star field**: galactic coordinates with the Sun at the origin. Each star's size and brightness are its apparent magnitude as seen from the camera's current position.
- **Search** by proper name, catalogue name (e.g. *Alp Ori*, *GJ 1061*), `HIP 32349` or a Gaia DR3 source id.
- **One units setting** (light years or parsecs) used by every readout, slider and map label.
- **Star details**: distance, brightness, temperature, luminosity, motion and catalogue data, plus a *Neighbours* sphere that labels the stars around the selected one (10 ly to about 3,200 ly).
- **Stellar motion** (Time tab): play or scrub ±5 Myr along each star's measured space velocity, with trails, in a Sun-fixed or galaxy (LSR) frame. Includes a **Gliese 710 flyby** preset (about 0.05 pc from the Sun, roughly 1.29 Myr from now).
- **HR diagram**: drag a box on the diagram to show only those stars in 3D.
- **Advanced tab**:
  - **Star lanes**: a nearest-neighbour graph (k links per star, capped by a longest jump) in a region around the Sun, with shortest-route finding. The graph can be copied or downloaded as JSON.
  - **Colour by distance source**: Gaia DR3 vs Hipparcos.
  - **Your own Gaia data**: load a CSV exported from the [Gaia Archive](https://gea.esac.esa.int/archive/). The ADQL query to use is shown in the app.

## Development

```sh
npm install
npm run dev        # dev server with hot reload
npm test           # unit tests (vitest)
npm run build      # type-check, then build to dist/
npm run preview    # serve the built site
```

`dist/` is a static site that can run from any sub-path (GitHub Pages, Netlify, any web server). It loads `stars.bin` and `meta.json` with `fetch`, so it must be served over HTTP rather than opened as a file.

## Deploying

`.github/workflows/deploy.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. Deploying from a branch serves the unbuilt source, which browsers can't run.

## Project layout

| Path | What it is |
|---|---|
| `public/stars.bin` | Star table: 13 float32 columns, column-major (`x y z mag absmag ci hip gaia spect vx vy vz hasrv`). |
| `public/meta.json` | Row count, column names, spectral-type lookup table and star names. |
| `src/engine/` | three.js scene: `Engine.ts` (render loop, picking, labels, store wiring), `StarField.ts`, `LaneLayer.ts`, `CameraRig.ts`, `LabelLayer.ts`, and GLSL in `shaders/`. Not React: it reads the store and runs its own loop. |
| `src/state/store.ts` | zustand store shared by the UI and the engine. |
| `src/ui/` | React components: top bar and search, settings panel (View / Time / Advanced), star details, timeline, HR diagram. |
| `src/lib/` | Pure logic: astronomy helpers, unit formatting, colours, lane graph and Dijkstra, spatial grid, slider scales. |
| `src/data/` | Data loading: built-in catalogue, Gaia CSV parser, name index. |
| `src/workers/` | Web workers for lane building and CSV parsing, so neither blocks the page. |
| `tests/` | Unit tests. |
| `tools/prep.py` | Builds `public/stars.bin` and `public/meta.json` from the source catalogue. |
| `tools/lanes.py` | Exports a lane graph: `python3 tools/lanes.py [radius_pc] [max_jump_pc] [links_per_star]`. |
| `exports/star_lanes_25pc.json` | Example lane graph: 25 pc radius, 3.5 pc maximum jump, 3 links per star. |

### Coordinates and units

- Positions are in parsecs, heliocentric galactic: +x toward the galactic centre, +y toward galactic rotation (l = 90°), +z toward the north galactic pole.
- Velocities are stored as pc/Myr in `stars.bin` and as km/s in the JSON exports.
- `ci` is the B−V colour index. `gaia` is 1 when the distance comes from a Gaia parallax. `hasrv` is 1 when a radial velocity was measured; stars without one only move across the sky.

### Lane graph format

```json
{
  "meta": { "units": { "position": "parsec", "velocity": "km/s" }, "regionRadiusPc": 25, "maxJumpPc": 3.5, "linksPerStar": 3 },
  "stars": [{ "id": 0, "name": "Sol", "x": 0, "y": 0, "z": 0, "vx": 0, "vy": 0, "vz": 0, "absmag": 4.85, "tempK": 5760, "cluster": 0, "spect": "G2 V" }],
  "lanes": [[0, 1347, 1.302]]
}
```

`lanes` entries are `[star id, star id, length in pc]`. `cluster` is the connected-component ID.

## Rebuilding the data

1. Download `hyg/athyg_v3/hyglike_from_athyg_v32.csv.gz` from [astronexus/HYG-Database](https://github.com/astronexus/HYG-Database).
2. From the repo root, run:

```sh
pip install pandas numpy scipy
python3 tools/prep.py path/to/hyglike_from_athyg_v32.csv.gz
python3 tools/lanes.py 25 3.5 3
```

`prep.py` renames Rigil Kentaurus and Toliman to Alpha Centauri A and B, keeping the old names as aliases. It also fills in Gliese designations for stars that have no other name.

## Data source, limits and licence

The star data comes from the HYGLike subset of **AT-HYG v3.2** by David Nash (astronexus), which merges Tycho-2, Hipparcos and Gaia DR3. 98% of these stars take their distance from Gaia DR3; the rest, mostly very bright stars that Gaia saturates on, keep Hipparcos distances.

The catalogue is limited to stars Tycho-2 and Hipparcos could see, so most faint red dwarfs beyond about 20 pc are missing. Lanes far from the Sun are therefore longer than a complete map would give.

AT-HYG is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The files derived from it (`public/stars.bin`, `public/meta.json` and `exports/`) are shared under the same licence, with attribution to the HYG/AT-HYG project.
