import { Container, Graphics } from "pixi.js";
import { GAME_CONSTANTS } from "../constants";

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
  length: number;
  speed: number;
};

export class EffectsManager {
  public container = new Container();
  public overlayContainer = new Container();

  private particles: Particle[] = [];
  private rings: ShockwaveRing[] = [];
  private rainDrops: RainDrop[] = [];
  private rainGraphic = new Graphics();
  private rainMask = new Graphics();
  private hitFlashGraphic = new Graphics();
  private rainIntensity = 0;

  private readonly rainTopY = 0;
  private readonly rainBottomY = 556;

  private shakeTarget: Container | null = null;
  private shakeTimeRemaining = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;

  private flashAlpha = 0;

  init(shakeTarget: Container) {
    this.shakeTarget = shakeTarget;

    this.rainGraphic.eventMode = "none";
    this.container.eventMode = "none";
    this.overlayContainer.eventMode = "none";

    this.rainMask
      .rect(
        0,
        this.rainTopY,
        GAME_CONSTANTS.width,
        this.rainBottomY - this.rainTopY
      )
      .fill(0xffffff);
    this.rainGraphic.mask = this.rainMask;

    this.hitFlashGraphic
      .rect(0, 0, GAME_CONSTANTS.width, GAME_CONSTANTS.height)
      .fill(0xcc1111);
    this.hitFlashGraphic.alpha = 0;

    this.overlayContainer.addChild(
      this.rainMask,
      this.rainGraphic,
      this.hitFlashGraphic
    );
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
    this.shakeIntensity = intensity;
    this.shakeDuration = durationMs;
    this.shakeTimeRemaining = durationMs;
  }

  triggerHitFlash() {
    this.flashAlpha = 0.45;
    this.hitFlashGraphic.alpha = this.flashAlpha;
  }

  setRainIntensity(level: number) {
    const clamped = Math.max(0, Math.min(3, Math.floor(level)));
    if (clamped === this.rainIntensity) return;
    this.rainIntensity = clamped;

    const targetCount = clamped * 35;
    while (this.rainDrops.length < targetCount) {
      this.rainDrops.push({
        x: Math.random() * GAME_CONSTANTS.width,
        y:
          this.rainTopY +
          Math.random() * (this.rainBottomY - this.rainTopY),
        length: 12 + Math.random() * 14,
        speed: 12 + Math.random() * 8,
      });
    }
    if (this.rainDrops.length > targetCount) {
      this.rainDrops.length = targetCount;
    }

    if (targetCount === 0) {
      this.rainGraphic.clear();
    }
  }

  update(dt: number, deltaMS: number, worldSpeed = 0) {
    this.updateParticles(dt, deltaMS, worldSpeed);
    this.updateRings(deltaMS);
    this.updateShake(deltaMS);
    this.updateFlash(deltaMS);
    this.updateRain(dt, worldSpeed);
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

  private updateRain(dt: number, worldSpeed: number) {
    if (this.rainDrops.length === 0) return;

    const windX = -(3.5 + worldSpeed * 0.35);
    this.rainGraphic.clear();

    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      d.x += windX * dt;
      d.y += d.speed * dt;

      if (d.y > this.rainBottomY) {
        d.y = this.rainTopY - d.length;
        d.x = Math.random() * (GAME_CONSTANTS.width + 180);
      } else if (d.x < -30) {
        d.x = GAME_CONSTANTS.width + 20;
      }

      const endY = Math.min(this.rainBottomY, d.y + d.length);
      if (endY <= this.rainTopY) continue;

      const startY = Math.max(this.rainTopY, d.y);
      const ratio = (endY - startY) / d.length;
      const dx = windX * 0.7 * ratio;

      this.rainGraphic
        .moveTo(d.x, startY)
        .lineTo(d.x + dx, endY)
        .stroke({
          color: 0xcbe4ff,
          width: 1.4,
          alpha: 0.22 + this.rainIntensity * 0.07,
        });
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
    this.setRainIntensity(0);
  }
}
