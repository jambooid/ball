import { createInitialState, transition, generateShop, aiTakeTurn } from '@ball/engine';
import type { GameState } from '@ball/engine';

interface Props { onStart: (state: GameState) => void; }

export default function LobbyScreen({ onStart }: Props) {
  const handleStart = () => {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    state = { ...state, shop: generateShop(state.players[0]) };
    state = { ...state, players: state.players.map(p => !p.isHuman ? aiTakeTurn(p) : p) };
    onStart(state);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 24 }}>
      <h1 style={{ fontSize: 48, color: '#e94560' }}>Auto Chess</h1>
      <p style={{ color: '#aaa', maxWidth: 400, textAlign: 'center' }}>Build your army, trigger synergies, and defeat 4 AI opponents on a 7×7 hexagonal battlefield.</p>
      <div style={{ color: '#aaa', fontSize: 14, marginTop: 16 }}>
        <p>⚔️ 30+ unique units across 5 races and 6 classes</p>
        <p>🔷 Hex grid board — positioning matters</p>
        <p>🤖 4 AI opponents with distinct personas</p>
        <p>💰 Full economy: gold, interest, streaks, leveling</p>
      </div>
      <button onClick={handleStart} style={{ padding: '16px 48px', fontSize: 20, fontWeight: 'bold', background: '#e94560', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', marginTop: 16 }}>
        Start Game
      </button>
    </div>
  );
}
