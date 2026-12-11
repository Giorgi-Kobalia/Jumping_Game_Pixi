# Zombie Survival — Jumping Game (PixiJS)

A 2D endless-runner built with [PixiJS](https://pixijs.com/) 8 and TypeScript. Jump, double-jump, and fast-fall past waves of zombies across a multi-layer parallax night city, rack up score, and beat your personal best.

Play it live: deployed via GitHub Pages from this repo's `main` branch.

## Features

- **Responsive jump physics** — variable jump height (tap for low hop, hold for high jump), double jump, 110 ms jump buffering, fast-fall, and frame-rate-independent (`deltaTime`) movement.
- **Enemy variety & balanced waves** — pooled spawner sending one randomized wave at a time across four encounter types:
  - **Wild Zombie** — slowest walker (`WALK`-only), also stars in the intro cutscene and ground-eating death sequence.
  - **Woman Zombie** — medium-speed runner.
  - **Man Zombie** — fastest sprinter.
  - **Close Pair** — two zombies running close together to challenge timing and double-jumping.
- **Layered parallax, crisp pixel art & industrial street scenery** — 9-layer parallax night city rendered with crisp nearest-neighbor pixel-art scaling, seamless Bayer-dithered extended night sky & stars, scrolling curb/pavement foreground, and hand-crafted background vignettes (forklifts with cargo, shipping containers, scaffolding, rusty barrels, crates, pallet jacks, toolboxes, and more).
- **Dynamic storm weather & lightning** — starts as a slow, light drizzle with subtle sidewalk splashes right from the title screen and smoothly intensifies over score and time into a driving rainstorm, paired with cool storm-night palette shifts, forked lightning bolts striking behind the city skyline, realistic double-pulse sky flashes, and delayed procedural thunder.
- **Audio & visual game feel** — background music (`@pixi/sound`) paired with procedural Web Audio SFX (jump, double-jump harmonic, fast-fall whoosh, landing thud, score ticks, milestones, new-record fanfare, impact, and rolling thunder), dust particles, double-jump shockwave rings, camera shake, and red hit flash.
- **Persistent high score & celebrations** — `localStorage`-backed best score (with safe fallback), live `NEW BEST!` and milestone banners, and Game Over badge.
- **Full-bleed responsive viewport & mobile friendly** — edge-to-edge full-screen framing (`1200×566` core playfield with zero letterboxing across 16:9, 16:10, 21:9, 4K, and mobile landscape), built-in fullscreen toggle button, landscape orientation prompt, and automatic pause/mute on portrait rotation or browser tab switch.

## Tech Stack

- [PixiJS](https://pixijs.com/) 8 — WebGL/WebGPU 2D rendering
- [@pixi/sound](https://github.com/pixijs/sound) — background music playback
- Web Audio API — procedural sound effects (`SfxManager`)
- TypeScript (strict mode)
- [Vite](https://vitejs.dev/) — dev server & bundler

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Once assets finish loading, press **START** to begin.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port `3000` with HMR |
| `npm run build` | Type-check (`tsc`) and build for production into `dist/` |
| `npm run preview` | Preview the production build locally |

## Controls

- **Jump / Double Jump:** `Space`, `ArrowUp`, `W`, or tap/click anywhere on the game area (hold for a higher jump, release early for a short hop)
- **Fast-Fall (while airborne):** `ArrowDown`, `S`, or swipe down
- **Sound Toggle:** click/tap the speaker icon in the top-left corner
- **Fullscreen:** enters fullscreen automatically when pressing **START**, or click/tap the expand/compress icon in the top-right corner anytime to toggle
- **Debug Hitboxes (dev mode only):** press `H`
- **Mobile Orientation:** rotate your device to landscape (portrait mode automatically pauses the game and prompts you to rotate)

## Project Structure

```text
src/
  classes/
    bg.class.ts               Multi-layer parallax city, Bayer-dithered sky/street extensions & storm tinting
    bg-props.class.ts         Scrolling industrial background prop vignettes
    character.class.ts        Base animated pixel-art character with hitbox & debug outline support
    counter.class.ts          Responsive HUD score & high-score display
    effects-manager.class.ts  Progressive rain & splashes, skyline lightning bolts/flashes, particles, rings, shake, hit flash
    game-over.class.ts        Centered Game Over overlay with New Best badge and restart action
    homeless.class.ts         Player character configuration
    jump-controller.class.ts  Variable-height jump, double jump, jump buffer, and fast-fall physics
    layout.class.ts           Core scene orchestration, responsive HUD/start screen, storm progression, intro & death sequences
    score-manager.class.ts    Score tracking and safe localStorage persistence
    sfx-manager.class.ts      Procedural Web Audio SFX & thunder synthesizer
    zombie.class.ts           Zombie entity supporting multiple sprite variants
    zombie-spawner.class.ts   Pooled single-wave enemy spawner with viewport-aware spawning
  constants/                  Tunable gameplay, animation, and layout constants
  functions/                  Reusable helpers (tiling sprites, full-viewport scaling, animation/ticker promises)
  manifests/                  PixiJS Assets bundle manifests
  types/                      Shared TypeScript types and enums
  main.ts                     App bootstrap: asset loading, scaling, pause/visibility sync, input wiring
public/
  images/
    bg/                       Parallax layers, UI icons, and packed warehouse_props atlas
    homeless/                 Player spritesheets and JSON descriptors
    zombie/, zombie_man/, zombie_woman/   Zombie variant spritesheets and JSON descriptors
  fonts/                      Custom display font
  sounds/                     Background music track
```

## Deployment & Android APK

- **GitHub Pages:** `.github/workflows/static.yml` builds the project (`build` job with `actions/upload-pages-artifact@v4`) and deploys `dist/` to GitHub Pages (`deploy` job with `actions/deploy-pages@v4`) on every push to `main`.
- **Android APK (Cloud Build via GitHub Actions):** no Android Studio or local `android/` folder required — `.github/workflows/build-apk.yml` generates the Capacitor Android project on the fly in GitHub Actions, locks it to landscape (`sensorLandscape`), enables true immersive fullscreen, unlocks WebView audio playback, disables native long-press haptics/selection, and publishes a versioned APK under **Releases** (`Zombie-Survival-v1.0.x.apk`) and **Actions → Artifacts**.
  - **How to build:** GitHub → **Actions** → **Build Android APK** → **Run workflow** (leave `version_name` empty for automatic `1.0.<run>` versioning).
  - **Optional persistent updates:** add an `ANDROID_KEYSTORE_BASE64` repository secret (same as `my-income-accounting`) so new APK releases install directly over previous versions without losing your saved high score.
