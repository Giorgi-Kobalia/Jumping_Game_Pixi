import { Container, Graphics } from "pixi.js";
import { GAME_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

type Particle = {
  graphic: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  growSpeed: number;
};

type ShockwaveRing = {
  graphic: Graphics;
  life: number;
  maxLife: number;
  maxRadiusX: number;
  maxRadiusY: number;
};

type RainDrop = {
  x: number;
  y: number;
  baseLength: number;
  baseSpeed: number;
  groundY: number;
};

type RainSplash = {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxWidth: number;
};

type BoltSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  branch: boolean;
};

export class EffectsManager {
  public container = new Container();
  public overlayContainer = new Container();
  public onLightningStrike?: (intensity: number) => void;

  private particles: Particle[] = [];
  private rings: ShockwaveRing[] = [];
  private rainDrops: RainDrop[] = [];
  private rainSplashes: RainSplash[] = [];
  private rainGraphic = new Graphics();
  private rainMask = new Graphics();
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
  private lightningSegments: BoltSegment[] = [];

  private rainTopY = 0;
  private readonly rainBottomY = 562;
  private viewportWidth = GAME_CONSTANTS.width;
  private viewportHeight = GAME_CONSTANTS.height;

  private shakeTarget: Container | null = null;
  private shakeTimeRemaining = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;

  private flashAlpha = 0;

  init(shakeTarget: Container, skyEffectsContainer?: Container) {
    this.shakeTarget = shakeTarget;

    this.rainGraphic.eventMode = "none";
    this.container.eventMode = "none";
    this.overlayContainer.eventMode = "none";
    this.skyFlashGraphic.eventMode = "none";
    this.lightningBoltGraphic.eventMode = "none";
    this.ambientLightningGraphic.eventMode = "none";

    this.rebuildOverlayBounds();
    this.rainGraphic.mask = this.rainMask;
    this.hitFlashGraphic.alpha = 0;
    this.skyFlashGraphic.alpha = 0;
    this.ambientLightningGraphic.alpha = 0;

    if (skyEffectsContainer) {
      skyEffectsContainer.addChild(
        this.skyFlashGraphic,
        this.lightningBoltGraphic
      );
    }

    this.overlayContainer.addChild(
      this.rainMask,
      this.rainGraphic,
      this.ambientLightningGraphic,
      this.hitFlashGraphic
    );
  }

  resize(viewport: ViewportMetrics) {
    const prevTopY = this.rainTopY;
    this.viewportWidth = viewport.width;
    this.viewportHeight = viewport.height;
    this.rainTopY = viewport.topY;
    this.rebuildOverlayBounds();

    if (prevTopY === 0 && viewport.topY < 0 && this.rainDrops.length > 0) {
      for (const d of this.rainDrops) {
        d.x = Math.random() * (this.viewportWidth + 140);
        d.y = this.rainTopY + Math.random() * (d.groundY - this.rainTopY);
      }
    }
  }

  private rebuildOverlayBounds() {
    const bleed = GAME_CONSTANTS.bleed;

    this.rainMask
      .clear()
      .rect(
        -bleed,
        this.rainTopY - bleed,
        this.viewportWidth + bleed * 2,
        this.rainBottomY - this.rainTopY + bleed + 4
      )
      .fill(0xffffff);

    this.skyFlashGraphic
      .clear()
      .rect(
        -bleed,
        this.rainTopY - bleed,
        this.viewportWidth + bleed * 2,
        this.viewportHeight + bleed * 2
      )
      .fill(0xcfe6ff);

    this.ambientLightningGraphic
      .clear()
      .rect(
        -bleed,
        this.rainTopY - bleed,
        this.viewportWidth + bleed * 2,
        this.viewportHeight + bleed * 2
      )
      .fill(0xdceeff);

    this.hitFlashGraphic
      .clear()
      .rect(
        -bleed,
        this.rainTopY - bleed,
        this.viewportWidth + bleed * 2,
        this.viewportHeight + bleed * 2
      )
      .fill(0xcc1111);
  }

