/**
 * Inspection notes captured from the live Planet Labs / Geofox tileset
 * on 2026-12-22. These values document alignment decisions; runtime
 * placement is performed by TilesRenderer + ReorientationPlugin.
 */
export const PLANET_GEOFOX_TILESET = {
  url: "https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/3DTiles/tileset.json",
  assetVersion: "1.1",
  contentFormat: "glb",
  refine: "REPLACE",
  tileCount: 5335,
  maxDepth: 7,
  leafGeometricError: 2.3409115674421344,
  rootGeometricError: 297.3140574367717,
  rootTransformColumnMajor: [
    -0.9708561244727002, -0.239663066770516, 0.0, 0.0, 0.0556925486795396,
    -0.2256061090330535, 0.9726254282037577, 0.0, -0.2331023929422989,
    0.9442793537895008, 0.23237851968600048, 0.0, -1487027.798082353,
    6023831.975795333, 1472486.1847073075, 1.0,
  ],
  rootBoundingBox: {
    center: [9.402333065604353, 107.21204071349257, 35.440505157690495],
    halfAxes: [2978.556652381917, 12702.029467934946, 40.16725285211578],
  },
  localFrame:
    "Z-up local ENU: +X east, +Y north, +Z up. Root transform maps this frame into WGS84 ECEF.",
  tilesetOriginWgs84: {
    latDeg: 13.43714569832,
    lonDeg: 103.86665515107751,
    heightM: 0,
  },
  glbNotes:
    "Leaf GLB accessors are stored in the tileset local Z-up frame. Each GLB root node carries the 3D Tiles Y-up to Z-up matrix; 3DTilesRendererJS applies the matching glTF up-axis correction.",
} as const;

export const TILESET_ERROR_TARGET = 5;
export const CAMERA_NEAR = 0.5;
export const CAMERA_FAR = 60000;
