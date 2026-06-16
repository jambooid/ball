import { chromium } from 'playwright';

// ─── Config ───────────────────────────────────────────────────────
const BASE = 'http://localhost:3000';
const TIMEOUT = 15000;

// ─── Helpers ──────────────────────────────────────────────────────

function getText(page) {
  return page.evaluate(() => document.body?.innerText || '');
}

/**
 * Extract the current game phase from body text.
 * Phase names get concatenated with timers (PREPARATION30s, BATTLEBattle!, RESULT3s)
 * so we CANNOT use \b word boundaries.
 */
function getPhase(body) {
  const m = body.match(/(PREPARATION|BATTLE|RESULT|GAME_OVER)/);
  return m ? m[1] : null;
}

function getRound(body) {
  const m = body.match(/Round\s+(\d+)/i);
  return m ? parseInt(m[1]) : -1;
}

/** Gold from TopBar (no 'g' suffix) — works in any phase */
function getGold(body) {
  const lines = body.split('\n');
  // Find the "You" line which is followed by ❤️ HP 💰 Gold Lv
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === 'You') {
      const next = lines[i + 1] || '';
      const m = next.match(/💰\s*(\d+)/);
      if (m) return parseInt(m[1]);
    }
  }
  // Fallback: any 💰 with a number
  const m = body.match(/💰\s*(\d+)/);
  return m ? parseInt(m[1]) : -1;
}

let checks = 0;
let passed = 0;

function ok(name, condition, detail = '') {
  checks++;
  if (condition) {
    passed++;
    console.log(`  ✅ ${name}`);
  } else {
    console.log(`  ❌ ${name}${detail ? ` — ${detail}` : ''}`);
  }
  return condition;
}

function resetCounters() { checks = 0; passed = 0; }
function phaseSummary(label) {
  console.log(`  ── ${label}: ${passed}/${checks} passed`);
  return { checks, passed };
}

// ─── Main ─────────────────────────────────────────────────────────

