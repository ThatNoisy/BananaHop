export class ComboTracker {
  static readonly MAX_COMBO_TIME = 2.5;
  static readonly MAX_MULTIPLIER = 5;

  count = 0;
  multiplier = 1;
  timeRemaining = 0;
  private lastTier = 0;

  reset(): void {
    this.count = 0;
    this.multiplier = 1;
    this.timeRemaining = 0;
    this.lastTier = 0;
  }

  addTrick(basePoints = 1): string | null {
    this.count += basePoints;
    this.timeRemaining = ComboTracker.MAX_COMBO_TIME;
    this.multiplier = Math.min(ComboTracker.MAX_MULTIPLIER, 1 + this.count * 0.15);
    const tier = ComboTracker.tierIndex(this.count);
    if (tier > this.lastTier) {
      this.lastTier = tier;
      return ComboTracker.tierName(tier);
    }
    return null;
  }

  update(dt: number): void {
    if (this.count <= 0) return;
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) this.breakCombo();
  }

  breakCombo(): void {
    this.reset();
  }

  calculateScore(rawScore: number): number {
    return Math.round(rawScore * this.multiplier);
  }

  static tierIndex(count: number): number {
    if (count >= 25) return 5;
    if (count >= 15) return 4;
    if (count >= 10) return 3;
    if (count >= 5) return 2;
    if (count >= 2) return 1;
    return 0;
  }

  static tierName(tier: number): string {
    switch (tier) {
      case 5: return 'UNSTOPPABLE!';
      case 4: return 'AMAZING!';
      case 3: return 'SUPER!';
      case 2: return 'GREAT!';
      case 1: return 'NICE!';
      default: return '';
    }
  }
}

export class GameSession {
  static readonly PIXELS_PER_DISTANCE_POINT = 25;

  score = 0;
  distanceScore = 0;
  bonusScore = 0;
  distanceTraveled = 0;
  highScore = 0;
  previousHighScore = 0;
  coins = 0;
  totalCoins = 0;
  streak = 0;
  longestStreak = 0;
  recordStreak = 0;
  bananas = 0;
  ripeBananas = 0;
  totalBananas = 0;
  comboTime = 0;

  setSavedStats(highScore: number, totalCoins: number, recordStreak: number, totalBananas: number): void {
    this.highScore = Math.max(0, highScore);
    this.previousHighScore = this.highScore;
    this.totalCoins = Math.max(0, totalCoins);
    this.recordStreak = Math.max(0, recordStreak);
    this.totalBananas = Math.max(0, totalBananas);
  }

  resetRun(): void {
    this.previousHighScore = this.highScore;
    this.distanceTraveled = 0;
    this.distanceScore = 0;
    this.bonusScore = 0;
    this.score = 0;
    this.coins = 0;
    this.bananas = 0;
    this.ripeBananas = 0;
    this.streak = 0;
    this.longestStreak = 0;
    this.comboTime = 0;
  }

  addDistance(deltaPixels: number): void {
    if (deltaPixels <= 0) return;
    this.distanceTraveled += deltaPixels;
    const next = Math.floor(this.distanceTraveled / GameSession.PIXELS_PER_DISTANCE_POINT);
    if (next !== this.distanceScore) {
      this.distanceScore = next;
      this.recalculate();
    }
  }

  addPickupBonus(amount: number): void {
    if (amount <= 0) return;
    this.bonusScore += amount;
    this.recalculate();
  }

  private recalculate(): void {
    const next = this.distanceScore + this.bonusScore;
    if (next !== this.score) {
      this.score = next;
      if (this.score > this.highScore) this.highScore = this.score;
    }
  }

  addCoin(count = 1): void {
    if (count <= 0) return;
    this.coins += count;
    this.totalCoins += count;
  }

  collectBanana(ripe: boolean): void {
    if (ripe) {
      this.ripeBananas += 1;
      this.bananas += 1;
      this.totalBananas += 1;
      this.addCoin(2);
    } else {
      this.bananas += 1;
      this.totalBananas += 1;
      this.addCoin(1);
    }
  }

  addStreak(): void {
    this.streak += 1;
    this.comboTime = 4;
    this.longestStreak = Math.max(this.longestStreak, this.streak);
  }

  resetStreak(): void {
    if (this.streak === 0) return;
    this.streak = 0;
    this.comboTime = 0;
  }

  updateComboTimer(dt: number): void {
    if (this.streak <= 0) return;
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.resetStreak();
  }

  endRun(): void {
    this.highScore = Math.max(this.highScore, this.score);
    this.recordStreak = Math.max(this.recordStreak, this.longestStreak);
  }

  isNewHighScore(): boolean {
    return this.score > this.previousHighScore && this.score > 0;
  }

  spendCoins(cost: number): boolean {
    if (cost < 0 || this.totalCoins < cost) return false;
    this.totalCoins -= cost;
    return true;
  }
}
