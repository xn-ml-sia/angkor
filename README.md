# Angkor Wat — A Living Virtual Reconstruction

Interactive Three.js hybrid digital twin of Angkor Wat. This repository currently contains **Phase 1, Step 7** plus **Phase 2: ANGKOR — The Kingdom of Stone**, a 90-second low-poly title sequence.

## What this step includes

- Vite + TypeScript + Three.js scene
- Default **Low-Poly** museum diorama seated on real OSM / WGS84 Angkor Wat coordinates, with chunky 4–6 sided facets, stepped prasat tiers, and coarse park triangles
- Continuous zoom from a ~12 km **Park Atlas** of the Angkor Archaeological Park down to the Living Courtyard and Baluster Gallery
- Curated catalogue of **104 real named Khmer temples and monuments** (`src/data/angkorTemples.ts`) projected into the Angkor Wat ENU frame
- Park-wide low-poly plain, Phnom Bakheng / Phnom Krom / Phnom Bok hills, West Baray, East Baray, Jayatataka, Srah Srang, Angkor Thom walls and moat, and the Siem Reap River
- GPU-instanced temple archetypes: Bayon face-towers, stepped pyramids, walled monasteries, water-island sanctuaries, prasats, gates, and terraces
- HUD **Park Atlas** preset plus a searchable **Temples (~100)** drawer that flies the camera to any site
- HUD layer toggle: **Low-Poly | Hybrid | 3D Tiles** (Planet / Geofox photogrammetry stays one click away)
- Faceted Khmer kit, densified jungle canopy and sugar-palm groves, Dawn / Golden / Noon / Dusk atmosphere
- WASD / arrow-key walk-and-fly, procedural Web Audio, Living Courtyard, and Baluster Gallery

## Run

```bash
npm install
npm run dev
```

Production check:

```bash
npm run typecheck
npm run build
npm run preview
```

Phase 2 Film Mode: open `?mode=film`, or use the HUD **Title Sequence (90s)** button. Offline picture, score, and 4K commands are in `docs/phase2-title-sequence.md`.

The production bundle uses relative asset paths (`base: './'`). Pushes to `main` deploy a live preview to GitHub Pages at https://xn-ml-sia.github.io/angkor/.

## Data

The default low-poly view uses compact, self-hosted geospatial tables baked by `npm run bake:geo` (`src/data/angkorGeo.json`) and a Planet DSM elevation calibration baked by `npm run bake:elevation` (`src/data/angkorElevation.json`). Hybrid and 3D Tiles still stream:

`https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/3DTiles/tileset.json`

Park temple coordinates are OpenStreetMap WGS84 values. See `docs/asset-pipeline.md` for planned DSM, OSM, LiDAR, drawing, material, and audio sources, and `docs/moments-of-delight.md` for the living-detail roadmap.

## License and attribution

Application code in this repository is provided for the reconstruction project. Third-party data remain under their own licenses; open the in-app **Credits & Data Sources** panel for the current list.
