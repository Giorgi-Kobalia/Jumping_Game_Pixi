import { Assets, Container, Sprite, Texture, TilingSprite } from "pixi.js";
import { BG_ADDITIONAL_CONSTANTS, BG_CONSTANTS, GAME_CONSTANTS } from "../constants";
import { createTillingSprite, ViewportMetrics } from "../functions";
import { BgPropsManager } from "./bg-props.class";

// Native cool storm-night progression matching the original slate-blue city art
const ATMOSPHERE_PALETTES = [
  { r: 255, g: 255, b: 255 }, // Light drizzle night (original palette)
  { r: 230, g: 238, b: 250 }, // Overcast rain
  { r: 198, g: 212, b: 234 }, // Heavy storm slate
  { r: 174, g: 190, b: 220 }, // Deep thunderstorm tempest
];

const PIXEL_ART_SCALE = GAME_CONSTANTS.height / 256;

// Classic 4x4 Bayer ordered dithering matrix (matches layer_1_ground.png aesthetic)
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function fillDitheredBand(
  ctx: CanvasRenderingContext2D,
  width: number,
  yStart: number,
  yEnd: number,
  topColor: string,
  bottomColor: string
) {
  const height = Math.max(1, yEnd - yStart);
  for (let y = yStart; y < yEnd; y++) {
    const t = (y - yStart) / height; // 0 at top -> 1 at bottom
    for (let x = 0; x < width; x++) {
      const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
      ctx.fillStyle = t > threshold ? bottomColor : topColor;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function createSkyGradientTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  // Native palette tones sampled directly from layer_1_ground & layer_8_fg_buildings:
  // #151D28 (midnight navy) -> #202E37 -> #394A50 -> #577277 (exact top of layer_1_ground)
  ctx.fillStyle = "#151D28";
  ctx.fillRect(0, 0, canvas.width, 10);
  fillDitheredBand(ctx, canvas.width, 10, 32, "#151D28", "#202E37");
  fillDitheredBand(ctx, canvas.width, 32, 58, "#202E37", "#394A50");
  fillDitheredBand(ctx, canvas.width, 58, 84, "#394A50", "#577277");

  // Exact #577277 band at bottom to join seamlessly with layer_1_ground.png
  ctx.fillStyle = "#577277";
  ctx.fillRect(0, 84, canvas.width, 12);

  const texture = Texture.from(canvas);
  texture.source.scaleMode = "linear";
  return texture;
}

function createUpperStarsTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  // Deterministic crisp pixel-art starfield matching layer_2_stars.png
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 36; i++) {
    const x = Math.floor(rand() * (canvas.width - 4)) + 2;
    const y = Math.floor(rand() * (canvas.height - 10)) + 2;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright ? "rgba(232, 242, 244, 0.85)" : "rgba(168, 181, 178, 0.55)";
    ctx.fillRect(x, y, 1, 1);

    if (rand() > 0.74) {
      ctx.fillStyle = "rgba(168, 181, 178, 0.4)";
      ctx.fillRect(x - 1, y, 1, 1);
      ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y - 1, 1, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    }
  }

  const texture = Texture.from(canvas);
  texture.source.scaleMode = "linear";
  return texture;
}

function createRoadExtensionTexture(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  // Native sidewalk & building shadow palette:
  // #819796 / #577277 (sidewalk) -> #4D666B (curb) -> #2F3D49 -> #202E37 -> #151D28
  ctx.fillStyle = "#819796";
  ctx.fillRect(0, 0, canvas.width, 1);
  ctx.fillStyle = "#577277";
  ctx.fillRect(0, 1, canvas.width, 2);
  ctx.fillStyle = "#4D666B";
  ctx.fillRect(0, 3, canvas.width, 1);
  ctx.fillStyle = "#2F3D49";
  ctx.fillRect(0, 4, canvas.width, 2);

  // Subtle concrete curb joints matching wall panel rhythm
  ctx.fillStyle = "#202E37";
  for (let x = 16; x < canvas.width; x += 32) {
    ctx.fillRect(x, 1, 1, 3);
  }
  ctx.fillStyle = "#A8B5B2";
  for (let x = 17; x < canvas.width; x += 32) {
    ctx.fillRect(x, 1, 1, 1);
  }

  // Pixel-art dithered dark slate-blue night pavement below curb
  fillDitheredBand(ctx, canvas.width, 6, 24, "#2F3D49", "#202E37");
  fillDitheredBand(ctx, canvas.width, 24, 58, "#202E37", "#151D28");
  ctx.fillStyle = "#151D28";
  ctx.fillRect(0, 58, canvas.width, canvas.height - 58);

  // Deterministic subtle pavement grain & wet rain reflection glints
  let seed = 9173;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 95; i++) {
    const x = Math.floor(rand() * canvas.width);
    const y = 7 + Math.floor(rand() * (canvas.height - 10));
    const w = rand() > 0.78 ? 2 : 1;
    ctx.fillStyle = rand() > 0.5 ? "#394A50" : "#090A14";
    ctx.fillRect(x, y, w, 1);
  }

  // Subtle wet street shimmer streaks
  ctx.fillStyle = "rgba(129, 151, 150, 0.16)";
  ctx.fillRect(22, 14, 14, 1);
  ctx.fillRect(78, 20, 18, 1);
  ctx.fillRect(46, 32, 12, 1);

  const texture = Texture.from(canvas);
  texture.source.scaleMode = "linear";
  return texture;
}

