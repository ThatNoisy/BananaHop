import { describe, expect, it } from 'vitest';
import { ComboTracker, GameSession } from '../src/session';

describe('GameSession scoring', () => {
  it('scores one point per 25 pixels and keeps the best score', () => {
    const session = new GameSession();
    session.setSavedStats(10, 4, 2, 8);
    session.resetRun();
    session.addDistance(50);
    expect(session.score).toBe(2);
    session.addPickupBonus(8);
    expect(session.score).toBe(10);
    expect(session.highScore).toBe(10);
    session.endRun();
    expect(session.highScore).toBe(10);
  });

  it('banks bananas and coins', () => {
    const session = new GameSession();
    session.collectBanana(false);
    session.collectBanana(true);
    session.addCoin(5);
    expect(session.bananas).toBe(2);
    expect(session.ripeBananas).toBe(1);
    expect(session.coins).toBe(8);
    expect(session.totalCoins).toBe(8);
    expect(session.totalBananas).toBe(2);
  });

  it('spends only banked coins', () => {
    const session = new GameSession();
    session.setSavedStats(0, 50, 0, 0);
    expect(session.spendCoins(50)).toBe(true);
    expect(session.totalCoins).toBe(0);
    expect(session.spendCoins(1)).toBe(false);
  });
});

describe('ComboTracker', () => {
  it('reaches the documented multiplier tiers and resets on a break', () => {
    const combo = new ComboTracker();
    expect(combo.addTrick(2)).toBe('NICE!');
    expect(combo.multiplier).toBeCloseTo(1.3);
    for (let i = 0; i < 10; i += 1) combo.addTrick(1);
    expect(combo.count).toBe(12);
    expect(combo.multiplier).toBeCloseTo(2.8);
    expect(combo.calculateScore(100)).toBe(280);
    combo.breakCombo();
    expect(combo.count).toBe(0);
    expect(combo.multiplier).toBe(1);
  });

  it('expires after the combo window', () => {
    const combo = new ComboTracker();
    combo.addTrick(1);
    combo.update(2.49);
    expect(combo.count).toBe(1);
    combo.update(0.02);
    expect(combo.count).toBe(0);
  });
});
