# Godot Migration Design Spec

> Status: DRAFT | Date: 2026-06-16

## 1. Motivation

Current web-based auto chess game (React + PixiJS + Vite) has limitations:
- **Graphics**: WebGL/Canvas 2D rendering is basic — no particle effects, shaders, or smooth animations
- **Distribution**: Browser-only, no standalone executable, no mobile support
- **UI feel**: HTML/CSS UI feels clunky compared to native game UIs

Goal: Migrate to Godot 4.x for native 2D rendering, desktop/mobile export, and richer visual effects.

## 2. Scope

**Full feature parity with existing TS codebase:**
- [x] 6-player auto chess (1 human + 5 AI)
- [x] Hex board with placement (own half during PREPARATION)
- [x] Shop: buy/sell/reroll + 3-star auto-combine + synergy highlight
- [x] Synergy system: race/class bonuses applied to combat copies
- [x] Combat: move/attack cooldowns, dodge, crit, attack speed bonus, damage floaters
- [x] Economy: base gold, interest, win/loss streak, XP/level-up
- [x] AI: 5 personas (aggressive/economy/balanced/synergy_hunter/flexible)
- [x] AI vs AI battles + opponent rotation
- [x] Battle log with damage/crit/dodge/death events
- [x] Unit info panel on selection

**New Godot-only enhancements:**
- [ ] Particle effects: unit attacks, skill casts, death animations, crit sparkle
- [ ] Smooth HP bar tweening and position transitions
- [ ] Hex highlight/glow effects on hover and selection
- [ ] Animated unit sprites (idle bob, attack lunge)
- [ ] Sound effects and background music (optional future)

## 3. Project Architecture

```
ball-godot/
├── project.godot
├── scenes/
│   ├── main.tscn              # Root: Autoloads + scene switching
│   ├── lobby_screen.tscn      # Start button, game description
│   ├── game_screen.tscn       # Container for all gameplay scenes
│   │   ├── board.tscn         # Hex board (Node2D, tilemap-like)
│   │   ├── shop_panel.tscn    # Shop UI + action buttons
│   │   ├── top_bar.tscn       # Round/timer/HP/gold
│   │   ├── bench_bar.tscn     # Bench slots
│   │   ├── battle_log.tscn    # Scrollable combat log
│   │   ├── synergy_panel.tscn # Active synergies
│   │   └── unit_info.tscn     # Selected unit detail
├── scripts/
│   ├── engine/                # Pure game logic (no rendering)
│   │   ├── state_machine.gd   # Phase transitions
│   │   ├── combat.gd          # Combat tick resolution
│   │   ├── shop.gd            # Shop generation + buy/sell/combine
│   │   ├── economy.gd         # Gold/interest/XP
│   │   ├── synergy.gd         # Synergy calculation + bonuses
│   │   ├── ai.gd              # AI decision-making (5 personas)
│   │   ├── ai_battle.gd       # AI vs AI + opponent selection
│   │   └── data/units.gd      # Unit definitions (32 units)
│   ├── gameplay/
│   │   ├── board_controller.gd # Hex rendering + input handling
│   │   ├── hex_utils.gd       # Hex coordinate math
│   │   └── floating_text.gd   # Damage numbers
│   └── ui/
│       ├── shop_panel.gd
│       ├── battle_log.gd
│       └── bench_bar.gd
├── assets/
│   ├── sprites/units/         # 32 PNGs (reuse existing)
│   └── effects/               # Particle materials
├── tests/
│   └── *.gd                   # GUT tests mirroring 166 existing tests
└── export/                    # Export presets for Win/Mac/Linux/iOS/Android/Web
```

## 4. Core Design Decisions

### 4.1 State Management → Godot Autoload

```
TS: Zustand gameStore (single source of truth)
→ Godot: Engine autoload (singleton node, always loaded)

Engine.gd:
  var game_state: Dictionary = {}
  signal phase_changed(new_phase: String)
  signal unit_damaged(attacker_id, target_id, damage, is_crit, is_dodge)
  signal unit_died(unit_id)
  signal gold_changed(new_gold: int)
  signal round_changed(new_round: int)
```

Each UI scene connects to Engine signals and updates its display. This is cleaner than React's store subscriptions — Godot signals are native, decoupled, and type-safe.

### 4.2 Game Loop → _process(delta)

```
TS: requestAnimationFrame loop (fixed 16ms delta)
→ Godot: Engine._process(delta)

func _process(delta):
    game_state = state_machine.tick(game_state, delta)
    emit_signals()  # batch emits per frame
```

Godot's delta is variable (based on actual frame time). We keep the loop logic the same — `tick()` returns the new state or null if no change.

### 4.3 Rendering → Godot Node2D Tree

```
TS: PixiJS Application + Graphics + Text
→ Godot: Node2D scene tree with Sprite2D + Label + Particle2D

Board hexes:   TileMap (optional) or manual Node2D children  
Units:         Sprite2D (64×64 textures from assets/sprites/units/)
HP bars:       ColorRect + Tween for smooth transitions
Damage texts:  FloatingText scene (Label + Tween upward + Fade out)
Selection:     Sprite2D overlay with glow shader
```

