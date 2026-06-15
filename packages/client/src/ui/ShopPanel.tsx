import { useGameStore } from '../stores/gameStore';
import { getUnitDefinition, buyUnit, rerollShop, transition, getLevelXpRequirement } from '@ball/engine';
import type { ShopSlot } from '@ball/engine';
import { useMemo } from 'react';

export default function ShopPanel() {
  const gameState = useGameStore((s) => s.gameState);
  const setGameState = useGameStore((s) => s.setGameState);

  const human = gameState?.players.find(p => p.isHuman);

  // Collect active synergy names for shop highlighting
  const activeSynergyNames = useMemo(() => {
    const names = new Set<string>();
    if (!human) return names;
    for (const s of human.synergies) {
      names.add(s.name);
    }
    return names;
  }, [human?.synergies]);

  if (!gameState || gameState.phase !== 'PREPARATION' || !human) return null;

  const handleBuy = (slotIndex: number) => {
    const result = buyUnit(human, gameState.shop, slotIndex);
    if (!result) return;
    const newState = {
      ...gameState,
      shop: result.shop.filter((s): s is ShopSlot => s !== null),
      players: gameState.players.map(p => p.id === human.id ? result.player : p),
    };
    setGameState(newState);
  };

  const handleReroll = () => {
    const result = rerollShop(human);
    if (!result) return;
    const newState = {
      ...gameState,
      shop: result.shop,
      players: gameState.players.map(p => p.id === human.id ? result.player : p),
    };
    setGameState(newState);
  };

  const handleBuyXp = () => {
    if (human.gold < 4) return;
    let { level, xp, xpToLevel } = human;
    xp += 4;
    while (xp >= xpToLevel && level < 10) {
      xp -= xpToLevel;
      level += 1;
      xpToLevel = getLevelXpRequirement(level);
    }
    setGameState({
      ...gameState,
      players: gameState.players.map(p =>
        p.id === human.id
          ? { ...p, gold: p.gold - 4, xp, level, xpToLevel }
          : p
      ),
    });
  };

  return (
    <div style={{ display: 'flex', gap: 8, padding: '8px 16px', background: '#0f3460', borderTop: '2px solid #333', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: 8, flex: 1 }}>
        {gameState.shop.map((slot, i) => {
          if (!slot || !slot.unit) {
            return <div key={i} style={{ width: 80, height: 100, background: '#16213e', borderRadius: 4 }} />;
          }
          const def = getUnitDefinition(slot.unit.definitionId);
          // Check if this unit's race or class matches any active synergy
          const matchesSynergy = activeSynergyNames.has(def?.race ?? '') || activeSynergyNames.has(def?.class ?? '');
          return (
            <div key={i} onClick={() => handleBuy(i)} style={{
              width: 80, padding: 8, background: '#16213e', borderRadius: 4,
              textAlign: 'center', cursor: 'pointer',
              border: matchesSynergy ? '2px solid #2ecc71' : '1px solid #333',
              boxShadow: matchesSynergy ? '0 0 8px rgba(46, 204, 113, 0.4)' : 'none',
              position: 'relative',
            }}>
              {matchesSynergy && (
                <div style={{
                  position: 'absolute', top: -2, right: -2,
                  background: '#2ecc71', color: '#000', fontSize: 8,
                  padding: '1px 4px', borderRadius: '0 4px 0 4px',
                  fontWeight: 'bold',
                }}>SYN</div>
              )}
              <div style={{ fontSize: 11, fontWeight: 'bold' }}>{def?.name ?? '?'}</div>
              <div style={{ fontSize: 10, color: '#aaa' }}>{def?.race} {def?.class}</div>
              <div style={{ fontSize: 9, color: '#ffd700' }}>{'⭐'.repeat(slot.unit.starLevel)}</div>
              <div style={{ fontSize: 12, color: '#ffd700', marginTop: 4 }}>💰{slot.cost}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 100 }}>
        <div style={{ color: '#ffd700', fontWeight: 'bold' }}>💰 {human.gold}g</div>
        <button onClick={handleReroll} style={{ padding: '6px 8px', background: '#16213e', color: '#eee', border: '1px solid #333', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>
          Reroll (2g)
        </button>
        <button onClick={handleBuyXp} style={{ padding: '6px 8px', background: '#16213e', color: '#eee', border: '1px solid #333', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}>
          Buy XP (4g)
        </button>
        <div style={{ fontSize: 11, color: '#aaa' }}>XP: {human.xp}/{human.xpToLevel} Lv.{human.level}</div>
        <button
          onClick={() => setGameState(transition(gameState, 'BATTLE'))}
          style={{ padding: '6px 8px', background: '#e94560', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12, marginTop: 4 }}
        >
          End Turn
        </button>
      </div>
    </div>
  );
}
