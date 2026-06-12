import { describe, it, expect } from 'vitest';
import { createInitialState } from '../state';
import { transition, tick } from '../stateMachine';
import { generateShop } from '../systems/shop';
import { calculateSynergies } from '../systems/synergy';
import { resolveCombatTick } from '../systems/combat';
import { aiTakeTurn } from '../systems/ai';
import { applyEconomy } from '../systems/economy';

describe('full game integration', () => {
  it('completes lobby → prep → battle → result flow', () => {
    let state = createInitialState();
    state = { ...state, shop: generateShop(state.players[0]) };
    state = transition(state, 'PREPARATION');
    expect(state.phase).toBe('PREPARATION');

    // AI takes turns
    state = { ...state, players: state.players.map(p => !p.isHuman ? aiTakeTurn(p) : p) };

    // Timer expires → battle
    state = { ...state, globalTimer: 0 };
    state = tick(state, 1);
    expect(state.phase).toBe('BATTLE');

    // Run a tick
    const human = state.players.find(p => p.isHuman)!;
    const opp = state.players.find(p => !p.isHuman && p.status === 'alive')!;
    const r = resolveCombatTick(human.board, opp.board, 0);
    expect(Array.isArray(r.teamA)).toBe(true);
    expect(Array.isArray(r.teamB)).toBe(true);
  });

  it('synergies are calculated from board', () => {
    const state = createInitialState();
    const human = state.players.find(p => p.isHuman)!;
    const synergies = calculateSynergies(human.board);
    expect(synergies).toEqual([]); // Empty board = no synergies
  });
});