export class Bg {
  public container = new Container();
  public skyEffectsContainer = new Container();
  public bodyContainer = new Container();
  public zombieSpeechContainer = new Container();
  public homelessSpeechContainer = new Container();
  public whatSpeechContainer = new Container();
  public props = new BgPropsManager();
  public bgElements: TilingSprite[] = [];

  private skyExtension?: TilingSprite;
  private upperStars?: TilingSprite;
  private roadExtension?: TilingSprite;
  private layerTopOffsets: number[] = [];
  private layerTileWidths: number[] = [];

  private currentTint = { r: 255, g: 255, b: 255 };
  private targetTint = { r: 255, g: 255, b: 255 };

  init() {
    this.skyExtension = new TilingSprite({
      texture: createSkyGradientTexture(),
      width: GAME_CONSTANTS.width,
      height: 120,
    });
    this.skyExtension.tileScale.set(PIXEL_ART_SCALE);
    this.container.addChild(this.skyExtension);

    this.upperStars = new TilingSprite({
      texture: createUpperStarsTexture(),
      width: GAME_CONSTANTS.width,
      height: 120,
    });
    this.upperStars.tileScale.set(PIXEL_ART_SCALE);
    this.container.addChild(this.upperStars);

    BG_CONSTANTS.forEach((element, idx) => {
      const spriteContainer = createTillingSprite(
        element.img,
        0,
        0,
        GAME_CONSTANTS.width,
        GAME_CONSTANTS.height
      );

      // Crop each TilingSprite vertically to its non-transparent band to cut mobile GPU overdraw
      const top = Math.floor(element.minY * PIXEL_ART_SCALE);
      const bottom = Math.min(
        GAME_CONSTANTS.height,
        Math.ceil(element.maxY * PIXEL_ART_SCALE)
      );
      spriteContainer.y = top;
      spriteContainer.height = Math.max(1, bottom - top);
      spriteContainer.tilePosition.y = -top;

      this.layerTopOffsets.push(top);
      this.layerTileWidths.push(
        spriteContainer.texture.width * spriteContainer.tileScale.x
      );

      this.container.addChild(spriteContainer);
      this.bgElements.push(spriteContainer);

      // Place sky lightning layer behind buildings (after clouds2, before farBuildings)
      if (idx === 4) {
        this.skyEffectsContainer.eventMode = "none";
        this.container.addChild(this.skyEffectsContainer);
      }
    });

    // Frame the full moon nicely in the upper-right sky of the viewport
    if (this.bgElements[2]) {
      this.bgElements[2].tilePosition.x = -480;
    }

    this.roadExtension = new TilingSprite({
      texture: createRoadExtensionTexture(),
      width: GAME_CONSTANTS.width,
      height: 120,
    });
    this.roadExtension.tileScale.set(PIXEL_ART_SCALE);
    this.container.addChild(this.roadExtension);

    this.props.init();
    this.container.addChild(this.props.container);
    this.drawAdditionalElements();
    this.applyTint();
  }

  resize(viewport: ViewportMetrics) {
    const bleed = GAME_CONSTANTS.bleed;
    const fullWidth = viewport.width + bleed * 2;
    const startX = -bleed;

    // Sky & upper starfield extension above y=0 (anchored at bottom so #577277 meets y=0 exactly)
    const skyHeight = Math.max(0, viewport.topExtra + bleed + 6);
    if (this.skyExtension) {
      this.skyExtension.visible = skyHeight > 0;
      this.skyExtension.position.set(startX, viewport.topY - bleed);
      this.skyExtension.width = fullWidth;
      this.skyExtension.height = skyHeight;
      const scaleY = Math.max(PIXEL_ART_SCALE, skyHeight / 96);
      this.skyExtension.tileScale.set(PIXEL_ART_SCALE, scaleY);
      this.skyExtension.tilePosition.y = skyHeight - 96 * scaleY;
    }

    if (this.upperStars) {
      this.upperStars.visible = viewport.topExtra > 2;
      this.upperStars.position.set(startX, viewport.topY - bleed);
      this.upperStars.width = fullWidth;
      this.upperStars.height = Math.max(1, viewport.topExtra + bleed + 4);
    }

    // Core 9 parallax layers expand horizontally across full viewport + shake bleed
    for (let i = 0; i < this.bgElements.length; i++) {
      const layer = this.bgElements[i];
      const baseTop = this.layerTopOffsets[i] ?? 0;
      layer.x = startX;
      layer.width = fullWidth;

      // Gently lift moon & clouds into expanded night sky on taller viewports
      if (i === 2) {
        layer.y = baseTop - Math.min(viewport.topExtra * 0.45, 70);
      } else if (i === 3) {
        layer.y = baseTop - Math.min(viewport.topExtra * 0.25, 40);
      } else if (i === 4) {
        layer.y = baseTop - Math.min(viewport.topExtra * 0.15, 24);
      } else {
        layer.y = baseTop;
      }
    }

    // Seamless scrolling curb + dark slate pavement below y=566
    if (this.roadExtension) {
      const roadHeight = Math.max(0, viewport.bottomExtra + bleed + 6);
      this.roadExtension.visible = roadHeight > 0;
      this.roadExtension.position.set(startX, GAME_CONSTANTS.height - 2);
      this.roadExtension.width = fullWidth;
      this.roadExtension.height = roadHeight;
    }

    this.props.resize(viewport);
  }

