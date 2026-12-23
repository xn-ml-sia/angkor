# Phase 2 — ANGKOR: The Kingdom of Stone

A 90.00-second, 24 fps title sequence built on the Phase 1 low-poly Angkor Wat reconstruction. The picture, camera, sun, Reverse Ruin, park echo, cloth, and score are deterministic functions of `timeSec ∈ [0, 90]`, so live Film Mode and offline frame capture match.

## Visual rule

- One moving sun
- Flat-shaded low-poly facets (`flatShading: true`)
- Hard shadows
- No bloom, lens flare, or film grain

## Five-act choreography

| Act | Time | Picture |
| --- | --- | --- |
| I — Still Mirror | 0.0–18.0s | Finished five-tower Angkor Wat in the western reflection pond at dusk. Slow dolly, saffron and ivory cloth in the courtyard wind. |
| II — Reverse Ruin | 18.0–45.0s | Time runs backward. Real Phase 1 instanced and unmerged temple pieces unseat outer→inner, crown→base, and rise into a slow constellation above the pond. The sun arcs and hard shadows sweep. |
| III — Constellation & Park Echo | 45.0–68.0s | Camera weaves through hovering baluster / naga stone, then pulls up to the Angkor Archaeological Park (Angkor Thom, Bayon, Ta Prohm, West Baray, and the 104-temple catalogue) echoing the levitation. |
| IV — The Reassembly | 68.0–82.5s | Pinpeat percussion accelerates. Pieces lock on musical beats: foundations, galleries, balustrades, corner prasats, then central tower tiers. |
| V — Final Gong & Title Card | 82.5–90.0s | At 82.50s the central terracotta lotus crown snaps home, a golden ripple crosses the pond, and the title card holds until 88.6s before a clean fade to black at 90.0s. |

Title card:

- `ANGKOR`
- `THE KINGDOM OF STONE`

Resting alignment is recorded from the live Phase 1 meshes at Film Mode start. `t = 0` and `t ≥ 82.5` restore those exact local transforms and instance matrices.

## Score

Shared timeline: `src/film/scoreEvents.mjs`

- **Chhing** — open ring / damped pulse on the 90s grid
- **Roneat Ek / Kong Vung** — sparse pentatonic motifs in Acts I–III, interlocking figures in Act IV
- **Sampho / Skor Thom** — heartbeat drums into the reassembly
- **Temple gong** — 18.0s lift-off, 45.0s constellation peak, 82.50s crown lock

Live engine: `src/film/score.ts`  
Offline WAV: `scripts/synth-score.mjs` → exact 90.00s, 48 kHz, 16-bit stereo

## Film Mode

- HUD button: **Title Sequence (90s)**
- Boot: `?mode=film`
- Deterministic still: `?mode=film&headless=1&t=32.5`
- API: `window.__ANGKOR_FILM__ = { seek(timeSec), duration: 90, fps: 24, ready }`

Headless hides the cinema transport. Exploration mode (Low-Poly / Hybrid / 3D Tiles, 104 temples, Living Courtyard) is unchanged when Film Mode is off.

## Offline render

```bash
npm run build
npm run film:score
npm run film:render:preview
npm run film:render:1080p
npm run film:render:4k
```

4K on an M4 Pro Mac:

```bash
npm run build
node scripts/render-film.mjs --4k --out angkor-title-sequence-4k.mp4
```

`--preview` writes a 640×360 / 2 fps software-WebGL check of the full 90s picture, muxed with the 48 kHz stereo score. Preview mode hides the 32k-blade grass field, planar reflectors, and shadow maps so a CPU-only VM can finish in a few minutes. `--1080p` and `--4k` stay 24 fps with the full Film Mode picture.

CLI flags: `--width`, `--height`, `--fps`, `--start`, `--end`, `--out`, `--4k`, `--1080p`, `--preview`, `--keyframes`.

The renderer serves `dist/`, opens Chromium at `?mode=film&headless=1` (`&preview=1` for the fast check), seeks every frame, synthesizes the WAV, and muxes H.264/AAC with ffmpeg.
