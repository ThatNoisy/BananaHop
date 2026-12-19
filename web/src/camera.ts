export class CameraController {
  baseLookaheadFactor = 0.08;
  maxLookaheadX = 35;
  springStiffness = 12;
  traumaDecay = 1.8;
  maxShakeOffset = 12;
  maxShakeAngle = 0.035;

  trauma = 0;
  offsetX = 0;
  offsetY = 0;
  angle = 0;
  hitStopTimer = 0;

  private targetLookaheadX = 0;
  private lookaheadX = 0;
  private lookaheadVelocity = 0;
  private noiseSeed = 0;
  private reducedMotion = false;

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  reset(): void {
    this.trauma = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.angle = 0;
    this.hitStopTimer = 0;
    this.targetLookaheadX = 0;
    this.lookaheadX = 0;
    this.lookaheadVelocity = 0;
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  triggerHitStop(duration: number): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  consumeHitStop(dt: number): boolean {
    if (this.hitStopTimer <= 0) return false;
    this.hitStopTimer -= dt;
    return true;
  }

  update(dt: number, currentSpeed: number, baseSpeed: number): void {
    const speedDelta = Math.max(0, currentSpeed - baseSpeed);
    this.targetLookaheadX = Math.min(this.maxLookaheadX, speedDelta * this.baseLookaheadFactor);
    const springForce = (this.targetLookaheadX - this.lookaheadX) * this.springStiffness;
    this.lookaheadVelocity += springForce * dt;
    this.lookaheadVelocity *= Math.exp(-8 * dt);
    this.lookaheadX += this.lookaheadVelocity * dt;

    let shakeX = 0;
    let shakeY = 0;
    let shakeRot = 0;
    if (this.trauma > 0.0001 && !this.reducedMotion) {
      const intensity = this.trauma * this.trauma;
      this.noiseSeed += dt * 32;
      shakeX = (Math.sin(this.noiseSeed * 17.1) + Math.cos(this.noiseSeed * 29.3)) * 0.5;
      shakeY = (Math.cos(this.noiseSeed * 21.7) + Math.sin(this.noiseSeed * 37.5)) * 0.5;
      shakeRot = Math.sin(this.noiseSeed * 43.9);
      shakeX *= this.maxShakeOffset * intensity;
      shakeY *= this.maxShakeOffset * intensity;
      shakeRot *= this.maxShakeAngle * intensity;
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
    }

    this.offsetX = -this.lookaheadX + shakeX;
    this.offsetY = shakeY;
    this.angle = shakeRot;
  }
}
