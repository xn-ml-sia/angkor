# Angkor Wat — A Living Virtual Reconstruction

Interactive Three.js hybrid digital twin of Angkor Wat. This repository currently contains **Phase 1, Step 6: Low-Poly Visual Overhaul + Lighting, Atmosphere, Movement & Spatial Sound**.

## What this step includes

- Vite + TypeScript + Three.js scene
- Default **Low-Poly** museum diorama seated on real OSM / WGS84 Angkor Wat coordinates
- HUD layer toggle: **Low-Poly | Hybrid | 3D Tiles** (Planet / Geofox photogrammetry stays one click away)
- Faceted Khmer kit: flat-shaded ochre sandstone, mossy laterite, terracotta roofs, per-instance warm/cool variation
- Stylized terrain apron, sugar palms, jungle canopy, grass clusters, lotus pads and blossoms
- Dawn / Golden Hour / Noon / Dusk sky dome, raking sunlight, and matching distance fog
- Reflection ponds and moat water tuned to the active sky and 5-tower silhouette
- WASD / arrow-key walk-and-fly with gentle ground following
- Procedural Web Audio soundscape with a HUD Sound toggle
- Living Courtyard, Baluster Gallery dust and incense, circling Bakan swifts, and lotus ripple rings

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
