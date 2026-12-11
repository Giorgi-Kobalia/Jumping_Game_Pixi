import { Assets, Container, Rectangle, Sprite, Texture } from "pixi.js";
import { BG_ADDITIONAL_CONSTANTS, BG_CONSTANTS, GAME_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";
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
    const t = (y - yStart) / height;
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

  ctx.fillStyle = "#151D28";
  ctx.fillRect(0, 0, canvas.width, 10);
  fillDitheredBand(ctx, canvas.width, 10, 32, "#151D28", "#202E37");
  fillDitheredBand(ctx, canvas.width, 32, 58, "#202E37", "#394A50");
  fillDitheredBand(ctx, canvas.width, 58, 84, "#394A50", "#577277");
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

  ctx.fillStyle = "#819796";
  ctx.fillRect(0, 0, canvas.width, 1);
  ctx.fillStyle = "#577277";
  ctx.fillRect(0, 1, canvas.width, 2);
  ctx.fillStyle = "#4D666B";
  ctx.fillRect(0, 3, canvas.width, 1);
  ctx.fillStyle = "#2F3D49";
  ctx.fillRect(0, 4, canvas.width, 2);

  ctx.fillStyle = "#202E37";
  for (let x = 16; x < canvas.width; x += 32) {
    ctx.fillRect(x, 1, 1, 3);
  }
  ctx.fillStyle = "#A8B5B2";
  for (let x = 17; x < canvas.width; x += 32) {
    ctx.fillRect(x, 1, 1, 1);
  }

  fillDitheredBand(ctx, canvas.width, 6, 24, "#2F3D49", "#202E37");
  fillDitheredBand(ctx, canvas.width, 24, 58, "#202E37", "#151D28");
  ctx.fillStyle = "#151D28";
  ctx.fillRect(0, 58, canvas.width, canvas.height - 58);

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

  ctx.fillStyle = "rgba(129, 151, 150, 0.16)";
  ctx.fillRect(22, 14, 14, 1);
  ctx.fillRect(78, 20, 18, 1);
  ctx.fillRect(46, 32, 12, 1);

  const texture = Texture.from(canvas);
  texture.source.scaleMode = "linear";
  return texture;
}

/**
 * Standard batched Sprite scrolling strip (replaces Pixi TilingSprite).
 * Uses high-precision vertex translation and batches with the default Sprite shader —
 * eliminating Android WebGL TilingSpritePipe shader switches and mediump UV jitter.
 */
type ScrollingStrip = {
  container: Container;
  texture: Texture;
  sprites: Sprite[];
  tileW: number;
  tileH: number;
  scaleX: number;
  scaleY: number;
  baseY: number;
  offsetX: number;
  startX: number;
  dim: number;
};

function createScrollingStrip(
  texture: Texture,
  scaleX: number,
  scaleY: number,
  baseY: number,
  dim = 1
): ScrollingStrip {
  const container = new Container();
  container.eventMode = "none";
  container.y = baseY;

  const tileW = texture.width * scaleX;
  const tileH = texture.height * scaleY;

  const strip: ScrollingStrip = {
    container,
    texture,
    sprites: [],
    tileW,
    tileH,
    scaleX,
    scaleY,
    baseY,
    offsetX: 0,
    startX: 0,
    dim,
  };

  ensureStripTiles(strip, GAME_CONSTANTS.width + GAME_CONSTANTS.bleed * 2);
  return strip;
}

function ensureStripTiles(strip: ScrollingStrip, requiredWidth: number) {
  const needed = Math.max(2, Math.ceil(requiredWidth / strip.tileW) + 1);
  while (strip.sprites.length < needed) {
    const idx = strip.sprites.length;
    const s = new Sprite(strip.texture);
    s.scale.set(strip.scaleX, strip.scaleY);
    // Slight 0.5px overlap prevents any hairline seam between adjacent tiles at fractional scales
    s.x = idx * strip.tileW;
    s.width = strip.tileW + 0.5;
    strip.container.addChild(s);
    strip.sprites.push(s);
  }
}

function setStripScroll(strip: ScrollingStrip, nextOffsetX: number) {
  let wrapped = nextOffsetX;
  if (strip.tileW > 0) {
    wrapped = wrapped % strip.tileW;
    if (wrapped > 0) wrapped -= strip.tileW;
  }
  strip.offsetX = wrapped;
  strip.container.x = strip.startX + wrapped;
}

function setStripTint(strip: ScrollingStrip, tint: number) {
  for (let i = 0; i < strip.sprites.length; i++) {
    strip.sprites[i].tint = tint;
  }
}

export class Bg {
  public container = new Container();
  public skyEffectsContainer = new Container();
  public bodyContainer = new Container();
  public zombieSpeechContainer = new Container();
  public homelessSpeechContainer = new Container();
  public whatSpeechContainer = new Container();
  public props = new BgPropsManager();

  private bgStrips: ScrollingStrip[] = [];
  private skyExtension?: Sprite;
  private upperStars?: ScrollingStrip;
  private roadExtension?: ScrollingStrip;

  private currentTint = { r: 255, g: 255, b: 255 };
  private targetTint = { r: 255, g: 255, b: 255 };

