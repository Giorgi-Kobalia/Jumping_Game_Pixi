import {
  Container,
  FederatedPointerEvent,
  Graphics,
  Rectangle,
  Ticker,
  Text,
  Assets,
  Sprite,
} from "pixi.js";
import {
  Homeless,
  Zombie,
  ZombieSpawner,
  Counter,
  GameOver,
  Bg,
  ScoreManager,
  JumpController,
  SfxManager,
  EffectsManager,
} from ".";
import { HOMELESS_CONSTANTS, GAME_CONSTANTS } from "../constants";
import { HomelessType, ZombieType, ZombieVariant, GameState } from "../types";
import { playAnimationAndWait, tickerDelay, ViewportMetrics } from "../functions";
import { sound } from "@pixi/sound";

export class Layout {
  public container = new Container();
  public worldContainer = new Container();

  public homeless = new Homeless();
  public zombieSpawner = new ZombieSpawner();
  public counter = new Counter();
  public gameOverPopUp = new GameOver();
  public bg = new Bg();
  public effects = new EffectsManager();
  public sfx = new SfxManager();
  public darkBg = new Graphics();
  public soundBtn?: Container;
  public fullscreenBtn?: Container;
  public showFullscreenButton = true;
  public onToggleFullscreen?: () => void;
  public onRequestFullscreen?: () => void;

  private viewport: ViewportMetrics = {
    width: GAME_CONSTANTS.width,
    height: GAME_CONSTANTS.height,
    topY: 0,
    bottomY: GAME_CONSTANTS.height,
    topExtra: 0,
    bottomExtra: 0,
    scale: 1,
  };

  private menuBgContainer?: Container;
  private menuBgSprite?: Sprite;
  private menuScrim?: Graphics;
  private startOverlay?: Container;
  private controlsBar?: Container;
  private startBtn?: Container;

  get zombie(): Zombie {
    return this.zombieSpawner.leadZombie;
  }

  private state: GameState = GameState.IDLE;
  private scoreManager = new ScoreManager();
  private isInitialized = false;
  private isPaused = false;
  private debugHitBoxes = false;
  private effectsTickerActive = false;
  private runElapsedSec = 0;
  private introClockMs = 0;

  private cameraZoom = 1;
  private cameraFocusX = 960;
  private cameraFocusY = 490;

  private heroScaleX = 1;
  private heroScaleY = 1;
  private heroRotation = 0;

  private readonly initialRainLevel = 0.12;
  private readonly introDropMs = 11800;

  public initialZombieSpeed = 8.5;
  public zombieSpeed = this.initialZombieSpeed;
  public soundOn = true;

  private readonly homelessRunInX = 220;
  private readonly zombieIdleX = 1090;
  private readonly collisionKnockback = 20;
  private readonly speedRamp = { every: 4, multiplier: 1.08, max: 17.5 };

  public jumpController = new JumpController(0.68, -14.1);

  public ticker: Ticker = new Ticker();

  private getDeltaTime(ticker: Ticker): number {
    return Math.min(Math.max(ticker.deltaTime, 0), 3);
  }

  init(sharedTicker?: Ticker) {
    // Share Pixi Application's ticker so update + WebGL render stay in 1 unified rAF loop
    if (sharedTicker) {
      this.ticker = sharedTicker;
    }

    this.bg.init();
    this.homeless.init();
    this.zombieSpawner.init();
    this.counter.init();
    this.effects.init(this.worldContainer, this.bg.skyEffectsContainer);
    this.effects.onLightningStrike = (intensity) => {
      if (this.state !== GameState.IDLE) {
        this.sfx.playThunder(intensity);
      }
    };
    this.effects.setRainIntensity(this.initialRainLevel, true);
    this.effects.setLightningEnabled(true);
    this.counter.updateCounter(0, this.scoreManager.highScore);

    this.worldContainer.addChild(
      this.bg.container,
      this.homeless.container,
      this.zombieSpawner.container,
      this.effects.container
    );

    this.container.addChild(
      this.worldContainer,
      this.effects.overlayContainer,
      this.counter.container
    );

    this.gameOverPopUp.onClose = () => {
      this.resetGame();
    };

    this.isInitialized = true;
    this.initFullscreenButton();
    this.firstStart();
    this.resize(this.viewport);

    if (!this.effectsTickerActive) {
      this.ticker.add(this.updateEffects);
      this.effectsTickerActive = true;
    }
    if (!this.isPaused) {
      this.ticker.start();
    } else {
      this.ticker.stop();
    }
  }

  resize(viewport: ViewportMetrics) {
    this.viewport = viewport;
    this.container.hitArea = new Rectangle(
      0,
      viewport.topY,
      viewport.width,
      viewport.height
    );

    if (!this.isInitialized) return;

    this.bg.resize(viewport);
    this.effects.resize(viewport);
    this.counter.resize(viewport);
    this.zombieSpawner.resize(viewport);
    this.gameOverPopUp.resize(viewport);

    if (this.darkBg.parent) {
      this.redrawDarkBg();
    }
    this.layoutStartMenu();
    if (this.cameraZoom > 1.001) {
      this.applyWorldCamera(this.cameraZoom, this.cameraFocusX, this.cameraFocusY);
    }
    this.soundBtn?.position.set(16, viewport.topY + 14);
    this.fullscreenBtn?.position.set(viewport.width - 60, viewport.topY + 14);
  }

