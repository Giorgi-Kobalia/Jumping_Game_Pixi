import { Bounds, Container } from "pixi.js";
import { Zombie } from "./zombie.class";
import {
  GAME_CONSTANTS,
  ZOMBIE_CONSTANTS,
  ZOMBIE_VARIANT_CONFIGS,
} from "../constants";
import { ZombieType, ZombieVariant } from "../types";
import { ViewportMetrics } from "../functions";

type WaveType =
  | "single_wild"
  | "single_woman"
  | "single_man"
  | "single_urban_1"
  | "single_urban_2"
  | "single_urban_3"
  | "single_urban_4"
  | "pair";

const ALL_WAVE_TYPES: WaveType[] = [
  "single_wild",
  "single_woman",
  "single_man",
  "single_urban_1",
  "single_urban_2",
  "single_urban_3",
  "single_urban_4",
  "pair",
  "pair",
];

export class ZombieSpawner {
  public container = new Container();

  private pool: Zombie[] = [];
  private _leadZombie: Zombie;
  private debugHitBoxes = false;
  private spawnCooldownMs = 0;
  private waveBag: WaveType[] = [];
  private lastWave: WaveType | null = null;
  private spawnX = ZOMBIE_CONSTANTS.container.x;

  constructor() {
    this._leadZombie = new Zombie(ZombieVariant.WILD);
    this.pool = [
      this._leadZombie,
      new Zombie(ZombieVariant.WILD),
      new Zombie(ZombieVariant.WOMAN),
      new Zombie(ZombieVariant.WOMAN),
      new Zombie(ZombieVariant.MAN),
      new Zombie(ZombieVariant.URBAN_1),
      new Zombie(ZombieVariant.URBAN_1),
      new Zombie(ZombieVariant.URBAN_2),
      new Zombie(ZombieVariant.URBAN_2),
      new Zombie(ZombieVariant.URBAN_3),
      new Zombie(ZombieVariant.URBAN_3),
      new Zombie(ZombieVariant.URBAN_4),
      new Zombie(ZombieVariant.URBAN_4),
    ];
  }

  get leadZombie(): Zombie {
    return this._leadZombie;
  }

  init() {
    for (const zombie of this.pool) {
      zombie.init();
      this.container.addChild(zombie.container);
      if (zombie !== this._leadZombie) {
        zombie.deactivate();
      }
    }
  }

  resize(viewport: ViewportMetrics) {
    this.spawnX = Math.max(viewport.width, GAME_CONSTANTS.width) + 120;
    for (const zombie of this.pool) {
      if (!zombie.active && zombie.container.x > GAME_CONSTANTS.width - 10) {
        zombie.container.x = this.spawnX;
      }
    }
  }

  startRun() {
    for (const zombie of this.pool) {
      if (zombie !== this._leadZombie) {
        zombie.deactivate();
      }
    }

    this.waveBag = [];
    this.lastWave = "single_wild";
    this.spawnCooldownMs = 0;

    this._leadZombie.active = true;
    this._leadZombie.container.visible = true;
    this._leadZombie.speedMultiplier = this._leadZombie.defaultSpeedMultiplier;
    this._leadZombie.setAnimation(this._leadZombie.moveAnimation);
  }

  resetForGreeting(idleX: number) {
    for (const zombie of this.pool) {
      zombie.deactivate();
    }

    this.waveBag = [];
    this.lastWave = null;
    this.spawnCooldownMs = 0;

    this._leadZombie.container.visible = true;
    this._leadZombie.setMirrored(true);
    this._leadZombie.container.position.set(idleX, this._leadZombie.groundY);
    this._leadZombie.speedMultiplier = this._leadZombie.defaultSpeedMultiplier;
  }

  update(
    dt: number,
    deltaMS: number,
    baseSpeed: number,
    onZombiePassed: (zombie: Zombie) => void
  ) {
    let activeCount = 0;

    for (const zombie of this.pool) {
      if (!zombie.active) continue;

      zombie.container.x -= baseSpeed * zombie.speedMultiplier * dt;

      if (zombie.container.x + zombie.container.width < 0) {
        zombie.deactivate();
        onZombiePassed(zombie);
        continue;
      }

      activeCount++;
    }

    // Only spawn the next wave once the current wave has completely exited
    if (activeCount > 0) return;

    if (this.spawnCooldownMs > 0) {
      this.spawnCooldownMs = Math.max(0, this.spawnCooldownMs - deltaMS);
      if (this.spawnCooldownMs > 0) return;
    }

    this.spawnNextWave();
    this.spawnCooldownMs = 120 + Math.random() * 340;
  }

