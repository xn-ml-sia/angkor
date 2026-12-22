import type { GeodeticCoordinate } from "./wgs84";

export interface LandmarkAnchor {
  id: string;
  name: string;
  coordinate: GeodeticCoordinate;
  source: string;
  notes?: string;
}

export interface BoundingBoxWgs84 {
  south: number;
  west: number;
  north: number;
  east: number;
  source: string;
}

/**
 * Project geospatial anchor for Angkor Wat.
 * Coordinates are the reconstruction's declared WGS84 origin.
 */
export const ANGKOR_WAT_ANCHOR: GeodeticCoordinate = {
  latDeg: 13.4125,
  lonDeg: 103.867,
  heightM: 0,
};

/**
 * Landmark registry. Every coordinate is taken from a published or OSM source
 * recorded in `source`. Heights are omitted unless a source provided them.
 */
export const LANDMARKS = {
  centralSanctuary: {
    id: "central-sanctuary",
    name: "Central sanctuary (third gallery)",
    coordinate: {
      latDeg: 13.412454606666666,
      lonDeg: 103.86692751111111,
    },
    source:
      "OpenStreetMap relation 1648455 (building=temple, note=3rd gallery); centroid of member geometry retrieved 2026-12-22",
    notes:
      "Inner quincunx enclosure around the central towers. Scene origin remains the project WGS84 anchor.",
  },
  westernCauseway: {
    id: "western-causeway",
    name: "Western causeway (Spean Harl)",
    coordinate: {
      latDeg: 13.4125242,
      lonDeg: 103.8605615,
    },
    source:
      "OpenStreetMap relation 14549385 / Nominatim centroid for West Entrance Causeway; OSM note 13.41254, 103.86053",
    notes:
      "OSM description: main entrance causeway spans approximately 236 m east-west and is about 12 m wide.",
  },
  westGate: {
    id: "west-gate",
    name: "West gate (Kuk Ta Reach)",
    coordinate: {
      latDeg: 13.412522153225806,
      lonDeg: 103.86179903064516,
    },
    source:
      "OpenStreetMap way 1092292990 (West Gate; Kuk Ta Reach); centroid of way geometry retrieved 2026-12-22",
  },
  osmSiteCentroid: {
    id: "osm-site-centroid",
    name: "Angkor Wat OSM site centroid",
    coordinate: {
      latDeg: 13.412521,
      lonDeg: 103.8665921,
    },
    source: "OpenStreetMap way 1113380295 via Nominatim, retrieved 2026-12-22",
  },
} as const satisfies Record<string, LandmarkAnchor>;

/** Outer moat extent assembled from OSM water=moat geometry. */
export const MOAT_PERIMETER: BoundingBoxWgs84 = {
  south: 13.4066138,
  west: 103.8596677,
  north: 13.4183396,
  east: 103.8734874,
  source:
    "OpenStreetMap relation 10930344 outer ways 446344417 and 785805963, plus way 160675481 (natural=water, water=moat); bbox of retrieved nodes, 2026-12-22",
};

export const OSM_SITE_BBOX: BoundingBoxWgs84 = {
  south: 13.40839,
  west: 103.8614411,
  north: 13.4165902,
  east: 103.8717429,
  source: "Nominatim bounding box for OpenStreetMap way 1113380295",
};
