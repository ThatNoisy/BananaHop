import { describe, expect, it } from 'vitest';
import { Hero } from '../src/hero';
import { collectPickup } from '../src/pickups';
import { ComboTracker, GameSession } from '../src/session';

function context() {
  const session = new GameSession();
  const combo = new ComboTracker();
  const hero = new Hero(() => undefined);
  const sounds: string[] = [];
  return {
    session,
    combo,
    hero,
    sounds,
    ctx: {
      session,
      combo,
      hero,
      addTrauma: () => undefined,
      playSound: (name: string) => sounds.push(name),
    },
  };
}

describe('pickup rules', () => {
  it('gives a banana a coin, combo step and bonus', () => {
    const { session, combo, sounds, ctx } = context();
    const tier = collectPickup('banana', ctx);
    expect(session.bananas).toBe(1);
    expect(session.coins).toBe(1);
    expect(combo.count).toBe(1);
    expect(session.bonusScore).toBe(57);
    expect(tier).toBeNull();
    expect(sounds).toEqual(['score_ring.wav']);
  });

  it('gives a ripe banana two coins and a tier', () => {
    const { session, combo, ctx } = context();
    const tier = collectPickup('ripe', ctx);
    expect(session.ripeBananas).toBe(1);
    expect(session.coins).toBe(2);
    expect(combo.count).toBe(2);
    expect(tier).toBe('NICE!');
  });

  it('starts the eight-second pepper boost', () => {
    const { hero, session, sounds, ctx } = context();
    collectPickup('pepper', ctx);
    expect(hero.isInvincible).toBe(true);
    expect(hero.invincibleTimer).toBe(8);
    expect(session.bonusScore).toBe(290);
    expect(sounds).toEqual(['bloopy.wav', 'score_ring_pepper.wav']);
  });

  it('gives a gem five coins and a streak', () => {
    const { session, ctx } = context();
    collectPickup('gem', ctx);
    expect(session.coins).toBe(5);
    expect(session.streak).toBe(1);
    expect(session.bonusScore).toBe(195);
  });
});