  checkCollision(targetBounds: Bounds): Zombie | null {
    for (const zombie of this.pool) {
      if (!zombie.active) continue;

      const zombieBounds = zombie.hitBoxContainer.getBounds();
      const overlaps =
        targetBounds.x + targetBounds.width > zombieBounds.x &&
        targetBounds.x < zombieBounds.x + zombieBounds.width &&
        targetBounds.y + targetBounds.height > zombieBounds.y &&
        targetBounds.y < zombieBounds.y + zombieBounds.height;

      if (overlaps) {
        return zombie;
      }
    }

    return null;
  }

  setAllIdleExcept(activeActor?: Zombie, targetX?: number) {
    for (const zombie of this.pool) {
      if (zombie === activeActor) continue;
      if (zombie.active) {
        if (targetX !== undefined) {
          // Turn toward the hero: zombies already to the left of hero face right (unmirrored)
          zombie.setMirrored(zombie.container.x >= targetX);
        }
        zombie.setAnimation(ZombieType.IDLE);
      }
    }
  }

  pauseAll() {
    for (const zombie of this.pool) {
      if (zombie.container.visible) {
        zombie.pauseAnimation();
      }
    }
  }

  resumeAll() {
    for (const zombie of this.pool) {
      if (zombie.container.visible) {
        zombie.resumeAnimation();
      }
    }
  }

  setDebugHitBoxes(visible: boolean) {
    this.debugHitBoxes = visible;
    for (const zombie of this.pool) {
      zombie.setDebugHitBox(visible);
    }
  }

  private acquire(variant: ZombieVariant): Zombie | null {
    return this.pool.find((z) => !z.active && z.variant === variant) ?? null;
  }

  private activateZombie(
    variant: ZombieVariant,
    x: number,
    speedMultiplier: number
  ): Zombie | null {
    const zombie = this.acquire(variant);
    if (!zombie) return null;

    zombie.active = true;
    zombie.speedMultiplier = speedMultiplier;
    zombie.setMirrored(true);
    zombie.container.position.set(x, zombie.groundY);
    zombie.container.visible = true;
    zombie.setDebugHitBox(this.debugHitBoxes);
    zombie.setAnimation(zombie.moveAnimation);
    return zombie;
  }

  private pickNextWave(): WaveType {
    if (this.waveBag.length === 0) {
      // Shuffled bag of all 4 wave types so each appears randomly and fairly
      this.waveBag = [...ALL_WAVE_TYPES];
      for (let i = this.waveBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.waveBag[i], this.waveBag[j]] = [this.waveBag[j], this.waveBag[i]];
      }
      // Avoid repeating the exact same wave across bag boundaries
      if (this.lastWave && this.waveBag[this.waveBag.length - 1] === this.lastWave) {
        const swapIdx = this.waveBag.length - 2;
        [this.waveBag[this.waveBag.length - 1], this.waveBag[swapIdx]] = [
          this.waveBag[swapIdx],
          this.waveBag[this.waveBag.length - 1],
        ];
      }
    }

    const next = this.waveBag.pop()!;
    this.lastWave = next;
    return next;
  }

  private spawnNextWave() {
    const wave = this.pickNextWave();

    switch (wave) {
      case "single_wild":
        this.activateZombie(
          ZombieVariant.WILD,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.WILD].defaultSpeedMultiplier
        );
        break;

      case "single_woman":
        this.activateZombie(
          ZombieVariant.WOMAN,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.WOMAN].defaultSpeedMultiplier
        );
        break;

      case "single_man":
        this.activateZombie(
          ZombieVariant.MAN,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.MAN].defaultSpeedMultiplier
        );
        break;

      case "single_urban_1":
      case "single_urban_2":
      case "single_urban_3":
      case "single_urban_4": {
        const variantMap: Record<string, ZombieVariant> = {
          single_urban_1: ZombieVariant.URBAN_1,
          single_urban_2: ZombieVariant.URBAN_2,
          single_urban_3: ZombieVariant.URBAN_3,
          single_urban_4: ZombieVariant.URBAN_4,
        };
        const variant = variantMap[wave];
        this.activateZombie(
          variant,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[variant].defaultSpeedMultiplier
        );
        break;
      }

      case "pair": {
        const pairGap = 115 + Math.random() * 25;
        const pairChoices: Array<{ variant: ZombieVariant; speed: number }> = [
          { variant: ZombieVariant.WILD, speed: 0.82 },
          { variant: ZombieVariant.WOMAN, speed: 0.88 },
          { variant: ZombieVariant.URBAN_1, speed: 0.88 },
          { variant: ZombieVariant.URBAN_2, speed: 0.92 },
          { variant: ZombieVariant.URBAN_3, speed: 0.86 },
          { variant: ZombieVariant.URBAN_4, speed: 0.9 },
        ];
        const pick =
          pairChoices[Math.floor(Math.random() * pairChoices.length)];

        this.activateZombie(pick.variant, this.spawnX, pick.speed);
        this.activateZombie(pick.variant, this.spawnX + pairGap, pick.speed);
        break;
      }
    }
  }
}
