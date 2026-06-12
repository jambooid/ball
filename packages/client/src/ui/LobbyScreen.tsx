import type { GameState } from '@ball/engine';

interface Props {
  onStart: (state: GameState) => void;
}

// Stub — full implementation in Task 21
export default function LobbyScreen({ onStart }: Props) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100vh', gap: 24,
    }}>
      <h1 style={{ fontSize: 48, color: '#e94560' }}>Auto Chess</h1>
      <p style={{ color: '#aaa', maxWidth: 400, textAlign: 'center' }}>
        Build your army, trigger synergies, and defeat 4 AI opponents
        on a 7×7 hexagonal battlefield.
      </p>
      <button
        onClick={() => {
          const { createInitialState, transition, generateShop, aiTakeTurn } = require('@ball/engine');
          let state = createInitialState();
          state = transition(state, 'PREPARATION');
          state = { ...state, shop: generateShop(state.players[0]) };
          state = { ...state, players: state.players.map((p: any) => !p.isHuman ? aiTakeTurn(p) : p) };
          onStart(state);
        }}
        style={{
          padding: '16px 48px', fontSize: 20, fontWeight: 'bold',
          background: '#e94560', color: '#fff', border: 'none',
          borderRadius: 8, cursor: 'pointer', marginTop: 16,
        }}
      >
        Start Game
      </button>
    </div>
  );
}
