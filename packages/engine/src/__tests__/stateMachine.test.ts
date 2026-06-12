import { describe, it, expect } from 'vitest';
import { transition, isTransitionValid, tick } from '../stateMachine';
import { createInitialState } from '../state';

describe('isTransitionValid', () => {
  it('allows LOBBY -> PREPARATION', () => { expect(isTransitionValid('LOBBY', 'PREPARATION')).toBe(true); });
  it('allows PREPARATION -> BATTLE', () => { expect(isTransitionValid('PREPARATION', 'BATTLE')).toBe(true); });
  it('allows BATTLE -> RESULT', () => { expect(isTransitionValid('BATTLE', 'RESULT')).toBe(true); });
  it('allows RESULT -> PREPARATION', () => { expect(isTransitionValid('RESULT', 'PREPARATION')).toBe(true); });
  it('allows RESULT -> GAME_OVER', () => { expect(isTransitionValid('RESULT', 'GAME_OVER')).toBe(true); });
  it('rejects LOBBY -> BATTLE', () => { expect(isTransitionValid('LOBBY', 'BATTLE')).toBe(false); });
  it('rejects BATTLE -> LOBBY', () => { expect(isTransitionValid('BATTLE', 'LOBBY')).toBe(false); });
  it('rejects GAME_OVER -> PREPARATION', () => { expect(isTransitionValid('GAME_OVER', 'PREPARATION')).toBe(false); });
});

describe('tick', () => {
  it('decrements globalTimer each tick', () => {
    let state = createInitialState();
    state = { ...state, phase: 'PREPARATION', globalTimer: 30000 };
    state = tick(state, 16);
    expect(state.globalTimer).toBe(29984);
  });

  it('transitions PREPARATION to BATTLE when timer expires', () => {
    let state = { ...createInitialState(), phase: 'PREPARATION', globalTimer: 16 };
    state = tick(state, 16);
    expect(state.phase).toBe('BATTLE');
  });
});

describe('transition', () => {
  it('sets PREPARATION with 30s timer and increments round', () => {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    expect(state.phase).toBe('PREPARATION');
    expect(state.globalTimer).toBe(30000);
    expect(state.round).toBe(1);
  });

  it('sets BATTLE with tick 0 and cleared events', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = transition(state, 'BATTLE');
    expect(state.phase).toBe('BATTLE');
    expect(state.battleTick).toBe(0);
    expect(state.battleEvents).toEqual([]);
  });

  it('RESULT with only 1 alive player transitions to GAME_OVER', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = { ...state, players: state.players.map((p, i) => i === 0 ? { ...p, status: 'alive' as const } : { ...p, status: 'eliminated' as const }) };
    state = transition(state, 'RESULT');
    expect(state.phase).toBe('GAME_OVER');
  });
});
