import { describe, it, expect } from 'vitest';
import type { HexCoord, Race, Class, GamePhase, PlayerStatus } from '../types';

describe('type exports', () => {
  it('HexCoord has q and r', () => {
    const h: HexCoord = { q: 0, r: 2 };
    expect(h.q).toBe(0);
    expect(h.r).toBe(2);
  });

  it('Race and Class are string unions', () => {
    const race: Race = 'Human';
    const cls: Class = 'Warrior';
    expect(race).toBe('Human');
    expect(cls).toBe('Warrior');
  });

  it('GamePhase has all phases', () => {
    const phases: GamePhase[] = ['LOBBY', 'PREPARATION', 'BATTLE', 'RESULT', 'GAME_OVER'];
    expect(phases.length).toBe(5);
  });

  it('PlayerStatus has all statuses', () => {
    const statuses: PlayerStatus[] = ['alive', 'eliminated'];
    expect(statuses.length).toBe(2);
  });
});
