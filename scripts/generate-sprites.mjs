/**
 * Generate placeholder unit sprites as 64×64 PNGs.
 * Draws clean hex-shaped icons with race colors and class symbols.
 *
 * Usage: node scripts/generate-sprites.mjs
 *
 * Replace these with AI-generated or downloaded sprites at any time —
 * just drop better PNGs into packages/client/public/assets/units/
 */

import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../packages/client/public/assets/units');
const SIZE = 64;

mkdirSync(OUT, { recursive: true });

// ── Unit definitions ──────────────────────────────────
const UNITS = [
  // Human
  { id: 'human_warrior',  race: 'Human', cls: 'Warrior',  label: 'Knight' },
  { id: 'human_archer',   race: 'Human', cls: 'Archer',   label: 'Ranger' },
  { id: 'human_mage',     race: 'Human', cls: 'Mage',     label: 'Sorceress' },
  { id: 'human_healer',   race: 'Human', cls: 'Healer',   label: 'Cleric' },
  { id: 'human_tank',     race: 'Human', cls: 'Tank',     label: 'Paladin' },
  { id: 'human_assassin', race: 'Human', cls: 'Assassin', label: 'Spy' },
  // Elf
  { id: 'elf_warrior',    race: 'Elf',   cls: 'Warrior',  label: 'Blade' },
  { id: 'elf_archer',     race: 'Elf',   cls: 'Archer',   label: 'Sniper' },
  { id: 'elf_mage',       race: 'Elf',   cls: 'Mage',     label: 'Druid' },
  { id: 'elf_healer',     race: 'Elf',   cls: 'Healer',   label: 'Priestess' },
  { id: 'elf_tank',       race: 'Elf',   cls: 'Tank',     label: 'Warden' },
  { id: 'elf_assassin',   race: 'Elf',   cls: 'Assassin', label: 'Shadow' },
  // Undead
  { id: 'undead_warrior', race: 'Undead', cls: 'Warrior',  label: 'D.Knight' },
  { id: 'undead_archer',  race: 'Undead', cls: 'Archer',   label: 'B.Archer' },
  { id: 'undead_mage',    race: 'Undead', cls: 'Mage',     label: 'Lich' },
  { id: 'undead_healer',  race: 'Undead', cls: 'Healer',   label: 'Necro' },
  { id: 'undead_tank',    race: 'Undead', cls: 'Tank',     label: 'Abom' },
  { id: 'undead_assassin',race: 'Undead', cls: 'Assassin', label: 'Wraith' },
  // Orc
  { id: 'orc_warrior',    race: 'Orc',    cls: 'Warrior',  label: 'Berserk' },
  { id: 'orc_archer',     race: 'Orc',    cls: 'Archer',   label: 'Spear' },
  { id: 'orc_mage',       race: 'Orc',    cls: 'Mage',     label: 'Shaman' },
  { id: 'orc_healer',     race: 'Orc',    cls: 'Healer',   label: 'W.Doc' },
  { id: 'orc_tank',       race: 'Orc',    cls: 'Tank',     label: 'Warlord' },
  { id: 'orc_assassin',   race: 'Orc',    cls: 'Assassin', label: 'Stalker' },
  // Beast
  { id: 'beast_warrior',  race: 'Beast',  cls: 'Warrior',  label: 'Wolf' },
  { id: 'beast_archer',   race: 'Beast',  cls: 'Archer',   label: 'HawkEye' },
  { id: 'beast_mage',     race: 'Beast',  cls: 'Mage',     label: 'Storm' },
  { id: 'beast_healer',   race: 'Beast',  cls: 'Healer',   label: 'Nymph' },
  { id: 'beast_tank',     race: 'Beast',  cls: 'Tank',     label: 'Bear' },
  { id: 'beast_assassin', race: 'Beast',  cls: 'Assassin', label: 'Prowler' },
  // Specials
  { id: 'dragon_warrior', race: 'Human',  cls: 'Warrior',  label: 'Dragon' },
  { id: 'phoenix_mage',   race: 'Beast',  cls: 'Mage',     label: 'Phoenix' },
];

// ── Colors ────────────────────────────────────────────
const RACE_BG = {
  Human:  '#2980b9',
  Elf:    '#27ae60',
  Undead: '#7d3c98',
  Orc:    '#c0392b',
  Beast:  '#d35400',
};
const RACE_FG = {
  Human:  '#85c1e9',
  Elf:    '#82e0aa',
  Undead: '#bb8fce',
  Orc:    '#e6b0aa',
  Beast:  '#f0b27a',
};