  updateFullscreenIcon(isFullscreen: boolean) {
    if (!this.fullscreenBtn) return;
    const iconGraphic = this.fullscreenBtn.getChildByLabel("icon") as
      | Graphics
      | null;
    if (!iconGraphic) return;
    this.drawFullscreenGlyph(iconGraphic, isFullscreen);
  }

  private initFullscreenButton() {
    if (!this.showFullscreenButton || this.fullscreenBtn) return;

    const btn = new Container();
    btn.eventMode = "dynamic";
    btn.cursor = "pointer";

    const bg = new Graphics();
    bg.roundRect(0, 0, 44, 44, 4)
      .fill({ color: 0x0c1219, alpha: 0.78 })
      .stroke({ color: 0x4d666b, width: 1.8, alpha: 0.9 });

    const glyph = new Graphics();
    glyph.label = "icon";
    this.drawFullscreenGlyph(glyph, Boolean(document.fullscreenElement));

    btn.addChild(bg, glyph);
    btn.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
    });
    btn.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      this.onToggleFullscreen?.();
    });

    this.fullscreenBtn = btn;
    this.container.addChild(btn);
  }

  private drawFullscreenGlyph(g: Graphics, isFullscreen: boolean) {
    g.clear();
    const stroke = { color: 0xe6f1f1, width: 2.6, cap: "round" as const };

    if (!isFullscreen) {
      g.moveTo(11, 18).lineTo(11, 11).lineTo(18, 11).stroke(stroke);
      g.moveTo(26, 11).lineTo(33, 11).lineTo(33, 18).stroke(stroke);
      g.moveTo(11, 26).lineTo(11, 33).lineTo(18, 33).stroke(stroke);
      g.moveTo(26, 33).lineTo(33, 33).lineTo(33, 26).stroke(stroke);
    } else {
      g.moveTo(18, 11).lineTo(18, 18).lineTo(11, 18).stroke(stroke);
      g.moveTo(26, 11).lineTo(26, 18).lineTo(33, 18).stroke(stroke);
      g.moveTo(18, 33).lineTo(18, 26).lineTo(11, 26).stroke(stroke);
      g.moveTo(26, 33).lineTo(26, 26).lineTo(33, 26).stroke(stroke);
    }
  }

  private initSoundButton() {
    if (this.soundBtn) {
      this.updateSoundGlyph();
      return;
    }

    const btn = new Container();
    btn.eventMode = "dynamic";
    btn.cursor = "pointer";

    const bg = new Graphics();
    bg.roundRect(0, 0, 44, 44, 4)
      .fill({ color: 0x0c1219, alpha: 0.78 })
      .stroke({ color: 0x4d666b, width: 1.8, alpha: 0.9 });

    const glyph = new Graphics();
    glyph.label = "icon";
    btn.addChild(bg, glyph);

    btn.position.set(16, this.viewport.topY + 14);
    btn.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
    });
    btn.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      this.soundOn = !this.soundOn;
      this.updateSoundGlyph();
      if (this.soundOn) {
        sound.unmuteAll();
        this.sfx.setMuted(false);
        this.sfx.playClick();
      } else {
        sound.muteAll();
        this.sfx.setMuted(true);
      }
    });

    this.soundBtn = btn;
    this.updateSoundGlyph();
    this.container.addChild(btn);
  }

  private updateSoundGlyph() {
    if (!this.soundBtn) return;
    const g = this.soundBtn.getChildByLabel("icon") as Graphics | null;
    if (!g) return;

    g.clear();
    const color = this.soundOn ? 0xe6f1f1 : 0xd94234;
    // Speaker body
    g.moveTo(11, 18)
      .lineTo(17, 18)
      .lineTo(23, 12)
      .lineTo(23, 32)
      .lineTo(17, 26)
      .lineTo(11, 26)
      .closePath()
      .fill({ color });

    if (this.soundOn) {
      g.arc(24, 22, 5.5, -0.65, 0.65).stroke({
        color: 0xe6b85c,
        width: 2.2,
        cap: "round",
      });
      g.arc(24, 22, 9.5, -0.7, 0.7).stroke({
        color: 0xe6b85c,
        width: 2.2,
        cap: "round",
      });
    } else {
      g.moveTo(27, 17).lineTo(35, 27).stroke({
        color: 0xd94234,
        width: 2.6,
        cap: "round",
      });
      g.moveTo(35, 17).lineTo(27, 27).stroke({
        color: 0xd94234,
        width: 2.6,
        cap: "round",
      });
    }
  }

  toggleDebugHitBoxes() {
    if (!this.isInitialized) return;
    this.debugHitBoxes = !this.debugHitBoxes;
    this.homeless.setDebugHitBox(this.debugHitBoxes);
    this.zombieSpawner.setDebugHitBoxes(this.debugHitBoxes);
  }

  firstStart() {
    this.counter.container.visible = false;
    this.drawStartMenu();
  }

  private drawStartMenu() {
    // 1) Full-bleed Post-Soviet rainy courtyard menu artwork (placed below rain overlay)
    this.menuBgContainer = new Container();
    this.menuBgContainer.eventMode = "none";

    const menuTex = Assets.get("menuBg");
    this.menuBgSprite = new Sprite(menuTex);
    this.menuBgSprite.anchor.set(0.5);

    this.menuScrim = new Graphics();
    this.menuBgContainer.addChild(this.menuBgSprite, this.menuScrim);

    // Insert right before overlayContainer so live rain falls across the menu artwork
    const overlayIdx = this.container.getChildIndex(
      this.effects.overlayContainer
    );
    this.container.addChildAt(this.menuBgContainer, overlayIdx);

    // 2) Crisp industrial Post-Soviet title + START button overlay (above rain)
    this.startOverlay = new Container();

    const tag = new Text({
      text: "SECTOR 09  //  NIGHT OUTBREAK",
      style: {
        fontFamily: "Share Tech Mono",
        fontSize: 17,
        fill: "#e6b85c",
        letterSpacing: 4.5,
      },
    });
    tag.anchor.set(0.5);
    tag.position.set(0, -138);
    tag.resolution = 2;

    const title = new Text({
      text: "ZOMBIE SURVIVAL",
      style: {
        fontFamily: "Russo One",
        fontSize: 78,
        fill: "#edf3f3",
        letterSpacing: 4,
        stroke: { color: "#090a14", width: 7 },
      },
    });
    title.anchor.set(0.5);
    title.position.set(0, -82);
    title.resolution = 2;

    const divider = new Graphics();
    divider.rect(-210, -34, 420, 2.5).fill({ color: 0xd97a2b, alpha: 0.92 });
    divider.rect(-210, -38, 12, 2.5).fill({ color: 0xe6b85c });
    divider.rect(198, -38, 12, 2.5).fill({ color: 0xe6b85c });

    this.startOverlay.addChild(tag, title, divider);

    if (this.scoreManager.highScore > 0) {
      const bestPill = new Graphics();
      bestPill
        .roundRect(-118, -18, 236, 30, 3)
        .fill({ color: 0x0c1219, alpha: 0.78 })
        .stroke({ color: 0x4d666b, width: 1.4 });

      const bestText = new Text({
        text: `BEST RECORD : ${this.scoreManager.highScore}`,
        style: {
          fontFamily: "Share Tech Mono",
          fontSize: 16,
          fill: "#e6b85c",
          letterSpacing: 2,
        },
      });
      bestText.anchor.set(0.5);
      bestText.position.set(0, -3);
      bestText.resolution = 2;

      this.startOverlay.addChild(bestPill, bestText);
    }

    // Tactical industrial START button
    const btn = new Container();
    const btnW = 290;
    const btnH = 66;
    const btnBg = new Graphics();
    btnBg
      .roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 5)
      .fill({ color: 0x101822, alpha: 0.94 })
      .stroke({ color: 0xd97a2b, width: 2.5 });
    btnBg
      .rect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, 3)
      .fill({ color: 0xf2b14b, alpha: 0.48 });

    // Corner steel brackets on button
    const bStroke = { color: 0xe6b85c, width: 2 };
    btnBg
      .moveTo(-btnW / 2 + 8, -btnH / 2 + 16)
      .lineTo(-btnW / 2 + 8, -btnH / 2 + 8)
      .lineTo(-btnW / 2 + 18, -btnH / 2 + 8)
      .stroke(bStroke);
    btnBg
      .moveTo(btnW / 2 - 8, btnH / 2 - 16)
      .lineTo(btnW / 2 - 8, btnH / 2 - 8)
      .lineTo(btnW / 2 - 18, btnH / 2 - 8)
      .stroke(bStroke);

    const btnText = new Text({
      text: "START",
      style: {
        fontFamily: "Russo One",
        fontSize: 34,
        fill: "#f2f6f6",
        letterSpacing: 7,
      },
    });
    btnText.anchor.set(0.5);
    btnText.resolution = 2;

    btn.addChild(btnBg, btnText);
    btn.position.set(0, this.scoreManager.highScore > 0 ? 64 : 46);
    btn.eventMode = "dynamic";
    btn.cursor = "pointer";

    btn.on("pointerover", () => btn.scale.set(1.04));
    btn.on("pointerout", () => btn.scale.set(1));
    btn.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      btn.scale.set(0.97);
    });
    btn.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      this.onRequestFullscreen?.();
      this.soundOn = true;
      this.sfx.setMuted(false);
      this.sfx.playClick();
      this.gameLogic();
    });

    this.startBtn = btn;
    this.startOverlay.addChild(btn);
    this.container.addChild(this.startOverlay);

    // Bottom compact industrial controls bar
    this.controlsBar = new Container();
    const barBg = new Graphics();
    barBg
      .roundRect(-330, -18, 660, 36, 4)
      .fill({ color: 0x090e14, alpha: 0.72 })
      .stroke({ color: 0x394a50, width: 1.2 });

    const hint = new Text({
      text: "TAP / SPACE : JUMP   |   2× : DOUBLE JUMP   |   SWIPE ↓ / S : SLAM",
      style: {
        fontFamily: "Share Tech Mono",
        fontSize: 15,
        fill: "#b8cccc",
        letterSpacing: 1.5,
      },
    });
    hint.anchor.set(0.5);
    hint.resolution = 2;

    this.controlsBar.addChild(barBg, hint);
    this.container.addChild(this.controlsBar);

    this.bringHudButtonsToFront();
    this.layoutStartMenu();
  }

  private layoutStartMenu() {
    const v = this.viewport;
    const bleed = GAME_CONSTANTS.bleed;

    if (this.menuBgSprite && this.menuScrim) {
      const targetW = v.width + bleed * 2;
      const targetH = v.height + bleed * 2;
      const texW = Math.max(1, this.menuBgSprite.texture.width);
      const texH = Math.max(1, this.menuBgSprite.texture.height);
      const coverScale = Math.max(targetW / texW, targetH / texH);

      this.menuBgSprite.scale.set(coverScale);
      this.menuBgSprite.position.set(v.width / 2, v.topY + v.height / 2);

      this.menuScrim
        .clear()
        .rect(-bleed, v.topY - bleed, targetW, targetH)
        .fill({ color: 0x0a1017, alpha: 0.42 });
    }

    if (this.startOverlay) {
      this.startOverlay.position.set(
        v.width / 2,
        v.topY + v.height * 0.48
      );
    }

    if (this.controlsBar) {
      this.controlsBar.position.set(v.width / 2, v.bottomY - 34);
    }
  }

  private bringHudButtonsToFront() {
    if (this.soundBtn && this.soundBtn.parent) {
      this.container.setChildIndex(
        this.soundBtn,
        this.container.children.length - 1
      );
    }
    if (this.fullscreenBtn && this.fullscreenBtn.parent) {
      this.container.setChildIndex(
        this.fullscreenBtn,
        this.container.children.length - 1
      );
    }
  }

  gameLogic() {
    this.state = GameState.INTRO;
    this.introClockMs = 0;

    // Start music synchronously inside the START click/tap gesture (works reliably in APK & mobile WebView)
    sound.stop("my-sound");
    sound.play("my-sound");
    if (!this.soundOn || this.isPaused) {
      sound.muteAll();
      this.sfx.setMuted(true);
    } else {
      sound.unmuteAll();
      this.sfx.setMuted(false);
    }

    if (this.startBtn) {
      this.startBtn.removeAllListeners();
      this.startBtn = undefined;
    }
    if (this.startOverlay) {
      this.container.removeChild(this.startOverlay);
      this.startOverlay.destroy({ children: true });
      this.startOverlay = undefined;
    }
    if (this.controlsBar) {
      this.container.removeChild(this.controlsBar);
      this.controlsBar.destroy({ children: true });
      this.controlsBar = undefined;
    }
    if (this.menuBgContainer) {
      this.container.removeChild(this.menuBgContainer);
      this.menuBgContainer.destroy({ children: true });
      this.menuBgContainer = undefined;
      this.menuBgSprite = undefined;
      this.menuScrim = undefined;
    }

    this.counter.container.visible = true;
    this.initSoundButton();
    this.bringHudButtonsToFront();

    if (!this.effectsTickerActive) {
      this.ticker.add(this.updateEffects);
      this.effectsTickerActive = true;
    }
    if (!this.isPaused) {
      this.ticker.start();
    }
    void this.runIntroSequence();
  }

  pauseGame() {
    this.isPaused = true;
    if (!this.isInitialized) return;

    this.ticker.stop();
    this.homeless.pauseAnimation();
    this.zombieSpawner.pauseAll();
    sound.muteAll();
    this.sfx.setMuted(true);
  }

  resumeGame() {
    this.isPaused = false;
    if (!this.isInitialized) return;

    this.ticker.start();
    this.homeless.resumeAnimation();
    this.zombieSpawner.resumeAll();
    if (this.soundOn && this.state !== GameState.IDLE) {
      sound.unmuteAll();
      this.sfx.setMuted(false);
    }
  }

  private updateEffects = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    const activeWorldSpeed =
      this.state === GameState.PLAYING ? this.zombieSpeed : 0;

    if (this.state === GameState.INTRO) {
      this.introClockMs += ticker.deltaMS;
    } else if (this.state === GameState.PLAYING) {
      this.runElapsedSec += ticker.deltaMS / 1000;
      this.syncStormIntensity(this.scoreManager.current);
    }

    this.effects.update(dt, ticker.deltaMS, activeWorldSpeed);
    this.bg.updateAtmosphere(dt);
    this.updateHeroMotionFeel(ticker.deltaMS);
  };

  private setHeroSquash(scaleX: number, scaleY: number, rotation?: number) {
    this.heroScaleX = scaleX;
    this.heroScaleY = scaleY;
    if (rotation !== undefined) {
      this.heroRotation = rotation;
    }
    this.homeless.setVisualTransform(
      this.heroScaleX,
      this.heroScaleY,
      this.heroRotation
    );
  }

  private updateHeroMotionFeel(deltaMS: number) {
    const dtSec = Math.min(deltaMS / 1000, 0.05);
    const spring = 1 - Math.exp(-15 * dtSec);

    let targetRot = 0;
    if (this.state === GameState.PLAYING) {
      if (this.jumpController.fastFalling) {
        targetRot = 0.08;
      } else if (this.jumpController.isJumping) {
        targetRot = 0.035;
      } else {
        const speedNorm = Math.min(
          1,
          (this.zombieSpeed - this.initialZombieSpeed) / 8
        );
        targetRot = 0.025 + speedNorm * 0.03;
      }
    }

    this.heroScaleX += (1 - this.heroScaleX) * spring;
    this.heroScaleY += (1 - this.heroScaleY) * spring;
    this.heroRotation += (targetRot - this.heroRotation) * spring;

    if (
      Math.abs(1 - this.heroScaleX) < 0.001 &&
      Math.abs(1 - this.heroScaleY) < 0.001 &&
      Math.abs(targetRot - this.heroRotation) < 0.001
    ) {
      this.heroScaleX = 1;
      this.heroScaleY = 1;
      this.heroRotation = targetRot;
    }

    this.homeless.setVisualTransform(
      this.heroScaleX,
      this.heroScaleY,
      this.heroRotation
    );
  }

  private syncRunAnimationSpeed() {
    // Keep standard 1.0x animation speed so low-frame sprites stay clean even at faster X speeds
    this.homeless.setAnimationSpeedMultiplier(HomelessType.RUN, 1);
    this.zombieSpawner.syncAnimationSpeeds(
      this.zombieSpeed,
      this.initialZombieSpeed
    );
  }

  private syncStormIntensity(score: number) {
    // Starts as a slow, light drizzle (0.12) and steadily intensifies over score & time
    const rainLevel = Math.min(
      1,
      this.initialRainLevel + score * 0.045 + this.runElapsedSec * 0.0045
    );
    this.effects.setRainIntensity(rainLevel);

    let atmosphereStage = 0;
    if (rainLevel >= 0.82) {
      atmosphereStage = 3;
    } else if (rainLevel >= 0.58) {
      atmosphereStage = 2;
    } else if (rainLevel >= 0.32) {
      atmosphereStage = 1;
    }
    this.bg.setAtmosphereStage(atmosphereStage);
  }

  private handleZombiePassed = () => {
    const { justBrokeRecord } = this.scoreManager.increment();
    const score = this.scoreManager.current;
    this.counter.updateCounter(score, this.scoreManager.highScore);

    const isMilestone = score > 0 && score % 5 === 0;
    if (justBrokeRecord) {
      this.sfx.playNewRecord();
      this.showFloatingBanner("NEW RECORD!", "#e6b85c", isMilestone ? 156 : 104, 42);
      if (isMilestone) {
        this.showFloatingBanner(`${score}!`, "#f2f6f6", 98, 56);
      }
    } else if (isMilestone) {
      this.sfx.playMilestone();
      this.showFloatingBanner(`${score}!`, "#e6b85c", 104, 56);
    } else {
      this.sfx.playScore();
    }

    const { every, multiplier, max } = this.speedRamp;
    if (score > 0 && score % every === 0) {
      if (this.zombieSpeed < max) {
        this.zombieSpeed = Math.min(max, this.zombieSpeed * multiplier);
        this.syncRunAnimationSpeed();
      }
    }

    this.syncStormIntensity(score);
  };

  moveZombie = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    this.zombieSpawner.update(
      dt,
      ticker.deltaMS,
      this.zombieSpeed,
      this.initialZombieSpeed,
      this.handleZombiePassed
    );

    const collidedZombie = this.zombieSpawner.checkCollision(
      this.homeless.hitBoxContainer.getBounds()
    );
    if (collidedZombie) {
      this.handleCollision(collidedZombie);
    }
  };

  parallaxAnimation = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    this.bg.scroll(this.zombieSpeed, dt);
  };

  private triggerJumpFeedback(jumpNumber: number) {
    this.homeless.setAnimation(HomelessType.JUMP);
    this.sfx.playJump(jumpNumber);

    const feetX = this.homeless.container.x - 13;
    const feetY = this.homeless.container.y + 120;
    if (jumpNumber === 1) {
      this.setHeroSquash(0.89, 1.13, 0.045);
      this.effects.spawnDust(feetX, feetY, 7, false);
    } else {
      this.setHeroSquash(0.85, 1.17, 0.075);
      this.effects.spawnDoubleJumpRing(feetX, feetY);
    }
  }

  handleJump() {
    if (this.state !== GameState.PLAYING || this.isPaused) return;

    const jumpNumber = this.jumpController.jump();
    if (jumpNumber > 0) {
      this.triggerJumpFeedback(jumpNumber);
    }
  }

  handleJumpRelease() {
    if (this.state !== GameState.PLAYING || this.isPaused) return;
    this.jumpController.releaseJump();
  }

  handleFastFall() {
    if (this.state !== GameState.PLAYING || this.isPaused) return;
    if (this.jumpController.triggerFastFall()) {
      this.setHeroSquash(0.88, 1.14, 0.09);
      this.sfx.playFastFall();
      this.effects.spawnFastFallTrail(
        this.homeless.container.x - 13,
        this.homeless.container.y + 60
      );
    }
  }

  applyJumpPhysics = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    const result = this.jumpController.update(
      this.homeless.container.y,
      HOMELESS_CONSTANTS.container.y,
      dt,
      ticker.deltaMS
    );

    this.homeless.container.y = result.y;

    if (result.landed) {
      this.setHeroSquash(
        result.wasFastFall ? 1.2 : 1.13,
        result.wasFastFall ? 0.82 : 0.88,
        0
      );
      const feetX = this.homeless.container.x - 13;
      const feetY = HOMELESS_CONSTANTS.container.y + 120;
      this.effects.spawnDust(
        feetX,
        feetY,
        result.wasFastFall ? 12 : 6,
        result.wasFastFall
      );
      this.sfx.playLand(result.wasFastFall);

      if (result.wasFastFall) {
        this.effects.triggerShake(4, 100);
      }

      if (result.autoJumped) {
        this.triggerJumpFeedback(1);
      } else {
        this.homeless.setAnimation(HomelessType.RUN);
      }
    }
  };

  handleCollision(attacker: Zombie) {
    this.state = GameState.DYING;
    this.counter.container.visible = false;
    attacker.container.x += this.collisionKnockback;
    this.homeless.container.x -= this.collisionKnockback;
    this.homeless.container.y = HOMELESS_CONSTANTS.container.y;
    this.zombieSpawner.setAllIdleExcept(attacker, this.homeless.container.x);
    this.setHeroSquash(1, 1, 0);
    this.jumpController.reset();

    this.sfx.playHit();
    this.effects.triggerShake(14, 320);
    this.effects.triggerHitFlash();
    this.effects.spawnDust(
      this.homeless.container.x - 13,
      HOMELESS_CONSTANTS.container.y + 120,
      10,
      true
    );

    attacker.setAnimation(ZombieType.ATTACK);

    this.ticker.remove(this.applyJumpPhysics);
    this.ticker.remove(this.moveZombie);
    this.ticker.remove(this.parallaxAnimation);

    void this.runDeathSequence(attacker);
  }

  resetGame = () => {
    this.sfx.playClick();
    this.ticker.remove(this.makeDark);
    this.counter.container.visible = true;
    this.zombieSpawner.resetForGreeting(this.zombieIdleX);
    this.homeless.container.x = this.homelessRunInX;
    this.setHeroSquash(1, 1, 0);
    this.bg.bodyContainer.visible = false;
    this.zombieSpeed = this.initialZombieSpeed;
    this.syncRunAnimationSpeed();
    this.runElapsedSec = 0;
    this.effects.clear();
    this.effects.setRainIntensity(this.initialRainLevel, true);
    this.effects.setLightningEnabled(true);
    this.bg.setAtmosphereStage(0, true);
    this.state = GameState.INTRO;
    this.jumpController.reset();
    this.scoreManager.reset();
    this.counter.updateCounter(0, this.scoreManager.highScore);
    this.gameOverPopUp.clear();
    if (this.gameOverPopUp.container.parent) {
      this.container.removeChild(this.gameOverPopUp.container);
    }
    this.container.removeChild(this.darkBg);

    void this.runGreetingAndStart();
  };

  async runIntroSequence() {
    // Synchronized 11.8s cinematic intro timed to hit the music drop at exactly 11,800 ms
    // 1) 0.00s - 2.75s: Homeless strolls calmly into the street (~2.15 px/frame)
    this.homeless.setAnimation(HomelessType.WALK);
    await this.moveHomelessIn(2750);

    // 2) 2.75s - 5.37s: Takes 2 relaxed gulps from his bottle
    await this.playHomelessDrink(2);
    this.homeless.setAnimation(HomelessType.IDLE);

    // 3) 5.40s - 7.15s: POV camera zooms onto the dead body while zombie walks in
    await this.waitUntilIntroMs(5400);
    await this.zoomWorldCamera(1, 1.52, 500, 960, 490);

    // Zombie enters the zoomed frame from the right and eats the body on arrival
    this.zombie.setAnimation(ZombieType.WALK);
    const zombieSequence = this.moveZombieIn(1050).then(() =>
      this.playZombieEating(2)
    );

    await this.waitUntilIntroMs(6600);
    await this.zoomWorldCamera(1.52, 1, 550, 960, 490);
    this.resetWorldCamera();

    // 4) 7.15s - 8.85s: Homeless reacts "WHATT ?!?!?!" while zombie finishes eating the body
    // Leave the body visible on the sidewalk so it scrolls off-screen naturally once the run begins
    this.bg.whatSpeechContainer.alpha = 1;
    await zombieSequence;
    await this.waitUntilIntroMs(8850);
    this.bg.whatSpeechContainer.alpha = 0;

    // 5) 8.85s - 10.22s: Zombie stops eating, goes IDLE and roars "BRRBRBAAARAA !!!!"
    this.bg.zombieSpeechContainer.alpha = 1;
    this.zombie.setAnimation(ZombieType.IDLE);
    this.homeless.setAnimation(HomelessType.IDLE);
    await this.waitUntilIntroMs(10220);

    // 6) 10.22s - 11.80s: Homeless plays SPECIAL animation & shouts "HOLY SHIT !!!"
    this.bg.zombieSpeechContainer.alpha = 0;
    this.bg.homelessSpeechContainer.alpha = 1;
    this.homeless.setAnimation(HomelessType.SPECIAL);

    // Land the start of the run on the exact 11.80s music drop
    await this.waitUntilIntroMs(this.introDropMs);
    this.bg.homelessSpeechContainer.alpha = 0;
    this.resetWorldCamera();
    this.beginRun();
  }

  private async runGreetingAndStart() {
    await this.playZombieIdleGreeting();
    await this.playHomelessSpecialIntro();
    this.beginRun();
  }

  private waitUntilIntroMs(targetMs: number): Promise<void> {
    if (this.introClockMs >= targetMs) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const check = () => {
        if (this.introClockMs >= targetMs) {
          this.ticker.remove(check);
          resolve();
        }
      };
      this.ticker.add(check);
    });
  }

  private applyWorldCamera(zoom: number, focusX: number, focusY: number) {
    this.cameraZoom = zoom;
    this.cameraFocusX = focusX;
    this.cameraFocusY = focusY;

    if (zoom <= 1.0005) {
      this.worldContainer.scale.set(1);
      this.worldContainer.position.set(0, 0);
      return;
    }

    const v = this.viewport;
    const rawPosX = v.width * 0.56 - focusX * zoom;
    const rawPosY = v.topY + v.height * 0.64 - focusY * zoom;

    const minPosX = v.width - v.width * zoom;
    const maxPosX = 0;
    const minPosY = v.bottomY - v.bottomY * zoom;
    const maxPosY = v.topY - v.topY * zoom;

    this.worldContainer.scale.set(zoom);
    this.worldContainer.position.set(
      Math.min(maxPosX, Math.max(minPosX, rawPosX)),
      Math.min(maxPosY, Math.max(minPosY, rawPosY))
    );
  }

  private resetWorldCamera() {
    this.cameraZoom = 1;
    this.worldContainer.scale.set(1);
    this.worldContainer.position.set(0, 0);
  }

  private zoomWorldCamera(
    fromZoom: number,
    toZoom: number,
    durationMs: number,
    focusX: number,
    focusY: number
  ): Promise<void> {
    return new Promise((resolve) => {
      let elapsed = 0;
      const step = (ticker: Ticker) => {
        elapsed += ticker.deltaMS;
        const t = Math.min(1, elapsed / durationMs);
        // Smooth cubic ease-in-out
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const currentZoom = fromZoom + (toZoom - fromZoom) * eased;
        this.applyWorldCamera(currentZoom, focusX, focusY);

        if (t >= 1) {
          this.ticker.remove(step);
          resolve();
        }
      };
      this.ticker.add(step);
    });
  }

  private moveHomelessIn(durationMs: number): Promise<void> {
    const startX = this.homeless.container.x;
    const targetX = this.homelessRunInX;
    return new Promise((resolve) => {
      let elapsed = 0;
      const step = (ticker: Ticker) => {
        elapsed += ticker.deltaMS;
        const t = Math.min(1, elapsed / durationMs);
        this.homeless.container.x = startX + (targetX - startX) * t;
        if (t >= 1) {
          this.homeless.container.x = targetX;
          this.ticker.remove(step);
          resolve();
        }
      };
      this.ticker.add(step);
    });
  }

  private moveZombieIn(durationMs: number): Promise<void> {
    const startX = this.zombie.container.x;
    const targetX = this.zombieIdleX;
    return new Promise((resolve) => {
      let elapsed = 0;
      const step = (ticker: Ticker) => {
        elapsed += ticker.deltaMS;
        const t = Math.min(1, elapsed / durationMs);
        this.zombie.container.x = startX + (targetX - startX) * t;
        if (t >= 1) {
          this.zombie.container.x = targetX;
          this.ticker.remove(step);
          resolve();
        }
      };
      this.ticker.add(step);
    });
  }

  private playHomelessDrink(times: number): Promise<void> {
    return new Promise((resolve) => {
      this.homeless.setAnimation(HomelessType.DRINK);
      const sprite = this.homeless.sprite;
      if (!sprite) {
        resolve();
        return;
      }

      let count = 1;
      sprite.onComplete = () => {
        if (count < times) {
          sprite.gotoAndPlay(0);
          count++;
        } else {
          sprite.onComplete = undefined;
          resolve();
        }
      };
    });
  }

  private async playHomelessSpecialIntro() {
    this.bg.homelessSpeechContainer.alpha = 1;
    this.bg.zombieSpeechContainer.alpha = 0;

    this.homeless.setAnimation(HomelessType.SPECIAL);
    if (!this.homeless.sprite) return;
    await playAnimationAndWait(this.homeless.sprite);
    this.bg.homelessSpeechContainer.alpha = 0;
  }

  private beginRun() {
    this.state = GameState.PLAYING;
    this.zombieSpawner.startRun(this.zombieSpeed, this.initialZombieSpeed);
    this.syncRunAnimationSpeed();
    this.homeless.setAnimation(HomelessType.RUN);
    this.ticker.add(this.applyJumpPhysics);
    this.ticker.add(this.moveZombie);
    this.ticker.add(this.parallaxAnimation);
  }

  private playZombieEating(times: number, actor: Zombie = this.zombie): Promise<void> {
    return new Promise((resolve) => {
      actor.setAnimation(ZombieType.EAT);
      if (!actor.sprite) {
        resolve();
        return;
      }

      let count = 1;
      actor.sprite.onComplete = () => {
        if (!actor.sprite) {
          resolve();
          return;
        }

        if (count < times) {
          actor.sprite.gotoAndPlay(0);
          count++;
        } else {
          actor.sprite.onComplete = undefined;
          resolve();
        }
      };
    });
  }

  private async playZombieIdleGreeting() {
    this.bg.zombieSpeechContainer.alpha = 1;
    this.zombie.setAnimation(ZombieType.IDLE);
    this.homeless.setAnimation(HomelessType.IDLE);
    await tickerDelay(this.ticker, 2000);
  }

  private async runDeathSequence(attacker: Zombie) {
    this.homeless.setAnimation(HomelessType.HURT);
    if (this.homeless.sprite) {
      await playAnimationAndWait(this.homeless.sprite);
    }

    this.homeless.setAnimation(HomelessType.DEAD);
    if (this.homeless.sprite) {
      await playAnimationAndWait(this.homeless.sprite);
    }

    if (attacker.variant === ZombieVariant.WILD) {
      const eaters = [
        attacker,
        ...this.zombieSpawner
          .getActiveOthers(attacker)
          .filter((z) => z.variant === ZombieVariant.WILD),
      ];
      await Promise.all(eaters.map((z) => this.playZombieEating(2, z)));
      // Keep WILD zombies looping EAT behind the Game Over overlay instead of freezing
      for (const z of eaters) {
        if (z.sprite) {
          z.sprite.loop = true;
          z.sprite.gotoAndPlay(0);
        }
      }
    } else {
      attacker.setAnimation(ZombieType.IDLE);
      await tickerDelay(this.ticker, 500);
    }

    this.gameEnd();
  }

  private redrawDarkBg() {
    const bleed = GAME_CONSTANTS.bleed;
    this.darkBg.clear();
    this.darkBg
      .rect(
        -bleed,
        this.viewport.topY - bleed,
        this.viewport.width + bleed * 2,
        this.viewport.height + bleed * 2
      )
      .fill("black");
  }

  addDarkBg(value: number = 0) {
    this.redrawDarkBg();
    this.darkBg.alpha = value;

    if (!this.darkBg.parent) {
      this.container.addChild(this.darkBg);
    }
  }

  addGameOverPopUp() {
    this.gameOverPopUp.drawGameOverPopUp(
      this.scoreManager.current,
      this.scoreManager.highScore,
      this.scoreManager.isNewRecord
    );
    this.container.addChild(this.gameOverPopUp.container);
    this.bringHudButtonsToFront();
  }

  makeDark = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    if (this.darkBg.alpha < 0.72) {
      this.darkBg.alpha = Math.min(0.72, this.darkBg.alpha + 0.05 * dt);
    } else {
      this.ticker.remove(this.makeDark);
    }
  };

  gameEnd() {
    this.state = GameState.GAME_OVER;
    this.effects.setLightningEnabled(false);
    this.addDarkBg();
    this.addGameOverPopUp();
    this.ticker.add(this.makeDark);
  }

  private showFloatingBanner(
    label: string,
    color: string,
    y: number,
    fontSize: number
  ) {
    const text = new Text({
      text: label,
      style: {
        fontFamily: "Russo One",
        fontSize,
        fill: color,
        letterSpacing: 3,
        stroke: { color: "#090a14", width: 5 },
      },
    });

    text.anchor.set(0.5);
    text.position.set(this.viewport.width / 2, this.viewport.topY + y);
    text.alpha = 0;
    text.scale.set(0.75);
    text.resolution = 2;
    this.container.addChild(text);

    let phase: "in" | "hold" | "out" = "in";
    let holdElapsed = 0;

    const animate = (ticker: Ticker) => {
      const dt = this.getDeltaTime(ticker);
      if (phase === "in") {
        text.alpha = Math.min(1, text.alpha + 0.12 * dt);
        text.scale.set(Math.min(1, text.scale.x + 0.05 * dt));
        if (text.alpha >= 1) phase = "hold";
      } else if (phase === "hold") {
        holdElapsed += ticker.deltaMS;
        if (holdElapsed >= 500) phase = "out";
      } else {
        text.alpha = Math.max(0, text.alpha - 0.06 * dt);
        if (text.alpha <= 0) {
          this.ticker.remove(animate);
          this.container.removeChild(text);
          text.destroy();
        }
      }
    };

    this.ticker.add(animate);
  }
}
