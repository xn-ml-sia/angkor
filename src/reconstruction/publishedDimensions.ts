/**
 * Published Angkor Wat dimensions used only as vertical / silhouette calibration.
 * Horizontal placement comes from OSM rings in `src/geo/footprints.ts`.
 *
 * Heights below are the reconstruction brief plus widely cited survey figures
 * recorded by EFEO / later summaries of B.P. Groslier's measurements.
 */
export const PUBLISHED_DIMENSIONS = {
  outerWallHeightM: {
    value: 4.5,
    source: "Wikipedia: outer wall 1,024 m by 802 m and 4.5 m high",
  },
  outerGalleryM: {
    lengthM: 215,
    widthM: 187,
    source: "EFEO / Groslier summaries: outer gallery 187 m by 215 m",
  },
  middleEnclosureM: {
    lengthM: 115,
    widthM: 100,
    source: "Wikipedia: second-level enclosure 100 m by 115 m",
  },
  bakanM: {
    sizeM: 60,
    source: "Wikipedia: Bakan inner gallery is a 60 m square",
  },
  centralTowerHeightM: {
    value: 65,
    source:
      "Wikipedia / EFEO summaries: central tower 65 m above the ground, rising about 43 m above the Bakan",
  },
  cornerTowerHeightM: {
    value: 43.5,
    source:
      "Phase 1 Step 2 brief: four corner towers about 42–45 m; midpoint used for the silhouette",
  },
  thirdEnclosureGalleryM: {
    lengthM: 215,
    widthM: 187,
    corridorWidthM: 2.45,
    reliefHeightM: 2.4,
    source:
      "Glaize / EFEO summaries: 3rd enclosure counted from the centre is the gallery of bas-reliefs, 187 m by 215 m, with a 2.45 m vaulted passageway; Roveda 1999 relief height c. 2.40 m",
  },
  osmGalleryHeightsM: {
    outer: 8,
    middle: 11,
    inner: 23,
    source:
      "OpenStreetMap relation heights: 1535019=8, 12094941=11, 1648455=23",
  },
} as const;
