import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { getUnitDefinition, sellUnit } from '@ball/engine';
import type { Race, Class } from '@ball/engine';

// ── Race & Class Icons ──────────────────────────────
const RACE_ICONS: Record<Race, string> = {
  Human: '\u{1F9D1}', Elf: '\u{1F9DD}', Undead: '\u{1F480}',
  Orc: '\u{1F479}', Beast: '\u{1F43A}',
};
const RACE_COLORS: Record<Race, string> = {
  Human: '#3498db', Elf: '#2ecc71', Undead: '#9b59b6',
  Orc: '#e74c3c', Beast: '#e67e22',
};
const CLASS_ICONS: Record<Class, string> = {
  Warrior: '⚔️', Tank: '\u{1F6E1}️', Assassin: '\u{1F5E1}️',
  Mage: '\u{1F52E}', Healer: '\u{1F49A}', Archer: '\u{1F3F9}️',
};

interface Props {
  onRemoveUnit: (unitId: string) => void;
}

export default function UnitInfoPanel({ onRemoveUnit }: Props) {
  const gameState = useGameStore((s) => s.gameState);
  const setGameState = useGameStore((s) => s.setGameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  const selectUnit = useBoardStore((s) => s.selectUnit);
  if (!gameState || !selectedUnitId) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const unit = [...human.board, ...human.bench].find(u => u.id === selectedUnitId);
  if (!unit) return null;

  const def = getUnitDefinition(unit.definitionId);
  if (!def) return null;

  const isOnBoard = human.board.some(u => u.id === unit.id);

  const handleSell = () => {
    const updated = sellUnit(human, unit.id);
    const newState = {
      ...gameState,
      players: gameState.players.map(p => p.id === human.id ? updated : p),
    };
    selectUnit(null);
    setGameState(newState);
  };

  const handleRemoveFromBoard = () => {
    onRemoveUnit(unit.id);
    selectUnit(null);
  };

  return (
    <div style={{ padding: 12, background: '#16213e', borderRadius: 8, marginBottom: 8 }}>
      <h3 style={{ color: '#e94560', marginBottom: 8 }}>{def.name}</h3>
      <div style={{ fontSize: 12, lineHeight: 1.8 }}>
        <div>Race: <span style={{ color: RACE_COLORS[def.race] }}>{RACE_ICONS[def.race]} {def.race}</span></div>
        <div>Class: {CLASS_ICONS[def.class]} <strong>{def.class}</strong></div>
        <div>Cost: <span style={{ color: '#ffd700' }}>💰{def.cost}</span></div>
        <div>Star: {'⭐'.repeat(unit.starLevel)}</div>
        <div>HP: {unit.currentHp}/{unit.maxHp}</div>
        <div>Attack: {unit.attackDamage}</div>
        <div>Armor: {unit.armor}</div>
        <div>Speed: {unit.attackSpeed}/s</div>
        <div>Range: {unit.attackRange} hex</div>
        {def.ability && (
          <div style={{ marginTop: 4, padding: 4, background: '#0f3460', borderRadius: 4 }}>
            <strong>{def.ability.name}</strong>: {def.ability.description}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        {isOnBoard && (
          <button
            onClick={handleRemoveFromBoard}
            style={{ padding: '4px 12px', background: '#f39c12', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
          >
            To Bench
          </button>
        )}
        <button
          onClick={handleSell}
          style={{ padding: '4px 12px', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
        >
          Sell ({def.cost * unit.starLevel}g)
        </button>
      </div>
    </div>
  );
}