// ── Class icon paths (drawn with canvas 2D vector shapes) ──
function drawClassIcon(ctx, cls, cx, cy, s) {
  // s = scale factor, roughly 12 for a 64x64 canvas
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (cls) {
    case 'Warrior': {
      // Sword pointing up
      const x = cx;
      ctx.beginPath();
      ctx.moveTo(x - 3, cy + s * 0.7);          // left guard
      ctx.lineTo(x - 1, cy - s * 0.3);           // blade left
      ctx.lineTo(x + 1, cy - s * 0.3);           // blade right
      ctx.lineTo(x + 3, cy + s * 0.7);           // right guard
      ctx.closePath();
      ctx.fill();
      // Guard
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5, cy + s * 0.5);
      ctx.lineTo(x + s * 0.5, cy + s * 0.5);
      ctx.stroke();
      // Grip
      ctx.beginPath();
      ctx.moveTo(x, cy + s * 0.5);
      ctx.lineTo(x, cy + s * 0.9);
      ctx.stroke();
      // Pommel
      ctx.fillRect(x - 2, cy + s * 0.9, 4, 3);
      break;
    }
    case 'Tank': {
      // Shield shape
      const x = cx, y = cy - s * 0.2;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5, y - s * 0.3);
      ctx.lineTo(x + s * 0.5, y - s * 0.3);
      ctx.lineTo(x + s * 0.45, y + s * 0.3);
      ctx.lineTo(x, y + s * 0.7);
      ctx.lineTo(x - s * 0.45, y + s * 0.3);
      ctx.closePath();
      ctx.stroke();
      // Cross inside
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.2);
      ctx.lineTo(x, y + s * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - s * 0.3, y + s * 0.1);
      ctx.lineTo(x + s * 0.3, y + s * 0.1);
      ctx.stroke();
      break;
    }
    case 'Assassin': {
      // Two daggers crossed
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.3, cy - s * 0.5);
      ctx.lineTo(cx + s * 0.1, cy + s * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.3, cy - s * 0.5);
      ctx.lineTo(cx - s * 0.1, cy + s * 0.5);
      ctx.stroke();
      // Daggers thicker near center
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Mage': {
      // Staff with orb
      const x = cx;
      ctx.beginPath();
      ctx.moveTo(x, cy - s * 0.8);
      ctx.lineTo(x, cy + s * 0.6);
      ctx.stroke();
      // Orb
      ctx.beginPath();
      ctx.arc(x, cy - s * 0.9, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, cy - s * 0.9, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      // Sparkles
      const r = s * 0.35;
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i;
        const sx = x + Math.cos(a) * r;
        const sy = cy - s * 0.9 + Math.sin(a) * r;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'Healer': {
      // Cross/plus medical symbol
      const x = cx, y = cy - s * 0.1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - s * 0.15, y - s * 0.5, s * 0.3, s * 1.0);
      ctx.fillRect(x - s * 0.5, y - s * 0.15, s * 1.0, s * 0.3);
      // Heart accent
      ctx.beginPath();
      ctx.arc(x, cy + s * 0.6, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Archer': {
      // Bow (curved line)
      const x = cx - s * 0.15, y = cy;
      ctx.beginPath();
      ctx.arc(x, y + s * 0.1, s * 0.55, Math.PI * 0.65, Math.PI * 0.35);
      ctx.stroke();
      // Bowstring
      ctx.lineWidth = 1;
      ctx.beginPath();
      const bowL = x + s * 0.55 * Math.cos(Math.PI * 0.65);
      const bowR = x + s * 0.55 * Math.cos(Math.PI * 0.35);
      const bowT = y + s * 0.1 - s * 0.55 * Math.sin(Math.PI * 0.65);
      const bowB = y + s * 0.1 - s * 0.55 * Math.sin(Math.PI * 0.35);
      ctx.moveTo(bowL, bowT);
      ctx.lineTo(bowR, bowB);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      // Arrow
      ctx.beginPath();
      ctx.moveTo(x - s * 0.1, y + s * 0.3);
      ctx.lineTo(x + s * 0.4, y);
      ctx.stroke();
      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(x + s * 0.4, y);
      ctx.lineTo(x + s * 0.25, y - s * 0.15);
      ctx.moveTo(x + s * 0.4, y);
      ctx.lineTo(x + s * 0.25, y + s * 0.15);
      ctx.stroke();
      break;
    }
  }
}