async function main() {
  console.log('═══ Auto Chess Verification ═══\n');

  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu', '--no-sandbox'],
  });
  const page = await (await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })).newPage();
  page.setDefaultTimeout(TIMEOUT);

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  let totalPassed = 0;
  let totalChecks = 0;

  try {
    // ── Navigate ──────────────────────────────────────────────
    console.log(`Opening ${BASE} ...`);
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // ═══════════════════════════════════════════════════════════
    // Phase 1: DOM Snapshot (Lobby → Game)
    // ═══════════════════════════════════════════════════════════
    console.log('\n── Phase 1: DOM Snapshot ──');
    resetCounters();

    let body = await getText(page);

    // ── Lobby ──
    ok('Title "Auto Chess"', body.includes('Auto Chess'));
    ok('Start button visible', (await page.locator('button', { hasText: 'Start' }).count()) > 0);
    ok('Lobby description', body.includes('hexagonal battlefield'));

    // Enter game
    await page.locator('button', { hasText: 'Start' }).click();
    await page.waitForTimeout(2000);
    body = await getText(page);

    // ── TopBar ──
    const phase = getPhase(body);
    const round = getRound(body);
    ok('Round & phase', phase === 'PREPARATION' && round === 1,
      `phase=${phase} round=${round}`);
    ok('Timer countdown visible', /\d+s/.test(body));
    ok('Player HP ❤️', /❤️\s*\d+/.test(body));
    ok('Player gold 💰', getGold(body) >= 0, `gold=${getGold(body)}`);

    // All 6 player cards (You + 5 AI)
    const aiPersonas = ['aggressive', 'economy', 'balanced', 'synergy_hunter', 'flexible'];
    let personasFound = 0;
    for (const p of aiPersonas) {
      if (body.includes(p)) personasFound++;
    }
    ok('5 AI player cards', personasFound >= 4, `${personasFound}/5 AI personas found`);

    // ── ShopPanel (PREPARATION only) ──
    ok('Reroll button', body.includes('Reroll'));
    ok('Buy XP button', body.includes('Buy XP'));
    ok('End Turn button', body.includes('End Turn'));
    ok('Gold + XP info', /💰\s*\d+g/.test(body) && /XP:/.test(body));

    const shopCards = await page.evaluate(() => {
      const divs = document.querySelectorAll('div');
      let n = 0;
      for (const d of divs) {
        if (d.style.cursor === 'pointer' && (d.textContent || '').includes('💰')) {
          const t = (d.textContent || '').trim();
          if (t.includes('💰') && t.length < 80) n++;
        }
      }
      return n;
    });
    ok('Shop unit cards', shopCards > 0, `${shopCards} clickable`);

    // ── Board & Bench ──
    ok('Board <canvas>', (await page.locator('canvas').count()) > 0);

    const benchSlots = await page.evaluate(() => {
      const divs = document.querySelectorAll('div');
      let empty = 0, filled = 0;
      for (const d of divs) {
        const style = d.getAttribute('style') || '';
        if (style.includes('dashed')) empty++;
        if (d.style.cursor === 'pointer' && /\d+\/\d+/.test(d.textContent || '')) filled++;
      }
      return { empty, filled };
    });
    ok('Bench area', benchSlots.empty + benchSlots.filled > 0,
      `${benchSlots.filled} filled + ${benchSlots.empty} empty slots`);

    // ── Sidebar ──
    ok('Synergy panel', /[Ss]ynerg/i.test(body));

    ({ checks: totalChecks, passed: totalPassed } = phaseSummary('Phase 1'));

    // ═══════════════════════════════════════════════════════════
    // Phase 2: Console Errors
    // ═══════════════════════════════════════════════════════════
    console.log('\n── Phase 2: Console Errors ──');
    resetCounters();

    const criticalErrors = errors.filter(e =>
      !e.toLowerCase().includes('webgl') &&
      !e.toLowerCase().includes('canvas')
    );

    if (errors.length > 0) {
      console.log(`  ℹ️  ${errors.length} console messages (WebGL/canvas in headless = expected):`);
      for (const e of errors.slice(0, 5)) {
        console.log(`     ${e.substring(0, 150)}`);
      }
    }
    ok('No critical console errors', criticalErrors.length === 0,
      criticalErrors.slice(0, 3).join(' | '));

    const s2 = phaseSummary('Phase 2');
    totalChecks += s2.checks; totalPassed += s2.passed;

    // ═══════════════════════════════════════════════════════════
    // Phase 3: Gameplay Flow
    // ═══════════════════════════════════════════════════════════
    console.log('\n── Phase 3: Gameplay Flow ──');
    resetCounters();

    // 3a. Buy a unit
    const beforeGold = getGold(body);

    const bought = await page.evaluate(() => {
      const divs = document.querySelectorAll('div');
      for (const d of divs) {
        if (d.style.cursor === 'pointer' && (d.textContent || '').includes('💰')) {
          const t = (d.textContent || '').trim();
          if (!t.includes('End Turn') && !t.includes('Reroll')
              && !t.includes('Buy XP') && !t.startsWith('💰') && t.length < 80) {
            d.click();
            return t.substring(0, 60);
          }
        }
      }
      return null;
    });
    await page.waitForTimeout(800);
    body = await getText(page);

    const afterGold = getGold(body);
    ok('Buy unit from shop', !!bought, bought || 'no buyable card');
    ok('Gold decreased', afterGold < beforeGold && afterGold >= 0,
      `${beforeGold} → ${afterGold}`);

    // Unit appears on bench with HP (e.g., "500/500")
    const hpMatch = body.match(/(\d+)\s*\/\s*(\d+)/);
    ok('Unit on bench with HP', !!hpMatch, hpMatch ? hpMatch[0] : 'none');

    // 3b. Select unit → show info panel
    if (hpMatch) {
      const selected = await page.evaluate(() => {
        const divs = document.querySelectorAll('div');
        for (const d of divs) {
          if (d.style.cursor === 'pointer' && /\d+\/\d+/.test(d.textContent || '')) {
            d.click();
            return true;
          }
        }
        return false;
      });
      await page.waitForTimeout(300);
      body = await getText(page);
      ok('Unit info panel on select', body.includes('Race:'), selected ? 'shown' : 'no bench unit');

      // 3c. Place unit on board
      await page.locator('canvas').first().click({ position: { x: 280, y: 350 } });
      await page.waitForTimeout(500);
      // Re-click same spot to select placed unit → verify info panel
      await page.locator('canvas').first().click({ position: { x: 280, y: 350 } });
      await page.waitForTimeout(300);
      body = await getText(page);
      ok('Unit placed on board', body.includes('To Bench'),
        body.includes('Race:') ? 'unit selected, has Race info' : 'no confirmation');
    }

    // 3d. End Turn → observe BATTLE & RESULT phases
    console.log('  ℹ️  Ending turn, watching phases...');
    await page.locator('button', { hasText: 'End Turn' }).click({ force: true });

    let phasesSeen = new Set(['PREPARATION']);
    let lastPhase = 'PREPARATION';
    let roundAfterBattle = 1;
    let battleLogSeen = false;
    let returnedToPrep = false;

    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(1200);
      body = await getText(page);
      const p = getPhase(body);
      const r = getRound(body);

      if (p && p !== lastPhase) {
        console.log(`     ${lastPhase} → ${p}  (round ${r})`);
        phasesSeen.add(p);
        lastPhase = p;
      }
      if (r > roundAfterBattle) roundAfterBattle = r;

      // BattleLog component renders with "Battle Log" header + tick events after combat
      if (!battleLogSeen && /Battle\s*Log/i.test(body) && /t\d+/i.test(body)) {
        battleLogSeen = true;
      }

      if (phasesSeen.has('BATTLE') && p === 'PREPARATION') {
        returnedToPrep = true;
        break;
      }
      if (p === 'GAME_OVER') break;
    }

    ok('BATTLE phase observed', phasesSeen.has('BATTLE'),
      `seen: ${[...phasesSeen].join(' → ')}`);
    ok('Returned to PREPARATION', returnedToPrep,
      `last=${lastPhase} round=${roundAfterBattle}`);

    // 3e. BattleLog with events
    ok('BattleLog with combat events', battleLogSeen,
      battleLogSeen ? 'tick events present' : 'no battle log');

    // 3f. Economy: gold present
    const finalGold = getGold(body);
    ok('Gold after battle', finalGold > 0, `💰 ${finalGold}`);

    // 3g. Round 2
    ok('Round 2 reached', roundAfterBattle >= 2, `round=${roundAfterBattle}`);

    // 3h. No crash
    ok('Page responsive', body.length > 200, `${body.length} chars`);

    const s3 = phaseSummary('Phase 3');
    totalChecks += s3.checks; totalPassed += s3.passed;

    // ═══════════════════════════════════════════════════════════
    // Phase 4: Round 2 — second battle
    // ═══════════════════════════════════════════════════════════
    console.log('\n── Phase 4: Round 2 Battle ──');
    resetCounters();

    // We're back at PREPARATION round 2. Buy a unit and go again.
    const round2Gold = getGold(body);
    const bought2 = await page.evaluate(() => {
      const divs = document.querySelectorAll('div');
      for (const d of divs) {
        if (d.style.cursor === 'pointer' && (d.textContent || '').includes('💰')) {
          const t = (d.textContent || '').trim();
          if (!t.includes('End Turn') && !t.includes('Reroll')
              && !t.includes('Buy XP') && !t.startsWith('💰') && t.length < 80) {
            d.click();
            return t.substring(0, 60);
          }
        }
      }
      return null;
    });
    await page.waitForTimeout(500);

    // End Turn round 2
    console.log('  ℹ️  Ending turn round 2...');
    await page.locator('button', { hasText: 'End Turn' }).click({ force: true });

    let round2Battle = false;
    let round2Result = false;
    let reachedRound3 = false;

    for (let i = 0; i < 25; i++) {
      await page.waitForTimeout(1000);
      body = await getText(page);
      const p = getPhase(body);
      const r = getRound(body);
      if (p === 'BATTLE') round2Battle = true;
      if (p === 'RESULT') round2Result = true;
      if (r >= 3 && p === 'PREPARATION') {
        reachedRound3 = true;
        break;
      }
      if (p === 'GAME_OVER') break;
    }

    ok('Round 2 BATTLE occurred', round2Battle,
      round2Battle ? 'yes' : 'battle not seen in 25s');
    ok('Round 2 battle ended (RESULT)', round2Result,
      round2Result ? 'yes' : 'battle did not finish');
    ok('Round 3 PREPARATION reached', reachedRound3,
      reachedRound3 ? 'yes' : `round=${getRound(body)} phase=${getPhase(body)}`);

    const s4 = phaseSummary('Phase 4');
    totalChecks += s4.checks; totalPassed += s4.passed;

    // ═══════════════════════════════════════════════════════════
    // Verdict
    // ═══════════════════════════════════════════════════════════
    console.log(`\n══════════════════════════════════`);
    console.log(`  TOTAL: ${totalPassed}/${totalChecks} passed`);

    const ok_ = criticalErrors.length === 0
      && phasesSeen.has('BATTLE')
      && returnedToPrep
      && round2Battle
      && reachedRound3;

    if (ok_) {
      console.log(`  VERDICT: ALL CLEAR ✅`);
      console.log(`══════════════════════════════════\n`);
      await browser.close();
      process.exit(0);
    } else {
      if (criticalErrors.length > 0)
        console.log(`  ⚠️  Critical console errors: ${criticalErrors.length}`);
      if (!phasesSeen.has('BATTLE'))
        console.log(`  ⚠️  BATTLE phase not seen`);
      if (!returnedToPrep)
        console.log(`  ⚠️  Did not return to PREPARATION`);
      console.log(`  VERDICT: ISSUES FOUND ❌`);
      console.log(`══════════════════════════════════\n`);
      await browser.close();
      process.exit(1);
    }

  } catch (err) {
    console.error(`\n❌ FATAL: ${err.message}`);
    await browser.close().catch(() => {});
    process.exit(1);
  }
}

main();