  init() {
    this.skyExtension = new Sprite(createSkyGradientTexture());
    this.container.addChild(this.skyExtension);

    this.upperStars = createScrollingStrip(
      createUpperStarsTexture(),
      PIXEL_ART_SCALE,
      PIXEL_ART_SCALE,
      0
    );
    this.container.addChild(this.upperStars.container);

    BG_CONSTANTS.forEach((element, idx) => {
      const baseTex: Texture = Assets.get(element.img);
      baseTex.source.scaleMode = "linear";

      // Crop texture vertically to its non-transparent row band to cut mobile GPU overdraw
      const cropH = Math.max(1, element.maxY - element.minY);
      const croppedTex = new Texture({
        source: baseTex.source,
        frame: new Rectangle(0, element.minY, baseTex.width, cropH),
      });

      const baseY = element.minY * PIXEL_ART_SCALE;
      const strip = createScrollingStrip(
        croppedTex,
        PIXEL_ART_SCALE,
        PIXEL_ART_SCALE,
        baseY,
        element.dim ?? 1
      );

      this.container.addChild(strip.container);
      this.bgStrips.push(strip);

      // Place sky lightning layer behind buildings (after clouds2, before farBuildings)
      if (idx === 4) {
        this.skyEffectsContainer.eventMode = "none";
        this.container.addChild(this.skyEffectsContainer);
      }
    });

    // Frame the full moon nicely in the upper-right sky of the viewport
    if (this.bgStrips[2]) {
      setStripScroll(this.bgStrips[2], -480);
    }

    this.roadExtension = createScrollingStrip(
      createRoadExtensionTexture(),
      PIXEL_ART_SCALE,
      PIXEL_ART_SCALE,
      GAME_CONSTANTS.height - 2
    );
    this.container.addChild(this.roadExtension.container);

    this.props.init();
    this.container.addChild(this.props.container);
    this.drawAdditionalElements();
    this.applyTint();
  }

  resize(viewport: ViewportMetrics) {
    const bleed = GAME_CONSTANTS.bleed;
    const fullWidth = viewport.width + bleed * 2;
    const startX = -bleed;

    // Sky extension above y=0
    const skyHeight = Math.max(0, viewport.topExtra + bleed + 6);
    if (this.skyExtension) {
      this.skyExtension.visible = skyHeight > 0;
      this.skyExtension.position.set(startX, viewport.topY - bleed);
      this.skyExtension.width = fullWidth;
      this.skyExtension.height = skyHeight;
    }

    if (this.upperStars) {
      this.upperStars.container.visible = viewport.topExtra > 2;
      this.upperStars.startX = startX;
      this.upperStars.container.y = viewport.topY - bleed;
      ensureStripTiles(this.upperStars, fullWidth);
      setStripScroll(this.upperStars, this.upperStars.offsetX);
    }

    // Core 9 parallax layers
    for (let i = 0; i < this.bgStrips.length; i++) {
      const strip = this.bgStrips[i];
      strip.startX = startX;
      ensureStripTiles(strip, fullWidth);
      setStripScroll(strip, strip.offsetX);

      if (i === 2) {
        strip.container.y = strip.baseY - Math.min(viewport.topExtra * 0.45, 70);
      } else if (i === 3) {
        strip.container.y = strip.baseY - Math.min(viewport.topExtra * 0.25, 40);
      } else if (i === 4) {
        strip.container.y = strip.baseY - Math.min(viewport.topExtra * 0.15, 24);
      } else {
        strip.container.y = strip.baseY;
      }
    }

    // Seamless scrolling curb + dark slate pavement below y=566
    if (this.roadExtension) {
      const roadHeight = Math.max(0, viewport.bottomExtra + bleed + 6);
      this.roadExtension.container.visible = roadHeight > 0;
      this.roadExtension.startX = startX;
      this.roadExtension.container.y = GAME_CONSTANTS.height - 2;
      this.roadExtension.container.scale.y =
        roadHeight > this.roadExtension.tileH
          ? roadHeight / this.roadExtension.tileH
          : 1;
      ensureStripTiles(this.roadExtension, fullWidth);
      setStripScroll(this.roadExtension, this.roadExtension.offsetX);
    }

    this.applyTint();
    this.props.resize(viewport);
  }

  scroll(zombieSpeed: number, dt: number) {
    for (let i = 0; i < this.bgStrips.length; i++) {
      const strip = this.bgStrips[i];
      setStripScroll(strip, strip.offsetX - zombieSpeed * BG_CONSTANTS[i].speed * dt);
    }

    if (this.upperStars && this.upperStars.container.visible) {
      setStripScroll(
        this.upperStars,
        this.upperStars.offsetX - zombieSpeed * BG_CONSTANTS[1].speed * dt
      );
    }

    const groundSpeed = BG_CONSTANTS[0].speed;
    const groundDelta = zombieSpeed * groundSpeed * dt;
    if (this.roadExtension && this.roadExtension.container.visible) {
      setStripScroll(
        this.roadExtension,
        this.roadExtension.offsetX - groundDelta
      );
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
      setStripTint(this.upperStars, tint);
    }
    if (this.roadExtension) {
      setStripTint(this.roadExtension, tint);
    }

    for (let i = 0; i < this.bgStrips.length; i++) {
      const dim = this.bgStrips[i].dim;
      const layerTint =
        (Math.round(this.currentTint.r * dim) << 16) |
        (Math.round(this.currentTint.g * dim) << 8) |
        Math.round(this.currentTint.b * dim);
      setStripTint(this.bgStrips[i], layerTint);
    }

    this.props.setTint(
      this.currentTint.r,
      this.currentTint.g,
      this.currentTint.b
    );
  }
}