// ── Main ──────────────────────────────────────────────
async function main() {
  console.log('Generating unit sprites...\n');

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 200, height: 200 });

  for (const unit of UNITS) {
    const bg = RACE_BG[unit.race];
    const fg = RACE_FG[unit.race];

    // Render via page.evaluate — draw on a canvas, return dataURL
    const dataUrl = await page.evaluate(
      ({ size, bg, fg, cls, label }) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // ── Hex background ──
        const cx = size / 2, cy = size / 2 + 2, r = size * 0.42;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const px = cx + r * Math.cos(a);
          const py = cy + r * Math.sin(a);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // ── Inner highlight ──
        const r2 = r * 0.78;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const px = cx + r2 * Math.cos(a);
          const py = cy + r2 * Math.sin(a);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = fg;
        ctx.lineWidth = 1;
        ctx.stroke();

        // ── Class Icon ──
        const s = size * 0.18;
        switch (cls) {
          case 'Warrior': {
            const x = cx;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(x - 3, cy + s * 0.9);
            ctx.lineTo(x - 1, cy - s * 0.4);
            ctx.lineTo(x + 1, cy - s * 0.4);
            ctx.lineTo(x + 3, cy + s * 0.9);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - 5, cy + s * 0.6);
            ctx.lineTo(x + 5, cy + s * 0.6);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, cy + s * 0.6);
            ctx.lineTo(x, cy + 1.2 * s);
            ctx.stroke();
            ctx.fillRect(x - 2, cy + 1.2 * s, 4, 3);
            break;
          }
          case 'Tank': {
            const x = cx, y = cy - s * 0.25;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x - s * 0.6, y - s * 0.35);
            ctx.lineTo(x + s * 0.6, y - s * 0.35);
            ctx.lineTo(x + s * 0.5, y + s * 0.4);
            ctx.lineTo(x, y + s * 0.85);
            ctx.lineTo(x - s * 0.5, y + s * 0.4);
            ctx.closePath();
            ctx.stroke();
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x, y - s * 0.25);
            ctx.lineTo(x, y + s * 0.5);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x - s * 0.4, y + s * 0.1);
            ctx.lineTo(x + s * 0.4, y + s * 0.1);
            ctx.stroke();
            break;
          }
          case 'Assassin': {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - s * 0.35, cy - s * 0.6);
            ctx.lineTo(cx + s * 0.15, cy + s * 0.6);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + s * 0.35, cy - s * 0.6);
            ctx.lineTo(cx - s * 0.15, cy + s * 0.6);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx, cy, s * 0.25, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'Mage': {
            const x = cx;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, cy - s * 0.95);
            ctx.lineTo(x, cy + s * 0.7);
            ctx.stroke();
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, cy - 1.1 * s, s * 0.25, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(x, cy - 1.1 * s, s * 0.12, 0, Math.PI * 2);
            ctx.fill();
            const sr = s * 0.4;
            for (let i = 0; i < 3; i++) {
              const a = (Math.PI * 2 / 3) * i;
              ctx.beginPath();
              ctx.arc(x + Math.cos(a) * sr, cy - 1.1 * s + Math.sin(a) * sr, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
            break;
          }
          case 'Healer': {
            const x = cx, y = cy - s * 0.15;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x - s * 0.16, y - s * 0.6, s * 0.32, s * 1.2);
            ctx.fillRect(x - s * 0.6, y - s * 0.16, s * 1.2, s * 0.32);
            ctx.beginPath();
            ctx.arc(x, cy + s * 0.7, 3, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'Archer': {
            const x = cx - s * 0.15, y = cy;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(x, y + s * 0.1, s * 0.6, Math.PI * 0.67, Math.PI * 0.33);
            ctx.stroke();
            ctx.lineWidth = 1;
            const a1 = Math.PI * 0.67, a2 = Math.PI * 0.33;
            ctx.beginPath();
            ctx.moveTo(x + s * 0.6 * Math.cos(a1), y + s * 0.1 - s * 0.6 * Math.sin(a1));
            ctx.lineTo(x + s * 0.6 * Math.cos(a2), y + s * 0.1 - s * 0.6 * Math.sin(a2));
            ctx.stroke();
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x - s * 0.05, y + s * 0.35);
            ctx.lineTo(x + s * 0.45, y);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + s * 0.45, y);
            ctx.lineTo(x + s * 0.3, y - s * 0.15);
            ctx.moveTo(x + s * 0.45, y);
            ctx.lineTo(x + s * 0.3, y + s * 0.15);
            ctx.stroke();
            break;
          }
        }

        return canvas.toDataURL('image/png');
      },
      { size: SIZE, bg, fg, cls: unit.cls, label: unit.label },
    );

    // Decode base64 and write file
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const buf = Buffer.from(base64, 'base64');
    const outPath = resolve(OUT, `${unit.id}.png`);
    writeFileSync(outPath, buf);
    console.log(`  ✅ ${unit.id}.png  (${unit.race} ${unit.cls})`);
  }

  await browser.close();
  console.log(`\nDone! ${UNITS.length} sprites written to ${OUT}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
