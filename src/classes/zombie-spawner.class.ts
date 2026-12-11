import { Bounds, Container } from "pixi.js";
import { Zombie } from "./zombie.class";
import {
  GAME_CONSTANTS,
  ZOMBIE_CONSTANTS,
  ZOMBIE_VARIANT_CONFIGS,
} from "../constants";
import { ZombieType, ZombieVariant } from "../types";
import { ViewportMetrics } from "../functions";

type WaveType = "single_wild" | "single_woman" | "single_man" | "pair";

const ALL_WAVE_TYPES: WaveType[] = [
  "single_wild",
  "single_woman",
  "single_man",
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

  startRun(baseSpeed: number, initialSpeed: number) {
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
    this.applyMoveAnimSpeed(this._leadZombie, baseSpeed, initialSpeed);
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
    initialSpeed: number,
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

    this.spawnNextWave(baseSpeed, initialSpeed);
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

  syncAnimationSpeeds(baseSpeed: number, initialSpeed: number) {
    for (const zombie of this.pool) {
      if (zombie.active) {
        this.applyMoveAnimSpeed(zombie, baseSpeed, initialSpeed);
      }
    }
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

  getActiveOthers(activeActor: Zombie): Zombie[] {
    return this.pool.filter((z) => z.active && z !== activeActor);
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
    speedMultiplier: number,
    baseSpeed: number,
    initialSpeed: number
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
    this.applyMoveAnimSpeed(zombie, baseSpeed, initialSpeed);
    return zombie;
  }

  private applyMoveAnimSpeed(
    zombie: Zombie,
    _baseSpeed: number,
    _initialSpeed: number
  ) {
    // Keep standard constant 1.0x animation speed so low-frame cycles never look frantic
    zombie.setAnimationSpeedMultiplier(zombie.moveAnimation, 1);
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

  private spawnNextWave(baseSpeed: number, initialSpeed: number) {
    const wave = this.pickNextWave();

    switch (wave) {
      case "single_wild":
        this.activateZombie(
          ZombieVariant.WILD,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.WILD].defaultSpeedMultiplier,
          baseSpeed,
          initialSpeed
        );
        break;

      case "single_woman":
        this.activateZombie(
          ZombieVariant.WOMAN,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.WOMAN].defaultSpeedMultiplier,
          baseSpeed,
          initialSpeed
        );
        break;

      case "single_man":
        this.activateZombie(
          ZombieVariant.MAN,
          this.spawnX,
          ZOMBIE_VARIANT_CONFIGS[ZombieVariant.MAN].defaultSpeedMultiplier,
          baseSpeed,
          initialSpeed
        );
        break;

      case "pair": {
        const pairGap = 115 + Math.random() * 25;
        // Randomly spawn either a walking WILD pair or a running WOMAN pair
        const useWalkers = Math.random() < 0.5;
        const variant = useWalkers ? ZombieVariant.WILD : ZombieVariant.WOMAN;
        const speedMult = useWalkers ? 0.82 : 0.94;

        this.activateZombie(
          variant,
          this.spawnX,
          speedMult,
          baseSpeed,
          initialSpeed
        );
        this.activateZombie(
          variant,
          this.spawnX + pairGap,
          speedMult,
          baseSpeed,
          initialSpeed
        );
        break;
      }
    }
  }
}
