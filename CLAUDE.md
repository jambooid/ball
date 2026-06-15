# ball — Auto Chess Game

## Project Overview

Monorepo with 3 packages:
- `packages/engine` — game logic: state machine, combat, economy, shop, synergies, AI
- `packages/client` — PixiJS hex board + React UI + Zustand state
- `packages/shared` — shared types

Tech: TypeScript, Vite, React 18, PixiJS v8, Zustand v5, Vitest

## Quick Commands

```bash
npm run dev          # Start Vite dev server (client)
npm test             # Run all tests
npm run build        # Build all packages
```

## Git Workflow

**每次修改都要用 git 记录。** 每完成一个独立的改动（修一个 bug、加一个功能、重构一个模块），立即提交：

```bash
git add -A
git commit -m "类型: 简要描述改动内容"
```

- 提交信息使用中文，格式：`类型: 描述`（如 `fix: 修复战斗日志显示?的问题`、`feat: 添加棋盘点击选中单位功能`）
- 每个 commit 只包含一个逻辑改动，不要攒多个改动一起提交
- 改动前先 `git status` 确认当前状态，改动后及时提交

## Automated Verification (Playwright)

**Always verify game changes by driving the browser, not by running tests or reading code alone.** Use Playwright to click through the full game loop and capture DOM state.

### Setup (one-time)

```bash
npm install --save-dev playwright
npx playwright install chromium
```

### Verification Script Template

Write a `.mjs` script in the project root (not `/tmp` — so it can import `playwright` from `node_modules`):

```js
import { chromium } from 'playwright';

async function getBodyText(page) {
  return page.evaluate(() => document.body?.innerText || '');
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu', '--no-sandbox'],
  });
  const page = await (await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })).newPage();
  page.setDefaultTimeout(10000);

  // 1. Open game
  await page.goto('http://localhost:3001/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // 2. Verify lobby
  const title = await page.textContent('h1');
  console.log('Title:', title);
  // Expected: "Auto Chess"

  // 3. Start game
  await page.locator('button', { hasText: 'Start' }).click();
  await page.waitForTimeout(2000);
  let body = await getBodyText(page);
  // Should show: "Round 1 — PREPARATION", "❤️ 100 💰 3 Lv1", shop items, timer

  // 4. Buy a unit — shop cards are divs with cursor:pointer and 💰 in text
  await page.evaluate(() => {
    const divs = document.querySelectorAll('div');
    for (const d of divs) {
      if (d.style.cursor === 'pointer' && d.textContent?.includes('💰')) {
        const text = d.textContent.trim();
        if (!text.includes('End Turn') && !text.includes('Reroll')
            && !text.includes('Buy XP') && !text.startsWith('💰')) {
          d.click();
          return;
        }
      }
    }
  });
  await page.waitForTimeout(1000);
  // Verify gold decreased, unit appears on bench with HP display

  // 5. Click End Turn → observe phase transitions
  await page.locator('button', { hasText: 'End Turn' }).click({ force: true });
  // Poll body text every 1-2 seconds to see BATTLE → RESULT → PREPARATION cycle
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(1500);
    body = await getBodyText(page);
    const phaseMatch = body.match(/Round\s+\d+\s*[—\-]\s*(PREPARATION|BATTLE|RESULT)\s*(\d+)s/i);
    const goldMatch = body.match(/❤️\s*\d+\s*💰\s*(\d+)/);
    console.log(`[${(i+1)*1.5}s] ${phaseMatch?.[0] || '?'} | Gold: ${goldMatch?.[1] || '?'}`);
  }

  // 6. Check for errors
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  console.log('Errors:', errors.length ? errors : 'NONE');

  await browser.close();
}

main().catch(err => { console.error('FATAL:', err); process.exit(1); });
```

Run with:
```bash
node verify-game.mjs
```

### Key Selectors & Patterns

