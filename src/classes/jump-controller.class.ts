export type JumpUpdateResult = {
  y: number;
  landed: boolean;
  wasFastFall: boolean;
  autoJumped: boolean;
};

export class JumpController {
  private jumpsUsed = 0;
  private jumpVelocity = 0;
  private isFastFalling = false;
  private jumpBufferRemainingMs = 0;

  private readonly maxJumps = 2;
  private readonly jumpBufferMs = 110;
  private readonly jumpCutMultiplier = 0.48;
  private readonly fastFallGravityMultiplier = 2.6;
  private readonly fastFallMinVelocity = 11;

  constructor(
    private readonly gravity: number,
    private readonly jumpStrength: number
  ) {}

  get isJumping() {
    return this.jumpsUsed > 0;
  }

  get fastFalling() {
    return this.isFastFalling;
  }

  /**
   * Attempts a jump. Returns 1 for first jump, 2 for double jump,
   * or 0 if no air jumps remain (buffering the input for landing).
   */
  jump(): number {
    if (this.jumpsUsed >= this.maxJumps) {
      this.jumpBufferRemainingMs = this.jumpBufferMs;
      return 0;
    }

    this.jumpsUsed++;
    this.isFastFalling = false;
    this.jumpBufferRemainingMs = 0;
    this.jumpVelocity = this.jumpStrength;
    return this.jumpsUsed;
  }

  /**
   * Cuts upward velocity when the jump button is released early
   * for variable jump height.
   */
  releaseJump() {
    if (this.jumpsUsed === 0) return;
    if (this.jumpVelocity < -3) {
      this.jumpVelocity *= this.jumpCutMultiplier;
    }
  }

  /**
   * Accelerates downward fall while airborne.
   */
  triggerFastFall(): boolean {
    if (this.jumpsUsed === 0 || this.isFastFalling) return false;
    this.isFastFalling = true;
    if (this.jumpVelocity < this.fastFallMinVelocity) {
      this.jumpVelocity = this.fastFallMinVelocity;
    }
    return true;
  }

  reset() {
    this.jumpsUsed = 0;
    this.jumpVelocity = 0;
    this.isFastFalling = false;
    this.jumpBufferRemainingMs = 0;
  }

  update(
    currentY: number,
    groundY: number,
    deltaTime = 1,
    deltaMS = 16.67
  ): JumpUpdateResult {
    if (this.jumpBufferRemainingMs > 0) {
      this.jumpBufferRemainingMs = Math.max(
        0,
        this.jumpBufferRemainingMs - deltaMS
      );
    }

    if (this.jumpsUsed === 0) {
      return {
        y: currentY,
        landed: false,
        wasFastFall: false,
        autoJumped: false,
      };
    }

    const dt = Math.min(Math.max(deltaTime, 0), 3);
    const effectiveGravity = this.isFastFalling
      ? this.gravity * this.fastFallGravityMultiplier
      : this.gravity;

    const nextY =
      currentY + this.jumpVelocity * dt + 0.5 * effectiveGravity * dt * dt;
    this.jumpVelocity += effectiveGravity * dt;

    if (nextY >= groundY) {
      const wasFastFall = this.isFastFalling;
      this.jumpsUsed = 0;
      this.jumpVelocity = 0;
      this.isFastFalling = false;

      if (this.jumpBufferRemainingMs > 0) {
        this.jumpBufferRemainingMs = 0;
        this.jumpsUsed = 1;
        this.jumpVelocity = this.jumpStrength;
        return {
          y: groundY,
          landed: true,
          wasFastFall,
          autoJumped: true,
        };
      }

      return {
        y: groundY,
        landed: true,
        wasFastFall,
        autoJumped: false,
      };
    }

    return {
      y: nextY,
      landed: false,
      wasFastFall: false,
      autoJumped: false,
    };
  }
}
