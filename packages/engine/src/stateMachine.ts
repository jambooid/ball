import type { GamePhase, GameState } from './types';

// ─── Transition Table ──────────────────────────────────

const TRANSITIONS: Record<GamePhase, GamePhase[]> = {
  LOBBY: ['PREPARATION'],
  PREPARATION: ['BATTLE'],
  BATTLE: ['RESULT'],
  RESULT: ['PREPARATION', 'GAME_OVER'],
  GAME_OVER: [],
};

// ─── Phase Timers (ms) ────────────────────────────────

const PHASE_TIMERS: Partial<Record<GamePhase, number>> = {
  PREPARATION: 30000,
  RESULT: 3000,
};

const AUTO_TRANSITIONS: Partial<Record<GamePhase, GamePhase>> = {
  PREPARATION: 'BATTLE',
  RESULT: 'PREPARATION',
};

// ─── Validation ────────────────────────────────────────

export function isTransitionValid(from: GamePhase, to: GamePhase): boolean {
  const allowed = TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

// ─── Transition ────────────────────────────────────────

export function transition(state: GameState, to: GamePhase): GameState {
  // GAME_OVER guard: if only 1 player alive when entering RESULT, go to GAME_OVER
  if (to === 'RESULT') {
    const aliveCount = state.players.filter(p => p.status === 'alive').length;
    if (aliveCount <= 1) {
      return {
        ...state,
        phase: 'GAME_OVER',
        globalTimer: 0,
      };
    }
  }

  const timer = PHASE_TIMERS[to] ?? 0;
  const round = to === 'PREPARATION' ? state.round + 1 : state.round;

  return {
    ...state,
    phase: to,
    globalTimer: timer,
    round,
    battleTick: to === 'BATTLE' ? 0 : state.battleTick,
    battleEvents: to === 'BATTLE' ? [] : state.battleEvents,
  };
}

// ─── Tick ──────────────────────────────────────────────

export function tick(state: GameState, delta: number): GameState {
  let next = { ...state };

  // BATTLE phase: tick advances battleTick, no timer management
  if (next.phase === 'BATTLE') {
    next = { ...next, battleTick: next.battleTick + 1 };
    return next;
  }

  // Decrement globalTimer for timed phases
  if (next.globalTimer > 0) {
    next = { ...next, globalTimer: Math.max(0, next.globalTimer - delta) };
  }

  // Check auto-transition when timer expires and phase is not GAME_OVER (terminal)
  const autoTo = AUTO_TRANSITIONS[next.phase];
  if (autoTo && next.globalTimer <= 0) {
    next = transition(next, autoTo);
  }

  return next;
}
