import { Assets, Container, Sprite, TilingSprite } from "pixi.js";
import { BG_ADDITIONAL_CONSTANTS, BG_CONSTANTS, GAME_CONSTANTS } from "../constants";
import { createTillingSprite } from "../functions";
import { BgPropsManager } from "./bg-props.class";

const ATMOSPHERE_PALETTES = [
  { r: 255, g: 255, b: 255 }, // Classic midnight
  { r: 215, g: 195, b: 255 }, // Mystic purple night
  { r: 255, g: 180, b: 180 }, // Blood moon dusk
  { r: 185, g: 240, b: 215 }, // Eerie toxic fog
];

export class Bg {
  public container = new Container();
  public bodyContainer = new Container();
  public zombieSpeechContainer = new Container();
  public homelessSpeechContainer = new Container();
  public props = new BgPropsManager();
  public bgElements: TilingSprite[] = [];

  private currentTint = { r: 255, g: 255, b: 255 };
  private targetTint = { r: 255, g: 255, b: 255 };

  init() {
    BG_CONSTANTS.forEach((element) => {
      const spriteContainer = createTillingSprite(
        element.img,
        0,
        0,
        GAME_CONSTANTS.width,
        GAME_CONSTANTS.height
      );

      this.container.addChild(spriteContainer);
      this.bgElements.push(spriteContainer);
    });

    this.props.init();
    this.container.addChild(this.props.container);
    this.drawAdditionalElements();
    this.applyTint();
  }

  drawAdditionalElements() {
    const { deadWoman, zombieSpeech, homelessSpeech } = BG_ADDITIONAL_CONSTANTS;

    const deadWomanSprite = new Sprite(Assets.get("dead_women"));
    deadWomanSprite.width = deadWoman.width;
    deadWomanSprite.height = deadWoman.height;
    this.bodyContainer.addChild(deadWomanSprite);
    this.bodyContainer.position.set(deadWoman.x, deadWoman.y);
    this.container.addChild(this.bodyContainer);

    const zombieSpeechSprite = new Sprite(Assets.get("zombieSpeech"));
    zombieSpeechSprite.width = zombieSpeech.width;
    zombieSpeechSprite.height = zombieSpeech.height;
    this.zombieSpeechContainer.addChild(zombieSpeechSprite);
    this.zombieSpeechContainer.position.set(zombieSpeech.x, zombieSpeech.y);
    this.zombieSpeechContainer.alpha = 0;
    this.container.addChild(this.zombieSpeechContainer);

    const homelessSpeechSprite = new Sprite(Assets.get("homelessSpeech"));
    homelessSpeechSprite.width = homelessSpeech.width;
    homelessSpeechSprite.height = homelessSpeech.height;
    this.homelessSpeechContainer.addChild(homelessSpeechSprite);
    this.homelessSpeechContainer.position.set(homelessSpeech.x, homelessSpeech.y);
    this.homelessSpeechContainer.alpha = 0;
    this.container.addChild(this.homelessSpeechContainer);
  }

  setAtmosphereStage(stage: number, instant = false) {
    const palette =
      ATMOSPHERE_PALETTES[
        ((stage % ATMOSPHERE_PALETTES.length) + ATMOSPHERE_PALETTES.length) %
          ATMOSPHERE_PALETTES.length
      ];
    this.targetTint = { ...palette };

    if (instant) {
      this.currentTint = { ...palette };
      this.applyTint();
    }
  }

  updateAtmosphere(dt: number) {
    const lerp = Math.min(1, 0.03 * dt);
    const dr = this.targetTint.r - this.currentTint.r;
    const dg = this.targetTint.g - this.currentTint.g;
    const db = this.targetTint.b - this.currentTint.b;

    if (Math.abs(dr) < 0.5 && Math.abs(dg) < 0.5 && Math.abs(db) < 0.5) {
      return;
    }

    this.currentTint.r += dr * lerp;
    this.currentTint.g += dg * lerp;
    this.currentTint.b += db * lerp;
    this.applyTint();
  }

  private applyTint() {
    const tint =
      (Math.round(this.currentTint.r) << 16) |
      (Math.round(this.currentTint.g) << 8) |
      Math.round(this.currentTint.b);

    for (let i = 0; i < this.bgElements.length; i++) {
      this.bgElements[i].tint = tint;
    }

    this.props.setTint(
      this.currentTint.r,
      this.currentTint.g,
      this.currentTint.b
    );
  }
}
