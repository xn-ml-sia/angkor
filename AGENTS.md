# AGENTS.md

Read this file before planning or editing. It is the contributor contract for every coding agent working on Angkor Wat.

## Stack and pinned versions

| Package | Lockfile version | Role |
| --- | --- | --- |
| `three` | 0.188.0 | Scene, cameras, instancing, WebGL |
| `@types/three` | 0.188.x | Types |
| `3d-tiles-renderer` | 0.5.5 | Planet / Geofox 3D Tiles |
| `vite` | 8.4.5 | Dev server and production bundle |
| `typescript` | 7.1.2 | Type check (`tsc --noEmit`) |
| `playwright` | 1.66.1 | Headless Chromium for film capture and QA |

`package.json` uses caret ranges; `package-lock.json` is the pin. Keep those versions. Do not upgrade, add, or replace runtime libraries unless the task explicitly asks for it.

Node 22 is the CI and Pages runtime. The production bundle uses `base: './'` so GitHub Pages can serve it from `https://xn-ml-sia.github.io/angkor/`.

## Coordinate system

- **1 unit = 1 metre.**
- Origin: Angkor Wat project anchor **13.4125° N, 103.8670° E** (`src/geo/landmarks.ts`).
- Runtime scene after `3d-tiles-renderer` `ReorientationPlugin`: **+X west, +Y up, +Z north**.
- WGS84 → ENU → scene lives in `src/geo/wgs84.ts` and `src/geo/coordinates.ts`.
- Park temples in `src/data/angkorTemples.ts` are OpenStreetMap WGS84 values projected with that same transform.
- Do not invent geospatial coordinates, dimensions, dates, kings, or historical claims. If a source is missing, record the gap.

## Preservation list

Keep all of the following working. Do not regress them while changing anything else:

- Default **chunky, flat-shaded low-poly** museum diorama
- HUD layer modes **Low-Poly | Hybrid | 3D Tiles**
- All **104** real named temples, the temple drawer, search, labels, and fly-to
- Continuous zoom from Park Atlas down to the Living Courtyard and Baluster Gallery
- Walk / fly controls (WASD / arrows, Shift)
- Time-of-day presets: Dawn, Golden, Noon, Dusk
- Living Courtyard wind, grass, and cloth
- Spatial audio
- Credits & Data Sources
- GitHub Pages deployment at https://xn-ml-sia.github.io/angkor/
- Deterministic 90-second, 24 fps Reverse Ruin title sequence: `?mode=film`, `window.__ANGKOR_FILM__` seek API, offline 1080p / 4K renderer, and synced score

## Build → Verify → Commit → Push

1. **Plan before editing.** Read the relevant files. Write a plan that lists files to change and how you will verify. Stay inside that plan.
2. **Edit.** Prefer small, cohesive changes. Do not “fix” unrelated application bugs unless the task asks for that.
3. **Run the build and type check.**
   ```bash
   npm run typecheck
   npm run build
   ```
4. **Run audits.**
   ```bash
   npm run audit:geometry
   npm run test:browser
   ```
   `audit:geometry` inspects the live scene, including `InstancedMesh` temple batches. `test:browser` covers core flows and a repeatable screenshot check.
5. **Take and inspect screenshots** from fixed cameras and times of day. Do not trust a summary that the scene “looks fine.” Look at the pixels.
6. **One cohesive commit per change.** Then push.

Do not render the full 90-second film unless the task is specifically about the offline renderer.

## Prompt template

Copy this structure for each batch. Fill the brackets. Keep the batch small.

```text
1. Role and goal
You are the environment artist and technical director for Angkor Wat.
Goal for this batch: [one specific change].

2. Context
Stack: Three.js 0.188.0, Vite 8.4.5, TypeScript 7.1.2, 3d-tiles-renderer 0.5.5.
Scale: 1 unit = 1 m, origin at Angkor Wat 13.4125° N, 103.8670° E.
Scene axes: +X west, +Y up, +Z north.
Read AGENTS.md and [relevant files] before planning.

3. Engineering contract
Do exactly this: [numbered requirements with exact dimensions, heights, materials, colours].
Use these sources: [OSM / published sources already recorded in the repo].
Never invent geospatial or historical sources.

4. Preservation list (do not regress)
Keep working: low-poly default, Hybrid, 3D Tiles, 104 temples, drawer and labels,
continuous zoom, walk/fly, time-of-day, Living Courtyard, spatial audio, Credits,
GitHub Pages, and the 90s 24fps film mode.
Do not touch: [files or systems owned by other batches].

5. Plan first
Write a plan listing the files you'll change and how you'll verify it.
Do not edit code until the plan is approved.

6. Verify
Run npm run typecheck and npm run build.
Run npm run audit:geometry and npm run test:browser.
Take screenshots from [camera positions] at [times of day] and inspect them.
List anything that looks wrong.

7. Ship small
One cohesive commit for this batch.
Report what changed, what you verified, and anything still open.
```

## QA commands

```bash
npm run dev                 # local Vite server on :5173
npm run typecheck
npm run build
npm run preview             # production preview on :4173
npm run audit:geometry      # live-scene geometry audit
npm run audit:geometry -- --self-test   # prove the audit catches a displaced temple
npm run test:browser        # Playwright core flows + screenshot check
npm run verify              # typecheck, build, audit, browser tests
```

Read-only QA hooks used by those scripts: `window.__ANGKOR__`, `window.__ANGKOR_FILM__`, and `window.__ANGKOR_QA__`.