### 4.4 Unit Rendering

Board units display at ~44×44 pixels (HEX_SIZE * 1.1 in the current code). In Godot:
- Each unit is a Node2D positioned at hex center
- Sprite2D child for the unit PNG (scaled to fit 44×44 area)
- ColorRect child for HP bar (below sprite)
- Label child for star level (above sprite)
- Team-colored frame via a semi-transparent Rect2 outline

### 4.5 Hex Board System

Godot doesn't have a native hex grid. Two options:
- **Manual**: Precompute board positions in `hex_utils.gd`, place unit nodes at those positions. Simpler, no dependency.
- **TileMap**: Godot 4.x TileMap supports hexagonal tiles natively. More visual editing power but adds complexity.

**Decision: Manual** — we only have ~50 hexes, positions are precomputed once at startup. Manual placement gives us full control over interaction and avoids TileMap limitations.

### 4.6 Particle Effects

Godot's GPUParticles2D handles all visual effects:
- **Attack hit**: Small burst particles at target position (white/yellow, 5-8 particles, 0.3s lifetime)
- **Crit hit**: Larger golden burst + screen shake (subtle)
- **Dodge**: Quick puff of smoke/dust
- **Death**: Despawn animation (fade out + scale down, 0.5s)
- **Heal**: Green sparkles rising upward

All effects are tiny GPU particle emitters — cheap even on mobile.

### 4.7 UI System

Godot's Control nodes replace React components:
- **ShopPanel**: VBoxContainer with HBoxContainer for cards, Button for actions
- **BattleLog**: ScrollContainer + RichTextLabel
- **BenchBar**: HBoxContainer with slots (texture buttons)
- **SynergyPanel**: VBoxContainer with colored labels
- **UnitInfoPanel**: Panel with GridContainer for stats

Theme via Godot Theme resource — consistent colors, fonts, spacing across all UI.

## 5. Migration Strategy

### Phase 1: Skeleton + Visuals (first playable)
1. Set up Godot project + Autoloads
2. Port hex_utils → hex_utils.gd + board rendering
3. Create game scenes (empty shells)
4. Display static board with placeholder units
5. **Milestone**: See board with units rendering in Godot

### Phase 2: Core Engine (game logic)
6. Port units.gd (32 unit definitions)
7. Port state_machine.gd (phase transitions)
8. Port combat.gd + synergy.gd
9. Port economy.gd + shop.gd (without AI yet)
10. Port shop.gd (with combineUnits)
11. Run GUT tests: engine modules pass 166 test equivalents
12. **Milestone**: Full game loop runs — buy units, place, end turn, combat resolves

### Phase 3: AI + UI
13. Port ai.gd + ai_battle.gd (5 personas, opponent rotation, AI vs AI)
14. Build all UI panels (shop, bench, battle log, synergy, unit info, top bar)
15. Wire UI to Engine signals
16. **Milestone**: Complete gameplay with AI opponents

### Phase 4: Polish
17. Particle effects for combat events
18. Smooth animations (HP tweening, unit movement, selection glow)
19. Sound effects
20. Export presets (Windows/Mac/Linux/iOS/Android)
21. **Milestone**: Production-ready game

## 6. Testing

Each engine module gets GUT tests mirroring the 166 existing Vitest tests:
- `tests/combat.gd` — damage calc, dodge, crit, attack speed
- `tests/shop.gd` — buy, sell, reroll, combineUnits, bench full edge cases
- `tests/economy.gd` — income, interest, streaks
- `tests/synergy.gd` — threshold calculation, bonus application
- `tests/state_machine.gd` — phase transitions, timers
- etc.

Test structure: create initial state → call function → assert expected output. Same pattern as the TS tests.

## 7. Asset Reuse

Existing assets that transfer directly:
- ✅ 32 unit PNGs (`packages/client/public/assets/units/*.png`) — copy to `assets/sprites/units/`
- ✅ Unit stat data (units.ts) — translate to units.gd Dictionary
- ✅ Synergy thresholds and effects (synergy.ts) — translate to synergy.gd

Need to create new:
- Particle materials (small PNGs for particle textures: circle, star, smoke)
- Font files (free pixel-art font for UI)

## 8. Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| GDScript performance for combat simulation | Combat is tick-based (not real-time), each tick does simple arithmetic — no perf issue |
| Learning curve for Godot editor/API | Follow official "Your first 2D game" tutorial before starting; GDQuest resources |
| Engine logic bugs during translation | GUT tests for each module before wiring UI; compare TS and GD output for edge cases |
| UI complexity (many panels) | Build one panel at a time, starting with simplest (TopBar) |
| 3D not used — wasted engine capability | 2D is a first-class citizen in Godot, not wasted — dedicate your whole project to 2D |
