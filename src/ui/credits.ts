export const CREDITS_HTML = `
  <div class="credits-panel" role="dialog" aria-modal="true" aria-labelledby="credits-title">
    <header class="credits-header">
      <div>
        <p class="eyebrow">Phase 1 · Step 7 · Angkor Park &amp; Continuous Zoom</p>
        <h2 id="credits-title">Credits &amp; Data Sources</h2>
      </div>
      <button type="button" class="icon-button" data-credits-close aria-label="Close credits">Close</button>
    </header>

    <section>
      <h3>Active in this step</h3>
      <ul>
        <li>
          <strong>Planet Labs PBC / Geofox.ai 3D Tiles</strong>
          — live photogrammetric mesh of Angkor Wat streamed from
          <code>https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/3DTiles/tileset.json</code>.
          Derived from Planet SkySat stereo capture processed by Geofox.ai. Open SkySat data are published under CC-BY 4.0.
        </li>
        <li>
          <strong>NASA AMMOS 3DTilesRendererJS</strong>
          — <code>3d-tiles-renderer</code> for 3D Tiles streaming, LOD, and geospatial reorientation.
        </li>
        <li>
          <strong>Three.js</strong>
          — WebGL scene, cameras, lighting, and OrbitControls.
        </li>
        <li>
          <strong>OpenStreetMap contributors</strong>
          — WGS84 landmark anchors plus footprint rings for the outer enclosure, western gopura and causeway, libraries, reflection ponds, Preah Poan, cruciform terrace, and the three gallery relations 1535019 / 12094941 / 1648455 (ODbL). Step 5 stamps the reusable Khmer kit across those rings: concentric galleries, Preah Poan, libraries, Bakan terrace, and the full western causeway.
        </li>
        <li>
          <strong>EFEO / Glaize gallery proportions</strong>
          — 3rd-enclosure numbering from the centre (Glaize); gallery of bas-reliefs 187 × 215 m; 2.45 m vaulted passageway; corbelled vault and half-vault side-aisle. Relief height c. 2.40 m after Vittorio Roveda (SOAS, 1999). Window balusters use the Khmer uneven count of seven.
        </li>
        <li>
          <strong>Stylized low-poly sandstone</strong>
          — original flat-shaded ochre, cream, laterite, and terracotta materials authored for the Step 6 museum diorama. OSM rings still seat every mass on the surveyed Angkor Wat coordinates.
        </li>
        <li>
          <strong>Procedural Web Audio soundscape</strong>
          — wind, cicadas, water lap, and a Bakan bell synthesized in the browser with the Web Audio API. No external audio files are streamed.
        </li>
        <li>
          <strong>Warm Island</strong>
          — the writing-mode idea, typed words on the water, keyword weather, postcard, and looping day demo are adapted from
          <a href="https://github.com/pradeepxkapoor/warm-island" target="_blank" rel="noreferrer">Warm Island</a>
          by Pradeep Kapoor (MIT, Copyright (c) 2026). The Angkor writing mode keeps this project's chunky Khmer diorama language.
        </li>
        <li>
          <strong>Angkor Archaeological Park OSM temple dataset</strong>
          — 104 named Khmer temples, gates, terraces, and monuments with WGS84 coordinates retrieved 2026-12-23 from OpenStreetMap via Overpass / the OSM API (ODbL). The curated TypeScript catalogue lives in <code>src/data/angkorTemples.ts</code> and is baked offline into scene metres at 1 unit = 1 metre, origin 13.4125° N, 103.8670° E. Baray rings, Angkor Thom walls, Siem Reap River, and hill anchors are likewise OSM-derived; published hill heights come from Wikipedia / APSARA.
        </li>
        <li>
          <strong>Planet Labs / Geofox 0.7 m DSM</strong>
          — Cloud Optimized GeoTIFF
          <code>https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/angkor-wat-dsm.tif</code>
          (EPSG:32648). Offline samples on open lawn outside the OSM outer gallery set the default low-poly and film <code>groundY</code> / <code>waterY</code>. The 929 MB raster is not shipped; only the compact calibration is self-hosted.
        </li>
      </ul>
    </section>

    <section>
      <h3>Planned Phase 1 sources</h3>
      <ul>
        <li>
          <strong>Planet DSM COPC</strong>
          — COPC derivatives of the 0.7 m DSM are reserved for the local asset pipeline. The DSM itself is already sampled offline for vertical calibration.
        </li>
        <li>
          <strong>OpenStreetMap</strong>
          — remaining building footprints and later enclosure detail beyond the Step 2 silhouette rings.
        </li>
        <li>
          <strong>Open Heritage 3D</strong>
          — Angkor Wat Western Causeway terrestrial LiDAR, project
          <a href="https://openheritage3d.org/project.php?id=vngf-1h12" target="_blank" rel="noreferrer">vngf-1h12</a>
          (DOI 10.26301/vngf-1h12; UC Berkeley / Sophia University; CC BY-NC-SA). The published model is not georeferenced.
        </li>
        <li>
          <strong>EFEO drawings</strong>
          — École française d'Extrême-Orient architectural plates for Khmer profiles and restoration reference. Step 2 uses published EFEO / Groslier enclosure sizes (187 × 215 m, 100 × 115 m, 60 m Bakan, 65 m central tower) only as proportion checks against the OSM rings.
        </li>
        <li>
          <strong>Poly Haven / ambientCG</strong>
          — CC0 PBR sandstone and laterite materials for the modular Khmer kit.
        </li>
        <li>
          <strong>Freesound</strong>
          — spatial ambience and site recordings, attributed per clip at integration time.
        </li>
      </ul>
    </section>
  </div>
`;

export function mountCredits(root: HTMLElement): {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
} {
  const overlay = document.createElement("div");
  overlay.className = "credits-overlay";
  overlay.hidden = true;
  overlay.innerHTML = CREDITS_HTML;
  root.append(overlay);

  const close = () => {
    overlay.hidden = true;
  };
  const open = () => {
    overlay.hidden = false;
  };

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      close();
    }
  });
  overlay
    .querySelector("[data-credits-close]")
    ?.addEventListener("click", close);

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) {
      close();
    }
  });

  return {
    open,
    close,
    isOpen: () => !overlay.hidden,
  };
}
