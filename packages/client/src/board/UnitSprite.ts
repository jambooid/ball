/**
 * UnitSprite — loads unit sprites from external PNG files.
 *
 * SPRITE FILES: place 64×64 PNGs in /public/assets/units/
 *   Naming: {definitionId}.png   (e.g. human_warrior.png, elf_archer.png)
 *
 * TIP: you can generate these PNGs using:
 *   - AI pixel-art tools (e.g. PixelArt.ai, Replicate, Pollinations)
 *   - Free asset sites (e.g. OpenGameArt.org, itch.io, CraftPix.net)
 *   - A manual pixel-art editor (Aseprite, Piskel, etc.)
 *
 * If a PNG is missing, a simple colored fallback with a class emoji is drawn.
 */

import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';

export const SPRITE_SIZE = 64;

// ── Fallback race colors ─────────────────────────────
const FALLBACK_COLORS: Record<Race, string> = {
  Human:  '#3498db',
  Elf:    '#27ae60',
  Undead: '#8e44ad',
  Orc:    '#e74c3c',
  Beast:  '#e67e22',
};

// ── Fallback class icons ─────────────────────────────
const FALLBACK_ICONS: Record<Class, string> = {
  Warrior:  '⚔️',
  Tank:     '🛡️',
  Assassin: '🗡️',
  Mage:     '🔮',
  Healer:   '💚',
  Archer:   '🏹',
};

// ── State ─────────────────────────────────────────────
const imageCache = new Map<string, HTMLImageElement | null>();
const fallbackCache = new Map<string, HTMLCanvasElement>();

/**
 * Try to load a PNG sprite from /assets/units/{id}.png.
 * Returns the loaded Image, or null if not found.
 */
function tryLoadImage(definitionId: string): HTMLImageElement | null {
  if (imageCache.has(definitionId)) {
    return imageCache.get(definitionId)!;
  }
  const img = new Image();
  img.src = `/assets/units/${definitionId}.png`;
  // Cache the image immediately; we'll check complete/width at render time
  imageCache.set(definitionId, img);
  return img;
}

/**
 * Generate a simple fallback sprite (colored hex + class emoji).
 */
function generateFallback(definitionId: string): HTMLCanvasElement {
  const cached = fallbackCache.get(definitionId);
  if (cached) return cached;

  const def = getUnitDefinition(definitionId);
  const race: Race = def?.race ?? 'Human';
  const cls: Class = def?.class ?? 'Warrior';
  const color = FALLBACK_COLORS[race];
  const icon = FALLBACK_ICONS[cls];

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const c = canvas.getContext('2d')!;

  // ── Hexagonal background ──
  const cx = 32, cy = 33, r = 26;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = color;
  c.globalAlpha = 0.85;
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.stroke();

  // ── Class icon (large centered emoji) ──
  c.font = '26px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.fillText(icon, cx, cy);

  // ── Ground shadow ──
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath();
  c.ellipse(cx, 58, 12, 3, 0, 0, Math.PI * 2);
  c.fill();

  fallbackCache.set(definitionId, canvas);
  return canvas;
}

/**
 * Get the best-available sprite for a unit.
 * Returns an HTMLCanvasElement (either the loaded PNG drawn to canvas, or the fallback).
 */
export function generateUnitSprite(definitionId: string): HTMLCanvasElement {
  const img = tryLoadImage(definitionId);

  // If image loaded successfully, draw it to a canvas (for WebGL texture compatibility)
  if (img && img.complete && img.naturalWidth > 0) {
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_SIZE;
    canvas.height = SPRITE_SIZE;
    const c = canvas.getContext('2d')!;
    c.drawImage(img, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
    return canvas;
  }

  // Fallback: simple colored hex with emoji
  return generateFallback(definitionId);
}

export function clearSpriteCache() {
  imageCache.clear();
  fallbackCache.clear();
}

// ── Export file list for reference ────────────────────
/**
 * All expected sprite filenames (definition IDs from units.ts).
 * Place 64×64 PNGs with these names in /public/assets/units/
 *
 * Human:     human_warrior human_archer human_mage human_healer human_tank human_assassin
 * Elf:       elf_warrior   elf_archer   elf_mage   elf_healer   elf_tank   elf_assassin
 * Undead:    undead_warrior undead_archer undead_mage undead_healer undead_tank undead_assassin
 * Orc:       orc_warrior   orc_archer   orc_mage   orc_healer   orc_tank   orc_assassin
 * Beast:     beast_warrior beast_archer beast_mage beast_healer beast_tank beast_assassin
 * Specials:  dragon_warrior phoenix_mage
 */
