import { ZombieType, ZombieVariant } from "../types";

export const ZOMBIE_CONSTANTS = {
  zombie: {
    width: 196,
    height: 196,
  },
  container: {
    x: 1300,
    y: 440,
  },
};

export type ZombieVariantConfig = {
  size: { width: number; height: number };
  yOffset: number;
  hitBox: { width: number; height: number; offsetX: number; offsetY?: number };
  defaultSpeedMultiplier: number;
  moveAnimation: ZombieType;
};

export const ZOMBIE_VARIANT_CONFIGS: Record<ZombieVariant, ZombieVariantConfig> =
  {
    [ZombieVariant.WILD]: {
      size: { width: 196, height: 196 },
      yOffset: 0,
      hitBox: { width: 30, height: 100, offsetX: -50 },
      defaultSpeedMultiplier: 0.78,
      moveAnimation: ZombieType.WALK,
    },
    [ZombieVariant.WOMAN]: {
      size: { width: 196, height: 196 },
      yOffset: 0,
      hitBox: { width: 28, height: 100, offsetX: -50 },
      defaultSpeedMultiplier: 0.88,
      moveAnimation: ZombieType.RUN,
    },
    [ZombieVariant.MAN]: {
      size: { width: 204, height: 204 },
      yOffset: -4,
      hitBox: { width: 34, height: 106, offsetX: -48 },
      defaultSpeedMultiplier: 1.02,
      moveAnimation: ZombieType.RUN,
    },
  };

export const ZOMBIE_ANIMATION = {
  [ZombieType.ATTACK]: {
    animationSpeed: 0.2,
    loop: false,
    gotoAndPlay: 0,
  },
  [ZombieType.EAT]: {
    animationSpeed: 0.2,
    loop: false,
    gotoAndPlay: 0,
  },
  [ZombieType.RUN]: {
    animationSpeed: 0.135,
    loop: true,
    gotoAndPlay: 0,
  },
  [ZombieType.IDLE]: {
    animationSpeed: 0.18,
    loop: true,
    gotoAndPlay: 0,
  },
  [ZombieType.WALK]: {
    animationSpeed: 0.16,
    loop: true,
    gotoAndPlay: 0,
  },
};
