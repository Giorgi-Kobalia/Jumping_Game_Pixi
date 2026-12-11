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
import {
  HOMELESS_CONSTANTS,
  GAME_CONSTANTS,
} from "../constants";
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
  public soundIcon?: Sprite;
  public fullscreenBtn?: Container;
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
  private startOverlay?: Container;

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

  private readonly initialRainLevel = 0.12;

  public initialZombieSpeed = 7.5;
  public homelessAppearanceSpeed = 2;
  public zombieAppearanceSpeed = 2;
  public zombieSpeed = this.initialZombieSpeed;
  public soundOn = true;

  private readonly homelessRunInX = 220;
  private readonly zombieIdleX = 1090;
  private readonly collisionKnockback = 20;
  private readonly speedRamp = { every: 4, multiplier: 1.08, max: 15.5 };

  public jumpController = new JumpController(0.5, -12);

  public ticker = new Ticker();
  public start?: Text;

  private getDeltaTime(ticker: Ticker): number {
    return Math.min(Math.max(ticker.deltaTime, 0), 3);
  }

  init() {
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
    this.positionStartOverlay();
    this.soundIcon?.position.set(18, viewport.topY + 16);
    this.fullscreenBtn?.position.set(viewport.width - 68, viewport.topY + 16);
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
    if (this.fullscreenBtn) return;

    const btn = new Container();
    btn.eventMode = "dynamic";
    btn.cursor = "pointer";

    const bg = new Graphics();
    bg.roundRect(0, 0, 50, 50, 10)
      .fill({ color: 0x090a14, alpha: 0.65 })
      .stroke({ color: 0x577277, width: 2, alpha: 0.85 });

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
    const stroke = { color: 0xe6f1f1, width: 3, cap: "round" as const };

    if (!isFullscreen) {
      // Expand corners
      g.moveTo(13, 21).lineTo(13, 13).lineTo(21, 13).stroke(stroke);
      g.moveTo(29, 13).lineTo(37, 13).lineTo(37, 21).stroke(stroke);
      g.moveTo(13, 29).lineTo(13, 37).lineTo(21, 37).stroke(stroke);
      g.moveTo(29, 37).lineTo(37, 37).lineTo(37, 29).stroke(stroke);
    } else {
      // Compress corners
      g.moveTo(21, 13).lineTo(21, 21).lineTo(13, 21).stroke(stroke);
      g.moveTo(29, 13).lineTo(29, 21).lineTo(37, 21).stroke(stroke);
      g.moveTo(21, 37).lineTo(21, 29).lineTo(13, 29).stroke(stroke);
      g.moveTo(29, 37).lineTo(29, 29).lineTo(37, 29).stroke(stroke);
    }
  }

  toggleDebugHitBoxes() {
    if (!this.isInitialized) return;
    this.debugHitBoxes = !this.debugHitBoxes;
    this.homeless.setDebugHitBox(this.debugHitBoxes);
    this.zombieSpawner.setDebugHitBoxes(this.debugHitBoxes);
  }

  firstStart() {
    this.addDarkBg(0.5);
    this.drawStartBtn();
  }

  drawStartBtn() {
    this.startOverlay = new Container();

    const title = new Text({
      text: "ZOMBIE SURVIVAL",
      style: {
        fontFamily: "Bungeespice Regular",
        fontSize: 82,
        fill: "#ffffff",
        stroke: { color: "#000000", width: 6 },
      },
    });
    title.anchor.set(0.5);
    title.position.set(0, -105);
    title.resolution = 2;

    this.start = new Text({
      text: `START`,
      style: {
        fontFamily: "Bungeespice Regular",
        fontSize: 120,
        fill: "black",
        lineHeight: 120,
        stroke: { color: "#000000", width: 6 },
      },
    });

    this.start.eventMode = "dynamic";
    this.start.cursor = "pointer";
    this.start.anchor.set(0.5);
    this.start.position.set(0, 26);
    this.start.resolution = 2;

    const hint = new Text({
      text: "SPACE / TAP: JUMP   •   2×: DOUBLE JUMP   •   ↓ / SWIPE: SLAM",
      style: {
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: 18,
        fontWeight: "700",
        fill: "#d6e6e6",
        letterSpacing: 1.5,
      },
    });
    hint.anchor.set(0.5);
    hint.position.set(0, 128);
    hint.resolution = 2;

    this.startOverlay.addChild(title, this.start, hint);
    this.positionStartOverlay();
    this.container.addChild(this.startOverlay);

    if (this.fullscreenBtn) {
      this.container.setChildIndex(
        this.fullscreenBtn,
        this.container.children.length - 1
      );
    }

    this.start.on("pointerover", () => {
      this.start?.scale.set(1.07);
    });
    this.start.on("pointerout", () => {
      this.start?.scale.set(1);
    });

    this.start.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
    });

    this.start.on("pointertap", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      this.onRequestFullscreen?.();
      this.soundOn = true;
      this.sfx.setMuted(false);
      this.sfx.playClick();
      this.gameLogic();
    });
  }

  private positionStartOverlay() {
    if (!this.startOverlay) return;
    this.startOverlay.position.set(
      this.viewport.width / 2,
      this.viewport.topY + this.viewport.height * 0.52
    );
  }

  gameLogic() {
    this.state = GameState.INTRO;
    if (this.start) {
      this.start.removeAllListeners();
      this.start = undefined;
    }
    if (this.startOverlay) {
      this.container.removeChild(this.startOverlay);
      this.startOverlay.destroy({ children: true });
      this.startOverlay = undefined;
    }
    this.container.removeChild(this.darkBg);
    this.initSoundIcon();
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
    if (this.soundOn) {
      sound.unmuteAll();
      this.sfx.setMuted(false);
    }
  }

  private initSoundIcon() {
    if (this.soundIcon) {
      this.updateSoundIcon();
      return;
    }

    this.soundIcon = new Sprite(Assets.get(`sound_${this.soundOn}`));
    this.soundIcon.position.set(18, this.viewport.topY + 16);
    this.soundIcon.eventMode = "dynamic";
    this.soundIcon.cursor = "pointer";
    this.soundIcon.width = 50;
    this.soundIcon.height = 50;
    this.soundIcon.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      this.soundOn = !this.soundOn;
      this.updateSoundIcon();
      if (this.soundOn) {
        sound.unmuteAll();
        this.sfx.setMuted(false);
        this.sfx.playClick();
      } else {
        sound.muteAll();
        this.sfx.setMuted(true);
      }
    });
    this.container.addChild(this.soundIcon);
  }

  private updateSoundIcon() {
    if (!this.soundIcon) return;
    this.soundIcon.texture = Assets.get(`sound_${this.soundOn}`);
  }

  private updateEffects = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    const activeWorldSpeed =
      this.state === GameState.PLAYING ? this.zombieSpeed : 0;

    if (this.state === GameState.PLAYING) {
      this.runElapsedSec += ticker.deltaMS / 1000;
      this.syncStormIntensity(this.scoreManager.current);
    }

    this.effects.update(dt, ticker.deltaMS, activeWorldSpeed);
    this.bg.updateAtmosphere(dt);
  };

  private syncRunAnimationSpeed() {
    const ratio = this.zombieSpeed / this.initialZombieSpeed;
    const multiplier = Math.min(1.35, 1 + (ratio - 1) * 0.3);
    this.homeless.setAnimationSpeedMultiplier(HomelessType.RUN, multiplier);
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
      this.showFloatingBanner("NEW BEST!", "#FFD700", isMilestone ? 200 : 120, 74);
      if (isMilestone) {
        this.showFloatingBanner(`${score}!`, "#FFD700", 110, 96);
      }
    } else if (isMilestone) {
      this.sfx.playMilestone();
      this.showFloatingBanner(`${score}!`, "#FFD700", 120, 100);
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
      this.effects.spawnDust(feetX, feetY, 7, false);
    } else {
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
      const feetX = this.homeless.container.x - 13;
      const feetY = HOMELESS_CONSTANTS.container.y + 120;
      this.effects.spawnDust(
        feetX,
        feetY,
        result.wasFastFall ? 14 : 6,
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
    this.zombieSpawner.freezeAllExcept(attacker);
    attacker.container.x += this.collisionKnockback;
    this.homeless.container.x -= this.collisionKnockback;
    this.homeless.container.y = HOMELESS_CONSTANTS.container.y;
    this.jumpController.reset();

    this.sfx.playHit();
    this.effects.triggerShake(14, 320);
    this.effects.triggerHitFlash();
    this.effects.spawnDust(
      this.homeless.container.x - 13,
      HOMELESS_CONSTANTS.container.y + 120,
      12,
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
    sound.play("my-sound");
    if (!this.soundOn || this.isPaused) {
      sound.muteAll();
      this.sfx.setMuted(true);
    }

    await this.moveHomelessIn();
    this.zombie.setAnimation(ZombieType.WALK);
    void this.playHomelessDrinkThenIdle();

    await this.moveZombieIn();
    await this.playZombieEating(2);

    this.bg.bodyContainer.alpha = 0;
    await this.runGreetingAndStart();
  }

  private async runGreetingAndStart() {
    await this.playZombieIdleGreeting();
    await this.playHomelessSpecialIntro();
    this.beginRun();
  }

  private moveHomelessIn(): Promise<void> {
    return new Promise((resolve) => {
      const step = (ticker: Ticker) => {
        const dt = this.getDeltaTime(ticker);
        this.homeless.container.x += this.homelessAppearanceSpeed * dt;
        if (this.homeless.container.x >= this.homelessRunInX) {
          this.homeless.container.x = this.homelessRunInX;
          this.ticker.remove(step);
          resolve();
        }
      };
      this.ticker.add(step);
    });
  }

  private moveZombieIn(): Promise<void> {
    return new Promise((resolve) => {
      const step = (ticker: Ticker) => {
        const dt = this.getDeltaTime(ticker);
        this.zombie.container.x -= this.zombieAppearanceSpeed * dt;
        if (this.zombie.container.x <= this.zombieIdleX) {
          this.zombie.container.x = this.zombieIdleX;
          this.ticker.remove(step);
          resolve();
        }
      };
      this.ticker.add(step);
    });
  }

  private async playHomelessDrinkThenIdle() {
    this.homeless.setAnimation(HomelessType.DRINK);
    if (!this.homeless.sprite) return;
    await playAnimationAndWait(this.homeless.sprite);
    this.homeless.setAnimation(HomelessType.IDLE);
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
      await this.playZombieEating(2, attacker);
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
    if (this.soundIcon) {
      this.container.setChildIndex(
        this.soundIcon,
        this.container.children.length - 1
      );
    }
    if (this.fullscreenBtn) {
      this.container.setChildIndex(
        this.fullscreenBtn,
        this.container.children.length - 1
      );
    }
  }

  makeDark = (ticker: Ticker) => {
    const dt = this.getDeltaTime(ticker);
    if (this.darkBg.alpha < 0.7) {
      this.darkBg.alpha = Math.min(0.7, this.darkBg.alpha + 0.05 * dt);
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
        fontFamily: "Bungeespice Regular",
        fontSize,
        fill: color,
        stroke: { color: "#000000", width: 4 },
      },
    });

    text.anchor.set(0.5);
    text.position.set(this.viewport.width / 2, this.viewport.topY + y + 24);
    text.alpha = 0;
    text.scale.set(0.5);
    this.container.addChild(text);

    let phase: "in" | "hold" | "out" = "in";
    let holdElapsed = 0;

    const animate = (ticker: Ticker) => {
      const dt = this.getDeltaTime(ticker);
      if (phase === "in") {
        text.alpha = Math.min(1, text.alpha + 0.1 * dt);
        text.scale.set(Math.min(1, text.scale.x + 0.05 * dt));
        if (text.alpha >= 1) phase = "hold";
      } else if (phase === "hold") {
        holdElapsed += ticker.deltaMS;
        if (holdElapsed >= 500) phase = "out";
      } else {
        text.alpha = Math.max(0, text.alpha - 0.05 * dt);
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