  spawnDust(x: number, y: number, count = 7, heavy = false) {
    for (let i = 0; i < count; i++) {
      const radius = heavy ? 4 + Math.random() * 6 : 2.5 + Math.random() * 4;
      const g = new Graphics();
      const color = Math.random() > 0.4 ? 0xd2cbb8 : 0x9b9586;
      g.circle(0, 0, radius).fill({ color, alpha: 0.85 });
      g.position.set(
        x + (Math.random() - 0.5) * (heavy ? 36 : 22),
        y + (Math.random() - 0.5) * 6
      );

      this.container.addChild(g);
      this.particles.push({
        graphic: g,
        vx: (Math.random() - 0.65) * (heavy ? 6.5 : 4.2),
        vy: -(1.2 + Math.random() * (heavy ? 4.2 : 2.6)),
        gravity: 0.14,
        life: 0,
        maxLife: heavy ? 320 + Math.random() * 180 : 220 + Math.random() * 140,
        growSpeed: 0.025,
      });
    }
  }

  spawnDoubleJumpRing(x: number, y: number) {
    const ring = new Graphics();
    ring.position.set(x, y);
    this.container.addChild(ring);

    this.rings.push({
      graphic: ring,
      life: 0,
      maxLife: 240,
      maxRadiusX: 48,
      maxRadiusY: 16,
    });

    // Bright air sparks under feet
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const g = new Graphics();
      const color = i % 2 === 0 ? 0xffe066 : 0x8be9fd;
      g.circle(0, 0, 2.5 + Math.random() * 2).fill({ color, alpha: 0.95 });
      g.position.set(x, y);
      this.container.addChild(g);

      this.particles.push({
        graphic: g,
        vx: Math.cos(angle) * (2.6 + Math.random() * 2),
        vy: Math.sin(angle) * 1.1 + 0.8,
        gravity: 0.08,
        life: 0,
        maxLife: 210 + Math.random() * 90,
        growSpeed: -0.02,
      });
    }
  }

  spawnFastFallTrail(x: number, y: number) {
    for (let i = 0; i < 5; i++) {
      const g = new Graphics();
      g.rect(-1.5, -8, 3, 16).fill({ color: 0xe6f7ff, alpha: 0.75 });
      g.position.set(x + (Math.random() - 0.5) * 30, y - Math.random() * 24);
      this.container.addChild(g);

      this.particles.push({
        graphic: g,
        vx: -1.5,
        vy: -(1.5 + Math.random() * 2.5),
        gravity: 0,
        life: 0,
        maxLife: 160 + Math.random() * 70,
        growSpeed: 0,
      });
    }
  }

  triggerShake(intensity = 12, durationMs = 280) {
    // Do not overwrite a stronger active impact shake with a weak rumble
    if (this.shakeTimeRemaining > 0 && this.shakeIntensity > intensity) {
      return;
    }
    this.shakeIntensity = intensity;
    this.shakeDuration = durationMs;
    this.shakeTimeRemaining = durationMs;
  }

  triggerHitFlash() {
    this.flashAlpha = 0.45;
    this.hitFlashGraphic.alpha = this.flashAlpha;
  }

  setLightningEnabled(enabled: boolean) {
    this.lightningEnabled = enabled;
    if (!enabled) {
      this.lightningActive = false;
      this.skyFlashGraphic.alpha = 0;
      this.ambientLightningGraphic.alpha = 0;
      this.lightningBoltGraphic.clear();
    }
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
    const targetCount =
      this.rainLevel <= 0.01 ? 0 : Math.round(16 + this.rainLevel * 155);

    while (this.rainDrops.length < targetCount) {
      this.rainDrops.push({
        x: Math.random() * (this.viewportWidth + 140),
        y:
          this.rainTopY +
          Math.random() * (this.rainBottomY - this.rainTopY),
        baseLength: 12 + Math.random() * 9,
        baseSpeed: 10 + Math.random() * 5.5,
        groundY: 534 + Math.random() * 26,
      });
    }
    if (this.rainDrops.length > targetCount) {
      this.rainDrops.length = targetCount;
    }

    if (targetCount === 0) {
      this.rainGraphic.clear();
      this.rainSplashes = [];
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
    this.lightningSegments = this.generateLightningBolt(intensity);

    if (intensity >= 0.65) {
      this.triggerShake(1.6 + intensity * 2.2, 160);
    }

    this.onLightningStrike?.(intensity);
  }

  private generateLightningBolt(intensity: number): BoltSegment[] {
    const segments: BoltSegment[] = [];
    const startX =
      this.viewportWidth * (0.14 + Math.random() * 0.72);
    const startY = this.rainTopY - GAME_CONSTANTS.bleed;
    const endY = 230 + Math.random() * 140;
    const steps = 8 + Math.floor(Math.random() * 5);
    const stepY = (endY - startY) / steps;

    let cx = startX;
    let cy = startY;

    for (let i = 0; i < steps; i++) {
      const nx = cx + (Math.random() - 0.5) * 58;
      const ny = cy + stepY * (0.85 + Math.random() * 0.3);
      segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, branch: false });

      // Occasional jagged sub-forks on medium/strong strikes
      if (i >= 1 && i < steps - 2 && Math.random() < 0.28 + intensity * 0.25) {
        let bx = nx;
        let by = ny;
        const dir = Math.random() > 0.5 ? 1 : -1;
        const forkSteps = 2 + Math.floor(Math.random() * 2);
        for (let f = 0; f < forkSteps; f++) {
          const fnx = bx + dir * (16 + Math.random() * 26);
          const fny = by + 20 + Math.random() * 28;
          segments.push({ x1: bx, y1: by, x2: fnx, y2: fny, branch: true });
          bx = fnx;
          by = fny;
        }
      }

      cx = nx;
      cy = ny;
    }

    return segments;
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
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += deltaMS;

      if (p.life >= p.maxLife) {
        this.container.removeChild(p.graphic);
        p.graphic.destroy();
        this.particles.splice(i, 1);
        continue;
      }

      const progress = p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.graphic.x += (p.vx - worldSpeed * 0.25) * dt;
      p.graphic.y += p.vy * dt;
      p.graphic.alpha = 1 - progress;

      if (p.growSpeed !== 0) {
        const nextScale = Math.max(0.1, p.graphic.scale.x + p.growSpeed * dt);
        p.graphic.scale.set(nextScale);
      }
    }
  }

  private updateRings(deltaMS: number) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += deltaMS;

      if (r.life >= r.maxLife) {
        this.container.removeChild(r.graphic);
        r.graphic.destroy();
        this.rings.splice(i, 1);
        continue;
      }

      const progress = r.life / r.maxLife;
      const eased = 1 - (1 - progress) * (1 - progress);
      const rx = 8 + (r.maxRadiusX - 8) * eased;
      const ry = 3 + (r.maxRadiusY - 3) * eased;

      r.graphic.clear();
      r.graphic
        .ellipse(0, 0, rx, ry)
        .stroke({ color: 0xffe066, width: 3 * (1 - progress * 0.6), alpha: 1 - progress });
    }
  }

  private updateShake(deltaMS: number) {
    if (!this.shakeTarget) return;

    if (this.shakeTimeRemaining > 0) {
      this.shakeTimeRemaining = Math.max(0, this.shakeTimeRemaining - deltaMS);
      const decay = this.shakeTimeRemaining / this.shakeDuration;
      const mag = this.shakeIntensity * decay;
      this.shakeTarget.position.set(
        (Math.random() - 0.5) * 2 * mag,
        (Math.random() - 0.5) * 2 * mag
      );
    } else if (this.shakeTarget.x !== 0 || this.shakeTarget.y !== 0) {
      this.shakeTarget.position.set(0, 0);
    }
  }

  private updateFlash(deltaMS: number) {
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - deltaMS * 0.0014);
      this.hitFlashGraphic.alpha = this.flashAlpha;
    }
  }

  private updateRain(dt: number, deltaMS: number, worldSpeed: number) {
    // Smoothly ramp rain intensity so transitions feel organic
    const diff = this.targetRainLevel - this.rainLevel;
    if (Math.abs(diff) > 0.001) {
      this.rainLevel += diff * Math.min(1, 0.025 * dt);
      this.syncRainDropCount();
    } else if (this.rainLevel !== this.targetRainLevel) {
      this.rainLevel = this.targetRainLevel;
      this.syncRainDropCount();
    }

    if (this.rainDrops.length === 0 && this.rainSplashes.length === 0) return;

    const lvl = this.rainLevel;
    const speedFactor = 0.28 + lvl * 0.96;
    const lengthFactor = 0.34 + lvl * 0.86;
    const strokeWidth = 0.9 + lvl * 0.75;
    const dropAlpha = 0.22 + lvl * 0.26;
    const windX = -(0.6 + lvl * 4.2 + worldSpeed * (0.08 + lvl * 0.26));

    this.rainGraphic.clear();

    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      const vy = d.baseSpeed * speedFactor;
      const len = d.baseLength * lengthFactor;

      d.x += windX * dt;
      d.y += vy * dt;

      if (d.y > d.groundY) {
        // Spawn delicate sidewalk rain splash
        if (
          this.rainSplashes.length < 32 &&
          Math.random() < 0.2 + lvl * 0.32
        ) {
          this.rainSplashes.push({
            x: d.x,
            y: d.groundY,
            life: 0,
            maxLife: 110 + Math.random() * 70,
            maxWidth: 3 + lvl * 4.5,
          });
        }
        d.y = this.rainTopY - len - Math.random() * 24;
        d.x = Math.random() * (this.viewportWidth + 180);
      } else if (d.x < -30) {
        d.x = this.viewportWidth + 20;
      }

      const endY = Math.min(d.groundY, d.y + len);
      if (endY <= this.rainTopY) continue;

      const startY = Math.max(this.rainTopY, d.y);
      const ratio = (endY - startY) / Math.max(1, len);
      const dx = (windX / Math.max(vy, 1)) * len * ratio;

      this.rainGraphic
        .moveTo(d.x, startY)
        .lineTo(d.x + dx, endY)
        .stroke({
          color: 0xd0e4f2,
          width: strokeWidth,
          alpha: dropAlpha,
        });
    }

    // Draw & advance tiny sidewalk splashes
    for (let i = this.rainSplashes.length - 1; i >= 0; i--) {
      const s = this.rainSplashes[i];
      s.life += deltaMS;
      s.x -= worldSpeed * 0.5 * dt;

      if (s.life >= s.maxLife) {
        this.rainSplashes.splice(i, 1);
        continue;
      }

      const p = s.life / s.maxLife;
      const r = s.maxWidth * p;
      const alpha = (1 - p) * (0.3 + lvl * 0.28);

      this.rainGraphic
        .moveTo(s.x - r, s.y)
        .lineTo(s.x + r, s.y)
        .stroke({ color: 0xd0e4f2, width: 1.1, alpha });
    }
  }

  private updateLightning(deltaMS: number) {
    if (this.lightningEnabled && !this.lightningActive) {
      this.nextLightningMs -= deltaMS;
      if (this.nextLightningMs <= 0) {
        this.triggerLightning();
        // Shorter intervals as storm intensifies
        const minGap = 9500 - this.rainLevel * 6000; // 9.5s -> 3.5s
        const randSpan = 6000 - this.rainLevel * 2800; // +6s -> +3.2s
        this.nextLightningMs = Math.max(2800, minGap + Math.random() * randSpan);
      }
    }

    if (!this.lightningActive) return;

    this.lightningElapsedMs += deltaMS;
    if (this.lightningElapsedMs >= this.lightningDurationMs) {
      this.lightningActive = false;
      this.skyFlashGraphic.alpha = 0;
      this.ambientLightningGraphic.alpha = 0;
      this.lightningBoltGraphic.clear();
      return;
    }

    const t = this.lightningElapsedMs / this.lightningDurationMs;
    // Realistic double-pulse flicker envelope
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

    // Draw jagged sky bolt behind buildings during the bright peaks
    this.lightningBoltGraphic.clear();
    if (strength > 0.12 && this.lightningSegments.length > 0) {
      for (const seg of this.lightningSegments) {
        const coreWidth = seg.branch ? 1.5 : 2.6;
        const glowWidth = seg.branch ? 4.5 : 8;

        this.lightningBoltGraphic
          .moveTo(seg.x1, seg.y1)
          .lineTo(seg.x2, seg.y2)
          .stroke({
            color: 0x7dbdff,
            width: glowWidth,
            alpha: Math.min(0.45, strength * 0.45),
          });

        this.lightningBoltGraphic
          .moveTo(seg.x1, seg.y1)
          .lineTo(seg.x2, seg.y2)
          .stroke({
            color: 0xf2f8ff,
            width: coreWidth,
            alpha: Math.min(0.95, strength * 0.98),
          });
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      this.container.removeChild(p.graphic);
      p.graphic.destroy();
    }
    this.particles = [];

    for (const r of this.rings) {
      this.container.removeChild(r.graphic);
      r.graphic.destroy();
    }
    this.rings = [];

    this.shakeTimeRemaining = 0;
    if (this.shakeTarget) {
      this.shakeTarget.position.set(0, 0);
    }

    this.flashAlpha = 0;
    this.hitFlashGraphic.alpha = 0;
    this.lightningActive = false;
    this.skyFlashGraphic.alpha = 0;
    this.ambientLightningGraphic.alpha = 0;
    this.lightningBoltGraphic.clear();
    this.nextLightningMs = 6500 + Math.random() * 4500;
  }
}
