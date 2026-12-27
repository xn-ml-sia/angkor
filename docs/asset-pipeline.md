# Asset pipeline — Angkor Wat living reconstruction

Phase 1 grows from a live geospatial mesh into a hybrid digital twin. This document is the ingest and alignment contract for every later step. **Do not invent geospatial or historical measurements.** If a source does not publish a coordinate, dimension, or license, record the gap instead of filling it.

## Scene frame

| Item | Value | Source |
| --- | --- | --- |
| Site anchor | 13.4125° N, 103.8670° E | Project WGS84 origin |
| Scene unit | 1 unit = 1 metre | Baked ENU offsets from the site anchor |
| Ellipsoid | WGS84 | EPSG:4979 / 3D Tiles default |
| Runtime scene | +X west, +Y up, +Z north | `3d-tiles-renderer` `ReorientationPlugin` at the site anchor |
| Live tileset local box | +X east, +Y north, +Z up | Planet / Geofox `tileset.json` `root.boundingVolume.box` |
| Live tileset global frame | WGS84 ECEF via `root.transform` | Inspected 2026-12-22 |

Landmark anchors used by camera presets live in `src/geo/landmarks.ts` and are copied into `assets/manifest.json`.

## Active sources (Step 7)

- Continuous zoom spans a park-scale low-poly atlas and the existing Angkor Wat reconstruction
- `src/data/angkorTemples.ts` stores 104 OSM-verified named temples and monuments; every coordinate is projected with the same WGS84 → ENU → scene transform as Angkor Wat
- Baray rings, Angkor Thom wall bounds, Siem Reap River, and hill anchors live in `src/data/parkFeatures.ts`
- `npm run bake:geo` writes compact scene-metre tables to `src/data/angkorGeo.json`. The default low-poly runtime reads those baked points and does not fetch live 3D Tiles or Google Fonts
- `npm run bake:elevation` samples the Planet / Geofox 0.7 m DSM on open lawn outside the OSM outer gallery, excluding temple terraces and tree canopy, and writes `src/data/angkorElevation.json`. Default low-poly and film use that calibration (`groundY` / `waterY`) without runtime third-party requests. Hybrid and 3D Tiles snap to the same open-lawn points on live tiles after the temple neighbourhood has refined meshes
- Hybrid and 3D Tiles still stream the live Planet / Geofox tileset, and only after the visitor selects those modes
- Raw GIS downloads, when a later ingest fetches them, stay in gitignored `.data-cache/`

## Active sources (Step 6)

- Default presentation is a stylized low-poly diorama; Hybrid and 3D Tiles remain available from the HUD
- Terrain, foliage, and lotus placement follow the same OSM rings and WGS84 scene frame as the temple
- Spatial sound is procedural Web Audio; no third-party recordings are streamed in this step

## Active sources (Step 5)

- `src/temple/` deploys the Step 4 kit across the OSM temple rings with shared `InstancedMesh` batches
- Gallery numbering still follows Glaize: the outer bas-relief gallery is the 3rd enclosure
- Horizontal placement continues to use the OSM WGS84 rings; published heights remain vertical calibration only

## Active sources (Step 3)

### Baluster gallery benchmark

- Seated on the western wing of OSM relation `1535019`, the gallery of bas-reliefs
- Enclosure numbering follows Glaize: galleries are counted from the centre, so this outer bas-relief gallery is the 3rd enclosure
- Horizontal placement uses the OSM ring; corridor width 2.45 m and relief height c. 2.40 m are published proportion checks
- Sandstone maps are original procedural 1024 PBR textures authored for this step

## Active sources (Step 2)

### OpenStreetMap footprints

- Gallery relations `1535019`, `12094941`, and `1648455`
- Western causeway relation `14549385`, west gate way `1092292990`, libraries, reflection ponds, Preah Poan, Terrace of Honor, outer enclosure walls, and site outline
- Rings live in `src/geo/footprints.ts` as WGS84 and are projected with `wgs84ToScene()`
- License: ODbL, © OpenStreetMap contributors