  scroll(zombieSpeed: number, dt: number) {
    // Wrap tilePosition.x modulo tileWidth every frame so mobile mediump WebGL UVs never lose precision
    for (let i = 0; i < this.bgElements.length; i++) {
      const layer = this.bgElements[i];
      const tileW = this.layerTileWidths[i];
      let nextX = layer.tilePosition.x - zombieSpeed * BG_CONSTANTS[i].speed * dt;
      if (tileW > 0 && nextX <= -tileW) {
        nextX %= tileW;
      }
      layer.tilePosition.x = nextX;
    }

    if (this.upperStars && this.upperStars.visible) {
      const tileW = this.upperStars.texture.width * this.upperStars.tileScale.x;
      let nextX =
        this.upperStars.tilePosition.x - zombieSpeed * BG_CONSTANTS[1].speed * dt;
      if (tileW > 0 && nextX <= -tileW) {
        nextX %= tileW;
      }
      this.upperStars.tilePosition.x = nextX;
    }

    const groundSpeed = BG_CONSTANTS[0].speed;
    const groundDelta = zombieSpeed * groundSpeed * dt;
    if (this.roadExtension && this.roadExtension.visible) {
      const tileW =
        this.roadExtension.texture.width * this.roadExtension.tileScale.x;
      let nextX = this.roadExtension.tilePosition.x - groundDelta;
      if (tileW > 0 && nextX <= -tileW) {
        nextX %= tileW;
      }
      this.roadExtension.tilePosition.x = nextX;
    }

    // Keep the woman's body on the sidewalk and scroll it naturally off-screen once the chase starts
    if (this.bodyContainer.visible) {
      this.bodyContainer.x -= groundDelta;
      if (this.bodyContainer.x < -180) {
        this.bodyContainer.visible = false;
      }
    }

    this.props.update(groundDelta);
  }

  drawAdditionalElements() {
    const { deadWoman, zombieSpeech, homelessSpeech } = BG_ADDITIONAL_CONSTANTS;

    const deadWomanTex = Assets.get("dead_women");
    deadWomanTex.source.scaleMode = "nearest";
    const deadWomanSprite = new Sprite(deadWomanTex);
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

    const homelessWhatSprite = new Sprite(Assets.get("homelessWhat"));
    homelessWhatSprite.width = homelessSpeech.width;
    homelessWhatSprite.height = homelessSpeech.height;
    this.whatSpeechContainer.addChild(homelessWhatSprite);
    this.whatSpeechContainer.position.set(homelessSpeech.x, homelessSpeech.y);
    this.whatSpeechContainer.alpha = 0;
    this.container.addChild(this.whatSpeechContainer);
  }

  setAtmosphereStage(stage: number, instant = false) {
    const clamped = Math.max(0, Math.min(ATMOSPHERE_PALETTES.length - 1, stage));
    const palette = ATMOSPHERE_PALETTES[clamped];
    this.targetTint = { ...palette };

    if (instant) {
      this.currentTint = { ...palette };
      this.applyTint();
    }
  }

  updateAtmosphere(dt: number) {
    const lerp = Math.min(1, 0.025 * dt);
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

    if (this.skyExtension) {
      this.skyExtension.tint = tint;
    }
    if (this.upperStars) {
      this.upperStars.tint = tint;
    }
    if (this.roadExtension) {
      this.roadExtension.tint = tint;
    }

    for (let i = 0; i < this.bgElements.length; i++) {
      const dim = BG_CONSTANTS[i].dim ?? 1;
      const layerTint =
        (Math.round(this.currentTint.r * dim) << 16) |
        (Math.round(this.currentTint.g * dim) << 8) |
        Math.round(this.currentTint.b * dim);
      this.bgElements[i].tint = layerTint;
    }

    this.props.setTint(
      this.currentTint.r,
      this.currentTint.g,
      this.currentTint.b
    );
  }
}
