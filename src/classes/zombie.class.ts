import { Character } from "./character.class";
import {
  ZOMBIE_ANIMATION,
  ZOMBIE_CONSTANTS,
  ZOMBIE_VARIANT_CONFIGS,
} from "../constants";
import { ZombieType, ZombieVariant } from "../types";

export class Zombie extends Character<ZombieType> {
  public readonly variant: ZombieVariant;
  public readonly groundY: number;
  public speedMultiplier: number;
  public active = false;

  constructor(variant: ZombieVariant = ZombieVariant.WILD) {
    const variantConfig = ZOMBIE_VARIANT_CONFIGS[variant];
    const groundY = ZOMBIE_CONSTANTS.container.y + variantConfig.yOffset;

    super({
      defaultPosition: {
        x: ZOMBIE_CONSTANTS.container.x,
        y: groundY,
      },
      defaultSize: variantConfig.size,
      hitBox: variantConfig.hitBox,
      animations: ZOMBIE_ANIMATION,
      initialAnimation: variantConfig.moveAnimation,
      mirrored: true,
      assetKeyResolver: (type) => type.replace(/^zombie_/, `${variant}_`),
    });

    this.variant = variant;
    this.groundY = groundY;
    this.speedMultiplier = variantConfig.defaultSpeedMultiplier;
  }

  get defaultSpeedMultiplier(): number {
    return ZOMBIE_VARIANT_CONFIGS[this.variant].defaultSpeedMultiplier;
  }

  get moveAnimation(): ZombieType {
    return ZOMBIE_VARIANT_CONFIGS[this.variant].moveAnimation;
  }

  deactivate() {
    this.active = false;
    this.container.visible = false;
    this.sprite?.stop();
    this.setMirrored(true);
    this.container.position.set(ZOMBIE_CONSTANTS.container.x, this.groundY);
  }
}