| What | How to Target |
|---|---|
| Start button | `page.locator('button', { hasText: 'Start' })` |
| Shop card (to buy) | `page.evaluate` + find `div[style.cursor=pointer]` with `💰` in text, excluding "End Turn"/"Reroll"/"Buy XP" |
| Bench unit | Div with cursor:pointer, HP pattern like `60/60`, text length < 30 |
| Board canvas | `page.locator('canvas').first()` — 560×560 |
| End Turn button | `page.locator('button', { hasText: 'End Turn' })` |
| Phase/round | Body text regex: `/Round\s+\d+\s*[—\-]\s*(PREPARATION\|BATTLE\|RESULT)/i` |
| Player gold | Regex: `/❤️\s*\d+\s*💰\s*(\d+)/` |
| Player HP | Regex: `/❤️\s*(\d+)/` |

### Expected Behavior Checklist

- [ ] Lobby: title "Auto Chess", Start button (labeled "Start")
- [ ] PREPARATION: Round shown, 30s timer counting down, 5 players displayed
- [ ] Shop: 5 random units with name/race/class/star/cost
- [ ] Buy: gold decreases, unit appears on bench with HP
- [ ] Bench: up to 8 slots, unit name truncated to 6 chars, HP bar
- [ ] UnitInfo: selecting bench unit shows Race/Class/Cost/HP/Attack/Armor/Speed/Range
- [ ] Synergy panel: active synergies or "No active synergies"
- [ ] End Turn: transitions to BATTLE
- [ ] BATTLE: "Battle!" text, combat events generated, BattleLog appears
- [ ] BattleLog: attack/death events with tick numbers
- [ ] RESULT: 3s timer, then back to PREPARATION (round+1)
- [ ] Economy: base 5g + interest + streak + win bonus applied after battle
- [ ] XP: +1 XP per round, level-up when XP ≥ xpToLevel
- [ ] HP damage: loser takes damage = surviving units + 1
- [ ] AI opponents: different gold values per persona
- [ ] No console errors or page crashes

## Architecture Notes

### Game State Flow
```
LOBBY → PREPARATION (30s) → BATTLE (combat ticks) → RESULT (3s) → PREPARATION → ... → GAME_OVER
```

### State Management
- **Zustand `gameStore`**: single source of truth for `GameState`
- **`useGameEngine`**: RAF loop that runs the game engine — ticks the state machine, resolves combat, applies economy
- **`boardStore`**: tracks `selectedUnitId` for unit selection/placement
- **Sync pattern**: `useGameEngine` syncs `engineRef` ← `gameStore` each frame; components write to `gameStore` directly; the RAF loop picks up changes

### Key Files
| File | Purpose |
|---|---|
| `packages/engine/src/stateMachine.ts` | Phase transitions, timers, auto-advance |
| `packages/engine/src/systems/combat.ts` | Combat tick resolution |
| `packages/engine/src/systems/economy.ts` | Gold, interest, XP, level-up |
| `packages/engine/src/systems/shop.ts` | Shop generation, buy/sell/reroll |
| `packages/client/src/engine-bridge/useGameEngine.ts` | Main game loop, state sync, placement |
| `packages/client/src/board/BoardRenderer.ts` | PixiJS hex board rendering |
| `packages/client/src/ui/ShopPanel.tsx` | Shop UI (buy, reroll, XP, End Turn) |
| `packages/client/src/ui/BattleLog.tsx` | Combat event log |
| `packages/client/src/stores/gameStore.ts` | Zustand game state store |

### Known Issues
- **PixiJS board blank on some browsers** (`BoardRenderer.ts:20`): PixiJS v8 defaults to WebGPU-first, which can hang in browsers without WebGPU support (e.g., Safari). Fixed by adding `preference: 'webgl'` — skips WebGPU probe, goes directly to WebGL.
- **BattleLog shows "?" for dead unit names** — FIXED: now stores `definitionId` in BattleEvent so names can be resolved from static unit data.

### Debugging Notes
- Canvas won't render in headless mode (no WebGL) — that's expected. UI elements render fine.
- Don't use `canvas.dispatchEvent()` — React synthetic events may not catch it. Use `page.locator('canvas').click()` with coordinates instead for canvas interactions in Playwright.
- Always `waitForTimeout` after state changes to let React re-render before reading DOM.
