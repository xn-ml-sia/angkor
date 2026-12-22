# Local asset pipeline drop zone

This directory holds large source assets that are **not** committed to git.
Keep `manifest.json` current when a dataset is ingested.

Expected folders:

- `planet/` — Planet 0.7 m DSM COG, derived COPC, and any clipped rasters
- `osm/` — OpenStreetMap extracts for footprints, moat, and causeways
- `lidar/` — Open Heritage 3D western causeway LiDAR (`vngf-1h12`)
- `efeo/` — EFEO architectural drawings and scans
- `pbr/` — Poly Haven / ambientCG sandstone and laterite PBR sets
- `audio/` — Freesound spatial ambience clips

See `docs/asset-pipeline.md` for sources, licenses, and alignment rules.
