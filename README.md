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
- **Layered parallax & industrial street scenery** — 9-layer parallax night city plus scrolling hand-crafted background vignettes (forklifts with cargo, shipping containers, scaffolding, rusty barrels, crates, pallet jacks, toolboxes, and more).
- **Audio & visual game feel** — background music (`@pixi/sound`) paired with procedural Web Audio SFX (jump, double-jump harmonic, fast-fall whoosh, landing thud, score ticks, milestones, new-record fanfare, and impact), dust particles, double-jump shockwave rings, camera shake, red hit flash, dynamic atmosphere color progression, and playfield-masked rain.
- **Persistent high score & celebrations** — `localStorage`-backed best score (with safe fallback), live `NEW BEST!` and milestone banners, and Game Over badge.
- **Mobile & lifecycle friendly** — responsive aspect-preserving scaling (`1600×566` design canvas), landscape orientation prompt, and automatic pause/mute on portrait rotation or browser tab switch.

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
- **Fullscreen:** first click on the page requests fullscreen
- **Debug Hitboxes (dev mode only):** press `H`
- **Mobile Orientation:** rotate your device to landscape (portrait mode automatically pauses the game and prompts you to rotate)

## Project Structure

```text
src/
  classes/
    bg.class.ts               Multi-layer parallax background & atmosphere tint progression
    bg-props.class.ts         Scrolling industrial background prop vignettes
    character.class.ts        Base animated character with hitbox & debug outline support
    counter.class.ts          HUD score & high-score display
    effects-manager.class.ts  Dust particles, double-jump rings, screen shake, hit flash, masked rain
    game-over.class.ts        Game Over overlay with New Best badge and restart action
    homeless.class.ts         Player character configuration
    jump-controller.class.ts  Variable-height jump, double jump, jump buffer, and fast-fall physics
    layout.class.ts           Core scene orchestration, state machine, intro & death sequences
    score-manager.class.ts    Score tracking and safe localStorage persistence
    sfx-manager.class.ts      Procedural Web Audio SFX synthesizer
    zombie.class.ts           Zombie entity supporting multiple sprite variants
    zombie-spawner.class.ts   Pooled single-wave enemy spawner
  constants/                  Tunable gameplay, animation, and layout constants
  functions/                  Reusable helpers (tiling sprites, fit-to-screen, animation/ticker promises)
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

## Deployment

A GitHub Actions workflow (`.github/workflows/static.yml`) builds the project and deploys the `dist/` output to GitHub Pages on every push to `main`.
