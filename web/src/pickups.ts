import type { Hero } from './hero';
import type { ComboTracker, GameSession } from './session';
import type { PickupType } from './types';

export interface PickupContext {
  hero: Hero;
  session: GameSession;
  combo: ComboTracker;
  addTrauma: (amount: number) => void;
  playSound: (name: string) => void;
}

/**
 * Applies one source pickup rule and returns a newly reached combo tier, if any.
 * Kept separate from the render/input layers so the scoring rules can be tested.
 */
export function collectPickup(type: PickupType, ctx: PickupContext): string | null {
  const { hero, session, combo, addTrauma, playSound } = ctx;
  switch (type) {
    case 'ripe': {
      session.collectBanana(true);
      const tier = combo.addTrick(2);
      session.addStreak();
      session.addPickupBonus(combo.calculateScore(100));
      playSound('score_ring_ripe.wav');
      return tier;
    }
    case 'banana': {
      session.collectBanana(false);
      const tier = combo.addTrick(1);
      session.addStreak();
      session.addPickupBonus(combo.calculateScore(50));
      playSound('score_ring.wav');
      return tier;
    }
    case 'coin':
      session.addCoin(1);
      session.addPickupBonus(combo.calculateScore(25));
      playSound('coin.wav');
      return null;
    case 'pepper': {
      hero.makeInvincible(8);
      const tier = combo.addTrick(3);
      addTrauma(0.4);
      session.addPickupBonus(combo.calculateScore(200));
      playSound('bloopy.wav');
      playSound('score_ring_pepper.wav');
      return tier;
    }
    case 'gem': {
      session.addCoin(5);
      const tier = combo.addTrick(2);
      session.addStreak();
      session.addPickupBonus(combo.calculateScore(150));
      playSound('coin.wav');
      return tier;
    }
    default:
      return null;
  }
}
