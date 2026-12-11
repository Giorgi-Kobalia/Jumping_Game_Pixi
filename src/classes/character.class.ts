import { AnimatedSprite, Assets, Container, Graphics } from "pixi.js";
import { PositionType, SizeType } from "../types";

export type AnimationPropsType = {
  animationSpeed: number;
  loop: boolean;
  gotoAndPlay: number;
};

export type HitBoxConfigType = {
  width: number;
  height: number;
  offsetX: number;
  offsetY?: number;
};

export type CharacterConfig<T extends string> = {
  defaultPosition: PositionType;
  defaultSize: SizeType;
  hitBox: HitBoxConfigType;
  animations: Record<T, AnimationPropsType>;
  initialAnimation: T;
  mirrored?: boolean;
  assetKeyResolver?: (type: T) => string;
};

export class Character<T extends string> {
  public container = new Container();
  public visualContainer = new Container();
  public hitBoxContainer = new Container();
  public sprite?: AnimatedSprite;
  private sprites: Partial<Record<T, AnimatedSprite>> = {};
  private hitBoxGraphic?: Graphics;
  private debugHitBox = false;
  private wasPlayingBeforePause = false;

  constructor(private config: CharacterConfig<T>) {}

  init() {
    this.draw();
  }

  draw() {
    const feetOffset = this.config.defaultSize.height / 2;
    this.visualContainer.pivot.set(0, feetOffset);
    this.visualContainer.position.set(0, feetOffset);
    this.container.addChild(this.visualContainer);

    for (const type of Object.keys(this.config.animations) as T[]) {
      const assetKey = this.config.assetKeyResolver
        ? this.config.assetKeyResolver(type)
        : type;
      const texture = Assets.get(assetKey);
      const firstFrameTex = Object.values(texture.textures ?? {})[0] as
        | { source?: { scaleMode?: string } }
        | undefined;
      if (firstFrameTex?.source) {
        firstFrameTex.source.scaleMode = "nearest";
      }
      const sprite = AnimatedSprite.fromFrames(texture.data.animations["frames"]);

      sprite.setSize(this.config.defaultSize.width, this.config.defaultSize.height);

      const { animationSpeed, loop } = this.config.animations[type];
      sprite.animationSpeed = animationSpeed;
      sprite.loop = loop;

      if (this.config.mirrored) {
        sprite.scale.x = -Math.abs(sprite.scale.x);
      }

      sprite.visible = false;
      this.visualContainer.addChild(sprite);
      this.sprites[type] = sprite;
    }

    this.setAnimation(this.config.initialAnimation);
    this.setPosition(this.config.defaultPosition);
    this.setHitBox();
  }

  setHitBox() {
    if (!this.sprite) return;

    const { offsetX, offsetY = 0 } = this.config.hitBox;
    this.hitBoxGraphic = new Graphics();
    this.renderHitBox();

    this.hitBoxContainer.position.set(offsetX, offsetY);
    this.hitBoxContainer.addChild(this.hitBoxGraphic);
    this.container.addChild(this.hitBoxContainer);
  }

  setDebugHitBox(visible: boolean) {
    this.debugHitBox = visible;
    this.renderHitBox();
  }

  private renderHitBox() {
    if (!this.hitBoxGraphic) return;

    const { width, height } = this.config.hitBox;
    this.hitBoxGraphic.clear();

    if (this.debugHitBox) {
      this.hitBoxGraphic
        .rect(0, 0, width, height)
        .fill({ color: 0xff0000, alpha: 0.25 })
        .stroke({ color: 0xff0000, width: 2 });
    } else {
      this.hitBoxGraphic.rect(0, 0, width, height).fill("transparent");
    }
  }

  setAnimation(type: T) {
    const next = this.sprites[type];
    if (!next) return;

    next.loop = this.config.animations[type].loop;

    if (this.sprite === next) {
      this.sprite.gotoAndPlay(this.config.animations[type].gotoAndPlay);
      return;
    }

    if (this.sprite) {
      this.sprite.stop();
      this.sprite.visible = false;
    }

    this.sprite = next;
    this.sprite.visible = true;
    this.sprite.gotoAndPlay(this.config.animations[type].gotoAndPlay);
  }

  pauseAnimation() {
    if (!this.sprite) return;
    if (this.sprite.playing) {
      this.wasPlayingBeforePause = true;
      this.sprite.stop();
    }
  }

  resumeAnimation() {
    if (!this.sprite) return;
    if (this.wasPlayingBeforePause) {
      this.sprite.play();
      this.wasPlayingBeforePause = false;
    }
  }

  setSize(size: SizeType) {
    if (!this.sprite) return;
    this.sprite.setSize(size.width, size.height);
  }

  setMirrored(mirrored: boolean) {
    for (const sprite of Object.values(this.sprites) as (
      | AnimatedSprite
      | undefined
    )[]) {
      if (!sprite) continue;
      sprite.scale.x = mirrored
        ? -Math.abs(sprite.scale.x)
        : Math.abs(sprite.scale.x);
    }
  }

  setAnimationSpeedMultiplier(type: T, multiplier: number) {
    const targetSprite = this.sprites[type];
    if (!targetSprite) return;
    targetSprite.animationSpeed =
      this.config.animations[type].animationSpeed * multiplier;
  }

  setVisualTransform(scaleX: number, scaleY: number, rotation = 0) {
    this.visualContainer.scale.set(scaleX, scaleY);
    this.visualContainer.rotation = rotation;
  }

  setPosition(position: PositionType) {
    this.container.position.set(position.x, position.y);
  }
}
