# Angkor Wat — A Living Virtual Reconstruction

Interactive Three.js hybrid digital twin of Angkor Wat. This repository currently contains **Phase 1, Step 5: Full Complex Scale**.

## What this step includes

- Vite + TypeScript + Three.js scene
- Live Planet Labs / Geofox 3D Tiles streamed through NASA AMMOS `3d-tiles-renderer`
- WGS84 coordinate registry and local metric scene frame
- OSM-aligned concentric footprint: outer wall, western gopura and causeway, libraries, reflection ponds, three galleries, Preah Poan, and Bakan
- GPU-instanced Khmer galleries, corner pavilions, and axial gopuras around the 3rd, 2nd, and Bakan enclosures
- Cruciform Preah Poan colonnades with recessed courtyard basins, sandstone libraries, full Naga-lined western causeway, and a triple-tower outer western gopura
- Weathered Bakan terrace with molded courses and steep axial stairways climbing to the 5 PBR prasat towers
- High-detail Step 3 baluster gallery benchmark kept on the 3rd-enclosure west wing
- Animated reflection-pond and moat water, plus Hybrid / 3D Tiles / Silhouette layer control
- Camera presets, tileset telemetry, debug bounds, and a Credits & Data Sources panel
- Shared wind field and a Living Courtyard vignette on the western causeway / temple forecourt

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

## Data

The viewport streams:

`https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/3DTiles/tileset.json`

See `docs/asset-pipeline.md` for planned DSM, OSM, LiDAR, drawing, material, and audio sources, and `docs/moments-of-delight.md` for the living-detail roadmap.

## License and attribution

Application code in this repository is provided for the reconstruction project. Third-party data remain under their own licenses; open the in-app **Credits & Data Sources** panel for the current list.
