import { Assets, Container, Graphics, Sprite, Spritesheet } from "pixi.js";
import { GAME_CONSTANTS } from "../constants";

type PropPiece = {
  frame: string;
  x: number;
  y: number;
  flipX?: boolean;
};

type PropScenario = {
  name: string;
  widthPx: number;
  pieces: PropPiece[];
};

const PROP_SCALE = 2.15;
const GROUND_Y = 514;

/**
 * Hand-crafted industrial street vignettes placed along the concrete wall.
 * Coordinates are in source pixel units relative to the scenario origin (bottom-left at groundY).
 */
const PROP_SCENARIOS: PropScenario[] = [
  {
    name: "forklift_cargo",
    widthPx: 180,
    pieces: [
      { frame: "canister_green", x: 0, y: 0 },
      { frame: "cardboard_box_1", x: 24, y: 0 },
      { frame: "forklift", x: 64, y: 0 },
      { frame: "pallet", x: 146, y: -3 },
      { frame: "crate_braced", x: 146, y: -9 },
    ],
  },
  {
    name: "container_red_yard",
    widthPx: 196,
    pieces: [
      { frame: "container_red", x: 0, y: 0 },
      { frame: "ladder", x: 14, y: 0 },
      { frame: "barrel_red_rusty", x: 136, y: 0 },
      { frame: "barrel_tan_rusty", x: 164, y: 0 },
      { frame: "toolbox_red", x: 138, y: -39 },
    ],
  },
  {
    name: "container_beige_depot",
    widthPx: 200,
    pieces: [
      { frame: "container_beige", x: 0, y: 0 },
      { frame: "container_front", x: 130, y: 0 },
      { frame: "pallet", x: 18, y: 0 },
      { frame: "crate_slatted", x: 18, y: -6 },
      { frame: "crate_shallow", x: 18, y: -38 },
      { frame: "crate_broken", x: 56, y: 0 },
    ],
  },
  {
    name: "scaffolding_worksite",
    widthPx: 172,
    pieces: [
      { frame: "scaffold_double", x: 0, y: 0 },
      { frame: "scaffold_broken", x: 64, y: 0 },
      { frame: "toolbox_tan", x: 16, y: -62 },
      { frame: "canister_rusty", x: 12, y: 0 },
      { frame: "canister_green", x: 36, y: 0 },
      { frame: "hand_truck", x: 136, y: 0 },
    ],
  },
  {
    name: "alley_barrels",
    widthPx: 214,
    pieces: [
      { frame: "cardboard_stack", x: 0, y: 0 },
      { frame: "cardboard_box_2", x: 34, y: 0 },
      { frame: "barrel_tan_rusty", x: 74, y: 0 },
      { frame: "barrel_red", x: 102, y: 0 },
      { frame: "crate_broken", x: 132, y: 0 },
      { frame: "mop_bucket", x: 170, y: 0 },
    ],
  },
  {
    name: "pallet_jack_dock",
    widthPx: 224,
    pieces: [
      { frame: "metal_panel", x: 0, y: 0 },
      { frame: "scaffold_single", x: 50, y: 0 },
      { frame: "pallet_jack", x: 122, y: 0 },
      { frame: "pallet", x: 126, y: -6 },
      { frame: "cardboard_box_1", x: 126, y: -12 },
      { frame: "toolbox_tan", x: 126, y: -44 },
      { frame: "barrel_tan", x: 196, y: 0 },
    ],
  },
];

type ActiveScenario = {
  container: Container;
  width: number;
};

export class BgPropsManager {
  public container = new Container();

  private propsLayer = new Container();
  private clipMask = new Graphics();
  private sheet?: Spritesheet;
  private activeScenarios: ActiveScenario[] = [];
  private scenarioBag: number[] = [];
  private lastScenarioIdx = -1;
  private currentTint = 0xc8c8c8;

