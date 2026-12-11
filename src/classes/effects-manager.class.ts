import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { GAME_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

type Particle = {
  sprite: Sprite;
  active: boolean;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  growSpeed: number;
  baseAlpha: number;
  baseSizeX: number;
  baseSizeY: number;
};

type ShockwaveRing = {
  graphic: Graphics;
  active: boolean;
  life: number;
  maxLife: number;
  maxRadiusX: number;
  maxRadiusY: number;
};

type RainDrop = {
  sprite: Sprite;
  x: number;
  y: number;
  baseLength: number;
  baseSpeed: number;
  groundY: number;
};

type RainSplash = {
  sprite: Sprite;
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxWidth: number;
};

const MAX_RAIN_DROPS = 96;
const MAX_RAIN_SPLASHES = 16;
const MAX_PARTICLES = 48;
const MAX_RINGS = 2;
const RAIN_COLOR = 0xd0e4f2;

export class EffectsManager {
  public container = new Container();
  public overlayContainer = new Container();
  public onLightningStrike?: (intensity: number) => void;

  private particles: Particle[] = [];
  private rings: ShockwaveRing[] = [];
  private rainContainer = new Container();
  private rainDrops: RainDrop[] = [];
  private activeRainCount = 0;
  private rainSplashes: RainSplash[] = [];
  private hitFlashGraphic = new Graphics();

  // Lightning visuals: sky flash + bolt behind buildings, subtle glare over scene
  private skyFlashGraphic = new Graphics();
  private lightningBoltGraphic = new Graphics();
  private ambientLightningGraphic = new Graphics();

  private rainLevel = 0;
  private targetRainLevel = 0;

  private lightningEnabled = true;
  private nextLightningMs = 6500;
  private lightningActive = false;
  private lightningElapsedMs = 0;
  private lightningDurationMs = 460;
  private lightningIntensity = 0;

  private rainTopY = 0;
  private viewportWidth = GAME_CONSTANTS.width;
  private viewportHeight = GAME_CONSTANTS.height;

  private shakeTarget: Container | null = null;
  private shakeActive = false;
  private shakeTimeRemaining = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;

  private flashAlpha = 0;

  init(shakeTarget: Container, skyEffectsContainer?: Container) {
    this.shakeTarget = shakeTarget;

    this.container.eventMode = "none";
    this.overlayContainer.eventMode = "none";
    this.rainContainer.eventMode = "none";
    this.skyFlashGraphic.eventMode = "none";
    this.lightningBoltGraphic.eventMode = "none";
    this.ambientLightningGraphic.eventMode = "none";
    this.hitFlashGraphic.eventMode = "none";

    this.initParticlePools();
    this.initRainPools();
    this.rebuildOverlayBounds();

    this.hitFlashGraphic.alpha = 0;
    this.hitFlashGraphic.visible = false;
    this.skyFlashGraphic.alpha = 0;
    this.skyFlashGraphic.visible = false;
    this.ambientLightningGraphic.alpha = 0;
    this.ambientLightningGraphic.visible = false;
    this.lightningBoltGraphic.alpha = 0;
    this.lightningBoltGraphic.visible = false;

    if (skyEffectsContainer) {
      skyEffectsContainer.addChild(
        this.skyFlashGraphic,
        this.lightningBoltGraphic
      );
    }

    this.overlayContainer.addChild(
      this.rainContainer,
      this.ambientLightningGraphic,
      this.hitFlashGraphic
    );
  }

  private initParticlePools() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const sprite = new Sprite(Texture.WHITE);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.container.addChild(sprite);
      this.particles.push({
        sprite,
        active: false,
        vx: 0,
        vy: 0,
        gravity: 0,
        life: 0,
        maxLife: 200,
        growSpeed: 0,
        baseAlpha: 1,
        baseSizeX: 4,
        baseSizeY: 4,
      });
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const graphic = new Graphics();
      graphic.visible = false;
      this.container.addChild(graphic);
      this.rings.push({
        graphic,
        active: false,
        life: 0,
        maxLife: 240,
        maxRadiusX: 48,
        maxRadiusY: 16,
      });
    }
  }

  private acquireParticle(): Particle | null {
    for (let i = 0; i < this.particles.length; i++) {
      if (!this.particles[i].active) return this.particles[i];
    }
    return null;
  }

  private initRainPools() {
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      const sprite = new Sprite(Texture.WHITE);
      sprite.tint = RAIN_COLOR;
      sprite.anchor.set(0.5, 0);
      sprite.visible = false;
      this.rainContainer.addChild(sprite);

      const groundY = 534 + Math.random() * 26;
      this.rainDrops.push({
        sprite,
        x: Math.random() * (this.viewportWidth + 140),
        y: this.rainTopY + Math.random() * (groundY - this.rainTopY),
        baseLength: 12 + Math.random() * 9,
        baseSpeed: 10 + Math.random() * 5.5,
        groundY,
      });
    }

    for (let i = 0; i < MAX_RAIN_SPLASHES; i++) {
      const sprite = new Sprite(Texture.WHITE);
      sprite.tint = RAIN_COLOR;
      sprite.anchor.set(0.5, 0.5);
      sprite.height = 1.4;
      sprite.visible = false;
      this.rainContainer.addChild(sprite);

      this.rainSplashes.push({
        sprite,
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: 140,
        maxWidth: 6,
      });
    }
  }

  resize(viewport: ViewportMetrics) {
    const prevTopY = this.rainTopY;
    this.viewportWidth = viewport.width;
    this.viewportHeight = viewport.height;
    this.rainTopY = viewport.topY;
    this.rebuildOverlayBounds();

    if (prevTopY === 0 && viewport.topY < 0) {
      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i];
        d.x = Math.random() * (this.viewportWidth + 140);
        d.y = this.rainTopY + Math.random() * (d.groundY - this.rainTopY);
      }
    }
  }

  private rebuildOverlayBounds() {
    const bleed = GAME_CONSTANTS.bleed;
    const x = -bleed;
    const y = this.rainTopY - bleed;
    const w = this.viewportWidth + bleed * 2;
    const h = this.viewportHeight + bleed * 2;

    this.skyFlashGraphic.clear().rect(x, y, w, h).fill(0xcfe6ff);
    this.ambientLightningGraphic.clear().rect(x, y, w, h).fill(0xdceeff);
    this.hitFlashGraphic.clear().rect(x, y, w, h).fill(0xcc1111);
  }

  spawnDust(x: number, y: number, count = 7, heavy = false) {
    for (let i = 0; i < count; i++) {
      const p = this.acquireParticle();
      if (!p) break;

      const size = heavy ? 6 + Math.random() * 8 : 4 + Math.random() * 5;
      p.active = true;
      p.vx = (Math.random() - 0.65) * (heavy ? 6.5 : 4.2);
      p.vy = -(1.2 + Math.random() * (heavy ? 4.2 : 2.6));
      p.gravity = 0.14;
      p.life = 0;
      p.maxLife = heavy ? 320 + Math.random() * 180 : 220 + Math.random() * 140;
      p.growSpeed = 0.025;
      p.baseAlpha = 0.85;
      p.baseSizeX = size;
      p.baseSizeY = size;

      p.sprite.tint = Math.random() > 0.4 ? 0xd2cbb8 : 0x9b9586;
      p.sprite.position.set(
        x + (Math.random() - 0.5) * (heavy ? 36 : 22),
        y + (Math.random() - 0.5) * 6
      );
      p.sprite.width = size;
      p.sprite.height = size;
      p.sprite.alpha = p.baseAlpha;
      p.sprite.visible = true;
    }
  }

  spawnDoubleJumpRing(x: number, y: number) {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) {
        r.active = true;
        r.life = 0;
        r.maxLife = 240;
        r.maxRadiusX = 48;
        r.maxRadiusY = 16;
        r.graphic.position.set(x, y);
        r.graphic.visible = true;
        break;
      }
    }

    // Bright air sparks under feet (pooled sprites)
    for (let i = 0; i < 8; i++) {
      const p = this.acquireParticle();
      if (!p) break;

      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const size = 4 + Math.random() * 3;
      p.active = true;
      p.vx = Math.cos(angle) * (2.6 + Math.random() * 2);
      p.vy = Math.sin(angle) * 1.1 + 0.8;
      p.gravity = 0.08;
      p.life = 0;
      p.maxLife = 210 + Math.random() * 90;
      p.growSpeed = -0.015;
      p.baseAlpha = 0.95;
      p.baseSizeX = size;
      p.baseSizeY = size;

      p.sprite.tint = i % 2 === 0 ? 0xf2b14b : 0x8be9fd;
      p.sprite.position.set(x, y);
      p.sprite.width = size;
      p.sprite.height = size;
      p.sprite.alpha = p.baseAlpha;
      p.sprite.visible = true;
    }
  }

  spawnFastFallTrail(x: number, y: number) {
    for (let i = 0; i < 5; i++) {
      const p = this.acquireParticle();
      if (!p) break;

      p.active = true;
      p.vx = -1.5;
      p.vy = -(1.5 + Math.random() * 2.5);
      p.gravity = 0;
      p.life = 0;
      p.maxLife = 160 + Math.random() * 70;
      p.growSpeed = 0;
      p.baseAlpha = 0.75;
      p.baseSizeX = 3;
      p.baseSizeY = 16;

      p.sprite.tint = 0xe6f7ff;
      p.sprite.position.set(
        x + (Math.random() - 0.5) * 30,
        y - Math.random() * 24
      );
      p.sprite.width = 3;
      p.sprite.height = 16;
      p.sprite.alpha = p.baseAlpha;
      p.sprite.visible = true;
    }
  }

  triggerShake(intensity = 12, durationMs = 280) {
    if (this.shakeTimeRemaining > 0 && this.shakeIntensity > intensity) {
      return;
    }
    this.shakeActive = true;
    this.shakeIntensity = intensity;
    this.shakeDuration = durationMs;
    this.shakeTimeRemaining = durationMs;
  }

  triggerHitFlash() {
    this.flashAlpha = 0.45;
    this.hitFlashGraphic.alpha = this.flashAlpha;
    this.hitFlashGraphic.visible = true;
  }

  setLightningEnabled(enabled: boolean) {
    this.lightningEnabled = enabled;
    if (!enabled) {
      this.hideLightning();
    }
  }

  private hideLightning() {
    this.lightningActive = false;
    this.skyFlashGraphic.alpha = 0;
    this.skyFlashGraphic.visible = false;
    this.ambientLightningGraphic.alpha = 0;
    this.ambientLightningGraphic.visible = false;
    this.lightningBoltGraphic.alpha = 0;
    this.lightningBoltGraphic.visible = false;
  }

  /**
   * Continuous rain intensity in [0, 1].
   * ~0.12 = slow gentle small drizzle, 1.0 = heavy wind-driven downpour.
   */
  setRainIntensity(level: number, instant = false) {
    const clamped = Math.max(0, Math.min(1, level));
    this.targetRainLevel = clamped;
    if (instant) {
      this.rainLevel = clamped;
      this.syncRainDropCount();
    }
  }

  private syncRainDropCount() {
    const nextCount =
      this.rainLevel <= 0.01
        ? 0
        : Math.min(MAX_RAIN_DROPS, Math.round(16 + this.rainLevel * (MAX_RAIN_DROPS - 16)));

    if (nextCount < this.activeRainCount) {
      for (let i = nextCount; i < this.activeRainCount; i++) {
        this.rainDrops[i].sprite.visible = false;
      }
    } else if (nextCount > this.activeRainCount) {
      for (let i = this.activeRainCount; i < nextCount; i++) {
        const d = this.rainDrops[i];
        d.x = Math.random() * (this.viewportWidth + 140);
        d.y = this.rainTopY + Math.random() * (d.groundY - this.rainTopY);
        d.sprite.visible = true;
      }
    }

    this.activeRainCount = nextCount;

    if (nextCount === 0) {
      for (let i = 0; i < this.rainSplashes.length; i++) {
        this.rainSplashes[i].active = false;
        this.rainSplashes[i].sprite.visible = false;
      }
    }
  }

  private spawnRainSplash(x: number, y: number, lvl: number) {
    for (let i = 0; i < this.rainSplashes.length; i++) {
      const s = this.rainSplashes[i];
      if (!s.active) {
        s.active = true;
        s.x = x;
        s.y = y;
        s.life = 0;
        s.maxLife = 110 + Math.random() * 65;
        s.maxWidth = 6 + lvl * 8;
        s.sprite.position.set(x, y);
        s.sprite.width = 2;
        s.sprite.alpha = 0.3 + lvl * 0.28;
        s.sprite.visible = true;
        return;
      }
    }
  }

  triggerLightning(intensityOverride?: number) {
    const stormBoost = this.rainLevel;
    const intensity =
      intensityOverride ??
      Math.min(1, 0.38 + stormBoost * 0.52 + Math.random() * 0.22);

    this.lightningActive = true;
    this.lightningElapsedMs = 0;
    this.lightningDurationMs = 380 + intensity * 140;
    this.lightningIntensity = intensity;

    // Build bolt geometry ONCE per strike (only 2 batched stroke calls, zero per-frame redraws)
    this.drawLightningBoltGeometry(intensity);

    this.skyFlashGraphic.visible = true;
    this.ambientLightningGraphic.visible = true;
    this.lightningBoltGraphic.visible = true;

    if (intensity >= 0.65 && this.rainLevel >= 0.4) {
      this.triggerShake(1.6 + intensity * 2.2, 160);
    }

    this.onLightningStrike?.(intensity);
  }

  private drawLightningBoltGeometry(intensity: number) {
    const mainSegs: Array<[number, number, number, number]> = [];
    const branchSegs: Array<[number, number, number, number]> = [];

    const startX = this.viewportWidth * (0.14 + Math.random() * 0.72);
    const startY = this.rainTopY - GAME_CONSTANTS.bleed;
    const endY = 230 + Math.random() * 140;
    const steps = 8 + Math.floor(Math.random() * 4);
    const stepY = (endY - startY) / steps;

    let cx = startX;
    let cy = startY;

    for (let i = 0; i < steps; i++) {
      const nx = cx + (Math.random() - 0.5) * 58;
      const ny = cy + stepY * (0.85 + Math.random() * 0.3);
      mainSegs.push([cx, cy, nx, ny]);

      if (i >= 1 && i < steps - 2 && Math.random() < 0.28 + intensity * 0.25) {
        let bx = nx;
        let by = ny;
        const dir = Math.random() > 0.5 ? 1 : -1;
        const forkSteps = 2 + Math.floor(Math.random() * 2);
        for (let f = 0; f < forkSteps; f++) {
          const fnx = bx + dir * (16 + Math.random() * 26);
          const fny = by + 20 + Math.random() * 28;
          branchSegs.push([bx, by, fnx, fny]);
          bx = fnx;
          by = fny;
        }
      }

      cx = nx;
      cy = ny;
    }

    const g = this.lightningBoltGraphic;
    g.clear();

    // Batched outer glow (single stroke for all main segments)
    for (let i = 0; i < mainSegs.length; i++) {
      const [x1, y1, x2, y2] = mainSegs[i];
      g.moveTo(x1, y1).lineTo(x2, y2);
    }
    g.stroke({ color: 0x7dbdff, width: 7.5, alpha: 0.45 });

    // Batched core (single stroke for all main segments)
    for (let i = 0; i < mainSegs.length; i++) {
      const [x1, y1, x2, y2] = mainSegs[i];
      g.moveTo(x1, y1).lineTo(x2, y2);
    }
    g.stroke({ color: 0xf2f8ff, width: 2.5, alpha: 0.96 });

    // Batched forks (single stroke for glow + single stroke for core)
    if (branchSegs.length > 0) {
      for (let i = 0; i < branchSegs.length; i++) {
        const [x1, y1, x2, y2] = branchSegs[i];
        g.moveTo(x1, y1).lineTo(x2, y2);
      }
      g.stroke({ color: 0x7dbdff, width: 4, alpha: 0.38 });

      for (let i = 0; i < branchSegs.length; i++) {
        const [x1, y1, x2, y2] = branchSegs[i];
        g.moveTo(x1, y1).lineTo(x2, y2);
      }
      g.stroke({ color: 0xf2f8ff, width: 1.4, alpha: 0.9 });
    }
  }

  update(dt: number, deltaMS: number, worldSpeed = 0) {
    this.updateParticles(dt, deltaMS, worldSpeed);
    this.updateRings(deltaMS);
    this.updateShake(deltaMS);
    this.updateFlash(deltaMS);
    this.updateRain(dt, deltaMS, worldSpeed);
    this.updateLightning(deltaMS);
  }

  private updateParticles(dt: number, deltaMS: number, worldSpeed: number) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life += deltaMS;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }

      const progress = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.sprite.x += (p.vx - worldSpeed * 0.25) * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.alpha = (1 - progress) * p.baseAlpha;

      if (p.growSpeed !== 0) {
        const mult = Math.max(0.15, 1 + p.growSpeed * (p.life / 16.67));
        p.sprite.width = p.baseSizeX * mult;
        p.sprite.height = p.baseSizeY * mult;
      }
    }
  }

  private updateRings(deltaMS: number) {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;

      r.life += deltaMS;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.graphic.visible = false;
        r.graphic.clear();
        continue;
      }

      const progress = r.life / r.maxLife;
      const eased = 1 - (1 - progress) * (1 - progress);
      const rx = 8 + (r.maxRadiusX - 8) * eased;
      const ry = 3 + (r.maxRadiusY - 3) * eased;

      r.graphic.clear();
      r.graphic
        .ellipse(0, 0, rx, ry)
        .stroke({ color: 0xf2b14b, width: 3 * (1 - progress * 0.6), alpha: 1 - progress });
    }
  }

  private updateShake(deltaMS: number) {
    if (!this.shakeTarget || !this.shakeActive) return;

    if (this.shakeTimeRemaining > 0) {
      this.shakeTimeRemaining = Math.max(0, this.shakeTimeRemaining - deltaMS);
      const decay = this.shakeTimeRemaining / this.shakeDuration;
      const mag = this.shakeIntensity * decay;
      this.shakeTarget.position.set(
        (Math.random() - 0.5) * 2 * mag,
        (Math.random() - 0.5) * 2 * mag
      );
    } else {
      this.shakeActive = false;
      this.shakeTarget.position.set(0, 0);
    }
  }

  private updateFlash(deltaMS: number) {
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - deltaMS * 0.0014);
      this.hitFlashGraphic.alpha = this.flashAlpha;
      if (this.flashAlpha <= 0) {
        this.hitFlashGraphic.visible = false;
      }
    }
  }

  private updateRain(dt: number, deltaMS: number, worldSpeed: number) {
    const diff = this.targetRainLevel - this.rainLevel;
    if (Math.abs(diff) > 0.001) {
      this.rainLevel += diff * Math.min(1, 0.025 * dt);
      this.syncRainDropCount();
    } else if (this.rainLevel !== this.targetRainLevel) {
      this.rainLevel = this.targetRainLevel;
      this.syncRainDropCount();
    }

    if (this.activeRainCount === 0) return;

    const lvl = this.rainLevel;
    const speedFactor = 0.28 + lvl * 0.96;
    const lengthFactor = 0.34 + lvl * 0.86;
    const dropWidth = 1.0 + lvl * 0.7;
    const dropAlpha = 0.24 + lvl * 0.26;
    const windX = -(0.6 + lvl * 4.2 + worldSpeed * (0.08 + lvl * 0.26));
    const avgVy = 12.5 * speedFactor;
    const slantAngle = Math.atan2(-windX, Math.max(avgVy, 1));
    const spawnMaxX = this.viewportWidth + 180;
    const rightWrapX = this.viewportWidth + 20;

    for (let i = 0; i < this.activeRainCount; i++) {
      const d = this.rainDrops[i];
      const vy = d.baseSpeed * speedFactor;
      const len = d.baseLength * lengthFactor;

      d.x += windX * dt;
      d.y += vy * dt;

      if (d.y > d.groundY) {
        if (Math.random() < 0.16 + lvl * 0.24) {
          this.spawnRainSplash(d.x, d.groundY, lvl);
        }
        d.y = this.rainTopY - len - Math.random() * 24;
        d.x = Math.random() * spawnMaxX;
      } else if (d.x < -30) {
        d.x = rightWrapX;
      }

      const sp = d.sprite;
      const visibleLen = Math.min(len, d.groundY - d.y);
      if (visibleLen <= 1 || d.y + len < this.rainTopY) {
        sp.visible = false;
        continue;
      }

      sp.visible = true;
      sp.x = d.x;
      sp.y = d.y;
      sp.width = dropWidth;
      sp.height = visibleLen;
      sp.rotation = slantAngle;
      sp.alpha = dropAlpha;
    }

    // Advance pooled sidewalk splashes (zero allocations)
    for (let i = 0; i < this.rainSplashes.length; i++) {
      const s = this.rainSplashes[i];
      if (!s.active) continue;

      s.life += deltaMS;
      s.x -= worldSpeed * 0.5 * dt;

      if (s.life >= s.maxLife) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }

      const p = s.life / s.maxLife;
      s.sprite.x = s.x;
      s.sprite.width = Math.max(1.5, s.maxWidth * p);
      s.sprite.alpha = (1 - p) * (0.3 + lvl * 0.28);
    }
  }

  private updateLightning(deltaMS: number) {
    if (this.lightningEnabled && !this.lightningActive) {
      this.nextLightningMs -= deltaMS;
      if (this.nextLightningMs <= 0) {
        this.triggerLightning();
        const minGap = 9500 - this.rainLevel * 6000;
        const randSpan = 6000 - this.rainLevel * 2800;
        this.nextLightningMs = Math.max(2800, minGap + Math.random() * randSpan);
      }
    }

    if (!this.lightningActive) return;

    this.lightningElapsedMs += deltaMS;
    if (this.lightningElapsedMs >= this.lightningDurationMs) {
      this.hideLightning();
      return;
    }

    const t = this.lightningElapsedMs / this.lightningDurationMs;
    let envelope = 0;
    if (t < 0.1) {
      envelope = (t / 0.1) * 0.72;
    } else if (t < 0.22) {
      envelope = 0.72 * (1 - (t - 0.1) / 0.12) + 0.12;
    } else if (t < 0.33) {
      envelope = 0.12 + ((t - 0.22) / 0.11) * 0.88;
    } else {
      const decay = (t - 0.33) / 0.67;
      envelope = Math.pow(1 - decay, 2.2);
    }

    const strength = envelope * this.lightningIntensity;
    this.skyFlashGraphic.alpha = Math.min(0.62, strength * 0.62);
    this.ambientLightningGraphic.alpha = Math.min(0.24, strength * 0.24);
    this.lightningBoltGraphic.alpha = Math.min(1, strength * 1.15);
    this.lightningBoltGraphic.visible = strength > 0.1;
  }

  clear() {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this.particles[i].sprite.visible = false;
    }

    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i].active = false;
      this.rings[i].graphic.visible = false;
      this.rings[i].graphic.clear();
    }

    this.shakeActive = false;
    this.shakeTimeRemaining = 0;
    if (this.shakeTarget) {
      this.shakeTarget.position.set(0, 0);
    }

    this.flashAlpha = 0;
    this.hitFlashGraphic.alpha = 0;
    this.hitFlashGraphic.visible = false;
    this.hideLightning();
    this.nextLightningMs = 6500 + Math.random() * 4500;
  }
}