## Active source (Step 1)

### Planet Labs / Geofox 3D Tiles

- URL: `https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/3DTiles/tileset.json`
- Format: 3D Tiles 1.1, REPLACE refinement, `.glb` content
- HTTP: 200, `Access-Control-Allow-Origin: *`
- Tile count at inspection: 5335
- Alignment: load with `TilesRenderer`, then reorient to the site anchor so the temple core sits near the scene origin, right-side-up in Three.js Y-up

## Planned local sources

Place files under `assets/` using the paths in `assets/manifest.json`. Git ignores the binaries and keeps the manifest plus folder placeholders.

### 1. Planet 0.7 m DSM and COPC

- DSM: `https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/angkor-wat-dsm.tif`
- STAC notes: Cloud Optimized GeoTIFF, EPSG:32648, pixel size 0.7 m, shape 8675 × 36244, height statistics min 2.095 m / max 96.446 m / mean 26.839 m
- Pipeline:
  1. Download the COG into `assets/planet/`
  2. Clip to the moat / complex working extent
  3. Derive a point cloud or height mesh if a later step needs it
  4. Write COPC to `assets/planet/angkor-wat-dsm.copc.laz`
- No public COPC object was listed next to the live 3D Tiles when this scaffold was written. Treat COPC as a local derivative, not a second live URL.

### 2. OpenStreetMap

- Use OSM for footprints, the moat (`relation 10930344`, `way 160675481`), western causeway (`relation 14549385`), and enclosure walls
- License: ODbL, © OpenStreetMap contributors
- Reproject WGS84 geometries into the local scene frame with `wgs84ToScene()`
- Step 2 consumes the retrieved OSM rings in `src/geo/footprints.ts` rather than tracing the photogrammetry by eye

### 3. Open Heritage 3D western causeway LiDAR

- Project: [vngf-1h12](https://openheritage3d.org/project.php?id=vngf-1h12)
- DOI: `10.26301/vngf-1h12`
- Collectors: University of California Berkeley, Sophia University of Tokyo
- Device: Cyrax 2500 terrestrial LiDAR, March 2004
- License: CC BY-NC-SA
- Reuse score published by Open Heritage 3D: **B — high-quality model without georeferencing**
- Alignment rule: register the scan to the live tileset / OSM causeway using explicit control points. Do not assume the file origin is WGS84.

### 4. EFEO drawings

- École française d'Extrême-Orient plates are the architectural authority for profiles, mouldings, and restoration drawings
- Store scans in `assets/efeo/` with a sidecar noting plate number, publication, and scale if the sheet publishes one
- If a drawing has no metric scale, use it for proportion only and say so

### 5. Poly Haven / ambientCG PBR sandstone

- Use CC0 sandstone and laterite sets for the modular Khmer kit
- Record asset name, URL, and resolution in the manifest
- Keep texture scale in metres once a sourced module dimension exists

### 6. Freesound spatial audio

- Ingest only clips whose license allows the reconstruction's intended use
- Store per-file attribution in `assets/audio/`
- Place emitters with the same local scene frame as the visual landmarks

## Alignment checklist for later steps

1. Convert every incoming dataset to the site-anchor scene frame before combining it with the live tiles.
2. Prefer published coordinates and OSM geometry over visual guesses.
3. Keep LiDAR, drawings, and photogrammetry as separate layers until a registration residual is measured.
4. Update `assets/manifest.json` when a planned source becomes local.
5. Carry license and attribution text into the Credits panel when a source becomes active.

## Phase 1 sequence

1. Geospatial foundation — live 3D Tiles, coordinate registry, HUD, Living Courtyard
2. Footprint and 5-tower silhouette (this step)
3. High-detail baluster window / gallery benchmark
4. Reusable Khmer architectural kit (this step)
5. Full complex scale
6. Lighting, atmosphere, movement, sound
7. Continuous zoom