  init() {
    this.sheet = Assets.get<Spritesheet>("warehouseProps");
    if (this.sheet) {
      const firstTex = Object.values(this.sheet.textures)[0];
      if (firstTex) {
        firstTex.source.scaleMode = "nearest";
      }
    }

    this.clipMask
      .rect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height)
      .fill(0xffffff);
    this.propsLayer.mask = this.clipMask;
    this.container.eventMode = "none";
    this.container.addChild(this.clipMask, this.propsLayer);

    this.populateInitialScenery();
  }

  private populateInitialScenery() {
    // Seed two atmospheric vignettes on screen at start (leaving deadWoman at x=1350 clear)
    this.spawnScenarioAt(120);
    this.spawnScenarioAt(740);
  }

  private pickScenarioIndex(): number {
    if (this.scenarioBag.length === 0) {
      this.scenarioBag = PROP_SCENARIOS.map((_, i) => i);
      for (let i = this.scenarioBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.scenarioBag[i], this.scenarioBag[j]] = [
          this.scenarioBag[j],
          this.scenarioBag[i],
        ];
      }
      if (
        this.lastScenarioIdx !== -1 &&
        this.scenarioBag[this.scenarioBag.length - 1] === this.lastScenarioIdx
      ) {
        const swapIdx = this.scenarioBag.length - 2;
        [this.scenarioBag[this.scenarioBag.length - 1], this.scenarioBag[swapIdx]] =
          [this.scenarioBag[swapIdx], this.scenarioBag[this.scenarioBag.length - 1]];
      }
    }

    const idx = this.scenarioBag.pop()!;
    this.lastScenarioIdx = idx;
    return idx;
  }

  private spawnScenarioAt(worldX: number) {
    if (!this.sheet) return;

    const scenario = PROP_SCENARIOS[this.pickScenarioIndex()];
    const group = new Container();
    group.position.set(worldX, GROUND_Y);

    for (const piece of scenario.pieces) {
      const texture = this.sheet.textures[piece.frame];
      if (!texture) continue;

      const sprite = new Sprite(texture);
      sprite.anchor.set(piece.flipX ? 1 : 0, 1);
      sprite.scale.set(
        piece.flipX ? -PROP_SCALE : PROP_SCALE,
        PROP_SCALE
      );
      sprite.position.set(piece.x * PROP_SCALE, piece.y * PROP_SCALE);
      sprite.tint = this.currentTint;
      group.addChild(sprite);
    }

    this.propsLayer.addChild(group);
    this.activeScenarios.push({
      container: group,
      width: scenario.widthPx * PROP_SCALE,
    });
  }

  setTint(r: number, g: number, b: number) {
    // Slightly dim props (~78% brightness) so foreground hero & zombies pop cleanly
    const dim = 0.78;
    const tint =
      (Math.round(r * dim) << 16) |
      (Math.round(g * dim) << 8) |
      Math.round(b * dim);

    this.currentTint = tint;

    for (const scenario of this.activeScenarios) {
      for (const child of scenario.container.children) {
        if (child instanceof Sprite) {
          child.tint = tint;
        }
      }
    }
  }

  update(scrollDeltaX: number) {
    let rightmostEdge = -Infinity;

    for (let i = this.activeScenarios.length - 1; i >= 0; i--) {
      const item = this.activeScenarios[i];
      item.container.x -= scrollDeltaX;

      const rightEdge = item.container.x + item.width;
      if (rightEdge < -40) {
        this.propsLayer.removeChild(item.container);
        item.container.destroy({ children: true });
        this.activeScenarios.splice(i, 1);
        continue;
      }

      if (rightEdge > rightmostEdge) {
        rightmostEdge = rightEdge;
      }
    }

    // Spawn the next vignette offscreen right with natural street spacing
    if (rightmostEdge < GAME_CONSTANTS.width) {
      const gap = 360 + Math.random() * 440;
      const startX = Math.max(GAME_CONSTANTS.width + 40, rightmostEdge + gap);
      this.spawnScenarioAt(startX);
    }
  }
}
